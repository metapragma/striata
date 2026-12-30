/** Step 4: a rule that is no function of the id, and a join that does not ask for equal ids. */
import { inTurn, type Shot } from "../../../../math/shots/shot";
import type { Form } from "../form";
import type { Pair } from "../rules";
import {
  ALL,
  boxNumbers,
  boxPlates,
  countOf,
  DEALT,
  inBoxes,
  LINES_LEAVE,
  linksOf,
  lostWith,
  type NamedShot,
  namesOf,
  only,
  PAIRS,
  rowsAt,
  SAME,
  withWords,
} from "../stand";
import { BUSY, FLIGHT_KEYS, FLIGHTS, isPilot, keysWith, PILOT_KEYS, PILOTS } from "../tables";

export function breakSteps(form: Form): NamedShot[] {
  const same = inBoxes(form, SAME);
  const dealt = inBoxes(form, DEALT, { rule: "" });
  const back: Shot = {
    ...dealt,
    rows: rowsAt(form, { rules: DEALT, put: isPilot, lit: ALL }),
    plates: boxPlates(form, DEALT),
    words: {
      ...namesOf(form, "pilots", "boxes"),
      ...namesOf(form, "flights", "table"),
      ...boxNumbers(form, DEALT),
    },
  };
  const lost = lostWith(DEALT);
  const larger = FLIGHTS.flatMap(({ id }, j): readonly Pair[] =>
    id > BUSY ? [[PILOTS.findIndex((pilot) => pilot.id === BUSY), j]] : [],
  );
  const asks = {
    ...same,
    rows: rowsAt(form, {
      rules: SAME,
      put: ALL,
      lit: only(...larger.map(([, j]) => FLIGHT_KEYS[j] ?? ""), ...keysWith(PILOT_KEYS, BUSY)),
    }),
  };
  return [
    ["back", back],
    [
      "dealt",
      {
        ...back,
        rows: rowsAt(form, { rules: DEALT, put: ALL, lit: ALL }),
        turns: inTurn(FLIGHT_KEYS, [0, 1], 1.6),
      },
    ],
    [
      "leaving",
      withWords(
        { ...dealt, links: linksOf(PAIRS, { light: (pair) => (lost.includes(pair) ? 1 : 0) }) },
        countOf(form, "lost", lost.length, LINES_LEAVE),
      ),
    ],
    // The flights go to other boxes. They go out and come back there, so that no row crosses another one.
    ["not equal", { ...asks, jumps: (key) => !isPilot(key) }],
    ["larger", { ...asks, links: linksOf(larger) }],
  ];
}
