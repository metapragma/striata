import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing, Label, Place } from "../../math/drawing";
import { wordsOf } from "../../math/drawing";
import { between } from "../../test/arbitraries";
import { captionsOf, restsOf } from "../../test/film";
import {
  boxOf,
  doubleKeys,
  jumpsOf,
  labelsOf,
  outsideOf,
  strengthOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { ANSWERS, model, type NullParams, shotOf, type Tone } from "./math";
import { FILM, NOTES } from "./math/film";
import {
  ALL_PILOTS,
  answersTo,
  CHEN,
  FLEW,
  NO,
  notInList,
  PILOTS,
  QUESTIONS,
  type QuestionId,
  UNKNOWN,
  YES,
} from "./math/pilots";
import { scene } from "./scene";

const START: NullParams = { shot: 0, says: 0, asks: 0, gone: CHEN };
const at = (shot: string): NullParams => ({ ...START, shot: shotOf(shot) });
const own = (asks: number, gone: number): NullParams => ({ ...at("try"), asks, gone });
type Picture = Drawing<Tone>;
const formsOf = (p: NullParams): readonly [wide: Picture, tall: Picture] => [
  model(p).drawing,
  model(p).tall,
];
const shown = (picture: Picture): readonly Label<Tone>[] =>
  labelsOf(picture).filter(({ strength }) => strength > 0.02);

/** The table, written a second time. */
const TABLE = [
  { name: "Ada", id: 10, hours: 5200 },
  { name: "Bo", id: 20, hours: 3100 },
  { name: "Chen", id: 30, hours: 2800 },
  { name: "Dara", id: 40, hours: 4400 },
  { name: "Eli", id: 50, hours: 6100 },
] as const;
const NAMES = TABLE.map(({ name }) => name);
const everyWay = [0, 1, 2].flatMap((asks) =>
  Array.from({ length: ALL_PILOTS + 1 }, (_, gone) => [asks, gone] as const),
);
const isEmpty = (gone: number, i: number): boolean => [...gone.toString(2)].reverse()[i] === "1";

/**
 * The answer by a second way: put many values in the empty cell. If the test is true for all of them,
 * the answer is yes. If it is false for all of them, the answer is no. If not, it is unknown.
 */
function overAll<T>(values: readonly T[], test: (value: T) => boolean): number {
  const results = new Set(values.map(test));
  return results.size > 1 ? UNKNOWN : results.has(true) ? YES : NO;
}
const HOURS = Array.from({ length: 80 }, (_, i) => 100 * i);
const again = (question: QuestionId, gone: number): readonly number[] =>
  TABLE.map(({ hours }, i) => {
    const values = isEmpty(gone, i) ? HOURS : [hours];
    return question === "empty"
      ? overAll([isEmpty(gone, i)], (is) => is)
      : overAll(values, (value) => (question === "under" ? value < 5000 : value >= 5000));
  });
/** Any pilot, also one who is not in the table, can stand in an empty cell of the list. */
const notInAgain = (list: readonly number[], hasEmpty: boolean): readonly number[] =>
  TABLE.map(({ id }) =>
    overAll(hasEmpty ? [10, 20, 30, 40, 50, 60] : [0], (one) => ![...list, one].includes(id)),
  );
const withYes = (answers: readonly number[]): readonly string[] =>
  NAMES.filter((_, i) => answers[i] === 2);
const said = (names: readonly string[]): string =>
  names.length === 0 ? "nobody" : names.join(", ");

describe("the answers", () => {
  it("have the same table", () => {
    expect(PILOTS.map(({ name, id, hours }) => ({ name, id, hours }))).toEqual(TABLE);
    expect(PILOTS.filter(({ bit }) => bit === CHEN).map(({ name }) => name)).toEqual(["Chen"]);
    expect([NO, UNKNOWN, YES]).toEqual([0, 1, 2]);
  });

  it("are unknown if the value of the empty cell can change them, for all empty cells", () => {
    for (const [asks, gone] of everyWay) {
      const question = QUESTIONS[asks] ?? "under";
      expect(answersTo(question, gone), `${question} ${gone}`).toEqual(again(question, gone));
    }
  });

  it("lose exactly the empty cells in the first two answers together", () => {
    for (let gone = 0; gone <= ALL_PILOTS; gone += 1) {
      const [under, other, empty] = QUESTIONS.map((id) => withYes(answersTo(id, gone)));
      const lost = NAMES.filter((name) => !under?.includes(name) && !other?.includes(name));
      expect(lost).toEqual(empty);
      expect(lost).toEqual(NAMES.filter((_, i) => isEmpty(gone, i)));
      expect(model(own(0, gone))).toMatchObject({ lost: lost.length, pilots: 5 });
      expect(under?.filter((name) => other?.includes(name))).toEqual([]);
    }
  });

  it("are the same for each list of ids as with all pilots who can stand in the empty cell", () => {
    for (let set = 0; set <= ALL_PILOTS; set += 1) {
      const list = TABLE.filter((_, i) => isEmpty(set, i)).map(({ id }) => id);
      expect(notInList(list)).toEqual(notInAgain(list, false));
      expect(notInList([...list, null])).toEqual(notInAgain(list, true));
      expect(notInList([null, ...list])).toEqual(notInAgain(list, true));
      expect(withYes(notInList([...list, null]))).toEqual([]);
    }
    expect(FLEW).toEqual([10, 40]);
  });
});

/** The cell with a name. In the answer, it is the cream one. */
function rowOf(picture: Picture, name: string) {
  const [quiet, cream] = [`row ${name}`, `row ${name} answer`];
  return boxOf(picture, strengthOf(picture, cream) > 0 ? cream : quiet);
}
/** The place of each row, read from the picture: under "no", under "yes", or in the middle of both. */
function placesIn(picture: Picture): readonly number[] {
  const [no, unknown, yes] = ["no", "unknown", "yes"].map(
    (word) => labelsOf(picture).find(({ key }) => key === `head ${word}`)?.at[0],
  );
  if (no === undefined || yes === undefined) {
    throw new Error("The places have no words.");
  }
  const step = (yes - no) / 2;
  expect((unknown ?? no + step) - no).toBeCloseTo(step, 0);
  return NAMES.map((name) => Number(((rowOf(picture, name).left - no) / step).toFixed(1)) + 0);
}
/** The names with a row in cream. */
const creamRows = (picture: Picture): readonly string[] =>
  NAMES.filter((name) => strengthOf(picture, `row ${name} answer`) === 1);
const boundsOf = (places: readonly Place[]) => {
  const [xs, ys] = [places.map(([x]) => x), places.map(([, y]) => y)];
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  };
};

