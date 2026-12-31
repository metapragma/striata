/** The picture of a moment, in one of the two forms. */

import { cornersOf, type Reach, THERE } from "../../../math/cards";
import {
  type Area,
  between,
  type Dot,
  type Drawing,
  inkOn,
  type Label,
  type Line,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { clamp, mix, smooth, staggered, within } from "../../../math/motion";
import { arrowAlong, cutOut, roundedBox, startOfWay } from "../../../math/outline";
import { areaOf, inMiddle, noteLines, type Pill, pillsOf } from "../../../math/parts";
import {
  after,
  depthOf,
  FENCE,
  fewestSteps,
  HOLE,
  isInPart,
  isSame,
  type Part,
  type Point,
  pointsBefore,
  pointsOf,
  ROW,
  SETS,
  type SetName,
  START,
  STEPS,
} from "./board";
import {
  FACT_IDS,
  FACTS,
  NAME_IDS,
  NAMES,
  type NameId,
  NOTE_IDS,
  NOTES,
  RUN,
  type Shot,
} from "./film";
import type { Form } from "./form";
import type { Tone } from "./tones";

/** The picture at a moment. */
export interface Moment {
  readonly shot: Shot;
  readonly hole: Point;
  /** The set of the last step, and the arrows there: some steps, from a point to a point. */
  readonly set: SetName;
  readonly chosen: readonly (readonly [from: Point, to: Point])[];
}

export const ANSWERS = ["None", "One", "Three"] as const;
const SET_WORDS: Readonly<Record<SetName, string>> = {
  fence: "Fence",
  rows: "Rows",
  all: "All but the hole",
};
export const ANSWER = ["Three kinds of steps to check,", "for runs of any length."] as const;

/** Sizes as a part of the way from a point to the next one. */
const DOT = 0.075;
const SEEN = 0.17;
const ROBOT = 0.25;
const HOLE_SIZE = 0.33;
const ARROW = { width: 0.09, head: [0.32, 0.32] } as const;
/** The space between an arrow and the middle of a point, and of the hole. */
const FREE = 0.2;
const FREE_HOLE = 0.36;
/** The shortest arrow: its head, and a little of its line. */
const SHORTEST = 0.36;
/** Half of the width of a row of the set, as a depth, if there is a space between the rows. */
const NARROW = 0.5;
/** Half of the width of a row of the set now. */
const halfRow = (apart: number): number => mix(ROW / 2, NARROW, apart);
/** The row of points next to the fence. */
const NEAREST = Math.ceil(FENCE);
/** Words on the board: above or below the robot, and above the hole. An arrow into the hole is beside the word. */
const NAME_UP = 0.62;
const WORD_UP = 0.7;
const WORD_RIGHT = 0.22;

/** The points of the picture. If the hole is farther away, the picture goes with it: the start stays in it. */
export function partOf({ columns, rows }: Pick<Form, "columns" | "rows">, [x]: Point): Part {
  const right = x - clamp(x, -columns, columns);
  return [
    [right - columns, -rows],
    [right + columns, rows],
  ];
}

/** Where the points of the board are in the picture. */
interface Board {
  readonly part: Part;
  readonly gap: number;
  readonly at: (point: Point) => Place;
  /** The edges of the board in the picture, half of a way outside of the last points. */
  readonly edges: Part;
}
function boardOf(form: Form, hole: Point): Board {
  const part = partOf(form, hole);
  const [[left, low], [right, high]] = part;
  const middle = (left + right) / 2;
  const { start, gap } = form;
  return {
    part,
    gap,
    at: ([x, y]) => [start[0] + (x - middle) * gap, start[1] - y * gap],
    edges: [
      [left - 0.5, low - 0.5],
      [right + 0.5, high + 0.5],
    ],
  };
}

interface Scene extends Moment {
  readonly board: Board;
}

/** All of the board between two depths. Both of its long sides go along the fence. */
function band(board: Board, from: number, to: number): readonly Place[] {
  const [[left, low], [right, high]] = board.edges;
  const corner = (depth: number, y: number): Place => board.at([depth + 2 * y, y]);
  return cutOut(
    [corner(from, high), corner(to, high), corner(to, low), corner(from, low)],
    board.at([left, 0])[0],
    board.at([right, 0])[0],
  );
}

const outlineOf = ({ at, edges: [[left, low], [right, high]] }: Board): readonly Place[] => [
  at([left, high]),
  at([right, high]),
  at([right, low]),
  at([left, low]),
];

/** The first and the last depth in the picture. */
function depthsOf({ edges: [[left, low], [right, high]] }: Board): readonly [number, number] {
  return [depthOf([left, high]), depthOf([right, low])];
}

/** The set from its fence to its other end: one surface, or rows with a space between them. */
function drawSet(board: Board, { set, light, edge, end, apart }: Shot): readonly Surface<Tone>[] {
  const [least, most] = depthsOf(board);
  const [first, last] = [Math.max(least, edge), Math.min(most, end)];
  const whole = band(board, first, last);
  const surface = (key: string, outline: readonly Place[]): Surface<Tone> => ({
    key,
    outline,
    whole,
    tone: "set",
    light,
    strength: set,
  });
  if (apart === 0) {
    return [surface("set", whole)];
  }
  const half = halfRow(apart);
  const start = Math.floor(first / ROW);
  return Array.from({ length: Math.ceil(last / ROW) - start + 1 }, (_, i) => (start + i) * ROW)
    .map((row) => ({ row, from: Math.max(first, row - half), to: Math.min(last, row + half) }))
    .filter(({ from, to }) => from < to)
    .map(({ row, from, to }) => surface(`row at ${row}`, band(board, from, to)));
}

/** A way from outside to a point of the board: the part of it that is before the edge of the board. */
function enters({ edges }: Board, from: Point, to: Point): number {
  const parts = [0, 1].map((axis) => {
    const [a, b] = [from[axis] ?? 0, to[axis] ?? 0];
    const [low, high] = [edges[0][axis] ?? 0, edges[1][axis] ?? 0];
    return a < low ? (low - a) / (b - a) : a > high ? (a - high) / (a - b) : 0;
  });
  return Math.max(...parts);
}

/**
 * One step: an arrow from a point to another one, and it ends before the hole. From a point outside of the
 * board, only its end shows. If this end is very short, it comes out a little over the edge.
 */
function arrow(
  { board, hole }: Scene,
  key: string,
  [from, to]: readonly [from: Point, to: Point],
  { part, strength }: Reach = THERE,
): Surface<Tone> {
  const [a, b] = [board.at(from), board.at(to)];
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]) / board.gap;
  const last = 1 - (isSame(hole, to) ? FREE_HOLE : FREE) / long;
  const first = Math.max(FREE / long, Math.min(enters(board, from, to), last - SHORTEST / long));
  const { width, head } = ARROW;
  return {
    key,
    outline: arrowAlong(startOfWay([between(a, b, first), between(a, b, last)], part), {
      width: width * board.gap,
      head: [head[0] * board.gap, head[1] * board.gap],
    }),
    tone: "robot",
    light: 1,
    strength: part > 0 ? strength : 0,
  };
}

