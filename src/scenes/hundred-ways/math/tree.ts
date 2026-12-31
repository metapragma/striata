/** A B+-tree with many keys, the way to one key, and the questions on this way. */

/** The pages of each level, from the top. The last level has the keys. */
export function levelsOf(keys: number, signs: number): readonly number[] {
  const levels = [Math.ceil(keys / signs)];
  for (let top = levels[0] ?? 1; top > 1; levels.unshift(top)) {
    // A page with 99 signs has 100 parts, and each part leads to a page of the next level.
    top = Math.ceil(top / (signs + 1));
  }
  return levels;
}

/** All pages of a level have equally many things, or one more. The things of page `i`, from the first one to the end. */
const shareOf = (things: number, pages: number, i: number): readonly [from: number, to: number] => [
  Math.floor((i * things) / pages),
  Math.floor(((i + 1) * things) / pages),
];
/** The page that has a thing. */
const pageWith = (things: number, pages: number, thing: number): number =>
  Math.floor(((thing + 1) * pages - 1) / things);

/** One question on a page: is the key to the left or to the right? */
export interface Question {
  /** The parts that were left before the question: from the first one to the end. */
  readonly from: number;
  readonly to: number;
  /** The place of the sign. On the last page, a key is asked, so this is the middle of the key. */
  readonly at: number;
  /** What is left after the question. */
  readonly left: readonly [from: number, to: number];
}

/** A page on the way. */
export interface Page {
  /** The keys that are left when the search comes to this page. */
  readonly keys: number;
  /** The parts of the page: one more than its signs, or on the last page its keys. */
  readonly parts: number;
  /** The part that has the key, from 0. */
  readonly chosen: number;
  /** True: the page has the keys, and no signs. */
  readonly last: boolean;
  /** The pages of its level. */
  readonly level: number;
  readonly questions: readonly Question[];
}

/** Each question is about the middle of what is left. */
export function questionsOf(parts: number, chosen: number, last: boolean): readonly Question[] {
  const questions: Question[] = [];
  let [from, to] = [0, parts];
  while (to - from > 1 || (last && to > from)) {
    if (last) {
      const middle = from + Math.floor((to - from) / 2);
      const left: Question["left"] =
        chosen === middle
          ? [middle, middle + 1]
          : chosen < middle
            ? [from, middle]
            : [middle + 1, to];
      questions.push({ from, to, at: middle + 0.5, left });
      if (chosen === middle) {
        break;
      }
      [from, to] = left;
    } else {
      const at = from + Math.ceil((to - from) / 2);
      const left: Question["left"] = chosen < at ? [from, at] : [at, to];
      questions.push({ from, to, at, left });
      [from, to] = left;
    }
  }
  return questions;
}

/** The pages from the top to a key. The first key is 0. */
export function wayTo(key: number, keys: number, signs: number): readonly Page[] {
  const levels = levelsOf(keys, signs);
  // The number of the page on each level, from the last level up.
  const pages: number[] = [];
  let [thing, things] = [key, keys];
  for (const level of [...levels].reverse()) {
    thing = pageWith(things, level, thing);
    things = level;
    pages.unshift(thing);
  }
  return levels.map((level, i) => {
    const last = i === levels.length - 1;
    const page = pages[i] ?? 0;
    const below = levels[i + 1] ?? keys;
    const [first, end] = shareOf(below, level, page);
    const chosen = (last ? key : (pages[i + 1] ?? 0)) - first;
    // The keys below the page: down to the last level, and then to the keys.
    let [from, to] = [page, page + 1];
    for (let k = i; k < levels.length; k += 1) {
      const next = levels[k + 1] ?? keys;
      from = Math.floor((from * next) / (levels[k] ?? 1));
      to = Math.floor((to * next) / (levels[k] ?? 1));
    }
    const parts = end - first;
    return {
      keys: to - from,
      parts,
      chosen,
      last,
      level,
      questions: questionsOf(parts, chosen, last),
    };
  });
}

/** All questions on the way. */
export const askedOn = (way: readonly Page[]): number =>
  way.reduce((sum, { questions }) => sum + questions.length, 0);
