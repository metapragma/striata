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
import { CHANGES, GUESSES, lightOf, model, type SameParams, type Tone } from "./math";
import { scene } from "./scene";

/** The data of the scene, written one more time. */
const PILOTS = ["10 Ada Oslo", "20 Bo Lima", "40 Dara Oslo", "50 Eli Kyiv"];
const FLIES = ["10 OS1 Mon", "10 OS2 Fri", "20 LM7 Mon", "40 OS1 Fri", "50 KV3 Tue", "50 KV4 Fri"];
/** For each flight, the day after a click on it. */
const OTHER = ["Tue", "Mon", "Fri", "Tue", "Fri", "Mon"];
const NONE = "no flight";

const partOf = (row: string, n: number): string => row.split(" ")[n] ?? "";
const fliesAfter = (change: number): readonly string[] =>
  FLIES.map((row, j) => (j === change - 1 ? row.replace(/\w+$/, OTHER[j] ?? "") : row));

/**
 * The results in a second way, from the definition. An inner join is the pairs with
 * equal ids. A left join also has each pilot who is in none of these pairs.
 */
const inner = (pilots: readonly string[], flies: readonly string[]): readonly string[] =>
  pilots.flatMap((a) =>
    flies.flatMap((b) => (partOf(a, 0) === partOf(b, 0) ? [`${a} | ${b}`] : [])),
  );
function left(pilots: readonly string[], flies: readonly string[]): readonly string[] {
  const pairs = inner(pilots, flies);
  const alone = pilots.filter((a) => !pairs.some((pair) => pair.startsWith(`${a} |`)));
  return [...pairs, ...alone.map((a) => `${a} | ${NONE}`)];
}
const oslo = (rows: readonly string[]) => rows.filter((row) => row.includes("Oslo"));
const friday = (rows: readonly string[]) => rows.filter((row) => row.endsWith("Fri"));

const START: SameParams = {
  guess: 0,
  pairs: 0,
  joined: 0,
  osloFirst: 0,
  osloLast: 0,
  fridayFirst: 0,
  fridayLast: 0,
  left: 0,
  friday: 0,
  late: 0,
  early: 0,
  light: lightOf("all"),
  open: 0,
  change: 0,
};
const DONE: SameParams = { ...START, pairs: 1, joined: 1 };
const BOTH: SameParams = { ...DONE, left: 1, late: 1, early: 1 };
const OPEN: SameParams = { ...BOTH, friday: 1, fridayFirst: 1, open: 1 };

const change = fc.nat(CHANGES);
/** Each moment of the scene, with each choice of the person. */
const moment: fc.Arbitrary<SameParams> = fc
  .record({ t: between(0, scene.duration), change })
  .map(({ t, ...choice }) => scene.frame(t, choice).params as SameParams);

type Picture = Drawing<Tone>;
const formsOf = (p: SameParams): readonly Picture[] => [model(p).drawing, model(p).tall];

/** The words of a pilot at the side, and of a flight at the upper side. */
const pilotIn = (picture: Picture, i: number): string =>
  ["id", "name", "base"].map((name) => textOf(picture, `pilot-${i}-${name}`)).join(" ");
const flightIn = (picture: Picture, j: number): string =>
  ["id", "code", "day"].map((name) => textOf(picture, `flight-${j}-${name}`)).join(" ");

/** The rows that the picture shows: a pilot and a flight, or a pilot and no flight. */
function rowsIn(picture: Picture): readonly string[] {
  return picture.surfaces.flatMap(({ key, strength }) => {
    const [, i = "", j = ""] = /^(?:pair-(\d)-(\d)|none-(\d))-left$/.exec(key) ?? [];
    const [, alone = ""] = /^none-(\d)-left$/.exec(key) ?? [];
    if (strength < 0.5 || (i === "" && alone === "")) {
      return [];
    }
    const row = Number(i === "" ? alone : i);
    // The half at the left side says the name of its pilot, and the other half the code of its flight.
    expect(textOf(picture, `${key}-name`)).toBe(partOf(pilotIn(picture, row), 1));
    if (i === "") {
      expect(textOf(picture, `none-${row}-top-code`)).toBe("none");
      return [`${pilotIn(picture, row)} | ${NONE}`];
    }
    const flight = flightIn(picture, Number(j));
    expect(textOf(picture, `pair-${i}-${j}-top-code`)).toBe(partOf(flight, 1));
    return [`${pilotIn(picture, row)} | ${flight}`];
  });
}
const sorted = (rows: readonly string[]): readonly string[] => [...rows].sort();

