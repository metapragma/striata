/**
 * The teachers, their lessons, and the two rules. A teacher has one base. A
 * trainee has at most one teacher at each base. The data is our own.
 */

export interface Teacher {
  readonly teacher: string;
  readonly base: string;
}

export interface Lesson {
  readonly teacher: string;
  readonly trainee: string;
}

export const TEACHERS: readonly Teacher[] = [
  { teacher: "Ada", base: "Oslo" },
  { teacher: "Bo", base: "Lima" },
  { teacher: "Dara", base: "Oslo" },
];

/** One row of the table for each lesson. The rows of a teacher stand beside each other. */
export const LESSONS: readonly Lesson[] = [
  { teacher: "Ada", trainee: "Finn" },
  { teacher: "Bo", trainee: "Finn" },
  { teacher: "Bo", trainee: "Gil" },
  { teacher: "Dara", trainee: "Gil" },
];

/** The new lesson that breaks the second rule. */
export const NEW_LESSON: Lesson = { teacher: "Dara", trainee: "Finn" };
export const ALL_LESSONS: readonly Lesson[] = [...LESSONS, NEW_LESSON];
/** The place of the new lesson, below the others. */
export const NEW = LESSONS.length;

/** The teacher who changes the base in only one row of the one table, the row, and the new base. */
export const MOVE = { teacher: 1, row: 2, base: "Kyiv" } as const;

/** The changes that the person can make: the new base of each teacher. */
export const MOVES: readonly string[] = ["Lima", "Oslo", "Kyiv"];

/** For each lesson, the place of its teacher in the list of the teachers. */
export const teacherOf = ({ teacher }: Lesson): number =>
  TEACHERS.findIndex((other) => other.teacher === teacher);

/** The rows of a teacher in the one table. */
export const ROWS_OF: readonly (readonly number[])[] = TEACHERS.map(({ teacher }) =>
  [...LESSONS.keys()].filter((j) => LESSONS[j]?.teacher === teacher),
);

/** A trainee who has more than one teacher at a base: the second rule is broken. */
export interface Broken {
  readonly trainee: string;
  readonly base: string;
  /** The lessons, as places in the list. */
  readonly rows: readonly number[];
}

/** Looks up the base of each lesson, and finds each trainee with two teachers at one base. */
export function brokenIn(
  teachers: readonly Teacher[],
  lessons: readonly Lesson[],
): readonly Broken[] {
  const found = lessons.map((lesson, row) => ({
    trainee: lesson.trainee,
    base: teachers[teacherOf(lesson)]?.base ?? "",
    row,
  }));
  return found.flatMap(({ trainee, base, row }, i) => {
    const same = found.filter((other) => other.trainee === trainee && other.base === base);
    return same.length > 1 && same[0]?.row === row && i === row
      ? [{ trainee, base, rows: same.map((other) => other.row) }]
      : [];
  });
}

/** The teachers after the change of the person. */
export const afterMove = (index: number): readonly Teacher[] =>
  TEACHERS.map((teacher, i) => (i === index ? { ...teacher, base: MOVES[i] ?? "" } : teacher));
