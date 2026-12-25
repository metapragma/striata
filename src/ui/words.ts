/** Small helpers for the words of a scene. */

/** "Bo", "Bo and Chen", "Bo, Chen and Fay". */
export function listed(names: readonly string[]): string {
  if (names.length <= 1) {
    return names.join("");
  }
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1) ?? ""}`;
}
