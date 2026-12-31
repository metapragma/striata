/**
 * The shots of a scene. A shot is the state of a picture at a moment of rest: an
 * object with numbers. The timeline goes from shot to shot, and between two shots
 * the picture is a mix of both.
 *
 * Pure: no graphics, no DOM.
 */
import { clamp, mixAll, smooth, smoother, within } from "./motion";

export interface Film<Picture> {
  /** The number of a shot, for the timeline. Throws an error if there is no such shot. */
  readonly numberOf: (name: string) => number;
  /** The picture at a number. Between two shots, it is on its way from one to the other. */
  readonly at: (number: number) => Picture;
  /** The names of the shots, in order. */
  readonly names: readonly string[];
}

type Named<Shot> = readonly (readonly [name: string, shot: Shot])[];

/**
 * All shots have the same parts. Two shots cannot have the same name. `between`: the
 * picture between two shots, if it is not only a mix of their numbers.
 */
export const filmOf = <Shot>(
  shots: Named<Shot>,
  between: (before: Shot, after: Shot, k: number) => Shot = mixAll,
): Film<Shot> => filmWith(shots, (before, after, k) => between(before, after, smoother(k)));

/**
 * The same for a picture that has another form than a shot. `k` goes from 0 to 1 and is
 * not soft yet. At a moment of rest, both shots are the same shot, and `k` is 0.
 */
export function filmWith<Shot, Picture>(
  shots: Named<Shot>,
  picture: (before: Shot, after: Shot, k: number) => Picture,
): Film<Picture> {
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
      return picture(before[1], after[1], place - Math.floor(place));
    },
  };
}

/**
 * A film in which each shot is the one before it with a change. The parts in `again` do not
 * stay: each shot starts with them again, for example a short text that belongs to one shot.
 */
export function filmFrom<Shot extends object>(
  start: Shot,
  again: Partial<Shot>,
  changes: readonly (readonly [name: string, change: Partial<Shot>])[],
): Film<Shot> {
  let now = start;
  return filmOf(
    changes.map(([name, change]) => {
      now = { ...now, ...again, ...change };
      return [name, now];
    }),
  );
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
