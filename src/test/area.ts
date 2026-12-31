import type { Area, Place } from "../math/drawing";

/** The area inside an outline, by the shoelace formula. */
export function areaOf(corners: readonly Place[]): number {
  return Math.abs(
    corners.reduce((total, [x0, y0], i) => {
      const [x1, y1] = corners[(i + 1) % corners.length] ?? [x0, y0];
      return total + (x0 * y1 - x1 * y0) / 2;
    }, 0),
  );
}

/** The sides of the smallest box around some places. */
export function boundsOf(places: readonly Place[]) {
  const [xs, ys] = [places.map(([x]) => x), places.map(([, y]) => y)];
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  };
}

/** The pairs of click areas that lie on each other. Two areas can touch. */
export function areasOnAreas(areas: readonly Area[]): string[] {
  const boxes = areas.map(({ key, corners }) => ({ key, ...boundsOf(corners) }));
  return boxes.flatMap((a, i) =>
    boxes
      .slice(i + 1)
      .filter(
        (b) =>
          Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1e-9 &&
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1e-9,
      )
      .map((b) => `${a.key} on ${b.key}`),
  );
}
