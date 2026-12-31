/** The picture of a shot, in one of the two forms. */
import {
  type Area,
  between,
  type Drawing,
  type Paint,
  type Place,
  type Plate,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { mix, smooth, within } from "../../../math/motion";
import { noteLines } from "../../../math/parts";
import {
  areaAt,
  boxAt,
  centered,
  drawingOf,
  emptyLine,
  type LineForm,
  logLine,
  NOTHING,
  type PageForm,
  type Piece,
  pageCard,
  room,
  type Text,
  type Tone,
  together,
} from "../../../math/recovery/parts";
import { NOTE_IDS, NOTES, type Shot, type WayShot } from "./film";
import { type Form, sizeIn } from "./form";
import {
  FIRST,
  LINES,
  type Line,
  type Log,
  OF_PEOPLE,
  pricesIn,
  STORY,
  type Stop,
  type Way,
  wayOf,
  wordsOf,
} from "./log";

/** What the person has set at the end: the last line before the crash, and the price on the disk. */
export interface Hands {
  readonly crash: number;
  /** False: the person has not moved the crash yet. */
  readonly moved: boolean;
  readonly price: number;
}

/** In the story, the first new price is on the disk at each crash. */
const storyPrice = pricesIn(STORY)[1] ?? FIRST;

const WAYS = ["all", "short"] as const satisfies readonly Way[];
const NAMES: Readonly<Record<Way, string>> = { all: "repeat all", short: "short way" };

/** The part of the time of a new line after which it is on the disk. Then the price in the memory changes. */
const ARRIVES = 0.5;

interface Grid {
  readonly row: number;
  /** The middle of a row. Row 0 has the page on the disk. */
  readonly y: (row: number) => number;
}
function gridOf({ top, height }: Form, rows: number): Grid {
  const row = height / (rows + 1);
  return { row, y: (n) => top + row * (n + 0.5) };
}

const middle = ([left, right]: readonly [number, number]): number => (left + right) / 2;

/** A page without a name: only its number. */
const cardForm = (form: Form, { row }: Grid, width: number): PageForm => ({
  width,
  height: form.fills * row,
  nameSize: 0,
  nameUp: 0,
  numberDown: 0,
  numberSize: sizeIn(form.number, row),
});

const lineForm = (form: Form, { row }: Grid): LineForm => ({
  width: form.disk[1] - form.disk[0] - 2 * form.around,
  height: form.fills * row,
  nameSize: sizeIn(form.line.name, row),
  size: sizeIn(form.line.words, row),
  pad: form.line.pad,
});

/** The place of the page on the disk. */
const pageAt = (form: Form, grid: Grid): Place => [
  form.disk[1] - form.around - form.page / 2,
  grid.y(0),
];

/** The page on its way beside the log, and the prices that it had at each stop. */
interface Walk {
  readonly stops: readonly Stop[];
  /** The stop of the page. 0: it is still on the disk. */
  readonly at: number;
  readonly width: number;
  readonly strength: number;
  readonly xOf: (column: Stop["column"]) => number;
}

/** The parts of the picture that rest, and the page while it moves over them. */
interface Parts {
  readonly still: Piece;
  readonly moving: Piece;
  readonly plates: readonly Plate[];
}

function walkOf(form: Form, grid: Grid, key: string, walk: Walk): Parts {
  const { stops, at, strength, xOf } = walk;
  const placeOf = (stop: number): Place => {
    const found = stops[stop - 1];
    return found === undefined ? pageAt(form, grid) : [xOf(found.column), grid.y(found.row)];
  };
  const priceOf = (stop: number): number => (stops[stop - 1] ?? stops[0])?.price ?? FIRST;
  const [from, k] = [Math.floor(at), at - Math.floor(at)];
  const trace = stops.flatMap(({ price, writes }, i): readonly Text[] => {
    const shows = within(at, i + 0.8, i + 1);
    return writes && shows > 0
      ? [
          centered(`${key} price ${i + 1}`, placeOf(i + 1), `${price}`, "text", "count", {
            size: sizeIn(form.number, grid.row),
            strength: strength * shows,
          }),
        ]
      : [];
  });
  const here = between(placeOf(from), placeOf(from + 1), smooth(k));
  const card =
    strength === 0 || at === 0
      ? NOTHING
      : pageCard(
          `${key} page`,
          here,
          cardForm(form, grid, walk.width),
          "",
          { from: priceOf(from), to: priceOf(from + 1), k },
          { light: 1, strength },
        );
  const moves = k > 0 && strength === 1;
  // The number below the page would shine through a part that is not full, so the page takes its place.
  const covered = (text: Text): boolean => k === 0 && text.key === `${key} price ${from}`;
  return {
    still: together([
      { surfaces: [], labels: trace.filter((text) => !covered(text)) },
      ...(moves ? [] : [card]),
    ]),
    moving: moves ? card : NOTHING,
    plates: moves
      ? [
          {
            key: `plate ${key}`,
            corners: boxAt(here, walk.width + 0.8, form.fills * grid.row + 0.8, 2.8),
          },
        ]
      : [],
  };
}

/** The price in the memory changes when the line of the change is on the disk. */
const inMemory = (lines: number): number =>
  1 + Math.floor(lines) + within(lines - Math.floor(lines), ARRIVES, 1);

/** The memory, while the people work. */
function memoryOf(form: Form, grid: Grid, log: Log, { memory, lines }: Shot): Parts {
  if (memory === 0) {
    return { still: NOTHING, moving: NOTHING, plates: [] };
  }
  const x = middle(form.alone);
  const parts = walkOf(form, grid, "memory", {
    // Each line of the people changes the price, as if the repair repeats all.
    stops: wayOf(log, "all", FIRST).filter(({ column }) => column === "down"),
    at: inMemory(lines),
    width: form.card.alone,
    strength: memory,
    xOf: () => x,
  });
  return {
    ...parts,
    still: together([roomOf(form, "memory", form.alone, "memory", memory), parts.still]),
  };
}

/** The ground of a room, and its name. */
function roomOf(
  { top, height, heads }: Form,
  key: string,
  ends: readonly [left: number, right: number],
  name: string,
  strength: number,
): Piece {
  const x = middle(ends);
  return {
    surfaces: [
      room(`${key} room`, [x, top + height / 2], [ends[1] - ends[0], height + 1.6], strength),
    ],
    labels: [
      typeset<Tone>(`${key} name`, [ends[0], heads.y], name, "text", "note", {
        size: heads.size,
        anchor: "start",
        strength,
      }),
    ],
  };
}

/** The log that a repair found on the disk. */
const known = ({ knows }: WayShot): Log => STORY.slice(0, knows);

const endsOf = (
  form: Form,
  way: Way,
  { half }: WayShot,
): readonly [left: number, right: number] => [
  mix(form.alone[0], form.beside[way][0], half),
  mix(form.alone[1], form.beside[way][1], half),
];

function repairOf(form: Form, grid: Grid, way: Way, shot: WayShot, price: number): Parts {
  const { strength, half } = shot;
  if (strength === 0) {
    return { still: NOTHING, moving: NOTHING, plates: [] };
  }
  const ends = endsOf(form, way, shot);
  const xOf = (column: Stop["column"]): number => mix(...ends, form.columns[column]);
  const stops = wayOf(known(shot), way, price);
  const parts = walkOf(form, grid, way, {
    stops,
    at: shot.at,
    width: mix(form.card.alone, form.card.beside, half),
    strength,
    xOf,
  });
  const { y, size, words } = form.columnHeads;
  const heads = (["down", "up"] as const).map((column) =>
    typeset<Tone>(`${way} ${column}`, [xOf(column), y], words[column], "muted", "note", {
      size,
      strength,
    }),
  );
  return {
    ...parts,
    still: together([
      roomOf(form, way, ends, NAMES[way], strength),
      { surfaces: [], labels: heads },
      parts.still,
      { surfaces: [], labels: resultsOf(form, way, shot, stops.at(-1)?.price ?? price) },
    ]),
  };
}

/**
 * The price after the repair: large beside a way that is alone, and below two ways. The large one goes
 * before the small one comes, because on its way it would stand between the prices of the repair.
 */
function resultsOf(form: Form, way: Way, shot: WayShot, price: number): readonly Text[] {
  const { result, large } = form;
  const strength = shot.strength * shot.result;
  const words = `${price}`;
  const below: Place = [middle(endsOf(form, way, shot)), result.y];
  if (large === null || shot.half > 0.5) {
    return [
      typeset<Tone>(`${way} result`, below, words, "answer", "count", {
        size: result.size,
        strength: strength * (large === null ? 1 : within(shot.half, 0.6, 1)),
      }),
    ];
  }
  const leaves = strength * (1 - within(shot.half, 0, 0.4));
  return [
    typeset<Tone>(`${way} result`, large.at, words, "answer", "count", {
      size: large.size,
      strength: leaves,
    }),
    typeset<Tone>(`${way} result words`, large.words, "after the repair", "muted", "note", {
      strength: leaves,
    }),
  ];
}

/** The words beside the prices below the rooms. They belong to both ways. */
function resultWords(form: Form, { ways }: Shot): Text {
  const { words } = form.result;
  const strength = Math.max(
    ...WAYS.map((way) => {
      const { strength: shows, result, half } = ways[way];
      return shows * result * (form.large === null ? 1 : within(half, 0.6, 1));
    }),
  );
  return typeset<Tone>("result words", words, "after the repair", "muted", "note", {
    size: form.heads.size,
    anchor: "start",
    strength,
  });
}

/** How much a repair reads a line now: 1 while the page is beside it, and the repair writes the price. */
function readingOf(shot: Shot): readonly number[] {
  return LINES.map((line) =>
    Math.max(
      ...WAYS.map((way) => {
        const { strength, at, result } = shot.ways[way];
        const stops = wayOf(known(shot.ways[way]), way, FIRST);
        const near = stops.map(({ row, writes }, i) =>
          row === line && writes ? smooth(within(Math.abs(at - (i + 1)), 0.75, 0.25)) : 0,
        );
        return strength * (1 - result) * Math.max(...near);
      }),
    ),
  );
}

/** The log on the disk: a line that is not there yet, or that the crash has taken away, is not a line of the log. */
function logOf(form: Form, grid: Grid, shot: Shot, hands: Hands | null): Piece {
  const x = middle(form.disk);
  const reading = readingOf(shot);
  const pill = lineForm(form, grid);
  return together(
    LINES.map((number, i) => {
      const line: Line | undefined = STORY[i];
      const u = shot.lines - i;
      if (line === undefined || u <= 0) {
        return NOTHING;
      }
      const at: Place = [x, grid.y(number)];
      const { name, words } = wordsOf(line);
      if (hands !== null && number > hands.crash) {
        return emptyLine(`line ${number}`, at, pill, 1, {
          text: name === "" ? words : `${name}: ${words}`,
          size: pill.size * 0.8,
        });
      }
      return logLine(
        `line ${number}`,
        at,
        pill,
        { name, words },
        {
          light: Math.max(shot.lights[number], reading[i] ?? 0),
          strength: smooth(within(u, 0, ARRIVES)),
        },
      );
    }),
  );
}

/** The page on the disk. In the story, the first change comes down from the memory. */
function pageOf(form: Form, grid: Grid, shot: Shot, price: number): Parts {
  const card = cardForm(form, grid, form.page);
  const at = pageAt(form, grid);
  const down = smooth(within(shot.early, 0, 0.9));
  const still = pageCard("disk page", at, card, "", down === 1 ? price : FIRST, {
    light: 1,
    strength: 1,
  });
  const ink: Paint<Tone> = "text";
  const name = centered(
    "disk page name",
    [form.disk[0] + form.around + form.line.pad, at[1]],
    "page",
    ink,
    "note",
    { anchor: "start", size: sizeIn(form.line.name, grid.row) },
  );
  if (down === 0 || down === 1) {
    return {
      still: together([still, { surfaces: [], labels: [name] }]),
      moving: NOTHING,
      plates: [],
    };
  }
  const from: Place = [middle(form.alone), grid.y(1)];
  const here = between(from, at, down);
  return {
    still: together([still, { surfaces: [], labels: [name] }]),
    moving: pageCard("copy", here, card, "", price, {
      light: 1,
      strength: 1,
    }),
    plates: [{ key: "plate copy", corners: boxAt(here, card.width + 0.8, card.height + 0.8, 2.8) }],
  };
}

export function draw(form: Form, shot: Shot, hands: Hands | null): Drawing<Tone> {
  const grid = gridOf(form, shot.rows);
  const price = hands?.price ?? storyPrice;
  const parts = [
    memoryOf(form, grid, STORY, shot),
    ...WAYS.map((way) => repairOf(form, grid, way, shot.ways[way], price)),
  ];
  const page = pageOf(form, grid, shot, price);
  const still = together([
    roomOf(form, "disk", form.disk, "disk", 1),
    logOf(form, grid, shot, hands),
    page.still,
    ...parts.map((part) => part.still),
    {
      surfaces: [],
      labels: [
        resultWords(form, shot),
        ...NOTE_IDS.flatMap((id) =>
          noteLines<Tone>(`note ${id}`, form, NOTES[id], "text", afterOther(shot.notes[id])),
        ),
      ],
    },
  ]);
  const moving = together([page.moving, ...parts.map((part) => part.moving)]);
  return drawingOf({
    surfaces: visible(still.surfaces),
    labels: visible(still.labels),
    areas: hands === null ? [] : areasOf(form, grid, hands),
    moving: {
      plates: [...page.plates, ...parts.flatMap(({ plates }) => plates)],
      surfaces: visible(moving.surfaces),
      lines: [],
      labels: visible(moving.labels),
    },
  });
}

function areasOf(form: Form, grid: Grid, { crash, moved, price }: Hands): readonly Area[] {
  const { width, height } = lineForm(form, grid);
  const prices = pricesIn(STORY.slice(0, crash));
  const next = prices[(prices.indexOf(price) + 1) % prices.length] ?? FIRST;
  return [
    ...LINES.filter((line) => line <= OF_PEOPLE).map((line) =>
      areaAt([middle(form.disk), grid.y(line)], [width, height], "round", {
        key: `crash ${line}`,
        label: `The power fails after line ${line}`,
        pressed: moved && line === crash,
        set: { crash: line },
      }),
    ),
    areaAt(pageAt(form, grid), [form.page, form.fills * grid.row], "box", {
      key: "price",
      label: `The page on the disk says ${next}`,
      set: { price: next },
    }),
  ];
}
