import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Drawing, inkOn, wordsOf } from "../../math/drawing";
import { expectClose } from "../../test/approx";
import { between } from "../../test/arbitraries";
import {
  boxOf,
  doubleKeys,
  flashesIn,
  labelsOf,
  outsideOf,
  strengthOf,
  textOf,
} from "../../test/picture";
import { GUESSES, lightOf, model, type NeverParams, PICKS, type Tone } from "./math";
import { scene } from "./scene";

/** The data of the scene, written one more time. */
const PILOTS = ["10 Ada", "20 Bo", "30 Chen", "40 Dara", "50 Eli"];
const FLIES = ["10 OS1 Mon", "10 OS2 Fri", "20 LM7 Mon", "40 OS1 Fri", "50 KV3 Tue", "50 KV4 Fri"];
const CODE = "OS1";

const partOf = (row: string, n: number): string => row.split(" ")[n] ?? "";
const without = (pick: number): readonly string[] => FLIES.filter((_, j) => j !== pick - 1);

/** The two questions in a second way: from the flights of one pilot, and not from the two tables. */
const codesOf = (pilot: string, flies: readonly string[]): readonly string[] =>
  flies.filter((row) => partOf(row, 0) === partOf(pilot, 0)).map((row) => partOf(row, 1));
const namesWith = (test: (codes: readonly string[]) => boolean, flies: readonly string[]) =>
  PILOTS.filter((pilot) => test(codesOf(pilot, flies))).map((pilot) => partOf(pilot, 1));
const never = (flies: readonly string[]) => namesWith((codes) => !codes.includes(CODE), flies);
const other = (flies: readonly string[]) =>
  namesWith((c) => c.some((code) => code !== CODE), flies);

const START: NeverParams = {
  guess: 0,
  filter: 0,
  together: 0,
  keep: 0,
  wrong: 0,
  right: 0,
  light: lightOf("all"),
  open: 0,
  pick: 0,
};
const OPEN: NeverParams = { ...START, together: 1, keep: 1, wrong: 1, right: 1, open: 1 };

const pick = fc.nat(PICKS);
/** Each moment of the scene, with each choice of the person. */
const moment: fc.Arbitrary<NeverParams> = fc
  .record({ t: between(0, scene.duration), pick })
  .map(({ t, ...choice }) => scene.frame(t, choice).params as NeverParams);

type Picture = Drawing<Tone>;
const formsOf = (p: NeverParams): readonly Picture[] => [model(p).drawing, model(p).tall];

const pilotIn = (picture: Picture, i: number): string =>
  ["id", "name"].map((name) => textOf(picture, `pilot-${i}-${name}`)).join(" ");
const flightIn = (picture: Picture, j: number): string =>
  ["id", "code", "day"].map((name) => textOf(picture, `flight-${j}-${name}`)).join(" ");
/** The rows that are not taken away. */
const there = (picture: Picture, kind: "pilot" | "flight", rows: readonly string[]) =>
  rows.filter((_, n) => strengthOf(picture, `${kind}-${n}`) > 0.5);
const answers = (picture: Picture) =>
  ["wrong", "right"].map((key) => textOf(picture, `${key}-names`));

describe("the two questions", () => {
  it("have different answers here, and each one has a pilot that the other one has not", () => {
    expect(never(FLIES)).toEqual(["Bo", "Chen", "Eli"]);
    expect(other(FLIES)).toEqual(["Ada", "Bo", "Eli"]);
    const { wrong, lost, answer, filter, code } = model(START);
    expect([wrong, lost]).toEqual(["Ada", "Chen"]);
    expect([answer, filter, code]).toEqual([
      never(FLIES).join(", "),
      other(FLIES).join(", "),
      CODE,
    ]);
  });

  test.prop([pick])("have the names that the picture shows, after each change", (taken) => {
    const flies = without(taken);
    for (const picture of formsOf({ ...OPEN, pick: taken })) {
      expect(answers(picture)).toEqual([other(flies).join(", "), never(flies).join(", ")]);
      expect(textOf(picture, "wrong-question")).toBe(`The filter “not ${CODE}” finds`);
      expect(textOf(picture, "right-question")).toBe(`Never flew ${CODE}`);
      // The rows of the right answer are the pilots who stay.
      expect(there(picture, "pilot", PILOTS).map((row) => partOf(row, 1))).toEqual(never(flies));
      expect(there(picture, "flight", FLIES)).toEqual(flies);
    }
  });

  it("are the same for the filter with and without a flight of the code", () => {
    // The filter throws away the rows that can prove something.
    const some = FLIES.flatMap((row, j) => (partOf(row, 1) === CODE ? [j + 1] : []));
    expect(some.length).toBeGreaterThan(1);
    for (const taken of some) {
      const [before, after] = [0, taken].map((n) => answers(model({ ...OPEN, pick: n }).drawing));
      expect(after?.[0]).toBe(before?.[0]);
      expect(after?.[1]).not.toBe(before?.[1]);
    }
  });
});

