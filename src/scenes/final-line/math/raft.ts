/**
 * Five machines with one list each, the rule for a vote, and the rule that says when a
 * line is final. The data is our own.
 */

export const MACHINES = ["A", "B", "C", "D", "E"] as const;
export type Machine = (typeof MACHINES)[number];

/** A line of the list: a pilot, and the number of the leader that wrote it. */
export interface Line {
  readonly pilot: string;
  readonly by: number;
}
export const LINES = {
  ada: { pilot: "Ada", by: 1 },
  eli: { pilot: "Eli", by: 1 },
  lea: { pilot: "Lea", by: 1 },
  max: { pilot: "Max", by: 1 },
  bo: { pilot: "Bo", by: 2 },
  /** The case of an old line: these two are from later leaders. */
  sam: { pilot: "Sam", by: 3 },
  kim: { pilot: "Kim", by: 4 },
} as const satisfies Record<string, Line>;
export type LineId = keyof typeof LINES;
export const LINE_IDS = Object.keys(LINES) as readonly LineId[];

export type List = readonly LineId[];
export type Lists = Readonly<Record<Machine, List>>;

export const MAJORITY = Math.floor(MACHINES.length / 2) + 1;

const lastNumber = (list: List): number => {
  const last = list.at(-1);
  return last === undefined ? 0 : LINES[last].by;
};

/** Why a machine refuses its vote: its own last line has a larger number, or its list is longer. */
export type Vote =
  | { readonly is: "yes" }
  | { readonly is: "newer"; readonly own: number; readonly other: number }
  | { readonly is: "longer" };

/** A machine does not vote for a list that is behind its own. */
export function voteOf(own: List, other: List): Vote {
  const [mine, theirs] = [lastNumber(own), lastNumber(other)];
  if (mine > theirs) {
    return { is: "newer", own: mine, other: theirs };
  }
  return mine === theirs && own.length > other.length ? { is: "longer" } : { is: "yes" };
}

/** The votes for a machine. A lost machine does not vote, and a machine votes for itself. */
export function votesFor(
  lists: Lists,
  lost: readonly Machine[],
  asks: Machine,
): Readonly<Partial<Record<Machine, Vote>>> {
  return Object.fromEntries(
    MACHINES.filter((machine) => !lost.includes(machine)).map((machine) => [
      machine,
      voteOf(lists[machine], lists[asks]),
    ]),
  );
}
export const countOf = (votes: Readonly<Partial<Record<Machine, Vote>>>): number =>
  Object.values(votes).filter(({ is }) => is === "yes").length;

/** The last place of a leader's list that is final: more than half have its own line there. */
export function finalPlaces(lists: Lists, leader: Machine, number: number): number {
  const list = lists[leader];
  const has = (machine: Machine, place: number): boolean =>
    list.slice(0, place).every((line, i) => lists[machine][i] === line);
  const places = list
    .map((line, i) => ({ place: i + 1, by: LINES[line].by }))
    .filter(
      ({ place, by }) =>
        by === number && MACHINES.filter((machine) => has(machine, place)).length >= MAJORITY,
    );
  // A final line makes all lines before it final.
  return places.at(-1)?.place ?? 0;
}

/** The last step: who wrote Bo, and on how many machines it is. A is the leader, and then it is lost. */
export const WRITERS = ["this leader", "an older leader"] as const;
export type Writer = (typeof WRITERS)[number];
/** A has this number, and it writes Bo itself with the number 2, or it finds Bo from before. */
export const NUMBER_OF_A = { "this leader": 2, "an older leader": 4 } as const satisfies Record<
  Writer,
  number
>;
export function listsWith(copies: number, writer: Writer): Lists {
  const listOf = (machine: Machine): List => {
    if (MACHINES.indexOf(machine) < copies) {
      return ["ada", "bo"];
    }
    if (machine !== "E") {
      return ["ada"];
    }
    return writer === "this leader" ? ["ada", "eli", "lea", "max"] : ["ada", "sam"];
  };
  return {
    A: listOf("A"),
    B: listOf("B"),
    C: listOf("C"),
    D: listOf("D"),
    E: listOf("E"),
  };
}
