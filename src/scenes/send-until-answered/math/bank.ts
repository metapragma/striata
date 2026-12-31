/**
 * Two banks and a message between them. Ada's bank takes 10 from Ada and sends the message until an
 * answer comes. Bo's bank adds 10 for a message. If it has noted the number of the message, the next
 * one is a copy and adds nothing.
 *
 * Pure: no graphics, no DOM.
 */
export const PAYS = 10;
export const NUMBER = 7;
export const FIRST = { ada: 50, bo: 20 } as const;
/** Ada and Bo together. No payment changes it. */
export const TOGETHER = FIRST.ada + FIRST.bo;
/** So many copies can come in the last step. */
export const MOST_COPIES = 3;

/** Bo's bank: the money of Bo, and if it has noted the number. */
export interface Bank {
  readonly bo: number;
  readonly knows: boolean;
}
export const UNPAID: Bank = { bo: FIRST.bo, knows: false };

type Part = "money" | "number";
/** The ways to add 10 and to note 7. A step is there completely, or not at all. */
const STEPS = {
  "no number": [["money"]],
  "10 first": [["money"], ["number"]],
  "7 first": [["number"], ["money"]],
  "one step": [["money", "number"]],
} as const satisfies Record<string, readonly (readonly Part[])[]>;
export type Way = keyof typeof STEPS;
export const WAYS = Object.keys(STEPS) as readonly Way[];

/** A message comes to Bo's bank. `fails`: the bank fails directly before its last step. */
export function receive(bank: Bank, way: Way, fails = false): Bank {
  if (bank.knows) {
    return bank;
  }
  const steps: readonly (readonly Part[])[] = STEPS[way];
  const parts = steps.slice(0, fails ? -1 : steps.length).flat();
  return {
    bo: bank.bo + (parts.includes("money") ? PAYS : 0),
    knows: parts.includes("number"),
  };
}

/** What can happen to the first message. Ada's bank sees the same each time: no answer. */
export const PASTS = ["message lost", "bank failed", "answer lost"] as const;
export type Past = (typeof PASTS)[number];

/** Bo's bank after the first message and after some copies of it. */
export function bankAfter(past: Past, way: Way, copies: number): Bank {
  let bank = past === "message lost" ? UNPAID : receive(UNPAID, way, past === "bank failed");
  for (let copy = 0; copy < copies; copy++) {
    bank = receive(bank, way);
  }
  return bank;
}

/** Ada and Bo together, after Ada has paid. */
export const togetherWith = ({ bo }: Pick<Bank, "bo">): number => FIRST.ada - PAYS + bo;
