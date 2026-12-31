/** The picture of a moment, in one of the two forms. */
import { boxAt, boxInRow, cornersOf } from "../../../math/cards";
import {
  type Area,
  type Drawing,
  type Label,
  type Paint,
  type Place,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther, lit } from "../../../math/film";
import { notesAt } from "../../../math/lanes";
import { joined, type Layer, lineAround } from "../../../math/layers";
import { mix, smooth, smoother, staggered, within } from "../../../math/motion";
import { areaOf, HALF_WORD, inMiddle, type Pill, pillsOf } from "../../../math/parts";
import { NOTE_IDS, NOTES, type Shot } from "./film";
import type { Form } from "./form";
import { COLUMNS, FLIES } from "./tables";
import type { Tone } from "./tones";
import { groupOf, PLACES, RULE_IDS, RULES, type Rule, setOf, worthOf } from "./windows";

/** The choice of a person: the places of a rule and of a row. */
export interface Choice {
  readonly rule: number;
  readonly row: number;
}
export const ruleOf = ({ rule }: Choice): Rule => RULES[rule] ?? RULES[0];

const RADIUS = 0.8;

/** What the picture shows: a shot of the film, or in the last step the choice of the person. */
export const momentOf = (shot: Shot, choice: Choice): Shot =>
  shot.own < 1
    ? shot
    : {
        ...shot,
        rules: lit(RULE_IDS, [(RULES[choice.rule] ?? RULES[0]).id]),
        looks: lit(PLACES, [choice.row]),
      };

/** The ink on a surface on its way from quiet to bright. It changes fast, so it always stands out. */
const inkFrom = (light: number): Paint<Tone> => ({
  from: "text",
  to: "dark",
  k: within(light, 0.4, 0.6),
});

/** How much a row is in the set of another one. Between two rules, it is on its way. */
const inSet = ({ rules }: Shot, own: number, other: number): number =>
  RULES.reduce((sum, rule) => sum + (setOf(rule, own).includes(other) ? rules[rule.id] : 0), 0);

/** The motion that melts equal lines: first the texts go that have no place any more, then the lines come together. */
function meltOf({ melt }: Shot, place: number) {
  const { group, first } = groupOf(RULES[0], place);
  const [goes, moves, ends] = [
    smooth(within(melt, 0, 0.35)),
    smoother(within(melt, 0.35, 0.9)),
    smooth(within(melt, 0.9, 1)),
  ];
  return {
    isFirst: first === place,
    at: mix(place, group, moves),
    /** The code, the day and the hours, and all texts of a line that melts into another one. */
    text: 1 - goes,
    /** The boxes of a line that melts into another one. */
    box: first === place ? 1 : 1 - ends,
  };
}

/** The places of one row: its height, the columns of the table, and the places of its line. */
export function placesOf({ rows, table, line }: Form, at: number) {
  const top = rows.top + at * rows.pitch;
  let left = table.left;
  const columns = table.widths.map((width) => {
    const corner: Place = [left, top];
    left += width + table.gap;
    return [corner, [width, rows.height]] as const;
  });
  const cells = PLACES.map((i) =>
    boxInRow({ left: line.left, top, size: [line.width, rows.height], gap: line.gap }, i + 1),
  );
  return { top, middle: top + rows.height / 2, columns, cells, right: left - table.gap };
}

/** One row of the table, and beside it the line with the hours of its set and their value. */
function drawRow(form: Form, shot: Shot, place: number): Layer<Tone> {
  const row = FLIES[place] ?? FLIES[0];
  const melt = meltOf(shot, place);
  const { middle, columns, cells, right, top } = placesOf(form, melt.at);
  const light = Math.max(
    shot.all,
    ...PLACES.map((own) => (shot.looks[own] ?? 0) * inSet(shot, own, place) * (1 - shot.asks)),
  );
  const look = shot.looks[place] ?? 0;
  const there = shot.lines[place] ?? 0;
  const own = melt.isFirst ? 1 : melt.text;

  const table = COLUMNS.map((column, i): Partial<Layer<Tone>> => {
    const [corner, size] = columns[i] ?? [
      [0, 0],
      [0, 0],
    ];
    const isId = column === "id";
    const words = `${row[column]}`;
    const at: Place = [corner[0] + form.table.inset, middle];
    const look = { anchor: "start", strength: isId ? own : melt.text } as const;
    return {
      surfaces: [
        boxAt<Tone>(`${column} ${place}`, corner, size, RADIUS, isId ? "pilot" : "flight", {
          light,
          strength: isId ? melt.box : melt.text,
        }),
      ],
      labels: [
        column === "id" || column === "hours"
          ? inMiddle<Tone>(`${column} ${place}`, at, words, inkFrom(light), form.number, look)
          : typeset<Tone>(
              `${column} ${place}`,
              [at[0], at[1] + HALF_WORD * form.word],
              words,
              inkFrom(light),
              "data",
              { ...look, size: form.word },
            ),
      ],
    };
  });

  // Only a row that the picture looks at has a bright line. In a group, no line is bright.
  // The numbers of the first line come from the table. A copy shows when it has left its number.
  const [from, fromSize] = placesOf(form, 0).columns[3] ?? [
    [0, 0],
    [0, 0],
  ];
  const numbers = PLACES.map((other): Partial<Layer<Tone>> => {
    const set = setOf(RULES[0], place);
    const way =
      place === 0 ? smoother(staggered(shot.way, set.indexOf(other), set.length, 1.6)) : 1;
    const [corner, size] = cells[other] ?? [
      [0, 0],
      [0, 0],
    ];
    const start: Place = [from[0], from[1] + other * form.rows.pitch];
    const now: Place = [mix(start[0], corner[0], way), mix(start[1], corner[1], way)];
    const width = mix(fromSize[0], size[0], way);
    const strength = there * inSet(shot, place, other) * smooth(within(way, 0.2, 0.35));
    const inset = mix(form.table.inset, size[0] / 2, way);
    return {
      surfaces: [
        boxAt<Tone>(`cell ${place} ${other}`, now, [width, size[1]], RADIUS, "flight", {
          light: look,
          strength: strength * melt.box,
        }),
      ],
      labels: [
        inMiddle<Tone>(
          `cell ${place} ${other}`,
          [now[0] + inset, now[1] + size[1] / 2],
          `${FLIES[other]?.hours}`,
          inkFrom(look),
          form.number,
          { strength: strength * own },
        ),
      ],
    };
  });

  const values = RULES.map((rule) =>
    inMiddle<Tone>(
      `value ${place} ${rule.id}`,
      [form.value.right, middle],
      `${worthOf(rule, place)}`,
      { from: "text", to: "answer", k: look },
      form.value.size,
      {
        anchor: "end",
        strength:
          there *
          own *
          afterOther(shot.rules[rule.id]) *
          (place === 0 ? smooth(within(shot.way, 0.85, 1)) : 1),
      },
    ),
  );
  return joined([
    ...table,
    ...numbers,
    {
      lines: [
        lineAround<Tone>(
          `look ${place}`,
          [form.table.left, top],
          [right - form.table.left, form.rows.height],
          form.wire,
          "text",
          look * melt.text,
          RADIUS,
        ),
      ],
      labels: values,
    },
  ]);
}

