/** The picture: a story with the places of one form. */
import {
  type Area,
  type Drawing,
  type Label,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { drawTile, outlineOf, type Tile } from "../../../math/tile";
import { type Form, type Layout, layoutOf } from "./places";
import type { Shown, Story } from "./story";
import { PILOTS } from "./tables";

/** What a color means in this scene. */
export type Tone = "pilot" | "flight" | "answer" | "text" | "dark" | "muted" | "empty";

const text = typeset<Tone>;

interface Drawn {
  readonly surfaces: readonly Surface<Tone>[];
  readonly labels: readonly Label<Tone>[];
}

export function draw(form: Form, story: Story, change: number): Drawing<Tone> {
  const at = layoutOf(form);
  const parts = [...drawPairs(at, story), ...drawNone(at, story), ...drawSides(at, story)];
  return {
    boxes: [],
    surfaces: visible(parts.flatMap(({ surfaces }) => surfaces)),
    lines: [],
    dots: [],
    labels: visible([...parts.flatMap(({ labels }) => labels), ...drawResults(form, story)]),
    areas: story.free ? areasOf(at, story, change) : [],
  };
}

const values = (row: object | undefined) => (row ?? {}) as Readonly<Record<string, string>>;
const look = (tone: Tone, shown: Shown | undefined) => ({
  tone,
  light: shown?.light ?? 0,
  strength: shown?.strength ?? 0,
  gone: shown?.gone ?? 0,
});

/** The pilots at the left side, the flights at the upper side, and the head of the last column. */
const drawSides = (at: Layout, { pilots, flights, flies, left }: Story): readonly Drawn[] => [
  ...at.pilots.map((tile, i) =>
    drawTile<string, Tone>(`pilot-${i}`, tile, values(PILOTS[i]), look("pilot", pilots[i])),
  ),
  ...at.flights.map((tile, j) =>
    drawTile<string, Tone>(`flight-${j}`, tile, values(flies[j]), look("flight", flights[j])),
  ),
  drawTile<string, Tone>(
    "none",
    at.none,
    { no: "no", flight: "flight" },
    { tone: "empty", light: 0, strength: left },
  ),
];

/** The two tiles of a pair. */
type Halves = readonly [Tile<"name">, Tile<"code">];

/** An empty place between the pairs has no words. */
const withoutWords = ({ surfaces, labels }: Drawn): Drawn => ({
  surfaces,
  labels: labels.filter(({ parts }) => parts.every(({ tone }) => tone !== "muted")),
});

const drawPairs = (at: Layout, { pairs, flies }: Story): readonly Drawn[] =>
  pairs.flatMap((row, i) =>
    row.flatMap((own, j) => {
      const [name, code] = (at.pairs[i] ?? [])[j] as Halves;
      const key = `pair-${i}-${j}`;
      return [
        drawTile<string, Tone>(`${key}-left`, name, values(PILOTS[i]), look("pilot", own)),
        drawTile<string, Tone>(`${key}-top`, code, values(flies[j]), {
          ...look("flight", own),
          light: own.code,
        }),
      ].map(withoutWords);
    }),
  );

/** The last place of each pilot. Its second half says in quiet words that there is no flight. */
const drawNone = (at: Layout, { none }: Story): readonly Drawn[] =>
  none.flatMap((own, i) => {
    const [name, code] = (at.pairs[i] ?? []).at(-1) as Halves;
    return [
      drawTile<string, Tone>(`none-${i}-left`, name, values(PILOTS[i]), look("pilot", own)),
      drawTile<string, Tone>(
        `none-${i}-top`,
        code,
        { code: "none" },
        {
          ...look("empty", own),
          light: 0,
        },
      ),
    ].map(withoutWords);
  });

/** The two results: the filter with its place, the number of the rows, and the pairs that they come from. */
const drawResults = (form: Form, { filter, results }: Story): readonly Label<Tone>[] =>
  results.flatMap(({ order, rows, pairs, strength }, n) => {
    const x = form.results[n] ?? 0;
    const key = `result-${n}`;
    const more = { anchor: "start" as const, strength };
    const { order: head, rows: large, made } = form;
    return [
      text(`${key}-order`, [x + head.at[0], head.at[1]], `${filter} ${order}`, "text", "name", {
        ...more,
        size: head.size,
      }),
      text(`${key}-rows`, [x + large.at[0], large.at[1]], `${rows}`, "answer", "giant", {
        ...more,
        size: large.size,
      }),
      text(
        `${key}-pairs`,
        [x + made.at[0], made.at[1]],
        `rows, ${pairs} pairs tested`,
        "muted",
        "note",
        { ...more, size: made.size },
      ),
    ];
  });

/** Each flight is a place for a click. A second click moves it back to its day. */
const areasOf = ({ flights }: Layout, { flies }: Story, change: number): readonly Area[] =>
  flights.map((tile, j): Area => {
    const pressed = change === j + 1;
    return {
      key: `move-${j}`,
      corners: outlineOf(tile),
      label: `Another day for the flight ${Object.values(flies[j] ?? {}).join(" ")}`,
      pressed,
      tabStop: true,
      set: { change: pressed ? 0 : j + 1 },
    };
  });
