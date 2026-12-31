/**
 * The shots of the scene, in order. A shot is the state of the picture at a moment of rest. Each line keeps
 * its number, and it is a line, a row of two ids, or an id in a cell. The timeline goes from shot to shot.
 */
import { filmOf, forAll, lit } from "../../../math/film";
import { fitsAt, lineOf, pairOf, SECOND, type Side, START, TEACHERS, TRAINEES } from "./teach";

/** A line between a trainee and a teacher, in the picture. */
export interface OnWay {
  /** How far it has come from the trainee to the teacher, and how well it shows. */
  readonly line: number;
  readonly shows: number;
  /** 1: it is a row of two ids. */
  readonly row: number;
  readonly light: number;
  /** Its place in the table of the lines. */
  readonly place: number;
  /** 1: the row is at its trainee, or at its teacher. */
  readonly trainees: number;
  readonly teachers: number;
  /** 1: the id that both have is there only one time, and the other id is in the cell. */
  readonly melt: number;
  /** 1: the cell has an id already, so the row stands before it. */
  readonly waits: number;
  /**
   * How many places a row that waits is above or below its cell. It stands between two lines, so no line goes
   * over it.
   */
  readonly beside: number;
}

/** All shots have the same parts, so a picture between two shots is a mix of their numbers. */
export interface Shot {
  readonly lines: Readonly<Record<number, OnWay>>;
  readonly trainees: Readonly<Record<number, number>>;
  readonly teachers: Readonly<Record<number, number>>;
  /** 1: the table has a new column with an empty cell in each row. */
  readonly column: Readonly<Record<Side, number>>;
  /** 1: an empty cell says "null". */
  readonly none: number;
  /** 1: the rows of the lines are a table with a name. */
  readonly named: number;
  /** The number of rows that this table has. */
  readonly count: number;
}

/** Who is bright. */
interface Bright {
  readonly trainees: readonly number[];
  readonly teachers: readonly number[];
  readonly lines: readonly number[];
}
/** A moment of rest, in the words of the idea. */
interface Moment {
  /** The lines that are there, in the order in which they came. */
  readonly lines: readonly number[];
  /** Where the lines are: lines only, rows between the tables, or at one of the tables. */
  readonly at: "lines" | "table" | Side;
  /** Only these lines are at the table. The others are still between the tables. */
  readonly there?: readonly number[];
  readonly melted?: boolean;
  readonly column?: Side;
  readonly none?: boolean;
  readonly bright?: Bright;
}

const ALL_TRAINEES = TRAINEES.map((_, i) => i);
const ALL_TEACHERS = TEACHERS.map((_, i) => i);
const allOf = (lines: readonly number[]): Bright => ({
  trainees: ALL_TRAINEES,
  teachers: ALL_TEACHERS,
  lines,
});

/** `numbers`: the lines that the shot has, also those that are not there yet. */
export function shotFor(
  { lines, at, there = lines, melted = false, column, none = false, bright = allOf(lines) }: Moment,
  numbers: readonly number[],
): Shot {
  const side = at === "trainees" || at === "teachers" ? at : null;
  const onWay = (number: number): OnWay => {
    const isThere = lines.includes(number) ? 1 : 0;
    const isAt = side !== null && (there.includes(number) || isThere === 0) ? 1 : 0;
    // The lines that want the same cell, in the order in which they come. The first one gets it.
    const same =
      side === null
        ? []
        : lines.filter((other) => other !== number && pairOf(other)[side] === pairOf(number)[side]);
    const age = (line: number): number =>
      lines.includes(line) ? lines.indexOf(line) : lines.length;
    const before = same.filter((other) => age(other) < age(number)).length;
    const waits = before > 0 ? 1 : 0;
    return {
      line: isThere,
      shows: isThere,
      row: isThere === 1 && at !== "lines" ? 1 : 0,
      light: bright.lines.includes(number) ? 1 : 0,
      place: lines.filter((other) => other < number).length,
      trainees: side === "trainees" ? isAt : 0,
      teachers: side === "teachers" ? isAt : 0,
      melt: melted && isAt === 1 && waits === 0 ? 1 : 0,
      waits: isAt * waits,
      beside: isAt * waits * (same.length > 1 ? before - 1 - (same.length - 1) / 2 : -0.5),
    };
  };
  return {
    lines: forAll(numbers, onWay),
    trainees: lit(ALL_TRAINEES, bright.trainees),
    teachers: lit(ALL_TEACHERS, bright.teachers),
    column: { trainees: column === "trainees" ? 1 : 0, teachers: column === "teachers" ? 1 : 0 },
    none: none ? 1 : 0,
    // A row that is at no person stands in the table of the lines.
    named: at === "table" || (side !== null && lines.some((line) => !there.includes(line))) ? 1 : 0,
    count: lines.length,
  };
}

