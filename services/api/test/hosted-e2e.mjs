import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import postgres from "postgres";

const required = [
  "SUPABASE_URL",
  "SUPABASE_PUBLISHABLE_KEY",
  "TEST_USER_EMAIL",
  "TEST_USER_PASSWORD",
  "DATABASE_URL",
  "DATABASE_CA_CERT_PATH",
];

for (const name of required) {
  if (!process.env[name]) throw new Error(`${name} is required`);
}

const apiUrl = process.env.E2E_API_URL ?? "http://127.0.0.1:3000";
const runId = randomUUID();
const dogKey = randomUUID();
const temperamentKey = randomUUID();
const packKey = randomUUID();
const invitationKey = randomUUID();

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function api(path, token, init = {}) {
  const response = await fetch(`${apiUrl}${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      ...init.headers,
    },
  });
  const body = await response.json().catch(() => null);
  return { status: response.status, body };
}

const authResponse = await fetch(`${process.env.SUPABASE_URL}/auth/v1/token?grant_type=password`, {
  method: "POST",
  headers: {
    apikey: process.env.SUPABASE_PUBLISHABLE_KEY,
    "content-type": "application/json",
  },
  body: JSON.stringify({
    email: process.env.TEST_USER_EMAIL,
    password: process.env.TEST_USER_PASSWORD,
  }),
});
const auth = await authResponse.json();
assert(authResponse.ok && typeof auth.access_token === "string", "Test user authentication failed");
const token = auth.access_token;
const authUserId = auth.user?.id;
assert(typeof authUserId === "string", "Authenticated user ID is unavailable");

const ownerInput = {
  firstName: "E2E",
  birthMonth: 1,
  birthYear: 1990,
  suburbCode: "2000",
};
const owner = await api("/v1/owners/me", token, {
  method: "PUT",
  body: JSON.stringify(ownerInput),
});
assert(owner.status === 200, `Owner save returned ${owner.status}`);

const dogInput = {
  name: `E2E-${runId.slice(0, 8)}`,
  breedLabels: ["Integration fixture"],
  sex: "female",
  desexed: true,
  dateOfBirth: "2022-01-01",
  councilRegistrationConfirmed: true,
};
const dogCreate = await api("/v1/dogs", token, {
  method: "POST",
  headers: { "x-idempotency-key": dogKey },
  body: JSON.stringify(dogInput),
});
assert(dogCreate.status === 201, `Dog create returned ${dogCreate.status}`);
const dog = dogCreate.body;
assert(typeof dog?.id === "string", "Dog ID is unavailable");

const dogReplay = await api("/v1/dogs", token, {
  method: "POST",
  headers: { "x-idempotency-key": dogKey },
  body: JSON.stringify(dogInput),
});
assert(dogReplay.status === 201 && dogReplay.body?.id === dog.id, "Dog replay was not idempotent");

const dogCollision = await api("/v1/dogs", token, {
  method: "POST",
  headers: { "x-idempotency-key": dogKey },
  body: JSON.stringify({ ...dogInput, name: "Different request" }),
});
assert(dogCollision.status === 409, `Dog idempotency collision returned ${dogCollision.status}`);

const temperamentInput = {
  weightClass: "medium",
  dogSociability: 4,
  peopleSociability: 3,
  energy: 4,
  staminaMinutes: 60,
  playStyles: ["parallel-walker"],
  triggers: [],
  protocols: ["on-lead-only"],
  vaccinationTier: "unknown",
  vaccinationDate: null,
  parasitePreventionCurrent: null,
};
const temperamentCreate = await api(`/v1/dogs/${dog.id}/temperament-revisions`, token, {
  method: "POST",
  headers: { "x-idempotency-key": temperamentKey },
  body: JSON.stringify(temperamentInput),
});
assert(temperamentCreate.status === 201, `Temperament create returned ${temperamentCreate.status}`);
const temperament = temperamentCreate.body;
assert(temperament?.revisionNumber === 1, "First temperament revision is not revision 1");

const temperamentReplay = await api(`/v1/dogs/${dog.id}/temperament-revisions`, token, {
  method: "POST",
  headers: { "x-idempotency-key": temperamentKey },
  body: JSON.stringify(temperamentInput),
});
assert(
  temperamentReplay.status === 201 && temperamentReplay.body?.revisionId === temperament.revisionId,
  "Temperament replay was not idempotent",
);

const temperamentCollision = await api(`/v1/dogs/${dog.id}/temperament-revisions`, token, {
  method: "POST",
  headers: { "x-idempotency-key": temperamentKey },
  body: JSON.stringify({ ...temperamentInput, energy: 2 }),
});
assert(
  temperamentCollision.status === 409,
  `Temperament idempotency collision returned ${temperamentCollision.status}`,
);

const packInput = {
  name: `E2E Pack ${runId.slice(0, 8)}`,
  description: "Retained automated integration fixture",
  focus: "Integration testing",
  suburbCode: "2000",
  visibility: "request-to-join",
  rules: ["Use respectful introductions"],
  joiningQuestions: ["What kind of walk suits your dog?"],
  dogIds: [dog.id],
};
const packCreate = await api("/v1/packs", token, {
  method: "POST",
  headers: { "x-idempotency-key": packKey },
  body: JSON.stringify(packInput),
});
assert(packCreate.status === 201, `Pack create returned ${packCreate.status}`);
const pack = packCreate.body;
assert(typeof pack?.id === "string", "Pack ID is unavailable");

const packReplay = await api("/v1/packs", token, {
  method: "POST",
  headers: { "x-idempotency-key": packKey },
  body: JSON.stringify(packInput),
});
assert(packReplay.status === 201 && packReplay.body?.id === pack.id, "Pack replay was not idempotent");

const packCollision = await api("/v1/packs", token, {
  method: "POST",
  headers: { "x-idempotency-key": packKey },
  body: JSON.stringify({ ...packInput, name: "Different Pack request" }),
});
assert(packCollision.status === 409, `Pack idempotency collision returned ${packCollision.status}`);

const packList = await api("/v1/packs", token);
assert(packList.status === 200 && packList.body.some((candidate) => candidate.id === pack.id), "Created Pack is not discoverable");
const packMembers = await api(`/v1/packs/${pack.id}/members`, token);
assert(packMembers.status === 200 && packMembers.body.length === 1 && packMembers.body[0].role === "organiser", "Pack organiser roster invariant failed");
const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
const invitation = await api(`/v1/packs/${pack.id}/invitations`, token, {
  method: "POST",
  headers: { "x-idempotency-key": invitationKey },
  body: JSON.stringify({ expiresAt, maxUses: 5 }),
});
assert(invitation.status === 201 && typeof invitation.body?.code === "string", "Pack invitation creation failed");
const invitationReplay = await api(`/v1/packs/${pack.id}/invitations`, token, {
  method: "POST",
  headers: { "x-idempotency-key": invitationKey },
  body: JSON.stringify({ expiresAt, maxUses: 5 }),
});
assert(invitationReplay.status === 201 && invitationReplay.body?.code === invitation.body.code, "Invitation replay was not idempotent");
const invitationLookup = await api("/v1/packs/invitation/lookup", token, {
  method: "POST",
  body: JSON.stringify({ code: invitation.body.code }),
});
assert(invitationLookup.status === 201 && invitationLookup.body?.id === pack.id, "Invitation lookup failed");

const caPath = resolve(process.cwd(), "../..", process.env.DATABASE_CA_CERT_PATH);
const sql = postgres(process.env.DATABASE_URL, {
  ssl: { ca: readFileSync(caPath, "utf8"), rejectUnauthorized: true },
  prepare: false,
  max: 1,
});

try {
  const [ownerRow] = await sql`
    select id from walkies.owner where auth_user_id = ${authUserId} and disabled_at is null
  `;
  assert(ownerRow, "Active owner row was not found");

  const [dogCount] = await sql`
    select count(*)::integer as count
    from walkies.dog
    where id = ${dog.id}
      and owner_id = ${ownerRow.id}
      and create_idempotency_key = ${dogKey}
      and create_request_fingerprint is not null
      and discoverable = false
  `;
  assert(dogCount.count === 1, "Dog persistence or privacy invariant failed");

  const [temperamentCount] = await sql`
    select count(*)::integer as count
    from walkies.temperament_profile_revision
    where dog_id = ${dog.id}
      and idempotency_key = ${temperamentKey}
      and request_fingerprint is not null
      and revision_number = 1
      and model_version = 'temperament-v1'
  `;
  assert(temperamentCount.count === 1, "Temperament persistence invariant failed");

  const events = await sql`
    select action, count(*)::integer as count
    from walkies.audit_event
    where subject_id = ${dog.id}
      and action in ('dog.created', 'dog.temperament.updated')
    group by action
    order by action
  `;
  assert(events.length === 2 && events.every((event) => event.count === 1), "Audit event invariant failed");

  const outbox = await sql`
    select event_type, count(*)::integer as count
    from walkies.outbox_event
    where aggregate_id = ${dog.id}
      and event_type in ('dog.created', 'dog.temperament.updated')
    group by event_type
    order by event_type
  `;
  assert(outbox.length === 2 && outbox.every((event) => event.count === 1), "Outbox event invariant failed");

  const [packCount] = await sql`
    select count(*)::integer as count
    from walkies.pack p
    join walkies.membership m on m.pack_id=p.id
    where p.id=${pack.id} and p.created_by_owner_id=${ownerRow.id}
      and p.create_idempotency_key=${packKey} and p.create_request_fingerprint is not null
      and m.owner_id=${ownerRow.id} and m.role='organiser' and m.state='active'
      and m.dog_ids=${[dog.id]}
  `;
  assert(packCount.count === 1, "Pack persistence or organiser invariant failed");
  const packEvents = await sql`
    select action,count(*)::integer as count from walkies.audit_event
    where subject_id=${pack.id} and action in ('pack.created','pack.invitation.created')
    group by action order by action
  `;
  assert(packEvents.length === 2 && packEvents.every((event) => event.count === 1), "Pack audit invariant failed");
  const packOutbox = await sql`
    select event_type,count(*)::integer as count from walkies.outbox_event
    where aggregate_id=${pack.id} and event_type in ('pack.created','pack.invitation.created')
    group by event_type order by event_type
  `;
  assert(packOutbox.length === 2 && packOutbox.every((event) => event.count === 1), "Pack outbox invariant failed");
  const [invitationStorage] = await sql`
    select count(*)::integer as count,
      bool_and(token_digest is not null) as digested,
      bool_and(idempotency_key=${invitationKey}) as idempotent
    from walkies.pack_invitation
    where pack_id=${pack.id} and idempotency_key=${invitationKey}
  `;
  assert(invitationStorage.count === 1 && invitationStorage.digested && invitationStorage.idempotent, "Invitation storage invariant failed");
  const [rawTokenExposure] = await sql`
    select
      (select count(*)::integer from walkies.audit_event where subject_id=${pack.id} and metadata::text like ${`%${invitation.body.code}%`})
      + (select count(*)::integer from walkies.outbox_event where aggregate_id=${pack.id} and payload::text like ${`%${invitation.body.code}%`}) as count
  `;
  assert(rawTokenExposure.count === 0, "Raw invitation token was exposed in events");
  let organiserMutationBlocked = false;
  try {
    await sql.begin(async (transaction) => {
      await transaction`
        update walkies.membership set role='member'
        where pack_id=${pack.id} and owner_id=${ownerRow.id}
      `;
    });
  } catch (error) {
    organiserMutationBlocked = String(error.message).includes("immutable");
  }
  assert(organiserMutationBlocked, "Active organiser mutation was not blocked");

  await sql.begin(async (transaction) => {
    await transaction`update walkies.pack set archived_at=now() where id=${pack.id}`;
    await transaction`update walkies.dog set archived_at=now() where id=${dog.id}`;
  });

  console.log(JSON.stringify({
    authenticated: true,
    ownerPersisted: true,
    dogRows: dogCount.count,
    temperamentRows: temperamentCount.count,
    dogReplayStable: true,
    temperamentReplayStable: true,
    collisionProtection: true,
    auditEvents: Object.fromEntries(events.map((event) => [event.action, event.count])),
    outboxEvents: Object.fromEntries(outbox.map((event) => [event.event_type, event.count])),
    packPersisted: true,
    packReplayStable: true,
    packCollisionProtection: true,
    packRosterMembers: packMembers.body.length,
    packAuditEvents: Object.fromEntries(packEvents.map((event) => [event.action, event.count])),
    packOutboxEvents: Object.fromEntries(packOutbox.map((event) => [event.event_type, event.count])),
    invitationReplayStable: true,
    invitationStoredAsDigest: true,
    invitationEventExposure: rawTokenExposure.count,
    invitationLookup: true,
    activeOrganiserMutationBlocked: organiserMutationBlocked,
    fixtureArchived: true,
  }));
} finally {
  await sql.end({ timeout: 5 });
}