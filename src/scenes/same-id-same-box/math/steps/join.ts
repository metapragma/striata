/** Step 3: no line leaves its box, so the join goes box by box. */
import type { Form } from "../form";
import { COST, EVERY_BOX } from "../rules";
import {
  ALL,
  countOf,
  inBoxes,
  keysIn,
  LINES_LEAVE,
  linksOf,
  lostWith,
  memoryAt,
  type NamedShot,
  only,
  PAIRS,
  pairsWith,
  reading,
  rowsAt,
  SAME,
  withWords,
} from "../stand";
import { FLIGHT_KEYS, FLIGHTS, MEMORY, PILOTS } from "../tables";

/** What a join costs here, in rows that are read or written. */
const WITHOUT = COST.withoutBoxes(PILOTS.length, FLIGHTS.length, MEMORY);
const WITH = COST.withBoxes(PILOTS.length, FLIGHTS.length);

export function joinSteps(form: Form): NamedShot[] {
  const base = inBoxes(form, SAME);
  const boxes = EVERY_BOX.flatMap((box): NamedShot[] => {
    const [pilots, flights] = [keysIn(SAME, "pilots", box), keysIn(SAME, "flights", box)];
    const pairs = pairsWith(pilots);
    const { plates, words } = memoryAt(form, { box, rules: SAME });
    const shot = withWords({ ...base, plates: { ...base.plates, ...plates } }, words);
    const rows = (lit: readonly string[]) =>
      rowsAt(form, { rules: SAME, put: ALL, lit: only(...lit) });
    return [
      [`memory ${box}`, { ...shot, rows: rows(pilots), links: linksOf(pairs, { way: 0 }) }],
      [
        `join ${box}`,
        {
          ...shot,
          rows: rows([...pilots, ...flights]),
          links: linksOf(pairs),
          turns: reading(flights, pairs),
        },
      ],
    ];
  });
  const all = { ...base, links: linksOf(PAIRS) };
  return [
    ["lines, ready", { ...base, links: linksOf(PAIRS, { way: 0 }) }],
    ["lines", { ...all, turns: reading(FLIGHT_KEYS, PAIRS) }],
    [
      "no line leaves",
      withWords(
        all,
        countOf(form, "leave", lostWith(SAME).length, LINES_LEAVE, { tone: "answer" }),
      ),
    ],
    ...boxes,
    [
      "two times",
      withWords(
        all,
        countOf(form, "twice", 2, ["times read", "written once"], {
          notes: [
            "Here boxes do not pay:",
            `${WITH} rows read or written,`,
            `without boxes only ${WITHOUT}.`,
          ],
        }),
      ),
    ],
  ];
}
