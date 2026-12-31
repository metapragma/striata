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
import { afterOther, inTurn, shareOf } from "../../../math/film";
import { joined, type Layer, lineAround } from "../../../math/layers";
import { mix, smooth, smoother, within } from "../../../math/motion";
import {
  areaOf,
  choiceLayer,
  HALF,
  inMiddle,
  noteLines,
  type Pill,
  pillsOf,
} from "../../../math/parts";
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
const areEqual = (shot: Shot): boolean =>
  shot.compares && (outIn(shot).whole || shot.waits === "n");

const COVER = { kind: "cover", tone: "number", light: 1, words: "n", strength: 1 } as const;
const TILE = { kind: "tile", words: "", strength: 1 } as const;

/** The row that the code promises: all tiles, and then n. */
function promisedIn({ sum }: Shot, answer: number): readonly Piece[] {
  const { tiles, cover } = promisedOf(sum);
  const row = { row: "promised", answer } as const;
  return [
    ...Array.from(
      { length: tiles },
      (_, i): Piece => ({
        ...TILE,
        ...row,
        key: `promised ${i}`,
        column: i,
        tone: "number",
        light: 1,
      }),
    ),
    ...(cover ? [{ ...COVER, ...row, key: "promised n", column: tiles }] : []),
  ];
}

