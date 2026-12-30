/** The picture: a story with the places of one form. */
import {
  type Area,
  type Blend,
  type Drawing,
  edgesOf,
  type Label,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { unit } from "../../../math/motion";
import { roundedBox } from "../../../math/outline";
import { heads } from "../../../math/table";
import { drawTile, outlineOf, type Tile } from "../../../math/tile";
import { type Form, layoutOf } from "./places";
import type { Shown, Story } from "./story";
import { BOXES, FLIES, SPEAKS } from "./tables";

/** What a color means in this scene. */
export type Tone = "language" | "flight" | "answer" | "text" | "dark" | "muted" | "empty";

const text = typeset<Tone>;
const blend = (from: Tone, to: Tone, k: number): Blend<Tone> => ({ from, to, k });

export function draw(form: Form, story: Story, pick: number): Drawing<Tone> {
  const at = layoutOf(form, story.place);
  const tiles = [
    ...at.rows.map((tile, i) =>
      drawTile<string, Tone>(`row-${i}`, tile, values(SPEAKS[i]), look("language", story.rows[i])),
    ),
    ...at.columns.map((tile, j) =>
      drawTile<string, Tone>(
        `column-${j}`,
        tile,
        values(FLIES[j]),
        look("flight", story.columns[j]),
      ),
    ),
  ];
  const pairs = at.pairs.flatMap((row, i) =>
    row.flatMap(([language, code], j) => {
      const own = story.pairs[i]?.[j];
      const key = `pair-${i}-${j}`;
      return [
        drawTile<string, Tone>(`${key}-left`, language, values(SPEAKS[i]), look("language", own)),
        drawTile<string, Tone>(`${key}-top`, code, values(FLIES[j]), look("flight", own)),
      ];
    }),
  );
  const grounds = at.boxes.map((corner, b) => groundOf(form, corner, b, story));
  // An empty place between the pairs has no words.
  const words = pairs.flatMap(({ labels }) =>
    labels.filter(({ parts }) => parts.every(({ tone }) => tone !== "muted")),
  );
  return {
    boxes: [],
    surfaces: visible([
      ...grounds,
      ...pairs.flatMap(({ surfaces }) => surfaces),
      ...tiles.flatMap(({ surfaces }) => surfaces),
    ]),
    lines: [],
    dots: [],
    labels: visible([
      ...words,
      ...tiles.flatMap(({ labels }) => labels),
      ...drawNames(form, story),
      ...drawSums(form, story, at.boxes),
      ...drawCount(form, "all", story.all, "pairs", "text"),
      ...drawCount(form, "answer", story.answer, "rows", "answer"),
    ]),
    areas: story.free ? areasOf([...at.rows, ...at.columns], pick) : [],
  };
}

const values = (row: object | undefined) => (row ?? {}) as Readonly<Record<string, string>>;
const look = (tone: Tone, shown: Shown | undefined) => ({
  tone,
  light: shown?.light ?? 0,
  strength: shown?.strength ?? 0,
  gone: shown?.gone ?? 0,
});

/** The ground below a box. It has room for the numbers in the corner, also if one side of the box is empty. */
function groundOf(form: Form, [x, y]: Place, b: number, story: Story): Surface<Tone> {
  const { row, flight, gap, rim } = form;
  const across = BOXES[b]?.columns.length ?? 0;
  const down = story.boxes[b]?.high ?? 0;
  const [width, height] = [
    row.size[0] + across * (gap + flight.size[0]) + 2 * rim,
    flight.size[1] + down * (gap + row.size[1]) + 2 * rim,
  ];
  return {
    key: `ground-${b}`,
    outline: roundedBox(
      [x - rim + width / 2, y - rim + height / 2],
      [width, height],
      [flight.radii[0] + rim, flight.radii[0] + rim, 2 * rim, row.radii[0] + rim],
    ),
    tone: "empty",
    light: 0,
    strength: story.grounds,
  };
}

/** The names of the two tables and of their columns. */
function drawNames({ tables }: Form, { names }: Story): readonly Label<Tone>[] {
  const { left, right, top, name, headSize } = tables;
  const more = { size: headSize, strength: names };
  const nameOf = (word: string, tone: Tone, x: number) =>
    text(
      `name-${word}`,
      [x, top - name.up],
      [{ text: word, tone: "text", dot: tone }],
      "text",
      "name",
      {
        anchor: "start",
        size: name.size,
        strength: names,
      },
    );
  return [
    nameOf("speaks", "language", left + (tables.row.columns[0]?.x ?? 0)),
    nameOf("flies", "flight", right + (tables.flight.columns[0]?.x ?? 0)),
    ...heads<Tone>("head-row", tables.row.columns, [left, top], "muted", more),
    ...heads<Tone>("head-column", tables.flight.columns, [right, top], "muted", more),
  ];
}

/** The numbers of each box, in its empty corner: rows at the left, times flights, and the pairs. */
function drawSums(
  { sum }: Form,
  { boxes }: Story,
  corners: readonly Place[],
): readonly Label<Tone>[] {
  return boxes.map(({ left, top, strength, light }, b) => {
    const [x, y] = corners[b] ?? [0, 0];
    const quiet = (tone: Tone) => blend("muted", tone, unit(light));
    return text(
      `sum-${b}`,
      [x + sum.at[0], y + sum.at[1]],
      [
        { text: `${left}`, tone: quiet("language") },
        { text: " × ", tone: quiet("text") },
        { text: `${top}`, tone: quiet("flight") },
        { text: ` = ${left * top}`, tone: quiet("text") },
      ],
      "text",
      "count",
      { anchor: "start", size: sum.size, strength },
    );
  });
}

/** A large number, and the word below it. */
function drawCount(
  { count }: Form,
  key: string,
  { count: number, strength }: Story["answer"],
  word: string,
  tone: Tone,
): readonly Label<Tone>[] {
  const large = text(`count-${key}`, count.at, `${number}`, tone, "giant", {
    anchor: "start",
    size: count.size * (number > 9 ? 0.62 : 1),
    strength,
  });
  const [start] = edgesOf(large);
  return [
    large,
    text(`count-${key}-word`, [start, count.word[1]], word, "text", "title", {
      anchor: "start",
      size: count.wordSize,
      strength,
    }),
  ];
}

/** Each row of the two tables is a place for a click. */
function areasOf(tiles: readonly Tile<string>[], pick: number): readonly Area[] {
  return tiles.map((tile, n): Area => {
    const row = [...SPEAKS, ...FLIES][n];
    const pressed = pick === n + 1;
    return {
      key: `take-${n}`,
      corners: outlineOf({ ...tile, radii: [0, 0, 0, 0] }),
      label: `Take away the row ${Object.values(row ?? {}).join(" ")}`,
      pressed,
      tabStop: true,
      set: { pick: pressed ? 0 : n + 1 },
    };
  });
}