/** The names of the columns, the codes above the places of a line, and what the value is. */
function drawHeads(form: Form, shot: Shot): readonly Label<Tone>[] {
  const { head, table, value } = form;
  const { columns, cells, top } = placesOf(form, 0);
  const text = meltOf(shot, 0).text;
  const lines = Math.max(...PLACES.map((place) => shot.lines[place] ?? 0));
  const word = (
    key: string,
    x: number,
    words: string,
    anchor: "start" | "middle" | "end",
    strength: number,
    isKind = false,
  ) =>
    typeset<Tone>(`head ${key}`, [x, top - head.up], words, isKind ? "text" : "muted", "data", {
      anchor,
      size: isKind ? head.kind : head.size,
      strength,
    });
  return [
    ...COLUMNS.map((column, i) =>
      word(
        column,
        (columns[i]?.[0][0] ?? 0) + table.inset,
        column,
        "start",
        column === "id" ? 1 : text,
      ),
    ),
    ...FLIES.map(({ code }, i) => {
      const [[left], [width]] = cells[i] ?? [
        [0, 0],
        [0, 0],
      ];
      return word(`flight ${i}`, left + width / 2, code, "middle", lines * text);
    }),
    ...(["sum", "rank"] as const).map((kind) =>
      word(
        kind,
        value.right,
        kind,
        "end",
        lines *
          afterOther(
            RULES.reduce((sum, rule) => sum + (rule.value === kind ? shot.rules[rule.id] : 0), 0),
          ),
        true,
      ),
    ),
  ];
}

/** The buttons of the rules, in one line or in two. */
function chipsOf({ chips }: Form, { rule }: Choice, strength: number): readonly Pill<Tone>[] {
  const { form, pitch, perLine } = chips;
  return RULES.flatMap((_, first) =>
    first % perLine !== 0
      ? []
      : pillsOf<Tone>(
          { ...form, at: [form.at[0], form.at[1] + (first / perLine) * pitch] },
          `rule ${first}`,
          RULES.slice(first, first + perLine).map(({ name }) => name),
          strength,
          { on: "text", off: "text" },
          (i) => first + i === rule,
        ).map((pill) => ({ ...pill, i: first + pill.i })),
  );
}

/** The person can look at each row, and take another rule. */
function areasOf(form: Form, { own }: Shot, choice: Choice, start: Choice): readonly Area[] {
  if (own < 1) {
    return [];
  }
  return [
    ...FLIES.map(({ code, day }, i): Area => {
      const { top, right } = placesOf(form, i);
      const { left } = form.table;
      return {
        key: `row ${i}`,
        corners: cornersOf([left, top], [right - left, form.rows.height]),
        label: `Look at ${code} on ${day}`,
        tabStop: true,
        set: { row: i },
        pressed: i === choice.row && i !== start.row,
      };
    }),
    ...chipsOf(form, choice, 1).map((chip) =>
      areaOf(chip, { rule: chip.i }, chip.on && chip.i !== start.rule),
    ),
  ];
}

export function draw(form: Form, film: Shot, choice: Choice, start: Choice): Drawing<Tone> {
  const shot = momentOf(film, choice);
  const chips = chipsOf(form, choice, shot.own);
  // A line that melts into another one lies below it.
  const below = PLACES.filter((place) => !meltOf(shot, place).isFirst);
  const above = PLACES.filter((place) => !below.includes(place));
  const { surfaces, lines, labels } = joined<Tone>([
    ...[...below, ...above].map((place) => drawRow(form, shot, place)),
    { labels: drawHeads(form, shot) },
    {
      surfaces: chips.map(({ key, outline, strength, on }) => ({
        key,
        outline,
        tone: on ? "choice" : "place",
        light: 0,
        strength,
      })),
      labels: chips.map(({ text }) => text),
    },
  ]);
  const notes = [
    ...NOTE_IDS.map((id) => [id, NOTES[id], shot.notes[id]] as const),
    ["own", ruleOf(choice).sql, shot.own] as const,
  ];
  return {
    boxes: [],
    surfaces: visible(surfaces),
    lines: visible(lines),
    dots: [],
    labels: visible([...labels, ...notesAt<Tone>(notes, form.note.at, form.note.size, "text")]),
    areas: areasOf(form, shot, choice, start),
  };
}