/** All things that show in the picture at a moment of rest. */
function piecesOf(shot: Shot): readonly Piece[] {
  const { sum, moves, below, bright, waits } = shot;
  const { looks } = sum;
  const out = outIn(shot);
  const answer = areEqual(shot) ? 1 : 0;
  const pieces: Piece[] = SIDES.flatMap((side): readonly Piece[] => {
    const count = sum[side];
    const isWorked = side === looks;
    // Where the first thing of this row stands if it is out.
    const start = isWorked ? 0 : sum[looks].tiles;
    const isOut = (i: number): boolean => (isWorked ? i < moves : out.whole);
    const things: Piece[] = Array.from({ length: count.tiles }, (_, i) => ({
      ...TILE,
      key: `${side} ${i}`,
      row: isOut(i) ? "result" : side,
      column: isOut(i) ? start + i : i,
      tone: side,
      light: isOut(i) || bright.includes(side) ? 1 : 0,
      answer: isOut(i) ? answer : 0,
    }));
    if (count.cover) {
      // The machine cannot take n out, so n is out only with the whole other row.
      things.push({
        ...COVER,
        key: "n",
        row: out.whole ? "result" : side,
        column: out.whole ? start + count.tiles : count.tiles,
        answer: out.whole ? answer : 0,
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
  const behind: Pick<Piece, "row" | "column"> = { row: "result", column: sum[looks].tiles };
  if (waits === "sum") {
    const words = waitingIn(sum);
    const plate = { kind: "sum", tone: "machine", light: 1, answer: 0, strength: 1 } as const;
    pieces.push({ ...plate, ...behind, key: `sum ${words}`, words });
  }
  if (waits === "n") {
    pieces.push({ ...COVER, ...behind, key: "n of the proof", answer });
  }
  return below ? [...pieces, ...promisedIn(shot, answer)] : pieces;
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

/** How strong a thing is that is new, and how strong a thing is that is not there later. */
const comingAndGoing = ({ after, k }: Moment): readonly [comes: number, goes: number] =>
  after.opens
    ? [smooth(within(k, 0, OPEN.tiles)), 1 - smooth(within(k, OPEN.cover, 1))]
    : [afterOther(k), afterOther(1 - k)];

function drawPieces(form: Form, moment: Moment): { readonly still: Parts; readonly moving: Parts } {
  const { before, after, k } = moment;
  const [from, to] = [before, after].map(
    (shot) => new Map(piecesOf(shot).map((piece) => [piece.key, piece])),
  ) as [Map<string, Piece>, Map<string, Piece>];
  const [comes, goes] = comingAndGoing(moment);
  const still: Parts[] = [];
  const moving: Parts[] = [];
  // A thing that is new lies below a thing that goes.
  for (const key of new Set([...to.keys(), ...from.keys()])) {
    const [a, b] = [from.get(key), to.get(key)];
    const piece = b ?? a;
    if (piece === undefined) {
      continue;
    }
    const soft = smoother(k);
    const [start, end] = [a ?? piece, b ?? piece];
    const falls = a !== undefined && b !== undefined && (a.row !== b.row || a.column !== b.column);
    const way = falls && end.row === "result" ? smoother(within(k, 0, FALL)) : soft;
    const [[x0, y0], [x1, y1]] = [
      cornerOf(form, start.row, start.column),
      cornerOf(form, end.row, end.column),
    ];
    const there = a === undefined ? comes : b === undefined ? goes : 1;
    (falls ? moving : still).push(
      drawPiece(
        form,
        {
          ...piece,
          light: mix(start.light, end.light, soft),
          answer: mix(start.answer, end.answer, soft),
          strength: piece.strength * there,
        },
        [mix(x0, x1, way), mix(y0, y1, way)],
      ),
    );
  }
  return { still: joined<Tone>(still), moving: joined<Tone>(moving) };
}

/** The upper left corner and the size of the place of a row. */
const placeOf = (
  { rows, edge, tile }: Form,
  id: RowId,
): readonly [corner: Place, size: readonly [width: number, height: number]] => [
  [rows[id].left - edge, rows[id].top - edge],
  [rows[id].width + 2 * edge, tile.size[1] + 2 * edge],
];

/** The place of each row: a flat box without tiles. */
function drawPlaces(form: Form, moment: Moment): Parts {
  const { edge, tile } = form;
  const below = shareOf(moment, (shot) => shot.below);
  const free = shareOf(moment, (shot) => shot.free);
  const round = tile.round + edge;
  return {
    surfaces: ROWS.map((id) =>
      boxAt<Tone>(`place ${id}`, ...placeOf(form, id), round, "place", {
        strength: id === "result" || id === "promised" ? below : 1,
      }),
    ),
    // A person can click on the two rows above, so they have the thin edge of a choice.
    lines: SIDES.map((side) =>
      lineAround<Tone>(`place ${side} edge`, ...placeOf(form, side), 0.22, "muted", free, round),
    ),
  };
}

/** The words of both shots at one place. */
const wordsOn = (
  { before, after, k }: Moment,
  wordsIn: (shot: Shot) => string,
  draw: (words: string, strength: number) => Label<Tone>,
): readonly Label<Tone>[] =>
  inTurn(wordsIn(before), wordsIn(after), k)
    .filter(([words]) => words !== "")
    .map(([words, strength]) => draw(words, strength));

const NAMES = { result: "comes out", promised: "promised" } as const;
const RESULTS = ["result", "promised"] as const;

/** The number of a result in words, if the result is done. The number n is a word in the row already. */
function doneWords(shot: Shot, id: "result" | "promised"): string {
  const out = outIn(shot);
  const { tiles, cover } = id === "promised" ? promisedOf(shot.sum) : out;
  return cover || (id === "result" && !out.whole) ? "" : `${tiles}`;
}

/** How many parts of the two results are the same, from the left. */
function pairsIn(shot: Shot): number {
  const [out, promised] = [outIn(shot), promisedOf(shot.sum)];
  const isSame = out.tiles === promised.tiles && out.cover && promised.cover;
  return shot.compares ? Math.min(out.tiles, promised.tiles) + (isSame ? 1 : 0) : 0;
}

/** How strong a line shows. It comes with the things that come, and it goes with the things that go. */
const lineIn = ({ before, after, k }: Moment, isThere: (shot: Shot) => boolean): number =>
  inTurn(isThere(before), isThere(after), k).find(([is]) => is)?.[1] ?? 0;

/** The numbers and the small names of the rows, and the line between two numbers 0. */
function drawWords(form: Form, moment: Moment): Parts {
  const { rows, head, names, tile, half, line } = form;
  const below = shareOf(moment, (shot) => shot.below);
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
  const isBeside = names.below === "beside";
  const equal = { from: "text", to: "answer", k: shareOf(moment, areEqual) } as const;
  const results = RESULTS.map((id) => {
    const { left, top, width } = rows[id];
    const y = isBeside ? top + tile.size[1] / 2 + HALF * names.number : top - names.up;
    const name = isBeside
      ? small(id, [-half, y], NAMES[id], "start", below)
      : small(id, [left + width, y], NAMES[id], "end", below);
    return { id, y, name };
  });
  // Both numbers stand before the rows, or before the names above the rows.
  const right = isBeside
    ? rows.result.left - 2 * form.edge - 1.4
    : Math.min(...results.map(({ name }) => edgesOf(name)[0])) - names.gap;
  const numberAt = (id: RowId, y: number, words: string, strength: number): Label<Tone> =>
    typeset<Tone>(`number ${id} ${words}`, [right, y], words, equal, "value", {
      anchor: "end",
      size: names.number,
      strength: strength * below,
    });
  const middle = (edgesOf(numberAt("result", 0, "0", 1))[0] + right) / 2;
  const [upper, lower] = results.map(({ y }) => y) as [number, number];
  return {
    labels: [
      ...above,
      typeset<Tone>("plus", [head.plus, head.y], "+", "text", "value", {
        size: head.size,
        strength: shareOf(moment, ({ plus }) => plus),
      }),
      ...results.flatMap(({ id, y, name }) => [
        name,
        ...wordsOn(
          moment,
          (shot) => doneWords(shot, id),
          (words, strength) => numberAt(id, y, words, strength),
        ),
      ]),
    ],
    // Two empty rows are the same, too. The line joins their numbers, 0 and 0.
    lines: [
      {
        key: "equal zeros",
        points: [
          [middle, upper + line.gap],
          [middle, lower - 2 * HALF * names.number - line.gap],
        ],
        width: line.width,
        tone: "text",
        strength: lineIn(moment, (shot) => areEqual(shot) && pairsIn(shot) === 0),
      },
    ],
  };
}

/** Where the machine looks: on the next thing of its row. After its last move, it stays. */
const columnIn = ({ sum, moves }: Shot): number => Math.min(moves, sum[sum.looks].tiles);

/** The machine: a frame around the place where it looks, and below it the word for what it sees. */
function drawMachine(form: Form, moment: Moment): Parts {
  const { machine, tile, rows, edge } = form;
  const { before, after, k } = moment;
  const there = shareOf(moment, (shot) => shot.machine);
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
    labels: inTurn(sees(a), sees(b), time).map(([words, strength]) =>
      wordAt(wordLeft(width), words, strength),
    ),
  };
}

/** A line between two equal parts of the two results. */
function drawLines(form: Form, moment: Moment): Parts {
  const { rows, tile, line } = form;
  const { before, after } = moment;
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
        strength: lineIn(moment, (shot) => i < pairsIn(shot)),
      };
    }),
  };
}

/** The place of the number n: in no row, in the first one, or in the second one. */
export const COVERS = [null, "first", "second"] as const satisfies readonly (Side | null)[];

/** The two choices of the person: where n is, and where the addition looks. */
function pillsIn(form: Form, moment: Moment) {
  const { sum } = moment.after;
  const there = shareOf(moment, (shot) => shot.free);
  const cover = COVERS.findIndex((side) => side !== null && sum[side].cover);
  const row = (
    place: "cover" | "looks",
    words: readonly string[],
    isOn: (i: number) => boolean,
  ): readonly Pill<Tone>[] =>
    pillsOf<Tone>(form.pills[place], place, words, there, { on: "text", off: "text" }, isOn);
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
  return {
    labels: inTurn(before.note, after.note, k).flatMap(([id, strength]) =>
      id === null ? [] : noteLines<Tone>(`note ${id}`, form, NOTES[id], "text", strength),
    ),
  };
}

/** The most tiles that a person can put in a row. */
export const MOST = 2;

/** What a person has selected at the start. A click on one of the others is a switch. */
export const OWN = { cover: 1, looks: 0 } as const;

/** A click on a row gives it one more tile. After the last one, it is empty again. */
function areasOf(form: Form, moment: Moment): readonly Area[] {
  const { sum } = moment.after;
  const { covers, looks } = pillsIn(form, moment);
  return [
    ...SIDES.map((side): Area => {
      const next = sum[side].tiles === MOST ? 0 : sum[side].tiles + 1;
      return {
        key: `row ${side}`,
        corners: cornersOf(...placeOf(form, side)),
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
