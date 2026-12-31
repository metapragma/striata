/** The picture of a moment, in one of the two forms. */
import { boxAt, cornersOf } from "../../../math/cards";
import {
  type Area,
  type Drawing,
  edgesOf,
  inkOn,
  type Label,
  type Line,
  type Paint,
  type Part,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { mix, mixAll, smooth, staggered, unit, within } from "../../../math/motion";
import { HALF, inMiddle, noteLines } from "../../../math/parts";
import { NOTE_IDS, NOTES, type Shot } from "./film";
import type { CellForm, Form } from "./form";
import {
  hasCell,
  INDEXES,
  LENGTHS,
  passes,
  RUNS,
  type Run,
  stopOf,
  TESTS,
  type Test,
} from "./runs";
import type { Tone } from "./tones";

type Text = Label<Tone>;

/** What the person has selected in the last step: the tests of the program, and one run or no run. */
export interface Own {
  readonly tests: readonly Test[];
  readonly run: Run | null;
}

export interface Moment {
  readonly shot: Shot;
  readonly own: Own;
}

/** The array at the start. In the grid, it is one of the rows. */
const ARRAY = 3;
const isFirstArray = (length: number): boolean => length === ARRAY;

/** The space around a cell, and around the number that stands on it, as a part of the cell. */
const SPACE = 0.035;
const EDGE = 0.17;
/** The line of a test comes after its words are bright. Then it goes down over the rows. */
const LINE_STARTS = 0.15;

const sameRun = (a: Run | null, b: Run): boolean =>
  a !== null && a.index === b.index && a.length === b.length;
/** A minus sign has the width of a digit. A hyphen is shorter. */
const wordsFor = (number: number): string => `${number}`.replace("-", "−");

interface Square {
  readonly at: Place;
  readonly size: readonly [width: number, height: number];
}
const squareIn = ({ at, across, height }: CellForm, index: number, row: number): Square => ({
  at: [at[0] + index * across, at[1] + row * height],
  size: [across, height],
});
const middleOf = ({ at, size }: Square): Place => [at[0] + size[0] / 2, at[1] + size[1] / 2];
/** A smaller square with the same middle. `share` is a part of the height. */
function inside({ at: [x, y], size: [width, height] }: Square, share: number): Square {
  const space = share * height;
  return { at: [x + space, y + space], size: [width - 2 * space, height - 2 * space] };
}

/** The place of a run. The first array is large at the start. */
function placeOf({ near, grid }: Form, shot: Shot, { index, length }: Run): Square {
  const place = squareIn(grid, index, length);
  return isFirstArray(length) ? mixAll(place, squareIn(near, index, 0), shot.near) : place;
}

/** How well an array shows. The first one is there from the start. The others come one after the other. */
function arrayStrength({ rows }: Shot, length: number): number {
  const others = LENGTHS.filter((other) => !isFirstArray(other));
  return isFirstArray(length)
    ? 1
    : smooth(staggered(rows, others.indexOf(length), others.length, 2));
}
const runStrength = (shot: Shot, { length }: Run): number =>
  isFirstArray(length) ? smooth(shot.row) : arrayStrength(shot, length);

/** The cuts of the film, or the tests of the person. */
const cutsOf = ({ shot, own }: Moment): Readonly<Record<Test, number>> =>
  shot.free === 1
    ? { low: 0, less: 0, atMost: 0, ...Object.fromEntries(own.tests.map((test) => [test, 1])) }
    : shot.cuts;

/** How far the line of a test is, from 0 to the number of the rows. */
const rowsDone = (cut: number): number => within(cut, LINE_STARTS, 1) * LENGTHS.length;

/** 1: no test has stopped this run. The line of a test takes the runs of a row while it goes along it. */
const passedOf = (cuts: Readonly<Record<Test, number>>, run: Run): number =>
  TESTS.reduce(
    (left, test) =>
      passes(test, run)
        ? left
        : left * (1 - smooth(rowsDone(cuts[test]) - LENGTHS.indexOf(run.length))),
    1,
  );

/** The light of the runs and of the cells. */
interface Light {
  readonly run: (run: Run) => number;
  readonly cells: (length: number) => number;
}
function lightOf({ shot, own: { tests, run: chosen } }: Moment): Light {
  if (shot.free === 1) {
    const isSafe = RUNS.every((run) => stopOf(tests, run) !== null || hasCell(run));
    return chosen === null
      ? { run: (run) => (isSafe || !hasCell(run) ? 1 : 0), cells: () => (isSafe ? 1 : 0) }
      : {
          run: (run) => (sameRun(chosen, run) ? 1 : 0),
          cells: (length) => (length === chosen.length ? 1 : 0),
        };
  }
  const { all, bad, three } = shot.bright;
  return {
    run: (run) =>
      unit(
        all + (hasCell(run) ? 0 : bad) + (run.index === ARRAY && run.length === ARRAY ? three : 0),
      ),
    cells: (length) => Math.max(shot.cells, isFirstArray(length) ? three : 0),
  };
}

/** A run: its index, on the place that it reads. */
function drawRun(
  key: string,
  square: Square,
  index: number,
  size: number,
  { tone, light, strength }: { tone: "index" | "empty"; light: number; strength: number },
) {
  const { at, size: box } = inside(square, EDGE);
  return {
    surface: boxAt<Tone>(key, at, box, 0.1 * square.size[1], tone, { light, strength }),
    text: inMiddle<Tone>(
      `${key} index`,
      middleOf(square),
      wordsFor(index),
      tone === "empty" ? "muted" : inkOn(light),
      size,
      { strength },
    ),
  };
}

function drawGrid(form: Form, moment: Moment) {
  const { shot, own } = moment;
  const cuts = cutsOf(moment);
  const light = lightOf(moment);
  const surfaces: Surface<Tone>[] = [];
  const labels: Text[] = [];
  let bad = 0;
  for (const run of RUNS) {
    const { index, length } = run;
    const name = `${index} ${length}`;
    const square = placeOf(form, shot, run);
    if (hasCell(run)) {
      const { at, size } = inside(square, SPACE);
      surfaces.push(
        boxAt<Tone>(`cell ${name}`, at, size, 0.08 * square.size[1], "length", {
          light: light.cells(length),
          strength: arrayStrength(shot, length),
        }),
      );
    }
    const passed = passedOf(cuts, run);
    const strength = runStrength(shot, run) * passed;
    bad += !hasCell(run) && passed > 0.5 ? 1 : 0;
    // A run that a test has stopped is not there. If the person asks for it, its empty place shows.
    const isStopped = shot.free === 1 && passed === 0 && sameRun(own.run, run);
    const { surface, text } = drawRun(
      `run ${name}`,
      square,
      index,
      mix(form.grid.number, form.near.number, isFirstArray(length) ? shot.near : 0),
      isStopped
        ? { tone: "empty", light: 0, strength: 1 }
        : { tone: "index", light: light.run(run), strength },
    );
    surfaces.push(surface);
    labels.push(text);
  }
  const { index, strength } = shot.one;
  const one = drawRun(
    "one",
    placeOf(form, shot, { index, length: ARRAY }),
    Math.round(index),
    mix(form.grid.number, form.near.number, shot.near),
    { tone: "index", light: 1, strength },
  );
  return { surfaces: [...surfaces, one.surface], labels: [...labels, one.text], bad };
}

/** The names of the cells above the arrays, and the length beside each array. */
function drawNames(form: Form, shot: Shot): readonly Text[] {
  const { near, grid, words, more } = form;
  const small = { anchor: "start" as const, size: words.size };
  const names = INDEXES.map((index) => {
    const isFirst = hasCell({ index, length: ARRAY });
    const here = { x: middleOf(squareIn(grid, index, 0))[0], ...grid.names };
    const there = { x: middleOf(squareIn(near, index, 0))[0], ...near.names };
    const { x, y, size } = mixAll(here, there, shot.near);
    return typeset<Tone>(`name ${index}`, [x, y], wordsFor(index), "muted", "note", {
      size,
      strength: isFirst ? 1 : smooth(shot.row),
    });
  });
  const lengths = LENGTHS.map((length) => {
    const { x, size } = mixAll(grid.length, near.length, isFirstArray(length) ? shot.near : 0);
    const [, y] = middleOf(placeOf(form, shot, { index: 0, length }));
    return inMiddle<Tone>(`length ${length}`, [x, y], `${length}`, "length", size, {
      anchor: "end",
      strength: arrayStrength(shot, length),
    });
  });
  const [left, right] = edgesOf(typeset<Tone>("length", [0, 0], "length", "length", "note", small));
  const beside: Place = [near.length.x - (right - left), near.names.y];
  return [
    ...names,
    ...lengths,
    typeset<Tone>(
      "length",
      mixAll(words.length, beside, shot.near),
      "length",
      "length",
      "note",
      small,
    ),
    typeset<Tone>("index", words.index, "index", "index", "note", {
      ...small,
      strength: smooth(shot.row),
    }),
    typeset<Tone>("more right", more.right, "…", "muted", "note", {
      size: words.size,
      strength: shot.rows,
    }),
    typeset<Tone>("more below", more.below, "…", "muted", "note", {
      size: words.size,
      strength: shot.rows,
    }),
  ];
}

/**
 * The line of a test over the first rows. Left of the cells, or along the last cells of each row: a
 * test with "at most" lets one more index go on.
 */
function wayOf({ grid }: Form, test: Test, rows: number): readonly Place[] {
  const [, top] = grid.at;
  const xAt = (length: number): number =>
    grid.at[0] + grid.across * (test === "low" ? 0 : test === "less" ? length : length + 1);
  return LENGTHS.flatMap((length): readonly Place[] => {
    const part = unit(rows - length);
    if (part === 0) {
      return [];
    }
    const y = top + length * grid.height;
    return [
      [xAt(length), y],
      [xAt(length), y + part * grid.height],
    ];
  });
}

const drawCuts = (form: Form, moment: Moment): readonly Line<Tone>[] => {
  const cuts = cutsOf(moment);
  return TESTS.map((test) => ({
    key: `line ${test}`,
    points: wayOf(form, test, rowsDone(cuts[test])),
    width: 0.5,
    tone: "text",
    strength: smooth(within(rowsDone(cuts[test]), 0, 0.2)),
  }));
};

const SIGN = { low: null, less: "<", atMost: "≤" } as const;
/** The words of a test. "index" and "length" have the color that they have in the grid. */
function partsOf(test: Test, on: number): readonly Part<Tone>[] {
  const paint = (to: Tone): Paint<Tone> => ({ from: "muted", to, k: on });
  const sign = SIGN[test];
  return sign === null
    ? [
        { text: "index", tone: paint("index") },
        { text: " ≥ 0", tone: paint("text") },
      ]
    : [
        { text: "index", tone: paint("index") },
        { text: ` ${sign} `, tone: paint("text") },
        { text: "length", tone: paint("length") },
      ];
}

/** The line of each test in the program. A test takes the place of the other one if that one is not there. */
const slotOf = ({ tests }: Shot, test: Test): number =>
  ({ low: 0, less: 1, atMost: 1 + tests.less })[test];

function boxOfTest({ program }: Form, shot: Shot, test: Test): Square {
  const [left, right] = program.test;
  const y = program.y + slotOf(shot, test) * program.line;
  return { at: [left, y - program.height / 2], size: [right - left, program.height] };
}

/** The read goes down one line for each test. It is away before the new test comes. */
const makesRoom = (tests: number): number =>
  Math.floor(tests) + smooth(within(tests - Math.floor(tests), 0, 0.5));

function drawProgram(form: Form, moment: Moment) {
  const { shot, own } = moment;
  const { program } = form;
  const cuts = cutsOf(moment);
  const { low, less, atMost } = shot.tests;
  const isFree = shot.free === 1;
  const text = (
    key: string,
    [x, y]: Place,
    words: string | readonly Part<Tone>[],
    size: number,
    strength: number,
  ): Text =>
    typeset<Tone>(key, [x, y + HALF * size], words, "muted", "value", {
      anchor: "start",
      size,
      strength,
    });
  // The first test of the program has the word "if". A test that is not in the program has no word.
  const wordOf = (test: Test): string => (test === (isFree ? own.tests[0] : "low") ? "if" : "and");
  const tests = TESTS.map((test) => {
    const box = boxOfTest(form, shot, test);
    const [, y] = middleOf(box);
    const on = smooth(within(cuts[test], 0, LINE_STARTS));
    const strength = afterOther(shot.tests[test]);
    const radius = program.height / 2;
    return {
      surfaces: [
        boxAt<Tone>(`test ${test} off`, box.at, box.size, radius, "empty", { light: 0, strength }),
        boxAt<Tone>(`test ${test}`, box.at, box.size, radius, "test", {
          strength: strength * on,
        }),
      ],
      labels: [
        text(
          `word ${test}`,
          [program.word, y],
          wordOf(test),
          program.small,
          !isFree || own.tests.includes(test) ? strength : 0,
        ),
        text(`words ${test}`, [box.at[0] + 4, y], partsOf(test, on), program.size, strength),
      ],
    };
  });
  const y = program.y + (makesRoom(low) + makesRoom(less + atMost)) * program.line;
  return {
    surfaces: tests.flatMap(({ surfaces }) => surfaces),
    labels: [
      ...tests.flatMap(({ labels }) => labels),
      text(
        "then",
        [program.word, y],
        "then",
        program.small,
        isFree && own.tests.length === 0 ? 0 : shot.read * afterOther(low),
      ),
      text(
        "read",
        [program.test[0] + 4, y],
        [
          { text: "read cell ", tone: "text" },
          { text: "index", tone: "index" },
        ],
        program.size,
        smooth(shot.read),
      ),
    ],
  };
}

/** The number of the runs in the picture that go on to the read and find no cell. */
function drawCount({ count }: Form, { count: strength }: Shot, bad: number): readonly Text[] {
  return [
    typeset<Tone>("count", count.at, `${bad}`, "answer", "big", {
      anchor: "end",
      size: count.size,
      strength: afterOther(strength),
    }),
    ...["runs find", "no cell"].map((words, i) =>
      typeset<Tone>(`count words ${i}`, count.words[i] ?? count.at, words, "answer", "value", {
        anchor: "start",
        size: count.word,
        strength: afterOther(strength),
      }),
    ),
  ];
}

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const { shot } = moment;
  const grid = drawGrid(form, moment);
  const program = drawProgram(form, moment);
  return {
    boxes: [],
    surfaces: visible([...grid.surfaces, ...program.surfaces]),
    lines: visible(drawCuts(form, moment)),
    dots: [],
    labels: visible([
      ...grid.labels,
      ...drawNames(form, shot),
      ...program.labels,
      ...drawCount(form, shot, grid.bad),
      ...NOTE_IDS.flatMap((id) =>
        noteLines<Tone>(`note ${id}`, form, NOTES[id], "text", afterOther(shot.notes[id])),
      ),
    ]),
    areas: shot.free === 1 ? areasOf(form, moment) : [],
  };
}

