import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing, Place } from "../../math/drawing";
import { real } from "../../test/arbitraries";
import { restsOf } from "../../test/film";
import { boxOf, doubleKeys, jumpsOf, labelsOf, outsideOf, textOf } from "../../test/picture";
import { type FirstParams, model, type Tone } from "./math";
import { AROUND, filmAfter, NOTES, shotOf } from "./math/film";
import {
  arrowsOf,
  GOOD,
  type Mix,
  orderOf,
  PEOPLE,
  type Person,
  PLACES,
  RING,
  STEPS,
  type Step,
  takingTurns,
  turned,
  WORK,
} from "./math/mix";
import { scene } from "./scene";

/** All orders of some things. */
const ordersOf = <T>(items: readonly T[]): readonly (readonly T[])[] =>
  items.length === 0
    ? [[]]
    : items.flatMap((item) =>
        ordersOf(items.filter((other) => other !== item)).map((rest) => [item, ...rest]),
      );

const nameOf = (mix: Mix): string => mix.map(({ id }) => id).join(", ");
/** Each person does the own steps in the own order. */
const keepsWork = (mix: Mix): boolean =>
  PEOPLE.every(
    (person) =>
      mix
        .filter((step) => step.person === person)
        .map(({ where }) => where)
        .join() === WORK[person].join(),
  );
const MIXES = ordersOf(STEPS).filter(keepsWork);
const mixes = fc.constantFrom(...MIXES);
const TURNS = ordersOf(PEOPLE);
const SERIAL = new Map(TURNS.map((order) => [nameOf(takingTurns(order)), order]));

/** Two neighbours in time can change places if they are of two people and at two prices. */
const canPass = (a: Step, b: Step): boolean => a.person !== b.person && a.where !== b.where;

/** Every mix that some allowed swaps of neighbours can make from this mix. */
function reached(mix: Mix): readonly Mix[] {
  const found = new Map([[nameOf(mix), mix]]);
  for (const one of found.values()) {
    for (let i = 0; i + 1 < one.length; i += 1) {
      const [a, b] = [one[i], one[i + 1]];
      if (a !== undefined && b !== undefined && canPass(a, b)) {
        const next = [...one.slice(0, i), b, a, ...one.slice(i + 2)];
        found.set(nameOf(next), next);
      }
    }
  }
  return [...found.values()];
}

/** Each step multiplies a price and adds something to it. */
type Work = Readonly<Record<string, readonly [times: number, plus: number]>>;
const works: fc.Arbitrary<Work> = fc.record(
  Object.fromEntries(STEPS.map(({ id }) => [id, fc.tuple(real(5), real(100))])),
);
function pricesAfter(mix: Mix, work: Work, start: number): readonly number[] {
  return PLACES.map((where) =>
    mix
      .filter((step) => step.where === where)
      .reduce((price, { id }) => {
        const [times, plus] = work[id] ?? [1, 0];
        return times * price + plus;
      }, start),
  );
}

describe("the arrows of a mix", () => {
  it("has all mixes of three people with two steps", () => {
    expect(MIXES).toHaveLength(90);
  });

  it("make no ring exactly if swaps can bring the mix to taking turns, in the order of the arrows", () => {
    for (const mix of MIXES) {
      const turns = reached(mix).flatMap((other) => SERIAL.get(nameOf(other)) ?? []);
      expect(turns, nameOf(mix)).toEqual(orderOf(arrowsOf(mix)) ?? []);
    }
  });

  it("have an order exactly if some row of the people keeps all of them", () => {
    for (const mix of MIXES) {
      const arrows = arrowsOf(mix);
      const rows = TURNS.filter((row) =>
        arrows.every(({ from, to }) => row.indexOf(from) < row.indexOf(to)),
      );
      expect(rows.length > 0, nameOf(mix)).toBe(orderOf(arrows) !== null);
      expect(rows[0] ?? null).toEqual(orderOf(arrows));
    }
  });

  test.prop([mixes, works, real(100)])(
    "without a ring, give the prices of taking turns in this order, for any work",
    (mix, work, start) => {
      const order = orderOf(arrowsOf(mix));
      fc.pre(order !== null);
      expect(pricesAfter(mix, work, start)).toEqual(pricesAfter(takingTurns(order), work, start));
    },
  );

  it("with a ring, can give prices that no order gives", () => {
    const adds: Work = Object.fromEntries(STEPS.map(({ id }, i) => [id, [1, 10 * (i + 1)]]));
    const doubles = { ...adds, "Ben shop": [2, 0], "Cem web": [2, 0], "Cem app": [2, 0] } as Work;
    const isRight = (work: Work) =>
      TURNS.some(
        (order) =>
          pricesAfter(takingTurns(order), work, 60).join() === pricesAfter(RING, work, 60).join(),
      );
    expect(orderOf(arrowsOf(RING))).toBeNull();
    expect(isRight(adds)).toBe(true);
    expect(isRight(doubles)).toBe(false);
  });

  test.prop([mixes, fc.array(fc.integer({ min: -50, max: 50 }), { minLength: 6, maxLength: 6 })])(
    "gives the prices of each order if each step adds a fixed sum",
    (mix, sums) => {
      const adds: Work = Object.fromEntries(STEPS.map(({ id }, i) => [id, [1, sums[i] ?? 0]]));
      for (const order of TURNS) {
        expect(pricesAfter(mix, adds, 60)).toEqual(pricesAfter(takingTurns(order), adds, 60));
      }
    },
  );
});

