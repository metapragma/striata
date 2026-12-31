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
  outsideOf,
  strengthOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { model, type Tone, type WaitParams } from "./math";
import { ANSWERS } from "./math/draw";
import { FILM, NOTES, QUESTIONS, type Question, type Shot, shotOf } from "./math/film";
import { TALL, WIDE } from "./math/form";
import {
  allStart,
  endOf,
  goesUp,
  type Held,
  holderOf,
  LEVELS,
  levelOf,
  type Member,
  NEEDS,
  onRing,
  PEOPLE,
  type Person,
  type Plan,
  type Plans,
  RING,
  RULED,
  THINGS,
  type Thing,
  turned,
  waitOf,
} from "./math/locks";
import { scene } from "./scene";

/**
 * A second way to calculate: a list with the holder of each thing. A person takes the next
 * thing of the plan if it has no holder, and a person with both things goes away.
 */
interface Table {
  readonly holders: Readonly<Partial<Record<Thing, Person>>>;
  /** The things that each person still wants. A person who is done is not in the list. */
  readonly wants: Readonly<Partial<Record<Person, readonly Thing[]>>>;
}
const startOf = (plans: Plans): Table => ({ holders: {}, wants: { ...plans } });

/** All tables that can come next, each with the person who made the move. */
function movesFrom({ holders, wants }: Table): readonly (readonly [Person, Table])[] {
  return PEOPLE.flatMap((person): readonly (readonly [Person, Table])[] => {
    const own = wants[person];
    if (own === undefined) {
      return [];
    }
    const [next, ...later] = own;
    if (next === undefined) {
      const { [person]: _, ...others } = wants;
      const kept = Object.fromEntries(Object.entries(holders).filter(([, who]) => who !== person));
      return [[person, { holders: kept, wants: others }]];
    }
    return holders[next] === undefined
      ? [
          [
            person,
            { holders: { ...holders, [next]: person }, wants: { ...wants, [person]: later } },
          ],
        ]
      : [];
  });
}
/** All tables that can come in any course from this one. */
function allFrom(start: Table): readonly Table[] {
  const seen = new Map<string, Table>();
  const open = [start];
  for (let table = open.pop(); table !== undefined; table = open.pop()) {
    const key = JSON.stringify(table);
    if (!seen.has(key)) {
      seen.set(key, table);
      open.push(...movesFrom(table).map(([, next]) => next));
    }
  }
  return [...seen.values()];
}
/** The people who are done in no course. */
const stuckIn = (table: Table): readonly Person[] => {
  const all = allFrom(table);
  return PEOPLE.filter((person) => all.every(({ wants }) => wants[person] !== undefined));
};
const canGetStuck = (plans: Plans): boolean =>
  allFrom(startOf(plans)).some((table) => stuckIn(table).length > 0);
const heldIn = ({ wants }: Table): Held =>
  Object.fromEntries(Object.entries(wants).map(([person, own]) => [person, 2 - own.length]));

const planOf: fc.Arbitrary<Plan> = fc
  .shuffledSubarray([...THINGS], { minLength: 2, maxLength: 2 })
  .map(([a = "Hat", b = "Bag"]): Plan => [a, b]);
const somePlans: fc.Arbitrary<Plans> = fc
  .record({ Ada: planOf, Ben: planOf, Cem: planOf, Dan: planOf })
  .chain((plans) =>
    fc
      .subarray([...PEOPLE], { minLength: 1 })
      .map((there) => Object.fromEntries(there.map((person) => [person, plans[person]]))),
  );
/** Plans, and a table that can come from them: the numbers say who makes the next move. */
const someTable = fc
  .tuple(somePlans, fc.array(fc.nat(11), { maxLength: 9 }))
  .map(([plans, picks]) => {
    let table = startOf(plans);
    for (const pick of picks) {
      const moves = movesFrom(table);
      table = moves[pick % Math.max(moves.length, 1)]?.[1] ?? table;
    }
    return { plans, table };
  });

/** The eight choices of three people around three things. */
const CHOICES = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => {
  const [ada, ben, cem] = [n & 1, (n >> 1) & 1, (n >> 2) & 1];
  const plan = (person: Member, turn: number): Plan =>
    turn === 1 ? turned(RULED[person]) : RULED[person];
  return {
    set: { ada, ben, cem },
    plans: { Ada: plan("Ada", ada), Ben: plan("Ben", ben), Cem: plan("Cem", cem) },
  };
});
/** All arrows go the same way round: each second thing is the first thing of another person. */
const goesRound = (plans: Plans): boolean =>
  new Set(Object.values(plans).map(([first]) => first)).size === 3;

