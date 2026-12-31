/** The picture of a moment, in one of the two forms. */
import { boxAt } from "../../../math/cards";
import {
  type Area,
  type Drawing,
  inkOn,
  type Label,
  type Place,
  type Line as Stroke,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { lineAround } from "../../../math/layers";
import { mixAll, smooth, staggered, within } from "../../../math/motion";
import { roundedBox } from "../../../math/outline";
import { inMiddle, noteLines } from "../../../math/parts";
import { NOTE_IDS, NOTES, type Own, type Shot, TERMS } from "./film";
import type { Form, TileForm } from "./form";
import type { Tone } from "./tones";
import {
  CODE,
  FIRST,
  fitsLine,
  LINES,
  type Line,
  MIX,
  PAIRS,
  type Pair,
  samePair,
  TYPES,
} from "./types";

type Text = Label<Tone>;

export interface Moment {
  readonly shot: Shot;
  readonly own: Own;
}

type Side = "input" | "result";
const SIDES = ["input", "result"] as const;

/** The space between the two halves, and the round corners, as a part of the height. */
const SPLIT = 0.05;
const ROUND = 0.2;

/** A half of a tile: its middle, its outline, and the outline of the whole tile. The input is left. */
function halfOf({ at: [x, y], size: [width, height] }: TileForm, side: Side) {
  const wide = (width - SPLIT * height) / 2;
  const round = ROUND * height;
  const middle: Place = [side === "input" ? x + wide / 2 : x + width - wide / 2, y + height / 2];
  return {
    middle,
    outline: roundedBox(
      middle,
      [wide, height],
      side === "input" ? [round, 0, 0, round] : [0, round, round, 0],
    ),
  };
}

/** A line around a tile, with some space between them. */
function edgeOf(
  key: string,
  { at: [x, y], size: [width, height] }: TileForm,
  space: number,
  thick: number,
  tone: Tone,
  strength: number,
): Stroke<Tone> {
  const [at, size] = [
    [x - space, y - space] as const,
    [width + 2 * space, height + 2 * space] as const,
  ];
  return lineAround(key, at, size, thick, tone, strength, ROUND * height + space);
}

/** The place of a type in the table. The first one is large at the start. */
function placeOf({ near, tile, next }: Form, { tiles }: Shot, pair: Pair): TileForm {
  const { at } = tile;
  const place = {
    ...tile,
    at: [
      at[0] + TYPES.indexOf(pair.input) * next[0],
      at[1] + TYPES.indexOf(pair.result) * next[1],
    ] as const,
  };
  return samePair(pair, FIRST) ? mixAll(near, place, smooth(within(tiles, 0, 0.5))) : place;
}

/** The first type is there from the start. The others come one after the other, from the upper left corner on. */
function strengthOf({ tiles }: Shot, pair: Pair): number {
  const far = TYPES.indexOf(pair.input) + TYPES.indexOf(pair.result);
  return samePair(pair, FIRST)
    ? 1
    : smooth(staggered(within(tiles, 0.5, 1), far, 2 * TYPES.length - 1, 3));
}

/** 1: this type is right for each line of the code. */
const lightOf = ({ cuts, mix }: Shot, pair: Pair): number => {
  const fits = LINES.reduce(
    (left, line) => (fitsLine(pair, line) ? left : left * (1 - cuts[line])),
    1,
  );
  return MIX.some((other) => samePair(other, pair))
    ? fits
    : fits * (1 - smooth(within(mix, 0, 0.3)));
};

function drawTiles(form: Form, { shot }: Moment) {
  const surfaces: Surface<Tone>[] = [];
  const labels: Text[] = [];
  for (const pair of PAIRS) {
    const place = placeOf(form, shot, pair);
    const light = lightOf(shot, pair);
    for (const side of SIDES) {
      const key = `${side} of ${pair.input} ${pair.result}`;
      const { middle, outline } = halfOf(place, side);
      const strength =
        strengthOf(shot, pair) * (side === "result" && samePair(pair, FIRST) ? shot.result : 1);
      surfaces.push({ key, outline, tone: side, light, strength });
      labels.push(
        inMiddle<Tone>(key, middle, pair[side], inkOn(light), place.words, {
          strength: afterOther(strength),
        }),
      );
    }
  }
  // The first type has a place for its result before the result comes.
  surfaces.unshift({
    key: "result place",
    outline: halfOf(placeOf(form, shot, FIRST), "result").outline,
    tone: "empty",
    light: 0,
    strength: 1 - shot.result,
  });
  const more = ([x, y]: Place, key: string): Text =>
    typeset<Tone>(key, [x, y], "…", "muted", "note", {
      size: form.more.size,
      strength: smooth(within(shot.tiles, 0.8, 1)),
    });
  return {
    surfaces,
    labels: [...labels, more(form.more.right, "more right"), more(form.more.below, "more below")],
  };
}

/** The place of a line in the code: below the lines that are there. It makes room before the new line comes. */
function boxOfLine({ code }: Form, { lines }: Shot, line: Line): TileForm {
  const before = LINES.slice(0, LINES.indexOf(line));
  const row = before.reduce((sum, other) => sum + smooth(within(lines[other], 0, 0.5)), 0);
  const [x, y] = code.line;
  return {
    at: [x, y + row * code.down - code.size[1] / 2],
    size: code.size,
    words: code.words,
  };
}

function drawCode(form: Form, { shot }: Moment) {
  const { code } = form;
  const parts = LINES.map((line) => {
    const { at, size, words } = boxOfLine(form, shot, line);
    const strength = afterOther(shot.lines[line]);
    const round = size[1] / 2;
    return {
      surfaces: [
        boxAt<Tone>(`${line} off`, at, size, round, "empty", { light: 0, strength }),
        boxAt<Tone>(line, at, size, round, "line", { strength: strength * shot.cuts[line] }),
      ],
      label: inMiddle<Tone>(
        `code ${line}`,
        [at[0] + 0.55 * size[1], at[1] + size[1] / 2],
        CODE[line],
        { from: "muted", to: "text", k: shot.cuts[line] },
        words,
        { anchor: "start", strength },
      ),
    };
  });
  return {
    surfaces: parts.flatMap(({ surfaces }) => surfaces),
    labels: [
      typeset<Tone>("function", code.name, "f(x)", "text", "value", {
        anchor: "start",
        size: code.words,
        strength: smooth(shot.code),
      }),
      ...parts.map(({ label }) => label),
    ],
  };
}

/** The words above the large type. In the mix, it is not the answer for a code. */
const ABOVE = [
  ["above", "One type for all that fit"],
  ["above mix", "One type for both tiles"],
] as const;

/** The one type for all that fit. A half with a hole is an empty place with a letter. */
function drawLarge(form: Form, { shot }: Moment) {
  const { large, above, small } = form;
  const strength = afterOther(shot.large);
  const surfaces: Surface<Tone>[] = [];
  const labels: Text[] = [];
  for (const side of SIDES) {
    const { middle, outline } = halfOf(large, side);
    const terms = shot.halves[side];
    const known = terms.int + terms.bool;
    surfaces.push({ key: `large ${side} hole`, outline, tone: "empty", light: 0, strength });
    surfaces.push({
      key: `large ${side}`,
      outline,
      tone: side,
      light: 1,
      strength: strength * smooth(known),
    });
    for (const term of TERMS) {
      labels.push(
        inMiddle<Tone>(
          `large ${side} ${term}`,
          middle,
          term,
          term === "X" || term === "Y" ? "answer" : "dark",
          large.words,
          { strength: strength * afterOther(terms[term]) },
        ),
      );
    }
  }
  const { at, size } = large;
  return {
    surfaces,
    lines: [edgeOf("large edge", large, 1.2, 0.4, "answer", strength)],
    labels: [
      ...labels,
      ...ABOVE.map(([key, words], i) =>
        typeset<Tone>(key, above, words, "answer", "note", {
          anchor: "start",
          size: small,
          strength: strength * afterOther(i === 0 ? 1 - shot.mix : shot.mix),
        }),
      ),
      inMiddle<Tone>(
        "none",
        [at[0] + size[0] / 2, at[1] + size[1] / 2],
        "No type fits",
        "answer",
        large.words * 0.8,
        { strength: afterOther(shot.none) },
      ),
    ],
  };
}

/** A line around the type that the person asks for. */
function drawPicked(form: Form, { shot, own }: Moment): readonly Stroke<Tone>[] {
  return shot.free < 1 || own.picked === null
    ? []
    : [edgeOf("picked", placeOf(form, shot, own.picked), 0.6, 0.5, "text", 1)];
}

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const { shot } = moment;
  const tiles = drawTiles(form, moment);
  const code = drawCode(form, moment);
  const large = drawLarge(form, moment);
  return {
    boxes: [],
    surfaces: visible([...tiles.surfaces, ...code.surfaces, ...large.surfaces]),
    lines: visible([...large.lines, ...drawPicked(form, moment)]),
    dots: [],
    labels: visible([
      ...tiles.labels,
      ...code.labels,
      ...large.labels,
      ...NOTE_IDS.flatMap((id) =>
        noteLines<Tone>(`note ${id}`, form, NOTES[id], "text", afterOther(shot.notes[id])),
      ),
    ]),
    areas: shot.free === 1 ? areasOf(form, moment) : [],
  };
}

/** The lines of the code, and each type. The Tab key stops at the lines and at the types with the input int. */
function areasOf(form: Form, { shot, own }: Moment): readonly Area[] {
  const area = (
    key: string,
    { at: [x, y], size }: TileForm,
    round: number,
    more: Omit<Area, "key" | "corners">,
  ): Area => ({
    key,
    corners: roundedBox([x + size[0] / 2, y + size[1] / 2], size, [round, round, round, round]),
    ...more,
  });
  return [
    ...LINES.map((line) =>
      area(`choose ${line}`, boxOfLine(form, shot, line), form.code.size[1] / 2, {
        label: `The line ${CODE[line]}`,
        pressed: own.lines.includes(line),
        tabStop: true,
        set: { [line]: 1 },
      }),
    ),
    ...PAIRS.map((pair, i) =>
      area(
        `pick ${pair.input} ${pair.result}`,
        placeOf(form, shot, pair),
        ROUND * form.tile.size[1],
        {
          label: `Ask for the type ${pair.input} in, ${pair.result} out`,
          pressed: own.picked !== null && samePair(own.picked, pair),
          tabStop: pair.input === TYPES[0],
          set: { picked: i },
        },
      ),
    ),
  ];
}
