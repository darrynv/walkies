import { createPackInvitationUrl, InvalidPackInvitationError, parsePackInvitation } from "./pack-invitation";

const code = "123e4567-e89b-42d3-a456-426614174000";
const inviteBaseUrl = "https://join.walkies.example";

describe("Pack invitation links", () => {
  it("builds and parses the canonical HTTPS invitation", () => {
    const invitation = createPackInvitationUrl(code, inviteBaseUrl);

    expect(invitation).toBe(`https://join.walkies.example/invite#token=${code}`);
    expect(parsePackInvitation(invitation, inviteBaseUrl)).toBe(code);
  });

  it("accepts the custom-scheme fallback and raw recovery code", () => {
    expect(parsePackInvitation(`walkies://invite#token=${code}`, inviteBaseUrl)).toBe(code);
    expect(parsePackInvitation(`  ${code}  `, inviteBaseUrl)).toBe(code);
  });

  it.each([
    "not an invitation",
    `http://join.walkies.example/invite#token=${code}`,
    `https://other.example/invite#token=${code}`,
    `https://join.walkies.example/other#token=${code}`,
    `https://join.walkies.example/invite?token=${code}`,
    `https://join.walkies.example/invite#token=${code}&token=${code}`,
    `https://join.walkies.example/invite#token=${code}&source=message`,
    "walkies://other#token=123e4567-e89b-42d3-a456-426614174000",
  ])("rejects untrusted or malformed input without exposing it: %s", (value) => {
    expect(() => parsePackInvitation(value, inviteBaseUrl)).toThrow(InvalidPackInvitationError);
    try {
      parsePackInvitation(value, inviteBaseUrl);
    } catch (error) {
      expect((error as Error).message).not.toContain(code);
    }
  });

  it("rejects an unsafe invite base URL", () => {
    expect(() => createPackInvitationUrl(code, "http://join.walkies.example"))
      .toThrow(InvalidPackInvitationError);
  });
});