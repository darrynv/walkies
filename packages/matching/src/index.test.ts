import { describe, expect, it } from "vitest";
import { evaluateCompatibility, type CompatibilityDogProfile } from "./index.js";

const baseProfile: CompatibilityDogProfile = {
  revisionId: "00000000-0000-4000-8000-000000000001",
  revisionNumber: 1,
  modelVersion: "temperament-v1",
  dogId: "10000000-0000-4000-8000-000000000001",
  weightClass: "medium",
  sex: "female",
  desexed: true,
  dogSociability: 4,
  peopleSociability: 4,
  energy: 3,
  staminaMinutes: 60,
  playStyles: ["parallel-walker"],
  triggers: [],
  protocols: ["on-lead-only"],
  vaccinationTier: "c5",
  vaccinationDate: "2026-06-01",
  parasitePreventionCurrent: true,
};

describe("evaluateCompatibility", () => {
  it("accepts dogs with compatible play, energy, and size", () => {
    const second = {
      ...baseProfile,
      revisionId: "00000000-0000-4000-8000-000000000002",
      dogId: "10000000-0000-4000-8000-000000000002",
      weightClass: "small",
      energy: 4,
    } satisfies CompatibilityDogProfile;

    const result = evaluateCompatibility(baseProfile, second, {
      leadPolicy: "on-lead",
      toysPresent: false,
    });

    expect(result.decision).toBe("accept");
    expect(result.score).toBe(85);
    expect(result.factors.map((factor) => factor.code)).toEqual([
      "SHARED_PLAY_STYLE",
      "SIMILAR_ENERGY",
      "ADJACENT_SIZE",
    ]);
  });

  it("applies hard exclusions before affinity scoring", () => {
    const preyDrivenDog = {
      ...baseProfile,
      triggers: ["prey-drive"],
    } satisfies CompatibilityDogProfile;
    const toyDog = {
      ...baseProfile,
      revisionId: "00000000-0000-4000-8000-000000000002",
      dogId: "10000000-0000-4000-8000-000000000002",
      weightClass: "toy",
    } satisfies CompatibilityDogProfile;

    const result = evaluateCompatibility(preyDrivenDog, toyDog, {
      leadPolicy: "off-lead",
      toysPresent: false,
    });

    expect(result.decision).toBe("decline");
    expect(result.factors[0]?.code).toBe("PREY_DRIVE_TOY_OFF_LEAD");
    expect(result.score).toBe(0);
  });

  it("is symmetric and records stable revision ordering", () => {
    const second = {
      ...baseProfile,
      revisionId: "00000000-0000-4000-8000-000000000002",
      dogId: "10000000-0000-4000-8000-000000000002",
      playStyles: ["parallel-walker", "ball-obsessed"],
    } satisfies CompatibilityDogProfile;
    const context = { leadPolicy: "on-lead", toysPresent: true } as const;

    expect(evaluateCompatibility(baseProfile, second, context)).toEqual(
      evaluateCompatibility(second, baseProfile, context),
    );
  });
});