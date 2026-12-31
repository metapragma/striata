/** The picture of a shot, in one of the two forms. */

import { cornersOf, wire } from "../../../math/cards";
import {
  type Area,
  type Dot,
  type Drawing,
  inkOn,
  type Label,
  type Place,
  type Surface,
  shifted,
  typeset,
  visible,
  written,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { mix, smooth, within } from "../../../math/motion";
import { HALF, inMiddle } from "../../../math/parts";
import { cells, heads, rowOutline } from "../../../math/table";
import { type OnWay, OWN, type Own, type Shot } from "./film";
import type { Form } from "./form";
import { maskOf, PAIRS, type Pair, pairOf, type Side, TEACHERS, TRAINEES } from "./teach";
import type { Tone } from "./tones";

/** The size of an id, as a part of the distance between two rows of a table with many lines. */
const ID = 0.64;
/** Between a cell and a row that waits before it. */
const GAP = 1.2;

export function draw(form: Form, shot: Shot, click: Own | null): Drawing<Tone> {
  const { trainees, teachers, cell, top, pitch } = form;
  const { height, radius } = trainees.row;
  /** The middle of a row. The teachers stand farther from each other. */
  const rowAt = (place: number): number => top + place * pitch + height / 2;
  const many = rowsOf(form, shot.count);
  const rightOfTrainees = trainees.left + trainees.row.width;
  const heightOf = {
    trainees: (i: number): number => rowAt(i),
    teachers: (i: number): number => rowAt(2 * i),
  };

  const people = (
    [
      ["trainee", "trainees", TRAINEES],
      ["teacher", "teachers", TEACHERS],
    ] as const
  ).flatMap(([tone, side, list]) => {
    const { left, row } = form[side];
    return list.map((person, i) => {
      const start: Place = [left, heightOf[side](i)];
      const light = shot[side][i] ?? 0;
      return {
        surface: {
          key: `${tone} ${i}`,
          outline: rowOutline(start, row, side === "trainees" ? "right" : "left"),
          tone,
          light,
          strength: 1,
        },
        labels: cells(`${tone} ${i}`, row.columns, person, start, light),
      };
    });
  });

  /** The empty cells of a new column, and the word "null" in a cell that stays empty. */
  const empty = (["trainees", "teachers"] as const).flatMap((side) => {
    const shows = smooth(shot.column[side]);
    const left = side === "trainees" ? rightOfTrainees : teachers.left - cell.width;
    const taken = new Set(
      Object.entries(shot.lines)
        .filter(([, { shows: isThere }]) => isThere > 0)
        .map(([number]) => pairOf(Number(number))[side]),
    );
    return (side === "trainees" ? TRAINEES : TEACHERS).map((_, i) => {
      const y = heightOf[side](i);
      return {
        surface: {
          key: `empty ${side} ${i}`,
          outline: rowOutline(
            [left, y],
            { width: cell.width, height, radius },
            side === "trainees" ? "left" : "right",
          ),
          tone: "empty" as const,
          light: 0,
          strength: shows,
        },
        label: typeset<Tone>(
          `null ${side} ${i}`,
          [left + cell.width / 2, y + HALF * form.heads.size],
          "null",
          "muted",
          "data",
          {
            size: form.heads.size,
            strength: taken.has(i) ? 0 : shows * afterOther(shot.none),
          },
        ),
      };
    });
  });

  /** A line ends at the side of the row, also when the row has a new cell there. */
  const added = {
    trainees: cell.width * smooth(shot.column.trainees),
    teachers: cell.width * smooth(shot.column.teachers),
  };
  const aside = form.aside * (smooth(shot.column.trainees) - smooth(shot.column.teachers));
  const lines = Object.entries(shot.lines).map(([key, onWay]) =>
    lineIn(form, Number(key), pairOf(Number(key)), onWay, heightOf, many, added, aside),
  );
  const { at: middle, ...name } = form.names.teaches;
  const named = afterOther(shot.named);
  const atTrainees = afterOther(shot.column.trainees);
  const atTeachers = afterOther(shot.column.teachers);
  /** The word above a cell with this left side. */
  const head = (key: string, left: number, words: string, strength: number): Label<Tone> =>
    typeset<Tone>(
      `head ${key}`,
      [left + cell.width / 2, top - form.heads.up],
      words,
      "muted",
      "data",
      { size: form.heads.size, strength },
    );
  const headsOf = (side: Side): readonly Label<Tone>[] =>
    heads<Tone>(`head ${side}`, form[side].row.columns, [form[side].left, top], "muted", {
      size: form.heads.size,
    });
  return {
    boxes: [],
    surfaces: visible([
      ...people.map(({ surface }) => surface),
      ...empty.map(({ surface }) => surface),
      ...lines.flatMap(({ surfaces }) => surfaces),
    ]),
    lines: visible(lines.flatMap((one) => one.lines)),
    dots: visible(lines.flatMap(({ dots }) => dots)),
    labels: visible([
      written("trainee", form.names.trainee, "trainee", "text", 1),
      written("teacher", form.names.teacher, "teacher", "text", 1),
      written("teaches", { ...name, at: shifted(middle, aside, 0) }, "teaches", "text", named),
      ...headsOf("trainees"),
      ...headsOf("teachers"),
      head("trainee", aside - cell.width - form.heads.apart, "trainee", named),
      head("teacher", aside + form.heads.apart, "teacher", named),
      head("new teacher", rightOfTrainees, "teacher", atTrainees),
      head("new trainee", teachers.left - cell.width, "trainee", atTeachers),
      ...people.flatMap(({ labels }) => labels),
      ...empty.map(({ label }) => label),
      ...lines.flatMap(({ labels }) => labels),
    ]),
    areas: click === null ? [] : areasOf(form, click, heightOf),
  };
}

/** The height of a row in one of the two tables. */
type HeightOf = Readonly<Record<Side, (i: number) => number>>;

/** The rows of the table of the lines. If there are many, they are smaller, so the picture has a place for each one. */
interface Rows {
  readonly pitch: number;
  readonly height: number;
  readonly size: number;
}
const rowsOf = ({ pitch, room, trainees, cell }: Form, count: number): Rows => {
  const small = Math.min(pitch, room / Math.max(1, count));
  return {
    pitch: small,
    height: (trainees.row.height * small) / pitch,
    size: Math.min(cell.size, ID * small),
  };
};

/** A line: from its trainee to its two ids, and from there to its teacher. */
function lineIn(
  { trainees, teachers, cell, top, pitch }: Form,
  number: number,
  pair: Pair,
  onWay: OnWay,
  heightOf: HeightOf,
  many: Rows,
  added: Readonly<Record<Side, number>>,
  aside: number,
) {
  const { width } = cell;
  const isAt = Math.max(onWay.trainees, onWay.teachers);
  const [size, height] = [
    mix(many.size, cell.size, isAt),
    mix(many.height, trainees.row.height, isAt),
  ];
  const radius = Math.min(trainees.row.radius, height / 2);
  const inTable = top + onWay.place * many.pitch + many.height / 2;
  const [leaves, comes] = [trainees.left + trainees.row.width, teachers.left];
  const [from, to] = [heightOf.trainees(pair.trainees), heightOf.teachers(pair.teachers)];
  /** The width that is left of one of the two equal ids. */
  const kept = 1 - smooth(onWay.melt);
  // The id that both have goes: at the trainee the first one, and at the teacher the second one.
  const widths = [
    width * mix(1, kept, onWay.trainees > 0 ? 1 : 0),
    width * mix(1, kept, onWay.teachers > 0 ? 1 : 0),
  ] as const;
  const wait = onWay.waits * (width + GAP);
  const beside = onWay.beside * pitch;
  const x = mix(
    mix(aside - width, leaves + wait, onWay.trainees),
    comes - widths[0] - widths[1] - wait,
    onWay.teachers,
  );
  const y = mix(mix(inTable, from + beside, onWay.trainees), to + beside, onWay.teachers);
  const right = x + widths[0] + widths[1];

  const strength = smooth(onWay.shows);
  const isRow = smooth(onWay.row);
  const parts = [
    {
      start: [leaves + added.trainees, from],
      end: [x, y],
      when: [0, 0.4],
      shows: 1 - smooth(onWay.trainees),
    },
    { start: [x, y], end: [right, y], when: [0.4, 0.6], shows: 1 - afterOther(onWay.row) },
    {
      start: [right, y],
      end: [comes - added.teachers, to],
      when: [0.6, 1],
      shows: 1 - smooth(onWay.teachers),
    },
  ] as const;
  const ink = inkOn(onWay.light);
  const cellAt = (
    key: "trainee" | "teacher",
    left: number,
    wide: number,
    id: number | undefined,
    straight: "left" | "right",
  ) => {
    const shows = smooth(within(wide / width, 0.5, 1));
    return {
      surface: {
        key: `${key} of ${number}`,
        outline: rowOutline(
          [left, y],
          { width: wide, height, radius: Math.min(radius, wide) },
          straight,
        ),
        tone: key,
        light: onWay.light,
        strength: strength * isRow * (wide > 0.01 ? 1 : 0),
      } satisfies Surface<Tone>,
      label: inMiddle<Tone>(`${key} id of ${number}`, [left + wide / 2, y], `${id}`, ink, size, {
        strength: strength * afterOther(onWay.row) * shows,
      }),
    };
  };
  const both = [
    cellAt("trainee", x, widths[0], TRAINEES[pair.trainees]?.id, "right"),
    cellAt("teacher", x + widths[0], widths[1], TEACHERS[pair.teachers]?.id, "left"),
  ];
  const dot = (key: string, at: Place, shows: number): Dot<Tone> => ({
    key: `${key} ${number}`,
    at,
    radius: 0.75,
    tone: "text",
    strength: strength * shows,
  });
  const [first, , last] = parts;
  return {
    surfaces: both.map(({ surface }) => surface),
    labels: both.map(({ label }) => label),
    lines: parts.map(({ start, end, when: [begins, ends], shows }, i) => {
      const reach = {
        part: within(onWay.line, begins, ends),
        strength: onWay.line > begins ? strength * shows : 0,
      };
      return wire<Tone>(`line ${number}, ${i}`, start, end, reach, "text", { leaves: "sideways" })
        .line;
    }),
    dots: [
      dot("leaves", first.start, first.shows),
      dot("before", first.end, first.shows * isRow),
      dot("after", last.start, last.shows * isRow),
      dot("comes", last.end, last.shows * within(onWay.line, 0.9, 1)),
    ],
  };
}

/** A click on a trainee picks who gets a line. A click on a teacher draws the line, or takes it away. */
function areasOf(form: Form, { lines, who }: Own, heightOf: HeightOf): readonly Area[] {
  const cornersAt = (side: Side, i: number): readonly Place[] => {
    const { left, row } = form[side];
    return cornersOf([left, heightOf[side](i) - row.height / 2], [row.width, row.height]);
  };
  return [
    ...TRAINEES.map(({ name }, i) => ({
      key: `trainee ${i}`,
      corners: cornersAt("trainees", i),
      label: `Choose ${name}`,
      // A second click gives the first trainee again.
      pressed: i === who && i !== OWN.who,
      tabStop: true,
      set: { who: i },
    })),
    ...TEACHERS.map(({ name }, i) => {
      const line = PAIRS.findIndex((pair) => pair.trainees === who && pair.teachers === i);
      const has = lines.includes(line);
      const next = has ? lines.filter((other) => other !== line) : [...lines, line];
      const trainee = TRAINEES[who]?.name;
      return {
        key: `teacher ${i}`,
        corners: cornersAt("teachers", i),
        label: has
          ? `Take away the line from ${trainee} to ${name}`
          : `Draw a line from ${trainee} to ${name}`,
        tabStop: true,
        set: { lines: maskOf(next) },
      };
    }),
  ];
}
