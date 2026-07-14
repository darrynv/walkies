import { createParamDecorator, type ExecutionContext } from "@nestjs/common";
import type { Request } from "express";
import type { AuthPrincipal } from "./supabase-jwt.verifier.js";

interface AuthenticatedRequest extends Request {
  principal?: AuthPrincipal;
}

export const CurrentPrincipal = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthPrincipal => {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!request.principal) {
      throw new Error("Authenticated principal is unavailable");
    }
    return request.principal;
  },
);