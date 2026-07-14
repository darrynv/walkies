import { createHash, randomUUID } from "node:crypto";
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type {
  MembershipDecisionInput,
  PackInput,
  PackInvitation,
  PackInvitationInput,
  PackJoinInput,
  PackMembershipSummary,
  PackSummary,
} from "@walkies/contracts";
import type { TransactionSql } from "postgres";
import type { AuthPrincipal } from "../auth/supabase-jwt.verifier.js";
import { DatabaseService } from "../database/database.service.js";

interface OwnerRecord { id: string }
interface PackAccessRecord { ownerId: string; role: "organiser" | "co-organiser" | "member"; state: string }
interface PackRecord extends PackSummary { requestFingerprint: string | null }
interface IdempotentMembershipRecord extends PackMembershipSummary { requestFingerprint: string | null }
interface IdempotentInvitationRecord {
  code: string;
  expiresAt: string;
  maxUses: number;
  useCount: number;
  requestFingerprint: string | null;
}

function fingerprint(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

function slugify(name: string, suffix: string): string {
  const base = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 90) || "pack";
  return `${base}-${suffix.slice(0, 8)}`;
}

function invitationToken(ownerId: string, packId: string, idempotencyKey: string): string {
  const hex = createHash("sha256").update(`${ownerId}:${packId}:${idempotencyKey}`).digest("hex");
  return `${hex.slice(0,8)}-${hex.slice(8,12)}-4${hex.slice(13,16)}-a${hex.slice(17,20)}-${hex.slice(20,32)}`;
}

@Injectable()
export class PackService {
  constructor(private readonly database: DatabaseService) {}

  async create(principal: AuthPrincipal, input: PackInput, idempotencyKey: string, now = new Date()): Promise<PackSummary> {
    return this.database.sql.begin(async (tx) => {
      const [owner] = await tx<OwnerRecord[]>`select id from walkies.owner where auth_user_id=${principal.authUserId} and disabled_at is null`;
      if (!owner) throw new ConflictException("Complete your owner profile before creating a Pack");
      const ownedDogs = await tx<{ id: string }[]>`select id from walkies.dog where owner_id=${owner.id} and id in ${tx(input.dogIds)} and archived_at is null`;
      if (ownedDogs.length !== new Set(input.dogIds).size) throw new ForbiddenException("Every Pack dog must belong to you");

      const requestFingerprint = fingerprint(input);
      await tx`select pg_advisory_xact_lock(hashtextextended(${`${owner.id}:${idempotencyKey}`},0))`;
      const [existing] = await tx<PackRecord[]>`
        select p.id,p.name,p.slug,p.description,p.focus,p.suburb_code as "suburbCode",p.visibility,p.rules,
          p.joining_questions as "joiningQuestions",m.dog_ids as "dogIds",1::integer as "memberCount",
          m.role as "currentOwnerRole",m.state as "currentMembershipState",
          p.create_request_fingerprint as "requestFingerprint"
        from walkies.pack p join walkies.membership m on m.pack_id=p.id and m.owner_id=${owner.id}
        where p.created_by_owner_id=${owner.id} and p.create_idempotency_key=${idempotencyKey}
      `;
      if (existing) {
        if (existing.requestFingerprint !== requestFingerprint) throw new ConflictException("Idempotency key was already used for different Pack details");
        return existing;
      }

      const packId = randomUUID();
      const slug = slugify(input.name, packId);
      await tx`
        insert into walkies.pack(id,name,slug,description,focus,visibility,suburb_code,rules,joining_questions,created_by_owner_id,create_idempotency_key,create_request_fingerprint)
        values(${packId},${input.name},${slug},${input.description},${input.focus},${input.visibility},${input.suburbCode},${input.rules},${input.joiningQuestions},${owner.id},${idempotencyKey},${requestFingerprint})
      `;
      await tx`insert into walkies.membership(pack_id,owner_id,role,state,dog_ids,answers,joined_at,decided_at) values(${packId},${owner.id},'organiser','active',${input.dogIds},'{}',${now.toISOString()},${now.toISOString()})`;
      await this.recordMutation(tx,"pack.created",packId,owner.id,{ packId },now);
      return { ...input, id: packId, slug, memberCount: 1, currentOwnerRole: "organiser", currentMembershipState: "active" };
    });
  }

