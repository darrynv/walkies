import { z } from "zod";

export const temperamentModelVersion = "temperament-v1" as const;

export const weightClassSchema = z.enum([
  "toy",
  "small",
  "medium",
  "large",
  "giant",
]);
export type WeightClass = z.infer<typeof weightClassSchema>;

export const playStyleSchema = z.enum([
  "chase",
  "wrestle",
  "tug",
  "parallel-walker",
  "ball-obsessed",
  "non-player",
]);
export type PlayStyle = z.infer<typeof playStyleSchema>;

export const triggerSchema = z.enum([
  "bikes",
  "skateboards",
  "small-dogs",
  "intact-males",
  "resource-guarding-toys",
  "resource-guarding-food",
  "resource-guarding-water",
  "prey-drive",
]);
export type Trigger = z.infer<typeof triggerSchema>;

export const protocolSchema = z.enum([
  "yellow-ribbon",
  "muzzle-trained",
  "on-lead-only",
]);
export type Protocol = z.infer<typeof protocolSchema>;

export const vaccinationTierSchema = z.enum(["unknown", "c3", "c5"]);
export type VaccinationTier = z.infer<typeof vaccinationTierSchema>;

export const temperamentProfileInputSchema = z.object({
  weightClass: weightClassSchema,
  dogSociability: z.number().int().min(1).max(5),
  peopleSociability: z.number().int().min(1).max(5),
  energy: z.number().int().min(1).max(5),
  staminaMinutes: z.number().int().min(5).max(480),
  playStyles: z.array(playStyleSchema).min(1).max(6),
  triggers: z.array(triggerSchema).max(8).default([]),
  protocols: z.array(protocolSchema).max(3).default([]),
  vaccinationTier: vaccinationTierSchema,
  vaccinationDate: z.string().date().nullable(),
  parasitePreventionCurrent: z.boolean().nullable(),
}).superRefine((profile, context) => {
  if (profile.vaccinationTier !== "unknown" && profile.vaccinationDate === null) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["vaccinationDate"],
      message: "A vaccination date is required when a vaccination tier is declared",
    });
  }
});

export type TemperamentProfileInput = z.infer<typeof temperamentProfileInputSchema>;

export const temperamentProfileSchema = temperamentProfileInputSchema.and(z.object({
  revisionId: z.string().uuid(),
  revisionNumber: z.number().int().positive(),
  modelVersion: z.literal(temperamentModelVersion),
  dogId: z.string().uuid(),
}));

export type TemperamentProfile = z.infer<typeof temperamentProfileSchema>;

export const dogInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  breedLabels: z.array(z.string().trim().min(1).max(80)).min(1).max(4),
  sex: z.enum(["female", "male"]),
  desexed: z.boolean(),
  dateOfBirth: z.string().date().nullable(),
  councilRegistrationConfirmed: z.boolean(),
});

export type DogInput = z.infer<typeof dogInputSchema>;

export interface DogSummary extends DogInput {
  id: string;
  discoverable: boolean;
  currentTemperamentRevision: number | null;
}

export const ownerProfileInputSchema = z.object({
  firstName: z.string().trim().min(1).max(80),
  birthMonth: z.number().int().min(1).max(12),
  birthYear: z.number().int().min(1900),
  suburbCode: z.string().trim().min(2).max(24),
});

export type OwnerProfileInput = z.infer<typeof ownerProfileInputSchema>;

export interface OwnerProfile extends OwnerProfileInput {
  id: string;
}

export const walkContextSchema = z.object({
  leadPolicy: z.enum(["on-lead", "off-lead", "mixed"]),
  toysPresent: z.boolean(),
});

export type WalkContext = z.infer<typeof walkContextSchema>;

export const packRoleSchema = z.enum(["organiser", "co-organiser", "member"]);
export type PackRole = z.infer<typeof packRoleSchema>;

export const packVisibilitySchema = z.enum(["open", "request-to-join", "hidden"]);
export type PackVisibility = z.infer<typeof packVisibilitySchema>;

