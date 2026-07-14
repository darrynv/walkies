import { randomUUID } from "node:crypto";
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  ownerProfileInputSchema,
  type OwnerProfile,
  type OwnerProfileInput,
} from "@walkies/contracts";
import type { AuthPrincipal } from "../auth/supabase-jwt.verifier.js";
import { DatabaseService } from "../database/database.service.js";

export { ownerProfileInputSchema };
export type { OwnerProfile, OwnerProfileInput };

export function isAtLeastSeventeen(
  birthMonth: number,
  birthYear: number,
  now: Date,
): boolean {
  const currentMonth = now.getUTCMonth() + 1;
  const currentYear = now.getUTCFullYear();
  const ageInYears = currentYear - birthYear;

  if (ageInYears > 17) {
    return true;
  }
  if (ageInYears < 17) {
    return false;
  }

  // Month-only collection cannot prove the birthday has passed within the current month.
  return currentMonth > birthMonth;
}

@Injectable()
export class OwnerService {
  constructor(private readonly database: DatabaseService) {}

  async getProfile(principal: AuthPrincipal): Promise<OwnerProfile> {
    const [owner] = await this.database.sql<OwnerProfile[]>`
      select
        o.id,
        o.first_name as "firstName",
        o.birth_month as "birthMonth",
        o.birth_year as "birthYear",
        o.suburb_code as "suburbCode",
        portrait.asset as portrait
      from walkies.owner o
      left join lateral (
        select jsonb_build_object(
          'id', ma.id,
          'mimeType', ma.mime_type,
          'width', ma.width,
          'height', ma.height,
          'byteSize', ma.byte_size,
          'position', ma.position,
          'version', ma.manifest_version
        ) as asset
        from walkies.media_manifest mm
        join walkies.media_asset ma on ma.manifest_id = mm.id and ma.archived_at is null
        where mm.owner_id = o.id
        order by ma.position
        limit 1
      ) portrait on true
      where o.auth_user_id = ${principal.authUserId}
        and o.disabled_at is null
    `;
    if (!owner) {
      throw new NotFoundException("Owner profile not found");
    }
    return owner;
  }

  async saveProfile(
    principal: AuthPrincipal,
    input: OwnerProfileInput,
    now = new Date(),
  ): Promise<OwnerProfile> {
    if (!isAtLeastSeventeen(input.birthMonth, input.birthYear, now)) {
      throw new BadRequestException("You must be at least 17 years old to use Walkies");
    }

    return this.database.sql.begin(async (transaction) => {
      const [owner] = await transaction<OwnerProfile[]>`
        insert into walkies.owner (
          auth_user_id,
          first_name,
          birth_month,
          birth_year,
          suburb_code
        ) values (
          ${principal.authUserId},
          ${input.firstName},
          ${input.birthMonth},
          ${input.birthYear},
          ${input.suburbCode}
        )
        on conflict (auth_user_id) do update set
          first_name = excluded.first_name,
          birth_month = excluded.birth_month,
          birth_year = excluded.birth_year,
          suburb_code = excluded.suburb_code,
          updated_at = now()
        where walkies.owner.disabled_at is null
        returning
          id,
          first_name as "firstName",
          birth_month as "birthMonth",
          birth_year as "birthYear",
          suburb_code as "suburbCode",
          null::jsonb as portrait
      `;

      if (!owner) {
        throw new ForbiddenException("This Walkies account is disabled");
      }

      const occurredAt = now.toISOString();
      await transaction`
        insert into walkies.audit_event (
          id, action, actor_type, actor_id, subject_type, subject_id, metadata, occurred_at
        ) values (
          ${randomUUID()},
          'owner.profile.saved',
          'owner',
          ${owner.id},
          'owner',
          ${owner.id},
          ${transaction.json({ authUserId: principal.authUserId })},
          ${occurredAt}
        )
      `;

      await transaction`
        insert into walkies.outbox_event (
          id, event_type, aggregate_type, aggregate_id, schema_version,
          payload, correlation_id, actor_owner_id, occurred_at
        ) values (
          ${randomUUID()},
          'owner.profile.saved',
          'owner',
          ${owner.id},
          1,
          ${transaction.json({ ownerId: owner.id })},
          ${randomUUID()},
          ${owner.id},
          ${occurredAt}
        )
      `;

      return owner;
    });
  }
}