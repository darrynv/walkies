import { packInvitationLookupInputSchema } from "@walkies/contracts";

const invitationPath = "/invite";
const customScheme = "walkies:";

export class InvalidPackInvitationError extends Error {
  constructor() {
    super("This is not a valid Walkies Pack invitation.");
    this.name = "InvalidPackInvitationError";
  }
}

function invitationCode(value: string | null): string {
  const parsed = packInvitationLookupInputSchema.safeParse({ code: value });
  if (!parsed.success) throw new InvalidPackInvitationError();
  return parsed.data.code;
}

function configuredInviteUrl(inviteBaseUrl: string): URL {
  try {
    const url = new URL(inviteBaseUrl);
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) {
      throw new InvalidPackInvitationError();
    }
    return url;
  } catch (error) {
    if (error instanceof InvalidPackInvitationError) throw error;
    throw new InvalidPackInvitationError();
  }
}

function tokenFromFragment(url: URL): string {
  const fragment = new URLSearchParams(url.hash.replace(/^#/, ""));
  const tokens = fragment.getAll("token");
  let hasUnexpectedKey = false;
  fragment.forEach((_value, key) => {
    if (key !== "token") hasUnexpectedKey = true;
  });
  if (tokens.length !== 1 || hasUnexpectedKey) {
    throw new InvalidPackInvitationError();
  }
  return invitationCode(tokens[0] ?? null);
}

export function createPackInvitationUrl(code: string, inviteBaseUrl: string): string {
  const url = configuredInviteUrl(inviteBaseUrl);
  url.pathname = invitationPath;
  url.hash = new URLSearchParams({ token: invitationCode(code) }).toString();
  return url.toString();
}

export function parsePackInvitation(value: string, inviteBaseUrl: string): string {
  const candidate = value.trim();
  const rawCode = packInvitationLookupInputSchema.safeParse({ code: candidate });
  if (rawCode.success) return rawCode.data.code;

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    throw new InvalidPackInvitationError();
  }

  const inviteUrl = configuredInviteUrl(inviteBaseUrl);
  const isCanonical = url.protocol === "https:" && url.origin === inviteUrl.origin;
  const isCustomScheme = url.protocol === customScheme && url.hostname === "invite";
  if ((!isCanonical && !isCustomScheme) || url.pathname !== invitationPath && !isCustomScheme || url.search) {
    throw new InvalidPackInvitationError();
  }
  if (isCustomScheme && url.pathname !== "") throw new InvalidPackInvitationError();
  return tokenFromFragment(url);
}