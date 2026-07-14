export function previousTemperamentStep(step: number): number | null {
  return step > 1 ? step - 1 : null;
}

export function returnToPackListState() {
  return { error: null, selected: null, mode: "list" as const };
}