describe("the waiting", () => {
  test.prop([someTable])("has the same holders as the list by hand", ({ plans, table }) => {
    const held = heldIn(table);
    for (const thing of THINGS) {
      expect(holderOf(thing, plans, held)).toBe(table.holders[thing] ?? null);
    }
    for (const person of PEOPLE) {
      const next = table.wants[person]?.[0];
      const holder = next === undefined ? undefined : table.holders[next];
      expect(waitOf(person, plans, held)).toEqual(
        holder === undefined ? null : { thing: next, holder },
      );
    }
  });

  test.prop([someTable])(
    "stops people for all time exactly if there is a ring",
    ({ plans, table }) => {
      const held = heldIn(table);
      const [ring, stuck] = [onRing(plans, held), stuckIn(table)];
      expect(ring.length === 0).toBe(stuck.length === 0);
      expect(stuck).toEqual(expect.arrayContaining([...ring]));
      // Each person who is stuck still wants a thing that such a person has. The next thing can be free.
      for (const person of stuck) {
        const holders = (table.wants[person] ?? []).map((thing) => table.holders[thing]);
        expect(holders.some((holder) => holder !== undefined && stuck.includes(holder))).toBe(true);
      }
      // Nobody who is stuck gets done, and nobody gets done two times.
      const done = endOf(plans, held);
      expect(
        done.filter((person, i) => stuck.includes(person) || done.indexOf(person) !== i),
      ).toEqual([]);
      // If each person has a first lock, no new ring can come, so all others get done.
      if (Object.values(held).every((count) => count > 0)) {
        const others = PEOPLE.filter((one) => held[one] !== undefined && !stuck.includes(one));
        expect([...done].sort()).toEqual(others);
      }
    },
  );

  test.prop([someTable])(
    "goes on if one of the ring gives up, and only then",
    ({ plans, table }) => {
      const held = heldIn(table);
      const ring = onRing(plans, held);
      fc.pre(ring.length > 0);
      for (const person of PEOPLE.filter((one) => held[one] !== undefined)) {
        const { [person]: _, ...others } = held;
        const left = onRing(plans, others);
        // With one next holder for each person, two rings have no common person.
        expect(left).toEqual(
          ring.includes(person)
            ? left.filter((one) => !ring.includes(one) || !sameRing(plans, held, one, person))
            : ring,
        );
        expect(left.length < ring.length).toBe(ring.includes(person));
      }
    },
  );

  test.prop([somePlans, fc.shuffledSubarray([...THINGS], { minLength: 4 })])(
    "never makes a ring if all take their things in one order",
    (plans, order) => {
      const inOrder = Object.fromEntries(
        Object.entries(plans).map(([person, [a, b]]) => [
          person,
          order.indexOf(a) < order.indexOf(b) ? [a, b] : [b, a],
        ]),
      ) as Plans;
      expect(canGetStuck(inOrder)).toBe(false);
    },
  );

  it("can make a ring in two of the eight choices: if all arrows go the same way round", () => {
    const bad = CHOICES.filter(({ plans }) => goesRound(plans));
    expect(bad.length).toBe(2);
    for (const { plans } of CHOICES) {
      const isBad = goesRound(plans);
      expect(canGetStuck(plans)).toBe(isBad);
      // If all start at the same time, the ring is there at once.
      expect(onRing(plans, allStart(plans))).toEqual(isBad ? ["Ada", "Ben", "Cem"] : []);
      expect(endOf(plans, allStart(plans)).length).toBe(isBad ? 0 : 3);
    }
  });

  it("needs one turned arrow to follow the rule: the arrow of Ada", () => {
    const { Dan: _, ...ring } = NEEDS;
    expect(goesRound(ring)).toBe(true);
    expect(RING.filter((person) => RULED[person] !== NEEDS[person])).toEqual(["Ada"]);
    for (const person of RING) {
      expect(goesUp(RULED[person])).toBe(true);
      expect([...RULED[person]].sort()).toEqual([...NEEDS[person]].sort());
    }
    expect(LEVELS.map(levelOf)).toEqual([1, 2, 3]);
  });
});
/** The way of holders from one person comes to the other one. */
function sameRing(plans: Plans, held: Held, from: Person, to: Person): boolean {
  let next: Person | undefined = from;
  for (let i = 0; i < PEOPLE.length && next !== undefined; i += 1) {
    if (next === to) {
      return true;
    }
    next = waitOf(next, plans, held)?.holder;
  }
  return false;
}

