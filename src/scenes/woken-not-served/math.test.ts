import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing } from "../../math/drawing";
import { captionsOf } from "../../test/film";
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
import { type BakeryParams, model, type Tone } from "./math";
import {
  acts,
  asleep,
  type Bakery,
  comes,
  endOf,
  enters,
  leaves,
  type Person,
  sleeps,
  WAKES,
  type Wake,
} from "./math/bakery";
import { ANSWERS } from "./math/draw";
import { FILM, QUESTIONS, type Question, shotOf } from "./math/film";
import { scene } from "./scene";

/** The people once more, by hand. */
const EVERYBODY = ["Ada", "Cid", "Ben", "Dan"] as const;
const bakes = (person: string): boolean => person === "Ben" || person === "Dan";

/** The end of a day: who sleeps, who is out, how many breads are on the table, and who was inside. */
interface End {
  readonly asleep: readonly string[];
  readonly out: readonly string[];
  readonly breads: number;
  /** Each visit: the name, and "+" if the person could do something. */
  readonly visits: string;
}

/**
 * A second way to calculate: one list of events. The table is only a number, and nobody carries a
 * bread. The rule says which of the sleepers wake up.
 */
function endByHand(
  [caller, ...waiting]: readonly string[],
  sleepers: readonly string[],
  gone: readonly string[],
  table: number,
  first: readonly string[],
  rule: (caller: string, sleepers: readonly string[]) => readonly string[],
): End {
  let breads = table;
  const asleep = sleepers.filter((one) => !first.includes(one));
  const [queue, out, visits] = [[...waiting, ...first], [...gone, caller ?? ""], [] as string[]];
  while (queue.length > 0) {
    const person = queue.shift() ?? "";
    const next = breads + (bakes(person) ? 1 : -1);
    if (next < 0 || next > 1) {
      asleep.push(person);
      visits.push(person);
    } else {
      breads = next;
      out.push(person);
      visits.push(`${person}+`);
      for (const woken of rule(person, asleep)) {
        queue.push(...asleep.splice(asleep.indexOf(woken), 1));
      }
    }
  }
  return { asleep, out, breads, visits: visits.join(" ") };
}
const one = (_: string, sleepers: readonly string[]) => sleepers.slice(0, 1);
const all = (_: string, sleepers: readonly string[]) => [...sleepers];
const otherKind = (caller: string, sleepers: readonly string[]) =>
  sleepers.filter((sleeper) => bakes(sleeper) !== bakes(caller)).slice(0, 1);

const endIn = ({ now, visits }: ReturnType<typeof endOf>): End => ({
  asleep: now.bench,
  out: now.out,
  breads: Object.values(now.breads).filter((place) => place === "table").length,
  visits: visits.map(({ person, acts }) => `${person}${acts ? "+" : ""}`).join(" "),
});

describe("the bakery", () => {
  /** A person inside has done all there and calls now. The others are at any place. */
  const starts = fc
    .record({
      order: fc.shuffledSubarray([...EVERYBODY], { minLength: 4 }),
      places: fc.tuple(fc.nat(2), fc.nat(2), fc.nat(2)),
    })
    .map(({ order: [inside = "Ada", ...others], places }) => {
      const at = (place: number): Person[] => others.filter((_, i) => places[i] === place);
      const [line, bench, out] = [at(0), at(1), at(2)];
      // The person inside has put a bread on the table, or has taken the one that was there.
      const full = inside === "Ben" || inside === "Dan";
      const breads: Bakery["breads"] = {
        Ben: "Ben",
        Dan: "Dan",
        ...(full ? { [inside]: "table" } : {}),
      };
      return { line, inside, bench, out, called: [], breads } satisfies Bakery;
    });

  test.prop([starts, fc.constantFrom("both" as const, "benches" as const)])(
    "goes on to the same end as the list of events",
    (start, wake) => {
      const { line, inside, bench, out } = start;
      const rule = wake === "both" ? all : otherKind;
      expect(endIn(endOf(start, wake))).toEqual(
        endByHand([inside, ...line], bench, out, bakes(inside) ? 1 : 0, rule(inside, bench), rule),
      );
    },
  );

  test.prop([starts, fc.constantFrom("Cid" as const, "Dan" as const)])(
    "wakes one sleeper with each call, and the first one of the bench with a later call",
    (start, wake) => {
      const { line, inside, bench, out } = start;
      const first = bench.filter((person) => person === wake);
      expect(endIn(endOf(start, wake))).toEqual(
        endByHand([inside, ...line], bench, out, bakes(inside) ? 1 : 0, first, one),
      );
    },
  );
});

