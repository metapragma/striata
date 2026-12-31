import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing } from "../../math/drawing";
import { boxOf, doubleKeys, outsideOf, textOf } from "../../test/picture";
import { model, type WhoParams } from "./math";
import { asks, FILM, shotOf } from "./math/film";
import { questionOf } from "./math/pick";
import {
  AFTER_MOVE,
  ask,
  BASES,
  changedBy,
  IDS,
  listMachineOf,
  MACHINES,
  type Machine,
  machineOf,
  PILOTS,
  type Pilot,
  type Question,
  RULES,
  type Rule,
  ruleWords,
} from "./math/rules";
import { scene } from "./scene";

const LAST = IDS.at(-1) ?? 0;
const rules = fc.constantFrom(...RULES);
const ids = fc.integer({ min: 1, max: LAST });
const bases = fc.constantFrom(...BASES);
/** Any table: some ids, each with any base. So a rule must hold for more than the table of the scene. */
const tables: fc.Arbitrary<readonly Pilot[]> = fc.uniqueArray(
  fc.record({ id: ids, name: fc.constant("Pilot"), base: bases }),
  { selector: ({ id }) => id, maxLength: 30 },
);
const windows = fc
  .tuple(ids, ids)
  .map(([a, b]): Question => ({ by: "id", from: Math.min(a, b), to: Math.max(a, b) }));
const byBase = bases.map((base): Question => ({ by: "base", base }));

const answersTo = (question: Question, { id, base }: Pilot): boolean =>
  question.by === "base" ? base === question.base : id >= question.from && id <= question.to;

/** All that a machine has: its rows, and its part of the second list. */
const contentOf = (machine: Machine, rule: Rule, hasList: boolean, pilots: readonly Pilot[]) =>
  JSON.stringify([
    pilots.filter(({ id }) => machineOf(rule, id) === machine),
    hasList
      ? BASES.filter((base) => listMachineOf(base) === machine).map((base) => [
          base,
          pilots.filter((one) => one.base === base).map(({ id }) => id),
        ])
      : [],
  ]);

describe("the rules", () => {
  // Also an id of a new pilot, which is higher than all others.
  test.prop([fc.oneof(ids, fc.integer({ min: 1, max: 1000 }))])(
    "put each id where the words say",
    (id) => {
      const words = ruleWords("ranges", machineOf("ranges", id));
      const [from = Number.NaN, to = Number.POSITIVE_INFINITY] =
        words.match(/\d+/g)?.map(Number) ?? [];
      expect(words).toBe(to === Number.POSITIVE_INFINITY ? `from ${from}` : `${from} to ${to}`);
      expect(from).toBeLessThanOrEqual(id);
      expect(to).toBeGreaterThanOrEqual(id);
      // The words name the first id of the machine, and the last one if there is a last one.
      expect(machineOf("ranges", from)).toBe(machineOf("ranges", id));
      expect(machineOf("ranges", Math.min(to, 1000))).toBe(machineOf("ranges", id));
      const machine = machineOf("hash", id);
      expect(ruleWords("hash", machine)).toBe(`remainder ${id - 4 * Math.floor(id / 4)}`);
    },
  );

  it("start each range after the end of the range before it", () => {
    const words = MACHINES.map((machine) => ruleWords("ranges", machine));
    expect(words).toEqual(["1 to 20", "21 to 40", "41 to 60", "from 61"]);
  });

  it("give each machine four of the ids on the line", () => {
    for (const rule of RULES) {
      for (const machine of MACHINES) {
        expect(IDS.filter((id) => machineOf(rule, id) === machine)).toHaveLength(4);
      }
    }
  });
});

