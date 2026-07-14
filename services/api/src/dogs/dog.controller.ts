import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
} from "@nestjs/common";
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  dogInputSchema,
  temperamentProfileInputSchema,
  type DogInput,
  type DogSummary,
  type TemperamentProfile,
} from "@walkies/contracts";
import { z } from "zod";
import { CurrentPrincipal } from "../auth/current-principal.decorator.js";
import type { AuthPrincipal } from "../auth/supabase-jwt.verifier.js";
import { DogService } from "./dog.service.js";

function requireIdempotencyKey(value: string | undefined): string {
  const parsed = z.string().uuid().safeParse(value);
  if (!parsed.success) {
    throw new BadRequestException({
      code: "INVALID_IDEMPOTENCY_KEY",
      message: "A UUID x-idempotency-key header is required",
    });
  }
  return parsed.data;
}

function parseBody<T>(
  schema: { safeParse: (value: unknown) => { success: true; data: T } | { success: false; error: { issues: Array<{ path: PropertyKey[]; message: string }> } } },
  body: unknown,
  code: string,
): T {
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new BadRequestException({
      code,
      message: "Request details are invalid",
      issues: parsed.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }
  return parsed.data;
}

@ApiTags("dogs")
@ApiBearerAuth()
@Controller("v1/dogs")
export class DogController {
  constructor(private readonly dogs: DogService) {}

  @Post()
  @ApiOperation({ summary: "Create a dog for the authenticated owner" })
  @ApiHeader({ name: "x-idempotency-key", required: true, description: "UUID retained across retries" })
  create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Headers("x-idempotency-key") idempotencyKey: string | undefined,
    @Body() body: unknown,
  ): Promise<DogSummary> {
    return this.dogs.create(
      principal,
      parseBody<DogInput>(dogInputSchema, body, "INVALID_DOG"),
      requireIdempotencyKey(idempotencyKey),
    );
  }

  @Get()
  @ApiOperation({ summary: "List the authenticated owner's active dogs" })
  list(@CurrentPrincipal() principal: AuthPrincipal): Promise<DogSummary[]> {
    return this.dogs.list(principal);
  }

  @Post(":dogId/temperament-revisions")
  @ApiOperation({ summary: "Append a temperament profile revision" })
  @ApiHeader({ name: "x-idempotency-key", required: true, description: "UUID retained across retries" })
  appendTemperamentRevision(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param("dogId", new ParseUUIDPipe({ version: "4" })) dogId: string,
    @Headers("x-idempotency-key") idempotencyKey: string | undefined,
    @Body() body: unknown,
  ): Promise<TemperamentProfile> {
    return this.dogs.appendTemperamentRevision(
      principal,
      dogId,
      parseBody(temperamentProfileInputSchema, body, "INVALID_TEMPERAMENT_PROFILE"),
      requireIdempotencyKey(idempotencyKey),
    );
  }

  @Get(":dogId/temperament")
  @ApiOperation({ summary: "Get the current temperament profile" })
  getCurrentTemperament(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param("dogId", new ParseUUIDPipe({ version: "4" })) dogId: string,
  ): Promise<TemperamentProfile> {
    return this.dogs.getCurrentTemperament(principal, dogId);
  }
}