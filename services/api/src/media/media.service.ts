import { randomUUID } from "node:crypto";
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type {
  MediaAsset,
  MediaManifest,
  MediaManifestInput,
  MediaSubject,
  MediaUploadIntent,
  MediaUploadIntentInput,
} from "@walkies/contracts";
import type { TransactionSql } from "postgres";
import type { AuthPrincipal } from "../auth/supabase-jwt.verifier.js";
import { DatabaseService } from "../database/database.service.js";
import { StorageClient } from "./storage.client.js";

interface OwnedSubject {
  ownerId: string;
  dogId: string | null;
}

interface UploadRecord {
  id: string;
  storagePath: string;
  mimeType: "image/jpeg" | "image/webp";
  byteSize: number;
  expiresAt: string;
  committedAt: string | null;
}

interface ManifestRecord {
  id: string;
  version: number;
}

interface AssetRecord extends MediaAsset {
  storagePath: string;
}

@Injectable()
export class MediaService {
  constructor(
    private readonly database: DatabaseService,
    private readonly storage: StorageClient,
  ) {}

  async createUploadIntent(
    principal: AuthPrincipal,
    input: MediaUploadIntentInput,
    now = new Date(),
  ): Promise<MediaUploadIntent> {
    const subject = await this.requireOwnedSubject(principal, input.subject, this.database.sql);
    const uploadId = randomUUID();
    const extension = input.mimeType === "image/webp" ? "webp" : "jpg";
    const path = `${subject.ownerId}/${uploadId}.${extension}`;
    const expiresAt = new Date(now.getTime() + 15 * 60_000);

    await this.database.sql`
      insert into walkies.media_upload (
        id, owner_id, dog_id, storage_path, mime_type, byte_size, expires_at
      ) values (
        ${uploadId},
        ${input.subject.type === "owner" ? subject.ownerId : null},
        ${subject.dogId},
        ${path},
        ${input.mimeType},
        ${input.byteSize},
        ${expiresAt.toISOString()}
      )
    `;

    const { token } = await this.storage.createSignedUpload(path);
    return { uploadId, token, path, expiresAt: expiresAt.toISOString() };
  }

  async getManifest(principal: AuthPrincipal, subjectInput: MediaSubject): Promise<MediaManifest> {
    const subject = await this.requireOwnedSubject(principal, subjectInput, this.database.sql);
    const manifest = await this.findManifest(subject, this.database.sql);
    if (!manifest) return { version: 0, assets: [] };
    return { version: manifest.version, assets: await this.listAssets(manifest.id, this.database.sql) };
  }

