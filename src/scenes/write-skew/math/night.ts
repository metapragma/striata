/**
 * A house has a north door and a south door. Each door is one row with a number of guards, and
 * there is one rule about both rows. Ada can send one guard of the north door home, and Ben one
 * of the south door. Both look at the same time. Then Ada writes, and after that Ben.
 */

/** The rule: at least this many guards in all. */
export const RULE = 3;
/** Each door has from 0 to this many guards. */
export const MOST = 3;

export type Door = "north" | "south";
export const DOORS: readonly Door[] = ["north", "south"];
export type Guards = Readonly<Record<Door, number>>;

export const sumOf = ({ north, south }: Guards): number => north + south;
export const keeps = (guards: Guards): boolean => sumOf(guards) >= RULE;

/** All pairs of numbers, and the ones that keep the rule. The person can start at one of these. */
export const PLACES: readonly Guards[] = Array.from({ length: (MOST + 1) ** 2 }, (_, i) => ({
  north: i % (MOST + 1),
  south: Math.floor(i / (MOST + 1)),
}));
export const STARTS: readonly Guards[] = PLACES.filter(keeps);
export const isSame = (a: Guards, b: Guards): boolean => DOORS.every((door) => a[door] === b[door]);
/** The start of the story. */
export const FIRST: Guards = { north: 2, south: 2 };

/** What a write checks. `own`: only the row that it changes. `read`: all rows that the person has read. */
export type Check = "own" | "read";
export const CHECKS: readonly Check[] = ["own", "read"];
/** The rows that the check of Ben compares with the rows that Ben saw. */
export const rowsIn = (check: Check): readonly Door[] => (check === "own" ? ["south"] : DOORS);

/**
 * One guard less at a door. Null: the rule does not allow it. A door never gets less than 0: if
 * nobody is at one door, at most `MOST` are at the other one, and then nobody may go.
 */
export function oneLess(guards: Guards, door: Door): Guards | null {
  const after = { ...guards, [door]: guards[door] - 1 };
  return keeps(after) ? after : null;
}

export interface Night {
  readonly start: Guards;
  /** Ada sends one home. */
  readonly ada: boolean;
  /** After the write of Ada. */
  readonly middle: Guards;
  /** The check refuses the write of Ben, and Ben looks again. */
  readonly refused: boolean;
  /** What Ben saw at the last look before the end. */
  readonly saw: Guards;
  /** Ben sends one home. */
  readonly ben: boolean;
  readonly end: Guards;
}

export function nightOf(start: Guards, check: Check): Night {
  const middle = oneLess(start, "north") ?? start;
  // Ada has changed something only if 4 or more were there. So Ben also wants to send one home.
  const refused = rowsIn(check).some((door) => start[door] !== middle[door]);
  const saw = refused ? middle : start;
  const ben = oneLess(saw, "south") !== null;
  return {
    start,
    ada: middle !== start,
    middle,
    refused,
    saw,
    ben,
    // Ben writes only the own row. The other row stays as Ada has left it.
    end: ben ? { ...middle, south: saw.south - 1 } : middle,
  };
}
