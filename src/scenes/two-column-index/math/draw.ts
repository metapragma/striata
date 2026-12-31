/** The picture of a moment, in one of the two forms. */
import { boxAt, cornersOf } from "../../../math/cards";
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
import { arcOf, HALF, inMiddle } from "../../../math/parts";
import { isIn, lengthOf, type Range, rangeAfter } from "../../../math/range";
import { ASKED, ASKS, groupRowsOf, NOTE_IDS, NOTES, type Shot } from "./film";
import type { Form } from "./form";
import {
  COLUMNS,
  type Column,
  countOf,
  indexOn,
  otherOf,
  piecesOf,
  type Question,
  type Row,
  rowsFor,
  VALUES,
  wants,
} from "./grid";
import type { Tone } from "./tones";

type Text = Label<Tone>;

/** What the person has selected in the last step. */
export interface Own {
  /** The first column of the index. */
  readonly first: Column;
  readonly question: Question;
}

export interface Moment {
  readonly shot: Shot;
  readonly own: Own;
}

/** A question in the picture, and how far the search for its rows is. */
interface Asked {
  readonly key: string;
  readonly question: Question;
  readonly pieces: readonly Range[];
  readonly strength: number;
  /** How many pieces are found. One more: the number is the answer. */
  readonly found: number;
  /** How far the other way is: one jump, and then all rows of the groups that the question touches. */
  readonly over: number;
}

/** Two letters are enough for a day where there is little room: Tu and Th are different. */
const shortOf = (name: string): string => name.slice(0, 2);

/** The first column of the index in the picture. */
const firstOf = ({ shot, own }: Moment): Column =>
  shot.own > 0 ? own.first : shot.turned > 0.5 ? "hour" : "day";

/** The questions of the film. In the last step, the last one of them becomes the question of the person. */
function askedOf(moment: Moment): readonly Asked[] {
  const { shot, own } = moment;
  const index = indexOn(firstOf(moment));
  if (shot.own > 0) {
    const pieces = piecesOf(index, own.question);
    const found = pieces.length + 1;
    return [{ key: "both", question: own.question, pieces, strength: 1, found, over: 0 }];
  }
  return ASKS.map((ask) => ({
    key: ask,
    question: ASKED[ask],
    pieces: piecesOf(index, ASKED[ask]),
    strength: shot.asks[ask],
    found: shot.found[ask],
    over: ask === "both" ? shot.over : 0,
  }));
}

/** A box of the picture. */
interface Box {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly height: number;
}
const middleOf = ({ top, height }: Box): number => top + height / 2;
/** On its way to the index, a row first gets narrow. Then it falls. So the hours of a day are a stair. */
function boxBetween(a: Box, b: Box, k: number): Box {
  const [narrow, falls] = [smooth(within(k, 0, 0.5)), smooth(within(k, 0.4, 1))];
  return {
    left: mix(a.left, b.left, narrow),
    right: mix(a.right, b.right, narrow),
    top: mix(a.top, b.top, falls),
    height: mix(a.height, b.height, falls),
  };
}
/** Some rows side by side, or one row. */
const rowsAt = (
  key: string,
  { left, right, top, height }: Box,
  how: { readonly light: number; readonly strength: number },
): Surface<Tone> => boxAt<Tone>(key, [left, top], [right - left, height], 0.5, "row", how);

/** The ends of thing `i` of `count` things side by side, from 0. */
function shareOf(from: number, to: number, count: number, gap: number, i: number) {
  const size = (to - from - (count - 1) * gap) / count;
  const start = from + i * (size + gap);
  return [start, start + size] as const;
}

/** The place of a row in the table: a day is a column, and an hour is a line. */
function cellOf({ left, half, space, table }: Form, { day, hour }: Row): Box {
  const [from, to] = shareOf(left, half, countOf("day"), space, day - 1);
  const bottom = table.top + table.height;
  const [top, end] = shareOf(table.top, bottom, countOf("hour"), space, hour - 1);
  return { left: from, right: to, top, height: end - top };
}

