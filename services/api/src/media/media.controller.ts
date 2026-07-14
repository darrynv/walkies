import { BadRequestException, Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  mediaManifestInputSchema,
  mediaSubjectSchema,
  mediaUploadIntentInputSchema,
  type MediaManifestInput,
  type MediaSubject,
  type MediaUploadIntentInput,
} from "@walkies/contracts";
import { CurrentPrincipal } from "../auth/current-principal.decorator.js";
import type { AuthPrincipal } from "../auth/supabase-jwt.verifier.js";
import { MediaService } from "./media.service.js";

function parse<T>(schema: { safeParse: (input: unknown) => { success: true; data: T } | { success: false } }, input: unknown): T {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new BadRequestException("Media request details are invalid");
  return parsed.data;
}

@ApiTags("media")
@ApiBearerAuth()
@Controller("v1/media")
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @Post("uploads")
  @ApiOperation({ summary: "Create a short-lived profile media upload intent" })
  createUpload(@CurrentPrincipal() principal: AuthPrincipal, @Body() body: unknown) {
    return this.media.createUploadIntent(principal, parse<MediaUploadIntentInput>(mediaUploadIntentInputSchema, body));
  }

  @Get("manifest")
  @ApiOperation({ summary: "Get the authenticated owner's media manifest" })
  getManifest(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Query("type") type: string,
    @Query("dogId") dogId?: string,
  ) {
    return this.media.getManifest(principal, parse<MediaSubject>(mediaSubjectSchema, type === "dog" ? { type, dogId } : { type }));
  }

  @Post("manifest")
  @ApiOperation({ summary: "Atomically replace an owned profile media manifest" })
  commitManifest(@CurrentPrincipal() principal: AuthPrincipal, @Body() body: unknown) {
    return this.media.commitManifest(principal, parse<MediaManifestInput>(mediaManifestInputSchema, body));
  }

  @Get(":assetId/url")
  @ApiOperation({ summary: "Create a short-lived authorized profile media URL" })
  createReadUrl(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param("assetId", new ParseUUIDPipe({ version: "4" })) assetId: string,
  ) {
    return this.media.createReadUrl(principal, assetId);
  }
}