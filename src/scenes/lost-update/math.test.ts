import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing } from "../../math/drawing";
import { restsOf } from "../../test/film";
import { boxOf, doubleKeys, jumpsOf, labelsOf, outsideOf, textOf } from "../../test/picture";
import { model, type StockParams, type Tone } from "./math";
import { ANSWERS } from "./math/draw";
import { FILM, NOTES, QUESTIONS, type Question, runOf, shotOf } from "./math/film";
import { TALL, WIDE } from "./math/form";
import {
  BOTH,
  endOf,
  FIRST,
  FIVE_EACH,
  historyOf,
  LATER,
  PEOPLE,
  type Run,
  realAt,
  type Sale,
  STARTS,
  twoSales,
  wayBack,
  withNewTries,
} from "./math/stock";
import { scene } from "./scene";

/** Sales at different times. The people and the numbers are free. */
const runs: fc.Arbitrary<Run> = fc
  .array(fc.record({ person: fc.constantFrom(...PEOPLE), sells: fc.integer({ min: 1, max: 9 }) }), {
    minLength: 1,
    maxLength: 6,
  })
  .chain((sales) =>
    fc
      .shuffledSubarray(
        Array.from({ length: 2 * sales.length }, (_, i) => i),
        { minLength: 2 * sales.length },
      )
      .map((times) =>
        sales.map((own, i): Sale => {
          const [one = 0, two = 0] = [times[2 * i], times[2 * i + 1]];
          return { ...own, read: Math.min(one, two), write: Math.max(one, two) };
        }),
      ),
  );

/**
 * A second way to calculate: one place for the number, and a paper for each sale. Minute by
 * minute, a sale copies the place to its paper, or its paper to the place. The place also
 * knows which sales are in the number, and how many writes there were.
 */
function byHand(run: Run, check: boolean) {
  interface Place {
    readonly value: number;
    readonly sales: ReadonlySet<Sale>;
    readonly count: number;
  }
  let place: Place = { value: FIRST, sales: new Set(), count: 0 };
  const papers = new Map<Sale, Place>();
  const refused: Sale[] = [];
  const last = Math.max(...run.map(({ write }) => write));
  for (let time = 0; time <= last; time += 1) {
    for (const sale of run) {
      const paper = papers.get(sale);
      if (sale.read === time) {
        papers.set(sale, place);
      } else if (sale.write === time && paper !== undefined) {
        if (check && paper.count !== place.count) {
          refused.push(sale);
        } else {
          place = {
            value: paper.value - sale.sells,
            sales: new Set([...paper.sales, sale]),
            count: place.count + 1,
          };
        }
      }
    }
  }
  return { ...place, refused };
}
const sum = (sales: Iterable<Sale>): number =>
  [...sales].reduce((all, { sells }) => all + sells, 0);
/** Two sales overlap if each one reads before the other one writes. */
const overlap = (a: Sale, b: Sale): boolean => a.read < b.write && b.read < a.write;

describe("the numbers", () => {
  test.prop([runs, fc.boolean()])("are the ones that people write by hand", (run, check) => {
    const { versions, outcomes } = historyOf(run, check);
    const hand = byHand(run, check);
    expect(versions.at(-1)?.value).toBe(hand.value);
    expect(new Set(outcomes.filter(({ refused }) => refused).map(({ sale }) => sale))).toEqual(
      new Set(hand.refused),
    );
  });

  test.prop([runs])("have exactly the sales on their way back", (run) => {
    const { versions, outcomes } = historyOf(run, false);
    const way = wayBack(versions);
    const there = outcomes.filter(({ made }) => made !== null && way.includes(made));
    expect(new Set(there.map(({ sale }) => sale))).toEqual(byHand(run, false).sales);
    expect(versions.at(-1)?.value).toBe(FIRST - sum(there.map(({ sale }) => sale)));
  });

  test.prop([runs])("are right if no two sales overlap, and else a sale is lost", (run) => {
    const isFree = run.every((a, i) => run.slice(i + 1).every((b) => !overlap(a, b)));
    expect(endOf(run, false) === FIRST - sum(run)).toBe(isFree);
  });

  test.prop([runs])("with a check, have each sale that is not refused", (run) => {
    const history = historyOf(run, true);
    const taken = history.outcomes.filter(({ refused }) => !refused).map(({ sale }) => sale);
    expect(endOf(run, true)).toBe(FIRST - sum(taken));
    expect(realAt(history)).toBe(endOf(run, true));
    // Each number is made from the one before it.
    history.versions.forEach(({ madeFrom }, i) => {
      expect(madeFrom).toBe(i === 0 ? null : i - 1);
    });
  });

  test.prop([runs, fc.integer({ min: 0, max: 12 })])(
    "do not know the time after now",
    (run, now) => {
      const all = historyOf(run, false).versions.filter(({ from }) => from <= now);
      expect(historyOf(run, false, now).versions).toEqual(all);
      for (const { sale, copy, made } of historyOf(run, false, now).outcomes) {
        expect(sale.read).toBeLessThanOrEqual(now);
        expect(made !== null).toBe(sale.write <= now);
        expect(all[copy]?.from).toBeLessThanOrEqual(sale.read);
      }
    },
  );
});