describe("the moves", () => {
  it("stop with an error if the story is not possible", () => {
    const empty = asleep("Ada");
    expect(() => enters(empty)).toThrow("Nobody can go in.");
    expect(() => enters(comes("Dan")(enters(comes("Ben")(empty))))).toThrow("Nobody can go in.");
    for (const move of [acts, leaves, sleeps]) {
      expect(() => move(empty)).toThrow("Nobody is inside.");
    }
  });
});

type Picture = Drawing<Tone>;
const NOTHING: BakeryParams = { shot: 0, gets: 0, needs: 0, wake: 0 };
const at = (shot: string, more: Partial<BakeryParams> = {}): BakeryParams => ({
  ...NOTHING,
  shot: shotOf(shot),
  ...more,
});
/** The two forms, with half of the width of each one. */
const formsOf = (p: BakeryParams) => {
  const now = model(p);
  return [
    { picture: now.drawing, right: 800 / 9 },
    { picture: now.tall, right: 40 },
  ];
};
const LAST = FILM.names.length - 1;
const params: fc.Arbitrary<BakeryParams> = fc.oneof(
  fc.record({
    // Each shot, and moments between two shots.
    shot: fc.integer({ min: 0, max: LAST * 20 }).map((n) => n / 20),
    gets: fc.nat(2),
    needs: fc.nat(2),
    wake: fc.constant(0),
  }),
  fc.record({
    shot: fc.constant(LAST),
    gets: fc.constant(0),
    needs: fc.constant(0),
    wake: fc.nat(WAKES.length),
  }),
);

const surfaceOf = (picture: Picture, key: string) =>
  picture.surfaces.find((surface) => surface.key === key);
const middleOf = (picture: Picture, key: string): readonly [x: number, y: number] => {
  const { left, right, top, bottom } = boxOf(picture, key);
  return [(left + right) / 2, (top + bottom) / 2];
};
/** The box of a surface has all corners of another one. */
const has = (picture: Picture, area: string, key: string): boolean =>
  surfaceOf(picture, key)?.outline.every((corner) => isIn(corner, boxOf(picture, area))) ?? false;
const wordsOf = (picture: Picture, prefix: string): string[] =>
  labelsOf(picture)
    .filter(({ key }) => key.startsWith(prefix))
    .map(({ key }) => textOf(picture, key) ?? "");

/**
 * What a picture shows, in words: the line from its first person on, the room, the table, the
 * people on the bench, and the people who are out. "+": this person has a bread. "*": this
 * bread has the color of an answer. "!": this person is on the bench, and is awake.
 */
