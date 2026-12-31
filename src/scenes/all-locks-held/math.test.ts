import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing } from "../../math/drawing";
import { clockAt } from "../../math/parts";
import { between } from "../../test/arbitraries";
import { restsOf } from "../../test/film";
import { boxOf, doubleKeys, jumpsOf, labelsOf, outsideOf, textOf } from "../../test/picture";
import { type LockParams, model, type Tone } from "./math";
import { ANSWERS } from "./math/draw";
import { FILM, LOCKS, type LockId, NOTES, shotOf, TIMES } from "./math/film";
import { placeOf, TALL, WIDE } from "./math/form";
import {
  allHeld,
  EACH,
  HAT,
  KEPT,
  type Lock,
  orderOf,
  PEOPLE,
  type Person,
  priceAt,
  type Row,
  type Run,
  runOf,
  SHARED,
  START,
  STUCK,
  TO_THE_END,
  WAITS_FOR,
} from "./math/locks";
import { scene } from "./scene";

/** Any work on a price: times a number, and then plus a number. With whole numbers, there is no rounding. */
interface Work {
  readonly times: number;
  readonly plus: number;
}
type Free = Lock<string, string> & { readonly work: Work };
const does = (price: number, { times, plus }: Work): number => (price * times + plus) % 1009;

const isOver = (a: Lock<string, string>, b: Lock<string, string>): boolean =>
  a.row === b.row && a.from <= b.to && b.from <= a.to;

/** Up to four people with up to four prices. A lock comes in only if nobody holds its price at this time. */
const runs: fc.Arbitrary<readonly Free[]> = fc
  .array(
    fc.record({
      person: fc.constantFrom("Ada", "Ben", "Cem", "Eva"),
      row: fc.constantFrom("a", "b", "c", "d"),
      from: fc.integer({ min: 1, max: 12 }),
      long: fc.nat(8),
      part: between(0, 1),
      work: fc.record({ times: fc.integer({ min: 0, max: 5 }), plus: fc.nat(20) }),
    }),
    { minLength: 1, maxLength: 12 },
  )
  .map((all) =>
    all.reduce<Free[]>((run, { long, part, ...more }) => {
      const lock = { ...more, to: more.from + long, step: more.from + Math.round(part * long) };
      const isFree = run.every(
        (other) =>
          !isOver(other, lock) && !(other.person === lock.person && other.row === lock.row),
      );
      if (isFree) {
        run.push(lock);
      }
      return run;
    }, []),
  );

/** The prices after the steps, in the order of the list. */
function endOf(steps: readonly Free[]): Readonly<Record<string, number>> {
  const prices: Record<string, number> = { a: 100, b: 200, c: 300, d: 400 };
  for (const { row, work } of steps) {
    prices[row] = does(prices[row] ?? 0, work);
  }
  return prices;
}
const byTime = (run: readonly Free[]) => [...run].sort((a, b) => a.step - b.step);

/** The rule in the words of the book: after a person has let a lock go, this person takes no other one. */
const keepsTheRule = (run: Run<string, string>, person: string): boolean => {
  const own = run.filter((lock) => lock.person === person);
  return own.every((gone) => own.every((taken) => taken.from <= gone.to));
};
/** All orders of these people. */
const ordersOf = <Who>(all: readonly Who[]): readonly (readonly Who[])[] =>
  all.length === 0
    ? [[]]
    : all.flatMap((one, i) =>
        ordersOf(all.filter((_, k) => k !== i)).map((rest) => [one, ...rest]),
      );

