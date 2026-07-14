import type {
  DogInput,
  DogSummary,
  MediaManifest,
  MediaManifestInput,
  MediaSubject,
  MediaUploadIntent,
  MediaUploadIntentInput,
  OwnerProfile,
  OwnerProfileInput,
  PackInput,
  PackInvitation,
  PackInvitationInput,
  PackJoinInput,
  PackMembershipSummary,
  PackSummary,
  MembershipDecisionInput,
  TemperamentProfile,
  TemperamentProfileInput,
} from "@walkies/contracts";
import { publicConfig } from "./config";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const requestTimeoutMs = 15_000;

export function messageForApiError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return "Your session expired. Sign in again to continue.";
    if (error.status === 403) return "You do not have access to this. Return to the previous screen or ask a Pack organiser for help.";
    if (error.status === 404) return "We could not find this anymore. Return to the list and choose another option.";
    if (error.status === 409) return "Someone changed this while you were working. Reload the latest details, then try again.";
    if (error.status === 429) return "You have made several requests in a short time. Wait a minute, then try again.";
    if (error.status >= 500) return "Walkies could not save this right now. Your entries are still on this screen, so try again shortly.";
    return error.message;
  }
  if (error instanceof Error && error.name === "AbortError") {
    return "Walkies took too long to respond. Check your connection, then try again.";
  }
  if (error instanceof TypeError) {
    return "Walkies could not connect. Check that you are online, then try again.";
  }
  return error instanceof Error ? error.message : "Walkies could not finish that action. Try again.";
}

