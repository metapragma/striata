/** Step 3: no line leaves its box, so the join goes box by box. */
import { ALL, countOf, type NamedShot, only, withWords } from "../../../../math/shots/parts";
import type { Form } from "../form";
import { COST, EVERY_BOX, WITH_BOXES } from "../rules";
import {
  inBoxes,
  keysIn,
  LINES_LEAVE,
  linksOf,
  lostIn,
  memoryAt,
  PAIRS,
  pairsWith,
  reading,
  readsOf,
  rowsAt,
  SAME,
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
    const { plates, words } = memoryAt(form, { box, stand: SAME });
    const shot = withWords(
      { ...base, plates: { ...base.plates, ...plates } },
      words,
      readsOf(form, 1),
    );
    const rows = (lit: readonly string[]) =>
      rowsAt(form, { stand: SAME, put: ALL, lit: only(...lit) });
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
  const price = [`${WITH} rows read or written,`, `without boxes only ${WITHOUT}.`];
  return [
    ["lines, ready", { ...base, links: linksOf(PAIRS, { way: 0 }) }],
    ["lines", { ...all, turns: reading(FLIGHT_KEYS, PAIRS) }],
    [
      "no line leaves",
      withWords(
        all,
        countOf(form.count, "leave", lostIn(SAME).length, LINES_LEAVE, { tone: "answer" }),
      ),
    ],
    ...boxes,
    ["read twice", withWords(all, readsOf(form, WITH_BOXES.reads))],
    [
      "fits",
      withWords(
        all,
        readsOf(form, WITH_BOXES.reads, ["if the pilots of each box", "fit in the memory"]),
      ),
    ],
    ["price", withWords(all, readsOf(form, WITH_BOXES.reads, price))],
    ["hash", withWords(all, readsOf(form, WITH_BOXES.reads))],
  ];
}