describe("the rule", () => {
  test.prop([runs])(
    "says that a person has all locks at one minute exactly if none goes back before the last one comes",
    (run) => {
      for (const person of new Set(run.map((lock) => lock.person))) {
        const held = allHeld(run, person);
        expect(held !== null).toBe(keepsTheRule(run, person));
        if (held !== null) {
          for (const { from, to } of run.filter((lock) => lock.person === person)) {
            expect(from).toBeLessThanOrEqual(held[0]);
            expect(held[1]).toBeLessThanOrEqual(to);
          }
        }
      }
    },
  );

  test.prop([runs])(
    "gives the same prices as one person after the other, in the order of the last lock",
    (run) => {
      const people = [...new Set(run.map(({ person }) => person))];
      const order = orderOf(run);
      expect(order !== null).toBe(people.every((person) => keepsTheRule(run, person)));
      if (order !== null) {
        expect([...order].sort()).toEqual([...people].sort());
        const turns = order.flatMap((who) => byTime(run.filter(({ person }) => person === who)));
        expect(endOf(turns)).toEqual(endOf(byTime(run)));
      }
    },
  );

  it("matters: without it, a mix can give prices that no order of the people gives", () => {
    const work: Readonly<Record<Person, Work>> = {
      Ada: { times: 1, plus: 7 },
      Ben: { times: 3, plus: 0 },
    };
    const free = EACH.map((lock) => ({
      ...lock,
      row: lock.row === "shop" ? "a" : "b",
      work: work[lock.person],
    }));
    const possible = ordersOf(PEOPLE).map((order) =>
      endOf(order.flatMap((who) => free.filter(({ person }) => person === who))),
    );
    expect(orderOf(free)).toBeNull();
    expect(possible).not.toContainEqual(endOf(byTime(free)));
  });
});

const ALL = { EACH, KEPT, HAT, TO_THE_END, STUCK } as const;
const TRIES = [
  { Ada: false, Ben: false },
  { Ada: true, Ben: false },
  { Ada: false, Ben: true },
  { Ada: true, Ben: true },
] as const;
const BOTH = (run: Run) => [priceAt(run, "shop"), priceAt(run, "web")];

/** The prices if the people of a run take turns in this order. A second way to calculate. */
function inTurns(run: Run, order: readonly Person[]): Readonly<Record<Row, number>> {
  const prices: Record<Row, number> = { ...START };
  for (const who of order) {
    for (const { person, row } of run) {
      if (person === who) {
        prices[row] = who === "Ada" ? prices[row] + 20 : prices[row] / 2;
      }
    }
  }
  return prices;
}

