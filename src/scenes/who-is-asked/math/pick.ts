/** The question of the person, as the values of three parameters, and what a click makes of it. */
import { BASES, type Base, IDS, type Question } from "./rules";

export type Picked = {
  /** The first id and the last id of the question. 0: no id. */
  readonly from: number;
  readonly to: number;
  /** The number of the base, from 1. 0: no base. */
  readonly base: number;
};

const NOTHING: Picked = { from: 0, to: 0, base: 0 };

export function questionOf({ from, to, base }: Picked): Question | null {
  const asked = BASES[base - 1];
  if (asked !== undefined) {
    return { by: "base", base: asked };
  }
  return from > 0 ? { by: "id", from, to: Math.max(from, to) } : null;
}

export interface Click {
  readonly label: string;
  readonly pressed: boolean;
  readonly set: Picked;
}

/**
 * The first click asks for one id. A click on another id then asks for all ids
 * between the two. After that, a click outside starts again.
 */
export function clickOnId(id: number, picked: Question | null): Click {
  const one = { ...NOTHING, from: id, to: id };
  if (picked?.by !== "id") {
    return { label: `Ask for pilot ${id}`, pressed: false, set: one };
  }
  const { from, to } = picked;
  if (id >= from && id <= to) {
    return { label: `Ask for pilot ${id}`, pressed: true, set: one };
  }
  if (from !== to) {
    return { label: `Ask for pilot ${id}`, pressed: false, set: one };
  }
  const [first, last] = id < from ? [id, to] : [from, id];
  return {
    label: `Ask for pilots ${first} to ${last}`,
    pressed: false,
    set: { ...NOTHING, from: first, to: last },
  };
}

export const clickOnBase = (base: Base, picked: Question | null): Click => ({
  label: `Ask who is in ${base}`,
  pressed: picked?.by === "base" && picked.base === base,
  set: { ...NOTHING, base: BASES.indexOf(base) + 1 },
});

/** The largest values, for the controls. */
export const LAST_ID = IDS.at(-1) ?? 0;
