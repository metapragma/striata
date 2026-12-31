/** The picture of a shot, in one of the two forms. */
import { cornersOf } from "../../../math/cards";
import {
  type Area,
  type Drawing,
  type Label,
  type Surface,
  visible,
  written,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { mix, mixAll, smooth, within } from "../../../math/motion";
import { heads } from "../../../math/table";
import { drawTile, type Look, outlineOf } from "../../../math/tile";
import type { Pair as PairShot, Shot } from "./film";
import type { Cell, Form, Half, Part } from "./form";
import { LANGUAGES, maskOf, NUMBERS, PILOT, PLANES, pairOf } from "./pairs";
import type { Tone } from "./tones";

const HALVES = ["language", "plane"] as const satisfies readonly Half[];
const LISTS: Readonly<Record<Half, readonly string[]>> = { language: LANGUAGES, plane: PLANES };
/** The names of the two tables after the cut. */
const NAMES: Readonly<Record<Half, string>> = { language: "speaks", plane: "flies" };

interface Parts {
  readonly surfaces: readonly Surface<Tone>[];
  readonly labels: readonly Label<Tone>[];
}
const together = (all: readonly Parts[]): Parts => ({
  surfaces: all.flatMap(({ surfaces }) => surfaces),
  labels: all.flatMap(({ labels }) => labels),
});

/** A tile with its one word. */
const partOf = (key: string, cell: Cell, word: string, look: Look<Tone>): Parts =>
  drawTile<Part, Tone>(key, cell, { pilot: word, language: word, plane: word }, look);
const emptyAt = (key: string, cell: Cell, strength: number): Surface<Tone> => ({
  key,
  outline: outlineOf(cell),
  tone: "empty",
  light: 0,
  strength,
});

/** To the side first, and then up or down. So no part of a list goes over the next one. */
const bySide = (from: Cell, to: Cell, way: number): Cell => {
  const [aside, up] = [smooth(within(way, 0, 0.5)), smooth(within(way, 0.5, 1))];
  const cell = mixAll(from, to, aside);
  return {
    ...cell,
    at: [cell.at[0], mix(from.at[1], to.at[1], up)],
    size: [cell.size[0], mix(from.size[1], to.size[1], up)],
  };
};

/** `rows`: the rows that the person has. Then each place of the box is a click area. */
export function draw(form: Form, shot: Shot, rows: readonly number[] | null): Drawing<Tone> {
  const pilots = pilotsOf(form, shot);
  const names = namesOf(form, shot);
  const halves = together(NUMBERS.map((number) => halvesOf(form, shot, number)));
  // On the way to the edges, the halves go under the names. So a name is whole all the time.
  const isMoving = shot.out > 0 && shot.out < 1;
  const over: readonly Parts[] = isMoving ? [names] : [];
  const under = together(isMoving ? [pilots, halves] : [pilots, names, halves]);
  const count = afterOther(shot.answer);
  const number = Math.round(shot.number);
  const word = `${shot.onlyFalse > 0.5 ? "false " : ""}${number === 1 ? "row" : "rows"}`;
  const inTable = 1 - smooth(within(shot.box, 0, 0.3));
  const inLists = afterOther(shot.lists);
  const headOf = (key: string, cell: Cell, strength: number) =>
    heads<Tone>(key, cell.columns, cell.at, "muted", { size: form.heads, strength });
  return {
    boxes: [],
    surfaces: visible([...NUMBERS.map((place) => openPlace(form, shot, place)), ...under.surfaces]),
    lines: [],
    dots: [],
    labels: visible([
      ...under.labels,
      ...(["pilot", ...HALVES] as const).flatMap((part) =>
        headOf("head", form.table(part, 0), inTable),
      ),
      ...HALVES.flatMap((half) => [
        written<Tone>(`name ${half}`, form.names[half], NAMES[half], "text", inLists),
        ...headOf(`head, ${half}`, form.list(half, "pilot", 0), inLists),
        ...headOf(`head, ${half}`, form.list(half, "value", 0), inLists),
      ]),
      written<Tone>("number", form.answer.number, `${number}`, "answer", count),
      written<Tone>("word", form.answer.word, word, "text", count),
    ]),
    areas: rows === null ? [] : areasOf(form, rows),
    moving: {
      plates: [],
      surfaces: visible(over.flatMap(({ surfaces }) => surfaces)),
      lines: [],
      labels: visible(over.flatMap(({ labels }) => labels)),
    },
  };
}

/** The names at the edges of the box. After the cut, each one is a row of its list. */
function namesOf(form: Form, shot: Shot): Parts {
  const inBox = smooth(within(shot.box, 0.6, 1));
  // The names stand in their lists before the pilots come.
  const atEdge = 1 - within(shot.lists, 0, 0.85);
  return together(
    HALVES.flatMap((half) =>
      LISTS[half].map((word, i) => {
        const { there, light } = nameIn(shot, half, i);
        const cell = bySide(form.list(half, "value", i), form.edge(half, i), atEdge);
        const look = { tone: half, light, strength: inBox * smooth(there) };
        return partOf(`${half} ${i}`, cell, word, look);
      }),
    ),
  );
}
function nameIn({ names }: Shot, half: Half, i: number) {
  const name = names[half][i];
  if (name === undefined) {
    throw new Error(`The shot has no ${half} ${i}.`);
  }
  return name;
}
function pairIn({ pairs }: Shot, number: number): PairShot {
  const pair = pairs[number];
  if (pair === undefined) {
    throw new Error(`The shot has no pair ${number}.`);
  }
  return pair;
}

/** One pair: a row of the table, or a row in the box. On the way to the edges, each half goes to its name. */
function halvesOf(form: Form, shot: Shot, number: number): Parts {
  const places = pairOf(number);
  const pair = pairIn(shot, number);
  // Many halves with the same word go to one name. Only the first one keeps its word.
  const before = NUMBERS.filter((other) => other < number && pairIn(shot, other).there > 0);
  return together(
    HALVES.map((half) => {
      const value = places[half];
      const isFirst = !before.some((other) => pairOf(other)[half] === value);
      const inBox = form.half(half, places.language, places.plane);
      const here = bySide(form.table(half, pair.row), inBox, shot.box);
      // The planes go up, and then the languages go to the side. So a plane is never under a language.
      const way = half === "plane" ? within(shot.out, 0, 0.5) : within(shot.out, 0.5, 1);
      const name = form.edge(half, value);
      const cell = half === "plane" ? bySide(name, here, 1 - way) : mixAll(here, name, smooth(way));
      const strength = smooth(pair.there) * (1 - within(way, 0.85, 1));
      const known = half === "language" ? pair.known : 1;
      const { surfaces, labels } = partOf(`${half} of ${number}`, cell, LISTS[half][value] ?? "", {
        tone: half,
        light: pair[half],
        strength: strength * known,
        gone: pair.missing,
      });
      const share = isFirst ? 1 : 1 - smooth(within(way, 0, 0.3));
      return {
        surfaces: [emptyAt(`no ${half} ${number}`, here, strength * (1 - known)), ...surfaces],
        labels: labels.map((word) => ({ ...word, strength: word.strength * share })),
      };
    }),
  );
}

/** The place of a pair in the box, below its row. */
function openPlace(form: Form, shot: Shot, number: number): Surface<Tone> {
  const { language, plane } = pairOf(number);
  const left = form.half("language", language, plane);
  const right = form.half("plane", language, plane);
  const [a, , , d] = left.radii;
  const [, b, c] = right.radii;
  return emptyAt(
    `place ${number}`,
    { ...left, size: [left.size[0] + right.size[0], left.size[1]], radii: [a, b, c, d] },
    smooth(pairIn(shot, number).open),
  );
}

/** The pilot: in each row of the table, one time at the corner of the box, and in each row of the two lists. */
function pilotsOf(form: Form, shot: Shot): Parts {
  // The pilot of the first row goes to the corner, before the names come below it.
  const corner = {
    key: "pilot",
    cell: mixAll(form.table("pilot", 0), form.corner, smooth(within(shot.box, 0, 0.6))),
    strength: 1 - smooth(within(shot.lists, 0, 0.5)),
  };
  const inRows = NUMBERS.slice(1).map((number) => {
    const { row, there } = pairIn(shot, number);
    return {
      key: `pilot of ${number}`,
      cell: form.table("pilot", row),
      strength: smooth(there) * (1 - smooth(within(shot.box, 0, 0.4))),
    };
  });
  const inLists = HALVES.flatMap((half) =>
    LISTS[half].map((_, i) => ({
      key: `pilot, ${half} ${i}`,
      cell: form.list(half, "pilot", i),
      strength: smooth(nameIn(shot, half, i).there) * smooth(within(shot.lists, 0.85, 1)),
    })),
  );
  return together(
    [corner, ...inRows, ...inLists].map(({ key, cell, strength }) =>
      partOf(key, cell, PILOT, { tone: "pilot", light: 0, strength }),
    ),
  );
}

/** A click on a place writes this row, or takes it away. */
const areasOf = (form: Form, rows: readonly number[]): readonly Area[] =>
  NUMBERS.map((number) => {
    const { language, plane } = pairOf(number);
    const left = form.half("language", language, plane);
    const right = form.half("plane", language, plane);
    const has = rows.includes(number);
    const next = has ? rows.filter((other) => other !== number) : [...rows, number];
    const row = `row with ${LANGUAGES[language]} and ${PLANES[plane]}`;
    return {
      key: `place ${number}`,
      corners: cornersOf(left.at, [left.size[0] + right.size[0], left.size[1]]),
      label: has ? `Take away the ${row}` : `Write a ${row}`,
      tabStop: true,
      set: { rows: maskOf(next) },
    };
  });