describe("the runs of the scene", () => {
  it.each([
    ...Object.entries(ALL),
    ...TRIES.map((keeps) => [JSON.stringify(keeps), runOf(keeps)] as const),
  ])("can be real: %s", (_, run) => {
    for (const lock of run) {
      expect(lock.from <= lock.step && lock.step <= lock.to).toBe(true);
      // Nobody else holds this price at the same time.
      expect(run.filter((other) => isOver(other, lock))).toEqual([lock]);
    }
    for (const person of PEOPLE) {
      const own = run.filter((lock) => lock.person === person).map(({ step }) => step);
      expect(new Set(own).size, "one step at a time").toBe(own.length);
    }
  });

  it("break the rule in the first one, and then keep it", () => {
    expect(PEOPLE.map((person) => allHeld(EACH, person))).toEqual([null, null]);
    expect(BOTH(EACH)).toEqual([40, 50]);
    for (const run of [KEPT, HAT, TO_THE_END]) {
      expect(orderOf(run)).toEqual(["Ada", "Ben"]);
      const { shop, web, hat } = inTurns(run, ["Ada", "Ben"]);
      expect([...BOTH(run), priceAt(run, "hat")]).toEqual([shop, web, hat]);
      expect(shop).toBe(web);
    }
    // Two orders give two different prices, so the order of the lines is a real statement.
    expect(inTurns(KEPT, ["Ben", "Ada"]).shop).not.toBe(inTurns(KEPT, ["Ada", "Ben"]).shop);
  });

  it("let Ben start first in the run with the hat", () => {
    const [ada, ben] = PEOPLE.map((person) =>
      Math.min(...HAT.filter((lock) => lock.person === person).map(({ from }) => from)),
    );
    expect(ben).toBeLessThan(ada ?? 0);
    expect(HAT.find(({ from }) => from === ben)?.row).toBe("hat");
  });

  it("keep all locks to the last step of the person, and no lock is shorter than before", () => {
    for (const person of PEOPLE) {
      const own = TO_THE_END.filter((lock) => lock.person === person);
      const last = Math.max(...own.map(({ step }) => step));
      expect(own.map(({ to }) => to)).toEqual(own.map(() => last));
    }
    const longer = TO_THE_END.map(({ person, row, from, to }) => {
      const before = KEPT.find((lock) => lock.person === person && lock.row === row);
      return to - from - ((before?.to ?? 0) - (before?.from ?? 0));
    });
    expect(Math.min(...longer)).toBeGreaterThanOrEqual(0);
    expect(longer.filter((more) => more > 0)).toHaveLength(2);
  });

  it("let both people wait for each other in the run that is stuck", () => {
    for (const row of SHARED) {
      const holder = STUCK.find((lock) => lock.row === row);
      expect(holder?.person).not.toBe(WAITS_FOR[row]);
      // The person who waits has the other lock, and does not let it go.
      const own = STUCK.filter(({ person }) => person === WAITS_FOR[row]);
      expect(own.map((lock) => [lock.row === row, lock.to])).toEqual([[false, 6]]);
    }
    // No lock goes back before the other one is there, so the rule is not broken.
    expect(STUCK.every(({ to }) => to === TIMES)).toBe(true);
  });

  it("agree in the last step only if both people keep the rule", () => {
    expect(TRIES.map((keeps) => BOTH(runOf(keeps)))).toEqual([
      [40, 50],
      [50, 40],
      [40, 50],
      [40, 40],
    ]);
    for (const keeps of TRIES) {
      const run = runOf(keeps);
      expect(PEOPLE.map((person) => allHeld(run, person) !== null)).toEqual([keeps.Ada, keeps.Ben]);
      expect(run).toHaveLength(4);
    }
  });
});

type Picture = Drawing<Tone>;
const NOTHING: LockParams = { shot: 0, enough: 0, first: 0, ada: 0, ben: 0 };
const at = (shot: string, more: Partial<LockParams> = {}): LockParams => ({
  ...NOTHING,
  shot: shotOf(shot),
  ...more,
});
const FORMS = [WIDE, TALL] as const;
const formsOf = (p: LockParams) =>
  [model(p).drawing, model(p).tall].map((picture, i) => ({
    picture,
    form: FORMS[i] ?? WIDE,
    /** Half of the width of the form. */
    right: [800 / 9, 40][i] ?? 0,
  }));
const LAST = FILM.names.length - 1;
const params: fc.Arbitrary<LockParams> = fc.oneof(
  fc.record({
    // Each shot, and moments between two shots.
    shot: fc.integer({ min: 0, max: LAST * 20 }).map((n) => n / 20),
    enough: fc.nat(2),
    first: fc.nat(2),
    ada: fc.constant(0),
    ben: fc.constant(0),
  }),
  fc.record({
    shot: fc.constant(LAST),
    enough: fc.constant(0),
    first: fc.constant(0),
    ada: fc.nat(1),
    ben: fc.nat(1),
  }),
);

const surfacesOf = ({ surfaces, moving }: Picture) => [...surfaces, ...(moving?.surfaces ?? [])];
const surfaceOf = (picture: Picture, key: string) =>
  surfacesOf(picture).find((surface) => surface.key === key);
const has = (picture: Picture, key: string): boolean =>
  surfacesOf(picture).some((surface) => surface.key === key);
