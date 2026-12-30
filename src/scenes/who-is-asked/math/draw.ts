/** The picture of a shot, in one of the two forms. */
import {
  type Area,
  type Dot,
  type Drawing,
  edgesOf,
  inkOn,
  type Label,
  type Line,
  type Paint,
  type Part,
  type Place,
  type Surface,
  shifted,
  typeset,
  visible,
} from "../../../math/drawing";
import { mix, smooth, smoother, staggered, within } from "../../../math/motion";
import { type Radii, roundedBox } from "../../../math/outline";
import { COUNTS, NOTE_IDS, NOTES, type Reach, type Shot } from "./film";
import { type Form, LOWER, leftOfCard, middleOfId, type Spot } from "./form";
import { clickOnBase, clickOnId } from "./pick";
import {
  AFTER_MOVE,
  BASES,
  type Base,
  IDS,
  listMachineOf,
  MACHINES,
  type Machine,
  MOVE,
  machineOf,
  PILOTS,
  type Pilot,
  type Question,
  type Rule,
  ruleWords,
} from "./rules";
import type { Tone } from "./tones";

type Text = Label<Tone>;

/** Quiet words on a row are a little weaker, and so is the small data of each row. */
const DATA = 0.88;
/** So many rows are on their way to their machines at the same time. */
const ON_WAY = 2;
const LINE_PARTS = 32;

const round = (radius: number): Radii => [radius, radius, radius, radius];
const paint = (k: number): Paint<Tone> => ({ from: "muted", to: "text", k });
/** When one text goes and another one comes at the same place, the first one is away before the second one shows. */
const after = (strength: number): number => smooth(within(strength, 0.5, 1));

const box = (
  key: string,
  [left, top]: Place,
  [width, height]: readonly [number, number],
  radius: number,
  tone: Tone,
  { light = 1, strength = 1 }: { readonly light?: number; readonly strength?: number } = {},
): Surface<Tone> => ({
  key,
  outline: roundedBox([left + width / 2, top + height / 2], [width, height], round(radius)),
  tone,
  light,
  strength,
});

const at = (
  key: string,
  start: Place,
  { x, down, anchor, style, size }: Spot,
  words: string | readonly Part<Tone>[],
  tone: Paint<Tone>,
  strength = 1,
): Text =>
  typeset<Tone>(key, shifted(start, x, down), words, tone, style, { anchor, size, strength });

/** The first part of a way, from 0 to 1. `dip`: how far the way goes down between its ends. */
function way(from: Place, to: Place, part: number, dip = 0): readonly Place[] {
  return Array.from({ length: LINE_PARTS + 1 }, (_, i): Place => {
    const k = (i / LINE_PARTS) * part;
    return [mix(from[0], to[0], smooth(k)), mix(from[1], to[1], k) + dip * 4 * k * (1 - k)];
  });
}

/** A line from a question to a machine. */
function wire(key: string, from: Place, to: Place, { part, strength }: Reach, dip = 0) {
  const line: Line<Tone> = {
    key,
    points: way(from, to, part, dip),
    width: 0.5,
    tone: "text",
    strength,
  };
  const dot = (name: string, place: Place, strength: number): Dot<Tone> => ({
    key: `${key} ${name}`,
    at: place,
    radius: 0.75,
    tone: "text",
    strength,
  });
  return { line, dots: [dot("start", from, strength), dot("end", to, part >= 1 ? strength : 0)] };
}

/** The ids that no pilot has. */
const EMPTY_IDS = IDS.filter((id) => PILOTS.every((pilot) => pilot.id !== id));

/** The place of a row on its machine: the rows of a machine stand in the order of their ids. */
const slotOf = (rule: Rule, id: number): number =>
  IDS.filter((other) => machineOf(rule, other) === machineOf(rule, id)).indexOf(id);