describe("the runs of the scene", () => {
  it("lose a sale only if both people read before a write", () => {
    expect([endOf(BOTH, false), endOf(LATER, false)]).toEqual([8, 7]);
    expect(realAt(historyOf(BOTH, false))).toBe(7);
    // The six mixes of two sales: 10 minus 1, 10 minus 2, or both.
    const ends = ["AABB", "ABAB", "ABBA", "BAAB", "BABA", "BBAA"].map((mix) => {
      const of = (letter: string, person: Sale["person"], sells: number): Sale => ({
        person,
        sells,
        read: mix.indexOf(letter),
        write: mix.lastIndexOf(letter),
      });
      return endOf([of("A", "Ada", 1), of("B", "Ben", 2)], false);
    });
    expect(ends).toEqual([7, 8, 9, 8, 9, 7]);
  });

  it("have no read and no write at the same time, and the times of a person do not overlap", () => {
    for (const run of [
      ...STARTS.flatMap((start) => [twoSales(start), withNewTries(twoSales(start))]),
      FIVE_EACH,
    ]) {
      const writes = run.map(({ write }) => write);
      expect(new Set(writes).size).toBe(run.length);
      expect(run.filter(({ read }) => writes.includes(read))).toEqual([]);
      for (const person of PEOPLE) {
        const own = run.filter((sale) => sale.person === person);
        expect(own.flatMap((a, i) => own.slice(i + 1).filter((b) => overlap(a, b)))).toEqual([]);
      }
    }
  });

  it("end right with a check and new tries", () => {
    for (const start of STARTS) {
      const run = withNewTries(twoSales(start));
      const taken = historyOf(run, true).outcomes.filter(({ made }) => made !== null);
      expect(taken.map(({ sale }) => sale.person).sort()).toEqual(["Ada", "Ben"]);
      expect(endOf(run, true)).toBe(7);
    }
  });

  it("have the highest last number of all mixes of five sales each", () => {
    // All 184,756 mixes, with the same rest of the work only one time.
    const known = new Map<string, number>();
    type Side = readonly [left: number, copy: number | null];
    const highest = (value: number, one: Side, two: Side): number => {
      if (one[0] === 0 && two[0] === 0) {
        return value;
      }
      const key = JSON.stringify([value, one, two]);
      const old = known.get(key);
      if (old !== undefined) {
        return old;
      }
      const next = ([left, copy]: Side, go: (value: number, side: Side) => number): number =>
        left === 0
          ? Number.NEGATIVE_INFINITY
          : copy === null
            ? go(value, [left, value])
            : go(copy - 1, [left - 1, null]);
      const best = Math.max(
        next(one, (now, side) => highest(now, side, two)),
        next(two, (now, side) => highest(now, one, side)),
      );
      known.set(key, best);
      return best;
    };
    expect(highest(FIRST, [5, null], [5, null])).toBe(8);
    expect(endOf(FIVE_EACH, false)).toBe(8);
    for (const person of PEOPLE) {
      expect(FIVE_EACH.filter((sale) => sale.person === person).map(({ sells }) => sells)).toEqual([
        1, 1, 1, 1, 1,
      ]);
    }
    expect(realAt(historyOf(FIVE_EACH, false))).toBe(0);
  });
});

