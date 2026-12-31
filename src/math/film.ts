/**
 * The shots of a scene. A shot is the state of a picture at a moment of rest: an
 * object with numbers. The timeline goes from shot to shot, and between two shots
 * the picture is a mix of both.
 *
 * Pure: no graphics, no DOM.
 */
import { clamp, mix, mixAll, smooth, smoother, within } from "./motion";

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
 * Shots that name only what is new. All other parts stay as they were, but the parts in `once` go
 * back to their value there, for example the notes: a note is there for one shot only.
 */
export function shotsFrom<Shot>(
  start: Shot,
  once: Partial<Shot>,
  changes: readonly (readonly [name: string, change: Partial<Shot>])[],
): Named<Shot> {
  let now = start;
  return changes.map(([name, change]) => {
    now = { ...now, ...once, ...change };
    return [name, now];
  });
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

/**
 * A thing at one place, and how strong it shows. If it is the same in both shots, it stays. If not, the
 * first one goes, and then the second one comes.
 */
export const inTurn = <Item>(
  before: Item,
  after: Item,
  k: number,
  same: (a: Item, b: Item) => boolean = Object.is,
): readonly (readonly [item: Item, strength: number])[] =>
  same(before, after)
    ? [[after, 1]]
    : [
        [before, afterOther(1 - k)],
        [after, afterOther(k)],
      ];

/** How much something is true on the way from one shot to the next one: 0 is no, and 1 is yes. */
export const shareOf = <Shot>(
  { before, after, k }: { readonly before: Shot; readonly after: Shot; readonly k: number },
  isTrue: (shot: Shot) => boolean,
): number => mix(isTrue(before) ? 1 : 0, isTrue(after) ? 1 : 0, smoother(k));
