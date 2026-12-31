/**
 * Five machines in a row with one fact, a cut of the network, and the two rules that a
 * system can follow while the network is cut. The data is our own.
 */

/** The machines, from left to right. Each one has one copy. */
export const MACHINES = [0, 1, 2, 3, 4] as const;
export type Machine = (typeof MACHINES)[number];

/** The base of one pilot: before the write, after it, and after a write on the other side. */
export const VALUES = ["Oslo", "Rome", "Kyiv"] as const;
export type Value = (typeof VALUES)[number];
export const [OLD, NEW, OTHER] = VALUES;

/** What each machine has. */
export type State = Readonly<Record<Machine, Value>>;

export const everywhere = (value: Value): State => ({
  0: value,
  1: value,
  2: value,
  3: value,
  4: value,
});
export const afterWrite = (state: State, side: readonly Machine[], value: Value): State => ({
  ...state,
  ...Object.fromEntries(side.map((machine) => [machine, value])),
});

/** The connections between two neighbours. The number is the count of machines at the left. */
export const CUTS = [1, 2, 3, 4] as const;
/** Where the network is cut. 0: it is not cut. */
export type Cut = 0 | (typeof CUTS)[number];

/** The machines that this machine can reach, and itself. */
export const sideOf = (cut: Cut, machine: Machine): readonly Machine[] =>
  MACHINES.filter((other) => cut === 0 || other < cut === machine < cut);

export const isMajority = (side: readonly Machine[]): boolean => 2 * side.length > MACHINES.length;

/** During a cut: each side goes on, or only a side with more than half of the machines. */
export const RULES = ["each side", "majority"] as const;
export type Rule = (typeof RULES)[number];

const goesOn = (rule: Rule, side: readonly Machine[]): boolean =>
  rule === "each side" || isMajority(side);

/** The first machine gets the new value, after the network was cut. */
const WRITER = MACHINES[0];

/** What the machines have after the write, and the last value that was accepted. */
export interface Written {
  readonly isDone: boolean;
  /** The machines that the write can reach. */
  readonly side: readonly Machine[];
  readonly state: State;
  readonly newest: Value;
}
export function writeWith(cut: Cut, rule: Rule): Written {
  const side = sideOf(cut, WRITER);
  const isDone = goesOn(rule, side);
  const before = everywhere(OLD);
  return {
    isDone,
    side,
    state: isDone ? afterWrite(before, side, NEW) : before,
    newest: isDone ? NEW : OLD,
  };
}

/** What the machine says to a reader after that write. Null: it gives no answer. */
export const answerOf = (cut: Cut, rule: Rule, machine: Machine): Value | null =>
  goesOn(rule, sideOf(cut, machine)) ? writeWith(cut, rule).state[machine] : null;

/** What a side can say when it does not know if there was a write. */
export type Say = Value | "no answer";
export type Verdict = "newest" | "old" | "wrong" | "no help";
/** What this answer is worth, if this is the newest value. The old value was the newest one before the write. */
export function verdictOn(say: Say, newest: Value): Verdict {
  if (say === "no answer") {
    return "no help";
  }
  if (say === newest) {
    return "newest";
  }
  return say === OLD ? "old" : "wrong";
}