type Picture = Drawing<Tone>;
const NOTHING: StockParams = { shot: 0, writes: 0, high: 0, again: 0, start: 0, check: 0 };
const at = (shot: string, more: Partial<StockParams> = {}): StockParams => ({
  ...NOTHING,
  shot: shotOf(shot),
  ...more,
});
const FORMS = [WIDE, TALL] as const;
const formsOf = (p: StockParams) =>
  [model(p).drawing, model(p).tall].map((picture, i) => ({
    picture,
    form: FORMS[i] ?? WIDE,
    /** Half of the width of the form. */
    right: [800 / 9, 40][i] ?? 0,
  }));
const LAST = FILM.names.length - 1;
const params: fc.Arbitrary<StockParams> = fc.oneof(
  fc.record({
    // Each shot, and moments between two shots.
    shot: fc.integer({ min: 0, max: LAST * 20 }).map((n) => n / 20),
    writes: fc.nat(2),
    high: fc.nat(3),
    again: fc.nat(2),
    start: fc.constant(0),
    check: fc.constant(0),
  }),
  fc.record({
    shot: fc.constant(LAST),
    writes: fc.constant(0),
    high: fc.constant(0),
    again: fc.constant(0),
    start: fc.nat(STARTS.length),
    check: fc.nat(2),
  }),
);
/** Each fiftieth part of each motion: a random moment finds a short error only sometimes. */
const EVERY = Array.from({ length: 50 * LAST + 1 }, (_, part) => part / 50);

const surfaceOf = ({ surfaces }: Picture, key: string) =>
  surfaces.find((surface) => surface.key === key);
const lineOf = ({ lines }: Picture, key: string) => lines.find((line) => line.key === key);

/** The picture shows the numbers and the work of a run that is over. */
function checkRun(p: StockParams, run: Run, check: boolean, span: number): void {
  const { versions, outcomes } = historyOf(run, check);
  const way = byHand(run, check).sales;
  for (const { picture, form } of formsOf(p)) {
    const minute = (form.ends[1] - form.ends[0]) / span;
    const x = (time: number): number => form.ends[0] + (time - 0.5) * minute;
    const row = boxOf(picture, "row");

    // One bar for each number, side by side. The bar of a lost sale is quiet.
    expect(picture.surfaces.filter(({ key }) => key.startsWith("number ")).length).toBe(
      versions.length,
    );
    versions.forEach(({ value, from, by }, i) => {
      const bar = boxOf(picture, `number ${i}`);
      expect(bar.left).toBeCloseTo(i === 0 ? form.ends[0] : x(from), 6);
      expect(bar.right).toBeCloseTo(
        i === versions.length - 1 ? row.right : x(versions[i + 1]?.from ?? 0),
        6,
      );
      expect(textOf(picture, `number ${i} value`)).toBe(`${value}`);
      const sale = outcomes.find(({ made }) => made === i)?.sale;
      const { tone, light } = surfaceOf(picture, `number ${i}`) ?? {};
      expect(tone).toBe(by ?? "start");
      expect(light, `number ${i}`).toBe(sale === undefined || way.has(sale) ? 1 : 0);
    });

    // The way of each sale: from the bar of its copy, through its work, to the start of its own bar.
    for (const person of PEOPLE) {
      const own = outcomes
        .filter(({ sale }) => sale.person === person)
        .sort((a, b) => a.sale.read - b.sale.read);
      expect(picture.surfaces.filter(({ key }) => key.startsWith(`${person} `)).length).toBe(
        own.length,
      );
      own.forEach(({ sale, copy, made, refused }, i) => {
        const key = `${person} ${i + 1}`;
        const work = boxOf(picture, key);
        const from = boxOf(picture, `number ${copy}`);
        const reads = lineOf(picture, `${key} reads`)?.points ?? [];
        const writes = lineOf(picture, `${key} writes`)?.points ?? [];
        expect(reads.map(([at]) => at)).toEqual([x(sale.read), x(sale.read)]);
        expect(from.left < x(sale.read) && x(sale.read) < from.right, key).toBe(true);
        expect(writes.map(([at]) => at)).toEqual([x(sale.write), x(sale.write)]);
        const [edge, near] = person === "Ada" ? [row.top, work.bottom] : [row.bottom, work.top];
        expect(reads.map(([, y]) => y)).toEqual([edge, near]);
        expect(writes[0]?.[1]).toBe(near);
        // A write that is refused does not come to the row.
        const gap = Math.abs((writes[1]?.[1] ?? 0) - edge);
        expect(refused ? gap > 3 : gap < 1e-9, key).toBe(true);
        expect(textOf(picture, `${key} refused`)).toBe(refused ? "refused" : undefined);
        if (made !== null) {
          expect(boxOf(picture, `number ${made}`).left).toBeCloseTo(x(sale.write), 6);
        }
        expect(work.left < x(sale.read) && x(sale.write) < work.right).toBe(true);
        expect(surfaceOf(picture, key)?.tone).toBe(person);
        expect(surfaceOf(picture, key)?.light, key).toBe(way.has(sale) ? 1 : 0);
        const marks = [...picture.lines, ...picture.dots].filter(({ key: own }) =>
          [`${key} reads`, `${key} writes`].includes(own),
        );
        expect(marks.map((mark) => mark.strength)).toEqual(
          marks.map(() => (way.has(sale) ? 1 : 0.5)),
        );
        const words = textOf(picture, `${key} words`);
        expect([undefined, `${versions[copy]?.value} − ${sale.sells}`]).toContain(words);
        if (span < 10) {
          expect(words).toBeDefined();
        }
      });
    }
    expect(textOf(picture, "now value")).toBe(`${versions.at(-1)?.value}`);
  }
}

