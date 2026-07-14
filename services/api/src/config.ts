import { z } from "zod";

const environmentSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  CORS_ORIGINS: z.string().default("http://localhost:3001"),
  SUPABASE_URL: z.string().url(),
  SUPABASE_SECRET_KEY: z.string().min(20),
  SUPABASE_MEDIA_BUCKET: z.string().min(1).default("profile-media"),
  SUPABASE_JWT_AUDIENCE: z.string().min(1).default("authenticated"),
  DATABASE_URL: z.string().url(),
  DATABASE_CA_CERT_PATH: z.string().min(1),
});

export interface ApiConfig {
  nodeEnvironment: "development" | "test" | "production";
  port: number;
  corsOrigins: string[];
  supabaseUrl: string;
  supabaseSecretKey: string;
  supabaseMediaBucket: string;
  supabaseJwtAudience: string;
  databaseUrl: string;
  databaseCaCertPath: string;
}

export function loadConfig(environment: NodeJS.ProcessEnv): ApiConfig {
  const parsed = environmentSchema.parse(environment);
  const corsOrigins = parsed.CORS_ORIGINS.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  const databaseUrl = new URL(parsed.DATABASE_URL);

  if (parsed.NODE_ENV === "production" && corsOrigins.some((origin) => origin === "*")) {
    throw new Error("Wildcard CORS origins are forbidden in production");
  }
  if (
    /replace|password|secret|change|example/i.test(databaseUrl.password) ||
    /your-|example/i.test(databaseUrl.hostname)
  ) {
    throw new Error("DATABASE_URL contains placeholder credentials");
  }
  if (
    databaseUrl.hostname.endsWith(".pooler.supabase.com") &&
    !databaseUrl.username.includes(".")
  ) {
    throw new Error("Supabase pooler usernames must include the project reference suffix");
  }

  return {
    nodeEnvironment: parsed.NODE_ENV,
    port: parsed.PORT,
    corsOrigins,
    supabaseUrl: parsed.SUPABASE_URL.replace(/\/$/, ""),
    supabaseSecretKey: parsed.SUPABASE_SECRET_KEY,
    supabaseMediaBucket: parsed.SUPABASE_MEDIA_BUCKET,
    supabaseJwtAudience: parsed.SUPABASE_JWT_AUDIENCE,
    databaseUrl: databaseUrl.toString(),
    databaseCaCertPath: parsed.DATABASE_CA_CERT_PATH,
  };
}