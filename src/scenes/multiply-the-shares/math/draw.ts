/** The picture of a moment, in one of the two forms. */
import { boxAt, cornersOf } from "../../../math/cards";
import { count } from "../../../math/disk/bill";
import {
  type Area,
  between,
  type Dot,
  type Drawing,
  type Label,
  type Line,
  type Paint,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { notesAt } from "../../../math/lanes";
import { mix, smooth, staggered } from "../../../math/motion";
import { NOTE_IDS, NOTES, type Shot } from "./film";
import type { Count, Form } from "./form";
import {
  ALL,
  BASES,
  FIELDS,
  type Field,
  guessOf,
  LANGUAGES,
  languageAfter,
  MOST_SWAPS,
  PILOTS,
  type Pilot,
} from "./pilots";
import { NOWHERE, type Part, PLACES, partOf, type Spot, sideOf } from "./places";
import type { Tone } from "./tones";

/** What the person has selected in the last step. `field`: the place in `FIELDS`, from 1 on. 0: none yet. */
export interface Own {
  readonly field: number;
  readonly swaps: number;
}
export interface Moment {
  readonly shot: Shot;
  readonly own: Own;
}

/** The field that the picture is about. */
export const fieldOf = ({ shot, own }: Moment): Field =>
  (shot.own > 0 ? FIELDS[own.field - 1] : undefined) ?? { base: 0, language: shot.language };

/** How far a pilot is on the way to the other language. */
function movedOf(pilot: Pilot, { shot, own }: Moment): number {
  if (pilot.swap === null) {
    return 0;
  }
  if (shot.own > 0) {
    return languageAfter(pilot, own.swaps) === pilot.before ? 0 : 1;
  }
  const { number } = pilot.swap;
  return smooth(number === 1 ? shot.first : staggered(shot.others, number - 2, MOST_SWAPS - 1, 6));
}

/** The language of a pilot in the picture. It changes in the middle of the way. */
const languageNow = (pilot: Pilot, moment: Moment): number =>
  movedOf(pilot, moment) > 0.5 && pilot.swap !== null ? pilot.swap.after : pilot.before;

/** How many pilots match both conditions in the picture now. */
export function rowsNow(moment: Moment): number {
  const { base, language } = fieldOf(moment);
  return PILOTS.filter((pilot) => pilot.base === base && languageNow(pilot, moment) === language)
    .length;
}

const placeAt = ({ corner, unit }: Form, { x, y }: Spot): Place => [
  corner[0] + x * unit,
  corner[1] + y * unit,
];

const GAP = 0.05;
/** The square, the two strips on it, and the area where they cross. */
function drawSquare(form: Form, moment: Moment) {
  const { strips, area } = moment.shot;
  const field = fieldOf(moment);
  const { unit } = form;
  const box = (
    key: string,
    { x, y, width, height }: Part,
    tone: Tone,
    look: { readonly light?: number; readonly strength?: number },
  ): Surface<Tone> =>
    boxAt<Tone>(
      key,
      placeAt(form, { x: x + GAP, y: y + GAP }),
      [Math.max(0, (width - 2 * GAP) * unit), Math.max(0, (height - 2 * GAP) * unit)],
      0.12 * unit,
      tone,
      look,
    );
  const { x, y, width, height } = partOf(field);
  const { light } = strips;
  const crossing = Array.from({ length: width * height }, (_, i): readonly Surface<Tone>[] => {
    // The guess is so many units. Each one has both colors, because it counts for both conditions.
    const tile = { x: x + (i % width), y: y + Math.floor(i / width) };
    const half = (tone: "base" | "language", right: number): Surface<Tone> => {
      const [left, end] = right === 0 ? [GAP, 0.5] : [0.5, 1 - GAP];
      return boxAt<Tone>(
        `tile ${i} ${tone}`,
        placeAt(form, { x: tile.x + left, y: tile.y + GAP }),
        [(end - left) * unit, (1 - 2 * GAP) * unit],
        0,
        tone,
        // Under the pilots, the two colors are weak.
        { light, strength: area * mix(0.4, 1, light) },
      );
    };
    return [half("base", 0), half("language", 1)];
  });
  const outline: Line<Tone> = {
    key: "guess line",
    points: [...cornersOf([0, 0], [width, height]), [0, 0] as const, [width, 0] as const].map(
      ([a, b]) => placeAt(form, { x: x + a, y: y + b }),
    ),
    width: form.line,
    tone: "text",
    strength: area,
  };
  return {
    surfaces: [
      ...FIELDS.map((one, i) => box(`field ${i}`, partOf(one), "empty", {})),
      box("strip base", { x, y: 0, width, height: 10 * strips.base }, "base", {
        light,
        strength: Math.min(1, 4 * strips.base),
      }),
      box("strip language", { x: 0, y, width: 10 * strips.language, height }, "language", {
        light,
        strength: Math.min(1, 4 * strips.language),
      }),
      box("crossing", { x, y, width, height }, "empty", { strength: area }),
      ...crossing.flat(),
    ],
    lines: [outline],
  };
}

/** One dot for each pilot. */
function drawPilots(form: Form, moment: Moment): readonly Dot<Tone>[] {
  const { dots, found, trail } = moment.shot;
  const field = fieldOf(moment);
  return PILOTS.map((pilot, i) => {
    const moved = movedOf(pilot, moment);
    const { from, to } = PLACES[i] ?? NOWHERE;
    const matches = pilot.base === field.base && languageNow(pilot, moment) === field.language;
    // A dot takes its new color on its way.
    const cream = matches ? Math.abs(2 * moved - 1) : 0;
    const comes = smooth(staggered(dots, i, PILOTS.length, 30));
    const travels = Math.max(4 * moved * (1 - moved), pilot.swap?.number === 1 ? trail : 0);
    return {
      key: `pilot ${pilot.id}`,
      at: between(placeAt(form, from), placeAt(form, to), moved),
      radius: form.dot * (1 + 0.3 * travels),
      tone: { from: "text", to: "answer", k: cream * found },
      strength: comes * mix(1, Math.max(cream, travels, 0.55), found),
    };
  });
}

/** The way of each of the two pilots in the first swap, from the place where they were. */
function drawTrails(form: Form, moment: Moment): readonly Line<Tone>[] {
  return PILOTS.flatMap((pilot, i) => {
    if (pilot.swap?.number !== 1) {
      return [];
    }
    const { from, to } = PLACES[i] ?? NOWHERE;
    const start = placeAt(form, from);
    return [
      {
        key: `trail ${pilot.id}`,
        points: [start, between(start, placeAt(form, to), movedOf(pilot, moment))],
        width: 0.8 * form.line,
        tone: "text",
        strength: moment.shot.trail,
      },
    ];
  });
}

/** The names at the sides of the square, with their counts. They never change. */
function drawSides(form: Form, moment: Moment): readonly Label<Tone>[] {
  const { shares } = moment.shot;
  const field = fieldOf(moment);
  const { above, beside, label, left } = form;
  const ink = (isIn: boolean, share: number): Paint<Tone> => ({
    from: "muted",
    to: "text",
    k: isIn ? share : 0,
  });
  return [
    ...BASES.flatMap(({ name, count: n }, i) => {
      const [x] = placeAt(form, { x: sideOf(BASES, i)[0], y: 0 });
      const tone = ink(i === field.base, shares.base);
      const more = { anchor: "start", size: label } as const;
      return [
        typeset<Tone>(`base ${i} name`, [x + 0.4, above.name], name, tone, "value", more),
        typeset<Tone>(`base ${i} count`, [x + 0.4, above.count], `${n}`, tone, "value", more),
      ];
    }),
    ...LANGUAGES.flatMap(({ name, count: n }, i) => {
      const [from, length] = sideOf(LANGUAGES, i);
      const [end, middle] = placeAt(form, { x: 0, y: from + length / 2 });
      const [y, tone] = [middle + 0.33 * label, ink(i === field.language, shares.language)];
      return [
        typeset<Tone>(`language ${i} name`, [left, y], name, tone, "value", {
          anchor: "start",
          size: label,
        }),
        typeset<Tone>(`language ${i} count`, [end - beside, y], `${n}`, tone, "value", {
          anchor: "end",
          size: label,
        }),
      ];
    }),
  ];
}

/** The two conditions with their shares, then the guess, and then the rows that are really there. */
function drawNumbers(form: Form, moment: Moment): readonly Label<Tone>[] {
  const { shot } = moment;
  const field = fieldOf(moment);
  const { query, sizes } = form;
  const [base, language] = [BASES[field.base], LANGUAGES[field.language]];
  if (base === undefined || language === undefined) {
    throw new Error("There is no such field.");
  }

  const [baseLine, languageLine] = query.lines;
  const word = { anchor: "start", size: query.size } as const;
  const share = { anchor: "end", size: query.size } as const;
  const number = (
    name: "guess" | "rows",
    { word: at, number: x, small }: Count,
    n: number,
    tone: Tone,
    words: string,
    shows: number,
  ) => {
    const strength = afterOther(shows);
    const more = { anchor: "start", strength } as const;
    return [
      typeset<Tone>(`${name} word`, at, name, "text", "name", { ...more, size: sizes.word }),
      typeset<Tone>(`${name} number`, [x, at[1]], `${n}`, tone, "title", {
        ...more,
        size: sizes.number,
      }),
      typeset<Tone>(`${name} small`, [at[0], small], words, "muted", "note", {
        ...more,
        size: sizes.small,
      }),
    ];
  };
  return [
    typeset<Tone>(
      "query base",
      [query.left, baseLine],
      [
        { text: "base is ", tone: "text" },
        { text: base.name, tone: "base" },
      ],
      "text",
      "value",
      word,
    ),
    typeset<Tone>(
      `query language ${field.language}`,
      [query.left, languageLine],
      [
        { text: "and language is ", tone: "text" },
        { text: language.name, tone: "language" },
      ],
      "text",
      "value",
      { ...word, strength: afterOther(shot.condition) },
    ),
    typeset<Tone>("share base", [query.right, baseLine], `${base.count}%`, "base", "value", {
      ...share,
      strength: shot.shares.base,
    }),
    typeset<Tone>(
      "share language",
      [query.right, languageLine],
      `${language.count}%`,
      "language",
      "value",
      { ...share, strength: shot.shares.language },
    ),
    ...number(
      "guess",
      form.guess,
      guessOf(field),
      "text",
      `${base.count}% × ${language.count}% of ${ALL}`,
      shot.guess,
    ),
    ...number("rows", form.rows, rowsNow(moment), "answer", "match both", shot.rows),
  ];
}

/** The note of the last step. */
const ownNote = ({ own: { swaps } }: Moment): string =>
  swaps === 0
    ? "No swaps: each base has the same mix of languages."
    : `${count(swaps, "swap")} of languages. All shares stay the same.`;

/** In the last step, a click takes another field. */
function areasOf(form: Form, { shot, own }: Moment): readonly Area[] {
  if (shot.own === 0) {
    return [];
  }
  return FIELDS.map((field, i) => {
    const { x, y, width, height } = partOf(field);
    return {
      key: `field ${i}`,
      corners: cornersOf(placeAt(form, { x, y }), [width * form.unit, height * form.unit]),
      label: `${BASES[field.base]?.name} and ${LANGUAGES[field.language]?.name}`,
      pressed: own.field === i + 1,
      tabStop: true,
      set: { field: i + 1 },
    };
  });
}

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const { notes, ownNote: ownStrength } = moment.shot;
  const square = drawSquare(form, moment);
  const texts = [
    ...NOTE_IDS.map((id) => [id, NOTES[id], notes[id]] as const),
    ["own", ownNote(moment), ownStrength] as const,
  ];
  return {
    boxes: [],
    surfaces: visible(square.surfaces),
    lines: visible([...square.lines, ...drawTrails(form, moment)]),
    dots: visible(drawPilots(form, moment)),
    labels: visible([
      ...drawSides(form, moment),
      ...drawNumbers(form, moment),
      ...notesAt<Tone>(texts, [form.left, form.note.y], form.note.size, "text"),
    ]),
    areas: areasOf(form, moment),
  };
}
