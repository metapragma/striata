/** The picture of a moment, in one of the two forms. */
import { boxAt, cornersOf } from "../../../math/cards";
import {
  type Area,
  type Drawing,
  edgesOf,
  inkOn,
  type Label,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { joined, type Layer } from "../../../math/layers";
import { mix, smooth, smoother, within } from "../../../math/motion";
import { areaOf, choiceLayer, inMiddle, noteLines, type Pill, pillsOf } from "../../../math/parts";
import { type Moment, NOTES, type Shot } from "./film";
import { type Form, ROWS, type RowId } from "./form";
import { isWhole, otherOf, promisedOf, SIDES, type Side, seesAt, waitingIn, wordsOf } from "./sum";
import type { Tone } from "./tones";

type Parts = Partial<Layer<Tone>>;

/** A thing in a row: a tile, the cover with the letter n, or the sum that waits. */
interface Piece {
  readonly key: string;
  readonly kind: "tile" | "cover" | "sum";
  readonly row: RowId;
  /** The place in the row. The first one is 0. */
  readonly column: number;
  readonly tone: Tone;
  readonly light: number;
  /** 1: it is a part of two equal results. */
  readonly answer: number;
  readonly words: string;
  readonly strength: number;
}

/** A thing that went out leaves a weak print on its place. So a person can still see the sum. */
const PRINT = 0.45;

/** What has come out: its tiles, and if the number n or a sum lies behind them. */
function outIn({ sum, moves, waits }: Shot) {
  const [worked, other] = [sum[sum.looks], sum[otherOf(sum.looks)]];
  const whole = isWhole(sum, moves);
  return {
    whole,
    tiles: Math.min(moves, worked.tiles) + (whole ? other.tiles : 0),
    cover: whole ? other.cover : waits === "n",
  };
}

/** Both results are done, and they have the same form. */
function areEqual(shot: Shot): boolean {
  const [out, promised] = [outIn(shot), promisedOf(shot.sum)];
  return (
    shot.compares &&
    (out.whole || shot.waits === "n") &&
    out.tiles === promised.tiles &&
    out.cover === promised.cover
  );
}

/** All things in the picture at a moment of rest. */
function piecesOf(shot: Shot): readonly Piece[] {
  const { sum, moves, below, bright, waits } = shot;
  const { looks } = sum;
  const out = outIn(shot);
  const answer = areEqual(shot) ? 1 : 0;
  const cover = { kind: "cover", tone: "number", light: 1, words: "n", strength: 1 } as const;
  const tile = { kind: "tile", words: "", strength: 1 } as const;
  const lengths = SIDES.flatMap((side): readonly Piece[] => {
    const count = sum[side];
    const isWorked = side === looks;
    // Where the first thing of this row stands if it is out.
    const start = isWorked ? 0 : sum[looks].tiles;
    const isOut = (i: number): boolean => (isWorked ? i < moves : out.whole);
    const things: Piece[] = Array.from({ length: count.tiles }, (_, i) => ({
      ...tile,
      key: `${side} ${i}`,
      row: isOut(i) ? "result" : side,
      column: isOut(i) ? start + i : i,
      tone: side,
      light: isOut(i) || bright.includes(side) ? 1 : 0,
      answer: isOut(i) ? answer : 0,
    }));
    if (count.cover) {
      const isGone = !isWorked && out.whole;
      things.push({
        ...cover,
        key: "n",
        row: isGone ? "result" : side,
        column: isGone ? start + count.tiles : count.tiles,
        answer: isGone ? answer : 0,
      });
    }
    const prints = things
      .filter(({ row }) => row === "result")
      .map(
        (thing, i): Piece => ({
          ...thing,
          key: `print of ${thing.key}`,
          row: side,
          column: i,
          light: 0,
          answer: 0,
          words: "",
          strength: PRINT,
        }),
      );
    return [...prints, ...things];
  });
  const promised = promisedOf(sum);
  return [
    ...lengths,
    {
      key: `sum ${waitingIn(sum)}`,
      kind: "sum",
      row: "result",
      column: sum[looks].tiles,
      tone: "machine",
      light: 1,
      answer: 0,
      words: waitingIn(sum),
      strength: waits === "sum" ? 1 : 0,
    },
    {
      ...cover,
      key: "n of the proof",
      row: "result",
      column: sum[looks].tiles,
      answer,
      strength: waits === "n" ? 1 : 0,
    },
    ...Array.from(
      { length: promised.tiles },
      (_, i): Piece => ({
        ...tile,
        key: `promised ${i}`,
        row: "promised",
        column: i,
        tone: "number",
        light: 1,
        answer,
        strength: below ? 1 : 0,
      }),
    ),
    ...(promised.cover
      ? [
          {
            ...cover,
            key: "promised n",
            row: "promised",
            column: promised.tiles,
            answer,
            strength: below ? 1 : 0,
          } as const,
        ]
      : []),
  ];
}

/** The upper left corner of a thing in a row. */
const cornerOf = ({ rows, tile }: Form, row: RowId, column: number): Place => [
  rows[row].left + column * tile.step,
  rows[row].top,
];

/** A thing, at the place of its upper left corner. */
function drawPiece(
  form: Form,
  { key, kind, tone, light, answer, words, strength }: Omit<Piece, "row" | "column">,
  [left, top]: Place,
): Parts {
  const { tile, cover, waits } = form;
  const [across, down] = tile.size;
  const word = kind === "sum" ? waits.word : cover.word;
  const text = (x: number): Label<Tone> =>
    inMiddle<Tone>(`${key} words`, [x, top + down / 2], words, inkOn(answer), word, { strength });
  const [first, last] = kind === "sum" ? edgesOf(text(0)) : [0, 0];
  const width = { tile: across, cover: cover.width, sum: last - first + 2 * waits.room }[kind];
  const box = (name: string, paint: Tone, bright: number, shown: number): Surface<Tone> => ({
    ...boxAt<Tone>(name, [left, top], [width, down], tile.round, paint, {
      light: bright,
      strength: shown,
    }),
    ...(kind === "cover" ? { fades: [left + cover.fades, left + width] as const } : {}),
  });
  return {
    surfaces: [
      box(key, tone, light, strength),
      box(`${key} answer`, "answer", 1, strength * answer),
    ],
    // The letter n stands where a tile would stand.
    labels: words === "" ? [] : [text(left + (kind === "sum" ? width : across) / 2)],
  };
}

/** A thing falls first. Then the machine goes to the next place. */
const FALL = 0.7;
/** n gets a value: first its tiles are there, below the cover. Then the cover goes. */
const OPEN = { tiles: 0.3, cover: 0.4 } as const;

/** When a thing that is new comes, and when a thing that is not there later goes. */
function timesOf({ after, k }: Moment, kind: Piece["kind"]) {
  if (after.opens) {
    return { comes: smooth(within(k, 0, OPEN.tiles)), stays: 1 - smooth(within(k, OPEN.cover, 1)) };
  }
  // A sum that waits comes and goes at the place of other things.
  return {
    comes: kind === "sum" ? smooth(within(k, 0.5, 1)) : afterOther(k),
    stays: afterOther(1 - k),
  };
}

function drawPieces(form: Form, moment: Moment): { readonly still: Parts; readonly moving: Parts } {
  const { before, after, k } = moment;
  const [from, to] = [before, after].map(
    (shot) => new Map(piecesOf(shot).map((piece) => [piece.key, piece])),
  ) as [Map<string, Piece>, Map<string, Piece>];
  const still: Parts[] = [];
  const moving: Parts[] = [];
  for (const key of new Set([...from.keys(), ...to.keys()])) {
    const [a, b] = [from.get(key), to.get(key)];
    const piece = b ?? a;
    if (piece === undefined) {
      continue;
    }
    const { comes, stays } = timesOf(moment, piece.kind);
    const soft = smoother(k);
    const [start, end] = [a ?? piece, b ?? piece];
    const falls = a !== undefined && b !== undefined && (a.row !== b.row || a.column !== b.column);
    const way = falls && end.row === "result" ? smoother(within(k, 0, FALL)) : soft;
    const [[x0, y0], [x1, y1]] = [
      cornerOf(form, start.row, start.column),
      cornerOf(form, end.row, end.column),
    ];
    const strength =
      a === undefined
        ? piece.strength * comes
        : b === undefined
          ? piece.strength * stays
          : a.strength === b.strength
            ? a.strength
            : a.strength * stays + b.strength * comes;
    (falls ? moving : still).push(
      drawPiece(
        form,
        {
          ...piece,
          light: mix(start.light, end.light, soft),
          answer: mix(start.answer, end.answer, soft),
          strength,
        },
        [mix(x0, x1, way), mix(y0, y1, way)],
      ),
    );
  }
  return { still: joined<Tone>(still), moving: joined<Tone>(moving) };
}

/** A number of both shots on its way: 1 is yes, 0 is no. */
const share = ({ before, after, k }: Moment, is: (shot: Shot) => boolean): number =>
  mix(is(before) ? 1 : 0, is(after) ? 1 : 0, smoother(k));

/** The place of each row: a flat box without tiles. */
function drawPlaces(form: Form, moment: Moment): Parts {
  const { rows, edge, tile } = form;
  const below = share(moment, (shot) => shot.below);
  return {
    surfaces: ROWS.map((id) =>
      boxAt<Tone>(
        `place ${id}`,
        [rows[id].left - edge, rows[id].top - edge],
        [rows[id].width + 2 * edge, tile.size[1] + 2 * edge],
        tile.round + edge,
        "place",
        { strength: id === "result" || id === "promised" ? below : 1 },
      ),
    ),
  };
}

/** The words of both shots at one place. The first ones go before the other ones come. */
function wordsOn(
  { before, after, k }: Moment,
  wordsIn: (shot: Shot) => string,
  draw: (words: string, strength: number, shot: Shot) => Label<Tone>,
): readonly Label<Tone>[] {
  const [a, b] = [wordsIn(before), wordsIn(after)];
  return a === b
    ? [draw(b, 1, after)]
    : [draw(a, afterOther(1 - k), before), draw(b, afterOther(k), after)];
}

const NAMES = { result: "comes out", promised: "promised" } as const;

/** The number of a result in words, if the result is done. The number n is a word in the row already. */
function doneWords(shot: Shot, id: "result" | "promised"): string {
  const out = outIn(shot);
  const { tiles, cover } = id === "promised" ? promisedOf(shot.sum) : out;
  return cover || (id === "result" && !out.whole) ? "" : `${tiles}`;
}

/** The numbers and the small names of the rows. */
function drawWords(form: Form, moment: Moment): Parts {
  const { rows, head, names, tile, half } = form;
  const below = share(moment, (shot) => shot.below);
  const small = (
    id: RowId,
    at: Place,
    words: string,
    anchor: "start" | "end",
    strength: number,
  ): Label<Tone> =>
    typeset<Tone>(`name ${id}`, at, words, "muted", "note", { anchor, size: names.size, strength });
  const above = SIDES.flatMap((side, i) => {
    const wordsIn = ({ sum }: Shot): string => wordsOf(sum[side], sum.looks);
    const number = (words: string, strength: number): Label<Tone> =>
      typeset<Tone>(`number ${side} ${words}`, [rows[side].left, head.y], words, "text", "value", {
        anchor: "start",
        size: head.size,
        strength,
      });
    const [from, to] = [moment.before, moment.after].map(
      (shot) => edgesOf(number(wordsIn(shot), 1))[1],
    ) as [number, number];
    // The name makes room before a longer number comes, and it follows after a longer number has gone.
    const time = to > from ? within(moment.k, 0, 0.5) : within(moment.k, 0.5, 1);
    const x = mix(from, to, smooth(time)) + names.gap;
    return [
      ...wordsOn(moment, wordsIn, number),
      small(side, [x, head.y], names.lengths[i === 0 ? 0 : 1], "start", 1),
    ];
  });
  const results = (["result", "promised"] as const).flatMap((id) => {
    const { left, top } = rows[id];
    const isBeside = names.below === "beside";
    const y = isBeside ? top + tile.size[1] / 2 + 0.33 * names.number : top - names.up;
    const end = left + rows[id].width;
    const name = isBeside
      ? small(id, [-half, y], NAMES[id], "start", below)
      : small(id, [end, y], NAMES[id], "end", below);
    // The number stands before the row, or before the name above the row.
    const right = isBeside ? left - 2 * form.edge - 1.4 : edgesOf(name)[0] - names.gap;
    return [
      name,
      ...wordsOn(
        moment,
        (shot) => doneWords(shot, id),
        (words, strength, shot) =>
          typeset<Tone>(
            `number ${id} ${words}`,
            [right, y],
            words,
            areEqual(shot) ? "answer" : "text",
            "value",
            { anchor: "end", size: names.number, strength: strength * below },
          ),
      ),
    ];
  });
  return {
    labels: [
      ...above,
      typeset<Tone>("plus", [head.plus, head.y], "+", "text", "value", {
        size: head.size,
        strength: share(moment, ({ plus }) => plus),
      }),
      ...results,
    ].filter(({ parts }) => parts.some(({ text }) => text !== "")),
  };
}

/** Where the machine looks: on the next thing of its row. After its last move, it stays. */
const columnIn = ({ sum, moves }: Shot): number => Math.min(moves, sum[sum.looks].tiles);

/** The machine: a frame around the place where it looks, and below it the word for what it sees. */
function drawMachine(form: Form, moment: Moment): Parts {
  const { machine, tile, rows, edge } = form;
  const { before, after, k } = moment;
  const there = share(moment, (shot) => shot.machine);
  if (there === 0) {
    return {};
  }
  // If it comes or goes, it does not move. Else it goes to its next place after the thing has gone out.
  const [a, b] = [before.machine ? before : after, after.machine ? after : before];
  const time = within(k, FALL - 0.1, 1);
  const [from, to] = [a, b].map((shot) => cornerOf(form, shot.sum.looks, columnIn(shot))) as [
    Place,
    Place,
  ];
  const [x, y] = [mix(from[0], to[0], smooth(time)), mix(from[1], to[1], smooth(time))];
  const left = x - machine.edge;
  const top = y + tile.size[1] + machine.down;
  /** The left end of the part with the word. It stays inside of the picture. */
  const wordLeft = (width: number): number =>
    Math.min(left, rows.second.left + rows.second.width + edge - width);
  const sees = ({ sum, moves }: Shot): string => seesAt(sum, moves);
  const wordAt = (at: number, words: string, strength: number): Label<Tone> =>
    inMiddle<Tone>(
      `sees ${words}`,
      [at + machine.room, top + machine.height / 2],
      words,
      "text",
      machine.word,
      { anchor: "start", strength: there * strength },
    );
  const widthOf = (shot: Shot): number => {
    const [start, end] = edgesOf(wordAt(0, sees(shot), 1));
    return Math.max(end - start + 2 * machine.room, tile.size[0] + 2 * machine.edge);
  };
  const width = mix(widthOf(a), widthOf(b), smooth(time));
  const word = (shot: Shot, strength: number): Label<Tone> =>
    wordAt(wordLeft(width), sees(shot), strength);
  const box = (key: string, at: Place, size: readonly [width: number, height: number]) =>
    boxAt<Tone>(key, at, size, tile.round + machine.edge / 2, "machine", { strength: there });
  return {
    surfaces: [
      box(
        "machine",
        [left, y - machine.edge],
        [tile.size[0] + 2 * machine.edge, top + machine.height - y + machine.edge],
      ),
      box("machine word", [wordLeft(width), top], [width, machine.height]),
    ],
    labels:
      sees(a) === sees(b)
        ? [word(b, 1)]
        : [word(a, afterOther(1 - time)), word(b, afterOther(time))],
  };
}

/** A line between two equal parts of the two results. Two empty rows have one line, at the place of a first tile. */
function drawLines(form: Form, moment: Moment): Parts {
  const { rows, tile, line } = form;
  const { before, after } = moment;
  const pairsIn = (shot: Shot): number => {
    const [out, promised] = [outIn(shot), promisedOf(shot.sum)];
    const isSame = out.tiles === promised.tiles && out.cover && promised.cover;
    const pairs = Math.min(out.tiles, promised.tiles) + (isSame ? 1 : 0);
    return shot.compares ? Math.max(pairs, areEqual(shot) ? 1 : 0) : 0;
  };
  const count = Math.max(pairsIn(before), pairsIn(after));
  return {
    lines: Array.from({ length: count }, (_, i) => {
      const x = rows.result.left + i * tile.step + tile.size[0] / 2;
      return {
        key: `equal ${i}`,
        points: [
          [x, rows.result.top + tile.size[1] + line.gap],
          [x, rows.promised.top - line.gap],
        ] as const,
        width: line.width,
        tone: "text" as const,
        strength: share(moment, (shot) => i < pairsIn(shot)),
      };
    }),
  };
}

/** The place of the number n: in no row, in the first one, or in the second one. */
export const COVERS = [null, "first", "second"] as const satisfies readonly (Side | null)[];

/** The two choices of the person: where n is, and where the addition looks. */
function pillsIn(form: Form, moment: Moment) {
  const { sum, free } = moment.after;
  const there = share(moment, (shot) => shot.free);
  const cover = COVERS.findIndex((side) => side !== null && sum[side].cover);
  const row = (
    place: "cover" | "looks",
    words: readonly string[],
    isOn: (i: number) => boolean,
  ): readonly Pill<Tone>[] =>
    pillsOf<Tone>(form.pills[place], place, words, there, { on: "text", off: "text" }, (i) =>
      free ? isOn(i) : false,
    );
  return {
    covers: row("cover", ["no n", "n is first", "n is second"], (i) => i === Math.max(cover, 0)),
    looks: row("looks", ["look at first", "look at second"], (i) => SIDES[i] === sum.looks),
  };
}

function drawPills(form: Form, moment: Moment): Parts {
  const { covers, looks } = pillsIn(form, moment);
  return choiceLayer<Tone>([...covers, ...looks], { filled: "machine", edge: "muted" });
}

function drawNotes(form: Form, { before, after, k }: Moment): Parts {
  const note = (id: Shot["note"], strength: number) =>
    id === null ? [] : noteLines<Tone>(`note ${id}`, form, NOTES[id], "text", strength);
  return {
    labels:
      before.note === after.note
        ? note(after.note, 1)
        : [...note(before.note, afterOther(1 - k)), ...note(after.note, afterOther(k))],
  };
}

/** The most tiles that a person can put in a row. */
export const MOST = 2;

/** What a person has selected at the start. A click on one of the others is a switch. */
export const OWN = { cover: 1, looks: 0 } as const;

/** A click on a row gives it one more tile. After the last one, it is empty again. */
function areasOf(form: Form, moment: Moment): readonly Area[] {
  const { rows, edge, tile } = form;
  const { sum } = moment.after;
  const { covers, looks } = pillsIn(form, moment);
  return [
    ...SIDES.map((side): Area => {
      const next = sum[side].tiles === MOST ? 0 : sum[side].tiles + 1;
      return {
        key: `row ${side}`,
        corners: cornersOf(
          [rows[side].left - edge, rows[side].top - edge],
          [rows[side].width + 2 * edge, tile.size[1] + 2 * edge],
        ),
        label: `The ${side} length has the tiles ${sum[side].tiles}. Change them to ${next}`,
        tabStop: true,
        set: { [side]: next },
      };
    }),
    ...covers.map((pill) => areaOf(pill, { cover: pill.i }, pill.on && pill.i !== OWN.cover)),
    ...looks.map((pill) => areaOf(pill, { looks: pill.i }, pill.on && pill.i !== OWN.looks)),
  ];
}

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const { still: things, moving } = drawPieces(form, moment);
  const still = joined<Tone>([
    drawPlaces(form, moment),
    drawMachine(form, moment),
    things,
    drawLines(form, moment),
    drawWords(form, moment),
    drawPills(form, moment),
    drawNotes(form, moment),
  ]);
  return {
    boxes: [],
    surfaces: visible(still.surfaces),
    lines: visible(still.lines),
    dots: [],
    labels: visible(still.labels),
    areas: moment.after.free && moment.k === 0 ? areasOf(form, moment) : [],
    moving: {
      plates: [],
      surfaces: visible(moving.surfaces ?? []),
      lines: [],
      labels: visible(moving.labels ?? []),
    },
  };
}
