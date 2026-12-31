/** The picture of a moment, in one of the two forms. */
import { boxAt, cornersOf, wire } from "../../../math/cards";
import {
  type Area,
  type Drawing,
  inkOn,
  type Label,
  type Line,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { notesAt } from "../../../math/lanes";
import { mix, smooth, staggered, within } from "../../../math/motion";
import { NOTE_IDS, NOTES, NUMBERS, type Shot } from "./film";
import type { Form } from "./form";
import {
  CELLS,
  FILM_NAMES,
  FIRST,
  fullCells,
  isIn,
  listOf,
  NAMES,
  type Name,
  OVER,
  perhaps,
} from "./names";
import type { Tone } from "./tones";

export interface Moment {
  readonly shot: Shot;
  /** The names that the person has in the list. */
  readonly list: number;
}

/** The parts of a picture that lie on each other. */
interface Layer {
  readonly surfaces: readonly Surface<Tone>[];
  readonly lines: readonly Line<Tone>[];
  readonly labels: readonly Label<Tone>[];
}
const layer = (parts: Partial<Layer>): Layer => ({
  surfaces: [],
  lines: [],
  labels: [],
  ...parts,
});

const RADIUS = 0.6;

const leftOf = ({ cells }: Form, number: number): number =>
  cells.left + (number - 1) * cells.unit + cells.gap / 2;
const widthOf = ({ cells }: Form): number => cells.unit - cells.gap;
const middleOf = (form: Form, number: number): number => leftOf(form, number) + widthOf(form) / 2;

/** The top of a line over the row. The last line of the list is just over the row. */
const overAt = ({ row, line, over }: Form, i: number, lines: number): number =>
  row.top - over - (lines - 1 - i) * line.step - line.height;
/** The top of a line below the row. */
const belowAt = ({ row, line, under }: Form, i: number): number =>
  row.top + row.height + under + i * line.step;

/** A small number in the middle of a box. */
const inBox = (
  form: Form,
  key: string,
  number: number,
  [top, height]: readonly [number, number],
  tone: Label<Tone>["parts"][number]["tone"],
  strength: number,
): Label<Tone> =>
  typeset<Tone>(
    key,
    [middleOf(form, number), top + height / 2 + 0.35 * form.sizes.number],
    `${number}`,
    tone,
    "data",
    { size: form.sizes.number, strength },
  );

const nameAt = (
  form: Form,
  { name }: Name,
  key: string,
  top: number,
  strength: number,
  down = form.line.height / 2 + 0.3 * form.sizes.name,
): Label<Tone> =>
  typeset<Tone>(key, [form.left, top + down], name, "text", "value", {
    anchor: "start",
    size: form.sizes.name,
    strength,
  });

/** The points of the line around a box. A closed line repeats its first two corners. */
const closed = (corners: readonly Place[]): readonly Place[] => [
  ...corners,
  ...corners.slice(0, 2),
];

/** The numbers of a name of the list, each one over its cell. `light`: how bright each number is. */
function listed(
  form: Form,
  name: Name,
  top: number,
  light: (number: number) => number,
  strength: number,
): Layer {
  const { height } = form.line;
  return layer({
    surfaces: name.numbers.map((number) =>
      boxAt<Tone>(
        `listed ${name.name} ${number}`,
        [leftOf(form, number), top],
        [widthOf(form), height],
        RADIUS,
        "listed",
        { light: light(number), strength },
      ),
    ),
    labels: name.numbers.map((number) =>
      inBox(
        form,
        `number ${name.name} ${number}`,
        number,
        [top, height],
        inkOn(light(number)),
        strength,
      ),
    ),
  });
}

/**
 * The numbers of a name in the question. A number over or below a full cell is a full box. If the
 * cell is empty, only the line around the box stays. `compared`: how much of this shows.
 */
function questioned(
  form: Form,
  name: Name,
  top: number,
  isFull: (number: number) => boolean,
  compared: number,
  strength: number,
): Layer {
  const size = [widthOf(form), form.line.height] as const;
  const out = (number: number): number => (isFull(number) ? 0 : compared);
  return layer({
    surfaces: name.numbers.map((number) =>
      boxAt<Tone>(
        `asked ${name.name} ${number}`,
        [leftOf(form, number), top],
        size,
        RADIUS,
        "asked",
        {
          strength: strength * (1 - out(number)),
        },
      ),
    ),
    lines: name.numbers.map((number) => ({
      key: `around ${name.name} ${number}`,
      points: closed(cornersOf([leftOf(form, number), top], size)),
      width: form.wire,
      tone: "asked",
      strength: strength * out(number),
    })),
    labels: name.numbers.map((number) =>
      inBox(
        form,
        `asked number ${name.name} ${number}`,
        number,
        [top, form.line.height],
        { from: "dark", to: "text", k: out(number) },
        strength,
      ),
    ),
  });
}

/** How far a name of the film is on its way: its numbers come, and then they fall one after the other. */
const cameOf = ({ added }: Shot, i: number): number => smooth(within(added - i, 0, NUMBERS));
const fallOf = ({ added }: Shot, i: number, k: number): number =>
  staggered(within(added - i, NUMBERS, 1), k, 3, 2);
/** At this part of its way down, a number starts to fill its cell. */
const REACHES = 0.9;

const ROW: readonly number[] = Array.from({ length: CELLS }, (_, i) => i + 1);

/** How full a cell is in the film, from 0 to 1. */
const filmFill = (shot: Shot, number: number): number =>
  Math.max(
    ...NAMES.slice(0, OVER).map(({ numbers }, i) => {
      const k = numbers.indexOf(number);
      return k < 0 ? 0 : within(fallOf(shot, i, k), REACHES, 1);
    }),
  );
/** The numbers of the cells that are full in the film. */
const filmCells = (shot: Shot): ReadonlySet<number> =>
  new Set(ROW.filter((number) => filmFill(shot, number) === 1));

/** The cells that are full now. In the last step, the list of the person fills them. */
const cellsNow = ({ shot, list }: Moment): ReadonlySet<number> =>
  shot.own < 0.5 ? filmCells(shot) : fullCells(listOf(list));

/** The picture of the film goes, and then the picture of the person comes at the same places. */
const filmPart = (own: number): number => 1 - within(own, 0, 0.5);
const ownPart = (own: number): number => within(own, 0.5, 1);

/** The words on the closed list go before its names come. */
const openPart = (list: number): number => within(list, 0.5, 1);

/** The row of cells, with the line around the one that decides. */
function drawRow(form: Form, moment: Moment): Layer {
  const { shot, list } = moment;
  const { row } = shot;
  const { top, height } = form.row;
  const [filmFull, ownFull] = [filmCells(shot), fullCells(listOf(list))];
  const fillOf = (number: number): number =>
    mix(filmFill(shot, number), ownFull.has(number) ? 1 : 0, shot.own);
  const cell = (key: string, number: number, tone: Tone, strength: number) =>
    boxAt<Tone>(key, [leftOf(form, number), top], [widthOf(form), height], RADIUS, tone, {
      strength,
    });
  return layer({
    surfaces: ROW.flatMap((number) => [
      cell(`cell ${number}`, number, "empty", row),
      cell(`full ${number}`, number, "listed", row * fillOf(number)),
    ]),
    lines: (NAMES[shot.who]?.numbers ?? [])
      .filter((number) => !filmFull.has(number))
      .map((number) => ({
        key: `proof ${number}`,
        points: closed(cornersOf([leftOf(form, number), top], [widthOf(form), height])),
        width: 1.6 * form.wire,
        tone: "sure",
        strength: shot.proof,
      })),
    labels: ROW.map((number) =>
      inBox(
        form,
        `cell number ${number}`,
        number,
        [top, height],
        { from: "muted", to: "dark", k: fillOf(number) },
        row,
      ),
    ),
  });
}

/** The name that explains a full cell: the name in the question if it is in the list, or the first name that filled the cell. */
const makerOf = ({ who }: Shot, number: number): number =>
  who < OVER ? who : NAMES.findIndex(({ numbers }) => numbers.includes(number));

/** The list in the film: each name comes with its numbers, and copies of the numbers fall on the row. */
function drawList(form: Form, moment: Moment): Layer {
  const { shot } = moment;
  const asked = NAMES[shot.who]?.numbers ?? [];
  const shown = openPart(shot.list) * filmPart(shot.own);
  const parts = NAMES.slice(0, OVER).map((name, i): Layer => {
    const top = overAt(form, i, shot.lines);
    const came = cameOf(shot, i);
    // The last name that came is bright, and so is a number that explains a full cell.
    const recent = shot.recent * (1 - within(shot.added - i, 1, 1 + NUMBERS));
    const light = (number: number): number =>
      Math.max(recent, asked.includes(number) && makerOf(shot, number) === i ? shot.makers : 0);
    const own = listed(form, name, top, light, shown * came);
    const falling = name.numbers.map((number, k) => {
      const way = fallOf(shot, i, k);
      return boxAt<Tone>(
        `falling ${name.name} ${number}`,
        [leftOf(form, number), mix(top, form.row.top + 1, way * way)],
        [widthOf(form), form.line.height],
        RADIUS,
        "listed",
        { strength: shown * Math.min(1, 8 * way, 8 * (1 - way)) },
      );
    });
    return layer({
      surfaces: [...falling, ...own.surfaces],
      labels: [
        ...own.labels,
        nameAt(form, name, `name ${name.name}`, top, shown * (i < FIRST ? 1 : came)),
      ],
    });
  });
  return joined([closedList(form, shot), ...parts]);
}

/** While only the row answers, nobody reads the list. A quiet box stands at its place. */
function closedList(form: Form, { list, lines, own }: Shot): Layer {
  const [top, end] = [overAt(form, 0, lines), overAt(form, lines - 1, lines) + form.line.height];
  const right = leftOf(form, CELLS) + widthOf(form);
  const strength = (1 - list) * filmPart(own);
  const words = (1 - within(list, 0, 0.5)) * filmPart(own);
  return layer({
    surfaces: [
      boxAt<Tone>("closed", [form.left, top], [right - form.left, end - top], 1.2, "empty", {
        light: 0,
        strength,
      }),
    ],
    labels: [
      typeset<Tone>(
        "closed words",
        [(form.left + right) / 2, (top + end) / 2 + 0.35 * form.sizes.small],
        "nobody reads the list now",
        "muted",
        "note",
        { size: form.sizes.small, strength: words },
      ),
    ],
  });
}

const joined = (parts: readonly Layer[]): Layer => ({
  surfaces: parts.flatMap(({ surfaces }) => surfaces),
  lines: parts.flatMap(({ lines }) => lines),
  labels: parts.flatMap(({ labels }) => labels),
});

const WORDS = { perhaps: "perhaps", sure: "surely not" } as const;

/** The name in the question, the lines to its cells, and the answer of the row. */
function drawQuestion(form: Form, moment: Moment): Layer {
  const { shot } = moment;
  const who = NAMES[shot.who];
  if (who === undefined) {
    throw new Error("There is no such name.");
  }
  const { row, line } = form;
  const top = belowAt(form, 0);
  const shown = filmPart(shot.own);
  const asked = shot.asked * shown;
  const cells = filmCells(shot);
  const isFull = (number: number): boolean => cells.has(number);
  const maybe = perhaps(cells, who);
  const empty = who.numbers.filter((number) => !isFull(number));
  const up = who.numbers.map((number) =>
    wire<Tone>(
      `look ${number}`,
      [middleOf(form, number), top],
      [middleOf(form, number), row.top + row.height],
      { part: shot.look, strength: shot.look > 0 ? asked : 0 },
      "asked",
    ),
  );
  const down = who.numbers
    .filter(isFull)
    .map((number) =>
      wire<Tone>(
        `maker ${number}`,
        [middleOf(form, number), overAt(form, makerOf(shot, number), shot.lines) + line.height],
        [middleOf(form, number), row.top],
        { part: shot.makers, strength: shot.makers > 0 ? openPart(shot.list) * shown : 0 },
        "listed",
      ),
    );
  const strength = afterOther(shot.answer) * shown;
  const { at, reason } = form.answer;
  return joined([
    questioned(form, who, top, isFull, shot.look, asked),
    layer({
      lines: [...up, ...down].map((one) => one.line),
      labels: [
        nameAt(form, who, `asked name ${who.name}`, top, asked),
        typeset<Tone>(
          "answer",
          at,
          maybe ? WORDS.perhaps : WORDS.sure,
          maybe ? "text" : "sure",
          "title",
          { anchor: "start", size: form.sizes.answer, strength },
        ),
        typeset<Tone>(
          "reason",
          [at[0], reason],
          maybe ? "all three cells are full" : `cell ${empty.join(" and ")} is empty`,
          "muted",
          "note",
          { anchor: "start", size: form.sizes.small, strength },
        ),
      ],
    }),
  ]);
}

/** The words for the list and for the row. */
function drawWords(form: Form, moment: Moment): readonly Label<Tone>[] {
  const { head, row, lines, own } = moment.shot;
  const { list: listWords, row: rowWords } = form.words;
  const text = (
    key: string,
    at: Place,
    words: string,
    tone: Tone,
    size: number,
    strength: number,
  ) => typeset<Tone>(key, at, words, tone, "note", { anchor: "start", size, strength });
  return [
    ...listWords.lines.map(({ down, text: words, tone }, i) =>
      text(
        `list ${i}`,
        [listWords.x, overAt(form, 0, lines) + down],
        words,
        tone,
        form.sizes.small,
        head * filmPart(own),
      ),
    ),
    ...rowWords.lines.map(({ down, text: words, tone }, i) =>
      text(
        `row ${i}`,
        [rowWords.x, form.row.top + down],
        words.replace("#", `${cellsNow(moment).size}`),
        tone,
        rowWords.size,
        row,
      ),
    ),
  ];
}

/** In the last step, each name has its own line, and it is in the list or not. */
const lineOf = (form: Form, i: number): number =>
  i < OVER ? overAt(form, i, OVER) : belowAt(form, i - OVER);

function drawOwn(form: Form, { shot, list }: Moment): Layer {
  const strength = ownPart(shot.own);
  const full = fullCells(listOf(list));
  return joined(
    NAMES.map((name, i): Layer => {
      const top = lineOf(form, i);
      const inside = isIn(list, name);
      const own = inside
        ? listed(form, name, top, () => 0, strength)
        : questioned(form, name, top, (number) => full.has(number), 1, strength);
      const says = inside ? "in the list" : perhaps(full, name) ? WORDS.perhaps : WORDS.sure;
      const { own: place, sizes } = form;
      return joined([
        own,
        layer({
          labels: [
            nameAt(form, name, `name ${name.name}`, top, strength, place.name),
            typeset<Tone>(
              `answer ${name.name}`,
              [place.x, top + place.down],
              says,
              inside ? "muted" : says === WORDS.sure ? "sure" : "text",
              "note",
              { anchor: "start", size: sizes.own, strength },
            ),
          ],
        }),
      ]);
    }),
  );
}

/** The note of the last step. */
const ownNote = ({ list }: Moment): string =>
  list === FILM_NAMES
    ? "Rosa has two empty cells: 13 and 15."
    : fullCells(listOf(list)).size === CELLS
      ? "The row is full. It says “perhaps” to everybody."
      : NAMES.slice(0, OVER).every((name) => isIn(list, name))
        ? "One empty cell is enough for “surely not”."
        : "To take a name out, a new row is made from the list.";

/** In the last step, a click takes a name into the list, or out of it. */
function areasOf(form: Form, { shot, list }: Moment): readonly Area[] {
  if (shot.own < 1) {
    return [];
  }
  const { left, end, line } = form;
  return NAMES.map((name, i) => ({
    key: `line ${name.name}`,
    corners: cornersOf(
      [left - 1, lineOf(form, i) - (line.step - line.height) / 2],
      [end - left + 1, line.step],
    ),
    label: isIn(list, name)
      ? `Take ${name.name} out of the list`
      : `Put ${name.name} into the list`,
    tabStop: true,
    set: { list: isIn(list, name) ? list - name.bit : list + name.bit },
  }));
}

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const { own, notes } = moment.shot;
  const { surfaces, lines, labels } = joined([
    drawRow(form, moment),
    ...(own < 0.5 ? [drawList(form, moment), drawQuestion(form, moment)] : [drawOwn(form, moment)]),
  ]);
  const texts = [
    ...NOTE_IDS.map((id) => [id, NOTES[id], notes[id]] as const),
    ["own", ownNote(moment), own] as const,
  ];
  return {
    boxes: [],
    surfaces: visible(surfaces),
    lines: visible(lines),
    dots: [],
    labels: visible([
      ...labels,
      ...drawWords(form, moment),
      ...notesAt<Tone>(texts, [form.left, form.note.y], form.note.size, "text"),
    ]),
    areas: areasOf(form, moment),
  };
}