describe("a query", () => {
  const cases: readonly [string, Partial<SameParams>, readonly string[]][] = [
    ["all pairs", { joined: 0 }, PILOTS.flatMap((a) => FLIES.map((b) => `${a} | ${b}`))],
    ["the join", {}, inner(PILOTS, FLIES)],
    ["the join, then Oslo", { osloLast: 1 }, oslo(inner(PILOTS, FLIES))],
    ["Oslo, then the join", { osloFirst: 1 }, inner(oslo(PILOTS), FLIES)],
    ["the left join", { left: 1 }, left(PILOTS, FLIES)],
    ["the left join, then Oslo", { left: 1, osloLast: 1 }, oslo(left(PILOTS, FLIES))],
    ["Oslo, then the left join", { left: 1, osloFirst: 1 }, left(oslo(PILOTS), FLIES)],
    ["the left join, then Friday", { left: 1, fridayLast: 1 }, friday(left(PILOTS, FLIES))],
    ["Friday, then the left join", { left: 1, fridayFirst: 1 }, left(PILOTS, friday(FLIES))],
  ];
  it.each(cases)("shows the rows of %s", (_, params, rows) => {
    for (const picture of formsOf({ ...DONE, ...params })) {
      expect(sorted(rowsIn(picture))).toEqual(sorted(rows));
    }
  });

  it("with a filter on the pilots has the same rows in both orders", () => {
    for (const kind of [0, 1]) {
      const [last, first] = [{ osloLast: 1 }, { osloFirst: 1 }].map((order) =>
        formsOf({ ...DONE, left: kind, ...order }).map(rowsIn),
      );
      expect(first).toEqual(last);
    }
  });

  it("has the numbers of the filter Oslo, too", () => {
    const [late, early] = [oslo(left(PILOTS, FLIES)), left(oslo(PILOTS), FLIES)];
    for (const picture of formsOf({ ...BOTH, osloFirst: 1 })) {
      expect([0, 1].map((n) => textOf(picture, `result-${n}-order`))).toEqual([
        "Oslo last",
        "Oslo first",
      ]);
      expect(["rows", "pairs"].map((part) => textOf(picture, `result-0-${part}`))).toEqual([
        `${late.length}`,
        `rows, ${PILOTS.length * FLIES.length} pairs tested`,
      ]);
      expect(["rows", "pairs"].map((part) => textOf(picture, `result-1-${part}`))).toEqual([
        `${early.length}`,
        `rows, ${oslo(PILOTS).length * FLIES.length} pairs tested`,
      ]);
    }
  });

  test.prop([change])("has the number of its rows and of its pairs", (moved) => {
    const flies = fliesAfter(moved);
    const [late, early] = [friday(left(PILOTS, flies)), left(PILOTS, friday(flies))];
    for (const picture of formsOf({ ...OPEN, change: moved })) {
      expect(sorted(rowsIn(picture))).toEqual(sorted(early));
      expect([textOf(picture, "result-0-rows"), textOf(picture, "result-1-rows")]).toEqual([
        `${late.length}`,
        `${early.length}`,
      ]);
      expect([textOf(picture, "result-0-pairs"), textOf(picture, "result-1-pairs")]).toEqual([
        `rows, ${PILOTS.length * flies.length} pairs tested`,
        `rows, ${PILOTS.length * friday(flies).length} pairs tested`,
      ]);
      expect(textOf(picture, "result-0-order")).toBe("Friday last");
      expect(textOf(picture, "result-1-order")).toBe("Friday first");
    }
  });

  it("keeps a code and a day as a key after each change", () => {
    for (const moved of [0, ...FLIES.keys()].map((_, n) => n)) {
      expect(new Set(fliesAfter(moved).map((row) => row.slice(3))).size).toBe(FLIES.length);
    }
  });
});

