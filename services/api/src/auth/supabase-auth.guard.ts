import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request } from "express";
import { publicRouteMetadataKey } from "./public.decorator.js";
import type { AuthPrincipal } from "./supabase-jwt.verifier.js";
import { SupabaseJwtVerifier, TokenVerificationError } from "./supabase-jwt.verifier.js";

export const supabaseJwtVerifierToken = Symbol("SupabaseJwtVerifier");

interface AuthenticatedRequest extends Request {
  principal?: AuthPrincipal;
}

@Injectable()
export class SupabaseAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(supabaseJwtVerifierToken)
    private readonly verifier: SupabaseJwtVerifier,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(publicRouteMetadataKey, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = request.header("authorization");
    const match = /^Bearer ([^\s]+)$/.exec(authorization ?? "");
    if (!match?.[1]) {
      throw new UnauthorizedException("A bearer access token is required");
    }

    try {
      request.principal = await this.verifier.verify(match[1]);
      return true;
    } catch (error) {
      if (error instanceof TokenVerificationError) {
        throw new UnauthorizedException(error.message);
      }
      throw error;
    }
  }
}