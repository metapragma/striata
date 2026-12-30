/**
 * The pilots, the two rules that divide them among the machines, and the answer to
 * the one question of the scene: who must answer?
 *
 * The pilots are the ones of the scene "B-tree: cut the full page". The data is our
 * own.
 */

export const BASES = ["Kyiv", "Lima", "Oslo", "Rome"] as const;
export type Base = (typeof BASES)[number];

export interface Pilot {
  readonly id: number;
  readonly name: string;
  readonly base: Base;
}

const pilot = (id: number, name: string, base: Base): Pilot => ({ id, name, base });

/** In the order of their ids. */
export const PILOTS: readonly Pilot[] = [
  pilot(5, "Kim", "Oslo"),
  pilot(10, "Ada", "Oslo"),
  pilot(15, "Max", "Rome"),
  pilot(20, "Bo", "Lima"),
  pilot(25, "Jun", "Rome"),
  pilot(30, "Chen", "Lima"),
  pilot(35, "Hana", "Oslo"),
  pilot(40, "Dara", "Oslo"),
  pilot(45, "Lea", "Oslo"),
  pilot(50, "Eli", "Kyiv"),
  pilot(55, "Nia", "Lima"),
  pilot(60, "Finn", "Oslo"),
  pilot(70, "Gus", "Lima"),
  pilot(80, "Ivo", "Rome"),
];

/** The space between two ids on the line. */
export const ID_STEP = 5;
/**
 * The ids on the line. Each of them has a place on one machine. No pilot has the
 * ids 65 and 75, so two places are empty.
 */
export const IDS: readonly number[] = Array.from({ length: 16 }, (_, i) => (i + 1) * ID_STEP);

/** The machines, from left to right. */
export const MACHINES = [0, 1, 2, 3] as const;
export type Machine = (typeof MACHINES)[number];

/** The rule that says which machine has a row, by its id. */
export const RULES = ["ranges", "hash"] as const;
export type Rule = (typeof RULES)[number];

/** The last id of each machine, for the rule with ranges. The last machine has no end. */
const LAST_IDS: readonly number[] = [20, 40, 60];

const machineAt = (index: number): Machine => MACHINES[index] ?? 0;

export function machineOf(rule: Rule, id: number): Machine {
  return machineAt(
    rule === "hash" ? id % MACHINES.length : LAST_IDS.filter((last) => id > last).length,
  );
}

/** The rule of one machine, in words. */
export function ruleWords(rule: Rule, machine: Machine): string {
  if (rule === "hash") {
    return `remainder ${machine}`;
  }
  const [first, last] = [(LAST_IDS[machine - 1] ?? 0) + 1, LAST_IDS[machine]];
  return last === undefined ? `from ${first}` : `${first} to ${last}`;
}

/** The second list has one row for each base. It is divided by the base: one row on each machine. */
export const listMachineOf = (base: Base): Machine => machineAt(BASES.indexOf(base));

/** The question of a person: the pilots with some ids, or the pilots with one base. */
export type Question =
  | { readonly by: "id"; readonly from: number; readonly to: number }
  | { readonly by: "base"; readonly base: Base };

/** Who must answer a question. */
export interface Asked {
  /** The ids of the rows that answer it. */
  readonly found: readonly number[];
  /** The machines that are asked first. */
  readonly first: readonly Machine[];
  /** The machines that are asked after that, because the list has named an id on them. */
  readonly second: readonly Machine[];
  /** All of them. A machine that is asked two times counts one time. */
  readonly all: readonly Machine[];
}

const among = (machines: readonly Machine[]): readonly Machine[] =>
  MACHINES.filter((machine) => machines.includes(machine));

/**
 * A machine is asked if the rule permits that it has a row of the answer. Nobody
 * knows before if such a row is there. So each id of a window counts, also an id
 * that no pilot has.
 */
export function ask(
  rule: Rule,
  hasList: boolean,
  question: Question,
  pilots: readonly Pilot[] = PILOTS,
): Asked {
  const on = (ids: readonly number[]) => among(ids.map((id) => machineOf(rule, id)));
  if (question.by === "id") {
    const { from, to } = question;
    const possible = Array.from({ length: to - from + 1 }, (_, i) => from + i);
    const first = on(possible);
    const found = pilots.filter(({ id }) => id >= from && id <= to).map(({ id }) => id);
    return { found, first, second: [], all: first };
  }
  const found = pilots.filter(({ base }) => base === question.base).map(({ id }) => id);
  if (!hasList) {
    return { found, first: MACHINES, second: [], all: MACHINES };
  }
  const [first, second] = [[listMachineOf(question.base)], on(found)];
  return { found, first, second, all: among([...first, ...second]) };
}

/** A pilot moves to another base. */
export const MOVE = { id: 20, to: "Rome" } as const satisfies { id: number; to: Base };
export const AFTER_MOVE: readonly Pilot[] = PILOTS.map((one) =>
  one.id === MOVE.id ? { ...one, base: MOVE.to } : one,
);

/** The machines that a move changes: the one with the row, and the ones with the two bases in the list. */
export function changedBy(rule: Rule, hasList: boolean): readonly Machine[] {
  const before = PILOTS.find(({ id }) => id === MOVE.id)?.base ?? MOVE.to;
  return among([
    machineOf(rule, MOVE.id),
    ...(hasList ? [listMachineOf(before), listMachineOf(MOVE.to)] : []),
  ]);
}