describe("the mixes of the scene", () => {
  it("are mixes of the same work, and only the steps in the app are different", () => {
    for (const mix of [GOOD, RING]) {
      expect(mix).toHaveLength(STEPS.length);
      expect(keepsWork(mix)).toBe(true);
    }
    const other = GOOD.filter((step, i) => step !== RING[i]);
    expect(other.map(({ where }) => where)).toEqual(["app", "app"]);
  });

  it("give the arrows that the scene speaks about", () => {
    const said = (mix: Mix) => arrowsOf(mix).map(({ where, from, to }) => `${where} ${from} ${to}`);
    expect(said(GOOD)).toEqual(["shop Ada Ben", "web Cem Ada", "app Cem Ben"]);
    expect(said(RING)).toEqual(["shop Ada Ben", "web Cem Ada", "app Ben Cem"]);
    expect(orderOf(arrowsOf(GOOD))).toEqual(["Cem", "Ada", "Ben"]);
    expect(orderOf(arrowsOf(RING))).toBeNull();
    // The person who starts first is not the first one in the order.
    expect(GOOD[0]?.person).toBe("Ada");
  });

  it("have a real mix for each way to turn the arrows, and two of eight make a ring", () => {
    const rings = [0, 1, 2, 3, 4, 5, 6, 7].filter((n) => {
      const turns = { shop: n % 2 === 1, web: (n >> 1) % 2 === 1, app: n > 3 };
      const mix = turned(turns);
      expect(mix).toHaveLength(STEPS.length);
      expect(keepsWork(mix)).toBe(true);
      for (const { where, from, to } of arrowsOf(RING)) {
        const now = arrowsOf(mix).find((arrow) => arrow.where === where);
        expect([now?.from, now?.to]).toEqual(turns[where] ? [to, from] : [from, to]);
      }
      return orderOf(arrowsOf(mix)) === null;
    });
    expect(rings).toEqual([0, 7]);
    expect(turned({ shop: false, web: false, app: false })).toEqual(RING);
    expect(turned({ shop: false, web: false, app: true })).toEqual(GOOD);
  });

  it("walk around the ring and come back to the start", () => {
    const arrows = AROUND.map((where) => arrowsOf(RING).find((arrow) => arrow.where === where));
    expect([...AROUND].sort()).toEqual([...PLACES].sort());
    arrows.forEach((arrow, i) => {
      expect(arrow?.to).toBe(arrows[(i + 1) % arrows.length]?.from);
    });
  });
});

type Picture = Drawing<Tone>;
const NOTHING: FirstParams = { shot: 0, one: 0, two: 0, shop: 0, web: 0, app: 0 };
const at = (shot: string, more: Partial<FirstParams> = {}): FirstParams => ({
  ...NOTHING,
  shot: shotOf(shot),
  ...more,
});
const formsOf = (p: FirstParams): readonly Picture[] => [model(p).drawing, model(p).tall];
/** Half of the width of each form. */
const RIGHTS = [800 / 9, 40] as const;