/** The place of a group in the index, and of a row in its group. */
const groupOf = ({ left, half, gap }: Form, first: Column, value: number) =>
  shareOf(left, half, countOf(first), gap, value - 1);
function entryOf(form: Form, first: Column, row: Row): Box {
  const second = otherOf(first);
  const [from, to] = groupOf(form, first, row[first]);
  const [left, right] = shareOf(from, to, countOf(second), form.space, row[second] - 1);
  return { left, right, top: form.index.top, height: form.index.height };
}

/** The groups go to the index one after the other. This is the part of the way of one group. */
function wayOf({ laid }: Shot, first: Column, value: number): number {
  const start = (0.5 * (value - 1)) / (countOf(first) - 1);
  return within(laid, start, start + 0.5);
}

/** 1: a question wants this row. */
const wantedIn = (asked: readonly Asked[], row: Row): number =>
  Math.min(
    1,
    asked.reduce((sum, { question, strength }) => sum + (wants(question, row) ? strength : 0), 0),
  );

/** One piece on its way: a jump goes to its first row, and then the search reads on. */
interface Found {
  readonly key: string;
  readonly jump: number;
  /** The place from which the search jumps: the end of the piece before. */
  readonly from: number;
  /** From the first row of the piece to the last one that the search has read. */
  readonly box: Box;
  readonly strength: number;
  /** How well the jump shows. It goes when the search takes the other way. */
  readonly leads: number;
}
function foundOf(form: Form, shot: Shot, first: Column, asked: readonly Asked[]): readonly Found[] {
  const rows = indexOn(first);
  const boxOf = (place: number): Box =>
    entryOf(form, first, rows[place - 1] ?? { day: 1, hour: 1 });
  return asked.flatMap(({ key, pieces, strength: asks, found, over }) =>
    pieces.map(({ from, to }, i): Found => {
      const now = unit(found - i);
      const [start, end] = [boxOf(from), boxOf(to)];
      const before = pieces[i - 1];
      const jump = smooth(within(now, 0, 0.5));
      const read = smooth(within(now, 0.5, 1));
      const strength = asks * smooth(within(shot.pieces, 0, 0.5));
      return {
        key: `${key} ${i + 1}`,
        jump,
        from: before === undefined ? form.left - form.jump.before : boxOf(before.to).right,
        box: { ...start, right: mix(start.left, end.right, read) },
        strength,
        leads: strength * smooth(within(jump, 0, 0.1)) * (1 - smooth(within(over, 0, 0.3))),
      };
    }),
  );
}

/** The rows of the table, and the same rows in the index. */
function drawRows(form: Form, moment: Moment, asked: readonly Asked[]) {
  const { shot } = moment;
  const first = firstOf(moment);
  const second = otherOf(first);
  const found = foundOf(form, shot, first, asked);
  const surfaces: Surface<Tone>[] = [];
  const labels: Text[] = [];
  const entries: Surface<Tone>[] = [];
  for (const row of indexOn(first)) {
    const name = `${VALUES.day[row.day - 1]} ${VALUES.hour[row.hour - 1]}`;
    const wanted = wantedIn(asked, row);
    const cell = cellOf(form, row);
    surfaces.push(rowsAt(`row ${name}`, cell, { light: wanted, strength: 1 }));
    const way = wayOf(shot, first, row[first]);
    const entry = entryOf(form, first, row);
    const box = boxBetween(cell, entry, way);
    const read = asked.map(({ question, strength, over }) =>
      isIn(question[first], row[first]) ? 0.4 * strength * smooth(within(over, 0.5, 1)) : 0,
    );
    // The rows are fully bright before the pieces above them go.
    const known = wanted * unit(2 * shot.known);
    // A copy starts on its row, so it needs no time to come. It is brighter than the table while it moves.
    const strength = smooth(within(way, 0, 0.05));
    const moves = 0.3 * smooth(within(way, 0, 0.2)) * smooth(within(1 - way, 0, 0.2));
    entries.push(
      rowsAt(`entry ${name}`, box, { light: Math.max(known, moves, ...read), strength }),
    );
    const { value } = form.index;
    if (value !== null) {
      const text = VALUES[second][row[second] - 1] ?? "";
      const middle = (entry.left + entry.right) / 2;
      const isBright = Math.max(
        known,
        ...found.map(({ box: { left, right }, strength }) =>
          left <= entry.left ? strength * within(right, entry.left, entry.right) : 0,
        ),
      );
      labels.push(
        inMiddle<Tone>(
          `value ${name}`,
          [middle, middleOf(entry)],
          shortOf(text),
          inkOn(isBright),
          value,
          { strength: smooth(within(way, 0.9, 1)) },
        ),
      );
    }
  }
  // The group that falls first is on top, so the eye can follow it.
  return { surfaces: [...surfaces, ...entries.reverse()], labels, found };
}