type Picture = Drawing<Tone>;
const NOTHING: WaitParams = { shot: 0, who: 0, dan: 0, again: 0, ada: 0, ben: 0, cem: 0 };
const at = (shot: string, more: Partial<WaitParams> = {}): WaitParams => ({
  ...NOTHING,
  shot: shotOf(shot),
  ...more,
});
const FORMS = [WIDE, TALL] as const;
const formsOf = (p: WaitParams) =>
  [model(p).drawing, model(p).tall].map((picture, i) => ({
    picture,
    form: FORMS[i] ?? WIDE,
    /** Half of the width of the form. */
    right: [800 / 9, 40][i] ?? 0,
  }));
const LAST = FILM.names.length - 1;
const params: fc.Arbitrary<WaitParams> = fc.oneof(
  fc.record({
    // Each shot, and moments between two shots.
    shot: fc.integer({ min: 0, max: LAST * 20 }).map((n) => n / 20),
    who: fc.nat(4),
    dan: fc.nat(2),
    again: fc.nat(2),
    ada: fc.constant(0),
    ben: fc.constant(0),
    cem: fc.constant(0),
  }),
  fc.constantFrom(...CHOICES).map(({ set }) => at("try", set)),
);
/** Each twentieth part of each motion. */
const EVERY = Array.from({ length: 20 * LAST + 1 }, (_, part) => part / 20);

const surfaceOf = ({ surfaces }: Picture, key: string) =>
  surfaces.find((surface) => surface.key === key);
const middleOf = (picture: Picture, key: string): Place => {
  const { left, right, top, bottom } = boxOf(picture, key);
  return [(left + right) / 2, (top + bottom) / 2];
};

/** An arm in the picture: the place where it ends, and its largest width. */
function armIn(picture: Picture, person: Person, thing: Thing) {
  const surface = surfaceOf(picture, `${person} to ${thing}`);
  if (surface === undefined) {
    return null;
  }
  const [from, to] = [middleOf(picture, person), middleOf(picture, thing)];
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const [dx, dy] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
  const along = surface.outline.map(([x, y]) => (x - from[0]) * dx + (y - from[1]) * dy);
  const beside = surface.outline.map(([x, y]) => Math.abs((x - from[0]) * dy - (y - from[1]) * dx));
  const reach = Math.max(...along);
  const tip: Place = [from[0] + reach * dx, from[1] + reach * dy];
  return { from, tip, width: 2 * Math.max(...beside), light: surface.light };
}

/** The end of the arm is under the thing: no corner of it stops before the thing. */
function handIsUnder(picture: Picture, person: Person, thing: Thing): boolean {
  const from = middleOf(picture, person);
  const far = ([x, y]: Place): number => Math.hypot(x - from[0], y - from[1]);
  const outline = [...(surfaceOf(picture, `${person} to ${thing}`)?.outline ?? [])];
  const box = boxOf(picture, thing);
  return outline
    .sort((a, b) => far(b) - far(a))
    .slice(0, 2)
    .every((corner) => isIn(corner, box));
}

/** The picture shows who has what, who wants what, and in which order each person takes the two things. */
function checkMoment(p: WaitParams, plans: Plans, held: Held): void {
  for (const { picture, form } of formsOf(p)) {
    for (const thing of THINGS) {
      if (thing === "Bag" && surfaceOf(picture, "Bag") === undefined) {
        continue;
      }
      const holder = holderOf(thing, plans, held);
      expect(surfaceOf(picture, thing)?.light, thing).toBe(holder === null ? 0 : 1);
      expect(textOf(picture, `${thing} name`)).toBe(thing);
    }
    for (const person of PEOPLE) {
      const [plan, count] = [plans[person], held[person]];
      expect(strengthOf(picture, person), person).toBe(plan === undefined ? 0 : 1);
      const things = NEEDS[person];
      if (plan === undefined || count === undefined) {
        expect(things.map((thing) => armIn(picture, person, thing))).toEqual([null, null]);
        expect(surfaceOf(picture, person)?.light ?? 0).toBe(0);
        continue;
      }
      expect(surfaceOf(picture, person)?.light).toBe(1);
      plan.forEach((thing, i) => {
        const arm = armIn(picture, person, thing);
        const { left, right, top, bottom } = boxOf(picture, thing);
        const [x, y] = arm?.tip ?? [Number.NaN, Number.NaN];
        const gap = Math.max(left - x, x - right, top - y, y - bottom);
        const key = `${person} to ${thing}`;
        if (count > i) {
          // The hand is under the thing, also with its corners, and the arm is wide.
          expect(gap, key).toBeLessThan(0);
          expect(gap, key).toBeGreaterThan(-form.arm.thick - 1e-6);
          expect(handIsUnder(picture, person, thing), key).toBe(true);
          expect(arm?.width, key).toBeCloseTo(form.arm.thick, 6);
          expect(arm?.light, key).toBe(1);
        } else {
          expect(gap, key).toBeGreaterThan(form.arm.gap / 2);
          // Only the arm to the second thing has the head of an arrow.
          expect(arm?.width, key).toBeCloseTo(i === 1 ? form.arm.head[1] : form.arm.thin, 6);
        }
      });
    }
  }
}

