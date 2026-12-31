/**
 * Ada looks at the table, and goes to the bench to sleep if there is no bread. Ben comes one
 * time: at one moment, Ben puts bread on the table and wakes who is on the bench. The times are
 * minutes on the clock.
 */

/** Ada looks at the table, and sleeps on the bench. */
export const LOOK = 3;
export const SLEEP = 5;
/** From the bench back to the table. */
const BACK = 1;
/** Ada takes the lock this much before each look, and gives it back this much after the last one. */
const LOCKS = 0.35;
/** If Ben waits for the lock, Ben comes this much after Ada gives it back. */
const ENTERS = 0.5;

/** The three days: Ben comes before the look, between the look and the sleep, or after the start of the sleep. */
export const [BEFORE, BETWEEN, AFTER] = [2, 4, 6] as const;
/** The times at which Ben can come in the last step. */
export const STARTS: readonly number[] = [BEFORE, BETWEEN, AFTER];

/** `lock`: Ada holds a lock from the look to the start of the sleep. `note`: Ben leaves a note on an empty bench. */
export type Repair = "none" | "lock" | "note";
export const REPAIRS: readonly Repair[] = ["none", "lock", "note"];

/** A part of the time. The end is null if it does not end. */
export interface Span {
  readonly from: number;
  readonly to: number | null;
}

export interface Visit {
  /** When Ben wants to come, and when Ben comes. */
  readonly ben: { readonly wants: number; readonly comes: number };
  /** The looks of Ada at the table. The last one finds bread, if Ada eats. */
  readonly looks: readonly number[];
  readonly sleep: Span | null;
  /** The parts of the time in which Ada has the lock. */
  readonly locks: readonly Span[];
  /** The note of Ben on the bench. */
  readonly note: Span | null;
  /** Ben found nobody on the bench. */
  readonly nobody: boolean;
  readonly eats: boolean;
}

/** If both people do something at the same moment, Ada is first. */
export function visitOf(wants: number, repair: Repair): Visit {
  const hasLock = repair === "lock";
  const comes = hasLock && wants >= LOOK - LOCKS && wants < SLEEP ? SLEEP + ENTERS : wants;
  const nobody = comes < SLEEP;
  /** A lock ends at the start of the sleep, and it starts again before the next look. */
  const locksOf = (looks: readonly number[]): readonly Span[] =>
    looks.map((look, i) => ({
      from: look - LOCKS,
      to: i === looks.length - 1 && comes < look ? look + LOCKS : SLEEP,
    }));
  const visit = (more: Pick<Visit, "looks" | "sleep" | "note" | "eats">): Visit => ({
    ben: { wants, comes },
    nobody,
    locks: hasLock ? locksOf(more.looks) : [],
    ...more,
  });

  if (comes < LOOK) {
    const note = repair === "note" ? { from: comes, to: null } : null;
    return visit({ looks: [LOOK], sleep: null, note, eats: true });
  }
  if (!nobody) {
    const sleep = { from: SLEEP, to: comes };
    return visit({ looks: [LOOK, comes + BACK], sleep, note: null, eats: true });
  }
  return repair === "note"
    ? visit({
        looks: [LOOK, SLEEP + BACK],
        sleep: null,
        note: { from: comes, to: SLEEP },
        eats: true,
      })
    : visit({ looks: [LOOK], sleep: { from: SLEEP, to: null }, note: null, eats: false });
}

/** What Ada does: the states in order, each with its start. Before the first look, Ada is not there yet. */
export type State = "awake" | "asleep" | "eats";
export function statesOf({ looks, sleep, eats }: Visit): readonly (readonly [State, number])[] {
  const last = looks.at(-1) ?? LOOK;
  return [
    ...(looks.length > 1 || !eats ? [["awake", LOOK] as const] : []),
    ...(sleep === null ? [] : [["asleep", sleep.from] as const]),
    ...(sleep === null || sleep.to === null ? [] : [["awake", sleep.to] as const]),
    ...(eats ? [["eats", last] as const] : []),
  ];
}