/** A jump from a place to the first row of a piece. */
const jumpTo = (form: Form, from: number, to: number, done: number): readonly Place[] =>
  arcOf([from, form.index.top - 0.4], to + 0.4, form.jump.high, done);

/** The other way: one jump, and then all rows of the groups. The lines go with the question. */
function drawOver(form: Form, first: Column, asked: Asked): readonly Line<Tone>[] {
  const { over, strength } = asked;
  const { from, to } = asked.question[first];
  const [start] = groupOf(form, first, from);
  const [, end] = groupOf(form, first, to);
  const { top, height } = form.index;
  const below = top + height + 1.4;
  const [jump, read] = [smooth(within(over, 0, 0.5)), smooth(within(over, 0.5, 1))];
  return [
    {
      key: "over jump",
      points: jumpTo(form, form.left - form.jump.before, start, jump),
      width: 0.55,
      tone: "jump",
      strength: strength * smooth(within(jump, 0, 0.1)),
    },
    {
      key: "over read",
      points: [
        [start, below],
        [mix(start, end, read), below],
      ],
      width: 0.55,
      tone: "row",
      strength: strength * smooth(within(read, 0, 0.1)),
    },
  ];
}

/** The pieces: rows that are neighbours melt into one, and a jump leads to each of them. */
function drawPieces(form: Form, found: readonly Found[]) {
  const surfaces: Surface<Tone>[] = [];
  const lines: Line<Tone>[] = [];
  for (const { key, jump, from, box, strength, leads } of found) {
    const shows = strength * within(box.right - box.left, 0, 0.5);
    surfaces.push(rowsAt(`piece ${key}`, box, { light: 1, strength: shows }));
    lines.push({
      key: `jump ${key}`,
      points: jumpTo(form, from, box.left, jump),
      width: 0.55,
      tone: "jump",
      strength: leads,
    });
  }
  return { surfaces, lines };
}

/** The box of the table that is beside a name: the first one of its day or of its hour. */
const cellBeside = (form: Form, column: Column, value: number): Box =>
  cellOf(form, column === "day" ? { day: value, hour: 1 } : { day: 1, hour: value });

/** The names of the days and the hours at the table, and of the groups below the index. */
function drawHeads(form: Form, moment: Moment, asked: readonly Asked[]) {
  const { shot } = moment;
  const first = firstOf(moment);
  const total = Math.min(
    1,
    asked.reduce((sum, { strength }) => sum + strength, 0),
  );
  const toneOf = (column: Column, value: number): Paint<Tone> => {
    const isWanted = asked.reduce(
      (sum, { question, strength }) => sum + (isIn(question[column], value) ? strength : 0),
      0,
    );
    return { from: "muted", to: "text", k: unit(1 - total + isWanted) };
  };
  const heads = COLUMNS.flatMap((column) =>
    VALUES[column].map((name, i) => {
      const value = i + 1;
      const cell = cellBeside(form, column, value);
      const [at, anchor] =
        column === "day"
          ? ([[(cell.left + cell.right) / 2, form.heads.above], "middle"] as const)
          : ([[-form.half, middleOf(cell) + HALF * form.size], "start"] as const);
      const tone = toneOf(column, value);
      return typeset<Tone>(`head ${name}`, at, name, tone, "note", { anchor, size: form.size });
    }),
  );
  const groups = VALUES[first].map((name, i) => {
    const [left, right] = groupOf(form, first, i + 1);
    const at = [(left + right) / 2, form.heads.below] as const;
    return typeset<Tone>(`group ${name}`, at, name, toneOf(first, i + 1), "note", {
      size: form.size,
      strength: afterOther(wayOf(shot, first, i + 1)),
    });
  });
  return { heads, groups };
}

