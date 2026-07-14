import { describe, expect, it } from "vitest";
import { isAtLeastSeventeen } from "./owner.service.js";

describe("isAtLeastSeventeen", () => {
  const now = new Date("2026-07-13T00:00:00.000Z");

  it("accepts someone older than seventeen", () => {
    expect(isAtLeastSeventeen(12, 2008, now)).toBe(true);
  });

  it("rejects someone younger than seventeen", () => {
    expect(isAtLeastSeventeen(6, 2010, now)).toBe(false);
  });

  it("conservatively waits until after the birth month when only month and year are stored", () => {
    expect(isAtLeastSeventeen(7, 2009, now)).toBe(false);
    expect(isAtLeastSeventeen(6, 2009, now)).toBe(true);
  });
});