import { ApiError, messageForApiError } from "./api";

jest.mock("./config", () => ({
  publicConfig: {
    apiUrl: "https://api.example.test",
    authRedirectUrl: undefined,
    inviteUrl: "https://join.walkies.example",
    supabasePublishableKey: "test-key",
    supabaseUrl: "https://supabase.example.test",
  },
}));

describe("messageForApiError", () => {
  it.each([
    [401, "Your session expired. Sign in again to continue."],
    [403, "You do not have access to this. Return to the previous screen or ask a Pack organiser for help."],
    [404, "We could not find this anymore. Return to the list and choose another option."],
    [409, "Someone changed this while you were working. Reload the latest details, then try again."],
    [429, "You have made several requests in a short time. Wait a minute, then try again."],
    [503, "Walkies could not save this right now. Your entries are still on this screen, so try again shortly."],
  ])("maps HTTP %i to recovery-oriented copy", (status, expected) => {
    expect(messageForApiError(new ApiError("Server detail", status))).toBe(expected);
  });

  it("distinguishes timeouts and offline failures", () => {
    const timeout = new Error("Aborted");
    timeout.name = "AbortError";

    expect(messageForApiError(timeout)).toContain("took too long");
    expect(messageForApiError(new TypeError("Network request failed"))).toContain("online");
  });
});
