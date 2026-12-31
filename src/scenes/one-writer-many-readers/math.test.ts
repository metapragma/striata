import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { CAPTION, type Drawing, edgesOf, typeset } from "../../math/drawing";
import { forAll } from "../../math/film";
import { captionsOf } from "../../test/film";
import {
  boxOf,
  doubleKeys,
  isIn,
  jumpsOf,
  labelsOf,
  lettersOf,
  outsideOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { type CopiesParams, model, type Tone } from "./math";
import { run, SLOTS, STORY, type Step, slotsOf, stepsOf, tripsOf } from "./math/copies";
import { ANSWERS } from "./math/draw";
import { FILM, shotOf } from "./math/film";
import { scene } from "./scene";
import { tones } from "./symbols";

/**
 * A second way to calculate: the protocol MESI, as caches do it. Each cache has a state for each piece
 * of memory: modified, exclusive, shared or invalid. Only messages on the bus change the state of
 * another cache. A piece is a list of numbers, and the memory can be older than a modified copy.
 */
type State = "M" | "E" | "S" | "I";
interface Action {
  readonly cpu: number;
  readonly writes: boolean;
  readonly piece?: number;
  /** The place of the number in its piece. */
  readonly at?: number;
}
function protocol(actions: readonly Action[], memory: number[][], cpus = 3) {
  const caches = Array.from({ length: cpus }, () =>
    memory.map((numbers) => ({ state: "I" as State, numbers: [...numbers] })),
  );
  return actions.map(({ cpu, writes, piece = 0, at = 0 }) => {
    const [own, others] = [
      caches[cpu]?.[piece],
      caches.filter((_, i) => i !== cpu).map((cache) => cache[piece]),
    ];
    const store = memory[piece];
    if (own === undefined || store === undefined) {
      throw new Error("There is no such cache or piece.");
    }
    const message = own.state === "I" || (writes && own.state === "S");
    if (message) {
      let alone = true;
      for (const other of others) {
        if (other === undefined || other.state === "I") {
          continue;
        }
        alone = false;
        if (other.state === "M") {
          store.splice(0, store.length, ...other.numbers);
        }
        other.state = writes ? "I" : "S";
      }
      if (own.state === "I") {
        own.numbers = [...store];
        own.state = alone ? "E" : "S";
      }
    }
    if (writes) {
      own.state = "M";
      own.numbers = own.numbers.map((number, i) => (i === at ? number + 1 : number));
    }
    return {
      message,
      caches: caches.map((cache) =>
        cache.map(({ state, numbers }) => ({ state, numbers: [...numbers] })),
      ),
    };
  });
}

const step = fc.record({ cpu: fc.nat(2), writes: fc.boolean() });
const steps = fc.array(step, { minLength: 1, maxLength: 8 });
const EIGHT = Array.from({ length: 8 }, (_, k) => k);
/** The six things that a CPU can do. */
const SIX: readonly Step[] = [0, 1, 2, 3, 4, 5].map((n) => ({ cpu: n % 3, writes: n > 2 }));
/** All lists with up to 4 steps. */
const LISTS = [1, 2, 3, 4].flatMap((length) =>
  Array.from({ length: 6 ** length }, (_, n) =>
    Array.from({ length }, (_, i) => SIX[Math.floor(n / 6 ** i) % 6] ?? { cpu: 0, writes: false }),
  ),
);

/** One row of the picture as words: "5" is a copy to read, "6*" a changed one, and "!" is bright. */
function rowsBy(actions: readonly Step[]): string[] {
  const states = protocol(actions, [[5]]);
  return [0, 1, 2].map((cpu) =>
    states
      .map(({ caches }, k) => {
        const copy = caches[cpu]?.[0];
        if (copy === undefined || copy.state === "I") {
          return ".";
        }
        return `${copy.numbers[0]}${copy.state === "M" ? "*" : ""}${actions[k]?.cpu === cpu ? "!" : ""}`;
      })
      .join(" "),
  );
}

describe("the copies", () => {
  const agree = (list: readonly Step[]) => {
    const states = protocol(list, [[5]]);
    const moments = run(list);
    expect(moments.map(({ trip }) => trip)).toEqual(states.map(({ message }) => message));
    for (const [k, { holders, writer, value }] of moments.entries()) {
      const copies = (states[k]?.caches ?? []).flatMap(([copy], cpu) =>
        copy === undefined || copy.state === "I" ? [] : [{ cpu, ...copy }],
      );
      expect([...holders].sort()).toEqual(copies.map(({ cpu }) => cpu));
      // As many copies went away as the messages of a write have removed.
      const left = (states[k - 1]?.caches ?? []).filter(
        ([copy], cpu) => copy?.state !== "I" && states[k]?.caches[cpu]?.[0]?.state === "I",
      );
      expect(moments[k]?.gone).toBe(left.length);
      // No copy has an old number, and a changed copy is alone.
      expect(copies.every(({ numbers }) => numbers[0] === value)).toBe(true);
      const changed = copies.filter(({ state }) => state === "M");
      expect(changed.map(({ cpu }) => cpu)).toEqual(writer === null ? [] : [writer]);
      expect(changed.length === 0 || copies.length === 1).toBe(true);
    }
  };
  it("are the copies of the protocol MESI, for all short lists", () => {
    expect(LISTS).toHaveLength(6 + 36 + 216 + 1296);
    LISTS.forEach(agree);
  });
  test.prop([steps])("are the copies of the protocol MESI, for long lists", agree);

  test.prop([steps])("come back from the parameters of the columns", (list) => {
    expect(stepsOf(slotsOf(list))).toEqual(list);
  });
  test.prop([fc.record(forAll(SLOTS, () => fc.nat(6)))])(
    "end at the first empty column",
    (slots) => {
      const list = stepsOf(slots);
      const values = SLOTS.map((slot) => slots[slot]);
      const end = values.indexOf(0);
      expect(list).toHaveLength(end < 0 ? 8 : end);
      // A reads is 1, and C writes is 6.
      expect(list.map(({ cpu, writes }) => 1 + cpu + (writes ? 3 : 0))).toEqual(
        values.slice(0, list.length),
      );
    },
  );

  // The tables of the research file.
  it("need 5 trips in the story", () => {
    const words = STORY.map(({ cpu, writes }) => `${"ABC"[cpu]} ${writes ? "writes" : "reads"}`);
    expect(words).toEqual([
      "A reads",
      "B reads",
      "C reads",
      "B reads",
      "A writes",
      "A writes",
      "A writes",
      "B reads",
    ]);
    expect(run(STORY).map(({ trip }) => (trip ? "yes" : "no"))).toEqual([
      ...["yes", "yes", "yes", "no", "yes", "no", "no", "yes"],
    ]);
    expect(tripsOf(run(STORY))).toBe(5);
  });
});

type Picture = Drawing<Tone>;
const NOTHING: CopiesParams = { shot: 0, value: 0, ...slotsOf([]) };
const LAST: CopiesParams = { ...NOTHING, shot: shotOf("try") };
/** The two forms, with half of the width of each one. */
const formsOf = (p: CopiesParams) => {
  const now = model(p);
  return [
    { form: "wide", picture: now.drawing, right: 800 / 9 },
    { form: "phone", picture: now.tall, right: 40 },
  ] as const;
};

interface Box {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}
/** The empty places behind the copies, from the left to the right and from the top to the bottom. */
const placesIn = (picture: Picture): Box[] =>
  picture.surfaces
    .filter(({ tone, strength }) => tone === "empty" && strength > 0.95)
    .map(({ key }) => boxOf(picture, key))
    .sort((a, b) => a.left - b.left || a.top - b.top);

/**
 * What a person sees in the rows, from the top to the bottom: a word for each column that is there. "x 1/y 0"
 * are two numbers in one piece, one above the other. "x 1,." are two pieces, and the lower one is empty.
 */
function rowsIn(picture: Picture): string[] {
  const names = picture.labels.filter(({ key, strength }) => /^CPU /.test(key) && strength > 0.95);
  const places = placesIn(picture);
  for (const [n, a] of places.entries()) {
    // No place lies on another one.
    const under = places
      .slice(n + 1)
      .filter((b) => a.right > b.left && a.bottom > b.top && b.bottom > a.top);
    expect(under).toEqual([]);
  }
  const copies = picture.surfaces
    .filter(({ tone, strength }) => (tone === "writer" || tone === "reader") && strength > 0.95)
    .map((surface) => ({ surface, box: boxOf(picture, surface.key) }))
    .sort((a, b) => a.box.top - b.box.top);
  const wordOf = ({ surface, box }: (typeof copies)[number]): string => {
    const text = picture.labels.filter((label) =>
      lettersOf(label).every((corner) => isIn(corner, box)),
    );
    expect(text).toHaveLength(1);
    const tone = text[0]?.parts[0]?.tone;
    const ink = typeof tone === "object" ? (tone.k === 1 ? tone.to : tone.from) : tone;
    expect(ink).toBe(surface.light === 1 ? "dark" : "text");
    const number = textOf(picture, text[0]?.key ?? "") ?? "";
    return `${number}${surface.tone === "writer" ? "*" : ""}${surface.light === 1 ? "!" : ""}`;
  };
  let used = 0;
  const lettersIn = names.map(lettersOf);
  const rows = lettersIn.map(([, [end]], row) => {
    // A place belongs to the name with the nearest middle.
    const own = places.filter(({ top, bottom }) => {
      const ways = lettersIn.map(([[, y0], [, y1]]) => Math.abs((top + bottom - y0 - y1) / 2));
      return Math.min(...ways) === ways[row];
    });
    expect(own.every(({ left }) => end < left)).toBe(true);
    const columns = [...new Set(own.map(({ left }) => left))];
    return columns
      .map((at) =>
        own
          .filter(({ left }) => left === at)
          .map((place) => {
            const inside = copies.filter(({ box }) =>
              isIn([(box.left + box.right) / 2, (box.top + box.bottom) / 2], place),
            );
            used += inside.length;
            return inside.length === 0 ? "." : inside.map(wordOf).join("/");
          })
          .join(","),
      )
      .join(" ");
  });
  // No copy lies beside the places, and no place is without a row.
  expect(used).toBe(copies.length);
  return rows;
}
/** The number of trips, and the columns with the word "trip" below them. */
function tripsIn(picture: Picture): string {
  const shown = picture.labels.filter(({ strength }) => strength > 0.95);
  const number = shown.find(({ key }) => key === "trips");
  const words = shown.filter(({ key }) => /^trip \d$/.test(key));
  const places = placesIn(picture);
  const columns = places.filter(({ left }, n) => left !== places[n - 1]?.left);
  const at = words.map((word) => {
    expect(textOf(picture, word.key)).toBe("trip");
    const [[left, top], [right]] = lettersOf(word);
    const middle = (left + right) / 2;
    // The word lies below its column, and on nothing.
    expect(places.every((place) => place.bottom < top)).toBe(true);
    return columns.findIndex(({ left: from, right: to }) => from < middle && middle < to);
  });
  const text = number === undefined ? "" : textOf(picture, number.key);
  return `${text}${at.length > 0 ? ` at ${at.map((k) => k + 1).join("")}` : ""}`;
}
/** The words of the note. */
const noteIn = ({ labels }: Picture): string =>
  labels
    .filter(({ key, strength }) => key.startsWith("note ") && strength > 0.95)
    .map(({ parts }) => parts.map(({ text }) => text).join(""))
    .join(" ");
const tripsBy = (list: readonly Step[]): string => {
  const at = protocol(list, [[5]]).flatMap(({ message }, k) => (message ? [k + 1] : []));
  return at.length === 0 ? "0" : `${at.length} at ${at.join("")}`;
};

describe("the picture", () => {
  const isRight = (list: readonly Step[]) => {
    for (const { form, picture } of formsOf({ ...LAST, ...slotsOf(list) })) {
      expect(rowsIn(picture), form).toEqual(rowsBy(list));
      expect(tripsIn(picture), form).toBe(tripsBy(list));
    }
  };
  it("shows the caches for each short list of the last step", () => {
    LISTS.filter((list) => list.length < 4).forEach(isRight);
  });
  test.prop([steps])("shows the caches for each long list of the last step", isRight);

  it("shows two counters in one piece and in two pieces", () => {
    const turns = EIGHT.map((k) => k % 2);
    const lines = (
      states: ReturnType<typeof protocol>,
      words: (cpu: number, k: number) => string,
    ) => [0, 1].map((cpu) => states.map((_, k) => words(cpu, k)).join(" "));
    const mark = (cpu: number, i: number, k: number) =>
      turns[k] === cpu && i === cpu ? "*!" : "*";

    const one = protocol(
      turns.map((cpu) => ({ cpu, writes: true, at: cpu })),
      [[0, 0]],
    );
    expect(one.filter(({ message }) => message)).toHaveLength(8);
    const together = lines(one, (cpu, k) => {
      const copy = one[k]?.caches[cpu]?.[0];
      return copy === undefined || copy.state === "I"
        ? "."
        : copy.numbers.map((n, i) => `${"xy"[i]} ${n}${mark(cpu, i, k)}`).join("/");
    });

    const two = protocol(
      turns.map((cpu) => ({ cpu, writes: true, piece: cpu })),
      [[0], [0]],
    );
    expect(two.flatMap(({ message }, k) => (message ? [k] : []))).toEqual([0, 1]);
    // Each CPU has a place for x and a place for y.
    const apart = lines(two, (cpu, k) =>
      (two[k]?.caches[cpu] ?? [])
        .map(({ state, numbers }, i) =>
          state === "I" ? "." : `${"xy"[i]} ${numbers[0]}${mark(cpu, i, k)}`,
        )
        .join(","),
    );

    for (const { form, picture } of formsOf({ ...NOTHING, shot: shotOf("turns") })) {
      expect(rowsIn(picture), form).toEqual(together);
      expect(tripsIn(picture), form).toBe("8 at 12345678");
      // In one piece, the two counters touch.
      expect(boxOf(picture, "x 0 0").bottom).toBeCloseTo(boxOf(picture, "y 0 0").top, 6);
    }
    for (const { form, picture } of formsOf({ ...NOTHING, shot: shotOf("apart") })) {
      expect(rowsIn(picture), form).toEqual(apart);
      expect(tripsIn(picture), form).toBe("2 at 12");
      // Between two pieces there is a gap, and a larger one between two CPUs.
      const [first, second, third] = placesIn(picture);
      const [inside, between] = [
        (second?.top ?? 0) - (first?.bottom ?? 0),
        (third?.top ?? 0) - (second?.bottom ?? 0),
      ];
      expect(inside, form).toBeGreaterThan(0.5);
      expect(between, form).toBeGreaterThan(2 * inside);
    }
  });

  it("has cream only for the answer", () => {
    expect(tones).toEqual({
      writer: "sym-1",
      reader: "sym-2",
      empty: "ghost",
      text: "fg",
      dark: "dark",
      muted: "muted",
      answer: "sym-3",
      button: "region",
    });
    for (let n = 0; n <= FILM.names.length - 1; n += 0.05) {
      for (const { form, picture } of formsOf({ ...NOTHING, shot: n })) {
        for (const label of labelsOf(picture)) {
          const tone = label.parts[0]?.tone;
          const isCream = tone === "answer" || (typeof tone === "object" && tone.to === "answer");
          if (isCream && (typeof tone !== "object" || tone.k > 0)) {
            // While the number counts up, it is not the answer yet.
            expect(textOf(picture, label.key), `${form} ${n}`).toBe("8");
            const near = [Math.floor(n), Math.ceil(n)].map((i) => FILM.names[i]);
            expect(label.key, `${form} ${n}`).toBe("trips");
            expect(
              near.some((name) => name === "turns" || name === "no variable"),
              `${form} ${n}`,
            ).toBe(true);
          }
        }
      }
    }
  });

  /** The words on the buttons that a person sees. */
  const pillsIn = (picture: Picture): string[] =>
    picture.surfaces
      .filter(({ tone, strength }) => tone === "button" && strength === 1)
      .map(({ key }) => textOf(picture, key) ?? "");

  it("has the answer in cream", () => {
    for (const { picture } of formsOf({ ...NOTHING, shot: shotOf("turns") })) {
      const tone = picture.labels.find(({ key }) => key === "trips")?.parts[0]?.tone;
      expect(tone).toEqual({ from: "text", to: "answer", k: 1 });
    }
  });

  it("asks with three numbers, and does not show the answer", () => {
    for (const { picture } of formsOf(paramsAt(askAt()))) {
      expect(picture.areas.map(({ label, set }) => [label, set])).toEqual([
        ["2", { value: 1 }],
        ["4", { value: 2 }],
        ["8", { value: 3 }],
      ]);
      expect(pillsIn(picture)).toEqual(["2", "4", "8"]);
      expect(rowsIn(picture)).toEqual(["x 1*!/y 0*", "."]);
      expect(tripsIn(picture)).toBe("?");
    }
  });

  test.prop([steps])("has a click for each thing that a CPU can do", (list) => {
    for (const { picture } of formsOf({ ...LAST, ...slotsOf(list) })) {
      expect(picture.areas.map(({ label }) => label)).toEqual([
        ...["A reads", "B reads", "C reads", "A writes", "B writes", "C writes"],
      ]);
      expect(pillsIn(picture)).toEqual(picture.areas.map(({ label }) => label));
      for (const [i, { set, pressed }] of picture.areas.entries()) {
        const added = { cpu: i % 3, writes: i > 2 };
        const next = list.length === 8 ? [added] : [...list, added];
        expect(set).toEqual(slotsOf(next));
        expect(pressed ?? false).toBe(false);
      }
    }
  });

  it("has nothing to click in the other shots and while the picture moves", () => {
    const clicks = ["ask", "try"].map(shotOf);
    for (let shot = 0; shot <= FILM.names.length - 1; shot += 0.25) {
      if (!clicks.includes(shot)) {
        for (const { picture } of formsOf({ ...NOTHING, shot })) {
          expect(picture.areas, `${shot}`).toEqual([]);
        }
      }
    }
  });

  const params: fc.Arbitrary<CopiesParams> = fc.record({
    shot: fc.integer({ min: 0, max: (FILM.names.length - 1) * 20 }).map((n) => n / 20),
    value: fc.nat(ANSWERS.length),
    ...forAll(SLOTS, () => fc.nat(6)),
  });
  test.prop([params])("is in the frame, and no text lies on another text or on a pill", (p) => {
    // The last step comes more often, because it has the most choices.
    for (const some of [p, { ...p, shot: LAST.shot }]) {
      for (const { form, picture, right } of formsOf(some)) {
        expect(outsideOf(picture, right), form).toEqual([]);
        expect(textsOnTexts(picture), form).toEqual([]);
        expect(doubleKeys(picture), form).toEqual([]);
        // Each pill has its own words only, and lies on nothing.
        const pills = picture.surfaces.filter(({ tone }) => tone === "button");
        for (const { key } of pills) {
          const box = boxOf(picture, key);
          const over = picture.labels.filter((text) => {
            const [[x0, y0], [x1, y1]] = lettersOf(text);
            return x0 < box.right && x1 > box.left && y0 < box.bottom && y1 > box.top;
          });
          expect(
            over.map((text) => text.key),
            form,
          ).toEqual([key]);
          const beside = picture.surfaces.filter((other) => {
            const { left, right: end, top, bottom } = boxOf(picture, other.key);
            return left < box.right && end > box.left && top < box.bottom && bottom > box.top;
          });
          expect(
            beside.map((other) => other.key),
            form,
          ).toEqual([key]);
        }
      }
    }
  });
});

const paramsAt = (t: number) => scene.frame(t, {}).params as unknown as CopiesParams;
const stepOf = (id: string) => {
  const found = scene.steps.find((one) => one.id === id);
  if (found === undefined) {
    throw new Error(`There is no step ${id}.`);
  }
  return found;
};
/** A moment at which the scene waits for the answer. */
function askAt(): number {
  const { start, end } = stepOf("counters");
  for (let t = end; t > start; t -= 0.05) {
    if (paramsAt(t).shot === shotOf("ask")) {
      return t - 0.2;
    }
  }
  throw new Error("The scene has no question.");
}

describe("the film", () => {
  it("has no jump: no part comes or goes at once", () => {
    for (const form of ["drawing", "tall"] as const) {
      // 40 pictures for each part of 4 seconds are enough, because the search goes on in a large change.
      const at = (part: number) => model(paramsAt(part * 4))[form];
      expect(jumpsOf(at, scene.duration / 4)).toEqual([]);
    }
  });

  it("shows what the caption says, at each moment of rest", () => {
    const seen: Record<string, string[]> = {};
    for (let t = 0.05; t < scene.duration; t += 0.1) {
      const p = paramsAt(t);
      const { caption } = scene.frame(t, {});
      seen[caption] ??= [];
      if (Number.isInteger(p.shot)) {
        const [{ picture }, { picture: tall }] = formsOf(p);
        for (const { key, strength } of [picture, tall].flatMap((one) => [
          ...one.labels,
          ...one.surfaces,
        ])) {
          expect(strength, `${caption} ${key}`).toBe(1);
        }
        const state = [rowsIn(picture).join(" | "), tripsIn(picture), noteIn(picture)]
          .filter((part) => part !== "")
          .join(" || ");
        expect([rowsIn(tall), tripsIn(tall)]).toEqual([rowsIn(picture), tripsIn(picture)]);
        if (seen[caption].at(-1) !== state) {
          seen[caption].push(state);
        }
      }
    }
    expect(seen).toEqual({
      "Three CPUs use the same number.": [
        ". | . | . || The number 5 lies in memory, and memory is slow. So each CPU has a cache, a small place for copies.",
      ],
      "A reads it, and keeps a copy.": [
        "5! | . | . || 1 at 1 || A trip is a request to the memory or to the other caches, and the answer.",
      ],
      "B and C read it, and keep copies.": ["5! 5 5 | . 5! 5 | . . 5! || 3 at 123"],
      "B reads again, without a trip.": ["5! 5 5 5 | . 5! 5 5! | . . 5! 5 || 3 at 123"],
      "What if A now writes a 6?": ["5! 5 5 5 6*! | . 5! 5 5! 5 | . . 5! 5 5 || 3 at 123"],
      "B and C would still have a 5.": ["5! 5 5 5 6* | . 5! 5 5! 5! | . . 5! 5 5! || 3 at 123"],
      "So first, the other copies go away.": [
        "5! 5 5 5 5! | . 5! 5 5! . | . . 5! 5 . || 4 at 1235 || This is a trip, too: A asks the other caches to remove their copies.",
      ],
      "Then A writes the 6.": [
        "5! 5 5 5 6*! | . 5! 5 5! . | . . 5! 5 . || 4 at 1235 || The caches do this by themselves, but each trip takes time.",
      ],
      "A writes two more times: no trip.": [
        "5! 5 5 5 6*! 7*! 8*! | . 5! 5 5! . . . | . . 5! 5 . . . || 4 at 1235",
      ],
      "B reads: it needs a new copy.": [
        "5! 5 5 5 6*! 7*! 8*! 8 | . 5! 5 5! . . . 8! | . . 5! 5 . . . . || 5 at 12358 || The 8 comes from the cache of A, because the memory did not have it yet.",
      ],
      "To write, a CPU must be alone.": [
        "5! 5 5 5 6*! 7*! 8*! 8 | . 5! 5 5! . . . 8! | . . 5! 5 . . . . || 5 at 12358",
      ],
      "But programs still need locks.": [
        "5! 5 5 5 6*! 7*! 8*! 8 | . 5! 5 5! . . . 8! | . . 5! 5 . . . . || 5 at 12358 || A and B both have the 8. If each one adds 1, both can write a 9, and the right number is 10.",
      ],
      "Now two CPUs, and two counters.": [". | ."],
      "A counts in x, and B counts in y.": ["x 1*!/y 0* | . || 1 at 1"],
      "x and y lie in one piece of memory.": [
        "x 1*!/y 0* | . || 1 at 1 || A cache copies whole pieces of memory. On many machines, a piece has 64 bytes.",
      ],
      "A, B, A, B: each writes 4 times.": ["x 1*!/y 0* | . || 1 at 1"],
      "How many trips do 8 writes need?": ["x 1*!/y 0* | . || ?"],
      "8: the piece travels each time.": [
        "x 1*!/y 0* . x 2*!/y 1* . x 3*!/y 2* . x 4*!/y 3* . | . x 1*/y 1*! . x 2*/y 2*! . x 3*/y 3*! . x 4*/y 4*! || 8 at 12345678 || One trip brings the piece, and removes it from the other cache.",
      ],
      "They share a piece, but no variable.": [
        "x 1*!/y 0* . x 2*!/y 1* . x 3*!/y 2* . x 4*!/y 3* . | . x 1*/y 1*! . x 2*/y 2*! . x 3*/y 3*! . x 4*/y 4*! || 8 at 12345678 || It is called false sharing. In one test, two CPUs together were 4 to 7 times slower than one alone.",
      ],
      "In two pieces, they need 2 trips.": [
        "x 1*!,. x 1*,. x 2*!,. x 2*,. x 3*!,. x 3*,. x 4*!,. x 4*,. | .,. .,y 1*! .,y 1* .,y 2*! .,y 2* .,y 3*! .,y 3* .,y 4*! || 2 at 12 || Do both count the same thing? Each one counts alone, and now and then somebody adds x and y.",
      ],
      "Back to three CPUs.": [". | . | ."],
      "Let a CPU read, or let it write.": ["5! 5 5 | . 5! 5 | . . 5! || 3 at 123"],
    });
  });

  it("counts the words below the columns, also on the way", () => {
    for (let n = 0; n < FILM.names.length - 1; n += 0.02) {
      const { unknown, done } = FILM.at(n);
      for (const { form, picture } of formsOf({ ...NOTHING, shot: n })) {
        const words = picture.labels.filter(
          ({ key, strength }) => /^trip \d$/.test(key) && strength > 0,
        );
        const number = textOf(picture, "trips");
        if (unknown === 0 && done > 0.5) {
          expect(Number(number), `${form} ${n}`).toBe(words.length);
        }
      }
    }
  });

  it("has no part that comes and goes away again between two shots", () => {
    for (let shot = 0; shot < FILM.names.length - 1; shot += 1) {
      const pictures = Array.from({ length: 21 }, (_, i) =>
        formsOf({ ...NOTHING, shot: shot + i / 20 }).map(({ picture }) => {
          const parts = [
            ...picture.labels,
            ...picture.surfaces.map((one) => ({ ...one, key: `under ${one.key}` })),
          ];
          return new Map(parts.map(({ key, strength }) => [key, strength]));
        }),
      );
      for (const form of [0, 1]) {
        const strengths = pictures.map((forms) => forms[form] ?? new Map<string, number>());
        const keys = new Set(strengths.flatMap((some) => [...some.keys()]));
        for (const key of keys) {
          const line = strengths.map((some) => some.get(key) ?? 0);
          const ends = Math.max(line[0] ?? 0, line.at(-1) ?? 0);
          expect(Math.max(...line), `${FILM.names[shot]}, ${key}`).toBeLessThanOrEqual(
            ends + 0.001,
          );
        }
      }
    }
  });

  it("replies to each answer", () => {
    const reply = (value: number) => captionsOf(scene, "counters", { value })[5];
    expect([1, 2, 3].map(reply)).toEqual([
      "No, 8: the piece travels each time.",
      "No, 8: the piece travels each time.",
      "Right: the piece travels each time.",
    ]);
  });

  it("says what each step of a person does", () => {
    const { start, end } = stepOf("try");
    const captionOf = (list: readonly Step[]) =>
      scene.frame((start + end) / 2, slotsOf(list)).caption;
    expect(captionOf([])).toBe("Let a CPU read, or let it write.");
    for (const list of LISTS) {
      const last = list.at(-1);
      if (last === undefined) {
        continue;
      }
      const states = protocol(list, [[5]]);
      const name = "ABC"[last.cpu] ?? "";
      const caption = captionOf(list);
      const before = (states.at(-2)?.caches ?? []).flatMap(([copy], cpu) =>
        copy === undefined || copy.state === "I" ? [] : [cpu],
      );
      const others = before.filter((cpu) => cpu !== last.cpu).length;
      const isTrip = states.at(-1)?.message === true;
      const line = typeset("caption", CAPTION, caption, "text", "title", { anchor: "start" });
      expect(edgesOf(line)[1], caption).toBeLessThan(800 / 9);
      if (list.length === 1) {
        expect(caption).toBe(`A new row: ${name} ${last.writes ? "writes" : "gets a copy"}.`);
      } else if (last.writes) {
        expect(caption).toBe(
          others === 0
            ? `${name} is alone, and writes: no trip.`
            : before.includes(last.cpu)
              ? `${name} writes: the other ${others === 1 ? "copy goes" : "copies go"} away.`
              : `${name} gets the only copy, and writes.`,
        );
        expect(isTrip).toBe(others > 0);
      } else {
        expect(caption).toBe(
          isTrip ? `${name} gets a copy: one trip.` : `${name} reads its own copy: no trip.`,
        );
      }
    }
  });
});