const middleOf = (picture: Picture, key: string): number => {
  const { left, right } = boxOf(picture, key);
  return (left + right) / 2;
};
/** The upright line of a person: its place, and its two ends. A piece in which Ben waits can cut it. */
function lineOf(picture: Picture, person: Person) {
  const own = picture.lines.filter(({ key }) => key.startsWith(`line ${person}`));
  const points = own.flatMap(({ points: all }) => all);
  return points.length === 0
    ? null
    : {
        x: [...new Set(points.map(([x]) => x))],
        top: Math.min(...points.map(([, y]) => y)),
        bottom: Math.max(...points.map(([, y]) => y)),
      };
}
const idOf = ({ person, row }: Lock): LockId => `${person} ${row}`;

/** The picture shows the locks, the steps, the lines and the prices of a run that is over. */
function checkRun(p: LockParams, run: Run, isSlid: boolean): void {
  for (const { picture, form } of formsOf(p)) {
    const minute = placeOf(form, 2) - placeOf(form, 1);
    expect(LOCKS.map(({ id }) => id).filter((id) => has(picture, id))).toEqual(
      LOCKS.map(({ id }) => id).filter((id) => run.some((lock) => idOf(lock) === id)),
    );
    for (const lock of run) {
      const id = idOf(lock);
      const bar = boxOf(picture, `lock ${id}`);
      const step = boxOf(picture, id);
      const row = boxOf(picture, `row ${lock.row}`);
      // The lock is as long as its time, and its step lies in it.
      expect(Math.abs(bar.left - placeOf(form, lock.from - 0.5))).toBeLessThan(0.05 * minute);
      expect(Math.abs(bar.right - placeOf(form, lock.to + 0.5))).toBeLessThan(0.05 * minute);
      expect([bar.top, bar.bottom]).toEqual([row.top, row.bottom]);
      for (const key of [id, `lock ${id}`]) {
        expect(surfaceOf(picture, key)?.tone, key).toBe(lock.person);
      }
      expect(bar.left < step.left && step.right < bar.right, id).toBe(true);
      expect(bar.top < step.top && step.bottom < bar.bottom, id).toBe(true);
      expect(textOf(picture, `${id} name`)).toBe(lock.person);
      expect(textOf(picture, `${id} change`)).toBe(lock.person === "Ada" ? "+ 20" : "half");
      const held = allHeld(run, lock.person);
      expect(middleOf(picture, id)).toBeCloseTo(
        placeOf(form, isSlid ? (held?.[0] ?? 0) : lock.step),
        6,
      );
    }
    for (const person of PEOPLE) {
      const line = lineOf(picture, person);
      const held = allHeld(run, person);
      expect(line !== null, person).toBe(held !== null);
      if (line !== null && held !== null) {
        expect(line.x).toEqual([placeOf(form, held[0])]);
        // The line goes through all locks of the person.
        for (const lock of run.filter((one) => one.person === person)) {
          const { left, right, top, bottom } = boxOf(picture, `lock ${idOf(lock)}`);
          expect(left < (line.x[0] ?? 0) && (line.x[0] ?? 0) < right).toBe(true);
          expect(line.top < top && bottom < line.bottom).toBe(true);
        }
      }
    }
    for (const row of new Set(run.map((lock) => lock.row))) {
      expect(Number(textOf(picture, `price ${row}`))).toBe(priceAt(run, row));
    }
    // The line between the two prices is there exactly if they are equal, and then they are cream.
    const [shop, web] = BOTH(run);
    expect(picture.lines.some(({ key }) => key === "equal")).toBe(shop === web);
    for (const row of ["shop", "web"]) {
      const text = labelsOf(picture).find(({ key }) => key === `price ${row}`);
      expect(text?.parts[0]?.tone).toEqual({
        from: "text",
        to: "answer",
        k: shop === web ? 1 : 0,
      });
    }
  }
}

