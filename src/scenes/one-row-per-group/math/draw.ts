/** The picture: a story with the places of one form. */
import { turn } from "../../../math/cut/words";
import {
  type Area,
  type Drawing,
  edgesOf,
  type Label,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { within } from "../../../math/motion";
import { heads as headsOf } from "../../../math/table";
import { drawTile, outlineOf, type Tile } from "../../../math/tile";
import { type Form, FUNCTIONS, type Layout, layoutOf } from "./places";
import type { FunctionName, Shown, Story } from "./story";
import { COLUMNS, type ColumnName, FLIES, KEYS, type Key } from "./tables";

/** What a color means in this scene. */
export type Tone = "pilot" | "flight" | "answer" | "text" | "dark" | "muted" | "empty";

const text = typeset<Tone>;

/** The id is a pilot. All other cells tell something about flights. */
const toneOf = (name: ColumnName): Tone => (name === "id" ? "pilot" : "flight");

interface Drawn {
  readonly surfaces: readonly Surface<Tone>[];
  readonly labels: readonly Label<Tone>[];
}

export function draw(form: Form, story: Story, pick: number): Drawing<Tone> {
  const at = layoutOf(form, story);
  const parts = [
    ...drawCells(at, story),
    ...drawKeys(at, story),
    ...drawMade(at, story),
    ...drawTabs(form, at, story),
  ];
  return {
    boxes: [],
    surfaces: visible(parts.flatMap(({ surfaces }) => surfaces)),
    lines: [],
    dots: [],
    labels: visible([
      ...parts.flatMap(({ labels }) => labels),
      ...drawHeads(form, at, story),
      ...drawCount(form, story),
    ]),
    areas: story.free ? [...keyAreas(form, at, story), ...rowAreas(at, pick)] : [],
  };
}

/** One value for one column, as `drawTile` takes it. */
const only = <Name extends string>(name: Name, value: string | number) =>
  ({ [name]: value }) as Record<Name, string | number>;

const drawCells = ({ rows }: Layout, { cells, by }: Story): readonly Drawn[] =>
  rows.flatMap((row, i) =>
    COLUMNS.filter((name) => name !== by).map((name) =>
      drawTile<ColumnName, Tone>(
        `${name}-${i}`,
        row[name],
        only(name, FLIES[i]?.[name] ?? ""),
        look(toneOf(name), cells[i]?.[name]),
      ),
    ),
  );

const drawKeys = ({ keys }: Layout, { groups, by }: Story): readonly Drawn[] =>
  groups.flatMap(({ value, rows, key }, g) =>
    (keys[g] ?? []).map(({ tile, words }, n): Drawn => {
      const { surfaces, labels } = drawTile<ColumnName, Tone>(
        `${by}-${rows[n]}`,
        tile,
        only<ColumnName>(by, value),
        look(toneOf(by), key),
      );
      return {
        surfaces,
        labels: labels.map((word) => ({ ...word, strength: word.strength * words })),
      };
    }),
  );

const drawMade = ({ made }: Layout, { groups }: Story): readonly Drawn[] =>
  groups.flatMap((group, g) =>
    FUNCTIONS.map((name): Drawn => {
      const { light, strength, word } = group.made[name];
      const { surfaces, labels } = drawTile<FunctionName, Tone>(
        `${name}-${g}`,
        made[g]?.[name] as Tile<FunctionName>,
        only(name, word.text),
        { tone: "flight", light, strength },
      );
      return {
        surfaces,
        labels: labels.map((own) => ({ ...own, strength: own.strength * word.strength })),
      };
    }),
  );

const look = (tone: Tone, shown: Shown | undefined) => ({
  tone,
  light: shown?.light ?? 0,
  strength: shown?.strength ?? 0,
  gone: shown?.gone ?? 0,
});

/** The words above the columns. A function has a name of more than one word. */
const HEADS = { sum: "sum of hours", count: "count" } as const;
const isKey = (name: string): name is Key => KEYS.some((key) => key === name);

function drawHeads(form: Form, { lefts }: Layout, story: Story): readonly Label<Tone>[] {
  const { corner, head, name, cells, made } = form;
  const all = [...COLUMNS, ...FUNCTIONS].flatMap((column) => {
    const word = column === "count" || column === "sum" ? HEADS[column] : column;
    const { x } = column === "count" || column === "sum" ? made[column] : cells[column];
    // When the names become places for a click, each of them gets its own tile.
    const strength = story.heads[column] * (isKey(column) ? 1 - story.open : 1);
    const own = { name: word, x, headUp: head.up, anchor: "start" as const };
    return headsOf<Tone>(
      "head",
      [{ ...own, style: "data", size: head.size, down: 0 }],
      [lefts[column], corner[1]],
      "muted",
      { size: head.size, strength },
    );
  });
  return [
    ...all,
    text(
      "name-flies",
      [corner[0] + cells.id.x, corner[1] - name.up],
      [{ text: "flies", tone: "text", dot: "flight" }],
      "text",
      "name",
      { anchor: "start", size: name.size, strength: story.name },
    ),
  ];
}

/** The tile of a name above its column. The column that makes the groups is bright. */
function tabOf(form: Form, { lefts }: Layout, name: Key): Tile<Key> {
  const { corner, head, cells, gap } = form;
  const size = head.size * 1.15;
  return {
    at: [lefts[name], corner[1] - head.high - 2 * gap],
    size: [cells[name].width, head.high],
    radii: [head.high / 3, head.high / 3, gap, gap],
    columns: [
      {
        name,
        x: cells[name].x,
        anchor: "start",
        style: "note",
        size,
        down: size * 0.35,
        headUp: 0,
      },
    ],
  };
}

const drawTabs = (form: Form, at: Layout, { by, open }: Story): readonly Drawn[] =>
  open <= 0
    ? []
    : KEYS.map((name) =>
        drawTile<Key, Tone>(`tab-${name}`, tabOf(form, at, name), only(name, name), {
          tone: toneOf(name),
          light: name === by ? 1 : 0,
          strength: open,
        }),
      );

/** A large number, and the word below it: first the groups, and then the rows of the result. */
function drawCount(
  { count }: Form,
  { count: number, total, result }: Story,
): readonly Label<Tone>[] {
  const large = text("count-rows", count.at, `${number}`, "answer", "giant", {
    anchor: "start",
    size: count.size,
    strength: total,
  });
  const [start] = edgesOf(large);
  const word = turn("groups", "rows", within(result, 0.4, 1));
  return [
    large,
    text("count-rows-word", [start, count.word], word.text, "text", "title", {
      anchor: "start",
      size: count.wordSize,
      strength: total * word.strength,
    }),
  ];
}

/**
 * The name of a column groups the rows by this column. A second click goes back to
 * the first column. The first column is a place for a click only after another one.
 */
const keyAreas = (form: Form, at: Layout, { by }: Story): readonly Area[] =>
  [...KEYS.slice(1), ...(by === KEYS[0] ? [] : [KEYS[0]])].map((name): Area => {
    const pressed = name === by;
    return {
      key: `by-${name}`,
      corners: outlineOf({ ...tabOf(form, at, name), radii: [0, 0, 0, 0] }),
      label: `Group by ${name}`,
      pressed,
      tabStop: true,
      set: { by: pressed ? 0 : KEYS.indexOf(name) },
    };
  });

/** Each row of the table is a place for a click. */
const rowAreas = ({ rows }: Layout, pick: number): readonly Area[] =>
  rows.map(({ id, hours }, i): Area => {
    const pressed = pick === i + 1;
    const right = hours.at[0] + hours.size[0];
    return {
      key: `take-${i}`,
      corners: outlineOf({ ...id, size: [right - id.at[0], id.size[1]], radii: [0, 0, 0, 0] }),
      label: `Take away the row ${Object.values(FLIES[i] ?? {}).join(" ")}`,
      pressed,
      tabStop: true,
      set: { pick: pressed ? 0 : i + 1 },
    };
  });
