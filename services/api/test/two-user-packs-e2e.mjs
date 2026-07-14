import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import postgres from "postgres";

const required = [
  "SUPABASE_URL",
  "SUPABASE_PUBLISHABLE_KEY",
  "TEST_USER_EMAIL",
  "TEST_USER_PASSWORD",
  "TEST_USER_2_EMAIL",
  "TEST_USER_2_PASSWORD",
  "DATABASE_URL",
  "DATABASE_CA_CERT_PATH",
];
for (const name of required) if (!process.env[name]) throw new Error(`${name} is required`);

const apiUrl = process.env.E2E_API_URL ?? "http://127.0.0.1:3000";
const runId = randomUUID().slice(0, 8);

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function authenticate(email, password) {
  const response = await fetch(`${process.env.SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: process.env.SUPABASE_PUBLISHABLE_KEY, "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const body = await response.json();
  assert(response.ok && typeof body.access_token === "string", "Test-user authentication failed");
  return { token: body.access_token, authUserId: body.user.id };
}

async function api(path, token, init = {}) {
  const response = await fetch(`${apiUrl}${path}`, {
    ...init,
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json", ...init.headers },
  });
  const body = await response.json().catch(() => null);
  return { status: response.status, body };
}

async function saveOwner(user, firstName) {
  const response = await api("/v1/owners/me", user.token, {
    method: "PUT",
    body: JSON.stringify({ firstName, birthMonth: 1, birthYear: 1990, suburbCode: "2000" }),
  });
  assert(response.status === 200, `${firstName} owner setup returned ${response.status}`);
  return response.body;
}

async function createDog(user, label) {
  const response = await api("/v1/dogs", user.token, {
    method: "POST",
    headers: { "x-idempotency-key": randomUUID() },
    body: JSON.stringify({
      name: `E2E2-${label}-${runId}`,
      breedLabels: ["Authorization fixture"],
      sex: "female",
      desexed: true,
      dateOfBirth: "2022-01-01",
      councilRegistrationConfirmed: true,
    }),
  });
  assert(response.status === 201, `${label} dog setup returned ${response.status}`);
  return response.body;
}

async function createPack(user, dogId, visibility, suffix, questions = []) {
  const response = await api("/v1/packs", user.token, {
    method: "POST",
    headers: { "x-idempotency-key": randomUUID() },
    body: JSON.stringify({
      name: `E2E2 ${suffix} ${runId}`,
      description: "Two-user authorization fixture",
      focus: "Authorization testing",
      suburbCode: "2000",
      visibility,
      rules: ["Respect Pack boundaries"],
      joiningQuestions: questions,
      dogIds: [dogId],
    }),
  });
  assert(response.status === 201, `${suffix} Pack create returned ${response.status}`);
  return response.body;
}

async function joinPack(user, packId, dogId, answers, invitationCode = null, key = randomUUID()) {
  return api(`/v1/packs/${packId}/join`, user.token, {
    method: "POST",
    headers: { "x-idempotency-key": key },
    body: JSON.stringify({ dogIds: [dogId], answers, invitationCode }),
  });
}

async function decide(user, packId, ownerId, state, role) {
  return api(`/v1/packs/${packId}/members/${ownerId}`, user.token, {
    method: "PATCH",
    body: JSON.stringify({ state, ...(role ? { role } : {}) }),
  });
}

async function invite(user, packId, maxUses = 1) {
  return api(`/v1/packs/${packId}/invitations`, user.token, {
    method: "POST",
    headers: { "x-idempotency-key": randomUUID() },
    body: JSON.stringify({ expiresAt: new Date(Date.now() + 3600_000).toISOString(), maxUses }),
  });
}

const user1 = await authenticate(process.env.TEST_USER_EMAIL, process.env.TEST_USER_PASSWORD);
const user2 = await authenticate(process.env.TEST_USER_2_EMAIL, process.env.TEST_USER_2_PASSWORD);
const owner1 = await saveOwner(user1, "E2E Organiser");
const owner2 = await saveOwner(user2, "E2E Member");
const dog1 = await createDog(user1, "organiser");
const dog2 = await createDog(user2, "member");

const crossDogRead = await api(`/v1/dogs/${dog1.id}/temperament`, user2.token);
assert(crossDogRead.status === 404, `Cross-owner dog read returned ${crossDogRead.status}`);
const crossDogWrite = await api(`/v1/dogs/${dog1.id}/temperament-revisions`, user2.token, {
  method: "POST",
  headers: { "x-idempotency-key": randomUUID() },
  body: JSON.stringify({
    weightClass: "medium", dogSociability: 3, peopleSociability: 3, energy: 3,
    staminaMinutes: 45, playStyles: ["parallel-walker"], triggers: [], protocols: [],
    vaccinationTier: "unknown", vaccinationDate: null, parasitePreventionCurrent: null,
  }),
});
assert(crossDogWrite.status === 404, `Cross-owner dog write returned ${crossDogWrite.status}`);

const openPack = await createPack(user1, dog1.id, "open", "Open");
const openJoin = await joinPack(user2, openPack.id, dog2.id, []);
assert(openJoin.status === 201 && openJoin.body.state === "active", "Open Pack did not activate membership");
const memberRosterDenied = await api(`/v1/packs/${openPack.id}/members`, user2.token);
assert(memberRosterDenied.status === 403, `Ordinary member roster access returned ${memberRosterDenied.status}`);

const requestPack = await createPack(user1, dog1.id, "request-to-join", "Request", ["What walk suits your dog?"]);
const requestJoinKey = randomUUID();
const pendingJoin = await joinPack(user2, requestPack.id, dog2.id, ["A calm parallel walk"], null, requestJoinKey);
assert(pendingJoin.status === 201 && pendingJoin.body.state === "pending", "Request Pack did not create pending membership");
const pendingReplay = await joinPack(user2, requestPack.id, dog2.id, ["A calm parallel walk"], null, requestJoinKey);
assert(pendingReplay.status === 201 && pendingReplay.body.state === "pending", "Pending join replay was not stable");
const pendingCollision = await joinPack(user2, requestPack.id, dog2.id, ["A different answer"], null, requestJoinKey);
assert(pendingCollision.status === 409, `Join collision returned ${pendingCollision.status}`);

const applicantRoster = await api(`/v1/packs/${requestPack.id}/members`, user1.token);
const applicant = applicantRoster.body.find((member) => member.ownerId === owner2.id);
assert(applicant?.state === "pending" && applicant.answers[0] === "A calm parallel walk", "Applicant answers were not visible to organiser");
const approve = await decide(user1, requestPack.id, owner2.id, "active", "co-organiser");
assert(approve.status === 200 && approve.body.role === "co-organiser", "Co-organiser promotion failed");
const coorganiserInvite = await invite(user2, requestPack.id, 2);
assert(coorganiserInvite.status === 201, `Co-organiser invitation returned ${coorganiserInvite.status}`);
const removeCoorganiser = await decide(user1, requestPack.id, owner2.id, "removed", "member");
assert(removeCoorganiser.status === 200 && removeCoorganiser.body.state === "removed", "Co-organiser removal failed");
const removedManagerDenied = await api(`/v1/packs/${requestPack.id}/members`, user2.token);
assert(removedManagerDenied.status === 403, `Removed co-organiser roster access returned ${removedManagerDenied.status}`);
const rejoin = await joinPack(user2, requestPack.id, dog2.id, ["A calm reapplication"]);
assert(rejoin.status === 201 && rejoin.body.state === "pending" && rejoin.body.role === "member", "Removed co-organiser retained privilege on rejoin");

const hiddenPack = await createPack(user1, dog1.id, "hidden", "Hidden");
const hiddenAbsentBeforeInvite = await api("/v1/packs", user2.token);
assert(hiddenAbsentBeforeInvite.status === 200 && hiddenAbsentBeforeInvite.body.every((pack) => pack.id !== hiddenPack.id), "Hidden Pack leaked before invitation");
const hiddenInvite = await invite(user1, hiddenPack.id, 1);
assert(hiddenInvite.status === 201, "Hidden Pack invitation failed");
const invitationLookup = await api("/v1/packs/invitation/lookup", user2.token, {
  method: "POST", body: JSON.stringify({ code: hiddenInvite.body.code }),
});
assert(invitationLookup.status === 201 && invitationLookup.body.id === hiddenPack.id, "Hidden invitation lookup failed");
const hiddenJoinKey = randomUUID();
const hiddenJoin = await joinPack(user2, hiddenPack.id, dog2.id, [], hiddenInvite.body.code, hiddenJoinKey);
assert(hiddenJoin.status === 201 && hiddenJoin.body.state === "active", "Hidden invitation did not activate membership");
const hiddenReplay = await joinPack(user2, hiddenPack.id, dog2.id, [], hiddenInvite.body.code, hiddenJoinKey);
assert(hiddenReplay.status === 201 && hiddenReplay.body.state === "active", "Hidden invitation replay consumed another use");
const exhaustedLookup = await api("/v1/packs/invitation/lookup", user2.token, {
  method: "POST", body: JSON.stringify({ code: hiddenInvite.body.code }),
});
assert(exhaustedLookup.status === 404, `Exhausted invitation lookup returned ${exhaustedLookup.status}`);
const declineHidden = await decide(user1, hiddenPack.id, owner2.id, "declined", "member");
assert(declineHidden.status === 200 && declineHidden.body.state === "declined", "Hidden membership decline failed");
const hiddenAbsentAfterDecline = await api("/v1/packs", user2.token);
assert(hiddenAbsentAfterDecline.body.every((pack) => pack.id !== hiddenPack.id), "Hidden Pack leaked after decline");

const organiserSelfMutation = await decide(user1, requestPack.id, owner1.id, "removed", "member");
assert(organiserSelfMutation.status === 409, `Active organiser mutation returned ${organiserSelfMutation.status}`);
const expiredInvitation = await api(`/v1/packs/${requestPack.id}/invitations`, user1.token, {
  method: "POST",
  headers: { "x-idempotency-key": randomUUID() },
  body: JSON.stringify({ expiresAt: new Date(Date.now() - 1000).toISOString(), maxUses: 1 }),
});
assert(expiredInvitation.status === 409, `Expired invitation creation returned ${expiredInvitation.status}`);

const caPath = resolve(process.cwd(), "../..", process.env.DATABASE_CA_CERT_PATH);
const sql = postgres(process.env.DATABASE_URL, {
  ssl: { ca: readFileSync(caPath, "utf8"), rejectUnauthorized: true }, prepare: false, max: 1,
});

try {
  const [matrix] = await sql`
    select
      (select count(*)::int from walkies.membership where pack_id=${requestPack.id} and owner_id=${owner2.id} and role='member' and state='pending') as privilege_reset,
      (select count(*)::int from walkies.membership where pack_id=${hiddenPack.id} and owner_id=${owner2.id} and state='declined') as hidden_declined,
      (select use_count from walkies.pack_invitation where pack_id=${hiddenPack.id} order by created_at desc limit 1) as invitation_uses
  `;
  assert(matrix.privilege_reset === 1, "Privilege-reset database invariant failed");
  assert(matrix.hidden_declined === 1, "Hidden decline database invariant failed");
  assert(matrix.invitation_uses === 1, "Invitation use-count invariant failed");

  const [eventCounts] = await sql`
    select
      (select count(*)::int from walkies.audit_event where subject_id in (${openPack.id},${requestPack.id},${hiddenPack.id})) as audit_count,
      (select count(*)::int from walkies.outbox_event where aggregate_id in (${openPack.id},${requestPack.id},${hiddenPack.id})) as outbox_count
  `;
  assert(eventCounts.audit_count === eventCounts.outbox_count, "Pack audit/outbox counts diverged");

  await sql.begin(async (transaction) => {
    await transaction`update walkies.pack set archived_at=now() where id in (${openPack.id},${requestPack.id},${hiddenPack.id})`;
    await transaction`update walkies.dog set archived_at=now() where id in (${dog1.id},${dog2.id})`;
  });

  console.log(JSON.stringify({
    bothUsersAuthenticated: true,
    crossOwnerDogReadDenied: true,
    crossOwnerDogWriteDenied: true,
    openJoinActive: true,
    ordinaryMemberRosterDenied: true,
    pendingJoinStable: true,
    joinCollisionProtected: true,
    applicantAnswersVisible: true,
    coorganiserPromotion: true,
    removedManagerDenied: true,
    rejoinPrivilegeReset: true,
    hiddenPrivacyBeforeInvite: true,
    invitationLookup: true,
    invitationReplayUseCount: matrix.invitation_uses,
    hiddenPrivacyAfterDecline: true,
    activeOrganiserProtected: true,
    expiredInvitationRejected: true,
    auditOutboxCountsMatch: eventCounts.audit_count,
    fixturesArchived: true,
  }));
} finally {
  await sql.end({ timeout: 5 });
}