  async commitManifest(
    principal: AuthPrincipal,
    input: MediaManifestInput,
    now = new Date(),
  ): Promise<MediaManifest> {
    const subject = await this.requireOwnedSubject(principal, input.subject, this.database.sql);
    const uploadIds = input.items.flatMap((item) => item.uploadId ? [item.uploadId] : []);
    const uploads = await this.loadUploads(subject, uploadIds, now);

    await Promise.all(uploads.map(async (upload) => {
      const object = await this.storage.info(upload.storagePath);
      if (object.size !== upload.byteSize || object.mimetype !== upload.mimeType) {
        throw new ConflictException("An uploaded photo does not match the requested file");
      }
    }));

    const removedPaths: string[] = [];
    const result = await this.database.sql.begin(async (transaction) => {
      const manifest = await this.lockOrCreateManifest(subject, transaction);
      if (manifest.version !== input.expectedVersion) {
        throw new ConflictException("Photos changed on another device. Reload before saving again");
      }

      const currentAssets = await this.listAssets(manifest.id, transaction);
      const retainedIds = new Set(input.items.flatMap((item) => item.assetId ? [item.assetId] : []));
      if ([...retainedIds].some((assetId) => !currentAssets.some((asset) => asset.id === assetId))) {
        throw new ForbiddenException("Every retained photo must belong to this profile");
      }
      removedPaths.push(...currentAssets.filter((asset) => !retainedIds.has(asset.id)).map((asset) => asset.storagePath));

      const nextVersion = manifest.version + 1;
      await transaction`
        update walkies.media_asset
        set archived_at = ${now.toISOString()}
        where manifest_id = ${manifest.id} and archived_at is null
      `;

      for (const item of input.items) {
        if (item.assetId) {
          await transaction`
            update walkies.media_asset
            set position = ${item.position}, manifest_version = ${nextVersion}, archived_at = null
            where id = ${item.assetId} and manifest_id = ${manifest.id}
          `;
          continue;
        }
        const upload = uploads.find((candidate) => candidate.id === item.uploadId);
        if (!upload) throw new ForbiddenException("Uploaded photo is not available for this profile");
        await transaction`
          insert into walkies.media_asset (
            id, manifest_id, upload_id, storage_path, mime_type, width, height,
            byte_size, position, manifest_version
          ) values (
            ${randomUUID()}, ${manifest.id}, ${upload.id}, ${upload.storagePath},
            ${upload.mimeType}, ${item.width}, ${item.height}, ${upload.byteSize},
            ${item.position}, ${nextVersion}
          )
        `;
        await transaction`
          update walkies.media_upload set committed_at = ${now.toISOString()} where id = ${upload.id}
        `;
      }

      await transaction`
        update walkies.media_manifest
        set version = ${nextVersion}, updated_at = ${now.toISOString()}
        where id = ${manifest.id}
      `;
      await this.recordMutation(transaction, subject.ownerId, input.subject, nextVersion, now);
      return { version: nextVersion, assets: await this.listAssets(manifest.id, transaction) };
    });

    void this.storage.remove(removedPaths).catch(() => undefined);
    return result;
  }

  async createReadUrl(principal: AuthPrincipal, assetId: string): Promise<{ url: string; expiresAt: string }> {
    const [asset] = await this.database.sql<{ storagePath: string }[]>`
      select ma.storage_path as "storagePath"
      from walkies.media_asset ma
      join walkies.media_manifest mm on mm.id = ma.manifest_id
      join walkies.owner viewer on viewer.auth_user_id = ${principal.authUserId} and viewer.disabled_at is null
      left join walkies.dog d on d.id = mm.dog_id and d.archived_at is null
      where ma.id = ${assetId}
        and ma.archived_at is null
        and (
          coalesce(mm.owner_id, d.owner_id) = viewer.id
          or exists (
            select 1
            from walkies.membership viewer_membership
            join walkies.membership subject_membership
              on subject_membership.pack_id = viewer_membership.pack_id
            where viewer_membership.owner_id = viewer.id
              and viewer_membership.state = 'active'
              and subject_membership.owner_id = coalesce(mm.owner_id, d.owner_id)
              and subject_membership.state = 'active'
              and (mm.owner_id is not null or mm.dog_id = any(subject_membership.dog_ids))
          )
          or exists (
            select 1
            from walkies.membership manager_membership
            join walkies.membership applicant_membership
              on applicant_membership.pack_id = manager_membership.pack_id
            where manager_membership.owner_id = viewer.id
              and manager_membership.state = 'active'
              and manager_membership.role in ('organiser', 'co-organiser')
              and applicant_membership.owner_id = coalesce(mm.owner_id, d.owner_id)
              and applicant_membership.state = 'pending'
              and (mm.owner_id is not null or mm.dog_id = any(applicant_membership.dog_ids))
          )
        )
    `;
    if (!asset) throw new NotFoundException("Photo not found");
    const expiresAt = new Date(Date.now() + 5 * 60_000).toISOString();
    return { url: await this.storage.createSignedRead(asset.storagePath), expiresAt };
  }

