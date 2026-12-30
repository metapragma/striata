/**
 * The places of the tables, in the two forms of the picture. In each form, the
 * tables are large at first. At the end, both designs stand in one picture, and
 * their rows are lower.
 */
import type { Form } from "../../../math/cut/form";
import { TALL, WIDE } from "../../../math/cut/form";
import { CAPTION, type LabelStyle, type Place } from "../../../math/drawing";
import { mixAll } from "../../../math/motion";
import type { Column, Row } from "../../../math/table";

export type TeacherColumn = "base" | "teacher";
export type LessonColumn = "teacher" | "trainee";
type AnyColumn = TeacherColumn | LessonColumn;

/** The places of the letters in a row, and its width. */
interface Teachers {
  readonly base: number;
  readonly teacher: number;
  readonly width: number;
}
interface Lessons {
  readonly teacher: number;
  readonly trainee: number;
  readonly width: number;
}

export interface Layout extends Pick<Form, "tall" | "line" | "dot" | "headSize" | "name" | "arc"> {
  readonly rows: {
    readonly pitch: number;
    readonly height: number;
    readonly radius: number;
    /** From the middle of a row down to the baseline of its words. */
    readonly down: number;
    readonly word: number;
    readonly base: number;
  };
  readonly headUp: number;
  /** The one table: its left end and its upper edge, and its two halves. */
  readonly one: {
    readonly left: number;
    readonly top: number;
    readonly teachers: Teachers;
    readonly lessons: Lessons;
  };
  /** The two tables. */
  readonly two: {
    readonly teachers: Teachers;
    readonly lessons: Lessons;
    readonly teachersAt: { readonly left: number; readonly top: number };
    readonly lessonsAt: { readonly left: number; readonly top: number };
  };
}

/** The name of a design, and the normal form below it. */
interface Title {
  readonly at: Place;
  readonly size: number;
  readonly note: { readonly at: Place; readonly size: number };
}

export interface Places {
  readonly large: Layout;
  readonly small: Layout;
  readonly titles: { readonly one: Title; readonly two: Title };
  /** The way of the row that comes, from the right. */
  readonly way: number;
}

const wideRows = { pitch: 11, height: 10.2, radius: 4.6, down: 2.8, word: 7.4, base: 5.6 };
const wideSmallRows = { pitch: 7.8, height: 7.2, radius: 3.6, down: 1.96, word: 5.11, base: 4 };
const tallRows = { pitch: 9.6, height: 9, radius: 3.6, down: 1.92, word: 5, base: 3.7 };
const tallSmallRows = { pitch: 7, height: 6.5, radius: 2.8, down: 1.6, word: 4.2, base: 3.2 };

export const WIDE_PLACES: Places = {
  large: {
    ...WIDE,
    rows: wideRows,
    headUp: 2.6,
    headSize: 3.5,
    name: { size: 7.6, up: 8 },
    line: [0.5, 0.32],
    dot: [0.9, 0.62],
    arc: 5,
    one: {
      left: -39,
      top: -13,
      teachers: { base: 5.4, teacher: 26, width: 46 },
      lessons: { teacher: 5, trainee: 9.5, width: 32 },
    },
    two: {
      teachers: { base: 5, teacher: 25, width: 44.5 },
      lessons: { teacher: 5, trainee: 29, width: 49 },
      teachersAt: { left: -63, top: -3 },
      lessonsAt: { left: 14, top: -14 },
    },
  },
  small: {
    ...WIDE,
    rows: wideSmallRows,
    headUp: 2.22,
    one: {
      left: CAPTION[0],
      top: -9,
      teachers: { base: 3.6, teacher: 18, width: 32 },
      lessons: { teacher: 3, trainee: 7.4, width: 22 },
    },
    two: {
      teachers: { base: 3.6, teacher: 17.6, width: 31 },
      lessons: { teacher: 3, trainee: 19.6, width: 32.5 },
      teachersAt: { left: -3.72, top: -1.2 },
      lessonsAt: { left: 49.28, top: -9 },
    },
  },
  titles: {
    one: { at: [CAPTION[0], 40], size: 6.89, note: { at: [CAPTION[0], 46], size: 3.56 } },
    two: { at: [-3.72, 40], size: 6.89, note: { at: [-3.72, 46], size: 3.56 } },
  },
  way: 7,
};

export const TALL_PLACES: Places = {
  large: {
    ...TALL,
    rows: tallRows,
    headUp: 1.8,
    headSize: 2.6,
    name: { ...TALL.name, up: 6.2 },
    one: {
      left: -24.5,
      top: -22,
      teachers: { base: 2.8, teacher: 15.4, width: 28.6 },
      lessons: { teacher: 2, trainee: 5.8, width: 20.4 },
    },
    two: {
      teachers: { base: 2.6, teacher: 14.6, width: 27 },
      lessons: { teacher: 2, trainee: 16, width: 28.6 },
      teachersAt: { left: -35.5, top: -14.4 },
      lessonsAt: { left: 6.9, top: -24 },
    },
  },
  small: {
    ...TALL,
    rows: tallSmallRows,
    headUp: 1.6,
    headSize: 2.4,
    name: { size: 4.8, up: 5.4 },
    one: {
      left: -38.5,
      top: -40,
      teachers: { base: 2.4, teacher: 13, width: 24 },
      lessons: { teacher: 1.8, trainee: 5.2, width: 17.6 },
    },
    two: {
      teachers: { base: 2.4, teacher: 13, width: 24 },
      lessons: { teacher: 1.8, trainee: 13.8, width: 25 },
      teachersAt: { left: -38.5, top: 9 },
      lessonsAt: { left: 11.5, top: 2 },
    },
  },
  titles: {
    one: { at: [7, -26.4], size: 5.6, note: { at: [7, -21.4], size: 2.9 } },
    two: { at: [-36.1, 42.4], size: 5.6, note: { at: [-36.1, 46.8], size: 2.9 } },
  },
  way: 3,
};

const STYLES = { base: "data", teacher: "value", trainee: "value" } as const satisfies Record<
  AnyColumn,
  LabelStyle
>;

function columnAt<Name extends AnyColumn>(name: Name, x: number, layout: Layout): Column<Name> {
  const { rows, headUp } = layout;
  return {
    name,
    x,
    anchor: "start",
    style: STYLES[name],
    size: name === "base" ? rows.base : rows.word,
    down: rows.down,
    headUp,
  };
}

/** A row of the teachers. `apart` goes from 0, in the one table, to 1. */
export function teacherRow(layout: Layout, apart: number): Row<TeacherColumn> {
  const { base, teacher, width } = mixAll(layout.one.teachers, layout.two.teachers, apart);
  const { height, radius } = layout.rows;
  return {
    width,
    height,
    radius,
    columns: [columnAt("base", base, layout), columnAt("teacher", teacher, layout)],
  };
}

/** A row of the lessons. `own` goes from 0 to 1: the lessons get a copy of the teacher. */
export function lessonRow(layout: Layout, own: number): Row<LessonColumn> {
  const { teacher, trainee, width } = mixAll(layout.one.lessons, layout.two.lessons, own);
  const { height, radius } = layout.rows;
  return {
    width,
    height,
    radius,
    columns: [columnAt("teacher", teacher, layout), columnAt("trainee", trainee, layout)],
  };
}
