/**
 * The shots of a scene. A shot is the state of a picture at a moment of rest: an
 * object with numbers. The timeline goes from shot to shot, and between two shots
 * the picture is a mix of both.
 *
 * Pure: no graphics, no DOM.
 */
import { clamp, mixAll, smooth, smoother, within } from "./motion";

export interface Film<Shot> {
  /** The number of a shot, for the timeline. Throws an error if there is no such shot. */
  readonly numberOf: (name: string) => number;
  /** The picture at a number. Between two shots, it is on its way from one to the other. */
  readonly at: (number: number) => Shot;
  /** The names of the shots, in order. */
  readonly names: readonly string[];
}

/**
 * All shots have the same parts. Two shots cannot have the same name. `between`: the
 * picture between two shots, if it is not only a mix of their numbers.
 */
export function filmOf<Shot>(
  shots: readonly (readonly [name: string, shot: Shot])[],
  between: (before: Shot, after: Shot, k: number) => Shot = mixAll,
): Film<Shot> {
  const names = shots.map(([name]) => name);
  const double = names.find((name, i) => names.indexOf(name) !== i);
  if (double !== undefined) {
    throw new Error(`The film has more than one shot "${double}".`);
  }
  return {
    names,
    numberOf: (name) => {
      const found = names.indexOf(name);
      if (found < 0) {
        throw new Error(`The film has no shot "${name}".`);
      }
      return found;
    },
    at: (number) => {
      const place = clamp(number, 0, shots.length - 1);
      const [before, after] = [shots[Math.floor(place)], shots[Math.ceil(place)]];
      if (before === undefined || after === undefined) {
        throw new Error("The film has no shots.");
      }
      return between(before[1], after[1], smoother(place - Math.floor(place)));
    },
  };
}

/** One value for each key. Many parts of a shot have this form. */
export const forAll = <Key extends string | number, Value>(
  keys: readonly Key[],
  value: (key: Key) => Value,
) => Object.fromEntries(keys.map((key) => [key, value(key)])) as Readonly<Record<Key, Value>>;

/** 1 for the keys in the list `bright`, and 0 for the others. */
export const lit = <Key extends string | number>(keys: readonly Key[], bright: readonly Key[]) =>
  forAll(keys, (key) => (bright.includes(key) ? 1 : 0));

/** When one text goes and another one comes at the same place, the first one is away before the second one shows. */
export const afterOther = (strength: number): number => smooth(within(strength, 0.5, 1));