/**
 * The second values below the index, if there is no room for them on the rows. Without a question,
 * the first group has its first and its last one. With a question, each group has its found ones.
 */
function endsOf(form: Form, moment: Moment, asked: readonly Asked[]): readonly Text[] {
  const y = form.heads.ends;
  if (y === null) {
    return [];
  }
  const { shot } = moment;
  const first = firstOf(moment);
  const names = VALUES[otherOf(first)].map(shortOf);
  const textAt = (key: string, x: number, words: string, strength: number, more = {}): Text =>
    typeset<Tone>(key, [x, y], words, "text", "note", { size: form.small, strength, ...more });
  const [left, right] = groupOf(form, first, 1);
  const total = asked.reduce((sum, { strength }) => sum + strength, 0);
  const free = afterOther(wayOf(shot, first, 1)) * afterOther(unit(1 - total));
  const found = asked.flatMap(({ key, question, pieces, strength, found }) => {
    const { from, to } = question[otherOf(first)];
    const [start, end] = [names[from - 1], names[to - 1]];
    return VALUES[first].flatMap((name, i) => {
      if (!isIn(question[first], i + 1)) {
        return [];
      }
      const [a, b] = [from, to].map((value) => {
        const row = { [first]: i + 1, [otherOf(first)]: value } as Row;
        return entryOf(form, first, row);
      });
      const middle = ((a?.left ?? 0) + (b?.right ?? 0)) / 2;
      // One piece can go over all groups. Then all names come with it.
      const place = pieces.length === 1 ? 0 : i + 1 - question[first].from;
      const shows = smooth(within(found - place, 0.5, 1)) * afterOther(strength) * shot.pieces;
      return [
        textAt(`${key} found ${name}`, middle, from === to ? `${start}` : `${start}-${end}`, shows),
      ];
    });
  });
  return [
    textAt("least", left, names[0] ?? "", free, { anchor: "start" }),
    textAt("most", right, names.at(-1) ?? "", free, { anchor: "end" }),
    ...found,
  ];
}

/** In the last step, each name of the table has a line below it, as a link: a person can click it. */
const marksOf = ({ own }: Shot, heads: readonly Text[]): readonly Line<Tone>[] =>
  heads.map((text) => {
    const [left, right] = edgesOf(text);
    const y = text.at[1] + 0.3 * text.size;
    return {
      key: `mark ${text.key}`,
      points: [
        [left, y],
        [right, y],
      ],
      width: 0.25,
      tone: "muted",
      strength: own,
    };
  });

/** The columns of the index, in their order. */
function nameOf(form: Form, moment: Moment): readonly Text[] {
  const first = firstOf(moment);
  const { y, line } = form.name;
  const columns = `${first}, ${otherOf(first)}`;
  const lines = line === null ? [`index on ${columns}`] : ["index on", columns];
  return lines.map((words, i) =>
    typeset<Tone>(`name ${i}`, [-form.half, y + i * (line ?? 0)], words, "text", "note", {
      anchor: "start",
      size: form.small,
      strength: afterOther(moment.shot.laid),
    }),
  );
}