describe("a place", () => {
  it("is where its pilot and its flight meet", () => {
    for (const picture of formsOf({ ...DONE, joined: 0, left: 1 })) {
      expect(["no", "flight"].map((word) => textOf(picture, `none-${word}`)).join(" ")).toBe(NONE);
      for (const i of PILOTS.keys()) {
        const columns = FLIES.map((_, j) => [`flight-${j}`, `pair-${i}-${j}`] as const);
        for (const [head, place] of [...columns, ["none", `none-${i}`] as const]) {
          // A place that is empty now has the same box.
          const halves = ["left", "top"].map((half) => {
            const key = `${place}-${half}`;
            const there = picture.surfaces.some((surface) => surface.key === key);
            return boxOf(picture, there ? key : `${key}-empty`);
          });
          const [side, upper] = [boxOf(picture, `pilot-${i}`), boxOf(picture, head)];
          expectClose(Math.min(...halves.map((box) => box.left)) + 100, upper.left + 100);
          expectClose(Math.max(...halves.map((box) => box.right)) + 100, upper.right + 100);
          expectClose(Math.min(...halves.map((box) => box.top)) + 100, side.top + 100);
          expectClose(Math.max(...halves.map((box) => box.bottom)) + 100, side.bottom + 100);
        }
      }
    }
  });

  it("stays empty when a pair is taken away, and never comes when a table lost its row before", () => {
    for (const picture of formsOf({ ...DONE, osloLast: 1 })) {
      expect(strengthOf(picture, "pair-1-2-left-empty")).toBe(1);
      expect(strengthOf(picture, "pilot-1")).toBe(1);
    }
    for (const picture of formsOf({ ...DONE, left: 1, osloFirst: 1 })) {
      expect(strengthOf(picture, "none-0-left-empty")).toBe(1);
      expect(picture.surfaces.filter(({ key }) => /^(pair|none)-[13]-/.test(key))).toEqual([]);
      expect(strengthOf(picture, "pilot-1-empty")).toBe(1);
    }
  });

  test.prop([moment])("without a pair has no words", (p) => {
    for (const picture of formsOf(p)) {
      const empty = labelsOf(picture)
        .filter(({ key }) => /^(pair|none)-\d/.test(key))
        .filter(({ parts }) => parts.some(({ tone }) => tone === "muted"));
      expect(empty).toEqual([]);
    }
  });
});