describe("the rows", () => {
  it("are the rows of the two tables", () => {
    for (const together of [0, 1]) {
      for (const picture of formsOf({ ...START, together })) {
        expect(PILOTS.map((_, i) => pilotIn(picture, i))).toEqual(PILOTS);
        expect(FLIES.map((_, j) => flightIn(picture, j))).toEqual(FLIES);
      }
    }
  });

  it("of the flights stand below each other first, and then each one beside its pilot", () => {
    for (const picture of formsOf(START)) {
      const boxes = FLIES.map((_, j) => boxOf(picture, `flight-${j}`));
      for (const [j, box] of boxes.entries()) {
        expectClose(box.left + 100, (boxes[0]?.left ?? 0) + 100);
        expect(box.top).toBeGreaterThanOrEqual(boxes[j - 1]?.bottom ?? Number.NEGATIVE_INFINITY);
      }
    }
    for (const picture of formsOf({ ...START, together: 1 })) {
      const ends = PILOTS.map((_, i) => boxOf(picture, `pilot-${i}`).right);
      for (const [j, row] of FLIES.entries()) {
        const i = PILOTS.findIndex((pilot) => partOf(pilot, 0) === partOf(row, 0));
        const [box, line] = [boxOf(picture, `flight-${j}`), boxOf(picture, `pilot-${i}`)];
        expectClose(box.top + 100, line.top + 100);
        expectClose(box.bottom + 100, line.bottom + 100);
        // The flights of one pilot stand in their order, without a flight on another one.
        expect(box.left).toBeGreaterThan(ends[i] ?? 0);
        ends[i] = box.right;
      }
    }
  });

  test.prop([between(0, 1)])("never lie on each other on their way", (together) => {
    for (const picture of formsOf({ ...START, together })) {
      const boxes = [
        ...PILOTS.map((_, i) => boxOf(picture, `pilot-${i}`)),
        ...FLIES.map((_, j) => boxOf(picture, `flight-${j}`)),
      ];
      const hit = boxes.flatMap((a, n) =>
        boxes
          .slice(n + 1)
          .filter(
            (b) =>
              Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.01 &&
              Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.01,
          ),
      );
      expect(hit).toEqual([]);
    }
  });

  it("say in words that a pilot has no flight, at the line of this pilot", () => {
    const alone = PILOTS.filter((pilot) => codesOf(pilot, FLIES).length === 0);
    expect(alone).toEqual(["30 Chen"]);
    for (const picture of formsOf({ ...START, together: 1 })) {
      const words = labelsOf(picture).filter((label) => wordsOf(label) === "no flight");
      expect(words.map(({ key }) => key)).toEqual(["none-2-none"]);
      const [x = 0, y = 0] = words[0]?.at ?? [];
      const [line, flight] = [boxOf(picture, "pilot-2"), boxOf(picture, "flight-0")];
      expect(y).toBeGreaterThan(line.top);
      expect(y).toBeLessThan(line.bottom);
      expect(x).toBeGreaterThan(flight.left);
      expect(x).toBeLessThan(flight.right);
      expect(pilotIn(picture, 2)).toBe("30 Chen");
      // The words have no tile, because the table has no such row.
      expect(picture.surfaces.filter(({ key }) => key.startsWith("none"))).toEqual([]);
    }
    // It comes only after the last flight has left this place.
    for (const picture of formsOf({ ...START, together: 0.85 })) {
      expect(labelsOf(picture).filter(({ key }) => key.startsWith("none"))).toEqual([]);
    }
  });

  it("with the code go away one after the other when the filter runs", () => {
    const left = [0, 0.4, 1].map((filter) =>
      there(model({ ...START, filter }).drawing, "flight", FLIES),
    );
    expect(left).toEqual([FLIES, FLIES.slice(1), FLIES.filter((row) => partOf(row, 1) !== CODE)]);
  });

  test.prop([between(0, 1)])(
    "get their light from the filter, one row after the other",
    (filter) => {
      for (const picture of formsOf({ ...START, light: lightOf("waiting"), filter })) {
        const rows = FLIES.map((row, j) => {
          const { light = 0 } = picture.surfaces.find(({ key }) => key === `flight-${j}`) ?? {};
          const strength = strengthOf(picture, `flight-${j}`);
          const waits = light === 0 && strength === 1;
          const done = partOf(row, 1) === CODE ? strength === 0 : light === 1 && strength === 1;
          return done ? "done" : waits ? "waits" : "now";
        });
        // All rows before the row of this moment are done, and all rows after it wait.
        expect(rows.join(" ")).toMatch(/^(done ?)*(now ?)?(waits ?)*$/);
      }
    },
  );
});

