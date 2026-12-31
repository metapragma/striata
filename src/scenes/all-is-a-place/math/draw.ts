/** The picture of a moment, in one of the two forms. */
import { boxAt, cornersOf } from "../../../math/cards";
import {
  type Area,
  type Drawing,
  type Label,
  type Paint,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { notesAt } from "../../../math/lanes";
import { joined, type Layer, lineAround } from "../../../math/layers";
import { mix, smooth, within } from "../../../math/motion";
import { HALF_WORD, inMiddle } from "../../../math/parts";
import {
  type Address,
  ALL,
  cupsAt,
  cupWord,
  DAYS,
  DRINKS,
  HEATS,
  PLACES,
  placeOf,
  sideOf,
  wordsOf,
} from "./cube";
import { NOTE_IDS, NOTES, pictureFor, type Shot, TEA, TOTAL_IDS, TOTALS } from "./film";
import type { Form } from "./form";
import type { Tone } from "./tones";

const RADIUS = 0.8;
/** The width of the edge of a number that moves over others. */
const EDGE = 0.7;

/** What the picture shows: a shot of the film, or in the last step the choice of the person. */
const momentOf = (shot: Shot, choice: number): Shot =>
  shot.own < 1 ? shot : { ...shot, ...pictureFor(choice) };

/** The ink on a surface on its way from quiet to bright. It changes fast, so it always stands out. */
const inkFrom = (light: number): Paint<Tone> => ({
  from: "text",
  to: "dark",
  k: within(light, 0.4, 0.6),
});

/** The upper left corner of a place. */
const cornerOf = ({ cells }: Form, [day, drink, heat]: Address): Place => [
  cells.at[0] + day * cells.sheet + heat * cells.pitch[0],
  cells.at[1] + drink * cells.pitch[1],
];
const middleOf = (form: Form, address: Address): Place => {
  const [[x, y], [width, height]] = [cornerOf(form, address), form.cells.size];
  return [x + width / 2, y + height / 2];
};

/** How far a sum is on its way. A first number is always there. */
const waysOf = ({ days, drinks, heats }: Shot, side: number): number =>
  [days, drinks, heats][side] ?? 1;

/** The empty places and their names are there first. */
const OPEN = 0.1;
const cameAt = (k: number): number => smooth(within(k, 0, OPEN));
/** Each number starts a little before the one before it has arrived. */
const OVERLAP = 1.25;
/**
 * The numbers of a sum come one after the other, the next one first. `way`: how far number i of n is.
 * `counted`: it lies on the new place, and there the sum below it changes. `shown`: then it goes, and
 * the sum so far is visible.
 */
function turnOf(k: number, i: number, n: number) {
  const pace = (1 - OPEN) / (n - 1 + OVERLAP);
  const turn = within(k, OPEN + i * pace, OPEN + (i + OVERLAP) * pace);
  return {
    way: smooth(within(turn, 0, 0.7)),
    counted: smooth(within(turn, 0.72, 0.82)),
    shown: smooth(within(turn, 0, 0.05)) * (1 - smooth(within(turn, 0.84, 1))),
  };
}

/** A place, the sums that it shows one after the other, and the numbers that are on their way to it. */
function drawPlace(form: Form, shot: Shot, address: Address, place: number) {
  const { size } = form.cells;
  const side = sideOf(address);
  const k = waysOf(shot, side);
  const light = shot.bright[place] ?? 0;
  const [corner, middle] = [cornerOf(form, address), middleOf(form, address)];
  const boxOf = (
    key: string,
    at: Place,
    tone: Tone,
    strength: number,
    glow: number,
  ): Surface<Tone> => boxAt<Tone>(key, at, size, RADIUS, tone, { light: glow, strength });
  const numberOf = (
    key: string,
    at: Place,
    count: number,
    ink: Paint<Tone>,
    strength: number,
  ): Label<Tone> => inMiddle<Tone>(key, at, `${count}`, ink, form.sizes.number, { strength });
  const key = `cell ${place}`;
  if (side < 0) {
    return {
      surfaces: [boxOf(key, corner, "cups", 1, light)],
      labels: [numberOf(key, middle, cupsAt(place), inkFrom(light), 1)],
      moving: [],
    };
  }

  const count = ALL[side] ?? 0;
  const parts = Array.from({ length: count }, (_, i) => {
    const from = address.with(side, count - 1 - i) as unknown as Address;
    return { from, cups: cupsAt(placeOf(from)), ...turnOf(k, i, count) };
  });
  const [first] = parts;
  return {
    surfaces: [
      boxOf(`empty ${place}`, corner, "empty", cameAt(k) * (1 - (first?.counted ?? 0)), 1),
      boxOf(key, corner, "sum", first?.counted ?? 0, light),
    ],
    labels: parts.map(({ counted }, i) => {
      const soFar = parts.slice(0, i + 1).reduce((sum, { cups }) => sum + cups, 0);
      const isLast = i === count - 1;
      const strength = counted * (1 - (parts[i + 1]?.counted ?? 0));
      return numberOf(
        isLast ? key : `${key} after ${i + 1}`,
        middle,
        soFar,
        inkFrom(light),
        strength,
      );
    }),
    moving: parts.map(({ from, cups, way, shown }): Layer<Tone> => {
      const start = cornerOf(form, from);
      const at: Place = [mix(start[0], corner[0], way), mix(start[1], corner[1], way)];
      const name = `moving ${placeOf(from)} to ${place}`;
      const strength = k < 1 ? shown : 0;
      return {
        surfaces: [boxOf(name, at, sideOf(from) < 0 ? "cups" : "sum", strength, 1)],
        // The edge fills the space around it, so it hides the numbers that it passes.
        lines: [lineAround<Tone>(name, at, size, EDGE, "ground", strength, RADIUS)],
        labels: [
          numberOf(name, [at[0] + size[0] / 2, at[1] + size[1] / 2], cups, "dark", strength),
        ],
      };
    }),
  };
}

/** The names of the days above the sheets, of hot and cold above the columns, and of the drinks at the left. */
function drawNames(form: Form, shot: Shot): readonly Label<Tone>[] {
  const { heads, sizes } = form;
  /** A name of an address that the scene talks about is bright. */
  const inkOf = (key: string): Paint<Tone> => ({
    from: "muted",
    to: "text",
    k: shot.names[key] ?? 0,
  });
  const word = (key: string, at: Place, words: string, k: number, anchor: "start" | "middle") =>
    typeset<Tone>(key, at, words, inkOf(key), "data", {
      anchor,
      size: sizes.word,
      strength: cameAt(k),
    });
  const days = [...DAYS, "all days"].map((name, day) => {
    const k = day === ALL[0] ? shot.days : 1;
    return typeset<Tone>(
      `day ${day}`,
      [cornerOf(form, [day, 0, 0])[0], heads.day],
      name,
      inkOf(`day ${day}`),
      "name",
      { anchor: "start", size: sizes.day, strength: cameAt(k) },
    );
  });
  const columns = [...DAYS, "all"].flatMap((_, day) =>
    [...HEATS, "all"].map((name, heat) => {
      const k = Math.min(heat === ALL[2] ? shot.heats : 1, day === ALL[0] ? shot.days : 1);
      return word(
        `column ${day} ${heat}`,
        [middleOf(form, [day, 0, heat])[0], heads.column],
        name,
        k,
        "middle",
      );
    }),
  );
  const rows = [...DRINKS, "all"].map((name, drink) => {
    const y = middleOf(form, [0, drink, 0])[1] + HALF_WORD * sizes.word;
    return word(`row ${drink}`, [form.left, y], name, drink === ALL[1] ? shot.drinks : 1, "start");
  });
  return [...days, ...columns, ...rows];
}

/** The large number, and its words. */
function drawTotal(form: Form, shot: Shot, choice: number): readonly Label<Tone>[] {
  const { at, size, anchor, words, small } = form.total;
  const totals =
    shot.own < 1
      ? TOTAL_IDS.map((id) => [id, ...TOTALS[id], shot.totals[id]] as const)
      : [["one", cupsAt(choice), cupWord(cupsAt(choice)), 1] as const];
  return totals.flatMap(([id, count, text, strength]) => [
    typeset<Tone>(`total ${id}`, at, `${count}`, "answer", "title", {
      anchor,
      size,
      strength: afterOther(strength),
    }),
    typeset<Tone>(`unit ${id}`, words, text, "answer", "note", {
      anchor: "start",
      size: small,
      strength: afterOther(strength),
    }),
  ]);
}

/** The person can ask for each place. */
const areasOf = (form: Form, { own }: Shot, pressed: number): readonly Area[] =>
  own < 1
    ? []
    : PLACES.map((address, place) => ({
        key: `cell ${place}`,
        corners: cornersOf(cornerOf(form, address), form.cells.size),
        label: wordsOf(place),
        tabStop: true,
        set: { place },
        pressed: place === pressed,
      }));

/** `picked`: the place that the person asks for, or -1. Before the first click, the total of the film is there. */
export function draw(form: Form, film: Shot, picked: number, own: string): Drawing<Tone> {
  const choice = picked < 0 ? TEA : picked;
  const shot = momentOf(film, choice);
  const places = PLACES.map((address, place) => drawPlace(form, shot, address, place));
  const moving = joined(places.flatMap((place) => place.moving));
  const notes = [
    ...NOTE_IDS.map((id) => [id, NOTES[id], shot.notes[id]] as const),
    ["own", own, shot.tells] as const,
  ];
  return {
    boxes: [],
    surfaces: visible(places.flatMap(({ surfaces }) => surfaces)),
    lines: [],
    dots: [],
    labels: visible([
      ...places.flatMap(({ labels }) => labels),
      ...drawNames(form, shot),
      ...drawTotal(form, shot, choice),
      ...notesAt<Tone>(notes, form.note.at, form.note.size, "text"),
    ]),
    areas: areasOf(form, shot, picked),
    moving: {
      plates: [],
      surfaces: visible(moving.surfaces),
      lines: visible(moving.lines),
      labels: visible(moving.labels),
    },
  };
}
