/**
 * What the picture shows at a moment, without any place: how far the cut is, which
 * rows are bright, and which word stands in each cell. Both forms of the picture
 * show the same story.
 */
import { lightAt } from "../../../math/cut/lights";
import { type Cut, cutAt } from "../../../math/cut/rows";
import { turn, type Word } from "../../../math/cut/words";
import { smooth, smoother, within } from "../../../math/motion";
import {
  ALL_LESSONS,
  afterMove,
  brokenIn,
  LESSONS,
  MOVE,
  NEW,
  ROWS_OF,
  TEACHERS,
  teacherOf,
} from "./rules";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type PriceParams = {
  /** The number of what is bright: see `LIGHTS`. Between two numbers, the light changes. */
  readonly light: number;
  /** From 0 to 1: the line between the two rows of one teacher. */
  readonly link: number;
  /** From 0 to 1: the base of this teacher changes, but only in one row. */
  readonly change: number;
  /** The cut, from 0 to 3: see `cutAt`. */
  readonly split: number;
  /** From 0 to 1: the new lesson comes. */
  readonly extra: number;
  /** From 0 to 1: the look-ups of the trainee with the new lesson, and the other look-ups. */
  readonly lines: number;
  readonly others: number;
  /** From 0 to 1: the two tables get smaller, and the one table comes beside them. */
  readonly compare: number;
  /** The teacher that the person moves, from 1. 0: none. */
  readonly pick: number;
};

type Name = "base" | "teacher" | "trainee";

/** What is bright. All numbers are rows of the table: also a teacher is named by a row. */
interface Light {
  readonly teachers: readonly number[];
  /** Only the base of the teacher, in the one table. */
  readonly bases: readonly number[];
  readonly lessons: readonly number[];
  readonly lines: readonly number[];
  /** The one table beside the two tables. */
  readonly beside: boolean;
  /** The columns with a bright name. */
  readonly names: readonly Name[];
}

const NOTHING: Light = {
  teachers: [],
  bases: [],
  lessons: [],
  lines: [],
  beside: false,
  names: [],
};
const ROWS = [...ALL_LESSONS.keys()];
const rowsWith = (trainee: string): readonly number[] =>
  ROWS.filter((j) => ALL_LESSONS[j]?.trainee === trainee);
const [FINN, GIL] = [rowsWith("Finn"), rowsWith("Gil")];
const BO = ROWS_OF[MOVE.teacher] ?? [];
const ERROR = brokenIn(TEACHERS, ALL_LESSONS).flatMap(({ rows }) => rows);
const old = (rows: readonly number[]) => rows.filter((j) => j !== NEW);
const same = (rows: readonly number[]) => ({ ...NOTHING, teachers: rows, lessons: rows });

export const LIGHTS = {
  table: same(ROWS),
  base: { ...NOTHING, teachers: ROWS, names: ["teacher", "base"] },
  finn: { ...same(old(FINN)), names: ["trainee", "base"] },
  gil: { ...same(GIL), names: ["trainee", "base"] },
  bo: { ...NOTHING, teachers: BO },
  oneKey: { ...NOTHING, bases: ROWS, lessons: ROWS, names: ["trainee", "base"] },
  noKey: { ...NOTHING, teachers: BO, names: ["teacher", "base"] },
  parts: same(ROWS),
  key: { ...NOTHING, teachers: ROWS, names: ["teacher"] },
  comes: { ...NOTHING, lessons: [NEW] },
  looks: { ...same(FINN), lines: FINN },
  error: { ...same(ERROR), lines: ERROR },
  alone: same(ROWS),
  join: { ...same(ERROR), lines: ERROR },
  columns: { ...same(ROWS), names: ["base", "teacher", "trainee"] },
  one: { ...NOTHING, beside: true },
  two: { ...same(ERROR), lines: ERROR },
  both: { ...same(ERROR), lines: ERROR, beside: true },
  once: { ...NOTHING, teachers: BO, beside: true },
  better: same(ROWS),
  end: { ...same(ROWS), lines: ROWS },
} as const satisfies Record<string, Light>;