describe("the picture", () => {
  it.each([
    ["Ada web", EACH, false],
    ["agree", KEPT, false],
    ["order", KEPT, true],
    ["hat slide", HAT, true],
    ["taken back", TO_THE_END, false],
  ] as const)("shows the run in the shot %s", (shot, run, isSlid) => {
    checkRun(at(shot), run, isSlid);
  });

  test.prop([fc.nat(1), fc.nat(1)])("shows the run of the person in the last step", (ada, ben) => {
    const p = at("try", { ada, ben });
    const keeps = { Ada: ada === 1, Ben: ben === 1 };
    checkRun(p, runOf(keeps), false);
    const { own } = model(p);
    expect(own.early).toEqual(PEOPLE.filter((person) => !keeps[person]));
    for (const { picture } of formsOf(p)) {
      expect(picture.areas.map(({ set, pressed }) => [set, pressed])).toEqual([
        [{ ada: 1 }, keeps.Ada],
        [{ ben: 1 }, keeps.Ben],
      ]);
      // The order has a meaning only if both people keep the rule.
      const words = PEOPLE.map((person) => textOf(picture, `order ${person}`));
      expect(words).toEqual(
        ada === 1 && ben === 1 ? ["Ada first,", "then Ben"] : [undefined, undefined],
      );
    }
  });

  it("puts the words of the order below the lines", () => {
    for (const shot of ["order", "hat slide"]) {
      for (const { picture } of formsOf(at(shot))) {
        const texts = PEOPLE.map((person) =>
          labelsOf(picture).find(({ key }) => key === `order ${person}`),
        );
        expect(texts.map((text) => text && textOf(picture, text.key))).toEqual([
          "Ada first,",
          "then Ben",
        ]);
        expect(texts.map((text) => text?.parts[0]?.tone)).toEqual(["answer", "answer"]);
        PEOPLE.forEach((person, i) => {
          expect(texts[i]?.at[1]).toBeGreaterThan(lineOf(picture, person)?.bottom ?? 0);
        });
      }
    }
  });

  it.each([
    ["Ben too", KEPT],
    ["all work", HAT],
    ["taken back", TO_THE_END],
  ] as const)("lets Ben wait while Ada holds the price in the shop: %s", (shot, run) => {
    const [ada, ben] = PEOPLE.map((person) =>
      run.find((lock) => lock.person === person && lock.row === "shop"),
    );
    for (const { picture, form } of formsOf(at(shot))) {
      const wait = boxOf(picture, "wait shop");
      const mine = boxOf(picture, "lock Ben shop");
      expect(wait.right).toBeLessThan(mine.left);
      expect(mine.left - wait.right).toBeLessThan(0.1 * (placeOf(form, 2) - placeOf(form, 1)));
      // Ada holds the price at each of these minutes.
      expect(wait.left).toBeGreaterThanOrEqual(boxOf(picture, "lock Ada shop").left);
      expect(ben?.from).toBe((ada?.to ?? 0) + 1);
      expect(textOf(picture, "wait shop words")).toBe("Ben waits");
      expect(has(picture, "wait web")).toBe(false);
    }
  });

  it("shows two people who wait for each other", () => {
    for (const { picture, form } of formsOf(at("stuck"))) {
      expect(LOCKS.map(({ id }) => id).filter((id) => has(picture, id))).toEqual(
        LOCKS.map(({ id }) => id).filter((id) => STUCK.some((lock) => idOf(lock) === id)),
      );
      for (const lock of STUCK) {
        const id = idOf(lock);
        const [bar, wait] = [boxOf(picture, `lock ${id}`), boxOf(picture, `wait ${lock.row}`)];
        expect(textOf(picture, `wait ${lock.row} words`)).toBe(
          `${lock.person === "Ada" ? "Ben" : "Ada"} waits`,
        );
        // The wait begins after the first step, and it has no end in the picture.
        expect(wait.left).toBeGreaterThan(boxOf(picture, id).right);
        expect([bar.right, wait.right]).toEqual([bar.right, bar.right]);
        expect(bar.right).toBeGreaterThan(placeOf(form, TIMES + 0.4));
        expect(Number(textOf(picture, `price ${lock.row}`))).toBe(priceAt(STUCK, lock.row));
      }
      expect(PEOPLE.map((person) => lineOf(picture, person))).toEqual([null, null]);
    }
  });

  it("lets nobody wait in the last step if a person breaks the rule", () => {
    for (const { Ada, Ben } of TRIES) {
      for (const { picture } of formsOf(at("try", { ada: Ada ? 1 : 0, ben: Ben ? 1 : 0 }))) {
        expect(has(picture, "wait shop")).toBe(Ada && Ben);
        expect(has(picture, "wait web")).toBe(false);
      }
    }
  });

  it("has the names of the rows and the times at their places", () => {
    for (const shot of ["start", "first"]) {
      for (const { picture, form } of formsOf(at(shot))) {
        const names = shot === "first" ? ["Shop", "Web", "Hat"] : ["Shop", "Web"];
        expect(["shop", "web", "hat"].flatMap((row) => textOf(picture, row) ?? [])).toEqual(names);
        for (let minute = 1; minute <= TIMES; minute++) {
          const time = labelsOf(picture).find(({ key }) => key === `time ${minute}`);
          expect(textOf(picture, `time ${minute}`)).toBe(`9:0${minute}`);
          expect(Math.abs((time?.at[0] ?? 0) - placeOf(form, minute))).toBeLessThan(0.5);
        }
      }
    }
  });

  it.each([
    ["Ada web", ["Ada", "Ben"]],
    ["between", ["Ben"]],
    ["line of Ada", ["Ada"]],
    ["line of Ben", ["Ben"]],
    ["hat slide", ["Ada", "Ben"]],
  ] as const)("makes the steps bright that the sentence is about: %s", (shot, people) => {
    for (const { picture } of formsOf(at(shot))) {
      for (const { id, person } of LOCKS.filter((lock) => has(picture, lock.id))) {
        const isBright = (people as readonly Person[]).includes(person);
        expect(surfaceOf(picture, id)?.light, id).toBe(isBright ? 1 : 0);
      }
    }
  });

  it("gives a pressed button the color of its person", () => {
    for (const { Ada, Ben } of TRIES) {
      for (const { picture } of formsOf(at("try", { ada: Ada ? 1 : 0, ben: Ben ? 1 : 0 }))) {
        const tones = picture.surfaces.filter(({ key }) => key.startsWith("keeps"));
        expect(tones.map(({ tone }) => tone)).toEqual([
          Ada ? "Ada" : "button",
          Ben ? "Ben" : "button",
        ]);
      }
    }
  });

  it("does not show the lines or their words before the question about the first turn", () => {
    for (const { picture } of formsOf(at("first"))) {
      expect(PEOPLE.map((person) => lineOf(picture, person))).toEqual([null, null]);
      expect(textOf(picture, "order Ada")).toBeUndefined();
    }
    for (const { picture } of formsOf(at("enough"))) {
      // The web price is still the old one, so nothing shows the answer.
      expect(Number(textOf(picture, "price web"))).toBe(START.web);
      expect(has(picture, "Ben web")).toBe(false);
    }
  });

  it("has no jump: no part comes or goes at once", () => {
    for (const form of ["drawing", "tall"] as const) {
      expect(jumpsOf((shot) => model({ ...NOTHING, shot })[form], LAST)).toEqual([]);
    }
  });

  // Each fiftieth part of each motion: a random moment finds a short error only sometimes.
  const EVERY = Array.from({ length: 50 * LAST + 1 }, (_, part) => part / 50);

  it("never lets a step leave its lock", () => {
    for (const shot of EVERY) {
      for (const { picture } of formsOf({ ...NOTHING, shot })) {
        for (const { id } of LOCKS.filter((lock) => has(picture, lock.id))) {
          const [bar, step] = [boxOf(picture, `lock ${id}`), boxOf(picture, id)];
          if ((surfaceOf(picture, id)?.strength ?? 0) > 0.9) {
            expect(bar.left, `${id} at ${shot}`).toBeLessThan(step.left);
            expect(step.right, `${id} at ${shot}`).toBeLessThan(bar.right + 0.6);
          }
        }
      }
    }
  });

  it("never lets two people hold one price", () => {
    for (const shot of EVERY) {
      const { drawing } = model({ ...NOTHING, shot });
      for (const row of SHARED) {
        const [one, two] = PEOPLE.map((person) => `lock ${person} ${row}`)
          .filter((key) => has(drawing, key))
          .map((key) => boxOf(drawing, key));
        if (one !== undefined && two !== undefined) {
          expect(one.right <= two.left || two.right <= one.left, `${row} at ${shot}`).toBe(true);
        }
      }
    }
  });

  it("has a line between the two prices only while they are equal", () => {
    for (const shot of EVERY) {
      const { drawing } = model({ ...NOTHING, shot });
      const [shop, web] = SHARED.map((row) => textOf(drawing, `price ${row}`));
      const text = labelsOf(drawing).find(({ key }) => key === "price shop")?.parts[0]?.tone;
      if (shop !== web) {
        expect(
          drawing.lines.some(({ key }) => key === "equal"),
          `at ${shot}`,
        ).toBe(false);
        expect(text).toEqual({ from: "text", to: "answer", k: 0 });
      }
    }
  });

  it("changes a price together with its step", () => {
    for (const shot of EVERY) {
      const { drawing } = model({ ...NOTHING, shot });
      for (const row of SHARED) {
        // 60, plus 20 for Ada, and half for Ben, for the steps that show.
        const strengths = LOCKS.filter((lock) => lock.row === row).map(({ id, person }) => ({
          person,
          strength: surfaceOf(drawing, id)?.strength ?? 0,
        }));
        if (strengths.every(({ strength }) => strength < 0.05 || strength > 0.95)) {
          const there = strengths.filter(({ strength }) => strength > 0.5);
          const price = Number(textOf(drawing, `price ${row}`));
          const possible = ordersOf(there).map((order) =>
            order.reduce((sum, { person }) => (person === "Ada" ? sum + 20 : sum / 2), 60),
          );
          expect(possible, `${row} at ${shot}`).toContain(price);
        }
      }
    }
  });

  test.prop([params])("keeps everything in the picture, without a double key", (p) => {
    for (const { picture, right } of formsOf(p)) {
      expect(outsideOf(picture, right)).toEqual([]);
      expect(doubleKeys(picture)).toEqual([]);
    }
  });

  it("says in a small line what the rule is, and where it ends", () => {
    const said = {
      "Ada shop": "This lock: nobody else can use the price now.",
      slide: "The result stays: its lock keeps others out.",
      order: "Two-phase locking: first take, then only let go.",
      "taken back": "Until then, nobody uses what Ada may undo.",
      stuck: "A deadlock: the rule does not prevent it.",
    };
    for (const [shot, words] of Object.entries(said)) {
      for (const { picture } of formsOf(at(shot))) {
        const shown = labelsOf(picture).filter(({ key }) => key.startsWith("note "));
        expect(shown.map(({ key }) => textOf(picture, key))).toEqual([words]);
      }
    }
    expect(Object.values(NOTES)).toEqual(expect.arrayContaining(Object.values(said)));
  });

  it("goes right by luck in some mixes that break the rule", () => {
    // Ada and Ben with a lock for each step: the shop first, and then the web.
    const mixes = ["AABB", "ABAB", "ABBA", "BAAB", "BABA", "BBAA"].map((mix) => {
      const next: Record<Person, Row> = { Ada: "shop", Ben: "shop" };
      return [...mix].map((letter, i): Lock => {
        const person = letter === "A" ? "Ada" : "Ben";
        const row = next[person];
        next[person] = "web";
        return { person, row, from: i + 1, to: i + 1, step: i + 1 };
      });
    });
    const broken = mixes.filter((run) => orderOf(run) === null);
    expect(broken).toHaveLength(6);
    expect(broken.filter((run) => priceAt(run, "shop") === priceAt(run, "web"))).toHaveLength(4);
  });
});