describe("a click", () => {
  test.prop([change])("moves a flight to another day, and back", (moved) => {
    for (const picture of formsOf({ ...OPEN, change: moved })) {
      const flies = fliesAfter(moved);
      expect(FLIES.map((_, j) => flightIn(picture, j))).toEqual(flies);
      expect(picture.areas.map(({ label, pressed, set }) => [label, pressed, set])).toEqual(
        flies.map((row, j) => [
          `Another day for the flight ${row}`,
          j === moved - 1,
          { change: j === moved - 1 ? 0 : j + 1 },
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
    for (const p of [START, DONE, { ...OPEN, open: 0 }]) {
      // A choice of the last step changes nothing in the other steps.
      expect(formsOf({ ...p, change: 3 })).toEqual(formsOf(p));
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

  test.prop([moment])("has dark words on a bright tile, and light words on a quiet tile", (p) => {
    for (const picture of formsOf(p)) {
      const keys = new Set(picture.surfaces.map(({ key }) => key));
      const whole = picture.surfaces.filter(
        ({ key }) => !key.endsWith("-empty") && !keys.has(`${key}-empty`) && key !== "none",
      );
      for (const { key, light } of whole) {
        for (const { parts } of picture.labels.filter((text) => text.key.startsWith(`${key}-`))) {
          expect(parts.map(({ tone }) => tone)).toEqual([inkOn(light)]);
        }
      }
    }
  });

  test.prop([moment])("has cream only for the rows of the two results", (p) => {
    for (const picture of formsOf(p)) {
      const cream = [...picture.surfaces, ...labelsOf(picture)]
        .filter((part) => JSON.stringify(part).includes('"answer"'))
        .map(({ key }) => key);
      expect(cream).toEqual([
        ...(p.late > 0 ? ["result-0-rows"] : []),
        ...(p.early > 0 ? ["result-1-rows"] : []),
      ]);
    }
  });

  test.prop([moment, moment])("depends only on the parameters", (p, other) => {
    const before = JSON.stringify(model(p));
    model(other);
    expect(JSON.stringify(model({ ...p }))).toBe(before);
  });
});

describe("the steps", () => {
  // The scene for a person who changes nothing, twenty times in each second.
  const RATE = 20;
  const moments = Array.from({ length: Math.floor(scene.duration * RATE) }, (_, i) => {
    const { params, caption } = scene.frame(i / RATE, {});
    const now = params as SameParams;
    return { t: i / RATE, caption, params: now, forms: formsOf(now) };
  });
  const last = (words: string): readonly Picture[] => {
    const found = moments.findLast(({ caption }) => caption.includes(words));
    expect(found, words).toBeDefined();
    return found?.forms ?? [];
  };

  it("say the number of the rows that the picture has at this moment", () => {
    const cases: readonly [words: string, rows: readonly string[]][] = [
      [
        `Join first: make all ${PILOTS.length * FLIES.length} pairs.`,
        PILOTS.flatMap((a) => FLIES.map((b) => `${a} | ${b}`)),
      ],
      [`Keep equal ids: ${inner(PILOTS, FLIES).length} rows.`, inner(PILOTS, FLIES)],
      [`Then keep Oslo: ${oslo(inner(PILOTS, FLIES)).length} rows.`, oslo(inner(PILOTS, FLIES))],
      [
        `So there are only ${oslo(PILOTS).length * FLIES.length} pairs.`,
        oslo(PILOTS).flatMap((a) => FLIES.map((b) => `${a} | ${b}`)),
      ],
      [
        `Keep equal ids: the same ${inner(oslo(PILOTS), FLIES).length} rows.`,
        inner(oslo(PILOTS), FLIES),
      ],
      [`Each pilot has a flight: ${left(PILOTS, FLIES).length} rows.`, left(PILOTS, FLIES)],
      [
        `Oslo last: ${oslo(left(PILOTS, FLIES)).length} rows, as before.`,
        oslo(inner(PILOTS, FLIES)),
      ],
      ["Oslo first: whole lines go away.", []],
      ["The other lines do not change.", oslo(left(PILOTS, FLIES))],
      ["Now another filter: Friday.", left(PILOTS, FLIES)],
      [`Friday last: ${friday(left(PILOTS, FLIES)).length} rows.`, friday(left(PILOTS, FLIES))],
      ["Then the left join, as before.", left(PILOTS, friday(FLIES))],
      ["Bo gets a row with no flight.", left(PILOTS, friday(FLIES))],
      [
        `${left(PILOTS, friday(FLIES)).length} rows, and not ${friday(left(PILOTS, FLIES)).length}.`,
        left(PILOTS, friday(FLIES)),
      ],
    ];
    for (const [words, rows] of cases) {
      for (const picture of last(words)) {
        expect([words, sorted(rowsIn(picture))]).toEqual([words, sorted(rows)]);
      }
    }
    const captions = new Set(moments.map(({ caption }) => caption));
    expect(captions).toContain(`Only ${oslo(PILOTS).length} pilots are from Oslo.`);
    // The flight that the filter took: the only one of this pilot, and on another day.
    const own = FLIES.filter((row) => partOf(row, 0) === "20");
    expect(own).toEqual(["20 LM7 Mon"]);
    expect(captions).toContain("The Monday flight of Bo is gone.");
    // The result of the first order is empty at the place without a flight.
    expect(left(PILOTS, FLIES)).toEqual(inner(PILOTS, FLIES));
  });

  it("do each thing in the order that the words say", () => {
    const pairsIn = (picture: Picture) =>
      picture.surfaces.filter(({ key, strength }) => key.startsWith("pair-") && strength > 0);
    const seen = new Set<string>();
    for (const [n, { t, params, forms }] of moments.entries()) {
      const before = moments[n - 1]?.params ?? START;
      const rises = (key: keyof SameParams) => params[key] > before[key];
      const [wide] = forms as [Picture];
      for (const key of ["osloFirst", "fridayFirst"] as const) {
        if (rises(key)) {
          seen.add(`${key} ${params.left}`);
          expect([t, pairsIn(wide)], key).toEqual([t, []]);
        }
      }
      for (const key of ["osloLast", "fridayLast"] as const) {
        if (rises(key)) {
          seen.add(`${key} ${params.left}`);
          expect([params.pairs, params.joined], key).toEqual([1, 1]);
        }
      }
      // A number comes only after its rows, and never before the person can answer.
      for (const [k, key] of (["late", "early"] as const).entries()) {
        if (rises(key)) {
          expect(textOf(wide, `result-${k}-rows`), `${t}`).toBe(`${rowsIn(wide).length}`);
        }
      }
    }
    expect(seen).toEqual(
      new Set([
        "osloLast 0",
        "osloFirst 0",
        "osloLast 1",
        "osloFirst 1",
        "fridayLast 1",
        "fridayFirst 1",
      ]),
    );
  });

  it("light what the words name", () => {
    const pilots = [...PILOTS.keys()];
    const isOslo = (row: string) => row.includes("Oslo");
    const equal = inner(PILOTS, FLIES);
    const all = PILOTS.flatMap((a) => FLIES.map((b) => `${a} | ${b}`));
    const bo = PILOTS.indexOf("20 Bo Lima");
    const fromOslo = pilots.filter((i) => isOslo(PILOTS[i] ?? ""));
    const flights = [...FLIES.keys()];
    const onFriday = flights.filter((j) => FLIES[j]?.endsWith("Fri"));
    type Case = readonly [string, readonly number[], readonly number[], readonly string[]];
    const cases: readonly Case[] = [
      ["Look at all pairs", pilots, flights, all],
      ["One test", pilots, flights, equal],
      ["The other test", fromOslo, [], all.filter(isOslo)],
      ["pass both tests", [], [], equal.filter(isOslo)],
      ["tested alone", [], [], equal.filter(isOslo)],
      ["reads only the pilot", fromOslo, [], all.filter(isOslo)],
      ["A left join keeps", pilots, flights, all],
      ["Friday last", pilots, flights, friday(equal)],
      ["Bo gets", [bo], [], [`${PILOTS[bo]} | ${NONE}`]],
      ["is about all flights", [bo], [], [`${PILOTS[bo]} | ${NONE}`]],
      ["Friday comes last", pilots, onFriday, left(PILOTS, friday(FLIES))],
      ["Click on a flight", pilots, onFriday, left(PILOTS, friday(FLIES))],
    ];
    for (const [words, some, others, rows] of cases) {
      for (const picture of last(words)) {
        const bright = {
          ...picture,
          surfaces: picture.surfaces.filter((s) => s.light > 0.5 && !s.key.endsWith("-empty")),
        };
        const side = (kind: string, count: number) =>
          Array.from({ length: count }, (_, n) => n).filter((n) =>
            bright.surfaces.some(({ key }) => key === `${kind}-${n}`),
          );
        expect([words, side("pilot", PILOTS.length), side("flight", FLIES.length)]).toEqual([
          words,
          some,
          others,
        ]);
        expect([words, sorted(rowsIn(bright))]).toEqual([words, sorted(rows)]);
        // Both halves of a pair have the same light, but a filter on the pilots reads one half.
        const codes = bright.surfaces.filter(({ key }) => /^pair-.*-top$/.test(key));
        const pairs = rows.filter((row) => !row.endsWith(NONE));
        expect([words, codes.length]).toEqual([
          words,
          words === "reads only the pilot" ? 0 : pairs.length,
        ]);
      }
    }
  });

  it("end with a rule for the left join that is true for these tables", () => {
    const captions = moments.map(({ caption }) => caption);
    const same = (first: readonly string[], last: readonly string[]) =>
      JSON.stringify(sorted(first)) === JSON.stringify(sorted(last));
    expect(captions).toContain("A filter on pilots can go first.");
    expect(same(left(oslo(PILOTS), FLIES), oslo(left(PILOTS, FLIES)))).toBe(true);
    expect(captions).toContain("In a left join, Friday comes last.");
    expect(same(left(PILOTS, friday(FLIES)), friday(left(PILOTS, FLIES)))).toBe(false);
    // In a join, each of the two filters can go first. The scene says it for the pairs.
    expect(same(inner(oslo(PILOTS), FLIES), oslo(inner(PILOTS, FLIES)))).toBe(true);
    expect(same(inner(PILOTS, friday(FLIES)), friday(inner(PILOTS, FLIES)))).toBe(true);
  });

  it("show both numbers only for the filter that the words name", () => {
    for (const [words, filter] of [
      ["The other lines do not change.", "Oslo"],
      ["rows, and not", "Friday"],
    ] as const) {
      const [late, early] =
        filter === "Oslo"
          ? [oslo(left(PILOTS, FLIES)), left(oslo(PILOTS), FLIES)]
          : [friday(left(PILOTS, FLIES)), left(PILOTS, friday(FLIES))];
      for (const picture of last(words)) {
        expect([0, 1].map((n) => textOf(picture, `result-${n}-rows`))).toEqual([
          `${late.length}`,
          `${early.length}`,
        ]);
      }
    }
  });

  it("answer each guess", () => {
    const right = `${left(PILOTS, friday(FLIES)).length}`;
    const after = (scene.steps[4]?.end ?? 0) - 0.5;
    expect(scene.frame(after, {}).caption).toBe("Let us see.");
    expect(GUESSES).toContain(right);
    // The usual error: the filter goes first, and nothing changes.
    expect(GUESSES).toContain(`${friday(left(PILOTS, FLIES)).length}`);
    GUESSES.forEach((rows, n) => {
      const reply = scene.frame(after, { guess: n + 1 }).caption;
      expect(reply.startsWith(rows === right ? "Yes" : "It is not")).toBe(true);
      expect(reply).toContain(` ${rows}.`);
    });
  });

  it("say after each change why the numbers are different", () => {
    const replies = [0, ...FLIES.keys()].map((_, moved) => {
      const flies = fliesAfter(moved);
      const [late, early] = [friday(left(PILOTS, flies)), left(PILOTS, friday(flies))];
      const { caption } = scene.frame(scene.duration - 0.1, { change: moved });
      const without = PILOTS.filter((pilot) => inner([pilot], friday(flies)).length === 0);
      expect(caption).toBe(
        moved === 0
          ? "Click on a flight to change its day."
          : late.length === early.length
            ? "Equal here, but not for all days."
            : `No Friday flight: ${without.map((pilot) => partOf(pilot, 1)).join(" and ")}.`,
      );
      // These pilots are the whole difference between the two numbers.
      expect(early.length - late.length).toBe(without.length);
      return late.length === early.length;
    });
    // The person can find days with equal numbers, and days with different numbers.
    expect(new Set(replies.slice(1))).toEqual(new Set([true, false]));
  });

  it("have a place for each flight at the start of the last step", () => {
    const { start = 0 } = scene.steps.at(-1) ?? {};
    const { params, controls } = scene.frame(start, {});
    expect(controls).toEqual(["change"]);
    expect(formsOf(params as SameParams).map(({ areas }) => areas.length)).toEqual([
      FLIES.length,
      FLIES.length,
    ]);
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

  it("move no word and no tile, only change what is there", () => {
    const places = new Map<string, string>();
    const moved = moments.flatMap(({ t, forms: [wide] }) =>
      (wide?.surfaces ?? []).flatMap(({ key, outline }) => {
        const name = key.replace(/-empty$/, "");
        const now = JSON.stringify(outline);
        const before = places.get(name) ?? now;
        places.set(name, now);
        return before === now ? [] : [`${key} at ${t}`];
      }),
    );
    expect(moved).toEqual([]);
    expect(places.size).toBeGreaterThan(PILOTS.length * FLIES.length);
    expect(moments[0]?.forms.flatMap(labelsOf).map(wordsOf)).toContain("Ada");
  });
});
