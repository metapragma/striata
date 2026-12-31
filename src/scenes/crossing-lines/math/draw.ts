/** The picture of a moment, in one of the two forms. */
import { bill, count } from "../../../math/disk/bill";
import { DEVICES, type Pieces, timeFor } from "../../../math/disk/time";
import {
  type Area,
  type Drawing,
  edgesOf,
  inkOn,
  type Label,
  type Line,
  type Paint,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { mix, smooth, unit, within } from "../../../math/motion";
import { roundedBox } from "../../../math/outline";
import { HALF } from "../../../math/parts";
import { type Range, rangeAfter } from "../../../math/range";
import { ASKED, BILLS, type BillId, NOTE_IDS, NOTES, type Shot } from "./film";
import type { Form } from "./form";
import { byIndex, sortedFirst, WHOLE } from "./large";
import {
  BLOCKS,
  blockAt,
  blocksOf,
  COUNT,
  FILE_NAMES,
  FILES,
  IN_BLOCK,
  INDEXES,
  KEYS,
  type Key,
  placeIn,
  ROWS,
  rowsOf,
  sortedLike,
} from "./table";
import type { Tone } from "./tones";

type Text = Label<Tone>;

/** Half of the height of the small letters and the capital letters together. */
const HALF_WORD = 0.35;
/** The space between two rows, and between a row and the edge of its block. */
const GAP = 0.45;
/** The part of the reading of a row in which the line goes to its block. Then the block comes. */
const ON_THE_WAY = 0.6;

/** What the person has selected in the last step. */
export interface Own {
  readonly key: Key;
  readonly range: Range;
  /** The order of the file: its place in `FILES`. */
  readonly order: number;
  /** True: the places are sorted before the reading. */
  readonly sorted: boolean;
}

export interface Moment {
  readonly shot: Shot;
  readonly own: Own;
}

/** The part of the way of a row on which its text goes away, before it lies on the text of another row. */
const PARKING = 0.06;
/** A text goes away while its row is on the way to a new place, and then it comes back. */
const parked = (k: number): number => 1 - smooth(within(Math.min(k, 1 - k), 0, PARKING));

/** The file on its way from one order to another. */
interface FileState {
  readonly from: number;
  readonly to: number;
  readonly k: number;
}

/** What a question reads through one index at this moment. */
export interface Question {
  readonly key: Key;
  readonly range: Range;
  /** The rows in the order of the reading. */
  readonly rows: readonly number[];
  /** The block of each of these rows. */
  readonly blocks: readonly number[];
  /** For each of these rows: how much of its reading is done. */
  readonly done: readonly number[];
  /** 1: the picture is about this question now. */
  readonly light: number;
  /** 1: what the question has read is there. It goes away as it is, and does not run backwards. */
  readonly kept: number;
  /** 1: the entries of the question are a list of their own, and the rest of the index is quiet. */
  readonly listed: number;
  /** 0: the entries have the order of the index. 1: the places are sorted. */
  readonly sorted: number;
}

const fileOf = ({ shot, own }: Moment): FileState =>
  shot.own > 0 ? { from: own.order, to: own.order, k: 0 } : { from: 0, to: 1, k: shot.turned };
const orderNow = ({ from, to, k }: FileState): readonly number[] =>
  FILES[k > 0.5 ? to : from] ?? INDEXES.id;

type State = Pick<Question, "range" | "light" | "kept" | "listed" | "sorted"> & {
  /** How many of the rows are read. */
  readonly read: number;
};

/**
 * What the picture shows of an index: the question of the film, or in the last step the question of
 * the person. There, the film leaves the other index, and that index has its own order again.
 */
function stateOf({ shot, own }: Moment, key: Key): State {
  if (shot.own === 0) {
    const [listed, sorted] = key === "name" ? [shot.listed, shot.list] : [0, 0];
    return {
      range: ASKED[key],
      light: shot.asks[key],
      kept: 1 - shot.gone[key],
      listed,
      sorted,
      read: shot.read[key],
    };
  }
  if (own.key === key) {
    const sorted = own.sorted ? 1 : 0;
    return { range: own.range, light: 1, kept: 1, listed: sorted, sorted, read: COUNT };
  }
  return {
    range: ASKED[key],
    light: 0,
    kept: 1 - shot.own,
    listed: 0,
    sorted: 0,
    read: shot.read[key],
  };
}

/** The question to one of the indexes. */
export function questionOf(moment: Moment, key: Key): Question {
  const file = orderNow(fileOf(moment));
  const { read, ...state } = stateOf(moment, key);
  const { range, sorted } = state;
  const inOrder = rowsOf(key, range);
  const rows = sorted > 0.5 ? sortedLike(file, inOrder) : inOrder;
  return {
    ...state,
    key,
    rows,
    blocks: blocksOf(file, rows),
    done: rows.map((_, i) => unit(read - i)),
  };
}

/** The entries of an index, with their places: in the index, and with the places of the question sorted. */
function entriesOf(moment: Moment, { key, range }: Question) {
  const inOrder = rowsOf(key, range);
  const like = sortedLike(orderNow(fileOf(moment)), inOrder);
  return INDEXES[key].map((row, place) => {
    const asked = inOrder.includes(row);
    return { row, place, asked, sorted: asked ? range.from - 1 + like.indexOf(row) : place };
  });
}

/** The rows in one block, one after the other: the question reads the block one time for all of them. */
interface Visit {
  readonly block: number;
  /** The number of the first of these rows in the reading. */
  readonly first: number;
  /** How many of these rows are read. */
  readonly rows: number;
}

export function visitsOf({ blocks, done }: Question): readonly Visit[] {
  const visits: Visit[] = [];
  for (const [i, block] of blocks.entries()) {
    const here = smooth(within(done[i] ?? 0, ON_THE_WAY, 1));
    const last = visits.at(-1);
    if (last !== undefined && last.block === block) {
      visits[visits.length - 1] = { ...last, rows: last.rows + here };
    } else {
      visits.push({ block, first: i, rows: here });
    }
  }
  return visits;
}

/** How many blocks the question has read. */
export const readSoFar = (question: Question): number =>
  visitsOf(question).filter(({ rows }) => rows >= 0.5).length;

/** Left of the file is the index by id, and right of it the index by name. */
const sideOf = (key: Key): -1 | 1 => (key === "id" ? -1 : 1);

function placesOf(form: Form) {
  const { top, row, between, half, tile, index, file } = form;
  const height = COUNT * row + (BLOCKS - 1) * between;
  const inFile = (place: number): number =>
    top + (place + 0.5) * row + (blockAt(place) - 1) * between;
  const inner = half - tile.width - index.space;
  return {
    /** The middle of a row in the file, and of an entry in an index. */
    inFile,
    /** The entries of an index are equally far from each other, because it has other blocks. */
    inIndex: (place: number): number => top + ((place + 0.5) / COUNT) * height,
    entry: height / COUNT,
    block: (block: number): number =>
      (inFile((block - 1) * IN_BLOCK) + inFile(block * IN_BLOCK - 1)) / 2,
    /** The ways from the middle of the picture to the inner edge of an index, and to its middle. */
    index: { inner: inner - index.width, middle: inner - index.width / 2 },
    tile: half - tile.width / 2,
    row: { left: -file.half + file.margin, width: 2 * file.half - file.margin - GAP },
  };
}

type Places = ReturnType<typeof placesOf>;

/** One of the two indexes, with its lines and with the list of the blocks that it reads. */
function indexOf(form: Form, places: Places, moment: Moment, key: Key) {
  const { shot } = moment;
  const question = questionOf(moment, key);
  const { rows, blocks, done, light, kept, listed, sorted, range } = question;
  const side = sideOf(key);
  const strength = afterOther(shot.there) * smooth(shot.shows[key]);
  const file = fileOf(moment);

  const surfaces: Surface<Tone>[] = [];
  const lines: Line<Tone>[] = [];
  const labels: Text[] = [];
  const height = places.entry - GAP;
  const radius = 0.7;

  for (const entry of entriesOf(moment, question)) {
    const { row } = entry;
    const { id, name } = ROWS[row] ?? { id: 0, name: "" };
    const asked = entry.asked ? light : 0;
    const moves = entry.sorted !== entry.place;
    const y = mix(places.inIndex(entry.place), places.inIndex(entry.sorted), sorted);
    const read = rows.indexOf(row);
    const quiet = shot.again * (blocks[read] === 1 ? 0 : 1);
    const bright = asked * (1 - quiet);
    const here = strength * (entry.asked ? 1 : 1 - 0.7 * listed);
    surfaces.push({
      key: `${key} ${id}`,
      outline: roundedBox(
        [side * places.index.middle, y],
        [form.index.width, height],
        [radius, radius, radius, radius],
      ),
      tone: "index",
      light: bright,
      strength: here,
    });
    labels.push(
      typeset<Tone>(
        `${key} ${id}`,
        [side * places.index.middle, y + HALF_WORD * form.text],
        key === "id" ? `${id}` : name,
        inkOn(bright),
        "data",
        {
          size: form.text,
          // The other entries of the index are quiet, but a person can still read them.
          strength: strength * (entry.asked ? 1 : 1 - 0.4 * listed) * (moves ? parked(sorted) : 1),
        },
      ),
    );
    const left = 1 - smooth(within(done[read] ?? 0, 0, ON_THE_WAY));
    labels.push(
      typeset<Tone>(
        `${key} place ${id}`,
        [side * places.tile, y + HALF * form.tile.number],
        `${blocks[read] ?? ""}`,
        "text",
        "count",
        // The number goes before the piece of the list comes. This piece has the same number.
        {
          size: form.tile.number,
          strength: entry.asked
            ? here * afterOther(listed) * left * (moves ? parked(sorted) : 1)
            : 0,
        },
      ),
    );

    const start: Place = [side * places.index.inner, y];
    const end: Place = [
      side * form.file.half,
      mix(
        places.inFile(placeIn(FILES[file.from] ?? [], row)),
        places.inFile(placeIn(FILES[file.to] ?? [], row)),
        file.k,
      ),
    ];
    lines.push({
      key: `${key} ${id}`,
      points: [start, end],
      width: mix(0.2, 0.3, asked),
      tone: "muted",
      strength: here * mix(0.35, 0.8, bright),
    });
    const way = smooth(within(done[read] ?? 0, 0, ON_THE_WAY));
    lines.push({
      key: `${key} ${id} read`,
      points: [start, [mix(start[0], end[0], way), mix(start[1], end[1], way)]],
      width: 0.6,
      tone: "index",
      strength: way > 0 ? strength * bright * smooth(kept) : 0,
    });
  }

  const visits = visitsOf(question);
  for (const visit of visits) {
    const top = places.inIndex(range.from - 1 + visit.first) - height / 2;
    const long = height + (Math.max(visit.rows, 1) - 1) * places.entry;
    const bright = light * (1 - shot.again * (visit.block === 1 ? 0 : 1));
    const shown = strength * smooth(kept) * unit(visit.rows);
    surfaces.push({
      key: `${key} visit ${visit.first}`,
      outline: roundedBox(
        [side * places.tile, top + long / 2],
        [form.tile.width, long],
        [radius, radius, radius, radius],
      ),
      tone: "row",
      light: bright,
      strength: shown,
    });
    labels.push(
      typeset<Tone>(
        `${key} visit ${visit.first}`,
        [side * places.tile, top + long / 2 + HALF * form.tile.number],
        `${visit.block}`,
        inkOn(bright),
        "count",
        { size: form.tile.number, strength: shown },
      ),
    );
  }

  labels.push(
    ...headOf(form, key, file, afterOther(1 - listed)).map((text) => faded(text, strength)),
    typeset<Tone>(
      `${key} list`,
      [side * form.half, form.head.y],
      "list of places",
      "text",
      "note",
      {
        anchor: side < 0 ? "start" : "end",
        size: form.head.size,
        strength: strength * afterOther(listed),
      },
    ),
    ...counted(form, `${key} count`, readSoFar(question), {
      side,
      // The number comes when the first block is read.
      strength: strength * smooth(kept) * afterOther(visits[0]?.rows ?? 0),
      tone: countTone(light, shot.own > 0 ? 1 : shot.answer[key]),
    }),
  );
  return { surfaces, lines, labels };
}

/** A number is quiet if the picture is about something else now, and cream if it is the answer. */
const countTone = (light: number, answer: number): Paint<Tone> =>
  light === 1
    ? { from: "text", to: "answer", k: answer }
    : { from: "muted", to: "answer", k: light };

const faded = (text: Text, strength: number): Text => ({
  ...text,
  strength: text.strength * strength,
});

/** Does the file have the order of this index? Then the index is a clustering index. */
const follows = (order: number, key: Key): boolean =>
  (FILES[order] === INDEXES.id) === (key === "id");

/** The name of an index, and above it its kind. The kind changes with the order of the file. */
function headOf(
  form: Form,
  key: Key,
  { from, to, k }: FileState,
  strength: number,
): readonly Text[] {
  const side = sideOf(key);
  const word = (name: string, y: number, text: string, own: number): Text =>
    typeset<Tone>(`${key} ${name}`, [side * form.half, y], text, "text", "note", {
      anchor: side < 0 ? "start" : "end",
      size: form.head.size,
      strength: strength * own,
    });
  const kind = (order: number, own: number): Text => {
    const text = follows(order, key) ? "clustering" : "secondary";
    return word(text, form.head.kind, text, own);
  };
  return [
    word("head", form.head.y, `index by ${key}`, 1),
    ...(follows(from, key) === follows(to, key)
      ? [kind(from, 1)]
      : [kind(from, afterOther(1 - k)), kind(to, afterOther(k))]),
  ];
}

/** A large number of blocks below a part of the picture, with a word in small letters behind it. */
function counted(
  form: Form,
  key: string,
  blocks: number,
  {
    side,
    strength,
    tone,
    unitOf = blocks === 1 ? "block read" : "blocks read",
  }: {
    readonly side: -1 | 0 | 1;
    readonly strength: number;
    readonly tone: Paint<Tone>;
    readonly unitOf?: string;
  },
): readonly Text[] {
  const { y, size, unit: small } = form.count;
  const space = 0.55 * small;
  const number = (x: number, anchor: "start" | "end"): Text =>
    typeset<Tone>(key, [x, y], `${blocks}`, tone, "title", { anchor, size, strength });
  const word = (x: number, anchor: "start" | "end"): Text =>
    typeset<Tone>(`${key} unit`, [x, y], unitOf, "text", "note", { anchor, size: small, strength });
  if (side > 0) {
    const last = word(form.half, "end");
    return [number(edgesOf(last)[0] - space, "end"), last];
  }
  const first = number(0, "start");
  const wide = edgesOf(word(edgesOf(first)[1] + space, "start"))[1];
  const start = side < 0 ? -form.half : -wide / 2;
  const placed = number(start, "start");
  return [placed, word(edgesOf(placed)[1] + space, "start")];
}

/** The blocks of the file with their rows. */
function filePart(form: Form, places: Places, moment: Moment) {
  const { shot } = moment;
  const strength = afterOther(shot.there);
  const file = fileOf(moment);
  const questions = KEYS.map((key) => questionOf(moment, key));
  const { half, margin } = form.file;
  const surfaces: Surface<Tone>[] = [];
  const labels: Text[] = [];

  for (let block = 1; block <= BLOCKS; block += 1) {
    const outline = roundedBox(
      [0, places.block(block)],
      [2 * half, IN_BLOCK * form.row + GAP],
      [1.2, 1.2, 1.2, 1.2],
    );
    surfaces.push(
      { key: `block ${block}`, outline, tone: "empty", light: 0, strength },
      {
        key: `memory ${block}`,
        outline,
        tone: "index",
        light: 0,
        strength: strength * shot.memory * inMemory(questions, block),
      },
    );
    labels.push(
      typeset<Tone>(
        `block ${block}`,
        [-half + margin / 2, places.block(block) + HALF * form.file.number],
        `${block}`,
        "text",
        "count",
        { size: form.file.number, strength },
      ),
    );
  }

  const [now, then] = [FILES[file.from] ?? [], FILES[file.to] ?? []];
  for (const [row, { id, name }] of ROWS.entries()) {
    const y = mix(places.inFile(placeIn(now, row)), places.inFile(placeIn(then, row)), file.k);
    const light = Math.max(
      ...questions.map(({ rows, blocks, done, light: asked, kept }) => {
        const at = rows.indexOf(row);
        const other = shot.again * (blocks[at] === 1 ? 0 : 1);
        return asked * smooth(kept) * (1 - other) * smooth(within(done[at] ?? 0, ON_THE_WAY, 1));
      }),
    );
    const { left, width } = places.row;
    surfaces.push({
      key: `row ${id}`,
      outline: roundedBox([left + width / 2, y], [width, form.row - GAP], [0.7, 0.7, 0.7, 0.7]),
      tone: "row",
      light,
      strength,
    });
    const moves = placeIn(now, row) !== placeIn(then, row);
    const more = {
      size: form.text,
      strength: strength * (moves ? parked(file.k) : 1),
    };
    const baseline = y + HALF_WORD * form.text;
    labels.push(
      typeset<Tone>(
        `row ${id} id`,
        [left + form.file.id, baseline],
        `${id}`,
        inkOn(light),
        "data",
        {
          ...more,
          anchor: "end",
        },
      ),
      typeset<Tone>(
        `row ${id} name`,
        [left + form.file.name, baseline],
        name,
        inkOn(light),
        "data",
        {
          ...more,
          anchor: "start",
        },
      ),
    );
  }

  const head = (order: number, own: number): Text =>
    typeset<Tone>(
      `file ${order}`,
      [0, form.head.y],
      `file by ${FILE_NAMES[order]}`,
      "text",
      "note",
      { size: form.head.size, strength: strength * own },
    );
  labels.push(
    ...(file.from === file.to
      ? [head(file.from, 1)]
      : [head(file.from, afterOther(1 - file.k)), head(file.to, afterOther(file.k))]),
    ...counted(form, "file count", BLOCKS, {
      side: 0,
      strength: strength * afterOther(shot.whole),
      tone: "text",
      unitOf: form.count.whole,
    }),
  );
  return { surfaces, labels };
}

/** 1: the memory has this block now, because a question has read it last. */
function inMemory(questions: readonly Question[], block: number): number {
  return Math.max(
    ...questions.map(({ blocks, done, light }) => {
      const last = done.findLastIndex((part) => part > ON_THE_WAY);
      if (last < 0) {
        return 0;
      }
      const here = smooth(within(done[last] ?? 0, ON_THE_WAY, 1));
      const [now, before] = [blocks[last] === block ? 1 : 0, blocks[last - 1] === block ? 1 : 0];
      return light * mix(before, now, here);
    }),
  );
}

/** The bills of the large table. */
function billsOf(form: Form, { shot }: Moment) {
  const { disk } = DEVICES;
  const rows = Math.round(10 ** shot.rows);
  const contents: Readonly<
    Record<BillId, { readonly name: string; readonly pieces: () => Pieces }>
  > = {
    whole: { name: "the whole file", pieces: () => WHOLE },
    index: { name: `${count(rows, "name")} by the index`, pieces: () => byIndex(rows) },
    sorted: { name: "places sorted first", pieces: () => sortedFirst(rows, disk) },
  };
  const scale = Math.max(timeFor(WHOLE, disk), timeFor(byIndex(rows), disk));
  return BILLS.flatMap((id, i) => {
    const strength = afterOther(shot.bills[id]);
    if (strength === 0) {
      return [];
    }
    const { name, pieces } = contents[id];
    return [
      bill<Tone>(
        id,
        { left: -form.half, y: form.bills[i] ?? 0, width: 2 * form.half },
        form.bill,
        {
          name,
          pieces: pieces(),
          device: disk,
          scale,
          elapsed: Number.POSITIVE_INFINITY,
          // The scene "you pay for the jump" shows why: all jumps, and then all blocks.
          sorted: 1,
          light: { jumps: 1, blocks: 1 },
          strength,
        },
        {
          // The number of the rows runs. It is the answer only when it stops.
          name:
            id === "index"
              ? { from: "text", to: "answer", k: smooth(within(shot.limit, 0.85, 1)) }
              : "text",
          time: "text",
          jumps: "index",
          blocks: "row",
        },
      ),
    ];
  });
}

function notesOf(form: Form, { shot }: Moment): readonly Text[] {
  const { y, size, line } = form.note;
  return NOTE_IDS.flatMap((id) =>
    (line === null ? [NOTES[id].join(" ")] : NOTES[id]).map((text, i) =>
      typeset<Tone>(`note ${id} ${i}`, [-form.half, y + i * (line ?? 0)], text, "text", "note", {
        anchor: "start",
        size,
        strength: afterOther(shot.notes[id]),
      }),
    ),
  );
}

/**
 * In the last step, a click on an entry changes the range of the question. In the other index, it
 * asks for this entry alone.
 */
function areasOf(form: Form, places: Places, moment: Moment): readonly Area[] {
  const { shot, own } = moment;
  if (shot.own === 0) {
    return [];
  }
  return KEYS.flatMap((key) => {
    const question = questionOf(moment, key);
    return entriesOf(moment, question).map(({ row, place, sorted }) => {
      const entry = place + 1;
      const { from, to } =
        own.key === key ? rangeAfter(own.range, entry, COUNT) : { from: entry, to: entry };
      const side = sideOf(key);
      const y = places.inIndex(question.sorted === 1 ? sorted : place);
      const [outer, inner] = [form.half, places.index.inner];
      const [up, down] = [y - places.entry / 2, y + places.entry / 2];
      const words = (at: number): string => {
        const { id = 0, name = "" } = ROWS[INDEXES[key][at - 1] ?? 0] ?? {};
        return key === "id" ? `${id}` : name;
      };
      return {
        key: `${key} ${row}`,
        corners: [
          [side * outer, up],
          [side * inner, up],
          [side * inner, down],
          [side * outer, down],
        ],
        label:
          from === to
            ? `Ask the index by ${key} for ${words(from)}`
            : `Ask the index by ${key} for ${words(from)} to ${words(to)}`,
        tabStop: true,
        set: { side: key === "id" ? 0 : 1, from, to },
      };
    });
  });
}

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const places = placesOf(form);
  const file = filePart(form, places, moment);
  const indexes = KEYS.map((key) => indexOf(form, places, moment, key));
  const bills = billsOf(form, moment);
  return {
    boxes: [],
    surfaces: visible([file, ...indexes, ...bills].flatMap(({ surfaces }) => surfaces)),
    lines: visible(indexes.flatMap(({ lines }) => lines)),
    dots: [],
    labels: visible([
      ...[file, ...indexes, ...bills].flatMap(({ labels }) => labels),
      ...notesOf(form, moment),
    ]),
    areas: areasOf(form, places, moment),
  };
}
