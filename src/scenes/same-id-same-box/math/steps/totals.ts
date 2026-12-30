/** Step 6: for a count, each machine first adds up its own rows. Then only the totals travel. */
import type { RowOf } from "../../../../math/shots/draw";
import { countOf, type NamedShot, row, withWords } from "../../../../math/shots/parts";
import {
  inTurn,
  type Parts,
  type RowPart,
  type Shot,
  type Turn,
} from "../../../../math/shots/shot";
import type { Form } from "../form";
import { boxesBy, RULES, type Total, totalsIn } from "../rules";
import {
  boxNumbers,
  DEALT,
  flightsIn,
  inBoxes,
  namesOf,
  placeInBox,
  REMAINDER,
  ruleWord,
  totalNames,
} from "../stand";
import { BUSY, FLIGHT_KEYS, FLIGHTS, isPilot } from "../tables";

/** What each machine adds up from its own rows, before a row travels. */
const OWN = totalsIn(FLIGHTS, boxesBy(RULES.turn, FLIGHTS));
/** What each machine has at the end: each id is on one machine. */
const SUMS = totalsIn(FLIGHTS, boxesBy(RULES.rest, FLIGHTS));

const ownKey = ({ id, box }: Total): string => `own total ${id} on ${box}`;
const sumKey = (id: number, count: number): string => `sum ${id} is ${count}`;

const ofBusy = OWN.filter(({ id }) => id === BUSY);
const others = OWN.filter(({ id }) => id !== BUSY);
/** The totals that travel for the busy id. */
export const TOTALS_OF_BUSY = ofBusy.length;

/** The first total of each other id, and the later ones: they come to a sum that is there. */
const isFirst = (own: Total): boolean => OWN.find(({ id }) => id === own.id) === own;
const firsts = others.filter(isFirst);
const later = others.filter((own) => !isFirst(own));

/** The sums of one id, from its second total on: each one is a row of the picture. */
function sumsOf(id: number): readonly { readonly key: string; readonly count: number }[] {
  let count = 0;
  return OWN.filter((own) => own.id === id)
    .map((own) => {
      count += own.count;
      return { key: sumKey(id, count), count };
    })
    .slice(1);
}

/** The rows of the picture for the totals and the sums of one id. */
const rowsOf = (id: number, rows: Parts<RowPart>): Parts<RowPart> =>
  Object.fromEntries(
    Object.entries(rows).filter(([key]) =>
      [
        ...OWN.filter((own) => own.id === id).map(ownKey),
        ...sumsOf(id).map((sum) => sum.key),
      ].includes(key),
    ),
  );

/** The words of all totals and of all sums. */
export const TOTAL_ROWS: readonly (readonly [string, RowOf])[] = [
  ...OWN.map((own) => [ownKey(own), own] as const),
  ...SUMS.flatMap(({ id }) => sumsOf(id).map(({ key, count }) => [key, { id, count }] as const)),
].map(([key, { id, count }]) => [key, { side: "right", words: { id, code: flightsIn(count) } }]);

