import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Drawing, edgesOf, wordsOf } from "../../math/drawing";
import { BASELINE } from "../../math/letters";
import { real } from "../../test/arbitraries";
import { type MixParams, model, type Tone } from "./math";
import { APART, filmAfter, shotOf } from "./math/film";
import {
  ADA_FIRST,
  BEN_FIRST,
  BOTH_ADD,
  canSwap,
  endsOf,
  firstOf,
  GOOD,
  HALVES,
  inConflict,
  type Mix,
  PLACES,
  pricesOf,
  STEP_IDS,
  STEPS,
  STUCK,
  swapped,
  type Work,
  WRONG,
} from "./math/mix";
import { scene } from "./scene";

/** All orders of the four steps. */
function ordersOf(ids: Mix): readonly Mix[] {
  return ids.length === 0
    ? [[]]
    : ids.flatMap((id) =>
        ordersOf(ids.filter((other) => other !== id)).map((rest) => [id, ...rest]),
      );
}
const MIXES = ordersOf(STEP_IDS);
const mixes = fc.constantFrom(...MIXES);

const nameOf = (mix: Mix): string => mix.join(" ");
const people = (mix: Mix): string => mix.map((id) => STEPS[id].person).join(" ");
const isApart = (mix: Mix): boolean => ["Ada Ada Ben Ben", "Ben Ben Ada Ada"].includes(people(mix));

/** Every mix that some allowed swaps can make from this mix. */
function reached(mix: Mix): readonly Mix[] {
  const found = new Map([[nameOf(mix), mix]]);
  for (const one of found.values()) {
    for (const i of [0, 1, 2]) {
      const [a, b] = [one[i], one[i + 1]];
      if (a !== undefined && b !== undefined && canSwap(a, b)) {
        const next = swapped(one, i);
        found.set(nameOf(next), next);
      }
    }
  }
  return [...found.values()];
}

/** Any work: each person multiplies a price and adds something to it. */
const change = fc
  .tuple(real(5), real(100))
  .map(([times, plus]) => ({ words: "", run: (price: number) => times * price + plus }));
const works: fc.Arbitrary<Work> = fc.record({ Ada: change, Ben: change });

describe("the test for a mix", () => {
  it("finds the same person first at both prices exactly if swaps can pull the mix apart", () => {
    for (const mix of MIXES) {
      expect(firstOf(mix) !== null, nameOf(mix)).toBe(reached(mix).some(isApart));
    }
  });

  test.prop([mixes, fc.nat(2), works, real(100)])(
    "lets no allowed swap change a number, for any work",
    (mix, i, work, start) => {
      const [a, b] = [mix[i], mix[i + 1]];
      fc.pre(a !== undefined && b !== undefined && canSwap(a, b));
      for (const where of PLACES) {
        expect(pricesOf(swapped(mix, i), where, work, start)).toEqual(
          pricesOf(mix, where, work, start),
        );
      }
    },
  );

  test.prop([mixes, works, real(100)])(
    "gives a mix that slides apart the prices of one after the other",
    (mix, work, start) => {
      const first = firstOf(mix);
      fc.pre(first !== null);
      expect(endsOf(mix, work, start)).toEqual(
        endsOf(first === "Ada" ? ADA_FIRST : BEN_FIRST, work, start),
      );
    },
  );

  it("sees a conflict exactly where a swap of two people changes a number of the scene", () => {
    for (const mix of MIXES) {
      for (const i of [0, 1, 2]) {
        const [a, b] = [mix[i], mix[i + 1]];
        if (a === undefined || b === undefined || STEPS[a].person === STEPS[b].person) {
          continue;
        }
        for (const work of [HALVES, BOTH_ADD]) {
          const numbers = (m: Mix) => PLACES.map((where) => pricesOf(m, where, work));
          const changes = JSON.stringify(numbers(mix)) !== JSON.stringify(numbers(swapped(mix, i)));
          expect(changes, `${nameOf(mix)}, ${i}`).toBe(inConflict(a, b));
        }
      }
    }
  });
});