  private async requireOwnedSubject(
    principal: AuthPrincipal,
    subject: MediaSubject,
    sql: TransactionSql | DatabaseService["sql"],
  ): Promise<OwnedSubject> {
    if (subject.type === "owner") {
      const [owner] = await sql<OwnedSubject[]>`
        select id as "ownerId", null::uuid as "dogId"
        from walkies.owner
        where auth_user_id = ${principal.authUserId} and disabled_at is null
      `;
      if (!owner) throw new NotFoundException("Owner profile not found");
      return owner;
    }
    const [dog] = await sql<OwnedSubject[]>`
      select o.id as "ownerId", d.id as "dogId"
      from walkies.dog d
      join walkies.owner o on o.id = d.owner_id
      where d.id = ${subject.dogId}
        and o.auth_user_id = ${principal.authUserId}
        and o.disabled_at is null
        and d.archived_at is null
    `;
    if (!dog) throw new NotFoundException("Dog not found");
    return dog;
  }

  private findManifest(subject: OwnedSubject, sql: TransactionSql | DatabaseService["sql"]): Promise<ManifestRecord | undefined> {
    return sql<ManifestRecord[]>`
      select id, version
      from walkies.media_manifest
      where (${subject.dogId}::uuid is null and owner_id = ${subject.ownerId})
         or dog_id = ${subject.dogId}
    `.then((records) => records[0]);
  }

  private async lockOrCreateManifest(subject: OwnedSubject, transaction: TransactionSql): Promise<ManifestRecord> {
    await transaction`
      insert into walkies.media_manifest (owner_id, dog_id)
      values (${subject.dogId ? null : subject.ownerId}, ${subject.dogId})
      on conflict do nothing
    `;
    const [manifest] = await transaction<ManifestRecord[]>`
      select id, version
      from walkies.media_manifest
      where (${subject.dogId}::uuid is null and owner_id = ${subject.ownerId})
         or dog_id = ${subject.dogId}
      for update
    `;
    if (!manifest) throw new Error("Media manifest was not persisted");
    return manifest;
  }

  private async loadUploads(subject: OwnedSubject, uploadIds: string[], now: Date): Promise<UploadRecord[]> {
    if (uploadIds.length === 0) return [];
    const uploads = await this.database.sql<UploadRecord[]>`
      select id, storage_path as "storagePath", mime_type as "mimeType", byte_size as "byteSize",
        expires_at::text as "expiresAt", committed_at::text as "committedAt"
      from walkies.media_upload
      where id in ${this.database.sql(uploadIds)}
        and owner_id is not distinct from ${subject.dogId ? null : subject.ownerId}
        and dog_id is not distinct from ${subject.dogId}
    `;
    if (uploads.length !== new Set(uploadIds).size || uploads.some((upload) => upload.committedAt || new Date(upload.expiresAt) <= now)) {
      throw new ConflictException("An upload is missing, expired or already used");
    }
    return uploads;
  }

  private listAssets(manifestId: string, sql: TransactionSql | DatabaseService["sql"]): Promise<AssetRecord[]> {
    return sql<AssetRecord[]>`
      select id, mime_type as "mimeType", width, height, byte_size as "byteSize",
        position, manifest_version as version, storage_path as "storagePath"
      from walkies.media_asset
      where manifest_id = ${manifestId} and archived_at is null
      order by position
    `;
  }

  private async recordMutation(
    transaction: TransactionSql,
    ownerId: string,
    subject: MediaSubject,
    version: number,
    now: Date,
  ): Promise<void> {
    const subjectId = subject.type === "owner" ? ownerId : subject.dogId;
    const subjectType = subject.type;
    const action = `${subjectType}.photos.updated`;
    const payload = { subjectId, version };
    await transaction`
      insert into walkies.audit_event (
        id, action, actor_type, actor_id, subject_type, subject_id, metadata, occurred_at
      ) values (
        ${randomUUID()}, ${action}, 'owner', ${ownerId}, ${subjectType}, ${subjectId},
        ${transaction.json(payload)}, ${now.toISOString()}
      )
    `;
    await transaction`
      insert into walkies.outbox_event (
        id, event_type, aggregate_type, aggregate_id, schema_version, payload,
        correlation_id, actor_owner_id, occurred_at
      ) values (
        ${randomUUID()}, ${action}, ${subjectType}, ${subjectId}, 1,
        ${transaction.json(payload)}, ${randomUUID()}, ${ownerId}, ${now.toISOString()}
      )
    `;
  }
}