/** A large number, and the words after it. */
function numberOf(
  form: Form,
  key: string,
  [number, words]: readonly [number: number, words: string],
  tone: Paint<Tone>,
  strength: number,
): readonly Text[] {
  const { y, size } = form.count;
  const large = typeset<Tone>(`${key} count`, [-form.half, y], `${number}`, tone, "title", {
    anchor: "start",
    size,
    strength,
  });
  const at = [edgesOf(large)[1] + 0.5 * form.small, y] as const;
  const more = { anchor: "start", size: form.small, strength } as const;
  return [large, typeset<Tone>(`${key} unit`, at, words, "text", "note", more)];
}

/** How many pieces a question has. The number is the answer when the search has all of them. */
function countsOf(form: Form, moment: Moment, asked: readonly Asked[]): readonly Text[] {
  const first = firstOf(moment);
  return asked.flatMap(({ key, question, pieces, strength, found, over }) => {
    const now = Math.min(Math.max(1, Math.floor(found)), pieces.length);
    const rows = rowsFor(question);
    const unitOf = now === 1 ? "piece" : "pieces";
    // The number of the rows comes when all pieces are found.
    const words =
      found < pieces.length ? unitOf : `${unitOf} for ${rows} ${rows === 1 ? "row" : "rows"}`;
    const tone = { from: "text", to: "answer", k: unit(found - pieces.length) } as const;
    // An old number is away before a new question brings the numbers back.
    const shows = afterOther(moment.shot.counts) * afterOther(strength);
    const other = `jump, and then ${groupRowsOf(first, question)} rows`;
    const thisWay = smooth(within(found, 0.5, 1)) * (1 - smooth(within(over, 0, 0.4)));
    const otherWay = smooth(within(over, 0.6, 1));
    return [
      ...numberOf(form, key, [now, words], tone, shows * thisWay),
      ...numberOf(form, `over ${key}`, [1, other], "answer", shows * otherWay),
    ];
  });
}

const notesOf = (form: Form, { shot }: Moment): readonly Text[] =>
  NOTE_IDS.map((id) =>
    typeset<Tone>(`note ${id}`, [-form.half, form.note], NOTES[id], "text", "note", {
      anchor: "start",
      size: form.small,
      strength: afterOther(shot.notes[id]),
    }),
  );

/** In the last step, a click on the name of a day or an hour changes the range of the question. */
function areasOf(form: Form, { shot, own }: Moment): readonly Area[] {
  if (shot.own === 0) {
    return [];
  }
  const { left, half, table, heads, size } = form;
  return COLUMNS.flatMap((column) =>
    VALUES[column].map((name, i): Area => {
      const value = i + 1;
      const cell = cellBeside(form, column, value);
      const range = rangeAfter(own.question[column], value, countOf(column));
      const [from, to] = [VALUES[column][range.from - 1], VALUES[column][range.to - 1]];
      const top = heads.above - 1.1 * size;
      return {
        key: `${column} ${name}`,
        corners:
          column === "day"
            ? cornersOf([cell.left, top], [cell.right - cell.left, table.top - top])
            : cornersOf([-half, cell.top], [left + half, cell.height]),
        label:
          lengthOf(range) === 1
            ? `Ask for the ${column} ${from}`
            : `Ask for the ${column}s ${from} to ${to}`,
        tabStop: true,
        set: { [`${column}From`]: range.from, [`${column}To`]: range.to },
      };
    }),
  );
}

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const { shot } = moment;
  const asked = askedOf(moment);
  const over = asked.flatMap((one) => drawOver(form, firstOf(moment), one));
  const rows = drawRows(form, moment, asked);
  const { heads, groups } = drawHeads(form, moment, asked);
  const pieces = drawPieces(form, rows.found);
  return {
    boxes: [],
    surfaces: visible([...rows.surfaces, ...pieces.surfaces]),
    lines: visible([...pieces.lines, ...over, ...marksOf(shot, heads)]),
    dots: [],
    labels: visible([
      ...heads,
      ...groups,
      ...endsOf(form, moment, asked),
      ...rows.labels,
      ...nameOf(form, moment),
      ...countsOf(form, moment, asked),
      ...notesOf(form, moment),
    ]),
    areas: areasOf(form, moment),
  };
}