describe("the names of the two tables", () => {
  test.prop([between(0, 1)])("stand above the left end of their rows", (together) => {
    for (const picture of formsOf({ ...START, together })) {
      const heads = [
        ["table-pilot", "pilot", "pilot-0"],
        ["table-flies", "flies", "flight-0"],
      ] as const;
      for (const [key, words, row] of heads) {
        const head = labelsOf(picture).find((label) => label.key === key);
        const box = boxOf(picture, row);
        expect(head === undefined ? "" : wordsOf(head)).toBe(words);
        // A large letter starts a little to the left, so that it looks straight.
        expect(Math.abs((head?.at[0] ?? 0) - box.left)).toBeLessThan(0.2);
        expect(head?.at[1]).toBeLessThan(boxOf(picture, "pilot-0").top);
      }
    }
  });
});

describe("a pilot", () => {
  test.prop([pick])("did or never did: each one is in one of the two groups", (taken) => {
    for (const picture of formsOf({ ...OPEN, pick: taken })) {
      const did = PILOTS.filter((pilot) => codesOf(pilot, without(taken)).includes(CODE));
      const stay = there(picture, "pilot", PILOTS);
      expect([...did, ...stay].sort()).toEqual(PILOTS);
    }
  });
});

describe("a click", () => {
  test.prop([pick])("takes a flight away, and brings it back", (taken) => {
    for (const picture of formsOf({ ...OPEN, pick: taken })) {
      expect(picture.areas.map(({ label, pressed, set }) => [label, pressed, set])).toEqual(
        FLIES.map((row, j) => [
          `Take away the flight ${row}`,
          j === taken - 1,
          { pick: j === taken - 1 ? 0 : j + 1 },
        ]),
      );
      // The place for the click is the flight that the label names.
      for (const [j, { corners }] of picture.areas.entries()) {
        const there = picture.surfaces.some(({ key }) => key === `flight-${j}`);
        const box = boxOf(picture, there ? `flight-${j}` : `flight-${j}-empty`);
        const [across, down] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
        expectClose(Math.min(...across) + 100, box.left + 100);
        expectClose(Math.max(...across) + 100, box.right + 100);
        expectClose(Math.min(...down) + 100, box.top + 100);
        expectClose(Math.max(...down) + 100, box.bottom + 100);
      }
    }
  });

  it("has a place only in the last step", () => {
    for (const p of [START, { ...OPEN, open: 0 }]) {
      // A choice of the last step changes nothing in the other steps.
      expect(formsOf({ ...p, pick: 1 })).toEqual(formsOf(p));
      expect(formsOf(p).flatMap(({ areas }) => areas)).toEqual([]);
    }
  });
});

