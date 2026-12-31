/** The picture of a moment, in one of the two forms. */
import { hasBit } from "../../../math/bits";
import { boxAt, cornersOf } from "../../../math/cards";
import {
  type Area,
  type Drawing,
  inkOn,
  type Label,
  type Line,
  lineBelow,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { inLayers, notesAt } from "../../../math/lanes";
import { within } from "../../../math/motion";
import { HALF, inMiddle } from "../../../math/parts";
import { LINES, type LineId, NOTE_IDS, NOTES, type Shot } from "./film";
import type { Form } from "./form";
import {
  answersTo,
  CHEN,
  FLEW,
  hoursOf,
  LIMIT,
  namesOf,
  notInList,
  PILOTS,
  QUESTIONS,
  type QuestionId,
  UNKNOWN,
  YES,
} from "./pilots";
import type { Tone } from "./tones";

export interface Moment {
  readonly shot: Shot;
  /** The question of the person: its place in `QUESTIONS`. */
  readonly asks: number;
  /** The pilots without hours, as one number. */
  readonly gone: number;
}

/** The parts of a picture that lie on each other. */
interface Layer {
  readonly surfaces: readonly Surface<Tone>[];
  readonly lines: readonly Line<Tone>[];
  readonly labels: readonly Label<Tone>[];
}
const joined = (parts: readonly Partial<Layer>[]): Layer => ({
  surfaces: parts.flatMap(({ surfaces }) => surfaces ?? []),
  lines: parts.flatMap(({ lines }) => lines ?? []),
  labels: parts.flatMap(({ labels }) => labels ?? []),
});

const RADIUS = 0.9;

/** The words of a question. The condition of SQL is the same. */
export const WORDS: Readonly<Record<LineId, string>> = {
  under: `hours < ${LIMIT}`,
  other: `not hours < ${LIMIT}`,
  empty: "hours is null",
  list: "id not in",
};
const HEADS = ["no", "unknown", "yes"] as const;

/** When the hours go, the ids come: one after the other at the same place. */
const hoursPart = (ids: number): number => 1 - within(ids, 0, 0.5);
const idsPart = (ids: number): number => within(ids, 0.5, 1);

const rowTop = ({ rows }: Form, i: number): number => rows.top + i * rows.step;
const placeLeft = ({ places }: Form, place: number): number => places.left + place * places.step;
const rowWidth = ({ cells }: Form): number => cells.name + cells.gap + cells.value;

/** The question that the person looks at. */
const askedBy = ({ asks }: Moment): QuestionId => QUESTIONS[asks] ?? "under";
/** The person has the picture only after the film. */
const placesNow = (moment: Moment): readonly number[] =>
  moment.shot.own === 1 ? answersTo(askedBy(moment), moment.gone) : moment.shot.places;
const goneNow = ({ shot, gone }: Moment): number => (shot.own === 1 ? gone : CHEN);
const nowOf = (moment: Moment, id: LineId): number =>
  moment.shot.own === 1 ? (id === askedBy(moment) ? 1 : 0) : moment.shot.now[id];

const closed = (corners: readonly Place[]): readonly Place[] => [
  ...corners,
  ...corners.slice(0, 2),
];

/** The three places: their words, the lines between them, and the ground of the answer. */
function drawPlaces(form: Form, { shot }: Moment): Partial<Layer> {
  const { rows, places, pad, head, sizes } = form;
  const bottom = rowTop(form, PILOTS.length - 1) + rows.height + pad;
  const up = head - sizes.head;
  const strengths = [shot.sides, shot.middle, shot.sides];
  return {
    surfaces: [
      boxAt<Tone>(
        "taken",
        [placeLeft(form, YES) - pad, up - pad / 2],
        [rowWidth(form) + 2 * pad, bottom - up + pad / 2],
        1.4,
        "taken",
        { strength: shot.taken },
      ),
    ],
    lines: [1, 2].map((i) => {
      const x = placeLeft(form, i) - (places.step - rowWidth(form)) / 2;
      return {
        key: `between ${i}`,
        points: [
          [x, up],
          [x, up + (bottom - up) * shot.sides],
        ],
        width: 0.25,
        tone: "edge",
        strength: shot.sides * (i === 2 ? 1 - shot.taken : 1),
      };
    }),
    labels: [
      ...HEADS.map((words, i) =>
        typeset<Tone>(`head ${words}`, [placeLeft(form, i), head], words, "text", "value", {
          anchor: "start",
          size: sizes.head,
          strength: strengths[i] ?? 0,
        }),
      ),
      typeset<Tone>(
        "head answer",
        [placeLeft(form, YES) + rowWidth(form), head],
        "answer",
        "text",
        "note",
        { anchor: "end", size: sizes.value * 0.9, strength: shot.taken },
      ),
    ],
  };
}

/** A row: the name, and the hours or the id. An empty cell stays dark. */
function drawRow(form: Form, moment: Moment, i: number): Partial<Layer> {
  const { shot } = moment;
  const pilot = PILOTS[i];
  const place = placesNow(moment)[i] ?? UNKNOWN;
  const light = shot.light[i] ?? 0;
  if (pilot === undefined) {
    return {};
  }
  const { cells, rows, sizes } = form;
  const [left, top] = [placeLeft(form, place), rowTop(form, i)];
  const right = left + cells.name + cells.gap;
  const middle = top + rows.height / 2;
  const hours = hoursOf(pilot, goneNow(moment));
  const full = hours === null ? idsPart(shot.ids) : 1;
  const answer = shot.taken * within(place, YES - 0.3, YES);
  const ink = inkOn(Math.max(light, answer));
  const cell = (key: string, x: number, width: number, strength: number) =>
    inLayers<Tone>(
      key,
      (name, tone, look) => boxAt<Tone>(name, [x, top], [width, rows.height], RADIUS, tone, look),
      { tone: "pilot", light, strength },
      [{ name: "answer", tone: "answer", k: answer }],
    );
  const number = (key: string, value: number, strength: number) =>
    inMiddle<Tone>(key, [right + cells.value / 2, middle], `${value}`, ink, sizes.value, {
      strength,
    });
  return {
    surfaces: [
      ...cell(`row ${pilot.name}`, left, cells.name, 1),
      boxAt<Tone>(
        `empty ${pilot.name}`,
        [right, top],
        [cells.value, rows.height],
        RADIUS,
        "empty",
        {
          strength: 1 - full,
        },
      ),
      ...cell(`cell ${pilot.name}`, right, cells.value, full),
    ],
    lines: [
      {
        key: `mark ${pilot.name}`,
        points: closed(cornersOf([right, top], [cells.value, rows.height])),
        width: form.wire,
        tone: "pilot",
        strength: shot.mark * (1 - full),
      },
    ],
    labels: [
      typeset<Tone>(
        `name ${pilot.name}`,
        [left + 0.13 * cells.name, middle + HALF * sizes.name],
        pilot.name,
        ink,
        "value",
        { anchor: "start", size: sizes.name },
      ),
      ...(hours === null ? [] : [number(`hours ${pilot.name}`, hours, hoursPart(shot.ids))]),
      number(`id ${pilot.name}`, pilot.id, idsPart(shot.ids)),
    ],
  };
}

const saidOf = (names: readonly string[]): string =>
  names.length === 0 ? "nobody" : names.join(", ");

/** The questions, and below or beside each one the names in its answer. */
function drawQuestions(form: Form, moment: Moment): Partial<Layer> {
  const { shot } = moment;
  const { lines, answer, listAnswer, sizes } = form;
  const list = shot.flight > 0.5 ? [...FLEW, null] : FLEW;
  const parts = LINES.map((id, i) => {
    const isList = id === "list";
    const part = isList ? idsPart(shot.ids) : hoursPart(shot.ids);
    const [x, y] = [lines.at[0], lines.at[1] + (isList ? 0 : i * lines.step)];
    const [dx, dy] = isList ? listAnswer : answer;
    const names = namesOf(isList ? notInList(list) : answersTo(id, goneNow(moment)));
    const now = nowOf(moment, id);
    const question = typeset<Tone>(
      `question ${id}`,
      [x, y],
      WORDS[id],
      { from: "muted", to: "text", k: now },
      "value",
      { anchor: "start", size: sizes.question, strength: shot.asked[id] * part },
    );
    return {
      lines: isList ? [] : [lineBelow<Tone>(question, "edge", part * shot.own * (1 - now))],
      labels: [
        question,
        typeset<Tone>(
          `answer ${id}`,
          [x + dx, y + dy],
          saidOf(names),
          { from: "muted", to: "answer", k: now },
          "value",
          {
            anchor: "start",
            size: sizes.answer,
            strength: afterOther(shot.answered[id]) * part,
          },
        ),
      ],
    };
  });
  return joined([...parts, drawItems(form, shot)]);
}

/** The list of the ids. The flight without a pilot gives an empty item. */
function drawItems(form: Form, { ids, flight, mark }: Shot): Partial<Layer> {
  const { lines, items, sizes, wire } = form;
  const [width, height] = items.size;
  const part = idsPart(ids);
  const at = (i: number): Place => [
    lines.at[0] + items.at[0] + i * (width + items.gap),
    lines.at[1] + items.at[1],
  ];
  const end = at(FLEW.length);
  return {
    surfaces: [
      ...FLEW.map((id, i) =>
        boxAt<Tone>(`item ${id}`, at(i), items.size, RADIUS, "listed", { strength: part }),
      ),
      boxAt<Tone>("item empty", end, items.size, RADIUS, "empty", { strength: part * flight }),
    ],
    lines: [
      {
        key: "mark item",
        points: closed(cornersOf(end, items.size)),
        width: wire,
        tone: "listed",
        strength: part * flight * mark,
      },
    ],
    labels: FLEW.map((id, i) =>
      inMiddle<Tone>(
        `item ${id}`,
        [at(i)[0] + width / 2, at(i)[1] + height / 2],
        `${id}`,
        "dark",
        sizes.value,
        { strength: part },
      ),
    ),
  };
}

/** The note of the last step. */
const ownNote = (moment: Moment): string =>
  moment.gone === 0
    ? "Without an empty cell, “not” gives exactly the others."
    : askedBy(moment) === "empty"
      ? "This question finds the names that the other two lose."
      : "A click on a row makes its cell empty, or fills it.";

/** In the last step, a click asks another question, and a click on a row changes its cell. */
function areasOf(form: Form, moment: Moment): readonly Area[] {
  if (moment.shot.own < 1) {
    return [];
  }
  const { lines, area, rows } = form;
  const places = placesNow(moment);
  const asked = askedBy(moment);
  return [
    ...PILOTS.map(({ name, bit }, i) => ({
      key: `change ${name}`,
      corners: cornersOf(
        [placeLeft(form, places[i] ?? UNKNOWN), rowTop(form, i) - (rows.step - rows.height) / 2],
        [rowWidth(form), rows.step],
      ),
      label: hasBit(moment.gone, bit)
        ? `Fill the cell of ${name}`
        : `Make the cell of ${name} empty`,
      tabStop: true,
      set: { gone: hasBit(moment.gone, bit) ? moment.gone - bit : moment.gone + bit },
    })),
    ...QUESTIONS.map((id, i) => ({
      key: `ask ${id}`,
      corners: cornersOf([lines.at[0] - 1, lines.at[1] + i * lines.step - area.up], area.size),
      label: `Ask: ${WORDS[id]}`,
      // The first question is there when the film ends, so nobody has chosen it.
      pressed: id === asked && i > 0,
      tabStop: true,
      set: { asks: i },
    })),
  ];
}

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const { own, notes } = moment.shot;
  const { surfaces, lines, labels } = joined([
    drawPlaces(form, moment),
    drawQuestions(form, moment),
    ...PILOTS.map((_, i) => drawRow(form, moment, i)),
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
    labels: visible([...labels, ...notesAt<Tone>(texts, form.note.at, form.note.size, "text")]),
    areas: areasOf(form, moment),
  };
}