const { Dan: _dan, ...THREE_PLANS } = NEEDS;
const TWO_PLANS: Plans = { Ada: NEEDS.Ada, Ben: NEEDS.Ben };
const NONE: Held = { Ada: 0, Ben: 0, Cem: 0 };
/** The plans and the locks at each shot, and the people who are done, in order. */
const STORY: Readonly<Record<string, readonly [Plans, Held, readonly Person[]]>> = {
  start: [TWO_PLANS, { Ada: 0, Ben: 0 }, []],
  "one each": [TWO_PLANS, { Ada: 1, Ben: 1 }, []],
  "Ada waits": [TWO_PLANS, { Ada: 1, Ben: 1 }, []],
  "Ben goes on": [TWO_PLANS, { Ada: 1, Ben: 2 }, []],
  "Ben is done": [TWO_PLANS, { Ada: 1 }, ["Ben"]],
  "Ada goes on": [TWO_PLANS, { Ada: 2 }, ["Ben"]],
  "Ada is done": [TWO_PLANS, {}, ["Ben", "Ada"]],
  again: [THREE_PLANS, { Ada: 1, Ben: 1, Cem: 1 }, []],
  "Cem waits": [THREE_PLANS, { Ada: 1, Ben: 1, Cem: 1 }, []],
  "ask who": [THREE_PLANS, { Ada: 1, Ben: 1, Cem: 1 }, []],
  nobody: [THREE_PLANS, { Ada: 1, Ben: 1, Cem: 1 }, []],
  ring: [THREE_PLANS, { Ada: 1, Ben: 1, Cem: 1 }, []],
  Dan: [NEEDS, { Ada: 1, Ben: 1, Cem: 1, Dan: 1 }, []],
  "ask Dan": [NEEDS, { Ada: 1, Ben: 1, Cem: 1, Dan: 1 }, []],
  "Dan gives up": [NEEDS, { Ada: 1, Ben: 1, Cem: 1 }, []],
  "Ben gives up": [NEEDS, { Ada: 1, Cem: 1 }, []],
  "Ada takes the shirt": [NEEDS, { Ada: 2, Cem: 1 }, []],
  "Ada lets go": [NEEDS, { Cem: 1 }, ["Ada"]],
  "Cem takes the hat": [NEEDS, { Cem: 2 }, ["Ada"]],
  "Cem lets go": [NEEDS, {}, ["Ada", "Cem"]],
  "both again": [NEEDS, { Ben: 2, Dan: 2 }, ["Ada", "Cem"]],
  "all done": [NEEDS, {}, ["Ada", "Cem", "Ben", "Dan"]],
  levels: [THREE_PLANS, NONE, []],
  "Ada turns": [RULED, NONE, []],
  "ask again": [RULED, NONE, []],
  "all go up": [RULED, NONE, []],
  "all start": [RULED, { Ada: 1, Ben: 0, Cem: 1 }, []],
  "Cem has the highest": [RULED, { Ada: 1, Ben: 0, Cem: 2 }, []],
  "Cem is done": [RULED, { Ada: 1, Ben: 0 }, ["Cem"]],
  "Ada has the highest": [RULED, { Ada: 2, Ben: 0 }, ["Cem"]],
  "Ada is done too": [RULED, { Ben: 0 }, ["Cem", "Ada"]],
  "Ben has both": [RULED, { Ben: 2 }, ["Cem", "Ada"]],
  "all done, no ring": [RULED, {}, ["Cem", "Ada", "Ben"]],
};
/** The parts of the band behind the ring. */
const BAND = RING.flatMap((person) => NEEDS[person].map((thing) => `band ${person} ${thing}`));
const bandIn = ({ surfaces }: Picture): readonly string[] =>
  surfaces.map(({ key }) => key).filter((key) => key.startsWith("band "));
