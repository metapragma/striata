import type { Place } from "../math/drawing";

/** The area inside an outline, by the shoelace formula. */
export function areaOf(corners: readonly Place[]): number {
  return Math.abs(
    corners.reduce((total, [x0, y0], i) => {
      const [x1, y1] = corners[(i + 1) % corners.length] ?? [x0, y0];
      return total + (x0 * y1 - x1 * y0) / 2;
    }, 0),
  );
}