const film = between(0, shotOf("try")).map((shot) => ({ ...START, shot }));
const mine = fc.constantFrom(...everyWay).map(([asks, gone]) => own(asks, gone));
const params: fc.Arbitrary<NullParams> = fc.oneof(film, mine);

describe("the picture", () => {
  it("puts each row under the word of its answer, for each question and all empty cells", () => {
    for (const [asks, gone] of everyWay) {
      const answers = again(QUESTIONS[asks] ?? "under", gone);
      for (const picture of formsOf(own(asks, gone))) {
        expect(placesIn(picture)).toEqual(answers);
        expect(creamRows(picture)).toEqual(withYes(answers));
        for (const id of QUESTIONS) {
          expect(textOf(picture, `answer ${id}`)).toBe(said(withYes(again(id, gone))));
        }
        for (const [i, { name, hours }] of TABLE.entries()) {
          expect(textOf(picture, `hours ${name}`)).toBe(isEmpty(gone, i) ? undefined : `${hours}`);
          expect(strengthOf(picture, `empty ${name}`)).toBe(isEmpty(gone, i) ? 1 : 0);
          expect(textOf(picture, `id ${name}`)).toBeUndefined();
        }
      }
    }
  });

  it("puts the rows at the right place at each rest of the film", () => {
    const [under, other, empty] = [
      again("under", CHEN),
      again("other", CHEN),
      again("empty", CHEN),
    ];
    const [list, longer] = [notInAgain([10, 40], false), notInAgain([10, 40], true)];
    const places: Readonly<Record<string, readonly number[]>> = {
      ada: [0, 1, 1, 1, 1],
      bo: [0, 2, 1, 1, 1],
      last: under,
      chen: under,
      stuck: under,
      take: under,
      not: other,
      still: other,
      other: other,
      neither: other,
      null: empty,
      has: empty,
      two: list,
      three: list,
      again: longer,
      maybe: longer,
      perhaps: longer,
      same: longer,
      nobody: longer,
      try: under,
    };
    const untested = ["pilots", "asks", "ids", "flight", "many", "said"];
    expect([...Object.keys(places), ...untested].toSorted()).toEqual(FILM.names.toSorted());
    for (const [name, answers] of Object.entries(places)) {
      for (const picture of formsOf(at(name))) {
        expect(placesIn(picture), name).toEqual(answers);
      }
    }
    // Before a test, all rows are in the middle, and no place has a word.
    for (const [k, picture] of formsOf(at("ada")).entries()) {
      const { left } = rowOf(picture, "Chen");
      for (const name of untested) {
        const before = formsOf(at(name))[k] as Picture;
        expect(NAMES.map((one) => rowOf(before, one).left)).toEqual(NAMES.map(() => left));
        expect(shown(before).filter(({ key }) => key.startsWith("head"))).toEqual([]);
      }
    }
  });

  it("says the word “unknown” only after a test that has this answer", () => {
    const before = ["pilots", "asks", "ada", "bo", "last", "chen", "ids", "flight", "many", "said"];
    for (const name of FILM.names) {
      for (const picture of formsOf(at(name))) {
        const word = shown(picture).some(({ key }) => key === "head unknown");
        expect(word, name).toBe(![...before, "again", "maybe"].includes(name));
      }
    }
  });

  it("has the answer of the film in cream, and the same names beside the question", () => {
    const answers = {
      take: ["under", "Bo, Dara"],
      other: ["other", "Ada, Eli"],
      has: ["empty", "Chen"],
      three: ["list", "Bo, Chen, Eli"],
      nobody: ["list", "nobody"],
      try: ["under", "Bo, Dara"],
    } as const;
    for (const name of FILM.names) {
      const answer = answers[name as keyof typeof answers];
      for (const picture of formsOf(at(name))) {
        if (answer === undefined) {
          expect(creamRows(picture), name).toEqual(name === "neither" ? ["Ada", "Eli"] : []);
        } else {
          const [id, names] = answer;
          expect(textOf(picture, `answer ${id}`)).toBe(names);
          expect(said(creamRows(picture))).toBe(names);
          expect(strengthOf(picture, "taken")).toBe(1);
        }
      }
    }
  });

  test.prop([params])("has all five rows, on five lines, and between the places", (p) => {
    for (const picture of formsOf(p)) {
      const boxes = NAMES.map((name) => rowOf(picture, name));
      for (const [i, box] of boxes.entries()) {
        expect(box.top).toBeGreaterThan(boxes[i - 1]?.bottom ?? -99);
        const name = labelsOf(picture).find(({ key }) => key === `name ${NAMES[i]}`);
        expect(name?.strength).toBe(1);
        // A row takes its name with it.
        expect((name?.at[0] ?? 0) - box.left).toBeCloseTo(0.13 * (box.right - box.left), 0);
      }
    }
  });

  it("moves a row only over its own line, and in one direction", () => {
    for (const k of [0, 1] as const) {
      for (const name of NAMES) {
        const tops = new Set<string>();
        for (let shot = shotOf("take"); shot <= shotOf("not"); shot += 0.05) {
          const { left, top } = rowOf(formsOf({ ...START, shot })[k], name);
          tops.add(top.toFixed(6));
          const [from, to] = ["take", "not"].map((one) => rowOf(formsOf(at(one))[k], name).left);
          expect(left).toBeGreaterThanOrEqual(Math.min(from ?? 99, to ?? 99) - 1e-9);
          expect(left).toBeLessThanOrEqual(Math.max(from ?? -99, to ?? -99) + 1e-9);
        }
        expect(tops.size).toBe(1);
      }
    }
  });

  it("has a cream row only where a yes is, at each moment", () => {
    for (let shot = 0; shot <= shotOf("try"); shot += 0.04) {
      for (const picture of formsOf({ ...START, shot })) {
        for (const name of NAMES) {
          if (strengthOf(picture, `row ${name} answer`) > 0) {
            const [row, ground] = [rowOf(picture, name), boxOf(picture, "taken")];
            expect(row.left + 12, `${name} at ${shot}`).toBeGreaterThan(ground.left);
          }
        }
      }
    }
  });

  it("lets no row move while it is in the answer, and shows the words before a row goes to them", () => {
    // A new question takes the rows back to the middle, and there the places have no words.
    const back = ["ids", "flight"].map((name) => shotOf(name) - 1);
    for (let shot = 0; shot < shotOf("try"); shot += 0.02) {
      for (const [k, picture] of formsOf({ ...START, shot }).entries()) {
        const [before, after] = [Math.floor(shot), Math.floor(shot) + 1].map((one) =>
          NAMES.map((name) => rowOf(formsOf({ ...START, shot: one })[k] as Picture, name).left),
        );
        const onTheWay = NAMES.filter((name, i) => {
          const { left } = rowOf(picture, name);
          return [before, after].every((lefts) => Math.abs(left - (lefts?.[i] ?? 0)) > 0.5);
        });
        if (strengthOf(picture, "taken") > 0.02) {
          expect(onTheWay, `shot ${shot}`).toEqual([]);
        }
        const word = labelsOf(picture).find(({ key }) => key === "head no");
        if (onTheWay.length > 0 && !back.includes(Math.floor(shot))) {
          expect(word?.strength, `shot ${shot}`).toBe(1);
        }
      }
    }
  });

  it("has the rows bright that the caption talks about", () => {
    const all = NAMES;
    const bright: Readonly<Record<string, readonly string[]>> = {
      pilots: all,
      asks: all,
      ada: ["Ada"],
      bo: ["Bo"],
      chen: ["Chen"],
      stuck: ["Chen"],
      last: ["Dara", "Eli"],
      not: ["Ada", "Bo", "Dara", "Eli"],
      still: ["Chen"],
      neither: ["Chen"],
      null: all,
      ids: all,
      two: all,
      flight: all,
      many: all,
      said: all,
      again: ["Ada", "Dara"],
      maybe: ["Bo"],
      perhaps: ["Bo"],
      same: ["Chen", "Eli"],
    };
    for (const name of FILM.names) {
      for (const picture of formsOf(at(name))) {
        const light = picture.surfaces.filter(
          ({ key, light }) => /^row \w+$/.test(key) && light === 1,
        );
        expect(
          light.map(({ key }) => key.slice(4)),
          name,
        ).toEqual(bright[name] ?? []);
      }
    }
  });

  test.prop([params])("has dark words on each bright row, and light words on the others", (p) => {
    for (const picture of formsOf(p)) {
      for (const name of NAMES) {
        const row = picture.surfaces.find(({ key }) => key === `row ${name}`);
        const cream = strengthOf(picture, `row ${name} answer`);
        const text = labelsOf(picture).find(({ key }) => key === `name ${name}`);
        const isBright = Math.max(cream, row?.light ?? 0) > 0.5;
        expect(text?.parts.map(({ tone }) => tone)).toEqual([isBright ? "dark" : "text"]);
      }
    }
  });

  it("has one bright question for the person, and it is the one of the places", () => {
    for (const [asks, gone] of everyWay) {
      for (const picture of formsOf(own(asks, gone))) {
        const bright = QUESTIONS.filter((id) =>
          ["question", "answer"].every((kind) =>
            labelsOf(picture)
              .find(({ key }) => key === `${kind} ${id}`)
              ?.parts.every(({ tone }) => typeof tone === "object" && tone.k === 1),
          ),
        );
        expect(bright).toEqual([QUESTIONS[asks]]);
      }
    }
  });

  it("has a line only below a question that shows and that the person can choose", () => {
    for (let shot = shotOf("nobody"); shot <= shotOf("try"); shot += 0.02) {
      for (const picture of formsOf({ ...START, shot })) {
        for (const { key, strength } of picture.lines.filter(({ key }) => /question/.test(key))) {
          const text = labelsOf(picture).find((one) => `mark ${one.key}` === key);
          expect(strength).toBeLessThanOrEqual((text?.strength ?? 0) + 1e-9);
        }
      }
    }
    for (const [asks, gone] of everyWay) {
      for (const picture of formsOf(own(asks, gone))) {
        expect(
          picture.lines.map(({ key }) => key).filter((key) => key.includes("question")),
        ).toEqual(QUESTIONS.filter((_, i) => i !== asks).map((id) => `mark question ${id}`));
      }
    }
  });

  it("does not change the names of an answer while a person can read them", () => {
    for (let shot = shotOf("two"); shot <= shotOf("nobody"); shot += 0.01) {
      for (const picture of formsOf({ ...START, shot })) {
        const answer = shown(picture).find(({ key }) => key === "answer list");
        if (answer !== undefined) {
          expect(wordsOf(answer)).toBe(shot < shotOf("flight") ? "Bo, Chen, Eli" : "nobody");
        }
      }
    }
  });

  it("has the list with its empty cell only in the step about the list", () => {
    const items = (picture: Picture) =>
      ["item 10", "item 40", "item empty"].filter((key) => strengthOf(picture, key) === 1);
    for (const name of FILM.names) {
      const [first, flight, last] = ["ids", "flight", "nobody"].map(shotOf) as [
        number,
        number,
        number,
      ];
      const shot = shotOf(name);
      const inList = shot >= first && shot <= last;
      for (const picture of formsOf(at(name))) {
        expect(items(picture), name).toEqual(
          inList ? ["item 10", "item 40", ...(shot >= flight ? ["item empty"] : [])] : [],
        );
        for (const { name: pilot, id } of TABLE) {
          expect(textOf(picture, `id ${pilot}`)).toBe(inList ? `${id}` : undefined);
        }
      }
    }
  });

  it("has a line around the empty cell when the scene talks about it", () => {
    const marked = (name: string) =>
      model(at(name))
        .drawing.lines.filter(({ key }) => key.startsWith("mark ") && !key.includes("question"))
        .map(({ key }) => key);
    expect(marked("chen")).toEqual(["mark Chen"]);
    expect(marked("stuck")).toEqual(["mark Chen"]);
    for (const name of ["flight", "many", "said", "again", "maybe", "perhaps", "same"]) {
      expect(marked(name)).toEqual(["mark item"]);
    }
    expect(marked("take")).toEqual([]);
    expect(marked("nobody")).toEqual([]);
  });

  it("has cream only for the answers", () => {
    for (const p of [...FILM.names.map(at), own(1, 3), own(2, ALL_PILOTS)]) {
      for (const picture of formsOf(p)) {
        for (const { key, parts } of shown(picture)) {
          const cream = parts.some(({ tone }) => typeof tone === "object" && tone.to === "answer");
          expect(cream, key).toBe(key.startsWith("answer "));
        }
        for (const { key, tone } of picture.surfaces) {
          expect(tone === "answer", key).toBe(key.endsWith(" answer"));
        }
      }
    }
  });

  test.prop([params])("stays in the picture, and has each key one time", (p) => {
    const [wide, tall] = formsOf(p);
    expect(outsideOf(wide, 88.9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
    expect(doubleKeys(wide)).toEqual([]);
    expect(doubleKeys(tall)).toEqual([]);
  });

  it("has no text on another text for each choice of the person", () => {
    for (const [asks, gone] of everyWay) {
      for (const picture of formsOf(own(asks, gone))) {
        expect(textsOnTexts(picture)).toEqual([]);
      }
    }
  });

  it("has no text on another text at any moment of the film", () => {
    for (let shot = 0; shot <= shotOf("try"); shot += 0.04) {
      for (const picture of formsOf({ ...START, shot })) {
        // A row on its way goes over the words of nothing, because the words are over the rows.
        expect(textsOnTexts(picture), `shot ${shot}`).toEqual([]);
      }
    }
  });

  it.each([0, 1] as const)("has no part that comes or goes at once, in form %i", (k) => {
    const pictureAt = (shot: number) => formsOf({ ...START, shot })[k];
    expect(jumpsOf(pictureAt, shotOf("try"), "lines too")).toEqual([]);
  });
});

describe("the clicks", () => {
  it("ask another question, or change one cell", () => {
    for (const [asks, gone] of everyWay) {
      for (const { areas } of formsOf(own(asks, gone))) {
        expect(areas.map(({ set }) => set)).toEqual([
          ...TABLE.map((_, i) => ({ gone: isEmpty(gone, i) ? gone - 2 ** i : gone + 2 ** i })),
          { asks: 0 },
          { asks: 1 },
          { asks: 2 },
        ]);
        expect(areas.slice(5).map(({ pressed }) => pressed)).toEqual([
          false,
          asks === 1,
          asks === 2,
        ]);
        expect(areas.slice(0, 5).map(({ label }) => label)).toEqual(
          NAMES.map((name, i) =>
            isEmpty(gone, i) ? `Fill the cell of ${name}` : `Make the cell of ${name} empty`,
          ),
        );
      }
    }
  });

  it("lie on the question and on the row, and only in the last step", () => {
    for (const [asks, gone] of everyWay) {
      for (const picture of formsOf(own(asks, gone))) {
        const boxes = picture.areas.map(({ corners }) => boundsOf(corners));
        for (const [i, id] of QUESTIONS.entries()) {
          const [text, box] = [
            shown(picture).find(({ key }) => key === `question ${id}`),
            boxes[5 + i] ?? boundsOf([]),
          ];
          expect(text?.at[1]).toBeGreaterThan(box.top);
          expect(text?.at[1]).toBeLessThan(box.bottom);
          expect(text?.at[0]).toBeGreaterThan(box.left);
        }
        for (const [i, name] of NAMES.entries()) {
          const [row, box] = [rowOf(picture, name), boxes[i] ?? boundsOf([])];
          expect(row.left).toBeCloseTo(box.left, 9);
          expect(row.top).toBeGreaterThan(box.top);
          expect(row.bottom).toBeLessThan(box.bottom);
        }
        for (const [i, a] of boxes.entries()) {
          for (const b of boxes.slice(i + 1)) {
            const over =
              Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1e-9 &&
              Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1e-9;
            expect(over).toBe(false);
          }
        }
      }
    }
    for (const name of FILM.names.filter((one) => one !== "try")) {
      expect(model(at(name)).drawing.areas).toEqual([]);
    }
  });
});

describe("the words", () => {
  const captions = scene.steps.flatMap(({ id }) => captionsOf(scene, id));
  const [under, other] = [again("under", CHEN), again("other", CHEN)];

  it("have the right answer for each row", () => {
    expect(under).toEqual([0, 2, 1, 2, 0]);
    expect(captions).toContain("5200 is not under 5000: no.");
    expect(captions).toContain("3100 is under 5000: yes.");
    expect(captions).toContain("Dara: yes. Eli: no.");
    expect(NOTES.only).toBe("Only Chen is still in the middle.");
    expect(captions).toContain("“Not unknown” is still unknown.");
    expect(NOTES.sides).toBe("Bo and Dara were a yes. Now they are a no.");
    expect(other).toEqual([2, 0, 1, 0, 2]);
    expect(captions).toContain("This answer: Ada and Eli.");
    expect(withYes(other)).toEqual(["Ada", "Eli"]);
    expect(captions).toContain("Chen is in neither answer.");
    expect(NOTES.four).toBe("The two answers together have only four names.");
    expect([...withYes(under), ...withYes(other)]).toHaveLength(4);
    expect(NOTES.null).toBe("In SQL, an empty cell is called null.");
    expect(captions).toContain("This question finds Chen.");
    expect(withYes(again("empty", CHEN))).toEqual(["Chen"]);
    expect(NOTES.where).toBe("In SQL, “where” keeps only the rows with a yes.");
  });

  it("have two possible answers for the empty cell, also with “not”", () => {
    expect(NOTES.both).toBe("Without the hours, nobody can say yes or no.");
    expect(new Set(HOURS.map((hours) => hours < 5000)).size).toBe(2);
    expect(new Set(HOURS.map((hours) => !(hours < 5000))).size).toBe(2);
  });

  it("ask the question that the rows answer, for all empty cells", () => {
    /** Reads a condition as SQL does. An empty cell gives `null`, and `null` is not a yes. */
    const read = (words: string, hours: number | null): boolean | null => {
      if (words === "hours is null") {
        return hours === null;
      }
      const [, no, limit] = /^(not )?hours < (\d+)$/.exec(words) ?? [];
      expect(limit, words).toBeDefined();
      return hours === null ? null : hours < Number(limit) !== (no !== undefined);
    };
    for (const [asks, gone] of everyWay) {
      const picture = model(own(asks, gone)).drawing;
      const words = textOf(picture, `question ${QUESTIONS[asks]}`) ?? "";
      const places = TABLE.map(({ hours }, i) => {
        const answer = read(words, isEmpty(gone, i) ? null : hours);
        return answer === null ? 1 : answer ? 2 : 0;
      });
      expect(placesIn(picture), words).toEqual(places);
      expect(picture.areas.map(({ label }) => label)).toContain(`Ask: ${words}`);
    }
    for (const name of ["ids", "three", "nobody"]) {
      expect(textOf(model(at(name)).drawing, "question list")).toBe("id not in");
    }
  });

  it("are right about “hours = null”: it is unknown for each row, and for Chen too", () => {
    expect(NOTES.equal).toBe("But “hours = null” finds nobody: unknown for all.");
    const answers = TABLE.map(({ hours }, i) => {
      // Two empty cells can have two different values.
      const left = isEmpty(CHEN, i) ? HOURS : [hours];
      return overAll(
        left.flatMap((one) => HOURS.map((two) => [one, two] as const)),
        ([one, two]) => one === two,
      );
    });
    expect(answers).toEqual([1, 1, 1, 1, 1]);
  });

  it("have the right names and ids for the list", () => {
    expect(captions).toContain("Ada and Dara are in the list: no.");
    expect(TABLE.filter(({ id }) => id === 10 || id === 40).map(({ name }) => name)).toEqual([
      "Ada",
      "Dara",
    ]);
    expect(NOTES.other).toContain("20, 30 and 50");
    expect(captions).toContain("So the answer has three names.");
    expect(withYes(notInAgain([10, 40], false))).toEqual(["Bo", "Chen", "Eli"]);
    expect(captions).toContain("The same for Chen and Eli.");
    expect(captions).toContain("One empty cell, an empty answer.");
    expect(notInAgain([10, 40], true)).toEqual([0, 1, 1, 0, 1]);
    expect(NOTES.different).toBe("20 is not 10 and not 40. But the empty cell?");
    expect(NOTES.flight).toBe("No pilot is recorded, so an empty cell joins the list.");
    expect(captions).toContain("Ada and Dara: still a no.");
    expect(NOTES.still).toBe("10 and 40 are in the list, with or without the empty cell.");
    // Bo can be the pilot of the last flight, or not. The answer is different.
    expect(NOTES.perhaps).toBe("Perhaps Bo was the pilot, perhaps not.");
    expect([notInAgain([10, 40, 20], false)[1], notInAgain([10, 40, 60], false)[1]]).toEqual([
      0, 2,
    ]);
    // Without the empty cell, the answer has its three names again.
    expect(NOTES.cure).toBe("Keep empty cells out of such a list.");
    expect(withYes(notInList([...FLEW, null].filter((id) => id !== null)))).toHaveLength(3);
  });

  it("have the right answer to the question", () => {
    expect(ANSWERS).toEqual(["three", "two", "none"]);
    const list = scene.steps.find(({ id }) => id === "list");
    const answers = [{}, { says: 1 }, { says: 2 }, { says: 3 }].map((answer) =>
      captionsOf(scene, list?.id ?? "", answer).filter((words) =>
        /^(Right: none|No: none|None)\.$/.test(words),
      ),
    );
    expect(answers).toEqual([["None."], ["No: none."], ["No: none."], ["Right: none."]]);
  });

  it("count the names that the person loses", () => {
    for (const [asks, gone] of everyWay) {
      const { caption } = scene.frame(scene.duration, { asks, gone });
      const names = [...withYes(again("under", gone)), ...withYes(again("other", gone))];
      const lost = 5 - names.length;
      expect(caption).toBe(
        asks === 0 && gone === CHEN
          ? "Click a row or a question."
          : lost === 0
            ? "The first two answers have all five."
            : `The first two answers lose ${lost} of 5.`,
      );
      const note = textOf(model(own(asks, gone)).drawing, "note own");
      expect(note).toBe(
        lost === 0
          ? "Without an empty cell, “not” gives exactly the others."
          : asks === 2
            ? "This question finds the names that the other two lose."
            : "A click on a row makes its cell empty, or fills it.",
      );
    }
  });
});

describe("the film", () => {
  it("rests at each shot", () => {
    const rests = restsOf(scene);
    expect(rests.size).toBeGreaterThan(20);
    const stops = new Set<number>();
    for (let t = 0.05; t < scene.duration; t += 0.1) {
      const [now, before] = [scene.frame(t, {}), scene.frame(t - 0.05, {})].map(
        ({ params: p }) => (p as NullParams).shot,
      );
      if (now === before && now !== undefined && Number.isInteger(now)) {
        stops.add(now);
      }
    }
    expect(FILM.names.filter((name) => !stops.has(shotOf(name)))).toEqual([]);
  });

  it("does not say the answer to the question before the person answers", () => {
    for (const name of ["flight", "many"]) {
      for (const picture of formsOf(at(name))) {
        const words = shown(picture).map(wordsOf);
        expect(words).not.toContain("nobody");
        expect(strengthOf(picture, "taken")).toBe(0);
      }
    }
  });
});
