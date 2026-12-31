/** Helpers for the tests of a scene that is a list of shots. */

type Overrides = Readonly<Record<string, number>>;
interface Steps {
  readonly steps: readonly { readonly id: string; readonly start: number; readonly end: number }[];
  readonly frame: (t: number, overrides: Overrides) => { readonly caption: string };
}

/** The captions of a step in their order. `overrides` are the values of the person. */
export function captionsOf(
  { steps, frame }: Steps,
  id: string,
  overrides: Overrides = {},
): readonly string[] {
  const step = steps.find((one) => one.id === id);
  if (step === undefined) {
    throw new Error(`There is no step ${id}.`);
  }
  const all: string[] = [];
  for (let t = step.start + 0.05; t < step.end; t += 0.1) {
    const { caption } = frame(t, overrides);
    if (all.at(-1) !== caption) {
      all.push(caption);
    }
  }
  return all;
}

interface Film {
  readonly duration: number;
  readonly frame: (
    t: number,
    overrides: Readonly<Record<string, never>>,
  ) => { readonly caption: string; readonly params: object };
}

/** For each caption, the last shot at which the film rests while this caption shows. */
export function restsOf({ duration, frame }: Film): ReadonlyMap<string, number> {
  const seen = new Map<string, number>();
  const at = (t: number) => {
    const { caption, params } = frame(t, {});
    return { caption, shot: "shot" in params ? params.shot : undefined };
  };
  for (let t = 0.05; t < duration; t += 0.1) {
    const [now, before] = [at(t), at(t - 0.05)];
    if (typeof now.shot === "number" && Number.isInteger(now.shot) && now.shot === before.shot) {
      seen.set(now.caption, now.shot);
    }
  }
  return seen;
}