describe("the picture", () => {
  test.prop([moment])("stays inside of its edges in both forms", (p) => {
    const { drawing, tall } = model(p);
    expect(outsideOf(drawing, 800 / 9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
  });

  test.prop([moment])("shows the same story in both forms", (p) => {
    const [wide, tall] = formsOf(p).map((picture) => ({
      surfaces: picture.surfaces.map(({ key, light, strength }) => [key, light, strength]),
      labels: picture.labels.map(({ key, parts }) => [key, parts]),
      areas: picture.areas.map(({ label, pressed, set }) => [label, pressed, set]),
    }));
    expect(tall).toEqual(wide);
  });

  test.prop([moment])("has one name for each part", (p) => {
    for (const picture of formsOf(p)) {
      expect(doubleKeys(picture)).toEqual([]);
    }
  });

  test.prop([moment])("has dark words on a bright row, and light words on a quiet row", (p) => {
    for (const picture of formsOf(p)) {
      const keys = new Set(picture.surfaces.map(({ key }) => key));
      const whole = picture.surfaces.filter(
        ({ key }) => !key.endsWith("-empty") && !keys.has(`${key}-empty`),
      );
      for (const { key, light } of whole) {
        for (const { parts } of picture.labels.filter((text) => text.key.startsWith(`${key}-`))) {
          expect(parts.map(({ tone }) => tone)).toEqual([inkOn(light)]);
        }
      }
    }
  });

  test.prop([moment])("has cream only for the right names", (p) => {
    for (const picture of formsOf(p)) {
      const cream = [...picture.surfaces, ...labelsOf(picture)]
        .filter((part) => JSON.stringify(part).includes('"answer"'))
        .map(({ key }) => key);
      expect(cream).toEqual(p.right > 0 ? ["right-names"] : []);
    }
  });

  test.prop([moment, moment])("depends only on the parameters", (p, second) => {
    const before = JSON.stringify(model(p));
    model(second);
    expect(JSON.stringify(model({ ...p }))).toBe(before);
  });
});

describe("the steps", () => {
  // The scene for a person who changes nothing, twenty times in each second.
  const RATE = 20;
  const moments = Array.from({ length: Math.floor(scene.duration * RATE) }, (_, i) => {
    const { params, caption } = scene.frame(i / RATE, {});
    return { caption, forms: formsOf(params as NeverParams) };
  });
  const last = (words: string): readonly Picture[] => {
    const found = moments.findLast(({ caption }) => caption.includes(words));
    expect(found, words).toBeDefined();
    return found?.forms ?? [];
  };

  it("light what the words name", () => {
    const with1 = (code: string) => FLIES.filter((row) => partOf(row, 1) === code);
    const notCode = FLIES.filter((row) => partOf(row, 1) !== CODE);
    const did = PILOTS.filter((pilot) => codesOf(pilot, FLIES).includes(CODE));
    const pilots = (names: readonly string[]) => PILOTS.filter((p) => names.includes(partOf(p, 1)));
    const cases: readonly [string, readonly string[], readonly string[]][] = [
      ["Here are 5 pilots and 6 flights.", PILOTS, FLIES],
      [`Which pilots never flew ${CODE}?`, PILOTS, FLIES],
      ["Let us see.", PILOTS, FLIES],
      ["A first try: a filter on the flights.", PILOTS, FLIES],
      [`Keep each row that is not ${CODE}.`, [], notCode],
      [`It finds ${other(FLIES).join(", ")}.`, pilots(other(FLIES)), notCode],
      ["But is this the right answer?", PILOTS, FLIES],
      ["Put each flight beside its pilot.", PILOTS, FLIES],
      [`Ada has a row with ${CODE}, too.`, pilots(["Ada"]), FLIES.slice(0, 2)],
      // At the end of these words, the row that the filter kept is bright.
      ["The filter saw each row alone.", pilots(["Ada"]), ["10 OS2 Fri"]],
      ["And Chen has no flight at all.", pilots(["Chen"]), []],
      ["So the filter could not find Chen.", pilots(["Chen"]), []],
      ["One row can prove “did”.", [], with1(CODE)],
      ["No single row can prove “never”.", [], notCode],
      ["So first find the pilots who did.", did, with1(CODE)],
      ["Then keep all others.", pilots(never(FLIES)), []],
      [`${never(FLIES).join(", ")} never flew ${CODE}.`, pilots(never(FLIES)), []],
      [`Chen too: no row says ${CODE}.`, pilots(never(FLIES)), []],
      ["Which flights change “never”?", pilots(never(FLIES)), FLIES],
      ["Click on a flight to take it away.", pilots(never(FLIES)), FLIES],
    ];
    // No words of the scene are missing here.
    expect(cases.map(([words]) => words)).toEqual([
      ...new Set(moments.map(({ caption }) => caption)),
    ]);
    for (const [words, some, flights] of cases) {
      for (const picture of last(words)) {
        const bright = (kind: "pilot" | "flight", rows: readonly string[]) =>
          rows.filter((_, n) =>
            picture.surfaces.some(
              ({ key, light, strength }) => key === `${kind}-${n}` && light > 0.5 && strength > 0.5,
            ),
          );
        expect([words, bright("pilot", PILOTS), bright("flight", FLIES)]).toEqual([
          words,
          some,
          flights,
        ]);
      }
    }
    // The filter found one row of Ada, and the other row has the code.
    expect(
      codesOf("10 Ada", FLIES)
        .map((code) => code === CODE)
        .sort(),
    ).toEqual([false, true]);
  });

  it("show the two rows of a pilot one after the other, as the filter saw them", () => {
    const rows = moments
      .filter(({ caption }) => caption === "The filter saw each row alone.")
      .map(({ forms: [wide] }) =>
        FLIES.filter((_, j) =>
          wide?.surfaces.some(({ key, light }) => key === `flight-${j}` && light > 0.99),
        ).join(", "),
      );
    expect([...new Set(rows)].filter((row) => row !== "")).toEqual([
      "10 OS1 Mon, 10 OS2 Fri",
      "10 OS1 Mon",
      "10 OS2 Fri",
    ]);
  });

  it("have a place for each flight at the start of the last step", () => {
    const { start = 0 } = scene.steps.at(-1) ?? {};
    const { params, controls } = scene.frame(start, {});
    expect(controls).toEqual(["pick"]);
    expect(formsOf(params as NeverParams).map(({ areas }) => areas.length)).toEqual([
      FLIES.length,
      FLIES.length,
    ]);
  });

  it("make the names of the filter quiet when the right names come", () => {
    const paintOf = (words: string) =>
      last(words).map(
        ({ labels }) => labels.find(({ key }) => key === "wrong-names")?.parts[0]?.tone,
      );
    const paint = (k: number) => ({ from: "text", to: "muted", k });
    expect(paintOf("Then keep all others.")).toEqual([paint(0), paint(0)]);
    expect(paintOf("never flew")).toEqual([paint(1), paint(1)]);
  });

  it("show an answer only after the words that give it", () => {
    const first = (key: string) =>
      moments.find(({ forms: [wide] }) => (wide?.labels ?? []).some((label) => label.key === key))
        ?.caption;
    expect(first("wrong-names")).toBe(`It finds ${other(FLIES).join(", ")}.`);
    expect(first("right-names")).toBe(`${never(FLIES).join(", ")} never flew ${CODE}.`);
  });

  it("answer each guess", () => {
    const right = never(FLIES).join(", ");
    const after = (scene.steps[0]?.end ?? 0) - 0.5;
    expect(scene.frame(after, {}).caption).toBe("Let us see.");
    expect(GUESSES).toContain(right);
    // The usual error, and the right names without the pilot who has no flight.
    expect(GUESSES).toContain(other(FLIES).join(", "));
    expect(GUESSES).toContain(
      never(FLIES)
        .filter((name) => name !== "Chen")
        .join(", "),
    );
    GUESSES.forEach((names, n) => {
      const reply = scene.frame(after, { guess: n + 1 }).caption;
      expect(reply).toBe(
        names === right ? "Yes. Now let a query find them." : "Not quite. Let us see why.",
      );
    });
  });

  it("say what each change does to the right answer", () => {
    const replies = [0, ...FLIES.keys()].map((_, taken) => {
      const more = never(without(taken)).filter((name) => !never(FLIES).includes(name));
      const { caption } = scene.frame(scene.duration - 0.1, { pick: taken });
      expect(caption).toBe(
        taken === 0
          ? "Click on a flight to take it away."
          : more.length === 0
            ? `Never: still ${never(without(taken)).join(", ")}.`
            : `Now ${more.join(", ")} never flew ${CODE}.`,
      );
      return more.length;
    });
    // One flight can change the answer, and another one cannot.
    expect(new Set(replies.slice(1))).toEqual(new Set([0, 1]));
  });

  it("never let a part flash", () => {
    const flashes = [0, 1].flatMap((form) =>
      flashesIn(
        moments.map(({ forms }) => forms[form] as Picture),
        RATE / 2,
      ),
    );
    expect(flashes).toEqual([]);
  });
});
