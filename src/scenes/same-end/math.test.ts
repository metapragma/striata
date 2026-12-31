import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import {
  CAPTION,
  type Drawing,
  edgesOf,
  type Label,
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
  textsOnTexts,
} from "../../test/picture";
import { CHOICES, type EndParams, model, NONE, shotOf, type Tone } from "./math";
import { FILM } from "./math/film";
import { downFrom, stepsLeft, stepsOf, type Term, textOf, wayDown } from "./math/terms";
import { scene } from "./scene";
import { tones } from "./symbols";

const START: EndParams = { shot: 0, guess: 0, one: NONE, two: NONE };
const at = (shot: string): EndParams => ({ ...START, shot: shotOf(shot) });
const own = (one: string | null, two: string | null): EndParams => ({
  ...at("try"),
  one: one === null ? NONE : CHOICES.indexOf(one),
  two: two === null ? NONE : CHOICES.indexOf(two),
});
type Picture = Drawing<Tone>;
const formsOf = (p: EndParams): readonly [wide: Picture, tall: Picture] => [
  model(p).drawing,
  model(p).tall,
];
const both = [0, 1] as const;

/** A second set of rules: it changes the text of a term, and knows no trees. */
function nextOf(text: string, hasRule: boolean): readonly string[] {
  const next: string[] = [];
  for (const { 0: found, 1: a, 2: b, index } of text.matchAll(/(\d+)×(\d+)/g)) {
    const product = Number(a) * Number(b);
    next.push(text.slice(0, index) + product + text.slice(index + found.length));
  }
  const sum = /^(\d+) \+ (\d+) \+ x$/.exec(text);
  if (sum !== null) {
    next.push(`${Number(sum[1]) + Number(sum[2])} + x`);
    if (hasRule) {
      next.push(`${sum[1]} + (${sum[2]} + x)`);
    }
  }
  return next;
}
/** All terms that steps can make, with the terms themselves. */
const belowAll = (texts: readonly string[], hasRule = false): readonly string[] => {
  const all = [...texts];
  for (const text of all) {
    all.push(...nextOf(text, hasRule).filter((next) => !all.includes(next)));
  }
  return [...new Set(all)];
};
const endsOf = (text: string, hasRule = false): readonly string[] =>
  belowAll([text], hasRule).filter((one) => nextOf(one, hasRule).length === 0);
const endOf = (text: string): string => endsOf(text)[0] ?? "?";
/** The number of a term for a value of x. */
function numberOf(text: string, x: number): number {
  const sum = (part: string): number =>
    part.split(" + ").reduce((total, one) => {
      const factors = one.split("×").map((factor) => (factor === "x" ? x : Number(factor)));
      return total + factors.reduce((product, factor) => product * factor, 1);
    }, 0);
  const inner = /^(\d+) \+ \((.*)\)$/.exec(text);
  return inner === null ? sum(text) : Number(inner[1]) + sum(inner[2] ?? "");
}

const FIRST = ["2×3 + 2×2 + x", "1×6 + 2×2 + x"] as const;
const SECOND = ["2×3 + 1×5 + x"] as const;
const [LEFT, MIDDLE, RIGHT] = ["2×3 + 4 + x", "6 + 2×2 + x", "1×6 + 4 + x"] as const;
const [LOW, END, NEW] = ["6 + 4 + x", "10 + x", "6 + (4 + x)"] as const;