const listIn = (picture: Picture): readonly string[] =>
  labelsOf(picture)
    .filter(({ key }) => key.endsWith(" done") || key === "nobody")
    .sort((a, b) => a.at[1] - b.at[1] || a.at[0] - b.at[0])
    .map(({ key }) => textOf(picture, key) ?? "");

describe("the film", () => {
  it.each(FILM.names.filter((name) => name !== "try"))("shows the locks in the shot %s", (name) => {
    const [plans, held, done] = STORY[name] ?? [{}, {}, []];
    checkMoment(at(name), plans, held);
    for (const { picture } of formsOf(at(name))) {
      const ring = onRing(plans, held);
      // Before the question, the picture does not say that nobody can go on.
      const isSaid = ring.length > 0 && !["again", "Cem waits", "ask who"].includes(name);
      expect(textOf(picture, "list")).toBe("Who gets done");
      expect(listIn(picture)).toEqual(isSaid ? ["Nobody"] : done);
      expect(bandIn(picture)).toEqual(isSaid && name !== "nobody" ? BAND : []);
      // The levels and their numbers are there for the rule, and not before it.
      const levels = LEVELS.map((thing) => strengthOf(picture, `level ${thing}`));
      const isLater = shotOf(name) >= shotOf("levels");
      expect(levels).toEqual(LEVELS.map(() => (isLater ? 1 : 0)));
      expect(LEVELS.map((thing) => textOf(picture, `number ${thing}`))).toEqual(
        isLater ? ["1", "2", "3"] : [undefined, undefined, undefined],
      );
    }
  });

  it("goes from shot to shot only as the locks allow it", () => {
    const giveUp: Readonly<Record<string, Person>> = {
      "Dan gives up": "Dan",
      "Ben gives up": "Ben",
    };
    // In these shots, a new part of the story starts.
    const anew = ["again", "Dan", "both again", "levels"];
    FILM.names.slice(1, -1).forEach((name, i) => {
      const [, held] = STORY[name] ?? [];
      const [plans = {}, before = {}] = STORY[FILM.names[i] ?? ""] ?? [];
      if (held === undefined || anew.includes(name)) {
        return;
      }
      for (const person of PEOPLE) {
        const [was, is] = [before[person], held[person]];
        if (is === undefined) {
          expect(was === undefined || was === 2 || giveUp[name] === person, name).toBe(true);
        } else if (is !== was) {
          for (const thing of (plans[person] ?? []).slice(was ?? 0, is)) {
            expect(holderOf(thing, plans, before), `${name}: ${thing}`).toBe(null);
          }
        }
      }
    });
  });

  it("starts each new part with free things", () => {
    // Ben and Dan start again at the same time: they need four different things.
    expect(new Set([...NEEDS.Ben, ...NEEDS.Dan]).size).toBe(4);
    const { arms }: Shot = FILM.at(shotOf("Cem lets go"));
    expect(PEOPLE.flatMap((person) => arms[person].map(({ reach }) => reach))).toEqual(
      Array.from({ length: 8 }, () => 0),
    );
  });

  it("plays its shots in order", () => {
    const shots = Array.from(
      { length: Math.floor(scene.duration * 20) },
      (_, i) => scene.frame(i / 20, {}).params.shot,
    );
    expect(shots.filter((shot, i) => (shot ?? 0) < (shots[i - 1] ?? 0))).toEqual([]);
    // It stops at each shot.
    expect(new Set(shots.filter((shot) => Number.isInteger(shot))).size).toBe(FILM.names.length);
  });
});