function seenIn(picture: Picture): string {
  const { surfaces } = picture;
  const people = EVERYBODY.filter((person) => surfaceOf(picture, person) !== undefined);
  const breads = ["bread Ben", "bread Dan"].filter((key) => surfaceOf(picture, key) !== undefined);
  /** The bread that is over the middle of a thing, and close to it. */
  const breadOver = (key: string): string | undefined =>
    breads.find((bread) => {
      const [low, high] = [boxOf(picture, bread).bottom, boxOf(picture, key).top];
      const aside = Math.abs(middleOf(picture, bread)[0] - middleOf(picture, key)[0]);
      return aside < 0.01 && high - low > -0.01 && high - low < 1;
    });
  const tell = (person: string, isOnBench = false): string => {
    const surface = surfaceOf(picture, person);
    expect(surface?.tone).toBe(bakes(person) ? "baker" : "customer");
    const ink = labelsOf(picture).find(({ key }) => key === person)?.parts[0]?.tone;
    const isAwake = surface?.light === 1;
    expect(surface?.light).toBe(isAwake ? 1 : 0);
    // The name is dark on a bright surface, and light on a quiet one.
    expect(ink).toEqual({ from: "text", to: "dark", k: isAwake ? 1 : 0 });
    expect(isAwake || isOnBench).toBe(true);
    const bread = breadOver(person);
    const mark = bread === undefined ? "" : surfaceOf(picture, `${bread} taken`) ? "*" : "+";
    return `${person}${isOnBench && isAwake ? "!" : ""}${mark}`;
  };
  const benches = surfaces.filter(({ key }) => key.startsWith("bench"));
  const sitting = people.filter((person) => benches.some(({ key }) => has(picture, key, person)));
  const [line, room, out] = ["line", "room", "out"].map((area) =>
    people.filter((person) => has(picture, area, person)),
  );
  const door = middleOf(picture, "room");
  const wayToDoor = (person: string): number => {
    const [x, y] = middleOf(picture, person);
    return Math.hypot(x - door[0], y - door[1]);
  };
  // From the top to the bottom, and in one row from the right to the left.
  const byHeight = (a: string, b: string): number => {
    const [[ax, ay], [bx, by]] = [middleOf(picture, a), middleOf(picture, b)];
    return Math.abs(ay - by) > 1 ? ay - by : bx - ax;
  };
  // Each person is at one place, and each bread is with a person or on the table.
  expect([...(line ?? []), ...(room ?? []), ...(out ?? []), ...sitting].sort()).toEqual(
    [...people].sort(),
  );
  const onTable = breadOver("table");
  expect(onTable === undefined || surfaceOf(picture, `${onTable} taken`) === undefined).toBe(true);
  expect(people.filter((person) => breadOver(person) !== undefined).length).toBe(
    breads.length - (onTable === undefined ? 0 : 1),
  );
  return [
    (line ?? []).sort((a, b) => wayToDoor(a) - wayToDoor(b)).map((person) => tell(person)),
    (room ?? []).map((person) => tell(person)),
    onTable === undefined ? [] : ["bread"],
    sitting.map((person) => tell(person, true)),
    (out ?? []).sort(byHeight).map((person) => tell(person)),
  ]
    .map((names) => names.join(" "))
    .join(" | ");
}

/** The arrow of a call: who wakes up. The caller is inside, and has the color of the arrow. */
function callsIn(picture: Picture): string[] {
  return picture.surfaces
    .filter(({ key }) => key.startsWith("call "))
    .map(({ key, tone, light, outline }) => {
      const sleeper = EVERYBODY.find((person) => key === `call ${person}`) ?? "nobody";
      const caller = EVERYBODY.find((person) => has(picture, "room", person)) ?? "nobody";
      const [from, to, arrow] = [caller, sleeper, key].map((one) => boxOf(picture, one));
      expect([tone, light]).toEqual([bakes(caller) ? "baker" : "customer", 1]);
      // It starts beside the caller and ends at the sleeper.
      const start = outline.some(([x, y]) => {
        const aside = Math.max((from?.left ?? 0) - x, x - (from?.right ?? 0), 0);
        const down = Math.max((from?.top ?? 0) - y, y - (from?.bottom ?? 0), 0);
        return aside + down < 1;
      });
      expect(start).toBe(true);
      const [tip] = outline.filter(([, y]) => y === arrow?.bottom);
      // The right half of the sleeper, so there is room for a bread over the head.
      expect(tip?.[0]).toBeGreaterThan(((to?.left ?? 0) + (to?.right ?? 0)) / 2 + 4);
      expect(tip?.[0]).toBeLessThan(to?.right ?? 0);
      expect(Math.abs((tip?.[1] ?? 0) - (to?.top ?? 0))).toBeLessThan(1.5);
      return `${caller} wakes ${sleeper}`;
    });
}

