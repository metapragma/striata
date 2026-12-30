/** Step 2: the rows go to the boxes, first the pilots, one after the other, and then the flights. */
import {
  ALL,
  type NamedShot,
  NO_SHOT,
  NOBODY,
  only,
  withWords,
  word,
} from "../../../../math/shots/parts";
import { inTurn, type Parts, type Shot, type WordPart } from "../../../../math/shots/shot";
import type { Form } from "../form";
import { BOXES, RULE_WORDS, RULES } from "../rules";
import {
  boxNumbers,
  boxPlates,
  inBoxes,
  level,
  namesLate,
  namesOf,
  readsOf,
  rowsAt,
  ruleWord,
  SAME,
  withId,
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
  /** Until the answer, all boxes have the same height. */
  const stand = level(SAME);
  const shot = (more: Partial<Shot>): Shot => ({
    ...NO_SHOT,
    plates: boxPlates(form, stand),
    ...more,
  });
  const rows = (put: (key: string) => boolean, lit: (key: string) => boolean) =>
    rowsAt(form, { stand, put, lit });

  const pilots = PILOTS.flatMap(({ id }, i): NamedShot[] => {
    const key = PILOT_KEYS[i] ?? "";
    const before = PILOT_KEYS.slice(0, i);
    const words = {
      ...inTables,
      ...division(form, id),
      ...boxNumbers(form, stand, { bright: stand.pilots[i] ?? 0 }),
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
    ...ruleWord(form, RULE_WORDS.rest),
  };
  const busy = keysWith(FLIGHT_KEYS, BUSY);
  const others = FLIGHT_KEYS.filter((key) => !busy.includes(key));
  const bright = { bright: RULES.rest(BUSY) };
  const asked = shot({
    rows: rows(isPilot, withId(BUSY)),
    words: { ...names, ...boxNumbers(form, stand) },
  });
  /** Now each box gets as high as its rows need. */
  const full = inBoxes(form, SAME);
  return [
    [
      "boxes",
      shot({ rows: rows(NOBODY, ALL), words: { ...inTables, ...boxNumbers(form, stand) } }),
    ],
    ...pilots,
    ["ask", asked],
    ["answer", { ...asked, words: { ...names, ...boxNumbers(form, stand, bright) } }],
    [
      "put busy",
      {
        ...full,
        rows: rowsAt(form, {
          stand: SAME,
          put: (key) => isPilot(key) || busy.includes(key),
          lit: withId(BUSY),
        }),
        words: { ...names, ...boxNumbers(form, SAME, bright) },
        turns: inTurn(busy),
      },
    ],
    [
      "put flights",
      {
        ...full,
        turns: {
          ...inTurn(others, [0, 1], 1.4),
          ...namesLate(form),
        },
      },
    ],
    ["read once", withWords(full, readsOf(form, 1))],
  ];
}
