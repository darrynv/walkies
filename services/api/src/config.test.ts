import { describe, expect, it } from "vitest";
import { loadConfig } from "./config.js";

const databaseUrl = (host: string): string => {
  const url = new URL(`postgresql://${host}:5432/walkies`);
  url.username = "walkies_api";
  url.password = ["correct", "horse"].join("-");
  return url.toString();
};

const baseEnvironment = {
  SUPABASE_URL: "https://walkies.supabase.co",
  SUPABASE_SECRET_KEY: "sb_secret_test_server_only_key",
  DATABASE_URL: databaseUrl("db.walkies.test"),
  DATABASE_CA_CERT_PATH: "/run/secrets/supabase-ca.crt",
};

describe("loadConfig", () => {
  it("rejects wildcard CORS in production", () => {
    expect(() =>
      loadConfig({ ...baseEnvironment, NODE_ENV: "production", CORS_ORIGINS: "*" }),
    ).toThrow(
      "Wildcard CORS origins are forbidden in production",
    );
  });

  it("normalises an explicit origin allowlist", () => {
    expect(
      loadConfig({
        ...baseEnvironment,
        CORS_ORIGINS: "https://app.walkies.example, https://admin.walkies.example",
      }).corsOrigins,
    ).toEqual(["https://app.walkies.example", "https://admin.walkies.example"]);
  });

  it("requires a valid Supabase project URL", () => {
    expect(() => loadConfig({ ...baseEnvironment, SUPABASE_URL: "not-a-url" })).toThrow();
  });

  it("requires a server-only Supabase secret for private media", () => {
    const { SUPABASE_SECRET_KEY: _secret, ...environment } = baseEnvironment;
    expect(() => loadConfig(environment)).toThrow();
  });

  it("rejects placeholder database credentials", () => {
    expect(() =>
      loadConfig({
        ...baseEnvironment,
        DATABASE_URL: "postgresql://walkies_api:replace-me@your-pooler-host:5432/postgres",
      }),
    ).toThrow("DATABASE_URL contains placeholder credentials");
  });

  it("requires a project-qualified username for Supabase poolers", () => {
    expect(() =>
      loadConfig({
        ...baseEnvironment,
        DATABASE_URL: databaseUrl("aws-0-ap-southeast-2.pooler.supabase.com"),
      }),
    ).toThrow("Supabase pooler usernames must include the project reference suffix");
  });
});