export function totalSteps(form: Form): NamedShot[] {
  const dealt = inBoxes(form, DEALT);
  const numbers = boxNumbers(form, DEALT, { name: "machine" });
  const flies = namesOf(form, "flights", "boxes");
  const onlyIds = Object.fromEntries(
    Object.entries(flies).filter(([key]) => ["name right", "head right id"].includes(key)),
  );
  const spread: Shot = {
    ...dealt,
    rows: Object.fromEntries(Object.entries(dealt.rows).filter(([key]) => !isPilot(key))),
    words: { ...flies, ...numbers },
    jumps: () => true,
  };

  /** The own totals of a machine stand where its rows were. The sums stand at the left. */
  const slotOf = (list: readonly Total[], total: Total): number =>
    list.filter(({ box }) => box === total.box).indexOf(total);
  const before = (own: Total): RowPart =>
    row(placeInBox(form, DEALT, "flights", own.box, slotOf(OWN, own)), 1);
  const sumPlace = (id: number): RowPart => {
    const total = SUMS.find((sum) => sum.id === id);
    if (total === undefined) {
      throw new Error(`There is no sum for the id ${id}.`);
    }
    return row(placeInBox(form, DEALT, "pilots", total.box, slotOf(SUMS, total)), 1);
  };
  /**
   * These totals are at their sum. A new total covers the one before it. Then the
   * new sum comes in its place, if the sums are `done`.
   */
  const rowsWith = (arrived: readonly Total[], done: boolean): Parts<RowPart> => ({
    ...Object.fromEntries(
      OWN.map((own): [string, RowPart] => {
        const same = arrived.filter(({ id }) => id === own.id);
        const shows = same.at(-1) === own && (!done || same.length === 1);
        return [
          ownKey(own),
          same.includes(own) ? { ...sumPlace(own.id), words: shows ? 1 : 0 } : before(own),
        ];
      }),
    ),
    ...Object.fromEntries(
      SUMS.flatMap(({ id }) => {
        const count = arrived.filter((own) => own.id === id).length - (done ? 1 : 2);
        return sumsOf(id)
          .slice(0, Math.max(0, count))
          .map(({ key }, i): [string, RowPart] => [
            key,
            { ...sumPlace(id), words: done && i === count - 1 ? 1 : 0 },
          ]);
      }),
    ),
  });
  const melted = OWN.flatMap((own) =>
    FLIGHTS.flatMap(({ id }, j): [string, RowPart][] =>
      id === own.id && RULES.turn(id, j) === own.box
        ? [[FLIGHT_KEYS[j] ?? "", { ...before(own), words: 0 }]]
        : [],
    ),
  );
  const own = {
    ...spread,
    jumps: () => false,
    rows: { ...Object.fromEntries(melted), ...rowsWith([], true) },
    words: { ...onlyIds, ...numbers },
  };
  /** The totals go to the machine that the id gives them. */
  const names = { ...own.words, ...totalNames(form), ...ruleWord(form, REMAINDER) };
  const shot = (arrived: readonly Total[], done: boolean): Shot => ({
    ...own,
    rows: rowsWith(arrived, done),
    words: names,
  });
  /** The number comes when the totals of the busy id have met. */
  const limit = countOf(form.count, "totals", TOTALS_OF_BUSY, [
    `totals for id ${BUSY},`,
    "1 per machine",
  ]);
  /** The words that a new total covers go when it is there. */
  const covered = (arrived: readonly Total[]): Record<string, Turn> =>
    Object.fromEntries(Object.keys(rowsWith(arrived, true)).map((key) => [key, [0.6, 0.9] as const]));
  const come = ofBusy.flatMap((total, i): NamedShot[] => {
    const arrived = ofBusy.slice(0, i + 1);
    const turns = { ...covered(arrived.slice(0, -1)), [ownKey(total)]: [0, 0.9] as const };
    return [
      [`total ${i + 1}`, { ...shot(arrived, false), turns }],
      [`sum ${i + 1}`, shot(arrived, true)],
    ];
  });
  return [
    ["spread", spread],
    ["own totals", own],
    ["own totals, alone", { ...own, rows: rowsWith([], true), words: names }],
    ...come,
    [
      "first totals",
      {
        ...withWords(shot([...ofBusy, ...firsts], true), limit),
        turns: inTurn(firsts.map(ownKey)),
      },
    ],
    [
      "later totals",
      {
        ...withWords(shot(OWN, false), limit),
        rows: { ...rowsWith(OWN, false), ...rowsOf(BUSY, rowsWith(OWN, true)) },
        turns: { ...covered(firsts), ...inTurn(later.map(ownKey), [0, 0.9]) },
      },
    ],
    [
      "all totals",
      {
        ...shot(OWN, true),
        words: Object.fromEntries(
          Object.entries({ ...names, ...limit }).filter(([key]) => !(key in onlyIds)),
        ),
      },
    ],
  ];
}
