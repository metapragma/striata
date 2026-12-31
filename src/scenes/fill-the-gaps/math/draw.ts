/** The picture of a moment, in one of the two forms. */
import { cornersOf } from "../../../math/cards";
import {
  type Area,
  type Drawing,
  type Label,
  type Line,
  type Part,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { emptyPlace, fieldTile, rowName, wordsAt } from "../../../math/fields";
import { afterOther } from "../../../math/film";
import { joined, type Layer } from "../../../math/layers";
import { mix, smooth, within } from "../../../math/motion";
import { answerLines, areaOf, HALF, noteLines, pillsOf } from "../../../math/parts";
import { NOTE_IDS, NOTES, type Shot } from "./film";
import { type Form, middleOf } from "./form";
import {
  type Both,
  CLOSED,
  type Equal,
  FIELDS,
  FIRST,
  type Field,
  fill,
  joinedType,
  other,
  type RecordType,
  ROWS,
  type Row,
  restOf,
  SIDES,
  type Side,
  TYPES,
  textOf,
  unnamed,
} from "./program";
import type { Tone } from "./tones";

export interface Moment {
  readonly shot: Shot;
  readonly types: Both<RecordType>;
}

export const ANSWERS = ["id", "city", "Nothing"] as const;
export const ANSWER = [
  "Each rest holds the field of",
  "the other side. T holds all others.",
] as const;
/** The functions, the rests of their types, and the new rest. */
const HEADS: Both<string> = { left: "x in nextId", right: "x in loud" };
const PAIR = "x in pair";
const RESTS: Both<string> = { left: "R", right: "S" };
const NEW = "T";
/** The strength of the quiet frame around the rows of an open tile. */
const FRAME = 0.55;

type Parts = Partial<Layer<Tone>>;
const isField = (row: Row): row is Field => row !== "others";

/** A part starts exactly over the original, so it can come there at once. */
const comes = (progress: number): number => smooth(within(progress, 0, 0.08));
/** A part goes early, before another part covers it. */
const early = (progress: number): number => 1 - smooth(within(progress, 0, 0.2));
/** A part comes or goes when the parts that move are at their places. */
const late = (progress: number): number => smooth(within(progress, 0.88, 1));

const columnOf = (form: Form, side: Side, merged: number): number =>
  mix(form.column[side], middleOf(form), merged);
const rowOf = ({ rows }: Form, row: Row): number => rows[ROWS.indexOf(row)] ?? rows[1];

/** Many rows as one place: its middle and its height. The rows of a rest are always neighbors. */
function regionOf(
  form: Form,
  rows: readonly Row[],
): { readonly y: number; readonly height: number } {
  const all = rows.map((row) => rowOf(form, row));
  const [top, bottom] = [Math.min(...all), Math.max(...all)];
  return { y: (top + bottom) / 2, height: bottom - top + form.height };
}

/** The rest of a type: one closed tile, and then a quiet frame around what it holds. */
function drawRest(form: Form, { shot, types }: Moment, side: Side): Parts {
  const covered = 1 - shot.open[side];
  const { y, height } = regionOf(form, unnamed(types[side]));
  const pad = 2 * form.pad * shot.open[side];
  return fieldTile(
    `${side} rest`,
    [columnOf(form, side, shot.merged), y],
    [form.width + pad, height + pad],
    "kept",
    [[RESTS[side], form.size.letter, afterOther(covered * shot.rest[side])]],
    {
      light: shot.bright[side] * covered,
      strength:
        shot.rest[side] *
        mix(1, FRAME, shot.open[side]) *
        (1 - smooth(within(shot.merged, 0, 0.5))),
      row: form.height,
    },
  );
}

/** The rows that a type does not name, if they are absent: in the open rest, or because there is no rest. */
const drawAbsent = (form: Form, { shot, types }: Moment, equal: Equal, side: Side): Parts =>
  joined<Tone>(
    unnamed(types[side]).map((row): Parts => {
      const at: Place = [form.column[side], rowOf(form, row)];
      const size = [form.width, form.height] as const;
      const entry = equal.entries[side][row];
      const inRest = entry === "absent" ? shot.rest[side] * afterOther(shot.open[side]) : 0;
      const strength = Math.max(inRest, shot.none[side]);
      const clash = entry === "clash" ? shot.clash : 0;
      return joined<Tone>([
        emptyPlace(`${side} ${row} place`, at, size, strength),
        wordsAt(
          `${side} ${row} says`,
          at,
          ["absent"],
          form.size.name,
          "text",
          afterOther(strength * (1 - clash)),
        ),
        fieldTile(
          `${side} ${row} missing`,
          at,
          size,
          "clash",
          [["absent", form.size.name, afterOther(clash)]],
          {
            strength: strength * clash,
          },
        ),
      ]);
    }),
  );

/** The others, that nobody names. In each rest they are not known. Then they become one new rest. */
function drawShared(form: Form, { shot }: Moment): Parts {
  const { shared, merged, used, open, rest, bright } = shot;
  const { size, width, height } = form;
  const y = rowOf(form, "others");
  const [left, right] = [columnOf(form, "left", merged), columnOf(form, "right", merged)];
  const seen = (side: Side): number => rest[side] * afterOther(open[side]);
  // The left tile grows over the right one, so at the end there is only one tile.
  const grown = (right - left) * shared;
  const middle: Place = [left + grown / 2, y];
  const pad = 2 * form.pad * used;
  const unknown = ["?", size.type, early(shared)] as const;
  return joined<Tone>([
    fieldTile("right shared", [right, y], [width, height], "kept", [unknown], {
      light: bright.right,
      strength: seen("right") * (1 - late(shared)),
    }),
    fieldTile(
      "left shared",
      middle,
      [width + grown + pad, height + pad],
      "kept",
      [unknown, [NEW, size.letter, afterOther(shared * (1 - used))]],
      {
        light: mix(bright.left, Math.max(bright.left, bright.right), shared) * (1 - used),
        strength: seen("left") * mix(1, FRAME, used),
        row: height,
      },
    ),
    fieldTile("used", middle, [width, height], "kept", [["int", size.type, 1]], {
      strength: afterOther(used),
    }),
  ]);
}

/** A field that only one type names. It goes along its row into the rest of the other type. */
function drawGiven(form: Form, { shot }: Moment, equal: Equal, side: Side): Parts {
  const { merged, given, rest, bright } = shot;
  const [to, from] = [columnOf(form, side, merged), columnOf(form, other(side), merged)];
  return joined<Tone>(
    FIELDS.filter((field) => equal.entries[side][field] === "given").map((field): Parts => {
      const y = rowOf(form, field);
      const x = mix(from, to, given[field]);
      const strength = rest[side] * comes(given[field]) * (1 - late(merged));
      // The tile comes out from below the other one. So its word shows when it is beside this one.
      const beside = smooth(within(Math.abs(x - from) / form.width, 0.9, 1.05));
      const ends = [from, to].sort((a, b) => a - b);
      const line: Line<Tone> = {
        key: `${side} ${field} line`,
        points: [
          [(ends[0] ?? 0) + form.width / 2, y],
          [(ends[1] ?? 0) - form.width / 2, y],
        ],
        width: form.line,
        tone: "kept",
        strength: rest[side] * late(given[field]) * early(merged),
      };
      return joined<Tone>([
        fieldTile(
          `${side} ${field} given`,
          [x, y],
          [form.width, form.height],
          "kept",
          [[TYPES[field], form.size.type, beside * early(merged)]],
          { light: bright[side], strength },
        ),
        { lines: [line] },
      ]);
    }),
  );
}

/** The fields that a type names itself. */
const drawOwn = (form: Form, { shot, types }: Moment, equal: Equal, side: Side): Parts =>
  joined<Tone>(
    FIELDS.filter((field) => types[side][field]).map(
      (field): Parts =>
        fieldTile(
          `${side} ${field} own`,
          [columnOf(form, side, shot.merged), rowOf(form, field)],
          [form.width, form.height],
          "set",
          [[TYPES[field], form.size.type, 1]],
          {
            light: shot.bright[side],
            strength: shot.own[side],
            clash: equal.entries[other(side)][field] === "clash" ? shot.clash : 0,
          },
        ),
    ),
  );

/** The names of the rows, of the two columns, and of the one type at the end. */
function drawNames(form: Form, { shot, types }: Moment): readonly Label<Tone>[] {
  const { own, rest, none, merged, used } = shot;
  const { size } = form;
  const x = columnOf(form, "left", merged) - form.width / 2 - form.beside;
  const name = (row: Row, words: string, strength: number, alone = 1): Label<Tone> =>
    rowName(
      "row",
      [x, mix(regionOf(form, unnamed(FIRST.left)).y, rowOf(form, row), alone)],
      words,
      isField(row) ? "set" : "text",
      size.name,
      strength,
    );
  /** The name of a rest beside its frame, at the outer side of its column. */
  const beside = (side: Side, words: string, y: number, strength: number): Label<Tone> => {
    const way = side === "left" ? -1 : 1;
    const edge = columnOf(form, side, merged) + way * (form.width / 2 + form.pad + form.side);
    return typeset<Tone>(
      `beside ${side} ${words}`,
      [edge, y + HALF * size.side],
      words,
      "kept",
      "value",
      {
        anchor: side === "left" ? "end" : "start",
        size: size.side,
        strength,
      },
    );
  };
  const head = (key: string, words: string, at: number, strength: number): Label<Tone> =>
    typeset<Tone>(`head ${key}`, [at, form.head], words, "muted", "note", {
      size: size.name,
      strength,
    });
  return [
    name("id", "id", own.left),
    // The others are all rows of the rest, until the second type names one of them.
    name("others", "others", (rest.left + none.left) * afterOther(1 - used), own.right),
    name("others", "size", afterOther(used)),
    name("city", "city", own.right),
    ...SIDES.map((side) =>
      head(side, HEADS[side], form.column[side], own[side] * afterOther(1 - merged)),
    ),
    ...SIDES.map((side) =>
      beside(
        side,
        RESTS[side],
        regionOf(form, unnamed(types[side])).y,
        rest[side] * afterOther(shot.open[side]) * afterOther(1 - merged),
      ),
    ),
    beside("right", NEW, rowOf(form, "others"), afterOther(used)),
    head("one", PAIR, middleOf(form), afterOther(merged)),
  ];
}

const plain = (text: string): Part<Tone> => ({ text, tone: "text" });
const set = (text: string): Part<Tone> => ({ text, tone: "set" });
const kept = (text: string): Part<Tone> => ({ text, tone: "kept" });

/** The program, the two rests as text, and the types of the last two steps as text. */
function drawText(form: Form, { shot, types }: Moment, equal: Equal): readonly Label<Tone>[] {
  const { size, half, code, facts } = form;
  const line = (key: string, y: number, parts: readonly Part<Tone>[], strength: number) =>
    typeset<Tone>(key, [-half, y], parts, "text", "note", {
      anchor: "start",
      size: size.code,
      strength: afterOther(strength),
    });
  const { lines } = shot;
  const isError = equal.clashes.length > 0;
  return [
    line(
      "code nextId",
      code[0],
      [plain("nextId = (x) => "), set("x.id"), plain(" + 1")],
      lines.nextId,
    ),
    line(
      "code loud",
      code[1],
      [plain("loud = (x) => "), set("x.city"), plain(".toUpperCase()")],
      lines.loud,
    ),
    line("code pair", code[2], [plain("pair = (x) => [nextId(x), loud(x)]")], lines.pair),
    line(
      "code record",
      facts[0],
      [plain('shop = { id: 7, city: "Rio", '), kept("size: 3"), plain(" }")],
      lines.call,
    ),
    line("code call", facts[1], [plain("pair(shop)")], lines.call),
    ...SIDES.map((side, i) =>
      line(
        `fact ${side}`,
        facts[i] ?? 0,
        [plain(`${RESTS[side]} = `), kept(textOf(restOf(FIRST, side), NEW))],
        shot.facts[side],
      ),
    ),
    // The type of `x` in each function, with its rest and without it.
    ...SIDES.flatMap((side, i) =>
      ([true, false] as const).map((rest) =>
        line(
          `type ${side} ${rest ? "open" : "closed"}`,
          code[i] ?? 0,
          [plain(`${HEADS[side]}: ${textOf({ ...types[side], rest }, RESTS[side])}`)],
          lines.types * afterOther(rest ? 1 - shot.none[side] : shot.none[side]),
        ),
      ),
    ),
    line(
      "type pair",
      code[2],
      [plain(`${PAIR}: ${isError ? "no type" : textOf(joinedType(types), NEW)}`)],
      shot.says,
    ),
    typeset<Tone>(
      "says",
      [middleOf(form), form.says],
      isError ? "type error" : "equal",
      "text",
      "value",
      {
        size: size.say,
        strength: afterOther(shot.says),
      },
    ),
  ];
}

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const { shot, types } = moment;
  const equal = fill(types);
  const pills = pillsOf<Tone>(form.pills, "answer", ANSWERS, afterOther(shot.ask), {
    on: "dark",
    off: "text",
  });
  const parts = joined<Tone>([
    ...SIDES.map((side) => drawRest(form, moment, side)),
    ...SIDES.map((side) => drawAbsent(form, moment, equal, side)),
    ...(equal.isOpen ? [drawShared(form, moment)] : []),
    ...SIDES.map((side) => drawGiven(form, moment, equal, side)),
    ...SIDES.map((side) => drawOwn(form, moment, equal, side)),
  ]);
  return {
    boxes: [],
    surfaces: visible([
      ...parts.surfaces,
      ...pills.map(
        ({ key, outline, strength }): Surface<Tone> => ({
          key,
          outline,
          tone: "button",
          light: 1,
          strength,
        }),
      ),
    ]),
    lines: visible(parts.lines),
    dots: [],
    labels: visible([
      ...parts.labels,
      ...drawNames(form, moment),
      ...drawText(form, moment, equal),
      ...pills.map(({ text }) => text),
      ...answerLines<Tone>(form, ANSWER, "answer", afterOther(shot.answer)),
      ...NOTE_IDS.flatMap((id) =>
        noteLines<Tone>(`note ${id}`, form, NOTES[id], "text", afterOther(shot.notes[id])),
      ),
    ]),
    areas: [
      ...(shot.ask === 1 ? pills.map((pill) => areaOf(pill, { guess: pill.i + 1 })) : []),
      ...(shot.free === 1 ? SIDES.flatMap((side) => typeAreas(form, types, side)) : []),
    ],
  };
}

/** The names of the parameters for the two types. A type always names the field that its function reads. */
export const TYPE_PARAMS = {
  left: { others: "leftRest", city: "leftCity" },
  right: { id: "rightId", others: "rightRest" },
} as const satisfies Both<Partial<Record<Row, string>>>;

/** A click on a row of a type changes this field, or in the middle row, the rest: it goes away, or it comes. */
const typeAreas = (form: Form, types: Both<RecordType>, side: Side): readonly Area[] =>
  Object.entries(TYPE_PARAMS[side]).map(([name, param]): Area => {
    const row = name as Row;
    const part = isField(row) ? row : "rest";
    const isThere = types[side][part];
    return {
      key: `${side} ${row} area`,
      corners: cornersOf(
        [form.column[side] - form.width / 2, rowOf(form, row) - form.height / 2],
        [form.width, form.height],
      ),
      // The label stays the same: `pressed` says if the part is not as in the steps.
      label: `Type of ${HEADS[side]}: change the ${part}`,
      pressed: isThere !== CLOSED[side][part],
      tabStop: true,
      set: { [param]: isThere ? 0 : 1 },
    };
  });