describe("the terms", () => {
  const number = fc.integer({ min: 0, max: 40 });
  const product = fc.tuple(number, number).map(([left, right]) => ({
    sign: "×" as const,
    left,
    right,
  }));
  const part: fc.Arbitrary<Term> = fc.oneof(number, product);
  const sums: fc.Arbitrary<Term> = fc.tuple(part, part).map(([left, right]) => ({
    sign: "+",
    left: { sign: "+", left, right },
    right: "x",
  }));

  test.prop([sums, fc.boolean()])("have the steps of a rule for texts", (term, hasRule) => {
    const steps = stepsOf(term, hasRule).map(textOf);
    expect(steps.toSorted()).toEqual([...nextOf(textOf(term), hasRule)].toSorted());
  });

  test.prop([sums, fc.array(fc.nat(9), { minLength: 3, maxLength: 3 })])(
    "come to the same end in each order of the steps, after the same number of steps",
    (term, choices) => {
      let now = term;
      let count = 0;
      for (const choice of choices) {
        const steps = stepsOf(now);
        if (steps.length > 0) {
          now = steps[choice % steps.length] ?? now;
          count += 1;
        }
      }
      expect(stepsOf(now)).toEqual([]);
      expect(textOf(now)).toBe(textOf(wayDown(term).at(-1) ?? 0));
      expect(count).toBe(stepsLeft(term));
      expect(wayDown(term)).toHaveLength(count + 1);
      expect(endsOf(textOf(term))).toEqual([textOf(now)]);
    },
  );

  test.prop([sums, fc.integer({ min: -50, max: 50 }), fc.boolean()])(
    "keep their value in each step, also in a step of the new rule",
    (term, x, hasRule) => {
      for (const next of stepsOf(term, hasRule)) {
        expect(numberOf(textOf(next), x)).toBe(numberOf(textOf(term), x));
      }
    },
  );

  it("are two groups: a way connects two terms exactly if they have the same end", () => {
    expect(CHOICES.toSorted()).toEqual([...belowAll(FIRST), ...belowAll(SECOND)].toSorted());
    expect([belowAll(FIRST).length, belowAll(SECOND).length]).toEqual([7, 5]);
    for (const hasRule of [false, true]) {
      const all = belowAll(CHOICES, hasRule);
      expect(all.length).toBeLessThan(15);
      expect([...downFrom([...tops], hasRule).keys()].toSorted()).toEqual([...all].toSorted());
      for (const a of all) {
        const near = groupOf(a, all, hasRule);
        for (const b of all) {
          const isSameEnd = endsOf(a, hasRule).join() === endsOf(b, hasRule).join();
          if (!hasRule) {
            expect(endsOf(a)).toHaveLength(1);
            expect(near.has(b), `${a}, ${b}`).toBe(isSameEnd);
          }
        }
      }
    }
    // With the new rule, a way connects two different ends.
    const ruled = belowAll(CHOICES, true);
    expect(endsOf(LOW, true)).toEqual([END, NEW]);
    expect(groupOf(END, ruled, true).has(NEW)).toBe(true);
    expect([nextOf(END, true), nextOf(NEW, true)]).toEqual([[], []]);
  });
});
const sumOf = (a: Term, b: Term): Term => ({
  sign: "+",
  left: { sign: "+", left: a, right: b },
  right: "x",
});
const times = (left: number, right: number): Term => ({ sign: "×", left, right });
const tops: readonly Term[] = [
  sumOf(times(2, 3), times(2, 2)),
  sumOf(times(1, 6), times(2, 2)),
  sumOf(times(2, 3), times(1, 5)),
];
/** All terms that a way of steps, up and down, connects with this one. */
function groupOf(text: string, all: readonly string[], hasRule: boolean): ReadonlySet<string> {
  const group = new Set([text]);
  for (const one of group) {
    for (const other of all) {
      if (nextOf(one, hasRule).includes(other) || nextOf(other, hasRule).includes(one)) {
        group.add(other);
      }
    }
  }
  return group;
}

/** The color of a text or a line: a tone, or "mixed" while it changes. */
const inkOf = (tone: Paint<Tone> | undefined): string =>
  typeof tone !== "object" ? (tone ?? "?") : ([tone.from, tone.to][tone.k] ?? "mixed");
type Sides = ReturnType<typeof boxOf>;
const isInside = (inner: Sides, outer: Sides): boolean =>
  inner.left >= outer.left &&
  inner.right <= outer.right &&
  inner.top >= outer.top &&
  inner.bottom <= outer.bottom;
const middleOf = ({ left, right, top, bottom }: Sides): Place => [
  (left + right) / 2,
  (top + bottom) / 2,
];

const rounded = ([x, y]: Place): string => `${x.toFixed(4)}, ${y.toFixed(4)}`;

/** What a picture at rest shows. */
interface State {
  readonly terms: readonly string[];
  /** True: the new rule is there. */
  readonly hasRule?: boolean;
  readonly hasUps?: boolean;
  /** The terms with the colors of the first and the second term, and of the answer. */
  readonly one?: readonly string[];
  readonly two?: readonly string[];
  readonly answer?: readonly string[];
  /** The bright ways, from term to term. */
  readonly ways?: readonly [one: readonly string[], two: readonly string[]];
}