describe("the picture", () => {
  it.each([
    ["later", LATER, false, 7],
    ["Ben is late", FIVE_EACH, false, 27],
    ["new try", withNewTries(BOTH), true, 7],
    ["try", BOTH, false, 7],
  ] as const)("shows the run in the shot %s", (shot, run, check, span) => {
    checkRun(at(shot), run, check, span);
  });

  test.prop([fc.nat(STARTS.length - 1), fc.boolean()])(
    "shows the run of the person in the last step",
    (i, check) => {
      const start = STARTS[i] ?? 0;
      const run = check ? withNewTries(twoSales(start)) : twoSales(start);
      const p = at("try", { start: i + 1, check: check ? 2 : 1 });
      checkRun(p, run, check, 7);
      const { own } = model(p);
      const hand = byHand(run, check);
      expect(own.end).toBe(hand.value);
      const gone = run.filter((sale) => !hand.sales.has(sale) && !hand.refused.includes(sale));
      expect(own.lost).toBe(gone[0]?.person ?? null);
      expect(own.refused).toBe(hand.refused[0]?.person ?? null);
      for (const { picture } of formsOf(p)) {
        // The last number is cream only if it is right.
        const tone = labelsOf(picture).find(({ key }) => key === "now value")?.parts[0]?.tone;
        expect(tone).toEqual({ from: "text", to: "answer", k: hand.value === 7 ? 1 : 0 });
        // The choices of the person are the pressed ones, and only these.
        const pressed = picture.areas.filter((area) => area.pressed).map(({ set }) => set);
        expect(pressed).toEqual([{ start: i + 1 }, { check: check ? 2 : 1 }]);
        // They look chosen, each other one does not. The check is for both people.
        const buttons = picture.surfaces.filter(({ key }) => /^(time|check) /.test(key));
        expect(buttons.map(({ key, tone }) => [key, tone])).toEqual([
          ...STARTS.map((time) => [`time ${time}`, time === start ? "Ben" : "button"]),
          ...[false, true].map((one, at) => [`check ${at}`, one === check ? "chosen" : "button"]),
        ]);
      }
    },
  );

  it("has the same areas before and after a click, and none is pressed before", () => {
    const areas = (p: StockParams) => model(p).drawing.areas.map(({ key }) => key);
    expect(areas(at("try"))).toEqual(["start 0", "start 1", "start 2", "check 0", "check 1"]);
    expect(areas(at("try", { start: 3, check: 2 }))).toEqual(areas(at("try")));
    expect(model(at("try")).drawing.areas.some(({ pressed }) => pressed)).toBe(false);
  });

  it("gives Ben the new number as soon as the read comes after the write of Ada", () => {
    const [from, to] = [shotOf("old copy"), shotOf("later")];
    const seen = new Set<string>();
    for (let part = 0; part <= 200; part += 1) {
      const { drawing } = model({ ...NOTHING, shot: from + ((to - from) * part) / 200 });
      const read =
        runOf(FILM.at(from + ((to - from) * part) / 200)).find(({ person }) => person === "Ben")
          ?.read ?? 0;
      const [words, now] = [textOf(drawing, "Ben 1 words"), textOf(drawing, "now value")];
      const isLate = read >= (BOTH.find(({ person }) => person === "Ada")?.write ?? 0);
      if (now !== undefined) {
        expect(now).toBe(isLate ? "7" : "8");
      }
      if (words !== undefined) {
        expect(words).toBe(isLate ? "9 − 2" : "10 − 2");
        seen.add(words);
      }
    }
    expect([...seen]).toEqual(["10 − 2", "9 − 2"]);
    // At the moment of the change, no number shows.
    const readAt = (shot: number): number =>
      runOf(FILM.at(shot)).find(({ person }) => person === "Ben")?.read ?? 0;
    const near = Array.from({ length: 2001 }, (_, i) => from + ((to - from) * i) / 2000).filter(
      (shot) => Math.abs(readAt(shot) - 4) < 0.02,
    );
    expect(near.length).toBeGreaterThan(5);
    for (const shot of near) {
      const shown = model({ ...NOTHING, shot }).drawing.labels.filter(
        ({ key, strength }) =>
          ["Ben 1 words", "now value", "number 2 value"].includes(key) && strength > 0.1,
      );
      expect(shown).toEqual([]);
    }
  });

  it("stops a refused write on its way", () => {
    const [from, to] = [shotOf("Ada can write"), shotOf("refused")];
    for (let part = 0; part <= 100; part += 1) {
      for (const { picture, form } of formsOf({
        ...NOTHING,
        shot: from + ((to - from) * part) / 100,
      })) {
        const end = lineOf(picture, "Ben 1 writes")?.points[1]?.[1] ?? Number.POSITIVE_INFINITY;
        expect(end - (form.row + form.thickness / 2)).toBeGreaterThan(2);
      }
    }
  });

  it("brings the sale of Ada back softly while the work of Ben slides", () => {
    const [from, to] = [shotOf("old copy"), shotOf("later")];
    const lights = Array.from({ length: 1001 }, (_, i) => {
      const { drawing } = model({ ...NOTHING, shot: from + ((to - from) * i) / 1000 });
      return ["number 1", "Ada 1"].map((key) => surfaceOf(drawing, key)?.light ?? 0);
    });
    expect([lights[0], lights.at(-1)]).toEqual([
      [0, 0],
      [1, 1],
    ]);
    lights.slice(1).forEach((now, i) => {
      now.forEach((light, part) => {
        expect(Math.abs(light - (lights[i]?.[part] ?? 0)), `at ${i}`).toBeLessThan(0.1);
      });
    });
  });

  it("shows no answer before the person has answered", () => {
    for (const { picture } of formsOf(at("ask writes"))) {
      expect(textOf(picture, "now value")).toBe("9");
      expect(lineOf(picture, "Ben 1 writes")).toBeUndefined();
    }
    for (const { picture } of formsOf(at("ask high"))) {
      expect(picture.surfaces.filter(({ key }) => /^(Ada|Ben) /.test(key))).toEqual([]);
    }
    for (const { picture } of formsOf(at("ask again"))) {
      expect(picture.surfaces.some(({ key }) => key === "Ben 2")).toBe(false);
      expect(textOf(picture, "Ben 1 refused")).toBe("refused");
    }
  });

  it("has no jump: no part comes or goes at once", () => {
    for (const form of ["drawing", "tall"] as const) {
      expect(jumpsOf((shot) => model({ ...NOTHING, shot })[form], LAST)).toEqual([]);
    }
  });

  it("always has a row of numbers without a gap, up to the time now", () => {
    for (const shot of EVERY) {
      const { drawing } = model({ ...NOTHING, shot });
      const bars = drawing.surfaces
        .filter(({ key }) => key.startsWith("number "))
        .map(({ key }) => boxOf(drawing, key));
      expect(bars[0]?.left).toBe(WIDE.ends[0]);
      bars.slice(1).forEach(({ left }, i) => {
        expect(left, `at ${shot}`).toBeCloseTo(bars[i]?.right ?? 0, 6);
      });
      const { now, span } = FILM.at(shot);
      const end = WIDE.ends[0] + ((now - 0.5) / span) * (WIDE.ends[1] - WIDE.ends[0]);
      expect(bars.at(-1)?.right, `at ${shot}`).toBeCloseTo(end, 6);
    }
  });

  test.prop([params])("keeps everything in the picture, without a double key", (p) => {
    for (const { picture, right } of formsOf(p)) {
      expect(outsideOf(picture, right)).toEqual([]);
      expect(doubleKeys(picture)).toEqual([]);
    }
  });

  it("says in a small line what is not in the caption", () => {
    const said = { lost: NOTES.name, "one step": NOTES.step, "right again": NOTES.version };
    for (const [i, name] of FILM.names.entries()) {
      for (const { picture } of formsOf({ ...NOTHING, shot: i })) {
        const shown = labelsOf(picture).filter(({ key }) => key.startsWith("note "));
        const words = said[name as keyof typeof said];
        expect(shown.map(({ key }) => textOf(picture, key))).toEqual(
          words === undefined ? [] : [words],
        );
      }
    }
    // The sale of Ada is the lost one.
    const { versions } = historyOf(BOTH, false);
    expect(versions[1]?.by).toBe("Ada");
    expect(wayBack(versions)).toEqual([2, 0]);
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

  it("say yes only to the right answers", () => {
    const right = { writes: byHand(BOTH, false).value, high: endOf(FIVE_EACH, false), again: 7 };
    for (const key of QUESTIONS) {
      expect(ANSWERS[key].map((_, i) => replyTo(key, i + 1).startsWith("Right, "))).toEqual(
        ANSWERS[key].map((words) => Number(words) === right[key]),
      );
      expect(ANSWERS[key].map((_, i) => replyTo(key, i + 1).startsWith("No, "))).toEqual(
        ANSWERS[key].map((words) => Number(words) !== right[key]),
      );
      expect(replyTo(key, 0)).toMatch(new RegExp(`^${right[key]}\\b`));
    }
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
      "The shop has 10 shirts.": "start",
      "To sell one, Ada reads the 10.": "Ada reads",
      "To sell two, Ben reads it too.": "Ben reads",
      "Ada writes the new number, 9.": "Ada writes",
      "8: Ben had read the 10.": "Ben writes",
      "3 are sold, but the stock says 8.": "lost",
      "Ben made the 8 from an old copy.": "old copy",
      "Let Ben read after Ada writes.": "later",
      "Ben reads the 9 and writes 7.": "later",
      "Each number uses the one before.": "right",
      "Next day, the stock is 10 again.": "ten",
      "Each sells 5, so 0 must be left.": "ten",
      "Ada read 10. Now Ben sells four.": "Ben sells four",
      "Ada writes 9. Four changes are lost.": "Ada is late",
      "Ben reads this 9, and is slow.": "Ben is slow",
      "Ada sells four more.": "Ada sells four",
      "Ben writes 8. Four more are lost.": "Ben is late",
      "All 10 are sold. The stock says 8.": "Ben is late",
      "The first day again, with a check.": "check",
      "Each write first checks its copy.": "both read",
      "10 is the newest: Ada writes 9.": "Ada can write",
      "9 is newer. Ben's write is refused.": "one step",
      "7, from a new read of the 9.": "new try",
      "3 are sold, and the stock says 7.": "right again",
    };
    const seen = restsOf(scene);
    for (const [words, shot] of Object.entries(said)) {
      expect(seen.get(words), words).toBe(shotOf(shot));
    }
  });

  it("count the lost sales of the day with ten", () => {
    // After each of the two late writes, four sales are on no way back.
    for (const [late, count] of [
      [14, 4],
      [25, 8],
    ] as const) {
      const { versions } = historyOf(FIVE_EACH, false, late);
      expect(versions.length - wayBack(versions).length).toBe(count);
    }
  });

  it("say what the choice of the person does", () => {
    const words = (start: number, check: number) =>
      scene.frame(scene.duration, {
        ...(start > 0 ? { start } : {}),
        ...(check > 0 ? { check } : {}),
      }).caption;
    expect(words(0, 0)).toBe("Choose when Ben reads the stock.");
    for (const check of [0, 1]) {
      expect(words(1, check)).toBe("9 at the end. Ben's change is lost.");
      expect(words(3, check)).toBe("7 at the end. No change is lost.");
    }
    expect(words(2, 1)).toBe("8 at the end. Ada's change is lost.");
    expect(words(2, 0)).toBe(words(2, 1));
    expect(words(0, 1)).toBe(words(2, 1));
    expect(words(0, 2)).toBe(words(2, 2));
    expect(words(1, 2)).toBe("Ada reads again. 7 at the end.");
    expect(words(2, 2)).toBe("Ben reads again. 7 at the end.");
    expect(words(3, 2)).toBe("7 at the end. Nothing is refused.");
  });
});
