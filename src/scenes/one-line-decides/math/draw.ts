/** The picture of a shot, in one of the two forms: one disk, two disks, or the table with all crash places. */
import {
  type Area,
  type Drawing,
  edgesOf,
  inkOn,
  type Line,
  type Paint,
  type Place,
  type Surface,
  shifted,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { mix, mixAll, smooth, unit, within } from "../../../math/motion";
import { type Disk, DONE, repaired } from "../../../math/recovery/disk";
import {
  areaAt,
  blend,
  boxAt,
  centered,
  drawingOf,
  emptyLine,
  type Look,
  logLine,
  NOTHING,
  numberNow,
  type Piece,
  pageCard,
  room,
  type Text,
  type Tone,
  type Turning,
  together,
} from "../../../math/recovery/parts";
import { NOTE_IDS, NOTES, type Shot } from "./film";
import type { ColumnForm, DiskForm, Form } from "./form";
import {
  type Down,
  EARLY_PAGES,
  firstPlace,
  HALF_PLACE,
  IN_ORDER,
  LATE_PAGES,
  LONG,
  type Log,
  linesAt,
  MANY,
  NEVER,
  NEW,
  OLD,
  PAGES,
  type Page,
  PLACES,
  TOO_EARLY,
  turnsAt,
} from "./story";

/** What the person has set while the scene is free. */
export interface Pressed {
  readonly down: Down;
  readonly early: boolean;
}

const NO_LINE = "no line";
const CRASH = "crash";
/** Below the result of a disk. */
const AFTER = "after the repair";
/** The results of a hundred pages. */
const ALL_OLD = "all old";
const ALL_NEW = "all new";
const LINE = 0.5;
/** The line where the result changes. */
const EDGE = 0.8;
/** The space between two cells of a column, and the space that each of them gives to an edge. */
const GAP = 1;
const CELL_RADIUS = 2;
const EDGE_ROOM = 0.9;
/** A line that is shorter looks like a dot. */
const SHORTEST = 2;
/** The space between the word "crash" and its line. */
const AFTER_WORD = 2;
/** A new line of the log comes from above, where the memory is. */
const ABOVE = 5;

/** The small name and the words of each line of the log. */
const LINE_WORDS = IN_ORDER.map((line) =>
  line === DONE
    ? { name: "", words: "Ada is done" }
    : { name: line.page, words: `was ${line.was}, now ${line.now}` },
);
/** What is left of the last line if a crash comes in the middle of it. */
const HALF_WORDS = "Ada is";
/** The early disk has all lines without the last one. */
const EARLY_LINES = linesAt(IN_ORDER, EARLY_PAGES.log.length).map(Number);

const pair = ({ shop, web }: Readonly<Record<Page, number>>): string => `${shop} and ${web}`;

/** The disks of the question, in the order of the answers. */
const DISKS = { early: EARLY_PAGES, late: LATE_PAGES } as const;
const DISK_KEYS = ["early", "late"] as const;
export const DISK_NAMES = DISK_KEYS.map((key) => `The disk with ${pair(DISKS[key].pages)}`);

/** The names of the crash places, for the question about them. */
export const PLACE_NAMES = PLACES.map((place) =>
  place === 0 ? "Before the first line" : place === 1 ? "After one line" : `After ${place} lines`,
);

export function draw(form: Form, shot: Shot, pressed: Pressed | null): Drawing<Tone> {
  const parts = shot.table < 1 ? drawDisks(form, shot) : drawTable(form, shot, pressed);
  return drawingOf({
    ...parts,
    labels: visible([
      centered("disk name", form.name.at, "Disk", "text", "name", {
        anchor: "start",
        size: form.name.size,
        strength: 1 - smooth(within(shot.aside, 0, 0.3)),
      }),
      ...headsOf(form, shot),
      ...(parts.labels ?? []),
      ...NOTE_IDS.map((id) =>
        typeset<Tone>(`note ${id}`, form.notes.at, NOTES[id], "text", "note", {
          anchor: "start",
          size: form.notes.size,
          strength: afterOther(shot.notes[id]),
        }),
      ),
    ]),
  });
}

/* ------------------------------------------------------------------ the disks */

/** The disk of the question, or the disk with its lines on their way to the table. */
interface DiskLook {
  /** The start of the keys of its lines. In the table, the lines have the same keys. */
  readonly lineKey: string;
  readonly lines: readonly number[];
  readonly lineLight: readonly number[];
  readonly pageLight: number;
  readonly strength: number;
  /** The strength of the room, of the pages and of the empty places. They do not go to the table. */
  readonly room: number;
  /** The words in the place of a line that is not there. */
  readonly noLine: { readonly size: number; readonly tone: Paint<Tone> } | null;
}

function drawDisk(key: string, at: Place, form: DiskForm, disk: Disk<Page>, look: DiskLook): Piece {
  return together([
    { surfaces: [room(key, at, form.size, look.room)], labels: [] },
    ...LINE_WORDS.flatMap((words, i) => {
      const place = shifted(at, ...(form.lines[i] ?? [0, 0]));
      const shows = look.lines[i] ?? 0;
      return [
        emptyLine(
          `${key} no line ${i}`,
          place,
          form.line,
          look.room,
          look.noLine !== null && shows === 0 ? { ...look.noLine, text: NO_LINE } : null,
        ),
        logLine(`${look.lineKey} ${i}`, shifted(place, 0, -ABOVE * (1 - shows)), form.line, words, {
          light: look.lineLight[i] ?? 0,
          strength: look.strength * shows,
        }),
      ];
    }),
    ...PAGES.map((page) =>
      pageCard(
        `${key} ${page}`,
        shifted(at, ...form.pages[page]),
        form.page,
        page,
        disk.pages[page],
        { light: look.pageLight, strength: look.room },
      ),
    ),
  ]);
}

/** One disk, then two, and the way of the lines to the table. */
function drawDisks(form: Form, shot: Shot): Partial<Drawing<Tone>> {
  const leaves = 1 - smooth(within(shot.table, 0, 0.3));
  // The lines start after the other disk has left. They go to the side first, and then down.
  const [across, down] = [within(shot.table, 0.2, 0.7), within(shot.table, 0.35, 0.85)].map(smooth);
  const at = mixAll(form.large.at, form.late.at, shot.aside);
  const disk = mixAll(form.large.disk, form.small, shot.aside);
  const late = drawDisk(
    "late",
    at,
    {
      ...disk,
      line: mixAll(disk.line, form.table.line, across ?? 0),
      lines: disk.lines.map((from, i) => {
        const [x, y] = slotOf(form, i + 1);
        // The target is a place in the picture. The lines of a disk have their places from its middle.
        return [mix(from[0], x - at[0], across ?? 0), mix(from[1], y - at[1], down ?? 0)];
      }),
    },
    LATE_PAGES,
    {
      lineKey: "line",
      lines: shot.lines,
      lineLight: shot.light.lines,
      pageLight: shot.light.late,
      strength: 1,
      room: leaves,
      noLine: null,
    },
  );
  const comes = shot.other * leaves;
  const early = drawDisk("early", form.early.at, form.small, EARLY_PAGES, {
    lineKey: "early line",
    lines: EARLY_LINES,
    lineLight: EARLY_LINES.map(() => shot.light.early),
    pageLight: shot.light.early,
    strength: comes,
    room: comes,
    // With the result, the line that is not there is the reason.
    noLine: { size: form.noLine, tone: blend("muted", "text", shot.repair.early) },
  });
  const results = DISK_KEYS.flatMap((key) => {
    const strength = afterOther(shot.repair[key]) * leaves;
    const { result } = form[key];
    return [
      centered(`${key} result`, result, pair(repaired(DISKS[key])), "answer", "title", {
        size: form.resultSize,
        strength,
      }),
      centered(`${key} after`, shifted(result, ...form.after.from), AFTER, "muted", "note", {
        anchor: form.after.anchor,
        size: form.after.size,
        strength,
      }),
    ];
  });
  const both = together([early, late]);
  const rest = drawRows(form, shot);
  return {
    surfaces: visible([...both.surfaces, ...rest.surfaces]),
    lines: visible(rest.lines),
    labels: visible([...both.labels, ...results, ...rest.labels]),
    areas:
      shot.asksDisk === 1
        ? DISK_KEYS.map((key, i) =>
            areaAt(form[key].at, form.small.size, "box", {
              key: `pick ${key}`,
              label: DISK_NAMES[i] ?? "",
              set: { disk: i + 1 },
            }),
          )
        : [],
  };
}

/* ------------------------------------------------------------------ the table */

/** The top of the row of a crash place. */
const topOf = ({ top, cell }: Form["table"], place: number): number => top + place * cell;

/** The place at the start of a row, for the last line before the crash. */
const slotOf = ({ table }: Form, row: number): Place => [
  table.lineX,
  topOf(table, row) + table.lineDown,
];

/** The words above the table: first the parts, then the pages. */
function headsOf({ table }: Form, shot: Shot): readonly Text[] {
  const { y, size, log, words, nameY, nameSize } = table.heads;
  const comes = smooth(within(shot.table, 0.5, 0.9));
  const middle = ({ shop, web }: { shop: ColumnForm; web: ColumnForm }) => (shop.x + web.x) / 2;
  const head = (key: string, at: Place, text: string, strength: number, more = {}) =>
    centered(`${key} head`, at, text, "text", "note", { size, strength, ...more });
  return [
    head("log", log, words.log, comes, { anchor: "start" }),
    head("pages", [middle(table.pages), y], words.pages, shot.pages),
    head("results", [middle(table.results), y], words.results, shot.pages),
    ...PAGES.flatMap((page) =>
      (["pages", "results"] as const).map((group) =>
        centered(`${group} ${page} head`, [table[group][page].x, nameY], page, "muted", "note", {
          size: nameSize,
          strength: shot.pages * (1 - shot.many),
        }),
      ),
    ),
  ];
}

/** The result of a page at a crash place. The order of the lines, or half of a line, can change it. */
function resultAt(page: Page, place: number, { swap, torn }: Shot): Turning {
  const priceIn = (turns: number): number => (place >= turns ? NEW : OLD);
  const from = priceIn(turnsAt(IN_ORDER, page));
  // With half of the last line, no crash place gives the new prices.
  return torn > 0
    ? { from, to: OLD, k: torn }
    : { from, to: priceIn(turnsAt(TOO_EARLY, page)), k: swap };
}

/** The table: each crash place is a row, with the last line before it, the pages, and the result. */
function drawTable(form: Form, shot: Shot, pressed: Pressed | null): Partial<Drawing<Tone>> {
  const { resting, moving } = drawLog(form, shot, fewOf(shot).words);
  const rows = drawRows(form, shot);
  const long = drawLong(form, shot);
  return {
    surfaces: visible([...resting.surfaces, ...rows.surfaces, ...long.surfaces]),
    lines: visible([...rows.lines, ...drawEdges(form, shot)]),
    labels: visible([...resting.labels, ...rows.labels, ...long.labels]),
    areas: [...placeAreas(form, shot), ...freeAreas(form, pressed)],
    moving: {
      plates: [],
      surfaces: visible(moving.surfaces),
      lines: [],
      labels: visible(moving.labels),
    },
  };
}

/** The words of the two changes leave first, and then the words of the hundred come. */
const fewOf = ({ many }: Shot): Shows => ({
  boxes: 1 - many,
  words: 1 - smooth(within(many, 0, 0.5)),
});

/** The rows: first the crashes, at the end of the way of the lines, and then the pages and the results. */
function drawRows(form: Form, shot: Shot) {
  const few = fewOf(shot);
  const comes = smooth(within(shot.table, 0.8, 1));
  // While the lines change their places, they go over the word between them.
  const between = 1 - within(Math.min(shot.swap, 1 - shot.swap), 0, 0.12);
  const marks = PLACES.map((place) =>
    drawMark(form, shot, place, comes * few.words * (place === HALF_PLACE ? between : 1)),
  );
  const cells = drawCells(form, shot, {
    boxes: shot.pages * few.boxes,
    words: shot.pages * few.words,
  });
  const first = noLine(form, 0, comes * few.words);
  return {
    surfaces: cells.surfaces,
    lines: marks.flatMap(({ lines }) => lines),
    labels: [first, ...marks.map(({ word }) => word), ...cells.labels],
  };
}

const noLine = (form: Form, row: number, strength: number, tone: Tone = "muted"): Text =>
  centered(`no line ${row}`, slotOf(form, row), NO_LINE, tone, "note", {
    size: form.noLine,
    strength,
  });

const softly = (label: Text, strength: number): Text => ({
  ...label,
  strength: label.strength * strength,
});

/** The lines of the log. The last line goes over the line of the web, if it moves. */
function drawLog(form: Form, { lines, light, swap, torn }: Shot, few: number) {
  const { table } = form;
  const pieces = IN_ORDER.map((line, i): Piece => {
    const isLast = line === DONE;
    const row = 1 + mix(i, TOO_EARLY.indexOf(line), swap);
    const at = slotOf(form, row);
    const isThere = lines[i] ?? 0;
    const words = LINE_WORDS[i] ?? { name: "", words: "" };
    const bright = light.lines[i] ?? 0;
    // While the last line goes over it, the other line is quiet, and its words are away.
    const free = isLast || i === 0 ? 1 : Math.abs(2 * swap - 1);
    const look: Look = {
      light: bright * free,
      strength: isThere * (isLast ? 1 : few),
    };
    if (isLast && torn > 0) {
      return tornLine(`line ${i}`, at, table.line, words.words, look, torn);
    }
    const piece = logLine(`line ${i}`, at, table.line, words, look);
    // A line can be missing. Its words are away before the other words come.
    return {
      surfaces: piece.surfaces,
      labels: [
        ...piece.labels.map((label) =>
          softly(label, within(isThere, 0.5, 1) * within(free, 0.4, 0.9)),
        ),
        ...(swap === 1 ? [noLine(form, row, few * afterOther(1 - isThere), "text")] : []),
      ],
    };
  });
  const isMoving = swap > 0 && swap < 1;
  return {
    resting: together(isMoving ? pieces.slice(0, -1) : pieces),
    moving: together(isMoving ? pieces.slice(-1) : []),
  };
}

/** The last line, of which only the first half is on the disk. The end of its words is not there. */
function tornLine(
  key: string,
  [x, y]: Place,
  form: DiskForm["line"],
  words: string,
  look: Look,
  torn: number,
): Piece {
  const width = form.width * mix(1, 0.5, torn);
  const whole = 1 - smooth(within(torn, 0, 0.4));
  const middle: Place = [x - (form.width - width) / 2, y];
  const part = logLine(key, middle, { ...form, width }, { name: "", words: HALF_WORDS }, look);
  const full = logLine(key, [x, y], form, { name: "", words }, look);
  return {
    surfaces: part.surfaces,
    labels: [
      ...full.labels.map((label) => softly(label, whole)),
      ...part.labels.map((label) => ({
        ...softly(label, smooth(within(torn, 0.6, 1))),
        key: `${label.key} half`,
      })),
    ],
  };
}

/** From 0 to 1: how much the boxes and the words of a part show. */
interface Shows {
  readonly boxes: number;
  readonly words: number;
}

/** In each row: the two pages on the disk, and the two results of the repair. */
function drawCells({ table }: Form, shot: Shot, few: Shows): Piece {
  return together(
    PLACES.flatMap((place) =>
      PAGES.flatMap((page) => {
        // The page is down from this place on. On its way, it fills one row after the other.
        const isDown = unit(place + 1 - shot.down[page]);
        const shows = shot.rows[place] ?? 0;
        const [bottom, top] = [place + 1, place].map((edge) =>
          edgeAt(page, shot) === edge ? EDGE_ROOM * edgeStrength(shot) : 0,
        );
        return [
          drawCell(
            `${page} page ${place}`,
            table.pages[page],
            table,
            place,
            [0, 0],
            { tone: "page", light: isDown, number: { from: OLD, to: NEW, k: isDown } },
            few,
          ),
          drawCell(
            `${page} result ${place}`,
            table.results[page],
            table,
            place,
            [top ?? 0, bottom ?? 0],
            { tone: "room", light: 0, number: resultAt(page, place, shot) },
            { boxes: shows * few.boxes, words: afterOther(shows) * few.words },
          ),
        ];
      }),
    ),
  );
}

/** One cell with its number. `less` is the space that it gives to an edge at its top and at its bottom. */
function drawCell(
  key: string,
  { x, width }: ColumnForm,
  table: Form["table"],
  place: number,
  [lessTop, lessBottom]: readonly [number, number],
  {
    tone,
    light,
    number,
  }: { readonly tone: "page" | "room"; readonly light: number; readonly number: Turning },
  { boxes, words }: Shows,
): Piece {
  const [top, bottom] = [
    topOf(table, place) + GAP / 2 + lessTop,
    topOf(table, place + 1) - GAP / 2 - lessBottom,
  ];
  const at: Place = [x, (top + bottom) / 2];
  const [price, shows] = numberNow(number);
  return {
    surfaces: [{ key, outline: boxAt(at, width, bottom - top, 2), tone, light, strength: boxes }],
    labels: [
      centered(
        `${key} number`,
        [x, topOf(table, place + 0.5)],
        `${price}`,
        tone === "page" ? inkOn(light) : "answer",
        "count",
        { size: table.numberSize, strength: words * shows },
      ),
    ],
  };
}

/** The crash place where the result of a page changes. It shows when the lines are at their places. */
const edgeAt = (page: Page, { swap }: Shot): number =>
  turnsAt(swap < 0.5 ? IN_ORDER : TOO_EARLY, page);
const edgeStrength = ({ edge, swap }: Shot): number =>
  within(edge, 0.5, 1) * within(Math.abs(2 * swap - 1), 0.5, 1);

/** A line in the color of the result, where the result changes. */
function drawEdges({ table }: Form, shot: Shot): readonly Line<Tone>[] {
  const columns = PAGES.map((page) => ({ ...table.results[page], place: edgeAt(page, shot) }));
  const ends = ({ x, width, place }: (typeof columns)[number]) => ({
    y: topOf(table, place),
    left: x - width / 2,
    right: x + width / 2,
  });
  const [shop, web] = columns.map(ends);
  if (shop === undefined || web === undefined) {
    return [];
  }
  // One edge is one line. Two edges are two lines.
  const parts = shop.y === web.y ? [{ ...shop, right: web.right }] : [shop, web];
  return parts.map(({ y, left, right }, i) => ({
    key: `edge ${i}`,
    points: [
      [left, y],
      [right, y],
    ],
    width: EDGE,
    tone: "answer",
    strength: edgeStrength(shot),
  }));
}

/** A crash: the word after the last line, a line to the pages, and a line from the pages to the results. */
function drawMark({ table }: Form, shot: Shot, place: number, strength: number) {
  const y = topOf(table, place) + table.mark.down;
  const light = shot.marks[place] ?? 0;
  const tone = blend("muted", "text", light);
  const right = ({ x, width }: ColumnForm): number => x + width / 2;
  const left = ({ x, width }: ColumnForm): number => x - width / 2;
  const word = centered(`crash ${place}`, [table.mark.x, y], CRASH, tone, "note", {
    anchor: "start",
    size: table.mark.size,
    strength,
  });
  // Only the crash that the scene talks about has its lines.
  const lines: Line<Tone>[] = [
    [edgesOf(word)[1] + AFTER_WORD, left(table.pages.shop) - 1],
    [right(table.pages.web) + 1, left(table.results.shop) - 1],
  ].map(([from = 0, to = 0], i) => ({
    key: `crash line ${place} ${i}`,
    points: [
      [from, y],
      [to, y],
    ],
    width: LINE,
    tone,
    // Between the two groups of a small picture there is no room for a line.
    strength:
      to - from < SHORTEST
        ? 0
        : strength * light * shot.pages * (i === 0 ? 1 : (shot.rows[place] ?? 0)),
  }));
  return { word, lines };
}

/** The log with a hundred changes. Each page has its own edge, and all results have one. */
function drawLong({ table }: Form, shot: Shot): Piece {
  const strength = shot.many;
  if (strength === 0) {
    return NOTHING;
  }
  const words = smooth(within(strength, 0.5, 1));
  const first = topOf(table, 0) + GAP / 2;
  const last = topOf(table, turnsAt(IN_ORDER, "web"));
  const end = topOf(table, NEVER) - GAP / 2;
  const box = (
    key: string,
    tone: Tone,
    [left, right]: readonly [left: number, right: number],
    [from, to]: readonly [from: number, to: number],
    look: Partial<Look> = {},
  ): Surface<Tone> => ({
    key,
    outline: boxAt([(left + right) / 2, (from + to) / 2], right - left, to - from, CELL_RADIUS),
    tone,
    light: 0,
    strength,
    ...look,
  });
  const sides = ({ shop, web }: { shop: ColumnForm; web: ColumnForm }) =>
    [shop.x - shop.width / 2, web.x + web.width / 2] as const;
  const [left, right] = sides(table.pages);
  const results = sides(table.results);
  const log = [table.lineX - table.line.width / 2, table.lineX + table.line.width / 2] as const;

  // The lines end above the last line, which has the row below them. A page that goes
  // down after the last line stays old in the whole table.
  const yOf = (moment: number): number => mix(first, last - GAP, moment);
  const each = (right - left) / MANY;
  const steps = LONG.flatMap(({ down }, i): Place[] => {
    const y = down < 1 ? mix(end, yOf(down), shot.spread) : end;
    return [
      [left + i * each, y],
      [left + (i + 1) * each, y],
    ];
  });
  // The columns stand in the round corners of their box.
  const floorAt = (x: number): number => {
    const beside = Math.max(0, left + CELL_RADIUS - x, x - (right - CELL_RADIUS));
    return end - CELL_RADIUS + Math.sqrt(CELL_RADIUS ** 2 - Math.min(beside, CELL_RADIUS) ** 2);
  };
  const less = GAP / 2 + EDGE_ROOM * edgeStrength(shot);
  const middle = (a: number, b: number): number => (a + b) / 2;
  const say = (key: string, x: number, y: number, text: string, tone: Tone, size: number): Text =>
    centered(`${key} words`, [x, y], text, tone, "count", { size, strength: words });
  return {
    surfaces: [
      box("long log", "log", log, [first, last - GAP], { light: 1 }),
      box("long pages", "page", [left, right], [first, end]),
      {
        key: "long pages down",
        outline: [
          ...steps.map(([x, y]): Place => [x, Math.min(y, floorAt(x))]),
          ...steps.toReversed().map(([x]): Place => [x, floorAt(x)]),
        ],
        tone: "page",
        light: 1,
        strength: words,
      },
      box("long result old", "room", results, [first, last - less]),
      box("long result new", "room", results, [last + less, end]),
    ],
    labels: [
      say("long log", table.lineX, middle(first, last), `${MANY} lines`, "dark", table.line.size),
      say(
        "long result old",
        middle(...results),
        middle(first, last),
        ALL_OLD,
        "answer",
        table.manySize,
      ),
      say(
        "long result new",
        middle(...results),
        middle(last, end),
        ALL_NEW,
        "answer",
        table.manySize,
      ),
    ],
  };
}

/* ------------------------------------------------------------------ the clicks */

/** The question about the crash places: each place is a row. */
function placeAreas({ table }: Form, shot: Shot): readonly Area[] {
  if (shot.asksPlace !== 1) {
    return [];
  }
  const left = table.lineX - table.line.width / 2;
  const right = table.results.web.x + table.results.web.width / 2;
  return PLACES.map((place) =>
    areaAt(
      [(left + right) / 2, topOf(table, place + 0.5)],
      [right - left, table.cell - GAP],
      "box",
      {
        key: `place ${place}`,
        label: `Crash ${(PLACE_NAMES[place] ?? "").toLowerCase()}`,
        set: { place: place + 1 },
      },
    ),
  );
}

/** At the end, a click on a page sets the crash place from which it is on the disk. */
function freeAreas({ table }: Form, pressed: Pressed | null): readonly Area[] {
  if (pressed === null) {
    return [];
  }
  const log: Log = pressed.early ? TOO_EARLY : IN_ORDER;
  const last = log.indexOf(DONE) + 1;
  return [
    areaAt(
      [table.lineX, topOf(table, last) + table.lineDown],
      [table.line.width, table.line.height],
      "round",
      {
        key: "early",
        label: "Let the last line go down before the line of the web",
        pressed: pressed.early,
        set: { early: 1 },
      },
    ),
    ...PAGES.flatMap((page) =>
      PLACES.filter((place) => place >= firstPlace(log, page)).map((place) =>
        areaAt(
          [table.pages[page].x, topOf(table, place + 0.5)],
          [table.pages[page].width, table.cell - GAP],
          "box",
          {
            key: `${page} ${place}`,
            label: `The ${page} page is on the disk from here on: ${place} ${place === 1 ? "line" : "lines"}`,
            pressed: pressed.down[page] === place,
            set: { [page]: place },
          },
        ),
      ),
    ),
  ];
}
