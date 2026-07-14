import { BadRequestException, Body, Controller, Get, Put } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { CurrentPrincipal } from "../auth/current-principal.decorator.js";
import type { AuthPrincipal } from "../auth/supabase-jwt.verifier.js";
import { OwnerService, ownerProfileInputSchema, type OwnerProfile } from "./owner.service.js";

@ApiTags("owners")
@ApiBearerAuth()
@Controller("v1/owners")
export class OwnerController {
  constructor(private readonly owners: OwnerService) {}

  @Get("me")
  @ApiOperation({ summary: "Get the authenticated owner's profile" })
  getCurrentOwner(@CurrentPrincipal() principal: AuthPrincipal): Promise<OwnerProfile> {
    return this.owners.getProfile(principal);
  }

  @Put("me")
  @ApiOperation({ summary: "Create or update the authenticated owner's profile" })
  async saveCurrentOwner(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: unknown,
  ): Promise<OwnerProfile> {
    const parsed = ownerProfileInputSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "INVALID_OWNER_PROFILE",
        message: "Owner profile details are invalid",
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      });
    }

    return this.owners.saveProfile(principal, parsed.data);
  }
}