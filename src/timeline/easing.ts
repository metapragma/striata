/**
 * An easing maps progress u in [0, 1] to eased progress.
 * Contract: ease(0) = 0, ease(1) = 1, and the result does not decrease.
 * The timeline tests check this contract for every easing in `easings`.
 */
export type Easing = (u: number) => number;

export const linear: Easing = (u) => u;

/** Slow start and slow end. The default for directed motion. */
export const easeInOut: Easing = (u) => (u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2);

/** Fast start, slow end. */
export const easeOut: Easing = (u) => 1 - (1 - u) ** 3;

export const easings = { linear, easeInOut, easeOut } as const;