export const membershipStateSchema = z.enum(["pending", "active", "declined", "removed"]);
export type MembershipState = z.infer<typeof membershipStateSchema>;

export const packInputSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(2_000),
  focus: z.string().trim().min(1).max(160),
  suburbCode: z.string().trim().min(2).max(24),
  visibility: packVisibilitySchema,
  rules: z.array(z.string().trim().min(1).max(300)).max(20).default([]),
  joiningQuestions: z.array(z.string().trim().min(1).max(300)).max(10).default([]),
  dogIds: z.array(z.string().uuid()).min(1).max(10),
}).superRefine((pack, context) => {
  if (new Set(pack.dogIds).size !== pack.dogIds.length) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["dogIds"], message: "Choose each dog only once" });
  }
});
export type PackInput = z.infer<typeof packInputSchema>;

export interface PackSummary extends PackInput {
  id: string;
  slug: string;
  memberCount: number;
  currentOwnerRole: PackRole | null;
  currentMembershipState: MembershipState | null;
}

export const packJoinInputSchema = z.object({
  dogIds: z.array(z.string().uuid()).min(1).max(10),
  answers: z.array(z.string().trim().min(1).max(1_000)).max(10).default([]),
  invitationCode: z.string().uuid().nullable().default(null),
}).superRefine((request, context) => {
  if (new Set(request.dogIds).size !== request.dogIds.length) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["dogIds"], message: "Choose each dog only once" });
  }
});
export type PackJoinInput = z.infer<typeof packJoinInputSchema>;

export interface PackMembershipSummary {
  ownerId: string;
  firstName: string;
  role: PackRole;
  state: MembershipState;
  dogIds: string[];
  answers: string[];
  joinedAt: string;
}

export interface PackInvitation {
  invitationId: string;
  code: string;
  expiresAt: string;
  maxUses: number;
  useCount: number;
}

export const packInvitationLookupInputSchema = z.object({
  code: z.string().uuid(),
});

export const packInvitationInputSchema = z.object({
  expiresAt: z.string().datetime({ offset: true }),
  maxUses: z.number().int().min(1).max(10_000),
});
export type PackInvitationInput = z.infer<typeof packInvitationInputSchema>;

export const membershipDecisionInputSchema = z.object({
  state: z.enum(["active", "declined", "removed"]),
  role: packRoleSchema.optional(),
});
export type MembershipDecisionInput = z.infer<typeof membershipDecisionInputSchema>;

export const rsvpStateSchema = z.enum([
  "invited",
  "requested",
  "confirmed",
  "waitlisted",
  "checked-in",
  "no-show",
  "cancelled",
  "declined",
]);

export const screeningDecisionSchema = z.enum(["accept", "flag", "decline"]);

export const overrideReasonSchema = z.enum([
  "known-dog-history",
  "professional-guidance",
  "event-control-adjustment",
  "profile-correction-pending",
  "other-documented",
]);

export const domainEventSchema = z.object({
  id: z.string().uuid(),
  type: z.string().regex(/^[a-z]+(?:\.[a-z]+)+$/),
  aggregateType: z.string().min(1).max(64),
  aggregateId: z.string().uuid(),
  occurredAt: z.string().datetime({ offset: true }),
  actorOwnerId: z.string().uuid().nullable(),
  correlationId: z.string().uuid(),
  schemaVersion: z.number().int().positive(),
  payload: z.record(z.unknown()),
});

export type DomainEvent = z.infer<typeof domainEventSchema>;

export const auditEventSchema = z.object({
  id: z.string().uuid(),
  action: z.string().min(1).max(128),
  actorType: z.enum(["owner", "reviewer", "system"]),
  actorId: z.string().uuid().nullable(),
  subjectType: z.string().min(1).max(64),
  subjectId: z.string().uuid(),
  reason: z.string().max(1_000).nullable(),
  occurredAt: z.string().datetime({ offset: true }),
  requestId: z.string().uuid().nullable(),
  metadata: z.record(z.unknown()),
});

export type AuditEvent = z.infer<typeof auditEventSchema>;