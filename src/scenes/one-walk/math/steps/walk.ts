/** Steps 2 to 5: the walk, first with one flight in the memory, and then with all flights of one id. */
import { countOf, linesOf, type NamedShot, NO_SHOT, withWords } from "../../../../math/shots/parts";
import type { Shot } from "../../../../math/shots/shot";
import type { Form } from "../form";
import { atRest, type Front, inPairs, linksOf, namesOf, PAIRS, rowsOf, walkShot } from "../stand";
import { IDS, KEYS } from "../tables";
import { endOfGroup, type Pair, readsOf, type Stop, walk } from "../walk";

const { left, right } = IDS;

/** The walk that holds one flight. At two equal ids, the right side moves on. */
export const SIMPLE = walk(left, right, "right");
/** The walk that keeps all flights with the same id. */
const WHOLE = walk(left, right, "keep");

/** The most readings that a row needs. */
const READS = Math.max(...Object.values(readsOf(left, right)).flat());

/** The pairs that a walk has found when it comes to this place. */
const foundBefore = (pairs: readonly Pair[], [i, j]: Pair): readonly Pair[] =>
  pairs.filter(([a, b]) => a < i || (a === i && b < j));

const frontAt = ({ at, sign }: Stop): Front => ({
  at,
  kept: at[1] + 1,
  found: foundBefore(SIMPLE.pairs, at),
  ...(sign === "=" ? { next: [at] } : { sign }),
});

/** The names of the shots of one stop. */
const stopName = (n: number): string => `stop ${n + 1}`;
const pairName = (n: number): string => `pair ${n + 1}`;

/** The first stop at which one id is smaller. The scene asks there which side moves on. */
export const ASKED = SIMPLE.stops.findIndex(({ sign }) => sign !== "=");

/** The first stop at the id that both tables have more than one time. The second try starts there. */
const RETRY = SIMPLE.stops.findIndex(
  ({ at: [i, j], sign }) => sign === "=" && left[i + 1] === left[i] && right[j + 1] === right[j],
);

/** The last stop of the whole walk: more than one row with this id on both sides. */
const REPEAT = WHOLE.stops.at(-1);
if (REPEAT === undefined) {
  throw new Error("The walk has no stop.");
}
const [I, J] = REPEAT.at;
/** The first row at the left after the group. */
const AFTER = endOfGroup(left, I);
export const GROUP = { id: left[I] ?? 0, left: AFTER - I, right: REPEAT.kept - J } as const;

export function walkSteps(form: Form): NamedShot[] {
  const shot = (front: Front): Shot => walkShot(form, front);
  const stops = SIMPLE.stops.flatMap((stop, n): NamedShot[] => {
    const front = frontAt(stop);
    const come: NamedShot = [stopName(n), shot(front)];
    return stop.sign === "="
      ? [come, [pairName(n), shot({ ...front, found: [...front.found, stop.at], next: [] })]]
      : [come];
  });
  const asked = SIMPLE.stops[ASKED];
  const later = asked === undefined ? NO_SHOT : shot(frontAt(asked));
  const reason: NamedShot = [
    "later",
    {
      ...later,
      rows: Object.fromEntries(
        Object.entries(later.rows).map(([key, own]) => [
          key,
          KEYS.right.indexOf(key) >= (asked?.at[1] ?? 0) ? { ...own, light: 1 } : own,
        ]),
      ),
    },
  ];

  /** The flights are at their end, and there is one more row at the left with the same id. */
  const end = right.length;
  const simple = { kept: end, found: SIMPLE.pairs };
  const retry = SIMPLE.stops[RETRY];
  const again = retry === undefined ? NO_SHOT : shot({ ...frontAt(retry), next: [] });
  const count = (pairs: number, tone: "text" | "answer" = "text") =>
    countOf(form.count, "pairs", pairs, [`of ${PAIRS.length} pairs`], { tone });

  /** Each row of the group at the left meets all flights in the memory. */
  const group = Array.from({ length: GROUP.left }, (_, n): NamedShot[] => {
    const at: Pair = [I + n, J];
    const front = { at, kept: REPEAT?.kept ?? 0, found: foundBefore(WHOLE.pairs, at) };
    const next = WHOLE.pairs.filter(([i]) => i === I + n);
    const lines = shot({ ...front, found: [...front.found, ...next] });
    return [
      [`group ${n + 1}`, shot({ ...front, next })],
      [`group ${n + 1}, lines`, lines],
    ];
  }).flat();
  const blocks = `${GROUP.left} times ${GROUP.right} rows`;
  const last = group.at(-1)?.[1] ?? NO_SHOT;
  const block = withWords(
    last,
    countOf(form.count, "group", GROUP.left * GROUP.right, [`pairs for id ${GROUP.id}:`, blocks]),
  );

  const over = shot({ at: [AFTER, end], kept: end, found: WHOLE.pairs });
  const rest = atRest(form);
  const all: Shot = {
    ...NO_SHOT,
    rows: rowsOf(form, rest, inPairs(PAIRS)),
    links: linksOf(PAIRS),
    words: namesOf(form, rest),
  };
  const found = withWords(all, count(WHOLE.pairs.length, "answer"));
  const reads = (note: readonly string[]): Shot =>
    withWords(all, countOf(form.count, "reads", READS, ["read per row"], { note }));
  const sorted = "If the tables are sorted";
  const { words, line } = form.count;
  return [
    ...stops.slice(0, stops.findIndex(([name]) => name === stopName(ASKED)) + 1),
    reason,
    ...stops.slice(stops.findIndex(([name]) => name === stopName(ASKED)) + 1),
    ["flights end", shot({ ...simple, at: [I, end] })],
    ["too late", withWords(shot({ ...simple, at: [I + 1, end] }), count(SIMPLE.pairs.length))],
    ["again", again],
    ...group,
    ["block", block],
    ["over", over],
    ["all pairs", found],
    ["one read", reads([])],
    ["price", reads([sorted])],
    ["limits", reads([sorted, "and the kept rows fit."])],
    [
      "only equal",
      withWords(
        all,
        linesOf("only word", ["A row with no id", "has no partner."], words, line, "text", "name"),
      ),
    ],
  ];
}
