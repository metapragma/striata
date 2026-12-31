/** The picture of a moment, in one of the two forms. */

import {
  type Area,
  type Drawing,
  edgesOf,
  inkOn,
  type Label,
  type Line,
  type Part,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { mix, smooth, smoother, within } from "../../../math/motion";
import { type PagesForm, placesOf, type Side } from "../../../math/pages/form";
import {
  ALONE,
  addressText,
  arrived,
  cornersOfPage,
  linesTo,
  noteBeside,
  numberAt,
  rowOf,
} from "../../../math/pages/parts";
import { HALF_WORD, noteLines } from "../../../math/parts";
import { type Moment, NOTE_IDS, NOTES, type Reading, TIME_IDS, TIMES } from "./film";
import type { Tone } from "./tones";
import {
  addressOf,
  type Content,
  FILE,
  type Held,
  isContent,
  isInFrame,
  isOnDisk,
  NAMES,
  PAGE,
  PLACE,
  PROGRAMS,
  type Program,
  type Row,
  SHOWN,
  type World,
} from "./world";

type Text = Label<Tone>;

/** The first row of the disk where a page goes that leaves the memory. */
const ROOM = 3;

export interface Form extends PagesForm {
  /** A row that somebody can only read: the number goes to the left, and the word comes beside it. */
  readonly read: { readonly left: number; readonly right: number; readonly size: number };
  /** The times below the disk. */
  readonly times: {
    readonly y: number;
    readonly step: number;
    readonly size: number;
    readonly note: number;
    readonly space: number;
  };
}

/** A copy comes at its source in this part of its way. */
const COMES = 0.05;
const sideOf = (program: Program): Side => (program === "clock" ? -1 : 1);

/** Something changes from one shot to the next one: the old thing goes, and then the new one comes. */
function changed<Item>(
  before: Item,
  after: Item,
  k: number,
  same: (a: Item, b: Item) => boolean = Object.is,
): readonly (readonly [item: Item, strength: number])[] {
  return same(before, after)
    ? [[after, 1]]
    : [
        [before, afterOther(1 - k)],
        [after, afterOther(k)],
      ];
}

/** A read or a write, and how strong the picture shows it. */
interface Shown extends Reading {
  readonly strength: number;
  /** The frame at the end of its way, or null. */
  readonly frame: number | null;
}

const frameOf = (row: Row | undefined): number | null => (isInFrame(row) ? row.frame : null);

function readingsOf({ before, after, k }: Moment): readonly Shown[] {
  const [a, b] = [before.reading, after.reading];
  const frame = ({ program, page }: Reading, { tables }: World) => frameOf(tables[program][page]);
  if (a !== null && b !== null && a.id === b.id) {
    const soft = smoother(k);
    return [
      {
        ...b,
        way: mix(a.way, b.way, soft),
        stopped: mix(a.stopped, b.stopped, soft),
        strength: 1,
        frame: frame(b, after.world),
      },
    ];
  }
  return [
    ...(a === null ? [] : [{ ...a, strength: afterOther(1 - k), frame: frame(a, before.world) }]),
    ...(b === null ? [] : [{ ...b, strength: afterOther(k), frame: frame(b, after.world) }]),
  ];
}

const readingsAt = (readings: readonly Shown[], program: Program, page: number) =>
  readings.filter((reading) => reading.program === program && reading.page === page);
/** If the next instruction is at the same page, the page stays bright. */
function lightOfPage(readings: readonly Shown[], program: Program, page: number): number {
  const [one, next] = readingsAt(readings, program, page);
  return next === undefined ? (one?.strength ?? 0) : 1;
}
const lightOfFrame = (readings: readonly Shown[], frame: number): number =>
  Math.max(
    0,
    ...readings
      .filter((reading) => reading.frame === frame)
      .map(({ strength, way }) => strength * arrived(way)),
  );

/** The two rows show the same number or the same word. The word "read" beside a number is a part of its own. */
const sameRow = (a: Row, b: Row): boolean =>
  isInFrame(a) && isInFrame(b) ? a.frame === b.frame : a === b || (isOnDisk(a) && isOnDisk(b));

/** A program: its pages, its table, and the lines to the frames. */
function programPart(form: Form, moment: Moment, program: Program) {
  const { look, before, after, k } = moment;
  const places = placesOf(form);
  const side = sideOf(program);
  const readings = readingsOf(moment);
  const tables = look.tables[program];
  // The clock is there from the start, and its table comes later. The second clock comes with its table.
  const there = program === "clock" ? 1 : tables;
  const x = { page: side * places.page.middle, tile: side * places.tile.middle } as const;
  const surfaces: Surface<Tone>[] = [];
  const lines: Line<Tone>[] = [];
  const labels: Text[] = [];
  for (let page = 0; page < SHOWN; page += 1) {
    const y = places.row(page);
    const asked = lightOfPage(readings, program, page);
    const [old, now] = [before.world.tables[program][page], after.world.tables[program][page]];
    const [from = "none", to = "none"] = [old, now];
    const used = to !== "none";
    const strength = used ? there : tables;
    // The row gets the color of the program when it leads to a frame.
    const has = mix(Number(isInFrame(from)), Number(isInFrame(to)), smooth(k));
    const light = Math.max(asked, program === "second" ? look.rows : 0) * has;
    const box = (key: string, tone: Tone, more: { light?: number; strength: number }) =>
      rowOf<Tone>(key, form, [x.tile, y], form.tile.width, ALONE, 1, tone, more);
    surfaces.push(
      rowOf<Tone>(
        `${program} page ${page}`,
        form,
        [x.page, y],
        form.page.width,
        ALONE,
        1,
        used ? program : "empty",
        { light: used ? asked : 0, strength },
      ),
      ...(used
        ? []
        : [
            rowOf<Tone>(
              `${program} asks ${page}`,
              form,
              [x.page, y],
              form.page.width,
              ALONE,
              1,
              program,
              { light: 1, strength: asked },
            ),
          ]),
      box(`${program} empty row ${page}`, "empty", { strength: tables }),
      box(`${program} row ${page}`, program, { light, strength: tables * has }),
    );
    labels.push(
      numberAt<Tone>(
        `${program} page ${page}`,
        [x.page, y],
        `${page}`,
        inkOn(asked),
        form.page.number,
        strength,
      ),
    );
    for (const [row, share] of changed<Row>(from, to, k, sameRow)) {
      if (isInFrame(row)) {
        const read = Number(row.read) * look.read;
        const { read: mark, tile } = form;
        labels.push(
          numberAt<Tone>(
            `${program} row ${page}`,
            [x.tile - read * mark.left, y],
            `${row.frame}`,
            inkOn(light),
            tile.number,
            tables * share,
          ),
          typeset<Tone>(
            `${program} read ${page}`,
            [x.tile + mark.right, y + HALF_WORD * mark.size],
            "read",
            inkOn(light),
            "data",
            { size: mark.size, strength: tables * share * afterOther(read) },
          ),
        );
      } else {
        const said = Math.max(asked, row === "later" ? look.later : row === "none" ? look.none : 0);
        const text = isOnDisk(row) ? "disk" : row;
        labels.push(
          typeset<Tone>(
            `${program} ${text} ${page}`,
            [x.tile, y + HALF_WORD * form.text],
            text,
            { from: "muted", to: "text", k: said },
            "data",
            { size: form.text, strength: afterOther(tables) * share },
          ),
        );
      }
    }
    // The end of the line goes with the row to another frame.
    const [a, b] = [frameOf(from), frameOf(to)];
    const end = b ?? a;
    if (end !== null) {
      const start = a ?? end;
      const [way = 0, shown = 0] =
        readingsAt(readings, program, page)
          .map((reading) => [reading.way, reading.strength] as const)
          .find(([done, strength]) => done > 0 && strength > 0) ?? [];
      lines.push(
        ...linesTo<Tone>(
          `${program} ${page}`,
          [side * places.tile.inner, y],
          [side * form.frame.half, mix(places.row(start), places.row(end), smoother(k))],
          { quiet: "muted", tone: program },
          { strength: tables * has, way, light: shown },
        ),
      );
    }
  }
  const heads = [
    ["page", x.page],
    ["frame", x.tile],
  ] as const;
  labels.push(
    typeset<Tone>(
      `${program} name`,
      [side * form.half, form.name.y],
      NAMES[program],
      "text",
      "name",
      {
        anchor: side < 0 ? "start" : "end",
        size: form.name.size,
        strength: afterOther(there),
      },
    ),
    ...heads.map(([text, at]) =>
      typeset<Tone>(`${program} head ${text}`, [at, form.head.y], text, "text", "note", {
        size: form.head.size,
        strength: tables,
      }),
    ),
  );
  return { surfaces, lines, labels };
}

/** A place for the content of a page: a frame, or a row of the disk. */
interface Spot {
  readonly column: "memory" | "disk";
  readonly row: number;
}

/** Where a page is in a world. null: it is not there. */
function spotOf({ frames, moved }: World, id: string): Spot | null {
  const frame = frames.findIndex((held) => isContent(held) && held.id === id);
  if (frame >= 0) {
    return { column: "memory", row: frame };
  }
  const n = moved.findIndex((content) => content.id === id);
  return n < 0 ? null : { column: "disk", row: ROOM + n };
}
const contentsOf = ({ frames, moved }: World): readonly Content[] => [
  ...frames.filter(isContent),
  ...moved,
];
/** Where a new page starts: a copy starts at its source. null: it comes at its own place. */
const sourceOf = ({ from }: Content): Spot | null =>
  typeof from === "string"
    ? null
    : "file" in from
      ? { column: "disk", row: from.file }
      : { column: "memory", row: from.frame };

/** The pages in the memory and on the disk, and their way from one place to another. */
function contentPart(form: Form, moment: Moment) {
  const { look, before, after, k } = moment;
  const places = placesOf(form);
  const readings = readingsOf(moment);
  const frame = 2 * form.frame.half;
  const column = form.half - places.tile.inner;
  const lights: Readonly<Record<string, number>> = look.lights;
  const surfaces: Surface<Tone>[] = [];
  const labels: Text[] = [];
  /** A page on its way lies over all other things. */
  const moving = { surfaces: [] as Surface<Tone>[], labels: [] as Text[] };
  /** For each frame, how much of it a page covers. */
  const covered = new Map<number, number>();

  /** A page: its box, its word, and its number. In a frame, it has the number of the frame. */
  const draw = (
    key: string,
    [middle, y]: Place,
    width: number,
    program: Program,
    words: readonly (readonly [string, number])[],
    numbers: readonly (readonly [string, number])[],
    light: number,
    strength: number,
    layer: { readonly surfaces: Surface<Tone>[]; readonly labels: Text[] } = { surfaces, labels },
  ) => {
    const left = middle - width / 2;
    layer.surfaces.push(
      rowOf<Tone>(key, form, [middle, y], width, ALONE, 1, program, { light, strength }),
    );
    layer.labels.push(
      ...numbers.map(([text, share]) =>
        numberAt<Tone>(
          `${key} number ${text}`,
          [left + form.frame.number, y],
          text,
          inkOn(light),
          form.page.number,
          strength * share,
        ),
      ),
      ...words.map(([text, share]) =>
        typeset<Tone>(
          `${key} word`,
          [left + form.frame.word, y + HALF_WORD * form.text],
          text,
          inkOn(light),
          "data",
          { anchor: "start", size: form.text, strength: strength * share },
        ),
      ),
    );
  };

  const place = ({ column: name, row }: Spot): Place => [
    name === "memory" ? 0 : form.half - column / 2,
    places.row(row),
  ];
  const [old, now] = [contentsOf(before.world), contentsOf(after.world)];
  const all = [...now, ...old.filter(({ id }) => !now.some((one) => one.id === id))];
  const items = all.map((content) => {
    const was = old.find(({ id }) => id === content.id);
    const start = was === undefined ? sourceOf(content) : spotOf(before.world, content.id);
    const end = spotOf(after.world, content.id) ?? start;
    const from = start ?? end ?? { column: "memory", row: 0 };
    const to = end ?? from;
    const stays = now.some(({ id }) => id === content.id);
    // A page from nowhere comes at its place. A copy is there at once, on its source.
    const strength = !stays
      ? afterOther(1 - k)
      : was === undefined && start === null
        ? smooth(k)
        : was === undefined
          ? smooth(within(k, 0, COMES))
          : 1;
    return { content, was, from, to, strength };
  });

  for (const [page, word] of FILE.entries()) {
    const id = `file ${page}`;
    const [middle, y] = place({ column: "disk", row: page });
    draw(
      id,
      [middle, y],
      column,
      "clock",
      [[word, 1]],
      [[`${page}`, 1]],
      lights[id] ?? 0,
      look.disk,
    );
  }

  for (const { content, was, from, to, strength } of items) {
    const { id, by, page, word } = content;
    const [a, b] = [place(from), place(to)];
    const soft = smoother(k);
    const crosses = from.column !== to.column;
    // Between the disk and the memory, a page first goes to the height of its new place, beside the
    // memory. Then it goes in. On the way out, it is the other way round.
    const toMemory = to.column === "memory";
    const t = toMemory ? k : 1 - k;
    const [up, into] = [smooth(within(t, 0, 0.55)), smooth(within(t, 0.5, 1))];
    const [out, inner] = toMemory ? [a, b] : [b, a];
    const width = crosses ? mix(column, frame, into) : toMemory ? frame : column;
    const beside = form.frame.half + 1.5 + width / 2;
    const at: Place = crosses
      ? [mix(mix(out[0], Math.min(out[0], beside), up), inner[0], into), mix(out[1], inner[1], up)]
      : [b[0], mix(a[1], b[1], soft)];
    const inside = crosses ? into : toMemory ? 1 : 0;
    const row = toMemory ? to.row : from.row;
    const light = Math.max(
      lights[id] ?? 0,
      // A copy starts with the light of its source.
      was === undefined && from.column === "disk" ? (lights[`file ${from.row}`] ?? 0) : 0,
      inside === 1 ? lightOfFrame(readings, row) : 0,
    );
    const shown = strength * (inside === 0 ? look.disk : mix(look.disk, 1, inside));
    if (inside > 0) {
      // A copy goes from frame to frame. It covers the new one only at the end of its way.
      const above = crosses ? 1 : Math.max(0, 1 - Math.abs(at[1] - b[1]) / form.row);
      covered.set(row, inside * shown * above);
    }
    // The word "taken" of the frame goes first.
    const comes = was === undefined && !crosses && from.row === to.row;
    // A write puts its word there when it comes to the frame.
    const write = Math.max(
      0,
      ...readings.filter(({ frame }) => frame === row).map(({ way }) => way),
    );
    const words = changed(was === undefined ? word : was.word, word, arrived(write)).map(
      ([text, share]) => [text ?? "zeros", comes ? afterOther(k) : share] as const,
    );
    const numbers = crosses
      ? changed(`${page}`, `${row}`, inside)
      : toMemory
        ? changed(`${from.row}`, `${to.row}`, k)
        : ([[`${page}`, 1]] as const);
    // A page that comes at its place lies over the number of its frame.
    const away = (was === undefined || crosses || from.row !== to.row) && k > 0 && k < 1;
    const layer = away ? moving : { surfaces, labels };
    draw(id, at, width, by, words, numbers, light, shown, layer);
  }
  return { surfaces, labels, moving, covered };
}

const kindOf = (held: Held | undefined) => (isContent(held) ? "page" : (held ?? "free"));

/** The memory without its pages. */
function memoryPart(
  form: Form,
  { look, before, after, k }: Moment,
  covered: ReadonlyMap<number, number>,
) {
  const places = placesOf(form);
  const width = 2 * form.frame.half;
  const surfaces: Surface<Tone>[] = [];
  const labels: Text[] = [];
  for (const [frame, held] of after.world.frames.entries()) {
    const y = places.row(frame);
    const [from, to] = [kindOf(before.world.frames[frame]), kindOf(held)];
    const box = (name: string, tone: Tone, strength: number) =>
      rowOf<Tone>(`${name} ${frame}`, form, [0, y], width, ALONE, 1, tone, { strength });
    /** What comes is there early, and what goes stays until the new thing covers it. */
    const share = (kind: string): number =>
      from === to
        ? Number(to === kind)
        : to === kind
          ? smooth(within(k, 0, 0.5))
          : from === kind
            ? 1 - smooth(within(k, 0.6, 1))
            : 0;
    surfaces.push(
      box("frame", "empty", 1),
      box("other", "other", share("other")),
      box("system", "system", Math.max(share("system"), share("taken"))),
    );
    labels.push(
      numberAt<Tone>(
        `frame ${frame}`,
        [places.frame.number, y],
        `${frame}`,
        "text",
        form.page.number,
        // It stays until a page lies on it.
        1 - smooth(within(covered.get(frame) ?? 0, 0.75, 1)),
      ),
      ...changed(from, to, k)
        .filter(([kind]) => kind !== "page")
        .map(([kind, strength]) =>
          typeset<Tone>(
            `${kind} ${frame}`,
            [places.frame.word, y + HALF_WORD * form.text],
            kind,
            kind === "system" || kind === "taken"
              ? "text"
              : { from: "muted", to: "text", k: kind === "free" ? look.free : 0 },
            "data",
            { anchor: "start", size: form.text, strength },
          ),
        ),
    );
  }
  labels.push(
    typeset<Tone>("memory", [0, form.name.y], "memory", "text", "name", { size: form.name.size }),
    typeset<Tone>(
      "memory head frame",
      [places.frame.number, form.head.y],
      "frame",
      "text",
      "note",
      {
        size: form.head.size,
      },
    ),
  );
  return { surfaces, labels };
}

/** The name of the disk, its two parts, and the empty place for a page that leaves the memory. */
function diskPart(form: Form, { look }: Moment) {
  const places = placesOf(form);
  const width = form.half - places.tile.inner;
  const left = places.tile.inner;
  const head = (key: string, y: number, text: string, strength: number): Text =>
    typeset<Tone>(`disk ${key}`, [left, y], text, "text", "note", {
      anchor: "start",
      size: form.head.size,
      strength,
    });
  return {
    surfaces: [
      rowOf<Tone>("room", form, [left + width / 2, places.row(ROOM)], width, ALONE, 1, "empty", {
        strength: look.room,
      }),
    ],
    labels: [
      typeset<Tone>("disk", [form.half, form.name.y], "disk", "text", "name", {
        anchor: "end",
        size: form.name.size,
        strength: afterOther(look.disk),
      }),
      head("file", form.head.y, "program file", look.disk),
      head("room", places.row(ROOM) - form.row / 2 - 1.1, "moved out", look.room),
    ],
  };
}

/** The addresses below the pages: what a program reads or writes, and the place in the memory. */
function addressPart(form: Form, moment: Moment): readonly Text[] {
  return readingsOf(moment).flatMap(
    ({ id, program, page, word, way, stopped, ended, strength, frame }) => {
      const side = sideOf(program);
      const digits: readonly Part<Tone>[] = [
        { text: `${page}`, tone: program },
        { text: `${PLACE}`, tone: "text" },
      ];
      const line = (
        name: string,
        at: number,
        text: string | readonly Part<Tone>[],
        tone: Tone,
        note: string | null,
        shown: number,
      ): readonly Text[] => {
        const main = addressText<Tone>(`${id} ${name}`, form, side, at, text, tone, shown);
        return note === null
          ? [main]
          : [
              main,
              noteBeside<Tone>(`${id} ${name} note`, form, side, at, main, note, "text", shown),
            ];
      };
      const comes = strength * arrived(way);
      return [
        ...line("address", 0, digits, "text", word === null ? "reads" : `writes ${word}`, strength),
        ...line(
          "stopped",
          1,
          ended ? "ended" : "stopped",
          "answer",
          null,
          strength * afterOther(stopped),
        ),
        ...(frame === null
          ? []
          : line("place", 1, `${frame * PAGE + PLACE}`, "answer", `frame ${frame}`, comes)),
      ];
    },
  );
}

/** How long a touch took. */
const timesPart = (form: Form, { look }: Moment): readonly Text[] =>
  TIME_IDS.flatMap((id, i) => {
    const { y, step, size, note, space } = form.times;
    const strength = afterOther(look.times[id]);
    const time = typeset<Tone>(
      `time ${id}`,
      [form.half, y + i * step],
      `${TIMES[id].ns.toLocaleString("en-US")} ns`,
      "text",
      "title",
      { anchor: "end", size, strength },
    );
    return [
      time,
      typeset<Tone>(
        `time ${id} note`,
        [edgesOf(time)[0] - space, y + i * step],
        TIMES[id].note,
        "text",
        "note",
        { anchor: "end", size: note, strength },
      ),
    ];
  });

/** In the last step, a click on a page writes there. `pick` is the number of the page, from 1. */
export const pickOf = (program: Program, page: number): number =>
  PROGRAMS.indexOf(program) * SHOWN + page + 1;

function areasOf(form: Form, { look }: Moment, pick: number): readonly Area[] {
  if (look.own === 0) {
    return [];
  }
  return PROGRAMS.flatMap((program) =>
    Array.from({ length: SHOWN }, (_, page): Area => {
      const own = pickOf(program, page);
      return {
        key: `${program} ${page}`,
        corners: cornersOfPage(form, sideOf(program), page),
        label: `Write to the address ${addressOf(page)} of ${NAMES[program]}`,
        pressed: pick === own,
        tabStop: true,
        set: { pick: own },
      };
    }),
  );
}

export function draw(form: Form, moment: Moment, pick: number): Drawing<Tone> {
  const contents = contentPart(form, moment);
  const memory = memoryPart(form, moment, contents.covered);
  const disk = diskPart(form, moment);
  const programs = PROGRAMS.map((program) => programPart(form, moment, program));
  const parts = [memory, disk, ...programs, contents];
  return {
    boxes: [],
    surfaces: visible(parts.flatMap(({ surfaces }) => surfaces)),
    lines: visible(programs.flatMap(({ lines }) => lines)),
    dots: [],
    labels: visible([
      ...parts.flatMap(({ labels }) => labels),
      ...addressPart(form, moment),
      ...timesPart(form, moment),
      ...NOTE_IDS.flatMap((id) =>
        noteLines<Tone>(`note ${id}`, form, NOTES[id], "text", afterOther(moment.look.notes[id])),
      ),
    ]),
    areas: areasOf(form, moment, pick),
    moving: {
      plates: [],
      lines: [],
      surfaces: visible(contents.moving.surfaces),
      labels: visible(contents.moving.labels),
    },
  };
}