describe("the questions", () => {
  /** The caption after an answer to a question. */
  const replyTo = (key: "enough" | "first", answer: number): string => {
    const asked = Array.from({ length: Math.ceil(scene.duration * 4) }, (_, i) => i / 4)
      .map((t) => scene.frame(t, {}).question)
      .find((question) => question?.key === key);
    return scene.frame(asked?.resumeAt ?? 0, answer === 0 ? {} : { [key]: answer }).caption;
  };

  it("say yes only to the right answers", () => {
    // A lock for each step is not enough: here is a mix in which the prices do not agree.
    const agrees = priceAt(EACH, "shop") === priceAt(EACH, "web");
    expect(ANSWERS.enough.map((_, i) => replyTo("enough", i + 1).startsWith("Right"))).toEqual([
      agrees,
      !agrees,
    ]);
    const first = orderOf(HAT)?.[0];
    expect(ANSWERS.first.map((_, i) => replyTo("first", i + 1).startsWith("Right"))).toEqual(
      PEOPLE.map((person) => person === first),
    );
    for (const key of ["enough", "first"] as const) {
      expect(replyTo(key, 0)).not.toMatch(/^Right|^No/);
    }
  });

  it("can be answered with a click on a pill", () => {
    for (const key of ["enough", "first"] as const) {
      for (const { picture } of formsOf(at(key))) {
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
      "Ada locks one price and adds 20.": "Ada shop",
      "Then Ada lets go, and Ben halves it.": "Ben shop",
      "40 in the shop, 50 on the web.": "Ada web",
      "Ben came in between Ada's locks.": "between",
      "Now Ada keeps the first lock.": "keeps",
      "At 9:02, Ada holds both locks.": "Ada has both",
      "Only then, Ada lets one go.": "lets go",
      "Ben waited, then does the same.": "Ben has both",
      "40 and 40. They agree.": "agree",
      "We can slide each step to its line.": "slide",
      "As if Ada went first, then Ben.": "order",
      "This time, Ben starts first.": "Ben starts",
      "Each takes all, then lets go.": "all work",
      "Ada has both locks at 9:03.": "line of Ada",
      "Ben has all three only at 9:05.": "line of Ben",
      "The last lock counts, not the start.": "hat slide",
      "Each lets go only when done.": "taken back",
      "What if Ben starts on the web?": "one lock each",
      "Now each waits for the other.": "stuck",
    };
    const seen = restsOf(scene);
    for (const [words, shot] of Object.entries(said)) {
      expect(seen.get(words), words).toBe(shotOf(shot));
    }
    expect(allHeld(KEPT, "Ada")?.[0]).toBe(2);
    expect(PEOPLE.map((person) => clockAt(allHeld(HAT, person)?.[0] ?? 0))).toEqual([
      "9:03",
      "9:05",
    ]);
  });

  it("say what the person made in the last step", () => {
    const words = ([ada, ben]: readonly [number, number]) =>
      scene.frame(scene.duration, { ada, ben }).caption;
    const sums = TRIES.map((keeps) => BOTH(runOf(keeps)).join(" and "));
    expect(words([0, 0])).toBe("Must both keep the first lock?");
    expect(words([1, 0])).toBe("If Ben starts, Ada gets in between.");
    expect(words([0, 1])).toBe("If Ada starts, Ben gets in between.");
    for (const [keeps, starter] of [
      [TRIES[1], "Ben"],
      [TRIES[2], "Ada"],
    ] as const) {
      // The four steps, in the order of time: the person who starts has the first and the last one.
      const people = [...runOf(keeps)].sort((a, b) => a.step - b.step).map(({ person }) => person);
      const other = starter === "Ada" ? "Ben" : "Ada";
      expect(people).toEqual([starter, other, other, starter]);
    }
    expect(words([1, 1])).toBe(`${sums[3]}. Both keep the rule.`);
  });
});
