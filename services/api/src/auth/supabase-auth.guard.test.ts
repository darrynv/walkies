import { UnauthorizedException } from "@nestjs/common";
import type { ExecutionContext } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { describe, expect, it, vi } from "vitest";
import { SupabaseAuthGuard } from "./supabase-auth.guard.js";
import type { AuthPrincipal, SupabaseJwtVerifier } from "./supabase-jwt.verifier.js";

function createContext(authorization?: string): ExecutionContext {
  const request = {
    header: (name: string): string | undefined =>
      name === "authorization" ? authorization : undefined,
  };

  return {
    getHandler: () => createContext,
    getClass: () => SupabaseAuthGuard,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe("SupabaseAuthGuard", () => {
  it("allows routes explicitly marked public without a token", async () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue(true),
    } as unknown as Reflector;
    const verifier = { verify: vi.fn() } as unknown as SupabaseJwtVerifier;

    await expect(new SupabaseAuthGuard(reflector, verifier).canActivate(createContext())).resolves.toBe(
      true,
    );
    expect(verifier.verify).not.toHaveBeenCalled();
  });

  it("rejects protected routes without an exact bearer token", async () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue(false),
    } as unknown as Reflector;
    const verifier = { verify: vi.fn() } as unknown as SupabaseJwtVerifier;

    await expect(new SupabaseAuthGuard(reflector, verifier).canActivate(createContext())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it("attaches a verified principal to protected requests", async () => {
    const principal: AuthPrincipal = { authUserId: "10000000-0000-4000-8000-000000000001" };
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue(false),
    } as unknown as Reflector;
    const verifier = {
      verify: vi.fn().mockResolvedValue(principal),
    } as unknown as SupabaseJwtVerifier;
    const context = createContext("Bearer signed.jwt.value");

    await expect(new SupabaseAuthGuard(reflector, verifier).canActivate(context)).resolves.toBe(true);
    expect(verifier.verify).toHaveBeenCalledWith("signed.jwt.value");
    expect(context.switchToHttp().getRequest<{ principal: AuthPrincipal }>().principal).toEqual(principal);
  });
});