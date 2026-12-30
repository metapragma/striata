/** Step 4: a rule that is no function of the id, and a join that does not ask for equal ids. */
import { ALL, countOf, type NamedShot, only, withWords } from "../../../../math/shots/parts";
import { inTurn, type Shot } from "../../../../math/shots/shot";
import type { Form } from "../form";
import type { Pair } from "../rules";
import {
  boxNumbers,
  DEALT,
  inBoxes,
  LINES_LEAVE,
  linksOf,
  lostIn,
  namesLate,
  namesOf,
  PAIRS,
  rowsAt,
  SAME,
} from "../stand";
import { BUSY, FLIGHT_KEYS, FLIGHTS, isPilot, keysWith, PILOT_KEYS, PILOTS } from "../tables";

export function breakSteps(form: Form): NamedShot[] {
  const same = inBoxes(form, SAME);
  /** The flights change their boxes. They go out and come back, so that no row crosses another one. */
  const isFlight = (key: string): boolean => !isPilot(key);
  const dealt = inBoxes(form, DEALT, { rule: "" });
  const back: Shot = {
    ...dealt,
    rows: rowsAt(form, { stand: DEALT, put: isPilot, lit: ALL }),
    words: {
      ...namesOf(form, "pilots", "boxes"),
      ...namesOf(form, "flights", "table"),
      ...boxNumbers(form, DEALT),
    },
    jumps: isFlight,
  };
  const lost = lostIn(DEALT);
  const larger = FLIGHTS.flatMap(({ id }, j): readonly Pair[] =>
    id > BUSY ? [[PILOTS.findIndex((pilot) => pilot.id === BUSY), j]] : [],
  );
  const asks = {
    ...same,
    rows: rowsAt(form, {
      stand: SAME,
      put: ALL,
      lit: only(...larger.map(([, j]) => FLIGHT_KEYS[j] ?? ""), ...keysWith(PILOT_KEYS, BUSY)),
    }),
  };
  return [
    ["back", back],
    [
      "dealt",
      {
        ...dealt,
        turns: {
          ...inTurn(FLIGHT_KEYS, [0, 1], 1.6),
          ...namesLate(form),
        },
      },
    ],
    [
      "leaving",
      withWords(
        { ...dealt, links: linksOf(PAIRS, { light: (pair) => (lost.includes(pair) ? 1 : 0) }) },
        countOf(form.count, "lost", lost.length, LINES_LEAVE),
      ),
    ],
    ["not equal", { ...asks, jumps: isFlight }],
    ["larger", { ...asks, links: linksOf(larger) }],
  ];
}