  async list(principal: AuthPrincipal): Promise<PackSummary[]> {
    return this.database.sql<PackSummary[]>`
      select p.id,p.name,p.slug,p.description,p.focus,p.suburb_code as "suburbCode",p.visibility,p.rules,
        p.joining_questions as "joiningQuestions",coalesce(m.dog_ids,'{}') as "dogIds",
        count(active.owner_id)::integer as "memberCount",m.role as "currentOwnerRole",m.state as "currentMembershipState"
      from walkies.pack p
      join walkies.owner viewer on viewer.auth_user_id=${principal.authUserId} and viewer.disabled_at is null
      left join walkies.membership m on m.pack_id=p.id and m.owner_id=viewer.id and m.state in ('active','pending')
      left join walkies.membership active on active.pack_id=p.id and active.state='active'
      where p.archived_at is null and (p.visibility <> 'hidden' or m.owner_id is not null)
      group by p.id,m.dog_ids,m.role,m.state
      order by p.created_at desc
    `;
  }

  async get(principal: AuthPrincipal, packId: string): Promise<PackSummary> {
    const packs = await this.list(principal);
    const pack = packs.find((candidate) => candidate.id === packId);
    if (!pack) throw new NotFoundException("Pack not found");
    return pack;
  }

  async join(principal: AuthPrincipal, packId: string, input: PackJoinInput, idempotencyKey: string, now = new Date()): Promise<PackMembershipSummary> {
    return this.database.sql.begin(async (tx) => {
      const [owner] = await tx<OwnerRecord[]>`select id from walkies.owner where auth_user_id=${principal.authUserId} and disabled_at is null`;
      if (!owner) throw new ConflictException("Complete your owner profile before joining a Pack");
      const [pack] = await tx<{ visibility: "open" | "request-to-join" | "hidden"; joiningQuestions: string[] }[]>`select visibility,joining_questions as "joiningQuestions" from walkies.pack where id=${packId}`;
      if (!pack) throw new NotFoundException("Pack not found");
      const dogs = await tx<{ id: string }[]>`select id from walkies.dog where owner_id=${owner.id} and id in ${tx(input.dogIds)} and archived_at is null`;
      if (dogs.length !== new Set(input.dogIds).size) throw new ForbiddenException("Every joining dog must belong to you");
      if (input.answers.length !== pack.joiningQuestions.length) throw new ConflictException("Answer every Pack joining question");

      const requestFingerprint = fingerprint(input);
      await tx`select pg_advisory_xact_lock(hashtextextended(${`${owner.id}:${packId}`},0))`;
      const [existing] = await tx<IdempotentMembershipRecord[]>`
        select m.owner_id as "ownerId",o.first_name as "firstName",m.role,m.state,m.dog_ids as "dogIds",m.answers,m.joined_at::text as "joinedAt",m.request_fingerprint as "requestFingerprint"
        from walkies.membership m join walkies.owner o on o.id=m.owner_id
        where m.pack_id=${packId} and m.owner_id=${owner.id} and m.request_idempotency_key=${idempotencyKey}
      `;
      if (existing) {
        if (existing.requestFingerprint !== requestFingerprint) throw new ConflictException("Idempotency key was already used for a different join request");
        return existing;
      }

      if (pack.visibility === "hidden" || input.invitationCode) {
        if (!input.invitationCode) throw new NotFoundException("Pack not found");
        const tokenDigest = fingerprint(input.invitationCode);
        const [invite] = await tx<{ code: string }[]>`
          update walkies.pack_invitation set use_count=use_count+1
          where token_digest=${tokenDigest} and pack_id=${packId} and revoked_at is null and expires_at>${now.toISOString()} and use_count<max_uses
          returning code
        `;
        if (!invite) throw new NotFoundException("Invitation is invalid or expired");
      }

      const state = pack.visibility === "request-to-join" && !input.invitationCode ? "pending" : "active";
      const [membership] = await tx<PackMembershipSummary[]>`
        insert into walkies.membership(pack_id,owner_id,role,state,dog_ids,answers,joined_at,decided_at,request_idempotency_key,request_fingerprint)
        values(${packId},${owner.id},'member',${state},${input.dogIds},${input.answers},${now.toISOString()},${state === "active" ? now.toISOString() : null},${idempotencyKey},${requestFingerprint})
        on conflict(pack_id,owner_id) do update set
          role='member',
          state=excluded.state,
          dog_ids=excluded.dog_ids,
          answers=excluded.answers,
          joined_at=excluded.joined_at,
          decided_at=excluded.decided_at,
          request_idempotency_key=excluded.request_idempotency_key,
          request_fingerprint=excluded.request_fingerprint
        where walkies.membership.state in ('declined','removed')
        returning owner_id as "ownerId",(select first_name from walkies.owner where id=owner_id) as "firstName",role,state,dog_ids as "dogIds",answers,joined_at::text as "joinedAt"
      `;
      if (!membership) throw new ConflictException("You already have an active or pending Pack membership");
      await this.recordMutation(tx,"pack.membership.requested",packId,owner.id,{ packId, state },now);
      return membership;
    });
  }

