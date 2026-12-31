/**
 * Three machines and a desk that decides for them: what each one has written, which
 * pasts of the desk agree with that, and which action is safe in all of these pasts.
 * The example is our own.
 */

/** The machines of one trip, each with its part. */
export const MACHINES = ["flight", "hotel", "car"] as const;
export type Machine = (typeof MACHINES)[number];

/** The last line that a machine has written. */
export type Line = "nothing" | "promised" | "commit" | "abort";
export type Lines = Readonly<Record<Machine, Line>>;

/** What the desk can have written: the three pasts. */
export const PASTS = ["nothing", "commit", "abort"] as const;
export type Past = (typeof PASTS)[number];

/** The two ways in which a trip can end. */
export const ENDS = ["commit", "abort"] as const;
export type End = (typeof ENDS)[number];

export const allHave = (line: Line): Lines => ({ flight: line, hotel: line, car: line });

/**
 * The end that the desk can still reach alone. With nothing written it can abort alone, but
 * it cannot commit alone: first it must ask all machines again.
 */
export const endOf = (past: Past): End => (past === "commit" ? "commit" : "abort");

/** True: the desk can have written this, and the machines still have these lines. */
export function agrees(past: Past, lines: Lines): boolean {
  const all = MACHINES.map((machine) => lines[machine]);
  return past === "commit"
    ? // The desk writes commit only after each promise.
      all.every((line) => line === "promised" || line === "commit")
    : // The desk can write abort at each moment before that, also after each promise. But
      // no machine can have commit then.
      all.every((line) => line !== "commit");
}

/** The action that is right in each past that agrees with the lines. None: the machines must wait. */
export function safeEnd(lines: Lines): End | null {
  const ends = PASTS.filter((past) => agrees(past, lines)).map(endOf);
  return ENDS.find((end) => ends.length > 0 && ends.every((one) => one === end)) ?? null;
}

/** One commit without a failure, in the order of time. */
export const EVENTS = [
  { who: "desk", says: "asks" },
  { who: "flight", says: "promises" },
  { who: "hotel", says: "promises" },
  { who: "car", says: "promises" },
  { who: "desk", says: "commit" },
  { who: "flight", says: "knows" },
  { who: "hotel", says: "knows" },
  { who: "car", says: "knows" },
] as const satisfies readonly {
  readonly who: Machine | "desk";
  readonly says: "asks" | "promises" | "commit" | "knows";
}[];

/** What the machines have written after so many events. */
export function linesAfter(count: number): Lines {
  const lines: Record<Machine, Line> = { ...allHave("nothing") };
  for (const { who, says } of EVENTS.slice(0, count)) {
    if (who !== "desk") {
      lines[who] = says === "promises" ? "promised" : "commit";
    }
  }
  return lines;
}

/** The numbers of events after which the machines must wait: from the first one to the last one. */
export const MUST_WAIT = EVENTS.map((_, i) => i + 1).filter(
  (count) => safeEnd(linesAfter(count)) === null,
);