function expectPicture(picture: Picture, state: State, about: string): void {
  const { terms, hasRule = false, hasUps = false, ways = [[], []] } = state;
  const { moving, lines, labels } = picture;
  const surfaces = moving?.surfaces ?? [];
  const places = new Map<string, Place>();
  expect(picture.surfaces).toEqual([]);

  // Each term is a pill with its text.
  expect(moving?.labels.map(wordsOf).toSorted(), about).toEqual([...terms].toSorted());
  for (const text of terms) {
    const say = `${about}: ${text}`;
    const box = boxOf(picture, `term ${text}`);
    places.set(text, middleOf(box));
    const words = moving?.labels.find((label) => wordsOf(label) === text) as Label<Tone>;
    const letters = boundsOf(lettersOf(words));
    expect(isInside(letters, box), say).toBe(true);
    // The words have some room at both ends.
    expect(Math.min(letters.left - box.left, box.right - letters.right), say).toBeGreaterThan(1);
    expect(middleOf(letters)[0]).toBeCloseTo(middleOf(box)[0], 6);
    const aside = middleOf(letters)[1] - middleOf(box)[1];
    expect(Math.abs(aside), say).toBeLessThan((box.bottom - box.top) / 20);

    const colors = (["one", "two", "answer"] as const).filter((tone) =>
      surfaces.some(({ key }) => key === `${tone} ${text}`),
    );
    const isAnswer = state.answer?.includes(text) === true;
    const expected = (["one", "two", "answer"] as const).filter((tone) =>
      state[tone]?.includes(text),
    );
    expect(colors, say).toEqual(expected);
    for (const tone of colors) {
      const color = surfaces.find(({ key }) => key === `${tone} ${text}`);
      expect([color?.tone, color?.strength], say).toEqual([tone, 1]);
      expect(boxOf(picture, `${tone} ${text}`)).toEqual(box);
    }
    expect(inkOf(words.parts[0]?.tone), say).toBe(expected.length > 0 ? "dark" : "text");
    // The color of the answer lies on the others.
    if (isAnswer) {
      expect(surfaces.findLast(({ key }) => key.endsWith(` ${text}`))?.tone, say).toBe("answer");
    }
    // The end of both can be one of the two terms, too. Then it has a line in its color around it.
    const around = moving?.lines.filter(({ key }) => key.endsWith(` ${text}`)) ?? [];
    expect(
      around.map(({ tone }) => tone),
      say,
    ).toEqual(isAnswer ? expected.filter((tone) => tone !== "answer") : []);
    expect(around.every(({ width }) => width >= 0.5)).toBe(true);
  }
  expect(surfaces.filter(({ key }) => key.startsWith("term "))).toHaveLength(terms.length);
  for (const { tone, light, strength } of surfaces) {
    expect([tone === "term" || light === 1, strength], about).toEqual([true, 1]);
  }

  // Each step is a line, one row down. Terms with the same number of steps left are in one row.
  const place = (text: string): Place => places.get(text) ?? [Number.NaN, Number.NaN];
  const steps = lines.filter(({ key }) => key.startsWith("step "));
  const expected = terms.flatMap((text) =>
    nextOf(text, hasRule)
      .filter((next) => terms.includes(next))
      .map((next) => ({ text, next })),
  );
  expect(steps, about).toHaveLength(expected.length);
  const down = new Set<string>();
  for (const { text, next } of expected) {
    const line = steps.find(({ key }) => key === `step ${text}, ${next}`);
    expect(line?.points.map(rounded), `${about}: ${text}, ${next}`).toEqual(
      [place(text), place(next)].map(rounded),
    );
    expect(line?.tone).toBe(nextOf(text, false).includes(next) ? "step" : "text");
    expect(line?.strength).toBe(1);
    down.add((place(next)[1] - place(text)[1]).toFixed(6));
  }
  expect(down.size, about).toBeLessThanOrEqual(1);
  expect([...down].every((one) => Number(one) > 5)).toBe(true);

  // The ways: a bright line from term to term, on the thin lines. Both are a little beside the middle.
  const found = lines.filter(({ key }) => key.startsWith("way "));
  expect(found.map(({ tone }) => tone)).toEqual(
    (["one", "two"] as const).filter((_, i) => (ways[i]?.length ?? 0) > 1),
  );
  for (const { tone, points, strength, width } of found) {
    const way = ways[tone === "one" ? 0 : 1];
    expect([points.length, strength], about).toEqual([way.length, 1]);
    const aside = way.map((text, i) => (points[i]?.[0] ?? 0) - place(text)[0]);
    for (const one of aside) {
      expect(one, about).toBeCloseTo(aside[0] ?? 0, 6);
    }
    expect(Math.sign(aside[0] ?? 0)).toBe(tone === "one" ? -1 : 1);
    expect(steps.every((step) => step.width * 2 < width)).toBe(true);
    expect(lines.findIndex((line) => line.tone === tone)).toBeGreaterThan(
      lines.findLastIndex(({ key }) => key.startsWith("step ")),
    );
    // The two ways do not lie on each other, and both are behind the pills.
    expect(Math.abs(aside[0] ?? 0) * 2).toBeGreaterThan(width);
    way.forEach((text, i) => {
      expect(points[i]?.[1], about).toBeCloseTo(place(text)[1], 6);
    });
  }

  // Steps up without an end, above both tops.
  const ups = lines.filter(({ key }) => key.startsWith("up "));
  expect(ups).toHaveLength(hasUps ? 6 : 0);
  expect(labels.filter((label) => wordsOf(label) === "…")).toHaveLength(hasUps ? 2 : 0);
  expect(new Set(ups.map(({ points }) => points.at(-1)?.join())).size).toBe(ups.length);
  for (const { key, points } of ups) {
    const [start, end] = [points[0] ?? [0, 0], points.at(-1) ?? [0, 0]];
    expect(end[1]).toBeLessThan(start[1]);
    // The dots stand above the middle one of the three lines.
    const dots = labels.find((label) => label.key !== key && key.startsWith(label.key));
    expect(dots?.at[0]).toBeCloseTo(start[0], 6);
    expect(dots?.at[1]).toBeLessThan(end[1]);
    expect(Math.abs(end[0] - start[0])).toBeLessThan(10);
  }
  expect(lines).toHaveLength(steps.length + found.length + ups.length);

  // The note is below all terms.
  const low = Math.max(...terms.map((text) => boxOf(picture, `term ${text}`).bottom));
  for (const note of labels.filter(({ key }) => key.startsWith("note "))) {
    const box = boundsOf(lettersOf(note));
    expect(box.top, about).toBeGreaterThan(low);
    expect(box.bottom, about).toBeLessThan(49.5);
    expect(inkOf(note.parts[0]?.tone)).toBe("text");
  }
}

