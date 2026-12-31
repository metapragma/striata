import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing } from "../../math/drawing";
import { captionsOf, restsOf } from "../../test/film";
import {
  boxOf,
  doubleKeys,
  flashesIn,
  isIn,
  jumpsOf,
  labelsOf,
  lettersOf,
  outsideOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { model, type TeachParams } from "./math";
import { FILM, shotOf } from "./math/film";
import { ALL_LINES, linesIn, maskOf, PAIRS, SECOND, START, TEACHERS, TRAINEES } from "./math/teach";
import { scene } from "./scene";
import { tones } from "./symbols";

/** A line as a person writes it: the two ids. In a picture, the number of a line only holds its parts together. */
const idsOf = (line: number): string => {
  const { trainees, teachers } = PAIRS[line] ?? { trainees: -1, teachers: -1 };
  return `${TRAINEES[trainees]?.id} and ${TEACHERS[teachers]?.id}`;
};
const byName = (a: string, b: string): number => a.localeCompare(b);
const allIds = (lines: readonly number[]): readonly string[] => lines.map(idsOf).sort(byName);
/** The largest number of lines that one row has, at the trainees (0) or at the teachers (1). */
const mostAt = (side: 0 | 1, lines: readonly number[]): number => {
  const ids = lines.map((line) => idsOf(line).split(" and ")[side]);
  return Math.max(0, ...ids.map((id) => ids.filter((other) => other === id).length));
};

const NUMBERS = PAIRS.map((_, i) => i);
const anyLines = fc.subarray(NUMBERS);
const anyone = fc.nat({ max: TRAINEES.length - 1 });

describe("the lines", () => {
  test.prop([anyLines])("have one number together, and it names each of them", (lines) => {
    expect(linesIn(maskOf(lines))).toEqual(lines);
    expect(maskOf(lines)).toBeLessThanOrEqual(ALL_LINES);
  });

  it("fit into a column in as many cases as the count of the free choices gives", () => {
    const counts = { trainees: 0, teachers: 0, both: 0 };
    for (let mask = 0; mask <= ALL_LINES; mask++) {
      const { fits } = model({ ...REST, shot: LAST, lines: mask }).own;
      counts.trainees += fits.trainees ? 1 : 0;
      counts.teachers += fits.teachers ? 1 : 0;
      counts.both += fits.trainees && fits.teachers ? 1 : 0;
    }
    // Each trainee has one of three teachers or none, and each teacher has one of five trainees or none.
    // For both: k trainees, k teachers, and the ways to join them.
    const both = 1 + 5 * 3 + 10 * 3 * 2 + 10 * 1 * 6;
    expect(counts).toEqual({ trainees: 4 ** 5, teachers: 6 ** 3, both });
  });
});

const REST: TeachParams = { shot: 0, side: 0, lines: maskOf(START), who: 3 };
const paramsAt = (t: number): TeachParams => ({ ...REST, ...scene.frame(t, {}).params });
const LAST = shotOf("own");
const ownOf = (lines: readonly number[], who = REST.who): TeachParams => ({
  ...REST,
  shot: LAST,
  lines: maskOf(lines),
  who,
});
/** The film, each tenth of a second. */
const FILM_AT: readonly TeachParams[] = Array.from(
  { length: Math.round(scene.duration * 10) + 1 },
  (_, n) => paramsAt(Math.min(n / 10, scene.duration)),
);
const picturesOf = (p: TeachParams): readonly Drawing<string>[] => {
  const { drawing, tall } = model(p);
  return [drawing, tall];
};
/** Choices with no line, one line, all lines, and one for each place where the lines can go. */
const CHOICES: readonly TeachParams[] = [
  [],
  [0],
  [0, 4],
  [0, 1, 5],
  START,
  [...START, SECOND],
  NUMBERS.slice(0, 9),
  NUMBERS,
].flatMap((lines) => TRAINEES.map((_, who) => ownOf(lines, who)));

/** What a person can read in the picture. A part that is almost gone does not count. */
function readIn(picture: Drawing<string>) {
  const seen = picture.surfaces.filter(({ strength }) => strength > 0.5);
  const boxesOf = (kind: string) =>
    seen
      .filter(({ key }) => key.startsWith(`${kind} `))
      .map(({ key, light, tone }) => ({
        key,
        number: Number(key.split(" ").at(-1)),
        box: boxOf(picture, key),
        y: middleOf(boxOf(picture, key)),
        isBright: light > 0.5,
        tone,
      }))
      .filter(({ box }) => box.right - box.left > 1);
  const [trainees, teachers] = (["trainee", "teacher"] as const).map((kind) =>
    boxesOf(kind)
      .filter(({ key }) => !key.includes(" of "))
      .map((row) => ({
        ...row,
        id: textOf(picture, `${row.key}-id`),
        name: textOf(picture, `${row.key}-name`),
      })),
  );
  const people = [trainees ?? [], teachers ?? []] as const;
  /** The row of a person that is at this height. */
  const rowAt = (side: 0 | 1, y = Number.NaN) =>
    people[side].find((row) => Math.abs(row.y - y) < 1e-6);
  const cells = [...boxesOf("trainee of"), ...boxesOf("teacher of")].map((cell) => ({
    ...cell,
    id: textOf(picture, cell.key.replace(" of ", " id of ")),
    side: (cell.key.startsWith("trainee") ? 0 : 1) as 0 | 1,
  }));
  /** The person whose row a cell touches, at the right of a trainee or at the left of a teacher. */
  const ownerOf = ({ side, y, box }: (typeof cells)[number]) => {
    const row = rowAt(side === 0 ? 1 : 0, y);
    const gap = side === 0 ? (row?.box.left ?? 0) - box.right : box.left - (row?.box.right ?? 0);
    return Math.abs(gap) < 1e-6 ? row : undefined;
  };
  const parts = picture.lines.filter(({ strength }) => strength > 0.5);
  const endsOf = (line: number, part: number) =>
    parts.find(({ key }) => key === `line ${line}, ${part}`)?.points;
  const lines = NUMBERS.filter((line) => [0, 1, 2].some((part) => endsOf(line, part) !== undefined))
    // For each line: its two ids, and the two persons at its ends.
    .map((line) => {
      const own = cells.filter(({ number }) => number === line);
      const [trainee, teacher] = ([0, 1] as const).map((side) =>
        own.find((cell) => cell.side === side),
      );
      const [left, right] = [endsOf(line, 0)?.[0], endsOf(line, 2)?.at(-1)];
      return {
        cells: own,
        /** A row has two ids. In a column, one id is in the cell, and the other one is in the row. */
        written:
          own.length === 0
            ? undefined
            : `${trainee?.id ?? (teacher && ownerOf(teacher)?.id)} and ${teacher?.id ?? (trainee && ownerOf(trainee)?.id)}`,
        ends: [left, right],
        left: left && rowAt(0, left[1]),
        right: right && rowAt(1, right[1]),
        isBright: own.some(({ isBright }) => isBright),
      };
    });
  const words = labelsOf(picture)
    .filter(({ strength }) => (strength ?? 1) > 0.5)
    .map((label) => ({ words: textOf(picture, label.key), letters: lettersOf(label) }));
  type Box = ReturnType<typeof boxOf>;
  /** The words above this row or cell, between its two sides: at most `up` away, and more than `over`. */
  const above = ({ left, right, top }: Box, over: number, up: number) =>
    words.find(({ letters: [[from, high], [to, low]] }) => {
      const away = top - (high + low) / 2;
      return from > left - 0.5 && to < right + 0.5 && away > over && away < up;
    })?.words;
  const headOf = (cell: Box) => above(cell, 0, HEADS);
  /** The cells of a new column, each beside the row of its person. */
  const empties = seen
    .filter(({ key }) => key.startsWith("empty"))
    .map(({ key, tone }) => {
      const box = boxOf(picture, key);
      const side = box.left < 0 ? 0 : 1;
      const row = rowAt(side, middleOf(box));
      const gap = side === 0 ? box.left - (row?.box.right ?? 0) : (row?.box.left ?? 0) - box.right;
      const inside = words.find(({ letters }) => letters.every((at) => isIn(at, box)))?.words;
      return { key, tone, box, side, name: Math.abs(gap) < 1e-6 ? row?.name : undefined, inside };
    });
  const [upper] = [...cells].sort((a, b) => a.y - b.y).filter(({ side }) => side === 0);
  const inTable = cells.find(({ y, side }) => side === 1 && y === upper?.y);
  /** The place of this cell in the first row. All tables start at the same height. */
  const inFirst = (cell: Box): Box => ({ ...cell, top: people[0][0]?.box.top ?? 0 });
  const headsOf = (side: 0 | 1) => {
    const first = empties.find((cell) => cell.side === side);
    return first && headOf(first.box);
  };
  return {
    trainees: people[0],
    teachers: people[1],
    lines,
    cells,
    empties,
    nulls: empties.filter(({ inside }) => inside === "null").map(({ name }) => name),
    /** The name of the table of the lines, the heads of its two columns, and the head of a new column. */
    table: upper && above(inFirst({ ...upper.box, right: upper.box.right + 9 }), HEADS, 3 * HEADS),
    names: people.map(([first]) => first && above(first.box, HEADS, 3 * HEADS)),
    heads: [upper, inTable].map((cell) => cell && headOf(inFirst(cell.box))),
    column: { trainees: headsOf(0), teachers: headsOf(1) },
    /** Where a line ends at a person: is there a dot? */
    dots: lines.flatMap(({ ends }) =>
      ends.flatMap((end) =>
        end === undefined
          ? []
          : [
              picture.dots.some(
                ({ at, strength }) =>
                  strength > 0.5 && Math.hypot(at[0] - end[0], at[1] - end[1]) < 1e-6,
              ),
            ],
      ),
    ),
  };
}
/** The heads of the columns are less than this above their first cell, and the names of the tables are more. */
const HEADS = 4.6;
const middleOf = ({ top, bottom }: { readonly top: number; readonly bottom: number }): number =>
  (top + bottom) / 2;
type Seen = ReturnType<typeof readIn>;
type Rows = readonly { readonly isBright: boolean; readonly name?: string | undefined }[];
const namesOf = (rows: Rows): string =>
  rows
    .filter(({ isBright }) => isBright)
    .map(({ name }) => name)
    .join();
/** The lines as two ids. If the picture has no ids for a line, its ends name the two persons. */
const pairsIn = ({ lines }: Seen): readonly string[] =>
  lines.map(({ written, left, right }) => written ?? `${left?.id} and ${right?.id}`).sort(byName);
const brightIn = ({ lines }: Seen): readonly string[] =>
  lines.flatMap(({ isBright, written = "" }) => (isBright ? [written] : [])).sort(byName);
/** The lines that have a row of two ids now. */
const rowsIn = ({ lines }: Seen): number => lines.filter(({ cells }) => cells.length === 2).length;

/** The shots of the film without a row in the table of the lines. */
const NO_TABLE: readonly string[] = [
  "people",
  "lines",
  "Timo",
  "Greta",
  "ids for Greta",
  "two wait",
  "rows at the trainees",
  "one id each",
  "null",
  "ids in a column",
  "look up",
  "all",
  "Greta stays",
  "two teachers",
  "Greta has three",
  "the old rule",
];
/** Where the lines must go: into a column where no row has two, first at the trainees, or into a table. */
const placeFor = (lines: readonly number[]) =>
  mostAt(0, lines) <= 1 ? "trainees" : mostAt(1, lines) <= 1 ? "teachers" : "table";

/** The checks of a picture of the last step. */
function checkOwn(lines: readonly number[], who: number): void {
  const place = placeFor(lines);
  for (const picture of picturesOf(ownOf(lines, who))) {
    const seen = readIn(picture);
    expect(pairsIn(seen)).toEqual(allIds(lines));
    expect(rowsIn(seen)).toBe(place === "table" ? lines.length : 0);
    expect(seen.table).toBe(place === "table" ? "teaches" : undefined);
    expect(seen.column).toEqual({
      trainees: place === "trainees" ? "teacher" : undefined,
      teachers: place === "teachers" ? "trainee" : undefined,
    });
    const count = { trainees: TRAINEES.length, teachers: TEACHERS.length, table: 0 }[place];
    expect(seen.empties).toHaveLength(count);
    // An empty cell says so, and only an empty cell.
    const side = place === "teachers" ? 1 : 0;
    const people = side === 0 ? TRAINEES : TEACHERS;
    const full = lines.map((line) => idsOf(line).split(" and ")[side]);
    const free = people.filter(({ id }) => !full.includes(`${id}`)).map(({ name }) => name);
    expect(seen.nulls).toEqual(place === "table" ? [] : free);
    // Bright: the trainee, and all lines of the trainee.
    const own = allIds(lines).filter((ids) => ids.startsWith(`${TRAINEES[who]?.id} `));
    expect(namesOf(seen.trainees)).toBe(TRAINEES[who]?.name);
    expect(brightIn(seen)).toEqual(own);
    const theirs = TEACHERS.filter(({ id }) => own.some((ids) => ids.endsWith(` ${id}`)));
    expect(namesOf(seen.teachers)).toBe(theirs.map(({ name }) => name).join());
  }
}

describe("the picture", () => {
  test.prop([anyLines, anyone])("has each line of the person one time, with its ids", (...p) => {
    checkOwn(...p);
  });
  it("has each line one time also for no line, for one line and for all lines", () => {
    for (const { lines, who } of CHOICES) {
      checkOwn(linesIn(lines), who);
    }
  });

  it("keeps each line in the film, and each line goes to the two persons of its ids", () => {
    for (const name of FILM.names.slice(1)) {
      for (const picture of picturesOf({ ...REST, shot: shotOf(name) })) {
        const seen = readIn(picture);
        const lines = WITH_SECOND.has(name) ? [...START, SECOND] : START;
        expect(pairsIn(seen), name).toEqual(allIds(lines));
        for (const { written, left, right } of seen.lines) {
          const ids = written?.split(" and ") ?? [];
          expect([left?.id ?? ids[0], right?.id ?? ids[1]], name).toEqual(
            written === undefined ? [left?.id, right?.id] : ids,
          );
        }
      }
    }
  });

  it("has the names and the heads above their rows, one cell in each row of a new column, and a dot at each end", () => {
    for (const p of [...CHOICES, ...FILM.names.map((_, shot) => ({ ...REST, shot }))]) {
      for (const picture of picturesOf(p)) {
        const seen = readIn(picture);
        expect(seen.names).toEqual(["trainee", "teacher"]);
        // The table of the lines has its name only while a row stands in it.
        const name = FILM.names[p.shot] ?? "";
        const isTable =
          name === "own" ? placeFor(linesIn(p.lines)) === "table" : !NO_TABLE.includes(name);
        const names = labelsOf(picture).filter(({ key }) => textOf(picture, key) === "teaches");
        expect(names, name).toHaveLength(isTable ? 1 : 0);
        // One row can be at a person already. Then the highest row is not in the table.
        if (seen.table !== undefined) {
          expect(seen.heads).toEqual(["trainee", "teacher"]);
        }
        const [first] = seen.empties;
        const people = first === undefined ? [] : [TRAINEES, TEACHERS][first.side];
        expect(seen.empties.map(({ name }) => name)).toEqual(people?.map(({ name }) => name));
        expect(seen.dots).toEqual(seen.dots.map(() => true));
      }
    }
  });

  it("joins an id with the row that has the same id", () => {
    for (const p of [...CHOICES, ...FILM.names.map((_, shot) => ({ ...REST, shot }))]) {
      for (const picture of picturesOf(p)) {
        for (const { written, left, right } of readIn(picture).lines) {
          const [from, to] = written?.split(" and ") ?? [];
          expect(left === undefined || from === undefined || left.id === from).toBe(true);
          expect(right === undefined || to === undefined || right.id === to).toBe(true);
          expect(left !== undefined || right !== undefined).toBe(true);
        }
      }
    }
  });

  it("has no cell with two ids: no cell lies on another one, or on the row of a person", () => {
    for (const p of [...CHOICES, ...FILM.names.map((_, shot) => ({ ...REST, shot }))]) {
      for (const picture of picturesOf(p)) {
        const { cells, trainees, teachers } = readIn(picture);
        const all = [...cells, ...trainees, ...teachers];
        cells.forEach(({ key, box }) => {
          for (const other of all.filter((one) => one.key !== key)) {
            const [a, b] = [box, other.box];
            const wide = Math.min(a.right, b.right) - Math.max(a.left, b.left);
            const high = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
            expect(Math.min(wide, high), `${key} on ${other.key}`).toBeLessThan(1e-6);
          }
        });
      }
    }
  });

  it("has no line over a cell or over a person, when the film rests", () => {
    for (const shot of new Set(restsOf(scene).values())) {
      const name = FILM.names[shot];
      for (const picture of picturesOf({ ...REST, shot: shot })) {
        const { cells, empties, trainees, teachers } = readIn(picture);
        const seen = picture.lines.filter(({ strength }) => strength > 0.5);
        for (const { key, points } of seen) {
          for (const { key: on, box } of [...cells, ...empties, ...trainees, ...teachers]) {
            const small = {
              left: box.left + 0.3,
              right: box.right - 0.3,
              top: box.top + 0.3,
              bottom: box.bottom - 0.3,
            };
            const isOver = points.some((point) => isIn(point, small));
            expect(isOver, `${key} on ${on} at ${name}`).toBe(false);
          }
        }
      }
    }
  });

  it("has each id and each name in its row or cell", () => {
    for (const p of [...CHOICES, ...FILM.names.map((_, shot) => ({ ...REST, shot }))]) {
      for (const picture of picturesOf(p)) {
        const { cells, trainees, teachers } = readIn(picture);
        for (const { key, box } of cells) {
          const text = labelsOf(picture).find((one) => one.key === key.replace(" of ", " id of "));
          expect(text !== undefined && lettersOf(text).every((at) => isIn(at, box)), key).toBe(
            true,
          );
        }
        for (const { key, box } of [...trainees, ...teachers]) {
          for (const text of labelsOf(picture).filter((one) => one.key.startsWith(`${key}-`))) {
            expect(
              lettersOf(text).every((at) => isIn(at, box)),
              text.key,
            ).toBe(true);
          }
        }
      }
    }
  });

  it("has the color of the trainees for their ids, and the color of the teachers for theirs", () => {
    for (const p of [...CHOICES, ...FILM_AT]) {
      for (const { surfaces } of picturesOf(p)) {
        for (const { key, tone } of surfaces) {
          expect(tone, key).toBe(key.split(" ")[0]);
        }
      }
    }
    expect(tones).toMatchObject({ trainee: "sym-1", teacher: "sym-2" });
    // Cream is only for an answer, and this scene has no number as its answer.
    expect(Object.values(tones)).not.toContain("sym-3");
  });

  it("draws a line with a click on a teacher, and picks a trainee with a click", () => {
    for (const { lines: mask, who } of CHOICES) {
      const lines = linesIn(mask);
      for (const picture of picturesOf(ownOf(lines, who))) {
        const [trainees, teachers] = [
          picture.areas.filter(({ key }) => key.startsWith("trainee")),
          picture.areas.filter(({ key }) => key.startsWith("teacher")),
        ];
        expect(trainees.map(({ set }) => set)).toEqual(TRAINEES.map((_, i) => ({ who: i })));
        expect(trainees.map(({ label }) => label)).toEqual(
          TRAINEES.map(({ name }) => `Choose ${name}`),
        );
        // A second click on this area gives the first trainee again.
        const isFirst = who === REST.who;
        expect(trainees.flatMap(({ pressed }, i) => (pressed === true ? [i] : []))).toEqual(
          isFirst ? [] : [who],
        );
        expect(teachers).toHaveLength(TEACHERS.length);
        teachers.forEach(({ set, label }, i) => {
          const ids = `${TRAINEES[who]?.id} and ${TEACHERS[i]?.id}`;
          const has = allIds(lines).includes(ids);
          const next = linesIn(Number(set?.lines));
          const wanted = has
            ? allIds(lines).filter((one) => one !== ids)
            : [...allIds(lines), ids].sort(byName);
          expect(allIds(next)).toEqual(wanted);
          expect(label.startsWith(has ? "Take away" : "Draw")).toBe(true);
          expect(label).toContain(`from ${TRAINEES[who]?.name} to ${TEACHERS[i]?.name}`);
        });
        for (const { key, corners } of picture.areas) {
          const box = boxOf(picture, key);
          const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
          expect(Math.min(...xs)).toBeCloseTo(box.left, 6);
          expect(Math.max(...xs)).toBeCloseTo(box.right, 6);
          expect(Math.min(...ys)).toBeCloseTo(box.top, 6);
          expect(Math.max(...ys)).toBeCloseTo(box.bottom, 6);
        }
      }
    }
    for (const p of FILM_AT.filter(({ shot }) => shot < LAST)) {
      expect(picturesOf(p).flatMap(({ areas }) => areas)).toEqual([]);
    }
  });

  it("is in its frame at each moment, with each key once and no text on a text", () => {
    for (const p of [...CHOICES, ...FILM_AT]) {
      const { drawing, tall } = model(p);
      const where = `${p.shot}, ${p.lines}, ${p.who}`;
      expect(outsideOf(drawing, 84), where).toEqual([]);
      expect(outsideOf(tall, 40), where).toEqual([]);
      expect([drawing, tall].flatMap(doubleKeys), where).toEqual([]);
      expect([drawing, tall].flatMap(textsOnTexts), where).toEqual([]);
    }
  });

  it("has no jump and no flash: each part comes and goes slowly", () => {
    for (const form of ["drawing", "tall"] as const) {
      const pictureAt = (t: number) => model(paramsAt(t))[form];
      expect(jumpsOf(pictureAt, scene.duration, "lines too")).toEqual([]);
      expect(
        flashesIn(
          FILM_AT.map((p) => model(p)[form]),
          3,
        ),
      ).toEqual([]);
    }
  });

  it("is the same at the end of the film and at the start of the person", () => {
    expect(paramsAt(0)).toEqual(REST);
    expect(paramsAt(scene.duration)).toEqual({ ...REST, shot: LAST });
    const seen = [LAST - 1e-9, LAST].map((shot) => {
      const { drawing, tall } = model({ ...REST, shot });
      return [drawing, tall].map((picture) => {
        const { trainees, teachers, cells, nulls } = readIn(picture);
        return {
          rows: [...trainees, ...teachers].map(({ key, isBright }) => `${key} ${isBright}`),
          cells: cells.map(({ key, id, isBright }) => `${key} ${id} ${isBright}`),
          nulls,
        };
      });
    });
    expect(seen[0]).toEqual(seen[1]);
  });
});

/** The shots with the second line of Jonas. */
const WITH_SECOND: ReadonlySet<string> = new Set([
  "two teachers",
  "Greta has three",
  "second row",
  "own table",
  "own rows",
  "own table again",
]);

/** The film: each sentence, and what must be true when it ends. */
const STORY: readonly (readonly [caption: string, isTrue: (end: Seen) => readonly boolean[]])[] = [
  [
    "Five trainees and three teachers.",
    (end) => [end.trainees.length === 5, end.teachers.length === 3, end.lines.length === 0],
  ],
  [
    "A line says who teaches whom.",
    (end) => [end.lines.length === 4, end.cells.length === 0, end.table === undefined],
  ],
  ["Rule: no trainee has two teachers.", () => [mostAt(0, START) === 1]],
  [
    "Timo has none yet.",
    (end) => [
      namesOf(end.trainees) === "Timo",
      end.lines.every(({ left }) => left?.name !== "Timo"),
    ],
  ],
  [
    "But Greta has three trainees.",
    (end) => [
      namesOf(end.teachers) === "Greta",
      namesOf(end.trainees) === "Jonas,Elif,Nele",
      end.lines.filter(({ right }) => right?.name === "Greta").length === 3,
    ],
  ],

  ["A table has no lines, only values.", (end) => [end.cells.length === 0]],
  [
    "So write each line as two ids.",
    (end) => [rowsIn(end) === 4, end.table === "teaches", end.lines.length === 4],
  ],
  [
    "2 and 80: Jonas and Greta.",
    (end) => [
      brightIn(end).join() === "2 and 80",
      namesOf(end.trainees) === "Jonas",
      namesOf(end.teachers) === "Greta",
    ],
  ],
  ["Four lines are four rows.", (end) => [brightIn(end).length === 4, rowsIn(end) === 4]],
  ["Where is one new column enough?", (end) => [rowsIn(end) === 4, end.empties.length === 0]],
  [
    "First, try the teachers.",
    (end) => [end.column.teachers === "trainee", namesOf(end.teachers) === "Falk,Greta,Igor"],
  ],
  [
    "Falk gets the id of Mira.",
    (end) => [brightIn(end).join() === "1 and 70", rowsIn(end) === 3, inCells(end) === "1"],
  ],
  [
    "Greta gets three ids: 2, 3 and 5.",
    (end) => [
      brightIn(end).join() === "2 and 80,3 and 80,5 and 80",
      namesOf(end.teachers) === "Greta",
    ],
  ],
  ["But a cell is for one id only.", (end) => [inCells(end) === "1,3", rowsIn(end) === 2]],
  [
    "So two of her lines have no place.",
    (end) => [brightIn(end).join() === "2 and 80,5 and 80", rowsIn(end) === 2],
  ],

  ["Now try the trainees.", (end) => [rowsIn(end) === 4, end.column.trainees === "teacher"]],
  [
    "No trainee gets two ids.",
    (end) => [rowsIn(end) === 4, end.lines.every(({ left }) => left === undefined)],
  ],
  [
    "The trainee id is there already.",
    (end) => [rowsIn(end) === 0, inCells(end) === "70,80,80,80"],
  ],
  [
    "The cell of Timo stays empty.",
    (end) => [end.nulls.join() === "Timo", namesOf(end.trainees) === "Timo"],
  ],
  [
    "So the lines are one new column.",
    (end) => [brightIn(end).length === 4, inCells(end) === "70,80,80,80", end.table === undefined],
  ],
  [
    "And 80 finds Greta, as in a join.",
    (end) => [brightIn(end).join() === "2 and 80", namesOf(end.teachers) === "Greta"],
  ],
  ["In SQL, make it a “foreign key”.", (end) => [end.column.trainees === "teacher"]],
  [
    "Deleting Greta fails by default.",
    (end) => [namesOf(end.teachers) === "Greta", brightIn(end).length === 3],
  ],

  [
    "New rule: any number of teachers.",
    (end) => [end.lines.length === 5, namesOf(end.teachers) === "Falk,Greta"],
  ],
  [
    "Jonas gets two ids for one cell.",
    (end) => [
      brightIn(end).join() === "2 and 70,2 and 80",
      namesOf(end.trainees) === "Jonas",
      rowsIn(end) === 1,
    ],
  ],
  [
    "And Greta still needs three ids.",
    (end) => [namesOf(end.teachers) === "Greta", brightIn(end).length === 3],
  ],
  ["So each line must stay a row.", (end) => [rowsIn(end) === 5]],
  [
    "The lines get their own table.",
    (end) => [end.table === "teaches", end.column.trainees === undefined, end.nulls.length === 0],
  ],

  [
    "One row, one trainee, one teacher.",
    (end) => [brightIn(end).length === 5, rowsIn(end) === 5, namesOf(end.trainees) === ""],
  ],
  ["So no cell needs two ids.", (end) => [end.cells.length === 10]],
  ["This table can hold any lines.", (end) => [rowsIn(end) === 5]],
  [
    "Old rule: a column is enough.",
    (end) => [end.table === undefined, inCells(end) === "70,80,80,80", mostAt(0, START) === 1],
  ],
  ["The rule decides, not today’s rows.", (end) => [inCells(end) === "70,80,80,80"]],
  ["Next, you draw the lines.", (end) => [inCells(end) === "70,80,80,80"]],
  ["Click on a trainee and a teacher.", (end) => [namesOf(end.trainees) === "Timo"]],
];
/** The ids that are in a cell of a new column, from top to bottom. */
const inCells = ({ lines }: Seen): string =>
  lines
    .flatMap(({ cells }) => (cells.length === 1 ? cells : []))
    .sort((a, b) => a.y - b.y)
    .map(({ id }) => id)
    .join();

describe("the words", () => {
  it("are the sentences of the story, and each one is true for its picture", () => {
    const all = scene.steps.flatMap(({ id }) => captionsOf(scene, id));
    expect(all).toEqual(STORY.map(([caption]) => caption));
    const ends = new Map<string, number>();
    for (let n = 0; n < scene.duration * 20; n++) {
      ends.set(scene.frame(n / 20, {}).caption, n / 20);
    }
    for (const [caption, isTrue] of STORY) {
      for (const picture of picturesOf(paramsAt(ends.get(caption) ?? 0))) {
        const checks = isTrue(readIn(picture));
        expect(checks, caption).toEqual(checks.map(() => true));
      }
    }
  });

  it("reply to each answer of the person", () => {
    const said = [0, 1, 2].map((side) =>
      captionsOf(scene, "rows", side === 0 ? {} : { side }).find((words) => /irst[,.]/.test(words)),
    );
    expect(said).toEqual([
      "First, try the teachers.",
      "You said trainee. Teachers first.",
      "You said teacher. Teachers first.",
    ]);
  });

  it("are on the button that sets their value", () => {
    const wordsOn = (key: string): readonly string[] => {
      const control = scene.controls.find((one) => one.key === key);
      return control !== undefined && "options" in control ? (control.options ?? []) : [];
    };
    expect(wordsOn("side")).toEqual(["trainee", "teacher"]);
    expect([1, 2].map((side) => model({ ...REST, side }).side)).toEqual(["trainee", "teacher"]);
  });

  test.prop([anyLines, anyone])("are true for each choice of the person", (lines, who) => {
    const { caption } = scene.frame(scene.duration, { lines: maskOf(lines), who });
    const [atTrainees, atTeachers] = [mostAt(0, lines) <= 1, mostAt(1, lines) <= 1];
    const isStart = allIds(lines).join() === allIds(START).join();
    const wanted = isStart
      ? "Click on a trainee and a teacher."
      : lines.length === 0
        ? "Without lines, no id is needed."
        : atTrainees && atTeachers
          ? `${lines.length === 1 ? "This line fits" : "These lines fit"} on either side.`
          : atTrainees
            ? "These fit in a column of “trainee”."
            : atTeachers
              ? "These fit in a column of “teacher”."
              : "These lines need their own table.";
    expect(caption).toBe(wanted);
  });

  it("say where the lines go for each of the cases", () => {
    const said = [[], [0], [0, 4], [1, 4], [0, 1], [0, 1, 4]].map(
      (lines) => scene.frame(scene.duration, { lines: maskOf(lines) }).caption,
    );
    expect(said).toEqual([
      "Without lines, no id is needed.",
      "This line fits on either side.",
      "These lines fit on either side.",
      "These fit in a column of “trainee”.",
      "These fit in a column of “teacher”.",
      "These lines need their own table.",
    ]);
  });
});