/** How far the robot is on its run: the step that it does now, and the part of this step. It stops at each point. */
function stepOf(run: number): readonly [step: number, part: number] {
  const step = Math.min(Math.floor(run), RUN.length - 2);
  return [step, smooth(run - step)];
}

function drawArrows(scene: Scene): readonly Surface<Tone>[] {
  const { shot, chosen, hole, board } = scene;
  const { steps, into, along, away, out } = shot.arrows;
  const [now, done] = stepOf(shot.run);
  /** The same steps at each point of one row, if they end on the board. */
  const fromRow = (depth: number, name: string, ways: readonly Point[], reach: Reach) =>
    pointsOf(board.part)
      .filter((point) => depthOf(point) === depth)
      .flatMap((from) => ways.map((step) => [from, after(from, step)] as const))
      .filter(([, to]) => isInPart(to, board.part))
      .map(([from, to]) => arrow(scene, `${name} ${from} to ${to}`, [from, to], reach));
  const [up, back, down] = STEPS;
  return [
    ...STEPS.map((step, i) =>
      arrow(scene, `step ${i + 1}`, [START, after(START, step)], {
        part: smooth(staggered(steps.part, i, STEPS.length, 2)),
        strength: steps.strength,
      }),
    ),
    ...RUN.slice(1).map((to, i) =>
      arrow(scene, `run ${i + 1}`, [RUN[i] ?? to, to], {
        part: i < now ? 1 : i === now ? done : 0,
        strength: shot.robot,
      }),
    ),
    ...pointsBefore(hole).map((from, i) => arrow(scene, `into ${i + 1}`, [from, hole], into)),
    ...fromRow(NEAREST, "along", [up, back], along),
    ...fromRow(NEAREST, "away", [down], away),
    ...fromRow(0, "out", [down], out),
    ...chosen.map((way, i) => arrow(scene, `chosen ${i + 1}`, way)),
  ];
}