/** `picked`: the question of the person, if there is one. */
export function draw(form: Form, shot: Shot, picked: Question | null = null): Drawing<Tone> {
  const { idLine, card, row, list, bases } = form;
  const rule: Rule = shot.hash >= 0.5 ? "hash" : "ranges";
  const cardEnd = mix(...card.ends, smoother(shot.list));
  const middleOf = (machine: Machine): number => leftOfCard(form, machine) + card.width / 2;
  const inner = card.width - 2 * card.inset;

  const cards = MACHINES.flatMap((machine) => {
    const place: Place = [leftOfCard(form, machine), card.top];
    const size = [card.width, cardEnd - card.top] as const;
    return [
      box(`machine ${machine}`, place, size, card.radius, "machine", { light: 0 }),
      box(`asked ${machine}`, place, size, card.radius, "question", {
        strength: smooth(shot.asked[machine]),
      }),
    ];
  });
  const heads = MACHINES.map((machine) => {
    const changing = Math.abs(2 * shot.hash - 1);
    const light = Math.max(shot.headLight, shot.asked[machine]);
    return at(
      `rule ${machine}`,
      [leftOfCard(form, machine), card.top],
      card.head,
      ruleWords(rule, machine),
      paint(light),
      smooth(changing),
    );
  });

  const placeOf = (id: number): Place => [
    leftOfCard(form, machineOf(rule, id)) + card.inset,
    row.top + slotOf(rule, id) * row.pitch,
  ];
  // An id without a pilot has a place, too, and the place stays empty.
  const emptyShown = shot.rows * smooth(within(shot.dealt, 0.9, 1));
  const holes = EMPTY_IDS.map((id) =>
    box(`empty ${id}`, placeOf(id), [inner, row.height], row.radius, "hole", {
      light: 0,
      strength: emptyShown,
    }),
  );
  const holeWords = EMPTY_IDS.map((id) =>
    at(
      `empty ${id} id`,
      shifted(placeOf(id), 0, row.height / 2),
      row.id,
      `${id}`,
      paint(shot.rowLight[id] ?? 0),
      emptyShown,
    ),
  );

  /** A row comes from its id on the line. */
  const rows = PILOTS.map((pilot, i) => {
    const { id } = pilot;
    const way = smoother(staggered(shot.dealt, i, PILOTS.length, ON_WAY));
    const end = placeOf(id);
    const from: Place = [middleOfId(form, id) - row.id.x, idLine.y - row.height / 2];
    const left = mix(from[0], end[0], way);
    const place: Place = [
      Math.min(Math.max(left, form.left), -form.left - inner),
      mix(from[1], end[1], way),
    ];
    const strength = shot.rows * smooth(within(way, 0, 0.15));
    return { pilot, place, strength, light: shot.rowLight[id] ?? 0, still: way === 1 };
  });
  const rowSurface = ({ pilot, place, strength, light }: (typeof rows)[number]) =>
    box(`row ${pilot.id}`, place, [inner, row.height], row.radius, "row", { light, strength });
  const rowWords = ({ pilot, place, strength, light }: (typeof rows)[number]): readonly Text[] => {
    const start = shifted(place, 0, row.height / 2);
    const tone = inkOn(light);
    const { id, name } = pilot;
    const { base, strength: shown } = baseOf(pilot, shot.moved);
    return [
      at(`row ${id} id`, start, row.id, `${id}`, tone, strength),
      at(`row ${id} name`, start, row.name, name, tone, strength),
      at(`row ${id} base`, start, row.base, base, tone, DATA * strength * shown),
    ];
  };

  const listLeft = (base: Base): number => leftOfCard(form, listMachineOf(base)) + card.inset;
  const listShown = smooth(within(shot.list, 0.3, 1));
  const lists = BASES.map((base) =>
    box(`list ${base}`, [listLeft(base), list.top], [inner, list.height], row.radius, "list", {
      light: shot.listLight[base],
      strength: listShown,
    }),
  );
  const spotInList = (base: Base, index: number): Place => {
    const lines = Math.ceil(PILOTS.filter((one) => one.base === base).length / list.inLine);
    const line = Math.floor(index / list.inLine) - (list.middle ? (lines - 1) / 2 : 0);
    return [
      listLeft(base) + list.ids.x + (index % list.inLine) * list.step[0],
      list.top + list.height / 2 + line * list.step[1],
    ];
  };
  const idsInList = PILOTS.map(({ id }) => {
    const [from, to] = [placeInList(PILOTS, id), placeInList(AFTER_MOVE, id)];
    const [start, end] = [spotInList(from.base, from.index), spotInList(to.base, to.index)];
    const k = smoother(shot.moved);
    // An id that goes to another machine goes below the machines. From 0 to 1, in the middle of its way.
    const below = from.base === to.base ? 0 : 4 * k * (1 - k);
    const place: Place = [
      mix(start[0], end[0], k),
      mix(start[1], end[1], k) + below * (cardEnd - list.top),
    ];
    const light = mix(shot.listLight[from.base], shot.listLight[to.base], k);
    return {
      id,
      text: typeset<Tone>(
        `listed ${id}`,
        shifted(place, 0, list.ids.down),
        `${id}`,
        below > 0.5 ? "text" : inkOn(light),
        list.ids.style,
        { anchor: list.ids.anchor, size: list.ids.size, strength: listShown },
      ),
    };
  });
  const listWords = BASES.map((base) =>
    at(
      `list ${base} base`,
      [listLeft(base), list.top + list.height / 2],
      list.base,
      base,
      inkOn(shot.listLight[base]),
      listShown,
    ),
  );

  // The question: some ids on the line, or a base.
  const { window: asks } = shot;
  const edge = (id: number, side: number): number =>
    middleOfId(form, id) + side * form.idPitch * 0.46;
  const [start, stop] = [edge(asks.from, -1), edge(asks.to, 1)];
  const question = box(
    "question ids",
    [start, idLine.y - idLine.height / 2],
    [stop - start, idLine.height],
    row.radius,
    "question",
    { strength: smooth(asks.strength) },
  );
  const baseAt = (index: number): Place => [bases.first + index * bases.pitch, bases.y];
  const askedBases = BASES.map((base, i) =>
    box(
      `question ${base}`,
      shifted(baseAt(i), -bases.width / 2, -bases.height / 2),
      [bases.width, bases.height],
      row.radius,
      "question",
      { strength: smooth(shot.baseLight[base]) * smooth(shot.bases) },
    ),
  );
  const idWords = IDS.map((id) =>
    typeset<Tone>(
      `id ${id}`,
      [middleOfId(form, id), idLine.y + LOWER * idLine.size],
      `${id}`,
      paint(shot.idLight[id] ?? 0),
      "count",
      { size: idLine.size },
    ),
  );
  const baseWords = BASES.map((base, i) =>
    typeset<Tone>(
      `base ${base}`,
      shifted(baseAt(i), 0, LOWER * bases.size),
      base,
      paint(shot.baseLight[base]),
      "value",
      { size: bases.size, strength: smooth(shot.bases) },
    ),
  );

  const asked = BASES.reduce((best, base) =>
    shot.baseLight[base] > shot.baseLight[best] ? base : best,
  );
  const wires = [
    ...MACHINES.map((machine) =>
      wire(
        `from ids to ${machine}`,
        [(start + stop) / 2, idLine.y + idLine.height / 2],
        [middleOf(machine), card.top],
        shot.fromIds[machine],
      ),
    ),
    ...MACHINES.map((machine) =>
      wire(
        `from base to ${machine}`,
        shifted(baseAt(BASES.indexOf(asked)), 0, -bases.height / 2),
        [shot.list > 0 ? listLeft(asked) + list.enter : middleOf(machine), cardEnd],
        shot.fromBase[machine],
      ),
    ),
    ...MACHINES.map((machine) =>
      wire(
        `from list to ${machine}`,
        [
          listLeft(asked) + list.leave[machine < listMachineOf(asked) ? 0 : 1],
          list.top + list.height,
        ],
        [middleOf(machine) + 0.15 * card.width, cardEnd],
        shot.fromList[machine],
        (bases.y - bases.height / 2 - cardEnd) * 0.8,
      ),
    ),
  ];

  const counts = COUNTS.flatMap((number): Text[] => {
    const strength = after(shot.count[number] ?? 0);
    const words = number === 1 ? "machine" : "machines";
    const { at: place, number: large, word } = form.count;
    const text = typeset<Tone>(`count ${number} word`, place, words, "answer", "name", {
      anchor: "end",
      size: word,
      strength,
    });
    const [left] = edgesOf(text);
    return [
      text,
      typeset<Tone>(
        `count ${number}`,
        [left - 0.18 * large, place[1]],
        `${number}`,
        "answer",
        "big",
        {
          anchor: "end",
          size: large,
          strength,
        },
      ),
    ];
  });
  const notes = NOTE_IDS.map((id) =>
    typeset<Tone>(`note ${id}`, form.note.at, NOTES[id], "text", "note", {
      anchor: "start",
      size: form.note.size,
      strength: after(shot.notes[id]),
    }),
  );

  const [still, onWay] = [rows.filter((one) => one.still), rows.filter((one) => !one.still)];
  const corners = ([left, top]: Place, width: number, height: number): readonly Place[] => [
    [left, top],
    [left + width, top],
    [left + width, top + height],
    [left, top + height],
  ];
  const areas: readonly Area[] =
    shot.free === 1
      ? [
          ...IDS.map(
            (id): Area => ({
              key: `ask ${id}`,
              corners: corners(
                [middleOfId(form, id) - form.idPitch / 2, idLine.y - idLine.height / 2],
                form.idPitch,
                idLine.height,
              ),
              ...clickOnId(id, picked),
              tabStop: true,
            }),
          ),
          ...BASES.map(
            (base, i): Area => ({
              key: `ask ${base}`,
              corners: corners(
                shifted(baseAt(i), -bases.width / 2, -bases.height / 2),
                bases.width,
                bases.height,
              ),
              ...clickOnBase(base, picked),
              tabStop: true,
            }),
          ),
        ]
      : [];
  return {
    boxes: [],
    surfaces: visible([
      ...cards,
      question,
      ...askedBases,
      ...holes,
      ...lists,
      ...still.map(rowSurface),
    ]),
    lines: visible(wires.map(({ line }) => line)),
    dots: visible(wires.flatMap(({ dots }) => dots)),
    labels: visible([
      ...heads,
      ...idWords,
      ...baseWords,
      ...listWords,
      ...idsInList.map(({ text }) => text),
      ...holeWords,
      ...still.flatMap(rowWords),
      ...counts,
      ...notes,
    ]),
    areas,
    moving: {
      plates: [],
      surfaces: visible(onWay.map(rowSurface)),
      lines: [],
      labels: visible(onWay.flatMap(rowWords)),
    },
  };
}

/** The base of a pilot. While the pilot moves, the old word goes and then the new one comes. */
function baseOf({ id, base }: Pilot, moved: number): { base: Base; strength: number } {
  if (id !== MOVE.id) {
    return { base, strength: 1 };
  }
  return { base: moved < 0.5 ? base : MOVE.to, strength: Math.abs(2 * moved - 1) };
}

/** The place of an id in the second list: its base, and its number there. */
function placeInList(pilots: readonly Pilot[], id: number): { base: Base; index: number } {
  const base = pilots.find((one) => one.id === id)?.base ?? MOVE.to;
  return {
    base,
    index: pilots.filter((one) => one.base === base).findIndex((one) => one.id === id),
  };
}
