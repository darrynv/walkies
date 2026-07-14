import { afterEach, describe, expect, it, vi } from "vitest";
import { StorageClient } from "./storage.client.js";

const environment = {
  SUPABASE_URL: "https://walkies.supabase.co",
  SUPABASE_SECRET_KEY: "sb_secret_test_server_only_key",
  DATABASE_URL: "postgresql://walkies_api:correct-horse@db.walkies.test:5432/walkies",
  DATABASE_CA_CERT_PATH: "/run/secrets/supabase-ca.crt",
};

describe("StorageClient", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  function client(): StorageClient {
    for (const [name, value] of Object.entries(environment)) vi.stubEnv(name, value);
    return new StorageClient();
  }

  it("extracts the one-time token from a signed upload response", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      url: "/object/upload/sign/profile-media/path.jpg?token=one-time-token",
    }), { status: 200 })));

    await expect(client().createSignedUpload("path.jpg")).resolves.toEqual({ token: "one-time-token" });
  });

  it("maps server-observed object size and content type", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      size: 1234,
      content_type: "image/jpeg",
    }), { status: 200 })));

    await expect(client().info("path.jpg")).resolves.toEqual({ size: 1234, mimetype: "image/jpeg" });
  });
});