const LAST = filmAfter(0, 0).names.length - 1;
const params: fc.Arbitrary<FirstParams> = fc.record({
  // Each shot, and moments between two shots.
  shot: fc.integer({ min: 0, max: LAST * 20 }).map((n) => n / 20),
  one: fc.nat(4),
  two: fc.nat(4),
  shop: fc.constant(0),
  web: fc.constant(0),
  app: fc.constant(0),
});
const turns = fc.record({ shop: fc.nat(1), web: fc.nat(1), app: fc.nat(1) });

const middleOf = (picture: Picture, key: string): Place => {
  const { left, right, top, bottom } = boxOf(picture, key);
  return [(left + right) / 2, (top + bottom) / 2];
};
/** All surfaces, also the moving ones. */
const surfacesOf = ({ surfaces, moving }: Picture) => [...surfaces, ...(moving?.surfaces ?? [])];
const hasSurface = (picture: Picture, key: string): boolean =>
  surfacesOf(picture).some((surface) => surface.key === key);

/** The tip of an arrow is the corner in the middle of its outline. The start is in the middle between its ends. */
function endsOfArrow(picture: Picture, key: string): readonly [start: Place, tip: Place] {
  const outline = surfacesOf(picture).find((surface) => surface.key === key)?.outline ?? [];
  const [first = [0, 0], last = [0, 0]] = [outline[0], outline.at(-1)] as [Place, Place];
  return [
    [(first[0] + last[0]) / 2, (first[1] + last[1]) / 2],
    outline[(outline.length - 1) / 2] ?? [0, 0],
  ];
}

/** The one of these surfaces that is the nearest to a place. */
function nearest(picture: Picture, keys: readonly string[], [x, y]: Place): string | undefined {
  const far = (key: string): number => {
    const [mx, my] = middleOf(picture, key);
    return Math.hypot(mx - x, my - y);
  };
  return [...keys].sort((a, b) => far(a) - far(b))[0];
}

/** Each arrow of the mix goes from its first person to its second one, in its groove and between the people. */
function checkArrows(picture: Picture, mix: Mix): void {
  for (const { where, from, to } of arrowsOf(mix)) {
    const steps = PEOPLE.filter((person) => WORK[person].includes(where));
    const [start, tip] = endsOfArrow(picture, `tie ${where}`);
    const keys = steps.map((person) => `${person} ${where}`);
    expect(nearest(picture, keys, start)).toBe(`${from} ${where}`);
    expect(nearest(picture, keys, tip)).toBe(`${to} ${where}`);
    expect(tip[0], "time goes to the right").toBeGreaterThan(start[0]);
    const [begin, end] = endsOfArrow(picture, `arrow ${where}`);
    expect(nearest(picture, PEOPLE, begin)).toBe(from);
    expect(nearest(picture, PEOPLE, end)).toBe(to);
    expect(textOf(picture, `arrow ${where}`)?.toLowerCase()).toBe(where);
  }
}