describe("the mixes of the scene", () => {
  it("have the prices that the scene speaks about", () => {
    expect(endsOf(ADA_FIRST, HALVES)).toEqual({ shop: 40, web: 40 });
    expect(endsOf(BEN_FIRST, HALVES)).toEqual({ shop: 50, web: 50 });
    expect(endsOf(WRONG, HALVES)).toEqual({ shop: 50, web: 40 });
    expect(endsOf(GOOD, HALVES)).toEqual({ shop: 40, web: 40 });
    expect(endsOf(STUCK, HALVES)).toEqual({ shop: 40, web: 50 });
  });

  it("show that a mix can fail the test and still be right", () => {
    expect(firstOf(STUCK)).toBeNull();
    for (const serial of [ADA_FIRST, BEN_FIRST]) {
      expect(endsOf(STUCK, BOTH_ADD)).toEqual(endsOf(serial, BOTH_ADD));
    }
  });

  it("keep the order of the own steps of each person", () => {
    for (const mix of [ADA_FIRST, BEN_FIRST, WRONG, GOOD, STUCK]) {
      expect(mix.indexOf("adaShop")).toBeLessThan(mix.indexOf("adaWeb"));
      expect(mix.indexOf("benShop")).toBeLessThan(mix.indexOf("benWeb"));
    }
  });

  it("are stuck, or slide apart", () => {
    expect([WRONG, STUCK].map(firstOf)).toEqual([null, null]);
    expect(firstOf(GOOD)).toBe("Ada");
    expect(isApart(APART)).toBe(true);
  });
});

const LAST = filmAfter(0).names.length - 1;
const params: fc.Arbitrary<MixParams> = fc.record({
  // Each shot, and moments between two shots.
  shot: fc.integer({ min: 0, max: LAST * 20 }).map((n) => n / 20),
  swap: fc.nat(3),
  first: fc.nat(3),
});

type Picture = Drawing<Tone>;
type Span = readonly [from: number, to: number];
const overlap = (a: Span, b: Span): number => Math.min(a[1], b[1]) - Math.max(a[0], b[0]);

/** The ends of a surface along the time. */
function spanOf(picture: Picture, key: string, axis: 0 | 1): Span | null {
  const found = picture.surfaces.find((surface) => surface.key === key);
  const along = found?.outline.map((place) => place[axis]) ?? [];
  return found === undefined ? null : [Math.min(...along), Math.max(...along)];
}

const wordsAt = (picture: Picture, key: string): string | undefined => {
  const found = picture.labels.find((text) => text.key === key);
  return found === undefined ? undefined : wordsOf(found);
};

/** The height of a digit in the large font, for the size 1. */
const DIGITS = 0.654;

/** The ends of a number along the time. In the tall form, a number has the height of its digits. */
function inkOf(text: Drawing<Tone>["labels"][number], axis: 0 | 1): Span {
  const baseline = text.at[1] + BASELINE.picture * text.size;
  return axis === 0 ? edgesOf(text) : [baseline - DIGITS * text.size, baseline];
}

/** The price at the end of a groove, as the picture shows it. */
const lastPrice = (picture: Picture, where: string): string | undefined =>
  [2, 1, 0].map((i) => wordsAt(picture, `${where} number ${i}`)).find((said) => said !== undefined);