const GROUP = belowAll(FIRST);
const ALL = [...GROUP, ...belowAll(SECOND)];
const RULED = belowAll(CHOICES, true);
const pair = { one: [LEFT], two: [RIGHT] };
const other = "6 + 1×5 + x";
const far: State = {
  terms: ALL,
  one: [MIDDLE, END],
  two: [other, "11 + x"],
  ways: [
    [MIDDLE, LOW, END],
    [other, "6 + 5 + x", "11 + x"],
  ],
};
const ends: State = {
  terms: RULED,
  hasRule: true,
  one: [END],
  two: [NEW],
  ways: [
    [END, LOW],
    [NEW, LOW],
  ],
};
const isFolded: State = {
  terms: GROUP,
  ...pair,
  answer: [END],
  ways: [
    [LEFT, LOW, END],
    [RIGHT, LOW, END],
  ],
};
const zigzag: State["ways"] = [
  [LEFT, FIRST[0], MIDDLE],
  [RIGHT, FIRST[1], MIDDLE],
];
const film: Readonly<Record<string, State>> = {
  start: { terms: [FIRST[0]] },
  step: { terms: [FIRST[0], LEFT, MIDDLE] },
  end: { terms: belowAll([FIRST[0]]) },
  orders: {
    terms: belowAll([FIRST[0]]),
    answer: [END],
    ways: [
      [FIRST[0], LEFT, LOW, END],
      [FIRST[0], MIDDLE, LOW, END],
    ],
  },
  two: { terms: GROUP, ...pair },
  way: { terms: GROUP, ...pair, ways: zigzag },
  up: { terms: GROUP, ...pair, ways: zigzag, hasUps: true },
  fold: {
    terms: GROUP,
    ...pair,
    ways: [
      [LEFT, LOW, MIDDLE],
      [RIGHT, LOW, MIDDLE],
    ],
  },
  between: {
    terms: GROUP,
    ...pair,
    ways: [
      [LEFT, LOW],
      [RIGHT, LOW],
    ],
  },
  down: isFolded,
  stops: isFolded,
  groups: { terms: ALL },
  ask: { terms: ALL, one: [MIDDLE], two: [other] },
  other: far,
  keeps: far,
  rule: { terms: RULED, hasRule: true },
  change: { terms: RULED, hasRule: true, one: [END], two: [NEW] },
  ends,
  lesson: ends,
  types: ends,
  try: { terms: ALL },
};