/** True: this place of the board is in the set of the picture now. */
function isInSet({ set, edge, end, apart }: Shot, point: Point): boolean {
  const depth = depthOf(point);
  const row = Math.round(depth / ROW) * ROW;
  return set > 0.5 && depth > edge && depth < end && Math.abs(depth - row) <= halfRow(apart);
}

/** The points, the robot and the hole. */
function drawDots({ board, shot, hole }: Scene): readonly Dot<Tone>[] {
  const { gap, at, part } = board;
  const [step, done] = stepOf(shot.run);
  const large = pointsBefore(hole);
  const points = pointsOf(part).flatMap((point): readonly Dot<Tone>[] => {
    const fewest = fewestSteps(point);
    // The robot itself is at the start.
    const isReached = fewest === null || fewest === 0 ? 0 : within(shot.reach, fewest - 1, fewest);
    return [
      {
        key: `point ${point}`,
        at: at(point),
        radius: mix(DOT, SEEN, large.some((one) => isSame(one, point)) ? shot.marks : 0) * gap,
        tone: isInSet(shot, point) ? inkOn(shot.light) : "muted",
        strength: isSame(point, hole) ? 1 - shot.hole : 1,
      },
      {
        key: `seen ${point}`,
        at: at(point),
        radius: SEEN * gap,
        tone: "robot",
        strength: smooth(isReached) * shot.seen,
      },
    ];
  });
  return [
    ...points,
    {
      key: "robot",
      at: between(at(RUN[step] ?? START), at(RUN[step + 1] ?? START), done),
      radius: ROBOT * gap,
      tone: "robot",
      strength: shot.robot,
    },
  ];
}

/** The hole. It is under the line of the fence, so a person sees on which side of the line its middle is. */
const drawHole = ({ board: { at, gap }, shot, hole }: Scene): Surface<Tone> => {
  const size = 2 * HOLE_SIZE * gap;
  return {
    key: "hole",
    outline: roundedBox(at(hole), [size, size], [size / 2, size / 2, size / 2, size / 2]),
    tone: "hole",
    light: 1,
    strength: shot.hole,
  };
};

/** The line of the fence, from edge to edge of the board. */
function drawFence({ board, shot }: Scene): Line<Tone> {
  const [[left, low], [right, high]] = board.edges;
  const heightAt = (x: number): number => clamp((x - shot.edge) / 2, low, high);
  const [a, b] = [heightAt(left), heightAt(right)];
  return {
    key: "fence",
    points: [board.at([shot.edge + 2 * a, a]), board.at([shot.edge + 2 * b, b])],
    width: 0.5,
    tone: "text",
    // A fence that is not on the board has no line.
    strength: a < b ? shot.fence : 0,
  };
}

function drawNames({ board, shot }: Scene, { name, set }: Form): readonly Label<Tone>[] {
  const atHole: Point = [HOLE[0] + WORD_RIGHT, HOLE[1] + WORD_UP];
  const places: Readonly<Record<NameId, Point>> = {
    robot: [0, NAME_UP],
    program: [0, -NAME_UP],
    hole: atHole,
    stuck: atHole,
    set,
    typed: set,
  };
  return NAME_IDS.map((id) =>
    inMiddle<Tone>(
      `name ${id}`,
      board.at(places[id]),
      NAMES[id],
      isInSet(shot, places[id]) ? inkOn(shot.light) : "text",
      name,
      { strength: afterOther(shot.names[id]) },
    ),
  );
}

/** The facts of the check below the board. */
const drawFacts = ({ facts: { size, at } }: Form, { facts }: Shot): readonly Label<Tone>[] =>
  FACT_IDS.map((id) => {
    const [place, words] = FACTS[id];
    return typeset<Tone>(`fact ${id}`, at[place], words, "text", "value", {
      size,
      anchor: "start",
      strength: afterOther(facts[id]),
    });
  });