async function apiRequest<T>(
  path: string,
  accessToken: string,
  init?: RequestInit,
  allowNotFound = false,
): Promise<T | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), requestTimeoutMs);
  let response: Response;
  try {
    response = await fetch(`${publicConfig.apiUrl}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        authorization: `Bearer ${accessToken}`,
        "content-type": "application/json",
        ...init?.headers,
      },
    });
  } finally {
    clearTimeout(timeout);
  }

  if (allowNotFound && response.status === 404) {
    return null;
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new ApiError(body?.message ?? "Walkies could not finish that action", response.status);
  }
  return (await response.json()) as T;
}

export function getOwnerProfile(accessToken: string): Promise<OwnerProfile | null> {
  return apiRequest<OwnerProfile>("/v1/owners/me", accessToken, undefined, true);
}

export function saveOwnerProfile(
  accessToken: string,
  profile: OwnerProfileInput,
): Promise<OwnerProfile | null> {
  return apiRequest<OwnerProfile>("/v1/owners/me", accessToken, {
    method: "PUT",
    body: JSON.stringify(profile),
  });
}

export async function listDogs(accessToken: string): Promise<DogSummary[]> {
  return (await apiRequest<DogSummary[]>("/v1/dogs", accessToken)) ?? [];
}

export async function createDog(
  accessToken: string,
  dog: DogInput,
  idempotencyKey: string,
): Promise<DogSummary> {
  const created = await apiRequest<DogSummary>("/v1/dogs", accessToken, {
    method: "POST",
    headers: { "x-idempotency-key": idempotencyKey },
    body: JSON.stringify(dog),
  });
  if (!created) throw new Error("Your dog may have been saved, but Walkies could not load the result. Return to your dogs and check before trying again.");
  return created;
}

export async function createMediaUploadIntent(
  accessToken: string,
  input: MediaUploadIntentInput,
): Promise<MediaUploadIntent> {
  const intent = await apiRequest<MediaUploadIntent>("/v1/media/uploads", accessToken, {
    method: "POST",
    body: JSON.stringify(input),
  });
  if (!intent) throw new Error("Walkies could not prepare this photo for upload.");
  return intent;
}

export async function getMediaManifest(
  accessToken: string,
  subject: MediaSubject,
): Promise<MediaManifest> {
  const query = new URLSearchParams({ type: subject.type });
  if (subject.type === "dog") query.set("dogId", subject.dogId);
  return (await apiRequest<MediaManifest>(`/v1/media/manifest?${query}`, accessToken)) ?? { version: 0, assets: [] };
}

export async function commitMediaManifest(
  accessToken: string,
  input: MediaManifestInput,
): Promise<MediaManifest> {
  const manifest = await apiRequest<MediaManifest>("/v1/media/manifest", accessToken, {
    method: "POST",
    body: JSON.stringify(input),
  });
  if (!manifest) throw new Error("Your photos may have been saved, but Walkies could not load them.");
  return manifest;
}

export async function getMediaReadUrl(
  accessToken: string,
  assetId: string,
): Promise<{ url: string; expiresAt: string }> {
  const result = await apiRequest<{ url: string; expiresAt: string }>(
    `/v1/media/${encodeURIComponent(assetId)}/url`,
    accessToken,
  );
  if (!result) throw new Error("Walkies could not load this photo.");
  return result;
}

export function getTemperamentProfile(
  accessToken: string,
  dogId: string,
): Promise<TemperamentProfile | null> {
  return apiRequest<TemperamentProfile>(
    `/v1/dogs/${encodeURIComponent(dogId)}/temperament`,
    accessToken,
    undefined,
    true,
  );
}

export async function saveTemperamentProfile(
  accessToken: string,
  dogId: string,
  profile: TemperamentProfileInput,
  idempotencyKey: string,
): Promise<TemperamentProfile> {
  const saved = await apiRequest<TemperamentProfile>(
    `/v1/dogs/${encodeURIComponent(dogId)}/temperament-revisions`,
    accessToken,
    {
      method: "POST",
      headers: { "x-idempotency-key": idempotencyKey },
      body: JSON.stringify(profile),
    },
  );
  if (!saved) throw new Error("The walking profile may have been saved, but Walkies could not load it. Return to your dogs and check before trying again.");
  return saved;
}

export async function listPacks(accessToken: string): Promise<PackSummary[]> {
  return (await apiRequest<PackSummary[]>("/v1/packs", accessToken)) ?? [];
}

export async function createPack(
  accessToken: string,
  pack: PackInput,
  idempotencyKey: string,
): Promise<PackSummary> {
  const created = await apiRequest<PackSummary>("/v1/packs", accessToken, {
    method: "POST",
    headers: { "x-idempotency-key": idempotencyKey },
    body: JSON.stringify(pack),
  });
  if (!created) throw new Error("The Pack may have been created, but Walkies could not load it. Return to the Pack list and check before trying again.");
  return created;
}

export async function joinPack(
  accessToken: string,
  packId: string,
  input: PackJoinInput,
  idempotencyKey: string,
): Promise<PackMembershipSummary> {
  const membership = await apiRequest<PackMembershipSummary>(
    `/v1/packs/${encodeURIComponent(packId)}/join`,
    accessToken,
    {
      method: "POST",
      headers: { "x-idempotency-key": idempotencyKey },
      body: JSON.stringify(input),
    },
  );
  if (!membership) throw new Error("Your request may have been sent, but Walkies could not load its status. Return to the Pack list and check before trying again.");
  return membership;
}

export async function listPackMembers(
  accessToken: string,
  packId: string,
): Promise<PackMembershipSummary[]> {
  return (await apiRequest<PackMembershipSummary[]>(
    `/v1/packs/${encodeURIComponent(packId)}/members`,
    accessToken,
  )) ?? [];
}

export async function createPackInvitation(
  accessToken: string,
  packId: string,
  input: PackInvitationInput,
  idempotencyKey: string,
): Promise<PackInvitation> {
  const invitation = await apiRequest<PackInvitation>(
    `/v1/packs/${encodeURIComponent(packId)}/invitations`,
    accessToken,
    { method: "POST", headers: { "x-idempotency-key": idempotencyKey }, body: JSON.stringify(input) },
  );
  if (!invitation) throw new Error("The invitation may have been created, but Walkies could not load its code. Check the Pack before creating another one.");
  return invitation;
}

export async function lookupPackInvitation(accessToken: string, code: string): Promise<PackSummary> {
  const pack = await apiRequest<PackSummary>("/v1/packs/invitation/lookup", accessToken, {
    method: "POST",
    body: JSON.stringify({ code }),
  });
  if (!pack) throw new Error("Walkies could not open a Pack with that invitation code. Check the code and try again.");
  return pack;
}

export async function decidePackMembership(
  accessToken: string,
  packId: string,
  ownerId: string,
  input: MembershipDecisionInput,
): Promise<PackMembershipSummary> {
  const membership = await apiRequest<PackMembershipSummary>(
    `/v1/packs/${encodeURIComponent(packId)}/members/${encodeURIComponent(ownerId)}`,
    accessToken,
    { method: "PATCH", body: JSON.stringify(input) },
  );
  if (!membership) throw new Error("The membership may have changed, but Walkies could not load the result. Reload the member list before trying again.");
  return membership;
}