describe("the picture", () => {
  it("has the steps of each mix in the order of time", () => {
    for (const [shot, mix] of [
      ["turns", GOOD],
      ["fly 3", GOOD],
      ["order", takingTurns(["Cem", "Ada", "Ben"])],
      ["ring", RING],
    ] as const) {
      for (const picture of formsOf(at(shot))) {
        const byTime = STEPS.map(({ id }) => id).sort(
          (a, b) => middleOf(picture, a)[0] - middleOf(picture, b)[0],
        );
        expect(byTime).toEqual(mix.map(({ id }) => id));
        for (const { id, person, where } of STEPS) {
          expect(textOf(picture, `${id} name`)).toBe(person);
          expect(middleOf(picture, id)[1]).toBeCloseTo(middleOf(picture, `groove ${where}`)[1], 9);
        }
      }
    }
  });

  it("has each step below its time on the clock", () => {
    for (const [shot, mix] of [
      ["turns", GOOD],
      ["ring", RING],
    ] as const) {
      for (const picture of formsOf(at(shot))) {
        mix.forEach(({ id }, i) => {
          expect(textOf(picture, `time ${i + 1}`)).toBe(`9:0${i + 1}`);
          const clock = picture.labels.find(({ key }) => key === `time ${i + 1}`);
          expect(Math.abs((clock?.at[0] ?? 0) - middleOf(picture, id)[0])).toBeLessThan(1);
        });
      }
    }
    // The steps that slide apart do not lie at their true times, so the clock is not there.
    for (const picture of formsOf(at("order"))) {
      expect(textOf(picture, "time 1")).toBeUndefined();
    }
  });

  it("has an arrow for each price from the first person to the second one", () => {
    for (const [shot, mix] of [
      ["fly 3", GOOD],
      ["order", GOOD],
      ["ring", RING],
    ] as const) {
      for (const picture of formsOf(at(shot))) {
        checkArrows(picture, mix);
      }
    }
  });

  test.prop([turns])(
    "turns the arrows of the person, and shows the order without a ring",
    (own) => {
      const p = at("try", own);
      const mix = turned({ shop: own.shop === 1, web: own.web === 1, app: own.app === 1 });
      const order = orderOf(arrowsOf(mix));
      for (const picture of formsOf(p)) {
        checkArrows(picture, mix);
        // The steps keep their mix. So no line and no words below them say that they lie apart.
        expect(picture.lines).toEqual([]);
        expect(textOf(picture, "order 0")).toBeUndefined();
        expect(picture.areas.map(({ pressed }) => pressed)).toEqual(
          PLACES.map((where) => own[where] === 1),
        );
        // A click on a price turns the arrow of this price.
        expect(picture.areas.map(({ set }) => set)).toEqual(
          PLACES.map((where) => ({ [where]: 1 })),
        );
        PLACES.forEach((where, i) => {
          const heights = picture.areas[i]?.corners.map(([, y]) => y) ?? [];
          const { top, bottom } = boxOf(picture, `groove ${where}`);
          expect(Math.min(...heights)).toBeCloseTo(top, 6);
          expect(Math.max(...heights)).toBeCloseTo(bottom, 6);
        });
      }
      expect(model(p).turned.order).toEqual(order);
    },
  );

  it("brings a copy of each price to the people, with its arrow in the same direction", () => {
    const flies = PLACES.map((_, i) => shotOf(`fly ${i + 1}`) - 0.5);
    flies.forEach((shot, i) => {
      const arrow = arrowsOf(GOOD).find(({ where }) => where === PLACES[i]);
      for (const picture of formsOf({ ...NOTHING, shot })) {
        const copies = PEOPLE.map((person) => `copy ${person} ${arrow?.where}`).filter((key) =>
          hasSurface(picture, key),
        );
        expect(copies).toHaveLength(2);
        const [start, tip] = endsOfArrow(picture, `copy ${arrow?.where}`);
        expect(nearest(picture, copies, start)).toBe(`copy ${arrow?.from} ${arrow?.where}`);
        expect(nearest(picture, copies, tip)).toBe(`copy ${arrow?.to} ${arrow?.where}`);
      }
    });
  });

  it("has the people in a row from the first to the last one, and each arrow goes forward", () => {
    for (const picture of formsOf(at("order"))) {
      const row = [...PEOPLE].sort((a, b) => middleOf(picture, a)[0] - middleOf(picture, b)[0]);
      expect(row).toEqual(["Cem", "Ada", "Ben"]);
      expect(new Set(PEOPLE.map((person) => middleOf(picture, person)[1])).size).toBe(1);
      for (const where of PLACES) {
        const [start, tip] = endsOfArrow(picture, `arrow ${where}`);
        expect(tip[0]).toBeGreaterThan(start[0]);
      }
      // The lines below the grooves are below the steps of their person.
      row.forEach((person, i) => {
        const line = picture.lines.find(({ key }) => key === `bar ${i}`)?.points ?? [];
        const [from = 0, to = 0] = line.map(([x]) => x);
        for (const { id } of STEPS.filter((step) => step.person === person)) {
          const { left, right } = boxOf(picture, id);
          expect(left).toBeGreaterThanOrEqual(from - 1e-9);
          expect(right).toBeLessThanOrEqual(to + 1e-9);
        }
        // The words are below the line. They are the answer, so they are cream.
        const words = picture.labels.find(({ key }) => key === `order ${i}`);
        expect(words && textOf(picture, words.key)).toBe(
          i === 0 ? `${person} first` : `then ${person}`,
        );
        expect(words?.parts[0]?.tone).toBe("answer");
        expect(Math.abs((words?.at[0] ?? 0) - (from + to) / 2)).toBeLessThan((to - from) / 2);
      });
    }
  });

  it("never draws an arrow over a person that it does not join", () => {
    for (const shot of ["fly 3", "row", "order", "ring"]) {
      for (const picture of formsOf(at(shot))) {
        for (const { where, from, to } of arrowsOf(shot === "ring" ? RING : GOOD)) {
          const outline =
            surfacesOf(picture).find((surface) => surface.key === `arrow ${where}`)?.outline ?? [];
          for (const person of PEOPLE.filter((one) => one !== from && one !== to)) {
            const { left, right } = boxOf(picture, person);
            const [x, y] = middleOf(picture, person);
            // Also between two corners: a straight arrow has corners only at its ends.
            outline.forEach(([ax, ay], i) => {
              const [bx, by] = outline[(i + 1) % outline.length] ?? [ax, ay];
              for (let k = 0; k <= 1; k += 0.05) {
                const far = Math.hypot(ax + k * (bx - ax) - x, ay + k * (by - ay) - y);
                expect(far, shot).toBeGreaterThan((right - left) / 2);
              }
            });
          }
        }
      }
    }
  });

  it("has the name of each price near the middle of its arrow, on the outer side of the ring", () => {
    for (const picture of formsOf(at("ring"))) {
      const [xs, ys] = [0, 1].map((i) => PEOPLE.map((person) => middleOf(picture, person)[i] ?? 0));
      const mean = (all: readonly number[] = []) => all.reduce((a, b) => a + b, 0) / all.length;
      const [mx, my] = [mean(xs), mean(ys)];
      for (const where of PLACES) {
        const [start, tip] = endsOfArrow(picture, `arrow ${where}`);
        const [ax, ay] = [(start[0] + tip[0]) / 2, (start[1] + tip[1]) / 2];
        const [x = 0, y = 0] =
          labelsOf(picture).find(({ key }) => key === `arrow ${where}`)?.at ?? [];
        expect(Math.hypot(x - ax, y - ay)).toBeLessThan(12);
        expect(Math.hypot(x - mx, y - my)).toBeGreaterThan(Math.hypot(ax - mx, ay - my));
      }
    }
  });

  it("looks at the first person, then asks again without this person", () => {
    const [first, second, third] = ["Cem", "Ada", "Ben"] as const;
    const between = arrowsOf(GOOD).filter(({ from, to }) => from !== first && to !== first);
    expect(between.map(({ from, to }) => [from, to])).toEqual([[second, third]]);
    const brightIn = (shot: string): readonly (readonly string[])[] =>
      formsOf(at(shot)).map((picture) =>
        [...PLACES.map((where) => `arrow ${where}`), ...PEOPLE].filter(
          (own) => picture.surfaces.find((surface) => surface.key === own)?.light === 1,
        ),
      );
    for (const bright of brightIn("winner")) {
      expect(bright.filter((key) => !key.startsWith("arrow"))).toEqual([first]);
    }
    for (const bright of brightIn("next")) {
      expect(bright).toEqual([...between.map(({ where }) => `arrow ${where}`), second, third]);
    }
  });

  it("has no jump: only a copy comes at once, where its steps lie, and goes where the people are", () => {
    for (const form of ["drawing", "tall"] as const) {
      const jumps = jumpsOf((shot) => model({ ...NOTHING, shot })[form], LAST);
      const landings = PLACES.flatMap((_, i) => [
        shotOf(`fly ${i + 1}`) - 1,
        shotOf(`fly ${i + 1}`),
      ]);
      const others = jumps.filter(
        (jump) => !landings.some((shot) => jump.endsWith(` at ${shot.toFixed(3)}`)),
      );
      expect(others).toEqual([]);
      // The name of a price is there before its copy lands.
      expect(jumps.filter((jump) => jump.startsWith("text arrow"))).toEqual([]);
    }
  });

  test.prop([params])("never lets two steps in one groove pass or touch", (p) => {
    for (const picture of formsOf(p)) {
      for (const where of PLACES) {
        const [a, b] = STEPS.filter(
          (step) => step.where === where && hasSurface(picture, step.id),
        ).map(({ id }) => boxOf(picture, id));
        expect(a === undefined || b === undefined || a.right < b.left || b.right < a.left).toBe(
          true,
        );
      }
    }
  });

  test.prop([params])(
    "keeps its words and its people in the picture, without a double key",
    (p) => {
      formsOf(p).forEach((picture, i) => {
        const own = new Set<string>([...labelsOf(picture).map(({ key }) => key), ...PEOPLE]);
        expect(outsideOf(picture, RIGHTS[i] ?? 0).filter((key) => own.has(key))).toEqual([]);
        expect(doubleKeys(picture)).toEqual([]);
      });
    },
  );

  it("is completely in its frame at each moment of rest", () => {
    for (let shot = 0; shot <= LAST; shot += 1) {
      formsOf({ ...NOTHING, shot }).forEach((picture, i) => {
        expect(outsideOf(picture, RIGHTS[i] ?? 0), `${shot}`).toEqual([]);
      });
    }
  });

  test.prop([params])("moves without a jump", (p) => {
    const near = { ...p, shot: Math.max(0, p.shot - 1e-6) };
    for (const [i, picture] of formsOf(p).entries()) {
      const before = formsOf(near)[i] ?? picture;
      for (const person of PEOPLE.filter((key) =>
        [picture, before].every((d) => hasSurface(d, key)),
      )) {
        const [a, b] = [middleOf(picture, person), middleOf(before, person)];
        expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(0.01);
      }
      for (const where of PLACES) {
        const [a, b] = [picture, before].map((d) =>
          d.labels.find(({ key }) => key === `arrow ${where}`),
        );
        if (a !== undefined && b !== undefined) {
          expect(Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1])).toBeLessThan(0.01);
        }
      }
    }
  });
});

