/** Step 1: all flights are read for each memory load of pilots. */
import { ALL, type NamedShot, NO_SHOT, NOBODY, only, word } from "../../../../math/shots/parts";
import type { Parts, WordPart } from "../../../../math/shots/shot";
import type { Form } from "../form";
import { linksOf, memoryAt, namesOf, PAIRS, pairsWith, reading, rowsAt, SAME } from "../stand";
import { FLIGHT_KEYS, isPilot, MEMORY, PILOT_KEYS, PILOTS } from "../tables";

/** The count of the memory loads of the pilot table. */
export const LOADS = Math.ceil(PILOTS.length / MEMORY);

export function memorySteps(form: Form): NamedShot[] {
  const names = {
    ...namesOf(form, "pilots", "beside word"),
    ...namesOf(form, "flights", "table"),
  };
  const rows = (lit: (key: string) => boolean) =>
    rowsAt(form, { stand: SAME, put: NOBODY, lit, besideWord: true });
  const reads = (count: number): Parts<WordPart> => {
    const words = count === 1 ? "read" : "reads";
    return count === 0
      ? {}
      : {
          [`reads ${count}`]: word(form.reads.number, `${count}`, "text", "big"),
          [words]: word(form.reads.words, words, "text", "value"),
        };
  };
  const loads = Array.from({ length: LOADS }, (_, load): NamedShot[] => {
    const pilots = PILOT_KEYS.slice(load * MEMORY, (load + 1) * MEMORY);
    const pairs = pairsWith(pilots);
    const found = linksOf(pairsWith(PILOT_KEYS.slice(0, load * MEMORY)), { light: () => 0 });
    const { plates, words } = memoryAt(form, { load });
    const ready = {
      ...NO_SHOT,
      rows: rows(only(...pilots)),
      links: { ...found, ...linksOf(pairs, { way: 0 }) },
      plates,
      words: { ...names, ...words, ...reads(load) },
    };
    return [
      [`load ${load + 1}`, ready],
      [
        `read ${load + 1}`,
        {
          ...ready,
          rows: rows((key) => !isPilot(key) || pilots.includes(key)),
          links: { ...found, ...linksOf(pairs) },
          words: { ...names, ...words, ...reads(load + 1) },
          turns: reading(FLIGHT_KEYS, pairs),
        },
      ],
    ];
  }).flat();
  return [
    ["start", { ...NO_SHOT, rows: rows(ALL), words: names }],
    ...loads,
    [
      "all loads",
      { ...NO_SHOT, rows: rows(ALL), links: linksOf(PAIRS), words: { ...names, ...reads(LOADS) } },
    ],
  ];
}
