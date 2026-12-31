import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing, Place } from "../../math/drawing";
import { restsOf } from "../../test/film";
import {
  boxOf,
  doubleKeys,
  isIn,
  jumpsOf,
  labelsOf,
  lettersOf,
  outsideOf,
  strengthOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { type DoorParams, model, type Tone } from "./math";
import { ANSWERS, CHECK_NAMES } from "./math/draw";
import { FILM, NOTES, QUESTIONS, type Question, shotOf } from "./math/film";
import { CHECKS, type Check, type Guards, nightOf, PLACES, STARTS } from "./math/night";
import { scene } from "./scene";

const START = fc.constantFrom(...STARTS);
const CHECK = fc.constantFrom(...CHECKS);

type Pair = readonly [north: number, south: number];
const pairOf = ({ north, south }: Guards): Pair => [north, south];
const all = ([north, south]: Pair): number => north + south;

/**
 * A second way to calculate: Ada and Ben are two programs with a table of two rows. Each row has
 * a version, and each write makes a new one. The check does not compare the numbers. It
 * compares the versions, as databases do. A program that is refused starts again.
 */
function byHand([north, south]: Pair, check: Check) {
  const rows = [
    { guards: north, version: 0 },
    { guards: south, version: 0 },
  ];
  const program = (own: number) => {
    let seen: { guards: number; version: number }[] = [];
    const looks: Pair[] = [];
    const read = () => {
      seen = rows.map((row) => ({ ...row }));
      looks.push([seen[0]?.guards ?? 0, seen[1]?.guards ?? 0]);
    };
    /** True: the program has changed its row. */
    const write = (): boolean => {
      const mayGo = (seen[0]?.guards ?? 0) + (seen[1]?.guards ?? 0) > 3;
      const [mine, row] = [seen[own], rows[own]];
      if (!mayGo || mine === undefined || row === undefined || mine.guards === 0) {
        return false;
      }
      const checked = check === "own" ? [own] : [0, 1];
      if (checked.some((i) => rows[i]?.version !== seen[i]?.version)) {
        read();
        return write();
      }
      row.guards = mine.guards - 1;
      row.version += 1;
      return true;
    };
    return { read, write, looks };
  };
  const now = (): Pair => [rows[0]?.guards ?? 0, rows[1]?.guards ?? 0];
  const [ada, ben] = [program(0), program(1)];
  ada.read();
  ben.read();
  const adaGoes = ada.write();
  const middle = now();
  const benGoes = ben.write();
  return { adaGoes, middle, benGoes, looks: ben.looks, end: now() };
}

describe("the night", () => {
  test.prop([START, CHECK])("is the one of two programs with versions", (start, check) => {
    const night = nightOf(start, check);
    const hand = byHand(pairOf(start), check);
    expect(pairOf(night.start)).toEqual(pairOf(start));
    expect(pairOf(night.middle)).toEqual(hand.middle);
    expect(pairOf(night.end)).toEqual(hand.end);
    expect(pairOf(night.saw)).toEqual(hand.looks.at(-1));
    expect([night.ada, night.ben]).toEqual([hand.adaGoes, hand.benGoes]);
    expect(night.refused).toBe(hand.looks.length === 2);
  });

  test.prop([START])("with the check of all rows ends as if Ben came after Ada", (start) => {
    // One after the other: each one looks, and takes one guard away only if 3 or more stay.
    let [north, south] = pairOf(start);
    if (north > 0 && north + south - 1 >= 3) {
      north -= 1;
    }
    if (south > 0 && north + south - 1 >= 3) {
      south -= 1;
    }
    expect(pairOf(nightOf(start, "read").end)).toEqual([north, south]);
    expect(north + south).toBeGreaterThanOrEqual(3);
  });

  it("with the check of one row breaks the rule only from 4 guards", () => {
    const bad = STARTS.filter((start) => all(pairOf(nightOf(start, "own").end)) < 3);
    expect(bad.map(pairOf)).toEqual([
      [3, 1],
      [2, 2],
      [1, 3],
    ]);
  });

  it("can start at each place that keeps the rule", () => {
    expect(PLACES).toHaveLength(16);
    expect(STARTS).toEqual(PLACES.filter((guards) => all(pairOf(guards)) >= 3));
  });
});

type Picture = Drawing<Tone>;
const NOTHING: DoorParams = { shot: 0, both: 0, stops: 0, again: 0, start: 0, check: 0 };
const at = (shot: string, more: Partial<DoorParams> = {}): DoorParams => ({
  ...NOTHING,
  shot: shotOf(shot),
  ...more,
});
/** The two forms, with half of the width of each one, and a picture that has the surfaces of all places. */
const formsOf = (p: DoorParams) => {
  const [now, first] = [model(p), model(at("sums"))];
  return [
    { picture: now.drawing, places: first.drawing, right: 800 / 9 },
    { picture: now.tall, places: first.tall, right: 40 },
  ];
};
const LAST = FILM.names.length - 1;
const params: fc.Arbitrary<DoorParams> = fc.oneof(
  fc.record({
    // Each shot, and moments between two shots.
    shot: fc.integer({ min: 0, max: LAST * 20 }).map((n) => n / 20),
    both: fc.nat(2),
    stops: fc.nat(2),
    again: fc.nat(2),
    start: fc.constant(0),
    check: fc.constant(0),
  }),
  fc.record({
    shot: fc.constant(LAST),
    both: fc.constant(0),
    stops: fc.constant(0),
    again: fc.constant(0),
    start: fc.nat(STARTS.length),
    check: fc.nat(CHECKS.length),
  }),
);

/** The text of the parts with this beginning, and its tone. Not more than one of them can show. */
function wordOf(picture: Picture, key: string): { words: string; tone: unknown } | undefined {
  const found = labelsOf(picture).filter((text) => text.key.startsWith(key));
  expect(found.length, key).toBeLessThanOrEqual(1);
  const [text] = found;
  return text === undefined
    ? undefined
    : { words: textOf(picture, text.key) ?? "", tone: text.parts[0]?.tone };
}
const numberOf = (picture: Picture, key: string): number | undefined => {
  const word = wordOf(picture, key);
  return word === undefined ? undefined : Number(word.words);
};
const middleOf = ({ left, right, top, bottom }: ReturnType<typeof boxOf>): Place => [
  (left + right) / 2,
  (top + bottom) / 2,
];
const surfaceOf = (picture: Picture, key: string) =>
  picture.surfaces.find((surface) => surface.key === key);

/** What a picture shows of a night. */
interface Seen {
  readonly start: Pair;
  readonly now: Pair;
  /** The last look of Ben, or null: there is no such column. */
  readonly saw: Pair | null;
  /** The bright places, from the lowest one to the highest one. */
  readonly bright: readonly (readonly [tone: Tone, at: Pair])[];
  /** Each arrow goes from the first place to the second one. */
  readonly arrows: readonly (readonly [tone: Tone, from: Pair, to: Pair])[];
}

function checkNight(p: DoorParams, { start, now, saw, bright, arrows }: Seen): void {
  for (const { picture, places } of formsOf(p)) {
    const tileOf = ([north, south]: Pair) => boxOf(places, `place ${north} ${south}`);
    // The table has the numbers of now, with the color of the person who changed one.
    expect(["now north", "now south", "now all"].map((key) => wordOf(picture, key))).toEqual([
      { words: `${now[0]}`, tone: now[0] === start[0] ? "text" : "Ada" },
      { words: `${now[1]}`, tone: now[1] === start[1] ? "text" : "Ben" },
      { words: `${all(now)}`, tone: expect.anything() },
    ]);
    expect(["saw north", "saw south", "saw all"].map((key) => numberOf(picture, key))).toEqual(
      saw === null ? [undefined, undefined, undefined] : [...saw, all(saw)],
    );
    // The start is where its two numbers meet.
    expect(surfaceOf(picture, "start")).toMatchObject({ tone: "start", light: 1 });
    expect(boxOf(picture, "start")).toEqual(tileOf(start));
    const parts = picture.surfaces.filter(({ key }) => /plan$|^after Ben$|^end$/.test(key));
    const lit = parts.filter(({ light }) => light === 1);
    expect(lit.map(({ tone }) => tone)).toEqual(bright.map(([tone]) => tone));
    expect(lit.map(({ key }) => boxOf(picture, key))).toEqual(bright.map(([, at]) => tileOf(at)));
    // Text on a bright place is dark, and the text of the other places is not.
    for (const { north, south } of PLACES) {
      const word = labelsOf(picture).find(({ key }) => key === `sum place ${north} ${south}`);
      expect(word?.parts[0]?.tone === "dark", `${north} ${south}`).toBe(
        bright.some(([, at]) => at[0] === north && at[1] === south),
      );
    }
    // Ada goes one place to the left, and Ben one place down. The place at the end of an arrow has the same color.
    const found = picture.surfaces.filter(({ key }) => /goes$|to go$/.test(key));
    expect(found.map(({ tone }) => tone)).toEqual(arrows.map(([tone]) => tone));
    found.forEach(({ key, outline, tone }, i) => {
      const [, from, to] = arrows[i] ?? ["text", start, start];
      const [first, last, box] = [tileOf(from), tileOf(to), boxOf(picture, key)];
      const [x, y] = middleOf(box);
      if (tone === "Ada") {
        expect(isIn([box.right, y], first)).toBe(true);
        expect(box.left).toBeCloseTo(last.right, 6);
      } else {
        expect(isIn([x, box.top], first)).toBe(true);
        expect(box.bottom).toBeCloseTo(last.top, 6);
      }
      // The arrow has its one point at the new place, and a wide end at the old one.
      const ends =
        tone === "Ada"
          ? [box.left, box.right].map((side) => outline.filter((at) => at[0] === side))
          : [box.bottom, box.top].map((side) => outline.filter((at) => at[1] === side));
      expect(ends.map((corners) => corners.length)).toEqual([1, 2]);
      const target = parts.filter((part) => {
        const { left, top } = boxOf(picture, part.key);
        return left === last.left && top === last.top && part.key !== "end";
      });
      expect(target.at(-1)?.tone).toBe(tone);
    });
  }
}

describe("the plane", () => {
  it("has each sum where its two numbers meet: north to the right, south up", () => {
    for (const { picture } of formsOf(at("sums"))) {
      for (const [north, south] of PLACES.map(pairOf)) {
        const box = boxOf(picture, `place ${north} ${south}`);
        const [x, y] = middleOf(box);
        expect(numberOf(picture, `sum place ${north} ${south}`)).toBe(north + south);
        const label = labelsOf(picture).find(({ key }) => key === `sum place ${north} ${south}`);
        const scale = ["north", "south"].map((door) =>
          labelsOf(picture).find(
            ({ key }) => key === `${door} ${door === "north" ? north : south}`,
          ),
        );
        expect(label?.at[0]).toBeCloseTo(x, 0);
        expect(scale[0]?.at[0]).toBeCloseTo(x, 0);
        const letters = scale[1] === undefined ? undefined : lettersOf(scale[1]);
        expect(((letters?.[0][1] ?? 0) + (letters?.[1][1] ?? 0)) / 2).toBeCloseTo(y, 0);
        expect([north, south].map(String)).toEqual([
          textOf(picture, `north ${north}`),
          textOf(picture, `south ${south}`),
        ]);
        if (north > 0) {
          expect(box.left).toBeGreaterThan(boxOf(picture, `place ${north - 1} ${south}`).right);
        }
        if (south > 0) {
          expect(box.bottom).toBeLessThan(boxOf(picture, `place ${north} ${south - 1}`).top);
        }
      }
    }
  });

  it("has a line of places for each door, and both meet at the start", () => {
    for (const { picture, places } of formsOf(at("four"))) {
      const place = (north: number, south: number) => boxOf(places, `place ${north} ${south}`);
      const [up, along] = [boxOf(picture, "line north"), boxOf(picture, "line south")];
      expect([up.left, up.right, up.top, up.bottom].map((side) => side.toFixed(6))).toEqual(
        [place(2, 0).left, place(2, 0).right, place(2, 3).top, place(2, 0).bottom].map((side) =>
          side.toFixed(6),
        ),
      );
      expect(
        [along.left, along.right, along.top, along.bottom].map((side) => side.toFixed(6)),
      ).toEqual(
        [place(0, 2).left, place(3, 2).right, place(0, 2).top, place(0, 2).bottom].map((side) =>
          side.toFixed(6),
        ),
      );
      expect(boxOf(picture, "start")).toEqual(place(2, 2));
      const bright = labelsOf(picture).filter(({ key, parts }) => {
        const tone = parts[0]?.tone;
        return /^(north|south) \d$/.test(key) && typeof tone === "object" && tone.k === 1;
      });
      expect(bright.map(({ key }) => key)).toEqual(["north 2", "south 2"]);
    }
  });

  it("has an edge with all good places on one side, and all bad ones on the other", () => {
    for (const { picture, places } of formsOf(at("rule"))) {
      const edge = picture.lines.find(({ key }) => key === "edge")?.points ?? [];
      const [low, high] = [boxOf(places, "place 3 0"), boxOf(places, "place 0 3")];
      expect(edge[0]?.[0]).toBeLessThan(high.left);
      expect(edge.at(-1)?.[1]).toBeGreaterThan(low.bottom);
      // The good side goes from the edge to the upper corner on the right.
      const good: readonly Place[] = [
        ...edge,
        [99, 99],
        [99, -99],
        [-99, -99],
        [-99, edge[0]?.[1] ?? 0],
      ];
      const isGood = ([x, y]: Place): boolean =>
        good.filter(([x1, y1], i) => {
          const [x2, y2] = good[(i + 1) % good.length] ?? [0, 0];
          return y1 > y !== y2 > y && x < x1 + ((y - y1) / (y2 - y1)) * (x2 - x1);
        }).length %
          2 ===
        1;
      for (const [north, south] of PLACES.map(pairOf)) {
        const name = `place ${north} ${south}`;
        const { left, right, top, bottom } = boxOf(places, name);
        for (const corner of [
          [left, top],
          [right, bottom],
        ] as const) {
          expect(isGood(corner), name).toBe(north + south >= 3);
        }
        const word = labelsOf(picture).find(({ key }) => key === `sum ${name}`);
        expect(word?.parts[0]?.tone, name).toEqual({
          from: "text",
          to: "muted",
          k: north + south >= 3 ? 0 : 1,
        });
        // Only the good places keep their surface.
        expect(strengthOf(picture, name)).toBe(north + south >= 3 ? 1 : 0);
      }
      expect(textOf(picture, "rule")).toBe("at least 3");
    }
  });
});

describe("the picture", () => {
  const start: Pair = [2, 2];
  const [bad, good] = [byHand(start, "own"), byHand(start, "read")];
  // The steps of the story, with the places that they go to.
  const ada = ["Ada", start, bad.middle] as const;
  const benPlans = ["Ben", start, [2, 1]] as const;
  const benGoes = ["Ben", bad.middle, bad.end] as const;
  const later = good.looks[1] ?? null;
  const [adaIs, benIs] = [["Ada", bad.middle] as const, ["Ben", bad.end] as const];

  it.each([
    ["four", { now: start, saw: null, bright: [], arrows: [] }],
    ["rule", { now: start, saw: null, bright: [], arrows: [] }],
    ["both look", { now: start, saw: start, bright: [], arrows: [] }],
    ["Ada plans", { now: start, saw: start, bright: [], arrows: [ada] }],
    ["Ben plans", { now: start, saw: start, bright: [], arrows: [ada, benPlans] }],
    ["ask both", { now: start, saw: start, bright: [], arrows: [ada, benPlans] }],
    // The plan of Ben stays at the numbers that Ben saw. The write goes on from the numbers of now.
    ["Ada is first", { now: bad.middle, saw: start, bright: [adaIs], arrows: [ada, benPlans] }],
    ["both write", { now: bad.end, saw: start, bright: [benIs], arrows: [ada, benPlans, benGoes] }],
    [
      "each alone",
      {
        now: bad.end,
        saw: start,
        bright: [adaIs, ["Ben", [2, 1]]],
        arrows: [ada, benPlans, benGoes],
      },
    ],
    ["old four", { now: bad.end, saw: start, bright: [benIs], arrows: [ada, benPlans, benGoes] }],
    ["next night", { now: start, saw: start, bright: [], arrows: [ada, benPlans] }],
    ["Ada writes", { now: bad.middle, saw: start, bright: [adaIs], arrows: [ada, benPlans] }],
    ["one row", { now: bad.middle, saw: start, bright: [adaIs], arrows: [ada, benPlans] }],
    ["not stopped", { now: bad.middle, saw: start, bright: [adaIs], arrows: [ada, benPlans] }],
    ["Ben writes", { now: bad.end, saw: start, bright: [benIs], arrows: [ada, benPlans, benGoes] }],
    ["back", { now: good.middle, saw: start, bright: [adaIs], arrows: [ada, benPlans] }],
    ["both rows", { now: good.middle, saw: start, bright: [adaIs], arrows: [ada, benPlans] }],
    ["refused", { now: good.middle, saw: start, bright: [adaIs], arrows: [ada] }],
    ["looks again", { now: good.middle, saw: later, bright: [adaIs], arrows: [ada] }],
    ["ask again", { now: good.middle, saw: later, bright: [adaIs], arrows: [ada] }],
    // After the second look, the plan of Ben starts at the numbers of now.
    ["only two", { now: good.middle, saw: later, bright: [adaIs], arrows: [ada, benGoes] }],
    [
      "three stay",
      { now: good.end, saw: later, bright: [adaIs, ["answer", good.end]], arrows: [ada] },
    ],
    ["last night", { now: start, saw: start, bright: [], arrows: [] }],
    ["try", { now: bad.end, saw: start, bright: [benIs], arrows: [ada, benPlans, benGoes] }],
  ] as const satisfies readonly (readonly [string, Omit<Seen, "start">])[])(
    "shows the night in the shot %s",
    (shot, seen) => {
      checkNight(at(shot), { start, ...seen });
    },
  );

  test.prop([fc.nat(STARTS.length - 1), fc.nat(CHECKS.length - 1)])(
    "shows the night of the person in the last step",
    (i, k) => {
      const [from, check] = [STARTS[i] ?? { north: 0, south: 0 }, CHECKS[k] ?? "own"];
      const p = at("try", { start: i + 1, check: k + 1 });
      const hand = byHand(pairOf(from), check);
      const isGood = all(hand.end) >= 3;
      const saw = hand.looks.at(-1) ?? [0, 0];
      checkNight(p, {
        start: pairOf(from),
        now: hand.end,
        saw,
        bright: [
          ...(hand.adaGoes && !hand.benGoes ? [["Ada", hand.middle] as const] : []),
          ...(hand.benGoes ? [["Ben", hand.end] as const] : []),
          ...(isGood ? [["answer", hand.end] as const] : []),
        ],
        arrows: [
          ...(hand.adaGoes ? [["Ada", pairOf(from), hand.middle] as const] : []),
          ...(hand.benGoes
            ? ([
                ["Ben", saw, [saw[0], saw[1] - 1]],
                ["Ben", hand.middle, hand.end],
              ] as const)
            : []),
        ],
      });
      for (const { picture, places } of formsOf(p)) {
        // The sum has the color of an answer only if the rule holds.
        expect(wordOf(picture, "now all")?.tone).toEqual({
          from: "text",
          to: "answer",
          k: isGood ? 1 : 0,
        });
        expect(picture.surfaces.some(({ tone }) => tone === "answer")).toBe(isGood);
        // The choices of the person are the pressed ones, and only these.
        const pressed = picture.areas.filter((area) => area.pressed).map(({ set }) => set);
        expect(pressed).toEqual([{ start: i + 1 }, { check: k + 1 }]);
        const buttons = picture.surfaces.filter(({ key }) => key.startsWith("way "));
        expect(buttons.map(({ tone }) => tone)).toEqual(
          CHECKS.map((_, one) => (one === k ? "chosen" : "button")),
        );
        // A click on a place starts there. These places, and no other ones, have a line below the sum.
        const starts = picture.areas.filter(({ set }) => "start" in set);
        expect(starts).toHaveLength(10);
        expect(picture.lines.filter(({ key }) => key.startsWith("can start"))).toHaveLength(10);
        for (const { corners, set, label } of starts) {
          const { north, south } = STARTS[(set.start ?? 0) - 1] ?? { north: 9, south: 9 };
          const box = boxOf(places, `place ${north} ${south}`);
          expect(corners.every((corner) => isIn(corner, box))).toBe(true);
          const mark = picture.lines.find(
            ({ key }) => key === `can start at place ${north} ${south}`,
          );
          expect(mark?.points.every((end) => isIn(end, box))).toBe(true);
          expect(label).toBe(
            `Start with ${north} at the north door and ${south} at the south door`,
          );
        }
        expect(picture.areas.slice(10).map(({ label }) => label)).toEqual(
          CHECKS.map((one) => CHECK_NAMES[one]),
        );
      }
    },
  );

  it("has clear text on the plan of Ben, also on the bad side of the edge", () => {
    const toneOf = (shot: string) =>
      formsOf(at(shot)).map(
        ({ picture }) =>
          labelsOf(picture).find(({ key }) => key === "sum place 1 1")?.parts[0]?.tone,
      );
    const text = { from: "text", to: "muted", k: 0 };
    expect(toneOf("only two")).toEqual([text, text]);
    expect(toneOf("ask again")).toEqual([
      { ...text, k: 1 },
      { ...text, k: 1 },
    ]);
  });

  it("has a line below the start places only when a click on them does something", () => {
    for (const [i, name] of FILM.names.entries()) {
      for (const { picture } of formsOf({ ...NOTHING, shot: i })) {
        const around = picture.lines.filter(({ key }) => key.startsWith("can start"));
        const starts = picture.areas.filter(({ set }) => "start" in set);
        expect([around.length, starts.length], name).toEqual(name === "try" ? [10, 10] : [0, 0]);
      }
    }
  });

  it("has the same areas before and after a click, and none is pressed before", () => {
    const areas = (p: DoorParams) => model(p).drawing.areas.map(({ key }) => key);
    expect(areas(at("try"))).toEqual(areas(at("try", { start: 3, check: 2 })));
    expect(model(at("try")).drawing.areas.filter(({ pressed }) => pressed)).toEqual([]);
    const one = model(at("try", { start: 2 })).drawing.areas.filter(({ pressed }) => pressed);
    expect(one.map(({ set }) => set)).toEqual([{ start: 2 }]);
    // With only a check, the start stays the one of the story.
    expect(model(at("try", { check: 2 })).own.night).toEqual(
      nightOf({ north: 2, south: 2 }, "read"),
    );
    for (const [i, start] of STARTS.entries()) {
      expect(model(at("try", { start: i + 1 })).own.night).toEqual(nightOf(start, "own"));
    }
  });

  it("has a frame around the rows that Ben compares, with the right word for each one", () => {
    for (const [shot, doors] of [
      ["one row", ["south"]],
      ["ask stops", ["south"]],
      ["both rows", ["north", "south"]],
      ["refused", ["north", "south"]],
      ["ask both", []],
      ["Ben writes", []],
      ["looks again", []],
    ] as const) {
      for (const { picture } of formsOf(at(shot))) {
        const points = picture.lines.find(({ key }) => key === "frame")?.points;
        expect(points !== undefined, shot).toBe(doors.length > 0);
        const [xs, ys] = [(points ?? []).map(([x]) => x), (points ?? []).map(([, y]) => y)];
        const frame = {
          left: Math.min(...xs),
          right: Math.max(...xs),
          top: Math.min(...ys),
          bottom: Math.max(...ys),
        };
        const inFrame = labelsOf(picture)
          .filter((text) => lettersOf(text).every((corner) => isIn(corner, frame)))
          .map(({ key }) => key.replace(/ (before|after)$/, ""));
        expect([...inFrame].sort(), shot).toEqual(
          doors.flatMap((door) => [`check ${door}`, `now ${door}`, `saw ${door}`, door]).sort(),
        );
        const words = labelsOf(picture).filter(({ key }) => key.startsWith("check "));
        expect(words.map(({ key }) => key)).toEqual(doors.map((door) => `check ${door}`));
        for (const door of doors) {
          const isTheSame = numberOf(picture, `saw ${door}`) === numberOf(picture, `now ${door}`);
          expect(textOf(picture, `check ${door}`)).toBe(isTheSame ? "same" : "changed");
        }
      }
    }
  });

  it("has a name for each column, and says who looked", () => {
    for (const [shot, names] of [
      ["rule", ["Row", "Now"]],
      ["both look", ["Row", "Both saw", "Now"]],
      ["old four", ["Row", "Both saw", "Now"]],
      ["next night", ["Row", "Ben saw", "Now"]],
      ["try", ["Row", "Ben saw", "Now"]],
    ] as const) {
      for (const { picture } of formsOf(at(shot))) {
        const heads = labelsOf(picture).filter(({ key }) =>
          /^(rows|now|both saw|Ben saw)$/.test(key),
        );
        const inOrder = [...heads].sort((a, b) => a.at[0] - b.at[0]);
        expect(
          inOrder.map(({ key }) => textOf(picture, key)),
          shot,
        ).toEqual(names);
        // Each name of a column stands above its numbers.
        const sum = labelsOf(picture).find(({ key }) => key.startsWith("now all"));
        expect(sum?.at[0]).toBeCloseTo(heads.find(({ key }) => key === "now")?.at[0] ?? 0, 0);
      }
    }
  });

  it("shows no answer before the person has answered", () => {
    for (const { picture } of formsOf(at("ask both"))) {
      expect(numberOf(picture, "now all")).toBe(4);
      expect(surfaceOf(picture, "after Ben")).toBeUndefined();
    }
    for (const { picture } of formsOf(at("ask stops"))) {
      expect(numberOf(picture, "now south")).toBe(2);
    }
    for (const { picture } of formsOf(at("ask again"))) {
      expect(surfaceOf(picture, "after Ben")).toBeUndefined();
      expect(picture.surfaces.some(({ tone }) => tone === "answer")).toBe(false);
    }
  });

  it("has no jump: no part comes or goes at once", () => {
    for (const form of ["drawing", "tall"] as const) {
      expect(jumpsOf((shot) => model({ ...NOTHING, shot })[form], LAST, "lines too")).toEqual([]);
    }
  });

  it("rests with no part half gone, and with no text on another one", () => {
    for (const [i, shot] of FILM.names.entries()) {
      for (const { picture } of formsOf({ ...NOTHING, shot: i })) {
        const parts = [...labelsOf(picture), ...picture.lines, ...picture.surfaces];
        const half = parts.filter(({ strength }) => strength !== 1).map(({ key }) => key);
        expect(half, shot).toEqual([]);
        expect(textsOnTexts(picture), shot).toEqual([]);
      }
    }
  });

  test.prop([params])("keeps everything in the picture, without a double key", (p) => {
    for (const { picture, right } of formsOf(p)) {
      expect(outsideOf(picture, right)).toEqual([]);
      expect(doubleKeys(picture)).toEqual([]);
      expect(textsOnTexts(picture)).toEqual([]);
    }
  });

  it("says in a small line what is not in the caption", () => {
    const said: Readonly<Record<string, string>> = {
      "both write": NOTES.name,
      "three stay": NOTES.ask,
    };
    for (const [i, name] of FILM.names.entries()) {
      for (const { picture } of formsOf({ ...NOTHING, shot: i })) {
        const shown = labelsOf(picture).filter(({ key }) => key.startsWith("note "));
        expect(shown.map(({ key }) => textOf(picture, key))).toEqual(
          said[name] === undefined ? [] : [said[name]],
        );
      }
    }
  });
});

describe("the questions", () => {
  /** The caption after an answer to a question. */
  const replyTo = (key: Question, answer: number): string => {
    const asked = Array.from({ length: Math.ceil(scene.duration * 4) }, (_, i) => i / 4)
      .map((t) => scene.frame(t, {}).question)
      .find((question) => question?.key === key);
    return scene.frame(asked?.resumeAt ?? 0, answer === 0 ? {} : { [key]: answer }).caption;
  };

  it("have a reply to each answer, and one if nobody answers", () => {
    expect([1, 2, 0].map((answer) => replyTo("both", answer))).toEqual([
      "Right: only 2 will stay.",
      "No: only 2 will stay.",
      "Only 2 will stay.",
    ]);
    expect(all(byHand([2, 2], "own").end)).toBe(2);
    expect([2, 1, 0].map((answer) => replyTo("stops", answer))).toEqual([
      "Right: nobody changed south.",
      "No: nobody changed south.",
      "No: nobody changed south.",
    ]);
    expect(byHand([2, 2], "own").looks).toHaveLength(1);
    expect([2, 1, 0].map((answer) => replyTo("again", answer))).toEqual([
      "Right: only 2 would stay.",
      "No: only 2 would stay.",
      "No: only 2 would stay.",
    ]);
    expect(byHand([2, 2], "read").benGoes).toBe(false);
  });

  it("can be answered with a click on a pill", () => {
    for (const key of QUESTIONS) {
      for (const { picture } of formsOf(at(`ask ${key}`))) {
        expect(picture.areas.map(({ label, set }) => [label, set])).toEqual(
          ANSWERS[key].map((label, i) => [label, { [key]: i + 1 }]),
        );
      }
    }
  });
});

describe("the captions", () => {
  it("stand at the shot that shows what they say", () => {
    const said: Readonly<Record<string, string>> = {
      "The north door has 2 guards.": "north",
      "The south door has 2 guards too.": "south",
      "Here both meet: 4 guards in all.": "four",
      "Each place has its own sum.": "sums",
      "The rule: at least 3 in all.": "rule",
      "Ada and Ben look at the same time.": "both look",
      "Ada may send one home: 3 stay.": "Ada plans",
      "Ben may send one home: 3 stay.": "Ben plans",
      "Only 2 will stay.": "Ada is first",
      "Now only 2 stay: the rule breaks.": "both write",
      "Each change alone was good.": "each alone",
      "When Ben wrote, it was 3, not 4.": "old four",
      "The same night again.": "next night",
      "Now the database checks writes.": "next night",
      "Ada writes: 1 at the north door.": "Ada writes",
      "It checks only the row Ben writes.": "one row",
      "No: nobody changed south.": "not stopped",
      "So Ben writes, and only 2 stay.": "Ben writes",
      "Back: Ben has not written yet.": "back",
      "Now it checks both rows Ben read.": "both rows",
      "North has changed. Ben must stop.": "refused",
      "Ben looks again: 3 in all.": "looks again",
      "No: only 2 would stay.": "only two",
      "So 3 stay, and the rule holds.": "three stay",
      "Choose a start place and a check.": "try",
    };
    const seen = restsOf(scene);
    for (const [words, shot] of Object.entries(said)) {
      expect(seen.get(words), words).toBe(shotOf(shot));
    }
  });

  it("do not speak about a check before its frame is there", () => {
    for (let t = 0; t < scene.duration; t += 0.1) {
      const { caption, params } = scene.frame(t, {});
      const { frame, wide } = FILM.at(params.shot ?? 0);
      if (caption === "The same night again.") {
        expect(frame).toBe(0);
      }
      if (caption === "Back: Ben has not written yet.") {
        expect(wide).toBe(0);
      }
      if (caption === "Now it checks both rows Ben read.") {
        expect(params.shot).toBeGreaterThanOrEqual(shotOf("back"));
      }
      if (caption === "North has changed. Ben must stop.") {
        expect([frame, wide]).toEqual([1, 1]);
      }
    }
  });

  test.prop([fc.nat(STARTS.length - 1), fc.nat(CHECKS.length - 1)])(
    "say what happens after the choice of the person",
    (i, k) => {
      const { caption } = scene.frame(scene.duration, { start: i + 1, check: k + 1 });
      const start = pairOf(STARTS[i] ?? { north: 0, south: 0 });
      const { looks, benGoes, end } = byHand(start, CHECKS[k] ?? "own");
      const stay = all(end);
      if (all(start) === 3) {
        expect(caption).toBe("3 in all: nobody may go home.");
      } else if (stay < 3) {
        expect(caption).toBe(`Two go home, and only ${stay} stay.`);
      } else if (looks.length === 1) {
        expect(caption).toBe(`Two go home, and ${stay} stay: all good.`);
      } else {
        expect(caption).toBe(
          benGoes ? "Ben looks again. One more goes." : `Ben looks again and stops. ${stay} stay.`,
        );
      }
    },
  );
});