describe("the picture", () => {
  // The line | inside | the table | the bench | out.
  it.each([
    ["start", " |  |  | Ada | "],
    ["Ben comes", "Ben+ |  |  | Ada | "],
    ["Ben is inside", " | Ben+ |  | Ada | "],
    ["Cid comes", "Cid | Ben+ |  | Ada | "],
    ["bread", "Cid | Ben | bread | Ada | "],
    ["Ben calls", "Cid | Ben | bread | Ada! | "],
    ["Ada is awake", "Cid Ada | Ben | bread |  | "],
    ["names", "Cid Ada | Ben | bread |  | "],
    ["Ben goes", "Cid Ada |  | bread |  | Ben"],
    ["ask gets", "Cid Ada |  | bread |  | Ben"],
    ["Cid is inside", "Ada | Cid | bread |  | Ben"],
    ["Cid takes", "Ada | Cid* |  |  | Ben"],
    ["Cid goes", "Ada |  |  |  | Ben Cid*"],
    ["Ada is inside", " | Ada |  |  | Ben Cid*"],
    ["wrong", " | Ada |  |  | Ben Cid*"],
    ["loop", " | Ada |  |  | Ben Cid*"],
    ["Ada sleeps", " |  |  | Ada | Ben Cid*"],
    ["Dan comes", "Dan+ |  |  | Ada | Ben Cid*"],
    ["Dan is inside", " | Dan+ |  | Ada | Ben Cid*"],
    ["more bread", " | Dan | bread | Ada | Ben Cid*"],
    ["Dan calls", " | Dan | bread | Ada! | Ben Cid*"],
    ["Ada is next", "Ada | Dan | bread |  | Ben Cid*"],
    ["Dan goes", "Ada |  | bread |  | Ben Cid* Dan"],
    ["Ada is in again", " | Ada | bread |  | Ben Cid* Dan"],
    ["Ada takes", " | Ada* |  |  | Ben Cid* Dan"],
    ["evening", " |  |  |  | "],
    ["next day", " |  |  | Ada Cid | "],
    ["both bakers", "Ben+ Dan+ |  |  | Ada Cid | "],
    ["Ben first", "Dan+ | Ben+ |  | Ada Cid | "],
    ["bread again", "Dan+ | Ben | bread | Ada Cid | "],
    ["Ben calls Ada", "Dan+ | Ben | bread | Ada! Cid | "],
    ["Ada is last", "Dan+ Ada | Ben | bread | Cid | "],
    ["Ben is done", "Dan+ Ada |  | bread | Cid | Ben"],
    ["Dan is in", "Ada | Dan+ | bread | Cid | Ben"],
    ["Dan sleeps", "Ada |  | bread | Cid Dan+ | Ben"],
    ["Ada is in", " | Ada | bread | Cid Dan+ | Ben"],
    ["Ada has it", " | Ada* |  | Cid Dan+ | Ben"],
    ["ask needs", " | Ada* |  | Cid Dan+ | Ben"],
    ["Ada calls Cid", " | Ada* |  | Cid! Dan+ | Ben"],
    ["Cid is awake", "Cid | Ada* |  | Dan+ | Ben"],
    ["Ada is done", "Cid |  |  | Dan+ | Ben Ada*"],
    ["Cid is in", " | Cid |  | Dan+ | Ben Ada*"],
    ["Cid sleeps", " |  |  | Cid Dan+ | Ben Ada*"],
    ["back", " | Ada* |  | Cid Dan+ | Ben"],
    ["try", " | Ada* |  | Cid Dan+ | Ben"],
  ])("shows at the shot %s who is where", (shot, seen) => {
    for (const { picture } of formsOf(at(shot))) {
      expect(seenIn(picture)).toBe(seen);
      const wakes = /(\w+)!/.exec(seen)?.[1];
      const caller = shot.split(" ")[0];
      expect(callsIn(picture)).toEqual(wakes === undefined ? [] : [`${caller} wakes ${wakes}`]);
      expect(wordsOf(picture, "bench")).toEqual(["Bench: asleep"]);
    }
  });

  it.each<[Wake, string, readonly string[]]>([
    ["Cid", " |  |  | Cid Dan+ | Ben Ada*", ["Cid"]],
    ["Dan", " |  |  |  | Ben Ada* Dan Cid*", ["Dan+", "Cid+"]],
    ["both", " |  |  |  | Ben Ada* Dan Cid*", ["Cid", "Dan+", "Cid+"]],
    ["benches", " |  |  |  | Ben Ada* Dan Cid*", ["Dan+", "Cid+"]],
  ])("shows the end of the day if the call wakes: %s", (wake, seen, visits) => {
    for (const { picture } of formsOf(at("try", { wake: WAKES.indexOf(wake) + 1 }))) {
      expect(seenIn(picture)).toBe(seen);
      expect(callsIn(picture)).toEqual([]);
      const row = picture.surfaces.filter(({ key }) => key.startsWith("visit "));
      const inside = row.map(({ key, light, tone }) => {
        const words = textOf(picture, key) ?? "";
        const box = boxOf(picture, key);
        const text = labelsOf(picture).find((label) => label.key === key);
        expect([tone, light]).toEqual([bakes(words) ? "baker" : "customer", 1]);
        expect(text?.parts[0]?.tone).toBe("dark");
        expect(text && lettersOf(text).every((corner) => isIn(corner, box))).toBe(true);
        // A bread is over the name if the visit was not for nothing.
        const bread = surfaceOf(picture, `bread of ${key}`);
        if (bread === undefined) {
          return words;
        }
        const over = boxOf(picture, bread.key);
        expect(bread.tone).toBe(bakes(words) ? "baker" : "answer");
        expect(over.left).toBeGreaterThan(box.left);
        expect(over.right).toBeLessThan(box.right);
        expect(box.top - over.bottom).toBeGreaterThan(0);
        expect(box.top - over.bottom).toBeLessThan(1);
        return `${words}+`;
      });
      expect(inside).toEqual(visits);
      const places = row.map(({ key }) => middleOf(picture, key)[0]);
      expect(places).toEqual([...places].sort((a, b) => a - b));
      expect(textOf(picture, "call name")).toBe(
        wake === "both" ? "After broadcast:" : "After signal:",
      );
      expect(wordsOf(picture, "bench")).toEqual(
        wake === "benches" ? ["Customers: asleep", "Bakers: asleep"] : ["Bench: asleep"],
      );
    }
  });

  it("cuts the bench between the customers and the bakers", () => {
    const [whole, cut] = [formsOf(at("try")), formsOf(at("try", { wake: 4 }))];
    whole.forEach(({ picture }, i) => {
      const benches = cut[i]?.picture;
      if (benches === undefined) {
        throw new Error("There is no such form.");
      }
      const [left, right] = [
        boxOf(benches, "bench of customers"),
        boxOf(benches, "bench of bakers"),
      ];
      const bench = boxOf(picture, "bench");
      expect([left.left, right.right]).toEqual([bench.left, bench.right]);
      expect([left.top, left.bottom, right.top, right.bottom]).toEqual([
        bench.top,
        bench.bottom,
        bench.top,
        bench.bottom,
      ]);
      // Cid is at the left of the cut, and Dan is at its right.
      expect(boxOf(picture, "Cid").right).toBeLessThan(left.right);
      expect(left.right).toBeLessThan(right.left);
      expect(right.left).toBeLessThan(boxOf(picture, "Dan").left);
    });
  });

  test.prop([params])("has at most one person inside", (p) => {
    for (const { picture } of formsOf(p)) {
      const inside = EVERYBODY.filter((person) => has(picture, "room", person));
      expect(inside.length).toBeLessThanOrEqual(1);
    }
  });

  test.prop([params])("shows each part one time, and in the picture", (p) => {
    for (const { picture, right } of formsOf(p)) {
      expect(doubleKeys(picture)).toEqual([]);
      expect(outsideOf(picture, right)).toEqual([]);
    }
  });

  it("has no text on another text, at each shot and after each choice", () => {
    const all = [
      ...FILM.names.map((name) => at(name)),
      ...WAKES.map((_, i) => at("try", { wake: i + 1 })),
    ];
    for (const p of all) {
      for (const { picture } of formsOf(p)) {
        expect(textsOnTexts(picture)).toEqual([]);
      }
    }
  });

  it("lets nothing come or go at once", () => {
    for (const form of ["drawing", "tall"] as const) {
      expect(jumpsOf((shot) => model({ ...NOTHING, shot })[form], LAST, "lines too")).toEqual([]);
    }
  });

  it("rests with no part half gone", () => {
    for (const p of [
      ...FILM.names.map((name) => at(name)),
      ...WAKES.map((_, i) => at("try", { wake: i + 1 })),
    ]) {
      for (const { picture } of formsOf(p)) {
        const parts = [...labelsOf(picture), ...picture.surfaces];
        expect(parts.filter(({ strength }) => strength !== 1)).toEqual([]);
      }
    }
  });

  /** The film in small steps, in one of the forms. */
  const STEPS = 40;
  const filmIn = (form: "drawing" | "tall") =>
    Array.from({ length: LAST * STEPS + 1 }, (_, n) => {
      const shot = n / STEPS;
      return { shot, picture: model({ ...NOTHING, shot })[form] };
    });
  const MOVING = [...EVERYBODY, "bread Ben", "bread Dan"];

  it.each(["drawing", "tall"] as const)("lets nobody walk over a person or a text: %s", (form) => {
    const touching = new Set<string>();
    for (const { shot, picture } of filmIn(form)) {
      const things = MOVING.filter((key) => strengthOf(picture, key) > 0.1);
      const boxes = things.map((key) => ({ key, ...boxOf(picture, key) }));
      const texts = labelsOf(picture)
        .filter(({ key }) => !EVERYBODY.some((person) => person === key))
        .map((text) => {
          const [[left, top], [right, bottom]] = lettersOf(text);
          return { key: text.key, left, right, top, bottom };
        });
      boxes.forEach((box, i) => {
        for (const other of [...boxes.slice(i + 1), ...texts]) {
          const isApart =
            box.right <= other.left ||
            other.right <= box.left ||
            box.bottom <= other.top ||
            other.bottom <= box.top;
          if (!isApart) {
            touching.add(`${box.key} on ${other.key} before ${FILM.names[Math.ceil(shot)]}`);
          }
        }
      });
    }
    expect([...touching]).toEqual([]);
  });

  it.each(["drawing", "tall"] as const)("lets nobody jump to a place: %s", (form) => {
    const jumps = new Set<string>();
    const film = filmIn(form);
    film.slice(1).forEach(({ shot, picture }, n) => {
      const before = film[n]?.picture ?? picture;
      for (const key of MOVING.filter((one) => [picture, before].every((d) => surfaceOf(d, one)))) {
        const [[ax, ay], [bx, by]] = [middleOf(before, key), middleOf(picture, key)];
        if (Math.hypot(ax - bx, ay - by) > 200 / STEPS) {
          jumps.add(`${key} before ${FILM.names[Math.ceil(shot)]}`);
        }
      }
    });
    expect([...jumps]).toEqual([]);
  });

  it("has a bread that is round above, and a table that is wider than a bread", () => {
    for (const { picture } of formsOf(at("bread"))) {
      const bread = boxOf(picture, "bread Ben");
      const wide = (height: number): number => {
        const xs = (surfaceOf(picture, "bread Ben")?.outline ?? [])
          .filter(([, y]) => Math.abs(y - height) < 0.01)
          .map(([x]) => x);
        return Math.max(...xs) - Math.min(...xs);
      };
      expect(wide(bread.top)).toBeLessThan(0.7 * wide(bread.bottom));
      const table = boxOf(picture, "table");
      expect(table.left).toBeLessThan(bread.left);
      expect(bread.right).toBeLessThan(table.right);
    }
  });

  // An arrow that lies on a person hides a name.
  it("has no arrow over a person or a text", () => {
    for (const name of FILM.names) {
      for (const { picture } of formsOf(at(name))) {
        const arrows = picture.surfaces.filter(({ key }) => key.startsWith("call "));
        for (const { key, outline } of arrows) {
          const others = EVERYBODY.filter(
            (one) => surfaceOf(picture, one) && key !== `call ${one}`,
          );
          const words = labelsOf(picture).filter(
            (text) => !EVERYBODY.some((one) => one === text.key),
          );
          // The places on the way, close to each other.
          const way = outline.flatMap(([x, y], i) => {
            const [toX, toY] = outline[(i + 1) % outline.length] ?? [x, y];
            return Array.from({ length: 50 }, (_, k): [number, number] => [
              x + ((toX - x) * k) / 50,
              y + ((toY - y) * k) / 50,
            ]);
          });
          for (const other of others) {
            expect(way.some((place) => isIn(place, boxOf(picture, other)))).toBe(false);
          }
          for (const text of words) {
            const [[left, top], [right, bottom]] = lettersOf(text);
            const box = { left, right, top, bottom };
            expect(
              way.some((place) => isIn(place, box)),
              text.key,
            ).toBe(false);
          }
        }
      }
    }
  });

  // The words are here once more, because a wrong note about the code is a wrong lesson.
  const names = ["Bench: condition variable.", "Call: signal. Room: lock."];
  it.each<[string, string[], string[]]>([
    ["Ada is awake", [], []],
    ["names", [], names],
    ["Ben goes", [], []],
    ["Ada is inside", [], []],
    ["wrong", ["if (no bread) wait"], ["Ada takes bread that is not there."]],
    ["loop", ["while (no bread) wait"], ["Many locks do not keep the order of the line."]],
    ["Ada sleeps", ["while (no bread) wait"], []],
    ["Dan comes", [], []],
  ])("has at the shot %s this code and this note", (shot, code, note) => {
    const [wide, tall] = formsOf(at(shot)).map(({ picture }) => picture);
    for (const picture of [wide, tall]) {
      expect(picture && wordsOf(picture, "code")).toEqual(code);
    }
    expect(wide && wordsOf(wide, "note").join(" ")).toBe(note.join(" "));
    expect(tall && wordsOf(tall, "note")).toEqual(note);
  });

  it("shows only with the wrong code a bread that is not there, over the head of Ada", () => {
    for (const name of FILM.names) {
      for (const { picture } of formsOf(at(name))) {
        const nothing = surfaceOf(picture, "no bread");
        expect(nothing !== undefined).toBe(name === "wrong");
        if (nothing !== undefined) {
          // It is at the place where Ada has a real bread later, and it has the color of the table.
          const later = formsOf(at("Ada takes")).map((form) => boxOf(form.picture, "bread Dan"));
          expect(later).toContainEqual(boxOf(picture, "no bread"));
          expect(nothing.tone).toBe(surfaceOf(picture, "table")?.tone);
        }
      }
    }
  });

  it("names each place", () => {
    for (const { picture } of formsOf(at("start"))) {
      expect(
        ["line name", "room name", "table name", "out name"].map((key) => textOf(picture, key)),
      ).toEqual(["Line: awake", "Inside: one at a time", "Table for one bread", "Out"]);
    }
  });
});