  async members(principal: AuthPrincipal, packId: string): Promise<PackMembershipSummary[]> {
    return this.database.sql.begin(async (tx) => {
      await this.requireManager(principal, packId, tx);
      return tx<PackMembershipSummary[]>`
        select m.owner_id as "ownerId",o.first_name as "firstName",m.role,m.state,m.dog_ids as "dogIds",m.answers,m.joined_at::text as "joinedAt"
        from walkies.membership m join walkies.owner o on o.id=m.owner_id
        where m.pack_id=${packId} and m.state in ('active','pending') order by m.joined_at
      `;
    });
  }

  async decide(principal: AuthPrincipal, packId: string, ownerId: string, input: MembershipDecisionInput, now = new Date()): Promise<PackMembershipSummary> {
    const role = input.role ?? "member";
    if (role === "organiser") throw new ConflictException("Organiser transfer is not supported in Release 1");
    return this.database.sql.begin(async (tx) => {
      const manager = await this.requireManager(principal, packId, tx);
      const [target] = await tx<{ role: string; state: string }[]>`
        select role,state from walkies.membership where pack_id=${packId} and owner_id=${ownerId} for update
      `;
      if (!target) throw new NotFoundException("Membership not found");
      if (target.role === "organiser" && target.state === "active") {
        throw new ConflictException("The active organiser cannot be removed or demoted");
      }
      const [membership] = await tx<PackMembershipSummary[]>`
        update walkies.membership m set state=${input.state},role=${role},decided_at=${now.toISOString()}
        from walkies.owner o where m.pack_id=${packId} and m.owner_id=${ownerId} and o.id=m.owner_id
        returning m.owner_id as "ownerId",o.first_name as "firstName",m.role,m.state,m.dog_ids as "dogIds",m.answers,m.joined_at::text as "joinedAt"
      `;
      if (!membership) throw new NotFoundException("Membership not found");
      await this.recordMutation(tx,"pack.membership.decided",packId,manager.ownerId,{ packId, memberOwnerId: ownerId, state: input.state },now);
      return membership;
    });
  }

