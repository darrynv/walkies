import { ApiError, messageForApiError } from "./api";

jest.mock("./config", () => ({
  publicConfig: {
    apiUrl: "https://api.example.test",
    authRedirectUrl: "walkies://auth/confirm",
    supabasePublishableKey: "test-key",
    supabaseUrl: "https://supabase.example.test",
  },
}));

describe("messageForApiError", () => {
  it.each([
    [401, "Your session expired. Sign in again to continue."],
    [403, "You do not have permission to do that."],
    [404, "That item is no longer available. Refresh and try again."],
    [409, "This changed while you were working. Refresh and try again."],
    [429, "Too many requests. Wait a moment, then try again."],
    [503, "Walkies is having trouble right now. Try again shortly."],
  ])("maps HTTP %i to recovery-oriented copy", (status, expected) => {
    expect(messageForApiError(new ApiError("Server detail", status))).toBe(expected);
  });

  it("distinguishes timeouts and offline failures", () => {
    const timeout = new Error("Aborted");
    timeout.name = "AbortError";

    expect(messageForApiError(timeout)).toContain("took too long");
    expect(messageForApiError(new TypeError("Network request failed"))).toContain("internet connection");
  });
});