describe("the machines that are asked", () => {
  test.prop([rules, fc.boolean(), fc.oneof(windows, byBase), tables])(
    "have each row of the answer",
    (rule, hasList, question, pilots) => {
      const { found, all } = ask(rule, hasList, question, pilots);
      const rows = pilots.filter((pilot) => answersTo(question, pilot));
      expect([...found].sort()).toEqual(rows.map(({ id }) => id).sort());
      for (const id of found) {
        expect(all).toContain(machineOf(rule, id));
      }
    },
  );

  test.prop([rules, windows, tables])(
    "are the same for each table: a rule does not know which ids have a pilot",
    (rule, question, pilots) => {
      expect(ask(rule, false, question, pilots).all).toEqual(ask(rule, false, question, []).all);
    },
  );

  test.prop([rules, windows, tables])(
    "can each have a row of the answer, so none of them can be left out",
    (rule, question, pilots) => {
      fc.pre(question.by === "id");
      for (const machine of ask(rule, false, question, pilots).all) {
        const possible = Array.from(
          { length: question.to - question.from + 1 },
          (_, i) => question.from + i,
        );
        expect(possible.some((id) => machineOf(rule, id) === machine)).toBe(true);
      }
    },
  );

  test.prop([rules, ids])("are one machine for one id, with both rules", (rule, id) => {
    expect(ask(rule, false, { by: "id", from: id, to: id }).all).toEqual([machineOf(rule, id)]);
  });

  test.prop([windows])("are neighbours with ranges, and all with a hash", (question) => {
    fc.pre(question.by === "id");
    const { from, to } = question;
    const near = ask("ranges", false, question).all;
    expect(near).toEqual(MACHINES.slice(near[0], (near.at(-1) ?? 0) + 1));
    expect(near.length).toBeLessThanOrEqual(Math.ceil((to - from) / 20) + 1);
    // Not almost all: from four ids on, each remainder is there.
    expect(ask("hash", false, question).all).toHaveLength(Math.min(4, to - from + 1));
  });

  test.prop([rules, byBase, tables])(
    "are all of them for a base without the list, and with it one more than the machines with a row",
    (rule, question, pilots) => {
      expect(ask(rule, false, question, pilots).all).toEqual(MACHINES);
      const { found, first, second, all } = ask(rule, true, question, pilots);
      expect(first).toHaveLength(1);
      expect(new Set(second)).toEqual(new Set(found.map((id) => machineOf(rule, id))));
      expect(all.length).toBeLessThanOrEqual(found.length + 1);
    },
  );
});

describe("the move of a pilot", () => {
  it("changes the machines that have something else after it, and no others", () => {
    for (const rule of RULES) {
      for (const hasList of [false, true]) {
        const differ = MACHINES.filter(
          (machine) =>
            contentOf(machine, rule, hasList, PILOTS) !==
            contentOf(machine, rule, hasList, AFTER_MOVE),
        );
        expect(changedBy(rule, hasList), `${rule}, ${hasList}`).toEqual(differ);
      }
    }
  });
});

const REST = { answer: 0, rule: 0, list: 1, from: 0, to: 0, base: 0 };
const FREE: WhoParams = { ...REST, shot: shotOf("free") };
const at = (shot: string, more: Partial<WhoParams> = {}) =>
  model({ ...REST, shot: shotOf(shot), ...more });

/** The machines whose card has the color of a question. */
const colored = ({ surfaces }: Drawing<string>): readonly Machine[] =>
  MACHINES.filter((machine) =>
    surfaces.some(({ key, strength }) => key === `asked ${machine}` && strength === 1),
  );
/** The machine on which the picture shows this surface. */
const machineUnder = (picture: Drawing<string>, key: string): Machine | undefined => {
  const { left, right, top, bottom } = boxOf(picture, key);
  return MACHINES.find((machine) => {
    const card = boxOf(picture, `machine ${machine}`);
    return left >= card.left && right <= card.right && top >= card.top && bottom <= card.bottom;
  });
};
const brightRows = ({ surfaces }: Drawing<string>): readonly number[] =>
  surfaces
    .filter(({ key, light }) => key.startsWith("row ") && light === 1)
    .map(({ key }) => Number(key.slice("row ".length)));

const moments: fc.Arbitrary<WhoParams> = fc
  .integer({ min: 0, max: (FILM.names.length - 1) * 20 })
  .map((n) => ({ ...REST, shot: n / 20 }));
/** The last step, with any question that some clicks can make. */
const asking: fc.Arbitrary<WhoParams> = fc
  .record({
    rule: fc.nat(1),
    list: fc.nat(1),
    clicks: fc.array(fc.nat(IDS.length + BASES.length - 1), { maxLength: 4 }),
  })
  .map(({ rule, list, clicks }) => {
    let now: WhoParams = { ...FREE, rule, list };
    for (const click of clicks) {
      const area = model(now).drawing.areas[click];
      now = area?.pressed === true ? { ...FREE, rule, list } : { ...now, ...area?.set };
    }
    return now;
  });

