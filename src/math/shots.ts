/**
 * A film is a list of shots. A shot is the state of the picture at a moment of rest:
 * an object of numbers. The timeline goes from shot to shot, and between two shots
 * the picture is a mix of their numbers.
 *
 * Pure: no graphics, no DOM.
 */
import { clamp, mixAll, smooth, smoother, within } from "./motion";

/** The state of the picture at a place in the film: a whole number is a shot. */
export function shotAt<Shot>(shots: readonly Shot[], at: number): Shot {
  const place = clamp(at, 0, shots.length - 1);
  const [before, after] = [shots[Math.floor(place)], shots[Math.ceil(place)]];
  if (before === undefined || after === undefined) {
    throw new Error("The film has no shots.");
  }
  return mixAll(before, after, smoother(place - Math.floor(place)));
}

/** The number of the shot with this name, for the timeline. */
export function numberOf(names: readonly string[], name: string): number {
  const found = names.indexOf(name);
  if (found < 0 || names.lastIndexOf(name) !== found) {
    throw new Error(`The film needs one shot "${name}".`);
  }
  return found;
}

/** One number for each key. */
export const forAll = <Key extends string>(keys: readonly Key[], value: (key: Key) => number) =>
  Object.fromEntries(keys.map((key) => [key, value(key)])) as Readonly<Record<Key, number>>;

/** 1 for the keys in the list `bright`, and 0 for the others. */
export const lit = <Key extends string>(keys: readonly Key[], bright: readonly Key[]) =>
  forAll(keys, (key) => (bright.includes(key) ? 1 : 0));

/** When one text goes and another one comes at the same place, the first one is away before the second one shows. */
export const afterOther = (strength: number): number => smooth(within(strength, 0.5, 1));