describe("the picture", () => {
  it("shows the first locks and the end for each choice of the last step", () => {
    for (const { set, plans } of CHOICES) {
      const p = at("try", set);
      const held = allStart(plans);
      checkMoment(p, plans, held);
      const { own } = model(p);
      const isBad = goesRound(plans);
      expect(own.stuck).toBe(isBad);
      for (const { picture } of formsOf(p)) {
        expect(textOf(picture, "list later")).toBe("Who will get done");
        expect(listIn(picture)).toEqual(isBad ? ["Nobody"] : endOf(plans, held));
        expect(bandIn(picture)).toEqual(isBad ? BAND : []);
        // A click on a person turns this one arrow. The ones that go down are the pressed ones.
        expect(picture.areas.map(({ key, set: own, pressed }) => [key, own, pressed])).toEqual(
          RING.map((person) => [
            `turn ${person}`,
            { [person.toLowerCase()]: 1 },
            !goesUp(plans[person]),
          ]),
        );
        picture.areas.forEach(({ corners, label }, i) => {
          const person = RING[i] ?? "Ada";
          expect(corners).toEqual(surfaceOf(picture, person)?.outline);
          // The label says what a pressed person does.
          expect(label).toBe(`${person} takes the ${RULED[person][1].toLowerCase()} first`);
        });
      }
    }
  });

  it("puts a higher number higher, so an arrow goes up exactly if the number gets larger", () => {
    for (const { set, plans } of CHOICES) {
      for (const { picture } of formsOf(at("try", set))) {
        const heights = LEVELS.map((thing) => boxOf(picture, thing).bottom);
        expect(heights).toEqual([...heights].sort((a, b) => b - a));
        LEVELS.forEach((thing, i) => {
          expect(textOf(picture, `number ${thing}`)).toBe(`${i + 1}`);
          const level = boxOf(picture, `level ${thing}`);
          expect(level.top).toBeGreaterThan(heights[i] ?? 0);
          expect(level.bottom - (heights[i] ?? 0)).toBeLessThan(3);
        });
        for (const person of RING) {
          const [first, second] = plans[person].map((thing) => middleOf(picture, thing)[1]);
          const [, y] = middleOf(picture, person);
          // The person stands between the two heights.
          expect(Math.sign((first ?? 0) - y)).toBe(goesUp(plans[person]) ? 1 : -1);
          expect(Math.sign(y - (second ?? 0))).toBe(goesUp(plans[person]) ? 1 : -1);
        }
      }
    }
  });

  it("has no arm that lies on another thing or person, and no two arms that cross", () => {
    const cross = (a: Place, b: Place, c: Place, d: Place): boolean => {
      const side = (p: Place, q: Place, r: Place): number =>
        Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
      return side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);
    };
    const shots = FILM.names.map((name) => at(name));
    for (const p of [...shots, ...CHOICES.map(({ set }) => at("try", set))]) {
      for (const { picture } of formsOf(p)) {
        const arms = PEOPLE.flatMap((person) =>
          NEEDS[person].flatMap((thing) => {
            const arm = armIn(picture, person, thing);
            return arm === null ? [] : [{ person, thing, ...arm }];
          }),
        );
        const boxes = [...THINGS, ...PEOPLE]
          .filter((key) => strengthOf(picture, key) > 0)
          .map((key) => ({ key, box: boxOf(picture, key) }));
        for (const { person, thing, from, tip } of arms) {
          for (const { key, box } of boxes.filter((one) => ![person, thing].includes(one.key))) {
            for (let part = 0; part <= 1; part += 0.02) {
              const place: Place = [
                from[0] + part * (tip[0] - from[0]),
                from[1] + part * (tip[1] - from[1]),
              ];
              expect(isIn(place, box), `${person} to ${thing} on ${key}`).toBe(false);
            }
          }
        }
        arms.forEach((a, i) => {
          for (const b of arms.slice(i + 1).filter(({ person }) => person !== a.person)) {
            expect(cross(a.from, a.tip, b.from, b.tip), `${a.person} and ${b.person}`).toBe(false);
          }
        });
      }
    }
  });

  it("never puts a person or a thing on another one, also on the way to the levels", () => {
    for (const shot of EVERY) {
      for (const { picture } of formsOf({ ...NOTHING, shot })) {
        const boxes = [...THINGS, ...PEOPLE]
          .filter((key) => strengthOf(picture, key) > 0)
          .map((key) => ({ key, ...boxOf(picture, key) }));
        const on = boxes.flatMap((a, i) =>
          boxes
            .slice(i + 1)
            .filter(
              (b) =>
                Math.min(a.right, b.right) > Math.max(a.left, b.left) &&
                Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top),
            )
            .map((b) => `${a.key} on ${b.key} at ${shot}`),
        );
        expect(on).toEqual([]);
        expect(textsOnTexts(picture), `at ${shot}`).toEqual([]);
      }
    }
  });

  it("has at most one hand on each thing at each moment", () => {
    for (const shot of EVERY) {
      const { arms, here }: Shot = FILM.at(shot);
      for (const thing of THINGS) {
        const hands = PEOPLE.filter((person) =>
          NEEDS[person].some((own, i) => {
            const arm = arms[person][i as 0 | 1];
            return own === thing && here[person] > 0 && arm.hold > 0.99 && arm.reach > 0.99;
          }),
        );
        expect(hands.length, `${thing} at ${shot}`).toBeLessThanOrEqual(1);
      }
    }
  });

  it("makes the arrow of a person bright when the person starts to wait", () => {
    const lights = (name: string) =>
      formsOf(at(name)).map(({ picture }) =>
        RING.map((person) => armIn(picture, person, NEEDS[person][1])?.light),
      );
    expect(lights("one each")).toEqual([0, 1].map(() => [0, 0, undefined]));
    expect(lights("Ada waits")).toEqual([0, 1].map(() => [1, 0, undefined]));
    expect(lights("again")).toEqual([0, 1].map(() => [1, 1, 0]));
    expect(lights("Cem waits")).toEqual([0, 1].map(() => [1, 1, 1]));
  });

  it("makes only the first arm bright when a person waits with an empty hand", () => {
    for (const { picture } of formsOf(at("all start"))) {
      const [first, second] = RULED.Ben;
      expect(armIn(picture, "Ben", first)?.light).toBe(1);
      expect(armIn(picture, "Ben", second)?.light).toBe(0);
    }
    // At the start, both things are free: nobody waits.
    for (const { picture } of formsOf(at("start"))) {
      expect(NEEDS.Ben.map((thing) => armIn(picture, "Ben", thing)?.light)).toEqual([0, 0]);
    }
  });

  it("makes all arrows bright while the caption speaks of all of them", () => {
    for (const name of ["levels", "Ada turns", "all go up"]) {
      for (const { picture } of formsOf(at(name))) {
        const lights = RING.flatMap((person) =>
          NEEDS[person].map((thing) => armIn(picture, person, thing)?.light),
        );
        expect(lights, name).toEqual(Array.from({ length: 6 }, () => 1));
      }
    }
  });

  it("puts no person on the line of a level", () => {
    for (const { picture, form } of formsOf(at("all start"))) {
      const lines = LEVELS.map((thing) => boxOf(picture, `level ${thing}`));
      for (const person of RING) {
        const pill = boxOf(picture, person);
        for (const line of lines) {
          expect(
            line.top >= pill.bottom + form.arm.thin || line.bottom <= pill.top - form.arm.thin,
          ).toBe(true);
        }
      }
    }
  });

  it("shows no answer before the person has answered", () => {
    for (const name of ["ask who", "ask Dan", "ask again"]) {
      const before = FILM.names[shotOf(name) - 1] ?? "";
      for (const [i, { picture }] of formsOf(at(name)).entries()) {
        const old = formsOf(at(before))[i]?.picture;
        expect(listIn(picture)).toEqual(old === undefined ? [] : listIn(old));
        expect(labelsOf(picture).filter(({ key }) => key.startsWith("note "))).toEqual([]);
      }
    }
  });

  it("has no jump: no part comes or goes at once", () => {
    for (const form of ["drawing", "tall"] as const) {
      expect(jumpsOf((shot) => model({ ...NOTHING, shot })[form], LAST)).toEqual([]);
    }
  });

  test.prop([params])("keeps everything in the picture, without a double key", (p) => {
    for (const { picture, right } of formsOf(p)) {
      expect(outsideOf(picture, right)).toEqual([]);
      expect(doubleKeys(picture)).toEqual([]);
    }
  });

  it("says in a small line what is not in the caption", () => {
    const said = { ring: NOTES.time, "all done": NOTES.victim, "all done, no ring": NOTES.limit };
    for (const [i, name] of FILM.names.entries()) {
      for (const { picture } of formsOf({ ...NOTHING, shot: i })) {
        const shown = labelsOf(picture).filter(({ key }) => key.startsWith("note "));
        const words = said[name as keyof typeof said];
        expect(shown.map(({ key }) => textOf(picture, key))).toEqual(
          words === undefined ? [] : [words],
        );
      }
    }
  });
});

