/** Step 5: the boxes are machines, and one id has many rows. */
import type { Parts, RowPart, Shot, WordPart } from "../../../../math/shots/shot";
import type { Form } from "../form";
import {
  ALL,
  boxesOf,
  countOf,
  flightsIn,
  inBoxes,
  keysIn,
  type NamedShot,
  placeInBox,
  type Rules,
  rowsAt,
  SAME,
  withId,
  withWords,
  word,
} from "../stand";
import { BUSY, FLIGHT_KEYS, FLIGHTS, keysWith, PILOTS } from "../tables";

const RANGES: Rules = { pilots: "range", flights: "range" };
const PIECE = keysWith(FLIGHT_KEYS, BUSY);

/** The machine of the busy pilot, and its count of flights. */
export function busyMachine(rules: Rules): { readonly machine: number; readonly flights: number } {
  const machine = boxesOf(rules).pilots[PILOTS.findIndex(({ id }) => id === BUSY)] ?? 0;
  return { machine, flights: keysIn(rules, "flights", machine).length };
}

/** The words of the piece: they stand in the middle of its height. */
function pieceWords(form: Form, rules: Rules): Parts<WordPart> {
  const { machine } = busyMachine(rules);
  const [x, y] = placeInBox(form, rules, "flights", machine, (PIECE.length - 1) / 2);
  const [id, sum] = form.look.right.columns;
  return id === undefined || sum === undefined
    ? {}
    : {
        "piece id": word(
          { at: [x + id.x, y + id.down], size: id.size },
          `${BUSY}`,
          "dark",
          "count",
        ),
        "piece sum": word(
          { at: [x + sum.x, y + sum.down], size: sum.size },
          flightsIn(PIECE.length),
          "dark",
          "value",
        ),
      };
}

/** The flights of the busy pilot are one piece, and only this pilot is bright. */
function withPiece(form: Form, shot: Shot, rules: Rules): Shot {
  const rows = rowsAt(form, { rules, put: ALL, lit: withId(BUSY) });
  const melted = PIECE.flatMap((key, i): [string, RowPart][] => {
    const own = rows[key];
    return own === undefined
      ? []
      : [[key, { ...own, up: i > 0 ? 1 : 0, down: i < PIECE.length - 1 ? 1 : 0, words: 0 }]];
  });
  return withWords(
    { ...shot, rows: { ...rows, ...Object.fromEntries(melted) } },
    pieceWords(form, rules),
  );
}

export function busySteps(form: Form): NamedShot[] {
  const machines = inBoxes(form, SAME, { name: "machine" });
  const other = inBoxes(form, RANGES, { name: "machine", rule: "id range" });
  const load = (rules: Rules, notes: readonly string[] = []): Parts<WordPart> => {
    const { machine, flights } = busyMachine(rules);
    const words = [`of ${FLIGHTS.length} flights`, `on machine ${machine}`];
    return countOf(form, "busy", flights, words, { notes });
  };
  const stays = (key: string): boolean => withId(BUSY)(key);
  const piece = withWords(withPiece(form, machines, SAME), load(SAME));
  const moved = withWords(withPiece(form, other, RANGES), load(RANGES));
  return [
    ["machines", machines],
    ["busy", withWords(machines, load(SAME))],
    ["piece", piece],
    [
      "other rule",
      {
        ...moved,
        // The other rows go out and come back at their new place. Between that, the piece moves.
        jumps: (key) => !stays(key),
        below: true,
        turns: Object.fromEntries(
          [...PIECE, ...Object.keys(moved.rows).filter(stays), "piece id", "piece sum"].map(
            (key) => [key, [0.25, 0.75] as const],
          ),
        ),
      },
    ],
    [
      "copies",
      withWords(
        moved,
        load(RANGES, [
          "Only copies help: Ada on",
          "two machines, and half",
          "of the flights on each.",
        ]),
      ),
    ],
  ];
}