describe("the questions and the choice", () => {
  it.each<[Question, string, readonly string[]]>([
    ["gets", "ask gets", ["Ada", "Cid"]],
    ["needs", "ask needs", ["Cid", "Dan"]],
  ])("asks %s with a pill for each answer", (question, shot, words) => {
    expect(ANSWERS[question]).toEqual(words);
    for (const { picture } of formsOf(at(shot))) {
      expect(picture.areas.map(({ label, set, pressed }) => [label, set, pressed])).toEqual(
        words.map((word, i) => [word, { [question]: i + 1 }, undefined]),
      );
      expect(wordsOf(picture, question)).toEqual(words);
      expect(strengthOf(picture, `${question} 0`)).toBe(1);
    }
    words.forEach((word, i) => {
      expect(model(at(shot, { [question]: i + 1 })).said[question]).toBe(word);
    });
    expect(model(at(shot)).said[question]).toBeNull();
  });

  it("has areas only at the questions and in the last step", () => {
    const shots = FILM.names.filter((name) =>
      formsOf(at(name)).some(({ picture }) => picture.areas.length > 0),
    );
    expect(shots).toEqual(["ask gets", "ask needs", "try"]);
    // A pill that is still on its way takes no click.
    for (const shot of shots.map(shotOf)) {
      for (const { picture } of formsOf({ ...NOTHING, shot: shot - 0.1 })) {
        expect(picture.areas).toEqual([]);
      }
    }
    expect(QUESTIONS).toEqual(["gets", "needs"]);
  });

  it.each([0, 1, 2, 3, 4])("marks the choice %i, and no other one", (wake) => {
    const words = ["Cid", "Dan", "Both", "Two benches"];
    for (const { picture } of formsOf(at("try", { wake }))) {
      expect(picture.areas.map(({ label, set, pressed }) => [label, set, pressed])).toEqual(
        words.map((word, i) => [word, { wake: i + 1 }, i + 1 === wake]),
      );
      picture.areas.forEach(({ key, corners }, i) => {
        const pill = surfaceOf(picture, key);
        expect(pill?.outline).toEqual(corners);
        expect(pill?.tone).toBe(i + 1 === wake ? "chosen" : "button");
        expect(textOf(picture, key)).toBe(words[i]);
      });
    }
  });
});