/** What the picture shows for two terms of the person. */
function ownState(one: string, two: string | null): State {
  const wayOf = (text: string): readonly string[] => {
    const [next] = nextOf(text, false).toReversed();
    return next === undefined ? [text] : [text, ...wayOf(next)];
  };
  const isSame = two !== null && endOf(one) === endOf(two);
  const colored = (text: string): readonly string[] =>
    isSame ? [text] : [...new Set([text, endOf(text)])];
  return {
    terms: ALL,
    one: colored(one),
    ...(two === null ? {} : { two: colored(two) }),
    ...(isSame ? { answer: [endOf(one)] } : {}),
    ways: [wayOf(one), two === null ? [] : wayOf(two)],
  };
}
const choices: readonly (readonly [string, string | null])[] = ALL.flatMap((one) => [
  [one, null] as const,
  ...ALL.filter((two) => two !== one).map((two) => [one, two] as const),
]);

describe("the picture", () => {
  it("has the right terms, steps, colors and ways at each rest of the film", () => {
    expect(Object.keys(film)).toEqual(FILM.names);
    for (const [name, state] of Object.entries(film)) {
      for (const picture of formsOf(at(name))) {
        expectPicture(picture, state, name);
      }
    }
  });

  it("has the right colors and ways for each two terms of the person", () => {
    expect(choices).toHaveLength(12 * 12);
    for (const [one, two] of choices) {
      for (const picture of formsOf(own(one, two))) {
        expectPicture(picture, ownState(one, two), `${one}, ${two}`);
      }
    }
  });

  it("belongs to the film until the last shot, and then to the person", () => {
    const shot = shotOf("try") - 0.5;
    formsOf({ ...own(LEFT, other), shot }).forEach((picture, k) => {
      const film = formsOf({ ...START, shot })[k];
      expect({ ...picture, labels: [] }).toEqual({ ...film, labels: [] });
      expect(picture.areas).toEqual([]);
    });
    for (let t = 0; t < scene.duration; t += 0.1) {
      const { params, controls } = scene.frame(t, {});
      const isOwn = (params as EndParams).shot === shotOf("try");
      expect([controls.includes("one"), controls.includes("two")], `${t}`).toEqual([isOwn, isOwn]);
    }
  });

  it("has the terms of both groups with the same number of steps left in one row", () => {
    const [wide] = formsOf(at("rule"));
    const heights = new Map<number, Set<string>>();
    for (const term of downFrom(tops, true).values()) {
      const [, y] = middleOf(boxOf(wide, `term ${textOf(term)}`));
      const left = stepsLeft(term);
      heights.set(left, (heights.get(left) ?? new Set()).add(y.toFixed(4)));
    }
    expect([...heights].map(([left, rows]) => [left, rows.size]).toSorted()).toEqual([
      [0, 1],
      [1, 1],
      [2, 1],
      [3, 1],
    ]);
  });

  it("keeps the two groups further apart than the terms of one group", () => {
    const [wide, tall] = formsOf(at("groups"));
    const sides = (picture: Picture, texts: readonly string[]): Sides => {
      const boxes = texts.map((text) => boxOf(picture, `term ${text}`));
      return {
        left: Math.min(...boxes.map(({ left }) => left)),
        right: Math.max(...boxes.map(({ right }) => right)),
        top: Math.min(...boxes.map(({ top }) => top)),
        bottom: Math.max(...boxes.map(({ bottom }) => bottom)),
      };
    };
    const beside = (a: readonly string[], b: readonly string[]): number =>
      sides(wide, b).left - sides(wide, a).right;
    const below = (a: readonly string[], b: readonly string[]): number =>
      sides(tall, b).top - sides(tall, a).bottom;
    expect(beside([LEFT], [MIDDLE])).toBeGreaterThan(0);
    expect(beside(GROUP, belowAll(SECOND))).toBeGreaterThan(5 * beside([LEFT], [MIDDLE]));
    expect(below(GROUP, belowAll(SECOND))).toBeGreaterThan(1.5 * below([FIRST[0]], [LEFT]));
  });

  it("moves each term and each end of a way without a jump", () => {
    const placesAt = (shot: number, k: 0 | 1): ReadonlyMap<string, Place> => {
      const picture = formsOf({ ...START, shot })[k];
      return new Map([
        ...picture.lines.map(({ key, points }) => [key, points.at(-1) ?? [0, 0]] as const),
        ...(picture.moving?.surfaces ?? []).map(
          ({ key }) => [key, middleOf(boxOf(picture, key))] as const,
        ),
      ]);
    };
    for (const k of both) {
      let before = placesAt(0, k);
      for (let shot = 0.02; shot <= shotOf("try"); shot += 0.02) {
        const now = placesAt(shot, k);
        for (const [key, [x, y]] of now) {
          const [oldX, oldY] = before.get(key) ?? [x, y];
          expect(Math.hypot(x - oldX, y - oldY), `${key} at ${shot}`).toBeLessThan(5);
        }
        before = now;
      }
    }
  });

  it("lets each peak go straight down to the term below it", () => {
    for (const k of both) {
      let last = Number.NEGATIVE_INFINITY;
      for (let part = 0; part < 1; part += 0.05) {
        const picture = formsOf({ ...START, shot: shotOf("up") + part })[k];
        const place = (text: string) => middleOf(boxOf(picture, `term ${text}`));
        const [top, low] = [place(FIRST[0]), place(LOW)];
        const way = picture.lines.find(({ key }) => key === "way zigzag one")?.points ?? [];
        const [x, y] = way[1] ?? [0, 0];
        expect(way).toHaveLength(3);
        expect(y).toBeGreaterThanOrEqual(last);
        last = y;
        // It is on the line from the peak to its goal.
        const done = (y - top[1]) / (low[1] - top[1]);
        const aside = (way[0]?.[0] ?? 0) - place(LEFT)[0];
        expect(x - aside).toBeCloseTo(top[0] + done * (low[0] - top[0]), 6);
      }
    }
  });

  it("gives an end its color only after the way has come to it", () => {
    for (const [from, end, tone] of [
      ["end", END, "answer"],
      ["between", END, "answer"],
      ["ask", END, "one"],
      ["ask", "11 + x", "two"],
    ] as const) {
      for (let part = 0.01; part < 1; part += 0.01) {
        const picture = formsOf({ ...START, shot: shotOf(from) + part })[0];
        const color = picture.moving?.surfaces.find(({ key }) => key === `${tone} ${end}`);
        const ways = picture.lines.filter(({ key }) => key.startsWith("way "));
        const lowest = Math.max(...ways.map(({ points }) => points.at(-1)?.[1] ?? 0));
        const { top } = boxOf(picture, `term ${end}`);
        expect(color === undefined || lowest > top, `${from} ${part}`).toBe(true);
      }
    }
  });

  it("has clear texts at each rest", () => {
    for (const p of [...FILM.names.map(at), ...choices.map((pair) => own(...pair))]) {
      for (const k of both) {
        for (const { key, size, strength } of labelsOf(formsOf(p)[k])) {
          expect(strength, key).toBe(1);
          expect(size, key).toBeGreaterThanOrEqual([3.5, 3.2][k] ?? 0);
        }
      }
    }
  });

  it("has one token for each meaning", () => {
    expect(tones).toEqual({
      one: "sym-1",
      two: "sym-2",
      answer: "sym-3",
      term: "region",
      step: "axis",
      text: "fg",
      dark: "dark",
    });
  });

  const params: fc.Arbitrary<EndParams> = fc.oneof(
    between(0, shotOf("try")).map((shot) => ({ ...START, shot })),
    fc.constantFrom(...choices).map((pair) => own(...pair)),
  );
  test.prop([params])("stays in the picture, and has each key one time", (p) => {
    const [wide, tall] = formsOf(p);
    expect(outsideOf(wide, 88.9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
    expect(doubleKeys(wide)).toEqual([]);
    expect(doubleKeys(tall)).toEqual([]);
  });

  it("has no text on another text, and no term on another term, at any moment", () => {
    for (let shot = 0; shot <= shotOf("try"); shot += 0.05) {
      for (const picture of formsOf({ ...START, shot })) {
        expect(textsOnTexts(picture), `${shot}`).toEqual([]);
        const pills = (picture.moving?.surfaces ?? [])
          .filter(({ key, strength }) => key.startsWith("term ") && strength > 0.05)
          .map(({ key }) => ({ key, ...boxOf(picture, key) }));
        for (const [i, a] of pills.entries()) {
          for (const b of pills.slice(i + 1)) {
            const isApart =
              a.right < b.left || b.right < a.left || a.bottom < b.top || b.bottom < a.top;
            expect(isApart, `${shot}: ${a.key} on ${b.key}`).toBe(true);
          }
        }
      }
    }
  });

  it.each(both)("has no part that comes or goes at once, in form %i", (k) => {
    const pictureAt = (shot: number) => formsOf({ ...START, shot })[k];
    expect(jumpsOf(pictureAt, shotOf("try"))).toEqual([]);
  });
});

describe("the clicks", () => {
  it("choose a first term and a second one, and then start again", () => {
    const none = [null, null] as const;
    for (const [one, two] of [none, ...choices]) {
      for (const picture of formsOf(own(one, two))) {
        const { areas } = picture;
        expect(areas.map(({ label }) => label)).toEqual(CHOICES.map((text) => `Choose ${text}`));
        CHOICES.forEach((text, i) => {
          const { set, corners, pressed, tabStop } = areas[i] ?? { set: {}, corners: [] };
          const isChosen = text === one || text === two;
          expect([pressed, tabStop]).toEqual([isChosen ? true : undefined, true]);
          const now = own(one, two);
          const next = one !== null && two === null ? own(one, text) : own(text, null);
          const { one: first, two: second } = isChosen ? now : next;
          expect({ ...now, ...set }, `${one}, ${two}, ${text}`).toEqual({
            ...now,
            one: first,
            two: second,
          });
          const [area, box] = [boundsOf(corners), boxOf(picture, `term ${text}`)];
          for (const side of ["left", "right", "top", "bottom"] as const) {
            expect(area[side]).toBeCloseTo(box[side], 6);
          }
        });
        expect(areasOnAreas(areas)).toEqual([]);
      }
    }
    for (const name of FILM.names) {
      for (const picture of formsOf(at(name))) {
        expect(picture.areas.length > 0).toBe(name === "try");
      }
    }
    for (const key of ["one", "two"]) {
      expect(scene.controls.find((control) => control.key === key)).toMatchObject({
        min: NONE,
        max: 11,
      });
    }
  });

  it("give both choices back with a second click on a chosen term", () => {
    for (const picture of formsOf(own(LEFT, other))) {
      const chosen = picture.areas.filter(({ pressed }) => pressed === true);
      expect(chosen.map(({ label }) => label)).toEqual([`Choose ${LEFT}`, `Choose ${other}`]);
      for (const { set } of chosen) {
        expect(Object.keys(set).toSorted()).toEqual(["one", "two"]);
      }
    }
  });
});

describe("the words", () => {
  const says: Readonly<Record<string, readonly [captions: readonly string[], note: string]>> = {
    start: [["A step calculates one part."], ""],
    step: [
      ["A step calculates one part."],
      "Each box is a term, and each line is a step. Below it, there is less to calculate.",
    ],
    end: [
      ["At the end, no step is left."],
      "x is an unknown number, so nobody can calculate 10 + x.",
    ],
    orders: [["All orders come to the same end."], ""],
    two: [
      ["Are these two terms equal?"],
      "A type checker asks this if types contain terms, for example the length of a list.",
    ],
    way: [
      ["Equal: a way connects them."],
      "The way has two halves and goes up and down. A step up takes a calculation back.",
    ],
    up: [
      ["But the steps up never stop."],
      "2×2 is also 1×2×2, and 1×1×2×2, and so on, without an end.",
    ],
    fold: [
      ["Below each peak is a way, too."],
      "At a peak, the way turns down again. Each peak can fold to the term below it.",
    ],
    between: [
      ["Now only steps down are left."],
      "The way to the middle term and back is not needed.",
    ],
    down: [
      ["So going down is enough."],
      "The check goes down from both terms, and compares the two ends.",
    ],
    stops: [["And the check always stops."], "Each step down leaves less to calculate."],
    groups: [["Here is a second group of terms."], ""],
    ask: [["Does a way connect these two?"], ""],
    other: [["No: they have different ends."], ""],
    keeps: [["A step never changes the end."], "So all terms on a way have the same end."],
    rule: [
      ["A new rule sets parentheses."],
      "6 + 4 + x becomes 6 + (4 + x), for any two numbers. The value stays the same.",
    ],
    change: [
      ["Now the end depends on the step."],
      "x is an unknown number, so no step is left at 6 + (4 + x). It is a second end.",
    ],
    ends: [
      ["Equal, but the check says no."],
      "The way goes over a peak, and below the peak is no other way.",
    ],
    lesson: [
      ["The check needs one end, not two."],
      "The same end still means equal. Only the no can be wrong.",
    ],
    types: [
      ["Some checkers also use the type."],
      "If a type has only one value, all its terms are equal, also with different ends.",
    ],
    try: [
      ["Click two terms."],
      "The new rule is gone. The check goes down from both terms, and compares the two ends.",
    ],
  };
  const noteOf = (picture: Picture): string =>
    labelsOf(picture)
      .filter(({ key }) => key.startsWith("note "))
      .map(wordsOf)
      .join(" ");

  it("stand at the right picture, also while it is on its way", () => {
    expect(Object.keys(says)).toEqual(FILM.names);
    for (const [name, [, note]] of Object.entries(says)) {
      for (const picture of formsOf(at(name))) {
        expect(noteOf(picture), name).toBe(note);
      }
    }
    // The words of a shot start with the motion to it, and stay until the next motion.
    const heard = new Map<string, Set<string>>();
    for (let t = 0.05; t < scene.duration; t += 0.1) {
      const { params, caption } = scene.frame(t, {});
      const name = FILM.names[Math.ceil((params as EndParams).shot)] ?? "?";
      heard.set(name, (heard.get(name) ?? new Set()).add(caption));
    }
    expect([...heard].map(([name, captions]) => [name, ...captions])).toEqual(
      Object.entries(says).map(([name, [captions]]) => [name, ...captions]),
    );
  });

  it("name the terms and the rule of the picture", () => {
    expect(says.end?.[1]).toContain(`calculate ${END}.`);
    expect(says.rule?.[1]).toContain(`${LOW} becomes ${NEW}`);
    expect(says.change?.[1]).toContain(`at ${NEW}.`);
    expect(nextOf(END, false)).toEqual([]);
    expect(nextOf(LOW, true)).toContain(NEW);
    for (const x of [-3, 0, 8]) {
      expect(numberOf(LOW, x)).toBe(numberOf(NEW, x));
    }
    // Both tops have the product 2×2, and a step leads down to it from each longer one.
    expect(FIRST.every((top) => top.includes("2×2"))).toBe(true);
    expect(nextOf("1×2×2", false)).toContain("2×2");
    expect(nextOf("1×1×2×2", false)).toContain("1×2×2");
  });

  it("stand long enough for a person who reads the caption and the note", () => {
    const rests = new Map<string, number>();
    for (let t = 0; t < scene.duration; t += 0.05) {
      const { shot } = scene.frame(t, {}).params as EndParams;
      if (Number.isInteger(shot)) {
        const name = FILM.names[shot] ?? "?";
        rests.set(name, (rests.get(name) ?? 0) + 0.05);
      }
    }
    for (const [name, [captions, note]] of Object.entries(says)) {
      if (note !== "") {
        const letters = (captions.at(-1) ?? "").length + note.length;
        expect(letters / (rests.get(name) ?? 0), name).toBeLessThan(22);
      }
    }
  });

  it("have the right answer to the question", () => {
    expect(endOf(MIDDLE)).not.toBe(endOf(other));
    expect(scene.controls.find(({ key }) => key === "guess")).toMatchObject({
      label: "Does a way connect these two?",
      options: ["Yes", "No"],
    });
    const replies = [
      "No: they have different ends.",
      "There is none: different ends.",
      "Right: different ends, no way.",
    ];
    replies.forEach((reply, guess) => {
      expect(model({ ...START, guess }).guess).toBe([null, "yes", "no"][guess]);
      expect(captionsOf(scene, "groups", guess === 0 ? {} : { guess })).toEqual([
        "Here is a second group of terms.",
        "Does a way connect these two?",
        reply,
        "A step never changes the end.",
      ]);
    });
    const heard = new Set([...replies, ...Object.values(says).flatMap(([captions]) => captions)]);
    for (const [one, two] of choices) {
      const { caption } = scene.frame(scene.duration, own(one, two));
      heard.add(caption);
      const ends = [one, two ?? one].map(endOf);
      const isSame = ends[0] === ends[1];
      expect(caption, `${one}, ${two}`).toBe(
        two === null
          ? "Now click a second term."
          : isSame
            ? "The same end: equal."
            : "Different ends: not equal.",
      );
      for (const picture of formsOf(own(one, two))) {
        expect(noteOf(picture)).toBe(
          two === null
            ? `It ends at ${ends[0]}.`
            : isSame
              ? `Both end at ${ends[0]}.`
              : `One ends at ${ends[0]}, the other one ends at ${ends[1]}.`,
        );
      }
    }
    // Each sentence has room in the picture.
    for (const words of heard) {
      const text = typeset("caption", CAPTION, words, "text", "title", { anchor: "start" });
      expect(edgesOf(text)[1], words).toBeLessThan(800 / 9);
    }
  });
});

describe("the film", () => {
  it("has names for the steps", () => {
    expect(scene.steps.map(({ title }) => title)).toEqual([
      "Steps go down",
      "What equal means",
      "Only down",
      "Two groups",
      "One rule too many",
      "Your two terms",
    ]);
  });

  it("rests at each shot with a finished picture", () => {
    const all = new Set<string>();
    for (let t = 0.1; t < scene.duration; t += 0.1) {
      const [now, before] = [t, t - 0.04].map(
        (one) => (scene.frame(one, {}).params as EndParams).shot,
      );
      if (now === before && now !== undefined) {
        all.add(FILM.names[now] ?? "?");
      }
    }
    expect(FILM.names.filter((name) => !all.has(name))).toEqual([]);
  });
});
