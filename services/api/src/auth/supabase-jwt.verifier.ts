import {
  createLocalJWKSet,
  createRemoteJWKSet,
  errors,
  jwtVerify,
  type JSONWebKeySet,
  type JWTVerifyGetKey,
} from "jose";
import { z } from "zod";

const authenticatedClaimsSchema = z.object({
  sub: z.string().uuid(),
  role: z.literal("authenticated"),
  email: z.string().email().optional(),
  session_id: z.string().uuid().optional(),
  aal: z.enum(["aal1", "aal2"]).optional(),
});

export interface AuthPrincipal {
  authUserId: string;
  email?: string;
  sessionId?: string;
  assuranceLevel?: "aal1" | "aal2";
}

export class TokenVerificationError extends Error {
  constructor() {
    super("Access token is invalid or expired");
    this.name = "TokenVerificationError";
  }
}

export class SupabaseJwtVerifier {
  private readonly issuer: string;
  private keySet: JWTVerifyGetKey;

  constructor(
    supabaseUrl: string,
    private readonly audience: string,
  ) {
    this.issuer = `${supabaseUrl}/auth/v1`;
    this.keySet = createRemoteJWKSet(new URL(`${this.issuer}/.well-known/jwks.json`), {
      cooldownDuration: 30_000,
      timeoutDuration: 3_000,
    });
  }

  async warm(): Promise<void> {
    const response = await fetch(`${this.issuer}/.well-known/jwks.json`, {
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) {
      throw new Error(`Supabase JWKS request failed with status ${response.status}`);
    }
    const keySet = (await response.json()) as JSONWebKeySet;
    if (!Array.isArray(keySet.keys) || keySet.keys.length === 0) {
      throw new Error("Supabase JWKS did not contain signing keys");
    }
    this.keySet = createLocalJWKSet(keySet);
  }

  async verify(token: string): Promise<AuthPrincipal> {
    try {
      const { payload } = await jwtVerify(token, this.keySet, {
        algorithms: ["ES256", "RS256"],
        audience: this.audience,
        issuer: this.issuer,
        clockTolerance: 5,
      });
      const claims = authenticatedClaimsSchema.parse(payload);

      return {
        authUserId: claims.sub,
        ...(claims.email === undefined ? {} : { email: claims.email }),
        ...(claims.session_id === undefined ? {} : { sessionId: claims.session_id }),
        ...(claims.aal === undefined ? {} : { assuranceLevel: claims.aal }),
      };
    } catch (error) {
      if (error instanceof errors.JOSEError || error instanceof z.ZodError) {
        throw new TokenVerificationError();
      }
      throw error;
    }
  }
}