describe("the picture", () => {
  test.prop([params])("never lets two steps in one groove pass or touch", (p) => {
    const { drawing, tall } = model(p);
    for (const [picture, axis] of [
      [drawing, 0],
      [tall, 1],
    ] as const) {
      for (const [ada, ben] of [
        ["adaShop", "benShop"],
        ["adaWeb", "benWeb"],
      ] as const) {
        const [a, b] = [spanOf(picture, ada, axis), spanOf(picture, ben, axis)];
        expect(a === null || b === null || overlap(a, b) < 0, `${p.shot}`).toBe(true);
      }
    }
  });

  it("keeps each number and each question mark beside the steps of its groove", () => {
    // 40 moments between two shots, in order: a fault can be there for a very short time.
    for (let i = 0; i <= LAST * 40; i += 1) {
      const { drawing, tall } = model({ shot: i / 40, swap: 0, first: 0 });
      for (const [picture, axis] of [
        [drawing, 0],
        [tall, 1],
      ] as const) {
        for (const where of PLACES) {
          const texts = picture.labels.filter(({ key }) =>
            [`${where} number`, `${where} unknown`].some((start) => key.startsWith(start)),
          );
          const boxes = texts.map((text) => [text.key, inkOf(text, axis)] as const);
          const unknown = boxes.filter(([key]) => key === `${where} unknown`);
          const steps = STEP_IDS.filter((id) => STEPS[id].where === where).flatMap((id) => {
            const span = spanOf(picture, id, axis);
            return span === null ? [] : [span];
          });
          for (const [key, box] of boxes) {
            for (const other of [
              ...steps,
              ...unknown.filter(([name]) => name !== key).map(([, mark]) => mark),
            ]) {
              expect(overlap(box, other), `${i / 40} ${key}, axis ${axis}`).toBeLessThan(0);
            }
          }
        }
      }
    }
  });

  it("has a line between the two last prices only if they are equal", () => {
    // Each shot, and four moments between two shots. A random moment almost never hits a shot at rest.
    const joined = Array.from({ length: LAST * 5 + 1 }, (_, i) => i / 5).filter((shot) => {
      const { drawing, tall } = model({ shot, swap: 0, first: 0 });
      const lines = [drawing, tall].map((picture) => {
        const line = picture.lines.some(({ key }) => key === "equal");
        if (line) {
          expect(lastPrice(picture, "shop"), `${shot}`).toBe(lastPrice(picture, "web"));
        }
        return line;
      });
      expect(lines[0]).toBe(lines[1]);
      return lines[0];
    });
    for (const shot of ["price", "ada web", "ada first", "ben first", "safe", "ben adds"]) {
      expect(joined, shot).toContain(shotOf(shot));
    }
    for (const shot of ["wrong 4", "prices", "can it"]) {
      expect(joined, shot).not.toContain(shotOf(shot));
    }
  });

  it("shows the prices of each mix at the end of its grooves", () => {
    const pricesAt = (shot: string) => {
      const { drawing } = model({ shot: shotOf(shot), swap: 0, first: 0 });
      return PLACES.map((where) => lastPrice(drawing, where));
    };
    expect(pricesAt("price")).toEqual(["60", "60"]);
    expect(pricesAt("ada first")).toEqual(["40", "40"]);
    expect(pricesAt("ben first")).toEqual(["50", "50"]);
    expect(pricesAt("wrong 4")).toEqual(["50", "40"]);
    expect(pricesAt("safe")).toEqual(["40", "40"]);
    expect(pricesAt("prices")).toEqual(["40", "50"]);
    expect(pricesAt("ben adds")).toEqual(["90", "90"]);
  });
});

describe("the captions", () => {
  it("answer what the person chose", () => {
    const replyTo = (key: string, overrides: Record<string, number>): string => {
      const asked = Array.from({ length: Math.ceil(scene.duration * 4) }, (_, i) => i / 4)
        .map((t) => scene.frame(t, {}).question)
        .find((question) => question?.key === key);
      return scene.frame(asked?.resumeAt ?? 0, overrides).caption;
    };
    const swaps = [1, 2, 3].map((swap) => replyTo("swap", { swap }));
    expect(swaps[1]).not.toBe(swaps[0]);
    expect(swaps[2]).toBe(swaps[0]);
    expect(replyTo("first", { first: 3 })).toMatch(/^Right/);
    expect(replyTo("first", { first: 1 })).toMatch(/^Ada/);
    expect(replyTo("first", { first: 2 })).toMatch(/^Ben/);
  });
});
