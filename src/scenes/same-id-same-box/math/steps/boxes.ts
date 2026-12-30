/** Step 2: the rows go to the boxes, first the pilots, one after the other, and then the flights. */
import { inTurn, type Parts, type Shot, type WordPart } from "../../../../math/shots/shot";
import type { Form } from "../form";
import { BOXES, RULES } from "../rules";
import {
  ALL,
  boxesOf,
  boxNumbers,
  boxPlates,
  type NamedShot,
  NO_SHOT,
  NOBODY,
  namesOf,
  only,
  rowsAt,
  ruleWord,
  SAME,
  withId,
  word,
} from "../stand";
import { BUSY, FLIGHT_KEYS, isPilot, keysWith, PILOT_KEYS, PILOTS } from "../tables";

/** The division that gives the box of a pilot. */
const division = (form: Form, id: number): Parts<WordPart> => ({
  [`division ${id}`]: word(
    form.boxes.division,
    [
      { text: `${id} = ${Math.floor(id / BOXES)} × ${BOXES} + `, tone: "muted" },
      { text: `${id % BOXES}`, tone: "text" },
    ],
    "text",
    "name",
  ),
});

export function boxSteps(form: Form): NamedShot[] {
  const inTables = { ...namesOf(form, "pilots", "table"), ...namesOf(form, "flights", "table") };
  const boxOf = boxesOf(SAME).pilots;
  const shot = (more: Partial<Shot>): Shot => ({
    ...NO_SHOT,
    plates: boxPlates(form, SAME),
    ...more,
  });
  const rows = (put: (key: string) => boolean, lit: (key: string) => boolean) =>
    rowsAt(form, { rules: SAME, put, lit });

  const pilots = PILOTS.flatMap(({ id }, i): NamedShot[] => {
    const key = PILOT_KEYS[i] ?? "";
    const before = PILOT_KEYS.slice(0, i);
    const words = {
      ...inTables,
      ...division(form, id),
      ...boxNumbers(form, SAME, { bright: boxOf[i] ?? 0 }),
    };
    return [
      [`divide ${i + 1}`, shot({ rows: rows(only(...before), only(key)), words })],
      [
        `put ${i + 1}`,
        shot({ rows: rows(only(...before, key), only(key)), words, turns: { [key]: [0, 1] } }),
      ],
    ];
  });

  const names = {
    ...namesOf(form, "pilots", "boxes"),
    ...namesOf(form, "flights", "table"),
    ...ruleWord(form, `id mod ${BOXES}`),
  };
  const withFlights =
    (flights: readonly string[]) =>
    (key: string): boolean =>
      isPilot(key) || flights.includes(key);
  const busy = keysWith(FLIGHT_KEYS, BUSY);
  const others = FLIGHT_KEYS.filter((key) => !busy.includes(key));
  const asked = shot({
    rows: rows(withFlights([]), withId(BUSY)),
    words: { ...names, ...boxNumbers(form, SAME) },
  });
  const answer = {
    ...asked,
    words: { ...names, ...boxNumbers(form, SAME, { bright: RULES.rest(BUSY) }) },
  };
  return [
    ["boxes", shot({ rows: rows(NOBODY, ALL), words: { ...inTables, ...boxNumbers(form, SAME) } })],
    ...pilots,
    ["ask", asked],
    ["answer", answer],
    ["put busy", { ...answer, rows: rows(withFlights(busy), withId(BUSY)), turns: inTurn(busy) }],
    ["put flights", { ...asked, rows: rows(ALL, ALL), turns: inTurn(others, [0, 1], 1.4) }],
  ];
}
