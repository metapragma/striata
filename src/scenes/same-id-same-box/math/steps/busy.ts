/** Step 5: the boxes are machines, and one id has many rows. */
import type { RowOf } from "../../../../math/shots/draw";
import { ALL, countOf, type NamedShot, row, withWords, word } from "../../../../math/shots/parts";
import type { Parts, RowPart, Shot, WordPart } from "../../../../math/shots/shot";
import type { Form } from "../form";
import { RULE_WORDS, sizesOf } from "../rules";
import {
  flightsIn,
  inBoxes,
  keysIn,
  placeInBox,
  rowsAt,
  SAME,
  type Stand,
  standBy,
  withId,
} from "../stand";
import { BUSY, FLIGHT_KEYS, FLIGHTS, keysWith, PILOTS, pilotKey } from "../tables";

const RANGES = standBy({ pilots: "range", flights: "range" });
const PIECE = keysWith(FLIGHT_KEYS, BUSY);
const HALF = PIECE.length / 2;
/** The place of the busy pilot in the table. */
const BUSY_PILOT = PILOTS.findIndex(({ id }) => id === BUSY);

/** The machine of the busy pilot, and its count of flights. */
export function busyMachine({ pilots, flights }: Stand) {
  const machine = pilots[BUSY_PILOT] ?? 0;
  return { machine, flights: sizesOf(flights)[machine] ?? 0 };
}

/** The machine that gets a copy of the busy pilot, and the second half of the flights. */
const OTHER = busyMachine(RANGES).machine + 1;
/** Half of the piece on each of two machines. This is no function of the id any more. */
export const SHARED: Stand = {
  ...RANGES,
  flights: RANGES.flights.map((machine, j) =>
    PIECE.slice(HALF).includes(FLIGHT_KEYS[j] ?? "") ? OTHER : machine,
  ),
};
const COPY = "copy of the busy pilot";
/** The words of the copy. */
export const COPY_ROW: readonly [string, RowOf] = [
  COPY,
  { side: "left", words: { ...PILOTS[BUSY_PILOT] } },
];

/** A part of the piece: from the first of these rows to the last one, with words in the middle of its height. */
interface Block {
  readonly machine: number;
  readonly keys: readonly string[];
}

function blockWords(form: Form, stand: Stand, { machine, keys }: Block): Parts<WordPart> {
  const [x, y] = placeInBox(form, stand, "flights", machine, (keys.length - 1) / 2);
  const [id, sum] = form.look.right.columns;
  return id === undefined || sum === undefined
    ? {}
    : {
        [`${keys} id`]: word(
          { at: [x + id.x, y + id.down], size: id.size },
          `${BUSY}`,
          "dark",
          "count",
        ),
        [`${keys} sum`]: word(
          { at: [x + sum.x, y + sum.down], size: sum.size },
          flightsIn(keys.length),
          "dark",
          "value",
        ),
      };
}

/** The flights of the busy pilot are one or two solid pieces, and only this pilot is bright. */
function withBlocks(form: Form, shot: Shot, stand: Stand, blocks: readonly Block[]): Shot {
  const rows = rowsAt(form, { stand, put: ALL, lit: withId(BUSY) });
  const melted = blocks.flatMap(({ keys }) =>
    keys.flatMap((key, i): [string, RowPart][] => {
      const own = rows[key];
      return own === undefined
        ? []
        : [[key, { ...own, up: i > 0 ? 1 : 0, down: i < keys.length - 1 ? 1 : 0, words: 0 }]];
    }),
  );
  return withWords(
    { ...shot, rows: { ...rows, ...Object.fromEntries(melted) } },
    ...blocks.map((block) => blockWords(form, stand, block)),
  );
}

export function busySteps(form: Form): NamedShot[] {
  const machines = inBoxes(form, SAME, { name: "machine" });
  const load = (stand: Stand, note: readonly string[] = []): Parts<WordPart> => {
    const { machine, flights } = busyMachine(stand);
    const words = [`of ${FLIGHTS.length} flights`, `on machine ${machine}`];
    return countOf(form.count, "busy", flights, words, { note });
  };
  const whole = (stand: Stand): readonly Block[] => [
    { machine: busyMachine(stand).machine, keys: PIECE },
  ];
  const byRange = inBoxes(form, RANGES, { name: "machine", rule: RULE_WORDS.range });
  const moved = withWords(withBlocks(form, byRange, RANGES, whole(RANGES)), load(RANGES));
  const never = withWords(
    moved,
    load(RANGES, [`At best, the ${PIECE.length} flights`, "have a machine alone."]),
  );
  // The copy waits on the row of the pilot, with the same words. Then it goes to the other machine.
  const pilot = moved.rows[pilotKey(BUSY_PILOT)];
  const waits: Parts<RowPart> = pilot === undefined ? {} : { [COPY]: pilot };
  const copy = row(
    placeInBox(form, SHARED, "pilots", OTHER, sizesOf(SHARED.pilots)[OTHER] ?? 0),
    1,
  );
  const cut = withWords(
    withBlocks(form, inBoxes(form, SHARED, { name: "machine", rule: "" }), SHARED, [
      { machine: busyMachine(SHARED).machine, keys: PIECE.slice(0, HALF) },
      { machine: OTHER, keys: PIECE.slice(HALF) },
    ]),
    countOf(form.count, "shared", busyMachine(SHARED).flights, [
      `of ${FLIGHTS.length} flights`,
      "on each machine",
    ]),
  );
  const stays = withId(BUSY);
  const turn = [0.25, 0.75] as const;
  return [
    ["machines", machines],
    ["busy", withWords(machines, load(SAME))],
    ["piece", withWords(withBlocks(form, machines, SAME, whole(SAME)), load(SAME))],
    [
      "other rule",
      {
        ...moved,
        // The other rows go out and come back at their new place. Between that, the piece moves.
        jumps: (key) => !stays(key),
        below: stays,
        turns: Object.fromEntries(
          [...Object.keys(moved.rows).filter(stays), `${PIECE} id`, `${PIECE} sum`].map((key) => [
            key,
            turn,
          ]),
        ),
      },
    ],
    ["never", { ...never, rows: { ...never.rows, ...waits } }],
    [
      "copies",
      {
        ...cut,
        rows: { ...cut.rows, [COPY]: copy },
        // The copy goes over the rows on its way. The piece crosses the other flights of its
        // machine. So they go out first, and come back at their new place.
        turns: { [COPY]: [0, 1], ...Object.fromEntries(PIECE.map((key) => [key, [0.3, 1]])) },
        below: (key) => key !== COPY,
        jumps: (key) =>
          !stays(key) && keysIn(RANGES, "flights", busyMachine(RANGES).machine).includes(key),
      },
    ],
  ];
}
