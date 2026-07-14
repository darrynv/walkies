import { describe, expect, it } from "vitest";
import {
  dogInputSchema,
  packInputSchema,
  packJoinInputSchema,
  temperamentProfileInputSchema,
} from "./index.js";

describe("dogInputSchema", () => {
  it("normalises dog names and breed labels", () => {
    const result = dogInputSchema.parse({
      name: "  Banjo  ",
      breedLabels: ["  Greyhound "],
      sex: "male",
      desexed: true,
      dateOfBirth: "2022-03-10",
      councilRegistrationConfirmed: true,
    });

    expect(result.name).toBe("Banjo");
    expect(result.breedLabels).toEqual(["Greyhound"]);
  });
});

describe("temperamentProfileInputSchema", () => {
  const profile = {
    weightClass: "medium",
    dogSociability: 4,
    peopleSociability: 3,
    energy: 4,
    staminaMinutes: 60,
    playStyles: ["parallel-walker"],
    triggers: [],
    protocols: ["on-lead-only"],
    vaccinationTier: "c5",
    vaccinationDate: "2026-06-01",
    parasitePreventionCurrent: true,
  } as const;

  it("accepts a complete canonical temperament input", () => {
    expect(temperamentProfileInputSchema.parse(profile)).toEqual(profile);
  });

  it("requires a date for a declared vaccination tier", () => {
    expect(() =>
      temperamentProfileInputSchema.parse({ ...profile, vaccinationDate: null }),
    ).toThrow("A vaccination date is required");
  });
});

describe("Pack contracts", () => {
  const dogId = "10000000-0000-4000-8000-000000000001";

  it("rejects duplicate organiser dogs", () => {
    expect(() => packInputSchema.parse({
      name: "Greyhound Pack",
      description: "Monthly local walks",
      focus: "Greyhounds",
      suburbCode: "2042",
      visibility: "request-to-join",
      rules: [],
      joiningQuestions: [],
      dogIds: [dogId, dogId],
    })).toThrow("Choose each dog only once");
  });

  it("rejects blank joining answers and duplicate dogs", () => {
    expect(() => packJoinInputSchema.parse({
      dogIds: [dogId, dogId],
      answers: ["   "],
      invitationCode: null,
    })).toThrow();
  });
});