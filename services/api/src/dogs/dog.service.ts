import { createHash, randomUUID } from "node:crypto";
import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import {
  temperamentModelVersion,
  type DogInput,
  type DogSummary,
  type TemperamentProfile,
  type TemperamentProfileInput,
} from "@walkies/contracts";
import type { TransactionSql } from "postgres";
import type { AuthPrincipal } from "../auth/supabase-jwt.verifier.js";
import { DatabaseService } from "../database/database.service.js";

interface OwnerRecord {
  id: string;
}

interface DogOwnershipRecord {
  id: string;
  ownerId: string;
}

interface IdempotentDogRecord extends DogSummary {
  requestFingerprint: string | null;
}

interface IdempotentTemperamentRecord {
  profile: TemperamentProfile;
  requestFingerprint: string | null;
}

function requestFingerprint(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

@Injectable()
export class DogService {
  constructor(private readonly database: DatabaseService) {}

  async create(
    principal: AuthPrincipal,
    input: DogInput,
    idempotencyKey: string,
    now = new Date(),
  ): Promise<DogSummary> {
    return this.database.sql.begin(async (transaction) => {
      const fingerprint = requestFingerprint(input);
      const [owner] = await transaction<OwnerRecord[]>`
        select id
        from walkies.owner
        where auth_user_id = ${principal.authUserId}
          and disabled_at is null
      `;
      if (!owner) {
        throw new ConflictException("Complete your owner profile before adding a dog");
      }

      await transaction`
        select pg_advisory_xact_lock(
          hashtextextended(${`${owner.id}:${idempotencyKey}`}, 0)
        )
      `;
      const [existing] = await transaction<IdempotentDogRecord[]>`
        select
          id,
          name,
          breed_labels as "breedLabels",
          sex,
          desexed,
          date_of_birth::text as "dateOfBirth",
          council_registration_confirmed as "councilRegistrationConfirmed",
          discoverable,
          null::integer as "currentTemperamentRevision",
          '[]'::jsonb as photos,
          create_request_fingerprint as "requestFingerprint"
        from walkies.dog
        where owner_id = ${owner.id}
          and create_idempotency_key = ${idempotencyKey}
      `;
      if (existing) {
        if (existing.requestFingerprint !== fingerprint) {
          throw new ConflictException("Idempotency key was already used for different dog details");
        }
        return existing;
      }

      const [dog] = await transaction<DogSummary[]>`
        insert into walkies.dog (
          owner_id,
          name,
          breed_labels,
          sex,
          desexed,
          date_of_birth,
          council_registration_confirmed,
          create_idempotency_key,
          create_request_fingerprint
        ) values (
          ${owner.id},
          ${input.name},
          ${input.breedLabels},
          ${input.sex},
          ${input.desexed},
          ${input.dateOfBirth},
          ${input.councilRegistrationConfirmed},
          ${idempotencyKey},
          ${fingerprint}
        )
        returning
          id,
          name,
          breed_labels as "breedLabels",
          sex,
          desexed,
          date_of_birth::text as "dateOfBirth",
          council_registration_confirmed as "councilRegistrationConfirmed",
          discoverable,
          null::integer as "currentTemperamentRevision",
          '[]'::jsonb as photos
      `;
      if (!dog) {
        throw new Error("Dog was not persisted");
      }

      await this.recordMutation(transaction, {
        action: "dog.created",
        aggregateId: dog.id,
        ownerId: owner.id,
        occurredAt: now,
        payload: { dogId: dog.id },
      });
      return dog;
    });
  }

  async list(principal: AuthPrincipal): Promise<DogSummary[]> {
    return this.database.sql<DogSummary[]>`
      select
        d.id,
        d.name,
        d.breed_labels as "breedLabels",
        d.sex,
        d.desexed,
        d.date_of_birth::text as "dateOfBirth",
        d.council_registration_confirmed as "councilRegistrationConfirmed",
        d.discoverable,
        latest.revision_number as "currentTemperamentRevision",
        coalesce(media.photos, '[]'::jsonb) as photos
      from walkies.dog d
      join walkies.owner o on o.id = d.owner_id
      left join lateral (
        select revision_number
        from walkies.temperament_profile_revision tpr
        where tpr.dog_id = d.id
        order by revision_number desc
        limit 1
      ) latest on true
      left join lateral (
        select jsonb_agg(
          jsonb_build_object(
            'id', ma.id,
            'mimeType', ma.mime_type,
            'width', ma.width,
            'height', ma.height,
            'byteSize', ma.byte_size,
            'position', ma.position,
            'version', ma.manifest_version
          ) order by ma.position
        ) as photos
        from walkies.media_manifest mm
        join walkies.media_asset ma on ma.manifest_id = mm.id and ma.archived_at is null
        where mm.dog_id = d.id
      ) media on true
      where o.auth_user_id = ${principal.authUserId}
        and o.disabled_at is null
        and d.archived_at is null
      order by d.created_at, d.id
    `;
  }

  async appendTemperamentRevision(
    principal: AuthPrincipal,
    dogId: string,
    input: TemperamentProfileInput,
    idempotencyKey: string,
    now = new Date(),
  ): Promise<TemperamentProfile> {
    return this.database.sql.begin(async (transaction) => {
      const fingerprint = requestFingerprint(input);
      await transaction`select pg_advisory_xact_lock(hashtextextended(${dogId}, 0))`;
      const [dog] = await transaction<DogOwnershipRecord[]>`
        select d.id, d.owner_id as "ownerId"
        from walkies.dog d
        join walkies.owner o on o.id = d.owner_id
        where d.id = ${dogId}
          and o.auth_user_id = ${principal.authUserId}
          and o.disabled_at is null
          and d.archived_at is null
      `;
      if (!dog) {
        throw new NotFoundException("Dog not found");
      }

      const [existing] = await transaction<IdempotentTemperamentRecord[]>`
        select profile, request_fingerprint as "requestFingerprint"
        from walkies.temperament_profile_revision
        where dog_id = ${dog.id}
          and idempotency_key = ${idempotencyKey}
      `;
      if (existing) {
        if (existing.requestFingerprint !== fingerprint) {
          throw new ConflictException(
            "Idempotency key was already used for a different temperament profile",
          );
        }
        return existing.profile;
      }

      const [next] = await transaction<{ revisionNumber: number }[]>`
        select coalesce(max(revision_number), 0)::integer + 1 as "revisionNumber"
        from walkies.temperament_profile_revision
        where dog_id = ${dog.id}
      `;
      if (!next) {
        throw new Error("Could not allocate a temperament revision");
      }

      const profile: TemperamentProfile = {
        ...input,
        revisionId: randomUUID(),
        revisionNumber: next.revisionNumber,
        modelVersion: temperamentModelVersion,
        dogId: dog.id,
      };

      await transaction`
        insert into walkies.temperament_profile_revision (
          id, dog_id, revision_number, model_version, profile, created_by_owner_id,
          idempotency_key, request_fingerprint, created_at
        ) values (
          ${profile.revisionId},
          ${dog.id},
          ${profile.revisionNumber},
          ${profile.modelVersion},
          ${transaction.json(profile)},
          ${dog.ownerId},
          ${idempotencyKey},
          ${fingerprint},
          ${now.toISOString()}
        )
      `;

      await this.recordMutation(transaction, {
        action: "dog.temperament.updated",
        aggregateId: dog.id,
        ownerId: dog.ownerId,
        occurredAt: now,
        payload: {
          dogId: dog.id,
          profileRevisionId: profile.revisionId,
          revisionNumber: profile.revisionNumber,
          modelVersion: profile.modelVersion,
        },
      });
      return profile;
    });
  }

  async getCurrentTemperament(
    principal: AuthPrincipal,
    dogId: string,
  ): Promise<TemperamentProfile> {
    const [record] = await this.database.sql<{ profile: TemperamentProfile }[]>`
      select tpr.profile
      from walkies.temperament_profile_revision tpr
      join walkies.dog d on d.id = tpr.dog_id
      join walkies.owner o on o.id = d.owner_id
      where d.id = ${dogId}
        and o.auth_user_id = ${principal.authUserId}
        and o.disabled_at is null
        and d.archived_at is null
      order by tpr.revision_number desc
      limit 1
    `;
    if (!record) {
      throw new NotFoundException("Temperament profile not found");
    }
    return record.profile;
  }

  private async recordMutation(
    transaction: TransactionSql,
    mutation: {
      action: string;
      aggregateId: string;
      ownerId: string;
      occurredAt: Date;
      payload: Record<string, string | number | boolean | null>;
    },
  ): Promise<void> {
    const occurredAt = mutation.occurredAt.toISOString();
    await transaction`
      insert into walkies.audit_event (
        id, action, actor_type, actor_id, subject_type, subject_id, metadata, occurred_at
      ) values (
        ${randomUUID()},
        ${mutation.action},
        'owner',
        ${mutation.ownerId},
        'dog',
        ${mutation.aggregateId},
        ${transaction.json(mutation.payload)},
        ${occurredAt}
      )
    `;
    await transaction`
      insert into walkies.outbox_event (
        id, event_type, aggregate_type, aggregate_id, schema_version,
        payload, correlation_id, actor_owner_id, occurred_at
      ) values (
        ${randomUUID()},
        ${mutation.action},
        'dog',
        ${mutation.aggregateId},
        1,
        ${transaction.json(mutation.payload)},
        ${randomUUID()},
        ${mutation.ownerId},
        ${occurredAt}
      )
    `;
  }
}