export type LightName = keyof typeof LIGHTS;
const LIGHT_LIST: readonly Light[] = Object.values(LIGHTS);

/** The number of a light, for the timeline. */
export const lightOf = (name: LightName): number => Object.keys(LIGHTS).indexOf(name);

/** One of the two designs: the one table, or the table that is cut. */
export interface Design {
  readonly cut: Cut;
  readonly strength: number;
  /** The base in each row of the one table. After the cut, the first row of a teacher counts. */
  readonly bases: readonly Word[];
  /** The light of the teacher, of the base alone, and of the lesson in each row. */
  readonly teachers: readonly number[];
  readonly baseLights: readonly number[];
  readonly lessons: readonly number[];
  /** The look-ups: how far each line has come from the lesson to the teacher, and its light. */
  readonly lines: readonly { readonly way: number; readonly light: number }[];
  /** The line between the two rows of one teacher. */
  readonly link: number;
  /** How far the new lesson has come. */
  readonly extra: number;
  readonly names: (name: Name) => number;
}

export interface Story {
  /** The table that is cut in the scene. */
  readonly main: Design;
  /** The one table that comes beside the two tables at the end. */
  readonly beside: Design;
  readonly compare: number;
  /** The picture has places for a click. The page shows them only in a step that offers this control. */
  readonly free: boolean;
}

export function storyOf(params: PriceParams): Story {
  const picked = params.pick - 1;
  const isPicked = TEACHERS[picked] !== undefined;
  const between = lightAt(LIGHT_LIST, params.light);
  const teachers = isPicked ? afterMove(picked) : TEACHERS;

  // After a change of the person, the lessons that break the rule are bright. If the rules hold, the teacher is bright.
  const broken = brokenIn(teachers, LESSONS).flatMap(({ rows }) => rows);
  const shown = broken.length > 0 ? broken : (ROWS_OF[picked] ?? []);
  const lit = (kind: "teachers" | "bases" | "lessons" | "lines"): readonly number[] =>
    ROWS.map((j) =>
      isPicked ? (shown.includes(j) ? 1 : 0) : between((light) => light[kind].includes(j)),
    );

  const basesWith = (change: number): readonly Word[] =>
    ALL_LESSONS.map((lesson, j) => {
      const base = teachers[teacherOf(lesson)]?.base ?? "";
      return j === MOVE.row ? turn(base, MOVE.base, change) : { text: base, strength: 1 };
    });
  const lineLights = lit("lines");
  const main: Design = {
    cut: cutAt(isPicked ? 3 : params.split),
    strength: 1,
    bases: basesWith(isPicked ? 0 : params.change),
    teachers: lit("teachers"),
    baseLights: isPicked || params.split > 0 ? ROWS.map(() => 0) : lit("bases"),
    lessons: lit("lessons"),
    lines: ROWS.map((j) => ({
      way: isPicked ? 1 : smooth(FINN.includes(j) ? params.lines : params.others),
      light: lineLights[j] ?? 0,
    })),
    link: isPicked ? 0 : smooth(params.link),
    extra: isPicked ? 0 : smoother(params.extra),
    names: (name) => (isPicked ? 0 : between((light) => light.names.includes(name))),
  };
  const compare = isPicked ? 0 : params.compare;
  const beside = between((light) => light.beside);
  return {
    main,
    beside: {
      cut: cutAt(0),
      // It comes when the two tables have made room for it.
      strength: smooth(within(compare, 0.6, 1)),
      bases: basesWith(1),
      teachers: ROWS.map((j) => (BO.includes(j) ? beside : 0)),
      baseLights: ROWS.map(() => 0),
      lessons: ROWS.map(() => 0),
      lines: ROWS.map(() => ({ way: 0, light: 0 })),
      link: 1,
      extra: 0,
      names: () => 0,
    },
    compare: smoother(within(compare, 0, 0.8)),
    free: isPicked || (params.split >= 3 && params.compare <= 0 && params.extra <= 0),
  };
}
