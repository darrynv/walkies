import { BadRequestException, Body, Controller, Get, Headers, Param, ParseUUIDPipe, Patch, Post } from "@nestjs/common";
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from "@nestjs/swagger";
import { membershipDecisionInputSchema, packInputSchema, packInvitationInputSchema, packInvitationLookupInputSchema, packJoinInputSchema, type MembershipDecisionInput, type PackInput, type PackInvitation, type PackInvitationInput, type PackJoinInput, type PackMembershipSummary, type PackSummary } from "@walkies/contracts";
import { z } from "zod";
import { CurrentPrincipal } from "../auth/current-principal.decorator.js";
import type { AuthPrincipal } from "../auth/supabase-jwt.verifier.js";
import { PackService } from "./pack.service.js";

function parse<T>(schema: { safeParse: (value: unknown) => { success: true; data: T } | { success: false; error: { issues: Array<{ path: PropertyKey[]; message: string }> } } }, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success) throw new BadRequestException({ code: "INVALID_PACK_REQUEST", issues: result.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })) });
  return result.data;
}
function idempotency(value: string | undefined): string {
  const result = z.string().uuid().safeParse(value);
  if (!result.success) throw new BadRequestException("A UUID x-idempotency-key header is required");
  return result.data;
}

@ApiTags("packs") @ApiBearerAuth() @Controller("v1/packs")
export class PackController {
  constructor(private readonly packs: PackService) {}
  @Post() @ApiOperation({ summary: "Create a Pack" }) @ApiHeader({ name: "x-idempotency-key", required: true })
  create(@CurrentPrincipal() principal: AuthPrincipal,@Headers("x-idempotency-key") key: string|undefined,@Body() body: unknown): Promise<PackSummary> { return this.packs.create(principal,parse<PackInput>(packInputSchema,body),idempotency(key)); }
  @Get() @ApiOperation({ summary: "Discover visible and joined Packs" })
  list(@CurrentPrincipal() principal: AuthPrincipal): Promise<PackSummary[]> { return this.packs.list(principal); }
  @Get(":packId") @ApiOperation({ summary: "Get a Pack" })
  get(@CurrentPrincipal() principal: AuthPrincipal,@Param("packId",new ParseUUIDPipe({version:"4"})) packId:string):Promise<PackSummary>{return this.packs.get(principal,packId);}
  @Post(":packId/join") @ApiOperation({ summary: "Join or request to join a Pack" }) @ApiHeader({ name: "x-idempotency-key", required: true })
  join(@CurrentPrincipal() principal:AuthPrincipal,@Param("packId",new ParseUUIDPipe({version:"4"})) packId:string,@Headers("x-idempotency-key") key:string|undefined,@Body() body:unknown):Promise<PackMembershipSummary>{return this.packs.join(principal,packId,parse<PackJoinInput>(packJoinInputSchema,body),idempotency(key));}
  @Get(":packId/members") @ApiOperation({ summary: "List Pack membership for organisers" })
  members(@CurrentPrincipal() principal:AuthPrincipal,@Param("packId",new ParseUUIDPipe({version:"4"})) packId:string):Promise<PackMembershipSummary[]>{return this.packs.members(principal,packId);}
  @Patch(":packId/members/:ownerId") @ApiOperation({ summary: "Decide membership or co-organiser role" })
  decide(@CurrentPrincipal() principal:AuthPrincipal,@Param("packId",new ParseUUIDPipe({version:"4"})) packId:string,@Param("ownerId",new ParseUUIDPipe({version:"4"})) ownerId:string,@Body() body:unknown):Promise<PackMembershipSummary>{return this.packs.decide(principal,packId,ownerId,parse<MembershipDecisionInput>(membershipDecisionInputSchema,body));}
  @Post(":packId/invitations") @ApiOperation({ summary: "Create an expiring Pack invitation" })
  @ApiHeader({ name: "x-idempotency-key", required: true })
  invite(@CurrentPrincipal() principal:AuthPrincipal,@Param("packId",new ParseUUIDPipe({version:"4"})) packId:string,@Headers("x-idempotency-key") key:string|undefined,@Body() body:unknown):Promise<PackInvitation>{return this.packs.createInvitation(principal,packId,parse<PackInvitationInput>(packInvitationInputSchema,body),idempotency(key));}
  @Post("invitation/lookup") @ApiOperation({ summary: "Resolve a valid invitation code" })
  lookup(@CurrentPrincipal() principal:AuthPrincipal,@Body() body:unknown):Promise<PackSummary>{const input=parse<{code:string}>(packInvitationLookupInputSchema,body);return this.packs.lookupInvitation(principal,input.code);}
}