describe("the picture", () => {
  test.prop([fc.oneof(moments, asking)])("is in its frame, and each key is there once", (p) => {
    const { drawing, tall } = model(p);
    expect(outsideOf(drawing, 88.9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
    expect([drawing, tall].flatMap(doubleKeys)).toEqual([]);
  });

  it("has each row, each empty place and each base of the list on its machine", () => {
    for (const [name, rule] of [
      ["dealt", "ranges"],
      ["dealt again", "hash"],
      ["list", "hash"],
      ["free", "ranges"],
    ] as const) {
      const { drawing, tall } = at(name);
      for (const picture of [drawing, tall]) {
        for (const id of IDS) {
          const key = PILOTS.some((pilot) => pilot.id === id) ? `row ${id}` : `empty ${id}`;
          expect(machineUnder(picture, key), `${name}, ${key}`).toBe(machineOf(rule, id));
        }
        for (const base of name === "list" || name === "free" ? BASES : []) {
          expect(machineUnder(picture, `list ${base}`)).toBe(listMachineOf(base));
        }
      }
    }
  });

  it("colors the machines that are asked, also the ones without a row of the answer", () => {
    const { drawing } = at("how many, answers");
    expect(colored(drawing)).toEqual(MACHINES);
    expect(brightRows(drawing)).toEqual([70, 80]);
    expect(textOf(drawing, "count 4")).toBe("4");
    expect(colored(at("few, answers").drawing)).toEqual([3]);
    expect(colored(at("kyiv, answers").drawing)).toEqual(MACHINES);
    expect(colored(at("kyiv again, answers").drawing)).toEqual([0]);
    expect(colored(at("kyiv again, found").drawing)).toEqual([0, 2]);
    // "But Oslo has 6 pilots. Their rows are on all 4 machines."
    expect(colored(at("most, answers").drawing)).toEqual([2]);
    expect(colored(at("most, found").drawing)).toEqual(MACHINES);
    expect(brightRows(at("most, found").drawing)).toHaveLength(6);
    expect(colored(at("changed").drawing)).toEqual(changedBy("hash", true));
  });

  test.prop([asking])("shows the answer to the question of the person", (p) => {
    const question = questionOf(p);
    const { drawing, tall, own } = model(p);
    for (const picture of [drawing, tall]) {
      if (question === null) {
        expect(colored(picture)).toEqual([]);
        continue;
      }
      const { found, all } = ask(
        p.rule === 1 ? "hash" : "ranges",
        p.list === 1,
        question,
        AFTER_MOVE,
      );
      expect(colored(picture)).toEqual(all);
      expect([...brightRows(picture)].sort()).toEqual([...found].sort());
      expect(own?.asked).toBe(all.length);
      expect(textOf(picture, `count ${all.length}`)).toBe(`${all.length}`);
    }
  });

  test.prop([asking])(
    "has areas that say what they do, and one click takes a question away",
    (p) => {
      const { areas } = model(p).drawing;
      for (const { label, pressed, set } of areas) {
        const after = model({ ...p, ...set });
        const question = after.own?.question;
        expect(label).toBe(
          question === undefined
            ? ""
            : question.by === "base"
              ? `Ask who is in ${question.base}`
              : question.from === question.to
                ? `Ask for pilot ${question.from}`
                : `Ask for pilots ${question.from} to ${question.to}`,
        );
        expect(pressed === true).toBe(
          questionOf(p) !== null &&
            (question?.by === "base"
              ? p.base === set.base
              : p.base === 0 && p.from <= (set.from ?? 0) && p.to >= (set.to ?? 0)),
        );
      }
    },
  );

  it("does not change when the person gets the picture", () => {
    const start = (key: string) => scene.controls.find((control) => control.key === key)?.initial;
    const by = RULES.find((_, i) => i === start("rule")) ?? "ranges";
    expect(asks(by, start("list") === 1, null)).toEqual(FILM.at(shotOf("free")));
  });

  it("gives the person areas only in the last step", () => {
    FILM.names.forEach((_, shot) => {
      const { drawing } = model({ ...REST, shot });
      expect(drawing.areas).toHaveLength(shot === FREE.shot ? IDS.length + BASES.length : 0);
    });
  });
});

describe("the captions", () => {
  it("have the numbers of the picture", () => {
    const { few, changed, most, newest } = at("free");
    expect(few).toEqual({ ranges: 1, hash: 4, withRow: 2 });
    expect(changed).toEqual({ alone: 1, list: 3 });
    expect(most).toEqual({ base: "Oslo", count: 6 });
    expect(newest).toEqual([70, 80]);
    // "Two of them find no pilot."
    expect(few.hash - few.withRow).toBe(2);
  });

  it("answer what the person said", () => {
    const question = Array.from({ length: Math.ceil(scene.duration) }, (_, t) =>
      scene.frame(t, {}),
    ).find((frame) => frame.question !== null)?.question;
    const replies = [0, 1, 2, 3, 4].map(
      (answer) => scene.frame(question?.resumeAt ?? 0, { answer }).caption,
    );
    expect(replies[4]).toMatch(/^Right/);
    expect(new Set(replies).size).toBe(4);
    for (const reply of replies) {
      expect(reply).toMatch(/4/);
    }
  });
});