describe("the questions", () => {
  /** The caption after an answer to a question. */
  const replyTo = (key: "one" | "two", answer: number): string => {
    const asked = Array.from({ length: Math.ceil(scene.duration * 4) }, (_, i) => i / 4)
      .map((t) => scene.frame(t, {}).question)
      .find((question) => question?.key === key);
    return scene.frame(asked?.resumeAt ?? 0, answer === 0 ? {} : { [key]: answer }).caption;
  };
  /** The answers in the order of the buttons. */
  const answers: readonly (Person | "nobody")[] = [...PEOPLE, "nobody"];
  const firsts = (mix: Mix): readonly string[] => {
    const first = PEOPLE.filter((person) => arrowsOf(mix).every(({ to }) => to !== person));
    return first.length === 0 ? ["nobody"] : first;
  };

  it.each([
    ["one", GOOD],
    ["two", RING],
  ] as const)("say yes only to the right answer of question %s", (key, mix) => {
    expect(firsts(mix)).toHaveLength(1);
    answers.forEach((answer, i) => {
      const reply = replyTo(key, i + 1);
      expect(reply.startsWith("Right"), reply).toBe(firsts(mix).includes(answer));
      const person = /^Not (\w+)\. (\w+) comes before \1\.$/.exec(reply);
      if (person !== null) {
        expect(person[1]).toBe(answer);
        expect(arrowsOf(mix).some(({ from, to }) => from === person[2] && to === answer)).toBe(
          true,
        );
      }
    });
    expect(replyTo(key, 0)).not.toMatch(/^Right|^Not/);
  });

  it.each([
    ["one", "chosen", GOOD],
    ["two", "chosen now", RING],
  ] as const)("show the arrows that go to the person of answer %s", (key, shot, mix) => {
    PEOPLE.forEach((person, i) => {
      const before = arrowsOf(mix).filter(({ to }) => to === person);
      const bright = [
        ...before.map(({ where }) => `arrow ${where}`),
        ...[person, ...before.map(({ from }) => from)],
      ];
      for (const picture of formsOf(at(shot, { [key]: i + 1 }))) {
        const lights = [...PLACES.map((where) => `arrow ${where}`), ...PEOPLE].filter(
          (own) => picture.surfaces.find((surface) => surface.key === own)?.light === 1,
        );
        expect(lights.sort()).toEqual([...new Set(bright)].sort());
      }
    });
  });

  it("can be answered with a click on a person or on the word Nobody", () => {
    for (const [shot, key] of [
      ["who", "one"],
      ["who now", "two"],
    ] as const) {
      for (const picture of formsOf(at(shot))) {
        const areas = picture.areas.filter(({ set }) => Object.keys(set).includes(key));
        expect(areas.map(({ label, set }) => [label, set[key]])).toEqual([
          ["Ada", 1],
          ["Ben", 2],
          ["Cem", 3],
          ["Nobody", 4],
        ]);
        // Each place for a click lies on the person or on the word.
        [...PEOPLE, "nobody"].forEach((name, i) => {
          const corners = areas[i]?.corners ?? [];
          const [mx, my] = middleOf(picture, name);
          const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
          expect((Math.min(...xs) + Math.max(...xs)) / 2).toBeCloseTo(mx, 6);
          expect((Math.min(...ys) + Math.max(...ys)) / 2).toBeCloseTo(my, 6);
        });
        // The word does not lie on an arrow.
        const { left, right, top, bottom } = boxOf(picture, "nobody");
        for (const { outline } of surfacesOf(picture).filter(({ key }) =>
          key.startsWith("arrow"),
        )) {
          expect(outline.some(([x, y]) => left < x && x < right && top < y && y < bottom)).toBe(
            false,
          );
        }
      }
    }
  });
});

