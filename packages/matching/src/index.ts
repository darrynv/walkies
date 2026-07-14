import type { TemperamentProfile, WalkContext } from "@walkies/contracts";

export const compatibilityModelVersion = "compatibility-v1" as const;

export type CompatibilityDecision = "accept" | "flag" | "decline";

export interface CompatibilityFactor {
  code: string;
  effect: "affinity" | "caution" | "exclusion";
  message: string;
  points: number;
}

export interface CompatibilityResult {
  modelVersion: typeof compatibilityModelVersion;
  decision: CompatibilityDecision;
  score: number;
  profileRevisionIds: readonly [string, string];
  factors: CompatibilityFactor[];
}

export interface CompatibilityDogProfile extends TemperamentProfile {
  sex: "female" | "male";
  desexed: boolean;
}

const weightOrder = ["toy", "small", "medium", "large", "giant"] as const;

export function evaluateCompatibility(
  first: CompatibilityDogProfile,
  second: CompatibilityDogProfile,
  context: WalkContext,
): CompatibilityResult {
  const factors: CompatibilityFactor[] = [];

  const preyDriveConflict =
    context.leadPolicy !== "on-lead" &&
    ((first.triggers.includes("prey-drive") && second.weightClass === "toy") ||
      (second.triggers.includes("prey-drive") && first.weightClass === "toy"));

  if (preyDriveConflict) {
    factors.push({
      code: "PREY_DRIVE_TOY_OFF_LEAD",
      effect: "exclusion",
      message: "Not suitable for this off-lead setting due to a prey-drive and toy-size conflict.",
      points: -100,
    });
  }

  const intactMaleConflict =
    (first.sex === "male" && !first.desexed && second.triggers.includes("intact-males")) ||
    (second.sex === "male" && !second.desexed && first.triggers.includes("intact-males"));

  if (intactMaleConflict) {
    factors.push({
      code: "INTACT_MALE_TRIGGER",
      effect: "exclusion",
      message: "Not suitable because one dog is triggered by intact males.",
      points: -100,
    });
  }

  const sharedPlayStyles = first.playStyles.filter((style) => second.playStyles.includes(style));
  if (sharedPlayStyles.length > 0) {
    factors.push({
      code: "SHARED_PLAY_STYLE",
      effect: "affinity",
      message: `Compatible play styles: ${sharedPlayStyles.join(", ")}.`,
      points: Math.min(sharedPlayStyles.length * 10, 20),
    });
  }

  const energyGap = Math.abs(first.energy - second.energy);
  factors.push({
    code: energyGap <= 1 ? "SIMILAR_ENERGY" : "ENERGY_GAP",
    effect: energyGap <= 1 ? "affinity" : "caution",
    message: energyGap <= 1 ? "Similar energy levels." : "Different energy levels may need active management.",
    points: energyGap <= 1 ? 15 : -10,
  });

  const sizeGap = Math.abs(weightOrder.indexOf(first.weightClass) - weightOrder.indexOf(second.weightClass));
  factors.push({
    code: sizeGap <= 1 ? "ADJACENT_SIZE" : "SIZE_GAP",
    effect: sizeGap <= 1 ? "affinity" : "caution",
    message: sizeGap <= 1 ? "Compatible size bands." : "The size difference needs supervision.",
    points: sizeGap <= 1 ? 10 : -10,
  });

  if (context.toysPresent && (first.playStyles.includes("ball-obsessed") || second.playStyles.includes("ball-obsessed"))) {
    factors.push({
      code: "BALL_OBSESSED_WITH_TOYS",
      effect: "caution",
      message: "A ball-focused dog is attending; consider leaving shared toys at home.",
      points: -10,
    });
  }

  const hasExclusion = factors.some((factor) => factor.effect === "exclusion");
  const rawScore = 50 + factors.reduce((total, factor) => total + factor.points, 0);
  const score = Math.max(0, Math.min(100, rawScore));
  const hasCaution = factors.some((factor) => factor.effect === "caution");

  return {
    modelVersion: compatibilityModelVersion,
    decision: hasExclusion ? "decline" : hasCaution || score < 60 ? "flag" : "accept",
    score,
    profileRevisionIds: [first.revisionId, second.revisionId].sort() as [string, string],
    factors,
  };
}