describe("the answers", () => {
  const RIGHT: Readonly<Record<Question, string>> = { who: "Nobody", dan: "No", again: "No" };
  /** The caption after an answer to a question. */
  const replyTo = (key: Question, answer: number): string => {
    const asked = Array.from({ length: Math.ceil(scene.duration * 4) }, (_, i) => i / 4)
      .map((t) => scene.frame(t, {}).question)
      .find((question) => question?.key === key);
    return scene.frame(asked?.resumeAt ?? 0, answer === 0 ? {} : { [key]: answer }).caption;
  };

  it("are right", () => {
    const { Dan: _, ...others } = { Ada: 1, Ben: 1, Cem: 1, Dan: 1 } as const;
    expect(endOf(NEEDS, { ...others, Dan: 1 })).toEqual([]);
    expect(onRing(NEEDS, others)).toEqual(onRing(NEEDS, { ...others, Dan: 1 }));
    expect(canGetStuck(RULED)).toBe(false);
  });

  it("say yes only to the right answers", () => {
    for (const key of QUESTIONS) {
      ANSWERS[key].forEach((words, i) => {
        const reply = replyTo(key, i + 1);
        expect(reply.startsWith("Right"), reply).toBe(words === RIGHT[key]);
        expect(/^No\b|^Not /.test(reply), reply).toBe(words !== RIGHT[key]);
      });
      expect(replyTo(key, 0)).toMatch(/^No/);
    }
    expect(["Ada", "Ben", "Cem"].map((_, i) => replyTo("who", i + 1))).toEqual([
      "Not Ada: Ben has the shirt.",
      "Not Ben: Cem has the shoes.",
      "Not Cem: Ada has the hat.",
    ]);
  });

  it("can be given with a click on a pill", () => {
    for (const [key, shot] of [
      ["who", "ask who"],
      ["dan", "ask Dan"],
      ["again", "ask again"],
    ] as const) {
      for (const { picture } of formsOf(at(shot))) {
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
      "Each person must lock two things.": "start",
      "Ada has the hat. Ben has the shirt.": "one each",
      "Ada needs the shirt too, and waits.": "Ada waits",
      "The shoes are free, so Ben goes on.": "Ben goes on",
      "Ben is done and lets go of both.": "Ben is done",
      "Now Ada gets the shirt.": "Ada goes on",
      "A line of waiting ends by itself.": "Ada is done",
      "Again, but now Cem has the shoes.": "again",
      "Cem needs the hat too, and waits.": "Cem waits",
      "Nobody can go on.": "nobody",
      "The waiting makes a ring.": "ring",
      "This is called a deadlock.": "ring",
      "Dan has the bag, and needs the hat.": "Dan",
      "No, the ring is still there.": "Dan gives up",
      "Ben gives up, and the ring opens.": "Ben gives up",
      "Ben and Dan start again.": "both again",
      "All are done, but two began twice.": "all done",
      "Now each lock has a number.": "levels",
      "Rule: take the lower number first.": "levels",
      "So Ada takes the shirt first.": "Ada turns",
      "No: all arrows go up now.": "all go up",
      "No arrow goes down, so no ring.": "all go up",
      "Ada and Cem take their first lock.": "all start",
      "The hat is free, so Cem goes on.": "all start",
      "Then Ada goes on, and then Ben.": "all done, no ring",
      "Click on a person to turn the arrow.": "try",
    };
    const seen = restsOf(scene);
    for (const [words, shot] of Object.entries(said)) {
      expect(seen.get(words), words).toBe(shotOf(shot));
    }
  });

  it("are true", () => {
    // No arrow goes down, so no ring.
    for (const { plans } of CHOICES) {
      expect(goesRound(plans) && RING.every((person) => goesUp(plans[person]))).toBe(false);
    }
    // The hat is free, so Cem goes on.
    const held = allStart(RULED);
    expect([holderOf("Hat", RULED, held), waitOf("Cem", RULED, held)]).toEqual([null, null]);
    // Ada and Cem take their first lock.
    expect(held).toEqual({ Ada: 1, Ben: 0, Cem: 1 });
    expect(endOf(RULED, held)).toEqual(["Cem", "Ada", "Ben"]);
    expect(endOf(NEEDS, { Ada: 1, Cem: 1 })).toEqual(["Ada", "Cem"]);
    expect(endOf(NEEDS, { Ada: 1, Ben: 1 })).toEqual(["Ben", "Ada"]);
  });

  it("show the choice of the person only in the last step", () => {
    // The last beat starts after the way to the shot of this step.
    const ready = Array.from({ length: 2300 }, (_, i) => i / 20).find(
      (t) => scene.frame(t, {}).params.shot === shotOf("try"),
    );
    for (let t = 0; t < (ready ?? 0) - 0.01; t += 0.25) {
      expect(scene.frame(t, { ada: 1, ben: 1 }).params, `at ${t}`).toEqual(
        scene.frame(t, {}).params,
      );
    }
  });

  it("say what the choice of the person does", () => {
    for (const { set, plans } of CHOICES) {
      const overrides = Object.fromEntries(Object.entries(set).filter(([, value]) => value === 1));
      const { caption } = scene.frame(scene.duration, overrides);
      expect(caption).toBe(
        Object.keys(overrides).length === 0
          ? "Click on a person to turn the arrow."
          : goesRound(plans)
            ? "A ring: nobody can go on."
            : "Not all go up, yet there is no ring.",
      );
    }
  });
});