describe("the words", () => {
  /** All shots at which the film rests with a caption, and all captions on the way to a shot. */
  const rests = new Map<string, Set<string>>();
  const ways = new Map<string, Set<string>>();
  const add = (to: Map<string, Set<string>>, key: string, value: string) =>
    to.set(key, (to.get(key) ?? new Set()).add(value));
  const STEP = 0.05;
  const frames = Array.from({ length: Math.floor(scene.duration / STEP) }, (_, i) => {
    const { caption, params: now } = scene.frame(i * STEP, {});
    return { caption, shot: now.shot ?? Number.NaN };
  });
  frames.forEach(({ caption, shot }, i) => {
    const name = FILM.names[Math.ceil(shot)] ?? "";
    if (!Number.isInteger(shot)) {
      add(ways, name, caption);
    } else if (frames[i - 1]?.shot === shot && frames[i + 1]?.shot === shot) {
      add(rests, caption, name);
    }
  });

  // A caption must be true at each of its shots, not only at the last one.
  it.each<[string, string[]]>([
    ["Ada found no bread, and sleeps.", ["start"]],
    ["Ben comes with bread, and goes in.", ["Ben is inside"]],
    ["Cid comes too, and joins the line.", ["Cid comes"]],
    ["Ben puts the bread on the table.", ["bread"]],
    ["Ben calls, and Ada wakes up.", ["Ben calls"]],
    ["Ada goes to the end of the line.", ["Ada is awake"]],
    ["Ada is awake, but not inside.", ["names"]],
    ["Ben goes out. The room is free.", ["Ben goes"]],
    ["Who gets the bread?", ["ask gets"]],
    ["Cid was first in the line.", ["Cid is inside"]],
    ["Cid takes the bread, and goes out.", ["Cid takes"]],
    ["Ada comes in. The table is empty.", ["Ada is inside"]],
    ["With if, Ada would not look again.", ["wrong"]],
    ["The call only means: look again.", ["loop"]],
    ["Ada sleeps again. The room is free.", ["Ada sleeps"]],
    ["Dan brings bread, and calls.", ["Dan calls"]],
    ["Now nobody is ahead of Ada.", ["Ada is in again"]],
    ["Ada looks, and takes the bread.", ["Ada takes"]],
    ["The next day, two customers sleep.", ["next day"]],
    ["Two bakers come. Ben goes in.", ["Ben first"]],
    ["Ben brings bread, and wakes Ada.", ["Ben calls Ada"]],
    ["Ada goes behind Dan in the line.", ["Ben is done"]],
    ["Dan goes in, but the table is full.", ["Dan is in"]],
    ["So Dan sleeps on the same bench.", ["Dan sleeps"]],
    ["Ada comes in, and takes the bread.", ["Ada has it"]],
    ["The table is empty. Ada must call.", ["Ada has it"]],
    ["Who should wake up: Cid or Dan?", ["ask needs"]],
    ["Dan has bread, but Cid wakes up.", ["Ada calls Cid"]],
    ["A call cannot choose the sleeper.", ["Ada calls Cid"]],
    ["Cid joins the line. Ada goes out.", ["Ada is done"]],
    ["Cid comes in, and finds no bread.", ["Cid is in"]],
    ["Cid sleeps again, and no one calls.", ["Cid sleeps"]],
    ["Dan has bread, and both sleep.", ["Cid sleeps"]],
    ["Back to Ada's call.", ["back"]],
    ["Choose who wakes up.", ["try"]],
  ])("rests with the words: %s", (caption, shots) => {
    expect([...(rests.get(caption) ?? [])]).toEqual(shots);
  });

  it("has no other caption", () => {
    expect(rests.size).toBe(35);
  });

  // Somebody goes out before the caption speaks about the next one.
  it.each([
    ["Cid goes", "Cid takes the bread, and goes out."],
    ["Ada is inside", "Ada comes in. The table is empty."],
    ["Ada is in", "Ada comes in, and takes the bread."],
    ["Ada is done", "Cid joins the line. Ada goes out."],
    ["Cid is in", "Cid comes in, and finds no bread."],
  ])("says on the way to %s: %s", (shot, caption) => {
    expect([...(ways.get(shot) ?? [])]).toEqual([caption]);
  });

  it("answers the answer of the person", () => {
    expect(captionsOf(scene, "first", { gets: 1 })).toContain("No: Cid was first in the line.");
    expect(captionsOf(scene, "first", { gets: 2 })).toContain("Right: Cid was first in the line.");
    expect(captionsOf(scene, "bench", { needs: 1 })).toContain("Dan has bread, but Cid wakes up.");
    expect(captionsOf(scene, "bench", { needs: 2 })).toContain(
      "Right, Dan. But the call wakes Cid.",
    );
  });

  it.each([
    [1, "Cid finds no bread, and both sleep."],
    [2, "Luck: this time, the call wakes Dan."],
    [3, "Cid finds none, but Dan has bread."],
    [4, "Ada calls only the bakers' bench."],
  ])("says what happens after the choice %i", (wake, caption) => {
    expect(scene.frame(scene.duration - 0.1, { wake }).caption).toBe(caption);
  });
});
