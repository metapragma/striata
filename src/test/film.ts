/** Helpers for the tests of a scene that is a list of shots. */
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