describe("the captions", () => {
  /** The only row of the people that keeps all arrows of a mix. */
  const rowOf = (mix: Mix): readonly Person[] => {
    const rows = TURNS.filter((row) =>
      arrowsOf(mix).every(({ from, to }) => row.indexOf(from) < row.indexOf(to)),
    );
    expect(rows).toHaveLength(1);
    return rows[0] ?? [];
  };

  it("give the people in the order of the arrows", () => {
    const all = new Set(
      Array.from(
        { length: Math.ceil(scene.duration * 4) },
        (_, i) => scene.frame(i / 4, {}).caption,
      ),
    );
    const [first, second, third] = rowOf(GOOD);
    expect(all).toContain(`No arrow goes to ${first}.`);
    expect(all).toContain(`${first} goes first. Now ask again.`);
    expect(all).toContain(`${second} is next, and ${third} is last.`);
    expect(NOTES.started).toBe(
      `On the clock, ${GOOD[0]?.person} was first. In turns, ${first} is.`,
    );
  });

  it("stand at the shot that shows what they say", () => {
    const said: Readonly<Record<string, string>> = {
      "Is this mix as good as taking turns?": "turns",
      "Now each arrow goes forward.": "row",
      "Two people in two rows can pass.": "apart",
      "In one row, the order stays.": "apart",
      "It is as good as taking turns.": "started",
      "In the app, Ben is now before Cem.": "app turned",
      "An arrow goes to each of them.": "each",
      "The arrows make a ring.": "ring",
      "Any two fit. These three do not.": "ring",
      "No order keeps all three arrows.": "stuck",
      "This is the precedence graph.": "graph",
      "A ring: not conflict serializable.": "name",
      "With a ring, prices can be wrong.": "wrong",
    };
    const seen = restsOf(scene);
    for (const [words, shot] of Object.entries(said)) {
      expect(seen.get(words), words).toBe(shotOf(shot));
    }
  });

  test.prop([turns])("say in the last step what the arrows of the person make", (own) => {
    const mix = turned({ shop: own.shop === 1, web: own.web === 1, app: own.app === 1 });
    const { caption } = scene.frame(scene.duration, own);
    if (own.shop + own.web + own.app === 0) {
      expect(caption).toBe("Can you open the ring?");
    } else if (own.shop + own.web + own.app === 3) {
      expect(caption).toBe("A ring again. Nobody can be first.");
    } else {
      expect(caption).toBe(`No ring: ${rowOf(mix).join(", then ")}.`);
    }
  });

  it("name the two people of the bright price in the order of their steps", () => {
    let checked = 0;
    for (let t = 0.25; t < scene.duration; t += 0.25) {
      const [now, before] = [scene.frame(t, {}), scene.frame(t - 0.1, {})];
      const { drawing } = model(now.params as FirstParams);
      const [where, other] = PLACES.filter((place) =>
        STEPS.some(
          (step) =>
            step.where === place &&
            drawing.surfaces.find(({ key }) => key === step.id)?.light === 1,
        ),
      );
      const said = /(\w+)(?:'s turn)? (?:comes|is|is now) before (\w+?)(?:'s)?\.$/.exec(
        now.caption,
      );
      const uses = /^(\w+) uses the price that (\w+) wrote\.$/.exec(now.caption);
      const names = said?.slice(1, 3) ?? uses?.slice(1, 3).reverse();
      const isRest =
        Number.isInteger(now.params.shot) &&
        now.params.shot === before.params.shot &&
        now.caption === before.caption;
      if (isRest && names !== undefined && where !== undefined && other === undefined) {
        const people = STEPS.filter((step) => step.where === where)
          .sort((a, b) => middleOf(drawing, a.id)[0] - middleOf(drawing, b.id)[0])
          .map(({ person }) => person);
        expect(names, now.caption).toEqual(people);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(20);
  });
});
