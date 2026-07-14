import { describe, expect, it } from "vitest";
import {
  dogInputSchema,
  mediaManifestInputSchema,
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

describe("mediaManifestInputSchema", () => {
  const dogId = "10000000-0000-4000-8000-000000000001";
  const uploadId = "20000000-0000-4000-8000-000000000001";
  const item = { uploadId, width: 1200, height: 800, position: 0 };

  it("accepts an ordered dog gallery of up to five photos", () => {
    const items = Array.from({ length: 5 }, (_, position) => ({
      ...item,
      uploadId: `20000000-0000-4000-8000-00000000000${position + 1}`,
      position,
    }));

    expect(mediaManifestInputSchema.parse({
      subject: { type: "dog", dogId },
      expectedVersion: 0,
      items,
    }).items).toHaveLength(5);
  });

  it("rejects more than one owner portrait", () => {
    expect(() => mediaManifestInputSchema.parse({
      subject: { type: "owner" },
      expectedVersion: 0,
      items: [item, { ...item, uploadId: "20000000-0000-4000-8000-000000000002", position: 1 }],
    })).toThrow("An owner profile supports one portrait");
  });

  it("rejects duplicate or gapped positions", () => {
    expect(() => mediaManifestInputSchema.parse({
      subject: { type: "dog", dogId },
      expectedVersion: 0,
      items: [item, { ...item, uploadId: "20000000-0000-4000-8000-000000000002", position: 2 }],
    })).toThrow("Photo positions must be unique and contiguous from zero");
  });

  it("requires exactly one retained asset or upload reference", () => {
    expect(() => mediaManifestInputSchema.parse({
      subject: { type: "owner" },
      expectedVersion: 0,
      items: [{ ...item, assetId: "30000000-0000-4000-8000-000000000001" }],
    })).toThrow("Choose exactly one retained asset or uploaded image");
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