const TEST_LABELS: Readonly<Record<Test, string>> = {
  low: "Test that index is 0 or more",
  less: "Test that index is less than length",
  atMost: "Test that index is at most length",
};
/** The values that a click on a test sets. The program has at most one of the two tests with the length. */
export const SET_BY = {
  low: { low: 1 },
  less: { upper: 1 },
  atMost: { upper: 2 },
} as const satisfies Record<Test, Readonly<Record<string, number>>>;

/** The tests, and each run. The Tab key stops at the tests and at the runs of the first array. */
function areasOf(form: Form, { shot, own }: Moment): readonly Area[] {
  const area = (key: string, { at, size }: Square, more: Omit<Area, "key" | "corners">): Area => ({
    key,
    corners: cornersOf(at, size),
    ...more,
  });
  return [
    ...TESTS.map((test) =>
      area(`choose ${test}`, boxOfTest(form, shot, test), {
        label: TEST_LABELS[test],
        pressed: own.tests.includes(test),
        tabStop: true,
        set: SET_BY[test],
      }),
    ),
    ...RUNS.map((run) =>
      area(`choose ${run.index} ${run.length}`, placeOf(form, shot, run), {
        label: `Run the program with index ${run.index} and length ${run.length}`,
        pressed: sameRun(own.run, run),
        tabStop: isFirstArray(run.length),
        set: { runIndex: run.index, runLength: run.length },
      }),
    ),
  ];
}