const FIVE = [...START, SECOND];
const NUMBERS = [...FIVE].sort((a, b) => a - b);
const [MIRAS = 0, ELIFS = 0] = START;
const trainee = (name: string) => TRAINEES.findIndex((one) => one.name === name);
const teacher = (name: string) => TEACHERS.findIndex((one) => one.name === name);
const [JONAS, ELIF, TIMO, FALK, GRETA] = [
  trainee("Jonas"),
  trainee("Elif"),
  trainee("Timo"),
  teacher("Falk"),
  teacher("Greta"),
];
const nobody: Bright = { trainees: [], teachers: [], lines: [] };
/** A person with all lines, and the persons at their other end. */
const around = (side: Side, person: number, lines: readonly number[]): Bright => {
  const own = lines.filter((line) => pairOf(line)[side] === person);
  return {
    trainees: own.map((line) => pairOf(line).trainees),
    teachers: own.map((line) => pairOf(line).teachers),
    lines: own,
  };
};
const greta = around("teachers", GRETA, START);

const table: Moment = { lines: START, at: "table" };
const atTeachers: Moment = { ...table, at: "teachers", column: "teachers", melted: true };
const atTrainees: Moment = { ...table, at: "trainees", column: "trainees", melted: true };
const column: Moment = { ...atTrainees, none: true };
/** The second line of Jonas wants the cell that has an id already. */
const second: Moment = { ...column, lines: FIVE };
const jonas = around("trainees", JONAS, FIVE);

const MOMENTS: readonly (readonly [name: string, moment: Moment])[] = [
  ["people", { lines: [], at: "lines" }],
  ["lines", { lines: START, at: "lines" }],
  ["Timo", { lines: START, at: "lines", bright: { ...nobody, trainees: [TIMO] } }],
  ["Greta", { lines: START, at: "lines", bright: greta }],
  ["rows", table],
  ["Jonas and Greta", { ...table, bright: around("trainees", JONAS, START) }],
  ["four rows", { ...table, bright: { ...nobody, lines: START } }],
  [
    "column at the teachers",
    { ...table, column: "teachers", bright: { ...nobody, teachers: ALL_TEACHERS } },
  ],
  ["id for Falk", { ...atTeachers, there: [MIRAS], bright: around("teachers", FALK, START) }],
  [
    "id for Greta",
    { ...atTeachers, there: [MIRAS, ELIFS], bright: around("trainees", ELIF, START) },
  ],
  ["ids for Greta", { ...atTeachers, bright: greta }],
  [
    "two wait",
    {
      ...atTeachers,
      bright: {
        ...nobody,
        teachers: [GRETA],
        lines: [lineOf("Jonas", "Greta"), lineOf("Nele", "Greta")],
      },
    },
  ],
  ["back", table],
  [
    "column at the trainees",
    { ...table, column: "trainees", bright: { ...nobody, trainees: ALL_TRAINEES } },
  ],
  ["rows at the trainees", { ...atTrainees, melted: false, bright: allOf(START) }],
  ["one id each", atTrainees],
  ["null", { ...column, bright: { ...nobody, trainees: [TIMO] } }],
  ["ids in a column", { ...column, bright: { ...nobody, lines: START } }],
  ["look up", { ...column, bright: around("trainees", JONAS, START) }],
  ["all", column],
  ["Greta stays", { ...column, bright: greta }],
  ["two teachers", { ...second, bright: jonas }],
  ["Greta has three", { ...second, bright: around("teachers", GRETA, FIVE) }],
  ["second row", { ...second, there: START, bright: allOf(FIVE) }],
  ["own table", { lines: FIVE, at: "table" }],
  ["own rows", { lines: FIVE, at: "table", bright: { ...nobody, lines: FIVE } }],
  ["own table again", { lines: FIVE, at: "table" }],
  ["the old rule", column],
];

/** What the person has now: the lines, and the trainee who gets a line, or loses one. */
export interface Own {
  readonly lines: readonly number[];
  readonly who: number;
}
export const OWN: Own = { lines: START, who: TIMO };

/** Where the lines go: into a column at the trainees or at the teachers, or into their own table. */
export const placeOf = (lines: readonly number[]): Side | "table" =>
  fitsAt("trainees", lines) ? "trainees" : fitsAt("teachers", lines) ? "teachers" : "table";

export const ownShot = ({ lines, who }: Own, numbers: readonly number[] = lines): Shot => {
  const place = placeOf(lines);
  const own = around("trainees", who, lines);
  return shotFor(
    {
      lines,
      at: place,
      melted: true,
      none: true,
      ...(place === "table" ? {} : { column: place }),
      bright: { ...own, trainees: [who] },
    },
    numbers,
  );
};

export const FILM = filmOf<Shot>([
  ...MOMENTS.map(([name, moment]) => [name, shotFor(moment, NUMBERS)] as const),
  ["own", ownShot(OWN, NUMBERS)] as const,
]);
/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;