/** The answers of the question, and in the last step the three sets. */
function pillsIn(form: Form, { shot, set }: Scene) {
  const tones = { on: "dark", off: "text" } as const;
  return {
    answers: pillsOf<Tone>(form.pills, "answer", ANSWERS, afterOther(shot.ask), tones),
    sets: pillsOf<Tone>(
      form.pills,
      "choice",
      SETS.map((name) => SET_WORDS[name]),
      afterOther(shot.free),
      tones,
      (i) => SETS[i] === set,
    ),
  };
}

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const { shot, hole } = moment;
  const board = boardOf(form, hole);
  const scene: Scene = { ...moment, board };
  const pills = pillsIn(form, scene);
  return {
    boxes: [],
    surfaces: visible([
      { key: "board", outline: outlineOf(board), tone: "board", light: 0, strength: 1 },
      ...drawSet(board, shot),
      drawHole(scene),
      ...drawArrows(scene),
      ...[...pills.answers, ...pills.sets].map(
        ({ key, outline, strength, on }): Surface<Tone> => ({
          key,
          outline,
          tone: on ? "text" : "button",
          light: 1,
          strength,
        }),
      ),
    ]),
    lines: visible([drawFence(scene)]),
    dots: visible(drawDots(scene)),
    labels: visible([
      ...drawNames(scene, form),
      ...[...pills.answers, ...pills.sets].map(({ text }) => text),
      ...drawFacts(form, shot),
      ...answerLines(form, shot),
      ...NOTE_IDS.flatMap((id) =>
        noteLines<Tone>(`note ${id}`, form, NOTES[id], "text", afterOther(shot.notes[id])),
      ),
    ]),
    areas: areasOf(scene, pills),
  };
}

/** The answer of the scene, at the place of the notes. */
function answerLines({ half, note, answer }: Form, shot: Shot): readonly Label<Tone>[] {
  return (note.line === null ? [ANSWER.join(" ")] : ANSWER).map((words, i) =>
    typeset<Tone>(`answer ${i}`, [-half, note.y + i * (note.line ?? 0)], words, "answer", "value", {
      size: answer,
      anchor: "start",
      strength: afterOther(shot.answer),
    }),
  );
}

function areasOf(
  { shot, hole, board }: Scene,
  pills: Readonly<Record<"answers" | "sets", readonly Pill<Tone>[]>>,
): readonly Area[] {
  if (shot.ask === 1) {
    return pills.answers.map((pill) => areaOf(pill, { guess: pill.i + 1 }));
  }
  if (shot.free < 1) {
    return [];
  }
  // A click on the first set, or on the hole at its first place, does nothing: this is the picture of the
  // steps. The areas that come and go are the last ones of their kind, so the others keep their place.
  const points = pointsOf(board.part).filter((point) => !isSame(point, START));
  const isFirst = (point: Point): boolean => isSame(point, HOLE);
  return [
    ...[...pills.sets.slice(1), ...pills.sets.slice(0, 1).filter(({ on }) => !on)].map((pill) =>
      areaOf(pill, { set: pill.i }, pill.on),
    ),
    ...[
      ...points.filter((point) => !isFirst(point)),
      ...points.filter((point) => isFirst(point) && !isFirst(hole)),
    ].map((point): Area => {
      const [x, y] = point;
      const isHole = isSame(point, hole);
      return {
        key: `point ${point}`,
        corners: cornersOf(board.at([x - 0.5, y + 0.5]), [board.gap, board.gap]),
        label: isHole ? "The hole" : `Move the hole ${wordsFor(point)}`,
        pressed: isHole,
        tabStop: true,
        set: { holeX: x, holeY: y },
      };
    }),
  ];
}

/** Where a point is, seen from the robot. */
function wordsFor([x, y]: Point): string {
  const across = x === 0 ? [] : [`${Math.abs(x)} to the ${x > 0 ? "right" : "left"}`];
  const up = y === 0 ? [] : [`${Math.abs(y)} ${y > 0 ? "up" : "down"}`];
  return `to the point ${[...across, ...up].join(" and ")}`;
}