  async createInvitation(principal: AuthPrincipal, packId: string, input: PackInvitationInput, idempotencyKey: string, now = new Date()): Promise<PackInvitation> {
    if (new Date(input.expiresAt) <= now) throw new ConflictException("Invitation expiry must be in the future");
    const requestFingerprint = fingerprint(input);
    return this.database.sql.begin(async (tx) => {
      const manager = await this.requireManager(principal, packId, tx);
      const code = invitationToken(manager.ownerId, packId, idempotencyKey);
      const tokenDigest = fingerprint(code);
      await tx`select pg_advisory_xact_lock(hashtextextended(${`${manager.ownerId}:${packId}:${idempotencyKey}`},0))`;
      const [existing] = await tx<IdempotentInvitationRecord[]>`
        select code,expires_at::text as "expiresAt",max_uses as "maxUses",use_count as "useCount",request_fingerprint as "requestFingerprint"
        from walkies.pack_invitation where pack_id=${packId} and created_by_owner_id=${manager.ownerId} and idempotency_key=${idempotencyKey}
      `;
      if (existing) {
        if (existing.requestFingerprint !== requestFingerprint) throw new ConflictException("Idempotency key was already used for a different invitation");
        return { invitationId: existing.code, code, expiresAt: existing.expiresAt, maxUses: existing.maxUses, useCount: existing.useCount };
      }
      await tx`insert into walkies.pack_invitation(code,pack_id,created_by_owner_id,expires_at,max_uses,token_digest,idempotency_key,request_fingerprint) values(${randomUUID()},${packId},${manager.ownerId},${input.expiresAt},${input.maxUses},${tokenDigest},${idempotencyKey},${requestFingerprint}) returning code`;
      const [created] = await tx<{ invitationId: string }[]>`select code as "invitationId" from walkies.pack_invitation where token_digest=${tokenDigest}`;
      if (!created) throw new Error("Invitation was not persisted");
      await this.recordMutation(tx,"pack.invitation.created",packId,manager.ownerId,{ packId, invitationId: created.invitationId },now);
      return { invitationId: created.invitationId, code, expiresAt: input.expiresAt, maxUses: input.maxUses, useCount: 0 };
    });
  }

  async lookupInvitation(principal: AuthPrincipal, code: string, now = new Date()): Promise<PackSummary> {
    const tokenDigest = fingerprint(code);
    const [pack] = await this.database.sql<PackSummary[]>`
      select p.id,p.name,p.slug,p.description,p.focus,p.suburb_code as "suburbCode",p.visibility,p.rules,
        p.joining_questions as "joiningQuestions",'{}'::uuid[] as "dogIds",
        (select count(*)::integer from walkies.membership m where m.pack_id=p.id and m.state='active') as "memberCount",
        null::walkies.pack_role as "currentOwnerRole",null::walkies.membership_state as "currentMembershipState"
      from walkies.pack_invitation i join walkies.pack p on p.id=i.pack_id
      join walkies.owner viewer on viewer.auth_user_id=${principal.authUserId} and viewer.disabled_at is null
      where p.archived_at is null and i.token_digest=${tokenDigest} and i.revoked_at is null and i.expires_at>${now.toISOString()} and i.use_count<i.max_uses
    `;
    if (!pack) throw new NotFoundException("Invitation is invalid or expired");
    return pack;
  }

  private async requireManager(principal: AuthPrincipal, packId: string, tx: TransactionSql): Promise<PackAccessRecord> {
    const [access] = await tx<PackAccessRecord[]>`
      select m.owner_id as "ownerId",m.role,m.state from walkies.membership m join walkies.owner o on o.id=m.owner_id
      where m.pack_id=${packId} and o.auth_user_id=${principal.authUserId} and o.disabled_at is null and m.state='active' and m.role in ('organiser','co-organiser')
      for update of m
    `;
    if (!access) throw new ForbiddenException("Pack organiser access is required");
    return access;
  }

  private async recordMutation(tx: TransactionSql, action: string, packId: string, ownerId: string, payload: Record<string,string>, now: Date): Promise<void> {
    const occurredAt = now.toISOString();
    await tx`insert into walkies.audit_event(id,action,actor_type,actor_id,subject_type,subject_id,metadata,occurred_at) values(${randomUUID()},${action},'owner',${ownerId},'pack',${packId},${tx.json(payload)},${occurredAt})`;
    await tx`insert into walkies.outbox_event(id,event_type,aggregate_type,aggregate_id,schema_version,payload,correlation_id,actor_owner_id,occurred_at) values(${randomUUID()},${action},'pack',${packId},1,${tx.json(payload)},${randomUUID()},${ownerId},${occurredAt})`;
  }
}