import { previousTemperamentStep, returnToPackListState } from "./navigation-decisions";

describe("navigation decisions", () => {
  it("defers from the first temperament step and moves back from later steps", () => {
    expect(previousTemperamentStep(1)).toBeNull();
    expect(previousTemperamentStep(2)).toBe(1);
    expect(previousTemperamentStep(3)).toBe(2);
  });

  it("returns Pack child flows to a clean list state", () => {
    expect(returnToPackListState()).toEqual({ error: null, selected: null, mode: "list" });
  });
});