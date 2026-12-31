import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import {
  CAPTION,
  type Drawing,
  edgesOf,
  type Label,
  type Line,
  type Paint,
  type Place,
  typeset,
  wordsOf,
} from "../../math/drawing";
import { between } from "../../test/arbitraries";
import { areasOnAreas, boundsOf } from "../../test/area";
import { captionsOf } from "../../test/film";
import {
  boxOf,
  doubleKeys,
  jumpsOf,
  labelsOf,
  lettersOf,
  outsideOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { ANSWERS, type FeedParams, model, START as OWN, shotOf, type Tone } from "./math";
import {
  countOf,
  EACH,
  FEWEST,
  hasCopy,
  LINES,
  READERS,
  tripsWith,
  turned,
  WISHES,
  WRITERS,
} from "./math/feed";
import { ASKED, COPIES, FILM } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { scene } from "./scene";
import { tones } from "./symbols";

const START: FeedParams = { shot: 0, says: 0, copies: OWN };
const at = (shot: string): FeedParams => ({ ...START, shot: shotOf(shot) });
const own = (copies: number): FeedParams => ({ ...at("try"), copies });
type Picture = Drawing<Tone>;
const formsOf = (p: FeedParams): readonly [wide: Picture, tall: Picture] => [
  model(p).drawing,
  model(p).tall,
];
const shown = (picture: Picture): readonly Label<Tone>[] =>
  labelsOf(picture).filter(({ strength }) => strength > 0.02);
const everyChoice = Array.from({ length: EACH + 1 }, (_, copies) => copies);
const storedIn = (copies: number): readonly boolean[] =>
  LINES.map((line) => Math.floor(copies / 2 ** line) % 2 === 1);

/** The example, written here one more time. */
const POSTS: Readonly<Record<string, number>> = { Ada: 1, Bo: 2, Cy: 6 };
const READS: Readonly<Record<string, number>> = { Dee: 8, Eli: 4, Fay: 1 };
const PAIRS = [
  ["Ada", "Dee"],
  ["Ada", "Eli"],
  ["Bo", "Dee"],
  ["Bo", "Eli"],
  ["Bo", "Fay"],
  ["Cy", "Dee"],
  ["Cy", "Fay"],
] as const;
const add = (all: readonly number[]): number => all.reduce((sum, one) => sum + one, 0);
const tripsBy = (isStored: boolean, [writer, reader]: readonly [string, string]): number =>
  (isStored ? POSTS[writer] : READS[reader]) ?? 0;

/** All posts and all reads of one day, each with the name of its person. */
const EVENTS = [POSTS, READS].flatMap((work) =>
  Object.entries(work).flatMap(([name, times]) => Array.from({ length: times }, () => name)),
);
/** One day in this order: the trips, and how many reads see an old post. */
function dayOf(events: readonly string[], stored: readonly boolean[]) {
  const newest = new Map<string, number>();
  const copies = new Map<number, number>();
  let [trips, old] = [0, 0];
  for (const name of events) {
    const isPost = name in POSTS;
    if (isPost) {
      newest.set(name, (newest.get(name) ?? 0) + 1);
    }
    PAIRS.forEach(([writer, reader], line) => {
      if (isPost && writer === name && stored[line]) {
        copies.set(line, newest.get(writer) ?? 0);
        trips += 1;
      }
      if (!isPost && reader === name) {
        trips += stored[line] ? 0 : 1;
        old += stored[line] && (copies.get(line) ?? 0) !== (newest.get(writer) ?? 0) ? 1 : 0;
      }
    });
  }
  return { trips, old };
}

describe("the feed", () => {
  it("has the numbers of the example", () => {
    expect(Object.fromEntries(WRITERS.map(({ name, posts }) => [name, posts]))).toEqual(POSTS);
    expect(Object.fromEntries(READERS.map(({ name, reads }) => [name, reads]))).toEqual(READS);
    expect(WRITERS.map(({ newest }) => newest)).toEqual([3, 4, 9]);
    expect(
      WISHES.map(({ writer, reader }) => [WRITERS[writer]?.name, READERS[reader]?.name]),
    ).toEqual(PAIRS);
    expect([tripsWith(0), tripsWith(EACH), tripsWith(COPIES), FEWEST]).toEqual([34, 20, 15, 14]);
  });

  test.prop([fc.shuffledSubarray(EVENTS, { minLength: EVENTS.length }), fc.nat(EACH)])(
    "needs the same trips in each order of the posts and the reads",
    (events, copies) => {
      expect(dayOf(events, storedIn(copies))).toEqual({ trips: tripsWith(copies), old: 0 });
    },
  );

  it("has one best choice: a copy if the reader reads more often than the writer posts", () => {
    const best = everyChoice.filter((copies) => tripsWith(copies) === FEWEST);
    expect(Math.min(...everyChoice.map(tripsWith))).toBe(FEWEST);
    expect(best.map(storedIn)).toEqual([
      PAIRS.map((pair) => tripsBy(false, pair) > tripsBy(true, pair)),
    ]);
  });

  it("gives one line a copy, or takes it away", () => {
    for (const copies of everyChoice) {
      const stored = storedIn(copies);
      expect(LINES.map((line) => hasCopy(copies, line))).toEqual(stored);
      expect(countOf(copies)).toBe(stored.filter(Boolean).length);
      for (const line of LINES) {
        expect(storedIn(turned(copies, line))).toEqual(stored.with(line, !stored[line]));
      }
    }
  });
});

/** The color of a text: a tone, or "mixed" while it changes. */
const inkOf = (tone: Paint<Tone> | undefined): string =>
  typeof tone !== "object" ? (tone ?? "?") : ([tone.from, tone.to][tone.k] ?? "mixed");
const textIn = (picture: Picture, key: string): Label<Tone> => {
  const found = labelsOf(picture).find((label) => label.key === key);
  if (found === undefined) {
    throw new Error(`The picture has no text "${key}".`);
  }
  return found;
};
const toneOf = (picture: Picture, key: string): string =>
  inkOf(textIn(picture, key).parts[0]?.tone);
const surfaceOf = (picture: Picture, key: string) =>
  [...picture.surfaces, ...(picture.moving?.surfaces ?? [])].find((one) => one.key === key);
const lineOf = (picture: Picture, key: string): Line<Tone> | undefined =>
  picture.lines.find((line) => line.key === key);
type Sides = ReturnType<typeof boxOf>;
const boundsIn = (picture: Picture, key: string): Sides =>
  boundsOf(lettersOf(textIn(picture, key)));
const isInside = (inner: Sides, outer: Sides): boolean =>
  inner.left >= outer.left &&
  inner.right <= outer.right &&
  inner.top >= outer.top &&
  inner.bottom <= outer.bottom;
const middleOf = ({ left, right, top, bottom }: Sides): Place => [
  (left + right) / 2,
  (top + bottom) / 2,
];
function expectNear([x, y]: Place, [a, b]: Place, about: string, digits = 6): void {
  expect(x, about).toBeCloseTo(a, digits);
  expect(y, about).toBeCloseTo(b, digits);
}

type Payer = "read" | "write";
/** What a picture at rest shows. */
interface State {
  /** The reader who opens the feed now. */
  readonly opens: string | null;
  /** The number of the newest post of each writer, or null if the picture shows a day. */
  readonly posts: readonly number[] | null;
  /** What lies at the reader end of each line: the number of a post, "" for a copy, or null. */
  readonly copies: readonly (string | null)[];
  /** Who pays for the trips of each line now. Null: no trip. */
  readonly pays: readonly (Payer | null)[];
  /** The lines that are weak now. */
  readonly weak: readonly number[];
  readonly total: readonly [trips: number, words: string] | null;
}
const NOBODY = PAIRS.map(() => null);
const EACH_ONE = PAIRS.map(() => "");
const readBy = (name: string): State["pays"] =>
  PAIRS.map(([, reader]) => (reader === name ? "read" : null));
const writtenBy = (name: string): State["pays"] =>
  PAIRS.map(([writer]) => (writer === name ? "write" : null));

const FORMS = [WIDE, TALL] as const;

/** The persons, their posts and copies, the lines with their trips, and the total. */
function expectPicture(picture: Picture, state: State, about: string, k: 0 | 1): void {
  const { opens, posts, copies, pays, weak, total } = state;
  const form = FORMS[k];
  const after = k === 0 ? " a day" : "";
  const work = (times: number, one: string) => `${times} ${one}${times === 1 ? "" : "s"}${after}`;

  for (const [names, tone, verb] of [
    [Object.entries(POSTS), "write", "writes"],
    [Object.entries(READS), "read", "reads"],
  ] as const) {
    const boxes = names.map(([name]) => boxOf(picture, name));
    names.forEach(([name, times], i) => {
      const isBright = opens === name;
      expect(surfaceOf(picture, name), `${about}: ${name}`).toMatchObject({
        tone,
        light: isBright ? 1 : 0,
        strength: 1,
      });
      const [box, small] = [boxes[i] ?? boxOf(picture, name), posts === null ? "work" : "now"];
      expect(textOf(picture, `name ${name}`)).toBe(name);
      expect(textOf(picture, `now ${name}`)).toBe(posts === null ? undefined : verb);
      expect(textOf(picture, `work ${name}`)).toBe(
        posts === null ? work(times, tone === "write" ? "post" : "read") : undefined,
      );
      for (const key of [`name ${name}`, `${small} ${name}`]) {
        expect(isInside(boundsIn(picture, key), box), `${about}: ${key}`).toBe(true);
        expect(toneOf(picture, key)).toBe(isBright ? "dark" : "text");
      }
      expect(boundsIn(picture, `${small} ${name}`).top).toBeGreaterThan(
        boundsIn(picture, `name ${name}`).bottom,
      );
      // The three boxes stand in one column, one below the other, with equal spaces.
      expect(box.left).toBeCloseTo(boxes[0]?.left ?? 0, 6);
      const [next, last] = [boxes[i + 1], boxes[i - 1]];
      if (next !== undefined && last !== undefined) {
        expect(next.top - box.bottom).toBeCloseTo(box.top - last.bottom, 6);
        expect(next.top - box.bottom).toBeGreaterThan(1);
      }
    });
  }
  // A writer and a reader stand at the same height.
  expect(boxOf(picture, "Ada").top).toBeCloseTo(boxOf(picture, "Dee").top, 6);
  expect(boxOf(picture, "Dee").left - boxOf(picture, "Ada").right).toBeGreaterThan(30);

  // The newest post lies in the box of its writer.
  Object.keys(POSTS).forEach((name, i) => {
    const key = `post ${name}`;
    const surface = surfaceOf(picture, key);
    if (posts === null) {
      expect(surface).toBeUndefined();
    } else {
      expect(surface).toMatchObject({ tone: "write", light: 1, strength: 1 });
      expect(isInside(boxOf(picture, key), boxOf(picture, name))).toBe(true);
      expect(boxOf(picture, key).left).toBeGreaterThan(boundsIn(picture, `name ${name}`).right);
    }
    const texts = labelsOf(picture).filter((text) => [key, `next ${name}`].includes(text.key));
    expect(texts.map(wordsOf), about).toEqual(posts === null ? [] : [`${posts[i]}`]);
    texts.forEach((text) => {
      expect(inkOf(text.parts[0]?.tone)).toBe("dark");
      expectNear(middleOf(boundsIn(picture, text.key)), middleOf(boxOf(picture, key)), about, 0);
    });
  });

  const heights: number[] = [];
  PAIRS.forEach(([writer, reader], line) => {
    const say = `${about}: ${writer} to ${reader}`;
    const place = boxOf(picture, `place ${line}`);
    expect(surfaceOf(picture, `place ${line}`)).toMatchObject({ tone: "empty", strength: 1 });
    const readerBox = boxOf(picture, reader);
    expect(isInside(place, readerBox), say).toBe(true);
    expect(place.right).toBeLessThan(boundsIn(picture, `name ${reader}`).left);
    expect(place.right - place.left).toBeCloseTo(place.bottom - place.top, 6);

    // What lies on this place now. A new post lies on the old one.
    const there = [`copy ${line}`, `new ${line}`].filter(
      (key) => surfaceOf(picture, key) !== undefined,
    );
    const words = copies[line];
    expect(there.length > 0, say).toBe(words !== null);
    const texts = there.flatMap((key) => {
      expect(surfaceOf(picture, key)).toMatchObject({ tone: "write", strength: 1 });
      expect(boxOf(picture, key).left).toBeCloseTo(place.left, 6);
      expect(boxOf(picture, key).bottom).toBeCloseTo(place.bottom, 6);
      return labelsOf(picture).filter((text) => text.key === key);
    });
    expect(texts.map(wordsOf), say).toEqual(words === null || words === "" ? [] : [words]);
    // A copy is bright only if it is the newest post.
    const newest = `${posts?.[Object.keys(POSTS).indexOf(writer)] ?? ""}`;
    if (words !== null) {
      const light = surfaceOf(picture, there.at(-1) ?? "")?.light;
      expect(light, say).toBe(words === newest ? 1 : 0);
      texts.forEach((text) => {
        expect(inkOf(text.parts[0]?.tone)).toBe(words === newest ? "dark" : "text");
        const box = boxOf(picture, text.key);
        expect(isInside(boundsOf(lettersOf(text)), box), say).toBe(true);
        expectNear(middleOf(boundsOf(lettersOf(text))), middleOf(box), say, 0);
      });
    }

    // The line, from the box of the writer to the place at the reader.
    const payer = pays[line] ?? null;
    const [from, to] = [boxOf(picture, writer), readerBox];
    const around = lineOf(picture, `around ${line}`);
    expect(around).toMatchObject({ tone: "ground", strength: 1 });
    const isWeak = weak.includes(line);
    for (const who of ["read", "write"] as const) {
      const one = lineOf(picture, `${who} ${line}`);
      expect(one?.strength, say).toBe(who === payer ? (isWeak ? 0.25 : 1) : undefined);
      const times = tripsBy(who === "write", [writer, reader]);
      const isPaid = posts === null && who === payer;
      const isCounted = isPaid && !isWeak;
      const key = `trips ${who} ${line}`;
      expect(textOf(picture, key), say).toBe(isCounted ? `${times}` : undefined);
      if (one === undefined) {
        continue;
      }
      expect(one.tone).toBe(who);
      expect(one.width, say).toBeCloseTo(posts === null ? times * form.line.trip : 1, 9);
      expect(one.points).toEqual(around?.points);
      if (isCounted) {
        // The number stands beside the one who pays, and the line stops before it.
        const number = boundsIn(picture, key);
        const [first, last] = [one.points[0] ?? [0, 0], one.points.at(-1) ?? [0, 0]];
        expect(toneOf(picture, key)).toBe("text");
        if (who === "write") {
          expect(number.left).toBeGreaterThan(from.right);
          expect(number.right).toBeLessThan(first[0] + 0.1);
          expect((from.right + first[0]) / 2).toBeCloseTo(middleOf(number)[0], 0);
        } else {
          expect(number.right).toBeLessThan(to.left);
          expect(number.left).toBeGreaterThan(last[0] - 0.1);
          expect((to.left + last[0]) / 2).toBeCloseTo(middleOf(number)[0], 0);
        }
        const near = who === "write" ? first : last;
        expect(Math.abs(middleOf(number)[1] - near[1]), say).toBeLessThan(0.3);
      }
    }
    const idle = lineOf(picture, `idle ${line}`);
    expect(idle?.strength).toBe(payer === null ? 1 : undefined);
    if (idle !== undefined) {
      expect(idle).toMatchObject({ tone: "idle", points: around?.points });
      expect(idle.width).toBeLessThan(form.line.now);
    }
    expect(around?.width).toBeGreaterThan(
      (lineOf(picture, `${payer ?? "idle"} ${line}`)?.width ?? 99) + 1,
    );
    const [start, end] = [around?.points[0] ?? [0, 0], around?.points.at(-1) ?? [0, 0]];
    expect(start[0]).toBeCloseTo(
      from.right + (posts === null && !isWeak && payer === "write" ? form.count.width : 0),
      6,
    );
    expect(end[0]).toBeCloseTo(
      to.left - (posts === null && !isWeak && payer === "read" ? form.count.width : 0),
      6,
    );
    expect(start[1]).toBeGreaterThan(from.top);
    expect(start[1]).toBeLessThan(from.bottom);
    // The line comes to the reader at the height of the place for the copy.
    expect(end[1], say).toBeCloseTo(middleOf(place)[1], 6);
    heights.push(end[1]);
  });
  // The lines of a box do not touch each other at the box, also if they are thick.
  PAIRS.forEach(([, reader], line) => {
    PAIRS.forEach(([, other], i) => {
      if (i < line && reader === other) {
        const boxes = [i, line].map((one) => boxOf(picture, `place ${one}`));
        expect((boxes[1]?.top ?? 0) - (boxes[0]?.bottom ?? 0)).toBeGreaterThan(0.5);
      }
    });
  });

  const totals = labelsOf(picture).filter(({ key }) => /^(total|unit) /.test(key));
  expect(totals.map(wordsOf), about).toEqual(total === null ? [] : [`${total[0]}`, total[1]]);
  const [number, unit] = totals.map((text) => boundsOf(lettersOf(text)));
  if (number !== undefined && unit !== undefined) {
    if (k === 0) {
      expect(number.left).toBeGreaterThan(boxOf(picture, "Dee").right + 3);
      expect(unit.top).toBeGreaterThan(number.bottom);
      expect(unit.left - number.left).toBeLessThan(1);
    } else {
      expect(number.top).toBeGreaterThan(boxOf(picture, "Cy").bottom + 1);
      expect(unit.left - number.right).toBeGreaterThan(1);
      expect(unit.left - number.right).toBeLessThan(3);
      expect(unit.bottom).toBeLessThan(
        Math.min(
          ...labelsOf(picture)
            .filter(({ key }) => key.startsWith("note "))
            .map((note) => lettersOf(note)[0][1]),
        ),
      );
    }
  }
}

const stateWith = (stored: readonly boolean[]): State => ({
  opens: null,
  posts: null,
  copies: stored.map((is) => (is ? "" : null)),
  pays: stored.map((is) => (is ? "write" : "read")),
  weak: [],
  total: [add(PAIRS.map((pair, line) => tripsBy(stored[line] ?? false, pair))), "trips a day"],
});
const SOME = PAIRS.map((pair) => pair.join() !== "Cy,Fay");
const NEW: State["posts"] = [3, 5, 9];
const rest: State = {
  opens: null,
  posts: [3, 4, 9],
  copies: NOBODY,
  pays: NOBODY,
  weak: [],
  total: null,
};
const NUMBERS: Readonly<Record<string, string>> = { Ada: "3", Bo: "4", Cy: "9" };
const STORED = PAIRS.map(([writer]) => NUMBERS[writer] ?? "?");
const RENEWED = STORED.map((words) => (words === "4" ? "5" : words));
const film: Readonly<Record<string, State>> = {
  start: rest,
  read: {
    ...rest,
    opens: "Dee",
    copies: PAIRS.map(([writer, reader]) => (reader === "Dee" ? (NUMBERS[writer] ?? "?") : null)),
    pays: readBy("Dee"),
    total: [3, "trips"],
  },
  store: { ...rest, copies: STORED },
  again: { ...rest, copies: STORED, opens: "Dee", total: [0, "trips"] },
  new: { ...rest, posts: NEW, copies: STORED },
  pushed: { ...rest, posts: NEW, copies: RENEWED, pays: writtenBy("Bo"), total: [3, "trips"] },
  day: { ...stateWith(PAIRS.map(() => false)), copies: NOBODY },
  push: { ...stateWith(PAIRS.map(() => true)), copies: EACH_ONE },
  ask: { ...stateWith(PAIRS.map(() => true)), weak: [0, 1, 2, 3, 4, 5], total: null },
  said: { ...stateWith(SOME), weak: [0, 1, 2, 3, 4, 5] },
  back: stateWith(SOME),
  try: stateWith(SOME),
};

const both = [0, 1] as const;

describe("the picture", () => {
  it("has the right persons, posts, lines and trips at each rest of the film", () => {
    expect(Object.keys(film)).toEqual(FILM.names);
    for (const [name, state] of Object.entries(film)) {
      for (const k of both) {
        expectPicture(formsOf(at(name))[k], state, name, k);
      }
    }
    expect(PAIRS[ASKED]).toEqual(["Cy", "Fay"]);
  });

  it("has the right lines and trips for each choice of the person", () => {
    for (const copies of everyChoice) {
      for (const k of both) {
        expectPicture(formsOf(own(copies))[k], stateWith(storedIn(copies)), `copies ${copies}`, k);
      }
    }
  });

  it("has clear texts at each rest", () => {
    for (const p of [...FILM.names.map(at), ...everyChoice.map(own)]) {
      for (const k of both) {
        for (const { key, size, strength } of labelsOf(formsOf(p)[k])) {
          expect(strength, key).toBe(1);
          const least = /^(total|trips|post|next|copy|new) /.test(key) ? [4, 3.9] : [3.3, 2.9];
          expect(size, key).toBeGreaterThanOrEqual(least[k] ?? 0);
        }
      }
    }
  });

  it("moves a post along its line, from the writer to the place at the reader", () => {
    for (const [name, key, before] of [
      ["read", "copy", "start"],
      ["pushed", "new", "new"],
    ] as const) {
      for (const k of both) {
        const last = formsOf(at(name))[k];
        const line = name === "read" ? 5 : 4;
        const [writer] = PAIRS[line] ?? ["Ada"];
        const seen: Place[] = [];
        for (let shot = shotOf(before) + 0.01; shot <= shotOf(name) + 1e-6; shot += 0.01) {
          const picture = formsOf({ ...START, shot })[k];
          const surface = surfaceOf(picture, `${key} ${line}`);
          if (surface !== undefined) {
            seen.push(middleOf(boxOf(picture, `${key} ${line}`)));
          }
        }
        const [first = [0, 0], end = [0, 0]] = [seen[0], seen.at(-1)];
        expect(first[0] - boxOf(last, writer).right, name).toBeLessThan(1);
        expect(first[0] - boxOf(last, `post ${writer}`).right, name).toBeGreaterThan(0);
        expectNear(end, middleOf(boxOf(last, `place ${line}`)), name, 2);
        const way = lineOf(last, `around ${line}`)?.points ?? [];
        const [left, right] = [way[0]?.[0] ?? 0, way.at(-1)?.[0] ?? 0];
        const along = seen.filter(([x]) => x > left && x < right);
        expect(along.length).toBeGreaterThan(8);
        for (const [x, y] of along) {
          const i = way.findIndex(([next]) => next >= x);
          const [a, b] = [way[i - 1] ?? [0, 0], way[i] ?? [0, 0]];
          const height = a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
          expect(y, name).toBeCloseTo(height, 0);
        }
        // It never goes back, and it never jumps.
        const steps = seen.slice(1).map(([x], i) => x - (seen[i]?.[0] ?? 0));
        expect(Math.min(...steps)).toBeGreaterThanOrEqual(0);
        expect(Math.max(...steps)).toBeLessThan(2.5);
      }
    }
  });

  it("keeps an old copy quiet until the new post is there", () => {
    for (let shot = shotOf("new"); shot <= shotOf("pushed"); shot += 0.01) {
      for (const picture of formsOf({ ...START, shot })) {
        const [old, place] = [surfaceOf(picture, "copy 2"), boxOf(picture, "place 2")];
        const isThere =
          surfaceOf(picture, "new 2") !== undefined &&
          place.left - boxOf(picture, "new 2").left < 0.6;
        expect((old?.light ?? 1) > 0.02 && !isThere, `${shot}`).toBe(false);
        expect(surfaceOf(picture, "copy 0")?.light).toBe(1);
      }
    }
  });

  it("moves the work from one end of a line to the other end", () => {
    // [the shot that starts, the shot that ends, the lines, who pays at the end]
    for (const [from, to, lines, payer] of [
      ["pushed", "day", [2, 3, 4], "read"],
      ["day", "push", LINES, "write"],
      ["ask", "said", [ASKED], "read"],
    ] as const) {
      for (const k of both) {
        const parts: number[] = [];
        for (let i = 1; i < 50; i += 1) {
          const shot = shotOf(from) + (shotOf(to) - shotOf(from)) * (i / 50);
          const picture = formsOf({ ...START, shot })[k];
          for (const line of lines) {
            const [write, read, around] = ["write", "read", "around"].map((one) =>
              boundsOf(lineOf(picture, `${one} ${line}`)?.points ?? []),
            );
            if (write === undefined || read === undefined || around === undefined) {
              throw new Error("A line is missing.");
            }
            // The two parts meet, and together they are the whole line.
            expect(write.left).toBeCloseTo(around.left, 6);
            expect(write.right).toBeCloseTo(read.left, 6);
            expect(read.right).toBeCloseTo(around.right, 6);
            if (line === lines[0]) {
              const [whole, now] = [around, payer === "write" ? write : read];
              parts.push((now.right - now.left) / (whole.right - whole.left));
            }
          }
        }
        expect(parts.every((part, i) => i === 0 || part >= (parts[i - 1] ?? 0) - 1e-9)).toBe(true);
        expect(parts[0]).toBeLessThan(0.01);
        expect(parts.at(-1)).toBeGreaterThan(0.99);
      }
    }
  });

  it("has cream only for the total", () => {
    for (const p of [...FILM.names.map(at), ...everyChoice.map(own)]) {
      for (const picture of formsOf(p)) {
        const cream = shown(picture).filter(({ parts }) =>
          parts.some(({ tone }) => inkOf(tone) === "answer"),
        );
        expect(cream.every(({ key }) => /^(total|unit) /.test(key))).toBe(true);
        expect(picture.surfaces.some(({ tone }) => tone === "answer")).toBe(false);
      }
    }
    expect(tones).toEqual({
      write: "sym-1",
      read: "sym-2",
      answer: "sym-3",
      text: "fg",
      dark: "dark",
      idle: "axis",
      empty: "ghost",
      ground: "bg",
    });
  });

  it("draws each part over the parts below it", () => {
    for (const p of [...FILM.names.map(at), own(0), own(EACH)]) {
      for (const [k, picture] of formsOf(p).entries()) {
        const order = picture.surfaces.map(({ key }) => key);
        const lines = picture.lines.map(({ key }) => key);
        PAIRS.forEach(([, reader], line) => {
          // The place for a copy lies on the box of its reader.
          expect(order.indexOf(`place ${line}`)).toBeGreaterThan(order.indexOf(reader));
          // The ground around a line covers the lines before it, but not the line itself.
          const own = [`idle ${line}`, `write ${line}`, `read ${line}`].map((key) =>
            lines.indexOf(key),
          );
          const around = lines.indexOf(`around ${line}`);
          expect(own.every((i) => i < 0 || i > around)).toBe(true);
          expect(own.some((i) => i > around)).toBe(true);
          expect(own.every((i) => i <= Math.max(...own) && i < around + 4)).toBe(true);
        });
        // A person can see the thinnest line, and the thickest ones do not touch.
        const widths = picture.lines
          .filter(({ key }) => !key.startsWith("around "))
          .map(({ width }) => width);
        expect(Math.min(...widths)).toBeGreaterThan(0.3);
        expect(Math.max(...widths)).toBeLessThan(0.6 * (FORMS[k]?.post.pitch ?? 0));
      }
    }
  });

  const params: fc.Arbitrary<FeedParams> = fc.oneof(
    between(0, shotOf("try")).map((shot) => ({ ...START, shot })),
    fc.nat(EACH).map(own),
  );
  test.prop([params])("stays in the picture, and has each key one time", (p) => {
    const [wide, tall] = formsOf(p);
    expect(outsideOf(wide, 88.9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
    expect(doubleKeys(wide)).toEqual([]);
    expect(doubleKeys(tall)).toEqual([]);
  });

  it("has no text on another text at any moment", () => {
    const moments = Array.from({ length: shotOf("try") * 25 + 1 }, (_, i) => ({
      ...START,
      shot: i / 25,
    }));
    for (const p of [...moments, ...everyChoice.map(own)]) {
      for (const picture of formsOf(p)) {
        expect(textsOnTexts(picture), `${p.shot}, ${p.copies}`).toEqual([]);
      }
    }
  });

  it("has no line on the number of its trips at any moment", () => {
    for (let shot = shotOf("pushed"); shot <= shotOf("try"); shot += 0.02) {
      for (const picture of formsOf({ ...START, shot })) {
        for (const { key } of shown(picture).filter((text) => text.key.startsWith("trips "))) {
          const line = key.split(" ").at(-1);
          const { left, right } = boundsOf(lineOf(picture, `around ${line}`)?.points ?? []);
          const number = boundsIn(picture, key);
          const covered = Math.min(number.right, right) - Math.max(number.left, left);
          expect(covered, `${shot}: ${key}`).toBeLessThan(0.9);
        }
      }
    }
  });

  it.each(both)("has no part that comes or goes at once, in form %i", (k) => {
    const pictureAt = (shot: number) => formsOf({ ...START, shot })[k];
    expect(jumpsOf(pictureAt, shotOf("try"), "lines too")).toEqual([]);
  });
});

describe("the clicks", () => {
  it("give a line a copy, or take it away", () => {
    for (const copies of everyChoice) {
      for (const picture of formsOf(own(copies))) {
        const { areas } = picture;
        const bits = LINES.map((line) => 2 ** line);
        const next = bits.map((bit) =>
          Math.floor(copies / bit) % 2 === 1 ? copies - bit : copies + bit,
        );
        expect(areas.map(({ label, set }) => [label, set])).toEqual(
          PAIRS.map(([writer, reader], line) => [
            `A copy of the posts of ${writer} for ${reader}`,
            { copies: next[line] },
          ]),
        );
        // A press that gives the first copies back takes the choice of the person away.
        expect(areas.map(({ pressed }) => pressed)).toEqual(next.map((one) => one === OWN));
        expect(areas.every(({ tabStop }) => tabStop)).toBe(true);
        expect(areasOnAreas(areas)).toEqual([]);
        areas.forEach(({ corners }, line) => {
          const [area, place] = [boundsOf(corners), boxOf(picture, `place ${line}`)];
          expect(isInside(place, area)).toBe(true);
          // The end of the line is a part of the area, too.
          expect(area.left).toBeLessThan(boxOf(picture, PAIRS[line]?.[1] ?? "").left - 2);
          expect(middleOf(area)[1]).toBeCloseTo(middleOf(place)[1], 6);
          expect(area.right - area.left).toBeGreaterThan(9);
          expect(area.bottom - area.top).toBeGreaterThan(5.9);
        });
      }
    }
    const control = scene.controls.find(({ key }) => key === "copies");
    expect(control).toMatchObject({ min: 0, max: 127 });
    for (const name of FILM.names) {
      for (const picture of formsOf(at(name))) {
        expect(picture.areas.length > 0).toBe(name === "try");
      }
    }
  });
});

describe("the words", () => {
  const says: Readonly<Record<string, readonly [caption: string, note: string]>> = {
    start: [
      "Three people write, and three read.",
      "Each line: this reader wants the posts of this writer.",
    ],
    read: ["Dee opens the feed: three trips.", "One trip: the newest post comes over one line."],
    store: ["Now each reader keeps a copy.", "The first copies need trips, too."],
    again: ["The next read needs no trip.", "The posts 3, 4 and 9 are there already."],
    new: ["But then Bo writes post 5.", "Until a copy changes, its reader sees post 4."],
    pushed: [
      "Now the write pays: three trips.",
      "Bo has three readers, and each copy needs post 5.",
    ],
    day: ["One day without copies: 34 trips.", "Dee reads 8 times over 3 lines: 24 trips."],
    push: ["With 7 copies: 20 trips.", "Each post goes to its copies. 7 copies need space."],
    ask: ["Should Fay keep Cy’s posts?", "Cy posts 6 times a day. Fay reads one time."],
    said: ["The copy takes 6 trips, not 1.", "Without this copy: 20 − 6 + 1 = 15 trips a day."],
    back: ["Can you get below 15 trips?", "Click a square at a reader: a copy, or no copy."],
    try: ["Can you get below 15 trips?", "Click a square at a reader: a copy, or no copy."],
  };

  it("stand at the right picture, also while it is on its way", () => {
    expect(Object.keys(says)).toEqual(FILM.names);
    for (const [name, [, note]] of Object.entries(says)) {
      for (const picture of formsOf(at(name))) {
        const texts = shown(picture).filter(({ key }) => key.startsWith("note "));
        expect(texts.map(wordsOf), name).toEqual([note]);
      }
    }
    // The words of a shot start with the motion to it, and stay until the next motion.
    const heard = new Map<string, Set<string>>();
    for (let t = 0; t < scene.duration; t += 0.05) {
      const { params, caption } = scene.frame(t, {});
      const name = FILM.names[Math.ceil((params as FeedParams).shot)] ?? "?";
      heard.set(name, (heard.get(name) ?? new Set()).add(caption));
    }
    expect([...heard].map(([name, captions]) => [name, ...captions])).toEqual(
      Object.entries(says).map(([name, [caption]]) => [name, caption]),
    );
  });

  it("have the numbers of the example", () => {
    const of = (name: string, end: 0 | 1) => PAIRS.filter((pair) => pair[end] === name);
    const [caption, note] = [
      (name: string) => says[name]?.[0] ?? "",
      (name: string) => says[name]?.[1] ?? "",
    ];
    expect([of("Dee", 1).length, of("Bo", 0).length]).toEqual([3, 3]);
    expect(note("day")).toBe(
      `Dee reads ${READS.Dee} times over 3 lines: ${3 * (READS.Dee ?? 0)} trips.`,
    );
    expect(caption("push")).toContain(`${PAIRS.length} copies`);
    expect(note("push")).toContain(`${PAIRS.length} copies`);
    expect([POSTS.Cy, READS.Fay]).toEqual([6, 1]);
    expect(note("said")).toBe(
      `Without this copy: ${tripsWith(EACH)} − ${POSTS.Cy} + ${READS.Fay} = ${tripsWith(OWN)} trips a day.`,
    );
  });

  it("have the right answer to the question", () => {
    expect(ANSWERS).toEqual(["yes", "no"]);
    const control = scene.controls.find(({ key }) => key === "says");
    expect(control).toMatchObject({
      label:
        "Cy posts 6 times a day, and Fay reads one time. Should Fay keep a copy of Cy’s posts?",
    });
    const starts = ["The", "No: the", "Right: the"];
    starts.forEach((start, answer) => {
      expect(model({ ...START, says: answer }).says).toBe(answer === 0 ? null : answer);
      const captions = captionsOf(scene, "one", answer === 0 ? {} : { says: answer });
      expect(captions.at(-1)).toBe(`${start} copy takes 6 trips, not 1.`);
    });
  });

  it("say what the picture of the person shows", () => {
    const heard = new Set<string>();
    for (const copies of everyChoice) {
      const { caption } = scene.frame(scene.duration, { copies });
      const { total, copies: stored } = stateWith(storedIn(copies));
      const [trips, count] = [total?.[0], stored.filter((one) => one !== null).length];
      const isBest = trips === 14;
      expect(caption, `${copies}`).toBe(
        copies === OWN
          ? "Can you get below 15 trips?"
          : isBest
            ? "14 trips: no choice has fewer."
            : `${trips} trips, with ${count} ${count === 1 ? "copy" : "copies"}.`,
      );
      heard.add(caption);
      for (const picture of formsOf(own(copies))) {
        expect(textOf(picture, "note own")).toBe(
          isBest
            ? "Each line takes the smaller: its posts or its reads."
            : copies === OWN
              ? "Click a square at a reader: a copy, or no copy."
              : "For each line, compare the posts and the reads.",
        );
      }
    }
    // Each sentence has room in the picture.
    for (const words of [...heard, says.ask?.[0] ?? "", "Right: the copy takes 6 trips, not 1."]) {
      const text = typeset("caption", CAPTION, words, "text", "title", { anchor: "start" });
      expect(edgesOf(text)[1], words).toBeLessThan(800 / 9);
    }
  });
});

describe("the film", () => {
  it("rests at each shot", () => {
    const all = new Set<number>();
    for (let t = 0.05; t < scene.duration; t += 0.05) {
      const [now, before] = [t, t - 0.04].map(
        (one) => (scene.frame(one, {}).params as FeedParams).shot,
      );
      if (now === before && now !== undefined) {
        all.add(now);
      }
    }
    expect([...all].toSorted((a, b) => a - b)).toEqual(FILM.names.map(shotOf));
  });
});
