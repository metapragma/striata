/** The picture of a moment, in one of the two forms. */
import { boxAt, cornersOf, wire } from "../../../math/cards";
import {
  type Area,
  type Dot,
  type Drawing,
  inkOn,
  type Label,
  type Line,
  type Paint,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { mix, mixAll, smooth, staggered, within } from "../../../math/motion";
import { inMiddle, noteLines } from "../../../math/parts";
import { IN, NOTE_IDS, NOTES, type Shot, VALUE_IDS } from "./film";
import type { BoxForm, Form } from "./form";
import type { Tone } from "./tones";
import {
  ALL_WIRES,
  CHOICES,
  INPUTS,
  type Input,
  nameOf,
  type Pair,
  SECOND,
  SWAP,
  VALUES,
  type ValuesId,
  type Wires,
} from "./wires";

/** What the person has selected in the last step. */
export interface Own {
  readonly wires: Wires;
  readonly values: (typeof CHOICES)[number];
}

export interface Moment {
  readonly shot: Shot;
  readonly own: Own;
}

interface Parts {
  readonly surfaces: readonly Surface<Tone>[];
  readonly lines: readonly Line<Tone>[];
  readonly dots: readonly Dot<Tone>[];
  readonly labels: readonly Label<Tone>[];
}

const TONES = ["first", "second"] as const;
const ROUND = 0.18;

/** One function on its way between two states. All numbers go from 0 to 1. */
interface State {
  readonly strength: number;
  readonly places: number;
  /** 1: a value lies on this input. */
  readonly held: Pair<number>;
  /** How much of the wire of each result is there. */
  readonly reach: Pair<number>;
  /** The input of each result. Between 0 and 1, the wire is on its way to the other input. */
  readonly inputs: Pair<number>;
  readonly bright: Shot["bright"];
  readonly closed: number;
  readonly int: number;
  readonly single: number;
}

/** How well the upper or the lower row shows. The lower one goes before the upper one comes to the middle. */
const rowStrength = (i: Input, single: number): number =>
  i === 0 ? 1 : 1 - smooth(within(single, 0, 0.5));
const rowAt = ({ at, row }: BoxForm, i: Input, single: number): number =>
  at[1] + (i === 0 ? -row * (1 - smooth(within(single, 0.5, 1))) : row);

/** A square with its middle at a place. */
const tileAt = (
  key: string,
  [x, y]: Place,
  tile: number,
  tone: Tone,
  light: number,
  strength: number,
): Surface<Tone> =>
  boxAt(key, [x - tile / 2, y - tile / 2], [tile, tile], ROUND * tile, tone, { light, strength });

function drawFunction(key: string, box: BoxForm, form: Form, state: State): Parts {
  const { at, half, side, tile, letter, word, split } = box;
  const { strength, places, held, reach, inputs, bright, closed, int, single } = state;
  const { gap, edge, size } = form.inside;
  const [left, right] = [at[0] - side, at[0] + side];
  const shows = (i: Input): number => strength * rowStrength(i, single);
  // Two wires to one input do not lie on each other.
  const apart = split * (1 - Math.abs(inputs[0] - inputs[1])) * (1 - smooth(single));
  const open = 1 - closed;
  const wires = INPUTS.map((i) => {
    const [upper, lower] = INPUTS.map((input) => rowAt(box, input, single)) as [number, number];
    const from: Place = [right - tile / 2, rowAt(box, i, single)];
    const to: Place = [left + tile / 2, mix(upper, lower, inputs[i]) + (i === 0 ? -apart : apart)];
    const tone: Paint<Tone> = { from: "first", to: "second", k: inputs[i] };
    const there = reach[i] > 0 ? shows(i) * open : 0;
    const { line, dots } = wire<Tone>(
      `${key} wire ${i}`,
      from,
      to,
      { part: reach[i], strength: there },
      tone,
      { leaves: "sideways" },
    );
    // A dot does not come at once: it comes when the wire starts, or when the wire is near.
    const come = [smooth(within(reach[i], 0, 0.15)), smooth(within(reach[i], 0.85, 1))] as const;
    return {
      line: { ...line, width: box.wire },
      dots: dots.map((dot, end) => ({ ...dot, strength: there * (come[end] ?? 0) })),
    };
  });
  const letters = (name: string, place: Place, light: number, shown: number) => [
    inMiddle<Tone>(`${key} ${name} T`, place, "T", inkOn(light), letter, {
      strength: shown * afterOther(1 - int),
    }),
    inMiddle<Tone>(`${key} ${name} int`, place, "int", inkOn(light), word, {
      strength: shown * afterOther(int),
    }),
  ];
  return {
    surfaces: [
      boxAt<Tone>(
        `${key} box`,
        [at[0] - half[0], at[1] - half[1]],
        [2 * half[0], 2 * half[1]],
        ROUND * tile + 1,
        "function",
        { strength },
      ),
      ...INPUTS.flatMap((i) => {
        const y = rowAt(box, i, single);
        const place = shows(i) * places;
        const filled = place * open * smooth(within(reach[i], 0.8, 1));
        return [
          tileAt(`${key} input ${i}`, [left, y], tile, TONES[i], bright.inputs, shows(i)),
          tileAt(`${key} place ${i}`, [right, y], tile, "place", 1, place),
          // A place with a wire has the color of its input.
          ...TONES.map((tone, input) =>
            tileAt(
              `${key} place ${i} ${tone}`,
              [right, y],
              tile,
              tone,
              0,
              filled * (input === 0 ? 1 - inputs[i] : inputs[i]),
            ),
          ),
        ];
      }),
      boxAt<Tone>(
        `${key} inside`,
        [left + tile / 2 + gap, at[1] - half[1] + edge],
        [2 * (side - tile / 2 - gap), 2 * (half[1] - edge)],
        ROUND * tile,
        "inside",
        { strength: strength * closed },
      ),
    ],
    lines: wires.map(({ line }) => line),
    dots: wires.flatMap(({ dots }) => dots),
    labels: [
      ...INPUTS.flatMap((i) => {
        const y = rowAt(box, i, single);
        return [
          ...letters(`input ${i}`, [left, y], bright.inputs, shows(i) * (1 - held[i])),
          ...letters(`place ${i}`, [right, y], 0, shows(i) * places),
        ];
      }),
      inMiddle<Tone>(`${key} sign`, at, "?", "muted", size, { strength: strength * closed }),
    ],
  };
}

/** The four functions. The first function of the film is one of them, and starts in its large form. */
function drawFour(form: Form, moment: Moment) {
  const { small, others, numbers, wires, places, next, bright } = moment.shot;
  const stays = 1 - smooth(within(next, 0, 0.45));
  const { across, down, box, name, number } = form.four;
  const rest = ALL_WIRES.filter((one) => nameOf(one) !== nameOf(SWAP));
  return ALL_WIRES.map((one): Parts => {
    const isSwap = nameOf(one) === nameOf(SWAP);
    const come = isSwap ? small : staggered(others, rest.indexOf(one), rest.length, 1.6);
    const at: Place = [across[one[0]], down[one[1]]];
    const place: BoxForm = { ...box, at };
    const shown = stays * smooth(within(come, 0, 0.4));
    const parts = drawFunction(
      `f ${nameOf(one)}`,
      isSwap ? mixAll(form.large, place, small) : place,
      form,
      {
        strength: isSwap ? stays : shown,
        places: isSwap ? places : 1,
        held: isSwap ? heldOf(form, moment) : [0, 0],
        reach: isSwap
          ? [wires.upper, wires.lower]
          : [smooth(within(come, 0.4, 0.8)), smooth(within(come, 0.6, 1))],
        inputs: one,
        bright: isSwap ? bright : { inputs: 0, places: 0 },
        closed: 0,
        int: 0,
        single: 0,
      },
    );
    const values = VALUES.small;
    const beside = (key: string, input: Input, way: -1 | 1, i: Input) =>
      inMiddle<Tone>(
        `f ${nameOf(one)} ${key} ${i}`,
        [at[0] + way * number.side, rowAt(place, i, 0)],
        values[input],
        TONES[input],
        number.size,
        {
          strength: stays * afterOther(within(numbers, way === -1 ? 0 : 0.4, way === -1 ? 0.6 : 1)),
        },
      );
    return {
      ...parts,
      labels: [
        ...parts.labels,
        typeset<Tone>(
          `name ${nameOf(one)}`,
          [at[0], at[1] + name.down],
          nameOf(one),
          "text",
          "note",
          { size: name.size, strength: stays * smooth(within(come, 0.7, 1)) },
        ),
        ...INPUTS.flatMap((i) => [beside("from", i, -1, i), beside("to", one[i], 1, i)]),
      ],
    };
  });
}

/** The values of this moment, each with its words and how well it shows. */
function valuesOf({ shot, own }: Moment) {
  return shot.free === 1
    ? [{ id: "own", words: VALUES[own.values], strength: 1 }]
    : VALUE_IDS.map((id: ValuesId) => ({
        id: id as string,
        words: VALUES[id] as Pair<string>,
        strength: afterOther(shot.values[id]),
      })).filter(({ strength }) => strength > 0);
}

/** The large function of this moment: the input of each of its results. */
const wiresOf = ({ shot, own }: Moment): Pair<number> =>
  shot.next === 0
    ? SWAP
    : shot.free === 1
      ? own.wires
      : [SECOND[0] - shot.turn, SECOND[1] - shot.turn];

/** The way of a value to a result, or only into the function if no result takes it. */
interface Way {
  readonly key: string;
  readonly input: Input;
  readonly result: Input | null;
  /** Another result takes the same value, and this one leaves first. */
  readonly isCopy: boolean;
}
/** The rows that show: two, or only the upper one. */
function waysOf(inputs: Pair<number>, rows: readonly Input[]): readonly Way[] {
  return rows.flatMap((input): readonly Way[] => {
    const takers = rows.filter((i) => (inputs[i] > 0.5 ? 1 : 0) === input);
    return takers.length === 0
      ? [{ key: `way ${input}`, input, result: null, isCopy: false }]
      : takers.map((result, n) => {
          const isCopy = n < takers.length - 1;
          return { key: isCopy ? "copy" : `way ${input}`, input, result, isCopy };
        });
  });
}

/** The upper result leaves the function before the lower one. */
const LEAVES = [IN, 0.5] as const;
const LONG = 0.5;

/** The ways of the values of this moment. */
const waysIn = (moment: Moment): readonly Way[] =>
  moment.shot.run === 0
    ? []
    : waysOf(
        wiresOf(moment),
        INPUTS.filter((i) => rowStrength(i, moment.shot.single) > 0),
      );
/** How far a value is from the middle of the function, to the right. */
function alongOf({ large: { side }, cards }: Form, run: number, { result }: Way): number {
  const start = result === null ? 1 : LEAVES[result];
  const leaves = result === null ? 0 : smooth(within(run, start, start + LONG));
  return leaves > 0
    ? mix(-side, cards.side, leaves)
    : mix(-cards.side, -side, smooth(within(run, 0, IN)));
}
/** An input that no result takes stays in the function. Then it goes. */
const droppedAt = (run: number, { result }: Way): number =>
  result === null ? smooth(within(run, 0.6, 0.9)) : 0;

/** For each input: 1 if a value lies on it, so nobody sees its own letter. */
function heldOf(form: Form, moment: Moment): Pair<number> {
  const { run, shown } = moment.shot;
  const { side, tile } = form.large;
  const held = (input: Input): number =>
    Math.max(
      0,
      ...waysIn(moment)
        .filter((way) => way.input === input)
        .map((way) => {
          const far = Math.abs(alongOf(form, run, way) + side) / tile;
          return shown * (1 - droppedAt(run, way)) * (1 - smooth(within(far, 0.1, 0.4)));
        }),
    );
  return [held(0), held(1)];
}

/** The values outside, the empty places for the results, and the values on their way. */
function drawValues(form: Form, moment: Moment) {
  const { shot } = moment;
  const { large: box, cards } = form;
  const { run, single, closed } = shot;
  const there = afterOther(shot.cards);
  const values = valuesOf(moment);
  const words = (
    key: string,
    at: Place,
    input: Input,
    tone: Paint<Tone>,
    size: number,
    shown: number,
  ) =>
    values.map(({ id, words: pair, strength }) =>
      inMiddle<Tone>(`${key} ${id}`, at, pair[input], tone, size, { strength: shown * strength }),
    );
  const [width, height] = cards.size;
  const cardAt = ([x, y]: Place): Place => [x - width / 2, y - height / 2];
  const outside = INPUTS.flatMap((i) => {
    const y = rowAt(box, i, single);
    const strength = there * rowStrength(i, single);
    // The value goes in, and the card outside stays as a quiet copy.
    const light = 1 - smooth(within(run, 0, IN / 2)) * shot.shown;
    const at: Place = [box.at[0] - cards.side, y];
    const empty: Place = [box.at[0] + cards.side, y];
    const round = ROUND * height;
    return [
      {
        surfaces: [
          boxAt<Tone>(`value ${i}`, cardAt(at), cards.size, round, TONES[i], { light, strength }),
          boxAt<Tone>(`empty ${i}`, cardAt(empty), cards.size, round, "place", {
            strength: strength * shot.places,
          }),
        ],
        labels: words(`value ${i}`, at, i, inkOn(light), cards.word, strength),
      },
    ];
  });

  const inner = box.side - box.tile / 2;
  const moving = waysIn(moment).map((way) => {
    const { key, input, result, isCopy } = way;
    const x = alongOf(form, run, way);
    const [from, to] = [input, result ?? input].map((i) => rowAt(box, i, single)) as [
      number,
      number,
    ];
    const at: Place = [box.at[0] + x, mix(from, to, smooth(within(x, -inner, inner)))];
    // In the function, the value has the size of a T.
    const inside = 1 - within(Math.abs(x), box.side, cards.side);
    const size = [mix(width, box.tile, inside), mix(height, box.tile, inside)] as const;
    const covered = inside * (1 - shot.int);
    // Nobody sees what is in a closed function.
    const hidden =
      closed *
      smooth(within(x, -box.side, -inner + form.inside.gap)) *
      (1 - smooth(within(x, inner - form.inside.gap, box.side)));
    const dropped = droppedAt(run, way);
    const row = rowStrength(result ?? input, single);
    // At its start, the value lies on its card outside.
    const starts = smooth(within(run, 0, 0.04));
    const strength = shot.shown * there * row * starts * (1 - hidden) * (1 - dropped);
    const plain = x > 0 ? closed : 0;
    const answer = x > 0 ? shot.answer * smooth(1 - inside) : 0;
    const corner: Place = [at[0] - size[0] / 2, at[1] - size[1] / 2];
    const card = (name: string, tone: Tone, shown: number) =>
      boxAt<Tone>(`${key} ${name}`, corner, size, ROUND * size[1], tone, { strength: shown });
    const ink: Paint<Tone> = { from: "dark", to: "text", k: plain };
    // The words of a copy come when it has left the first card.
    const apart = isCopy ? smooth(within(x + box.side, 0.7 * box.tile, 1.3 * box.tile)) : 1;
    const word = mix(cards.word, Math.min(cards.word, box.letter), inside);
    return {
      surfaces: [
        card("card", TONES[input], strength * (1 - plain)),
        card("plain", "place", strength * plain),
        card("answer", "answer", strength * answer),
      ],
      labels: [
        ...words(key, at, input, ink, word, strength * apart * afterOther(1 - covered)),
        inMiddle<Tone>(`${key} T`, at, "T", ink, box.letter, {
          strength: strength * apart * afterOther(covered),
        }),
      ],
    };
  });
  return { outside, moving };
}

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const { shot } = moment;
  const second = drawFunction("g", form.large, form, {
    // The function for numbers is another function. The first one goes before it comes.
    strength:
      smooth(within(shot.next, 0.55, 1)) * smooth(within(Math.abs(2 * shot.int - 1), 0.1, 1)),
    places: 1,
    reach: [shot.reach, shot.reach],
    held: heldOf(form, moment),
    inputs: wiresOf(moment),
    bright: shot.bright,
    closed: shot.closed,
    int: shot.int,
    single: shot.single,
  });
  const functions = [
    ...(shot.next < 1 ? drawFour(form, moment) : []),
    ...(shot.next > 0 ? [second] : []),
  ];
  const { outside, moving } = drawValues(form, moment);
  const { count } = form;
  const four = afterOther(shot.count);
  return {
    boxes: [],
    surfaces: visible([
      ...functions.flatMap(({ surfaces }) => surfaces),
      ...outside.flatMap(({ surfaces }) => surfaces),
    ]),
    lines: visible(functions.flatMap(({ lines }) => lines)),
    dots: visible(functions.flatMap(({ dots }) => dots)),
    labels: visible([
      ...functions.flatMap(({ labels }) => labels),
      ...outside.flatMap(({ labels }) => labels),
      inMiddle<Tone>("count", count.at, `${ALL_WIRES.length}`, "answer", count.size, {
        strength: four,
      }),
      typeset<Tone>("count word", count.word.at, "functions", "text", "value", {
        size: count.word.size,
        strength: four,
      }),
      ...NOTE_IDS.flatMap((id) =>
        noteLines<Tone>(`note ${id}`, form, NOTES[id], "text", afterOther(shot.notes[id])),
      ),
    ]),
    areas: shot.free === 1 ? areasOf(form, moment.own) : [],
    moving: {
      plates: [],
      surfaces: visible(moving.flatMap(({ surfaces }) => surfaces)),
      lines: [],
      labels: visible(moving.flatMap(({ labels }) => labels)),
    },
  };
}

const NAMES = ["first", "second"] as const;

/** A click on a result gives it the other input. A click on the inputs gives other values. */
function areasOf({ large: box, cards }: Form, { wires, values }: Own): readonly Area[] {
  const [width, height] = cards.size;
  const next = CHOICES[(CHOICES.indexOf(values) + 1) % CHOICES.length] ?? values;
  const say = (id: (typeof CHOICES)[number]): string => VALUES[id].join(" and ");
  const [top, bottom] = INPUTS.map((i) => rowAt(box, i, 0)) as [number, number];
  return [
    {
      key: "values",
      corners: cornersOf(
        [box.at[0] - cards.side - width / 2, top - height / 2],
        [width, bottom - top + height],
      ),
      label: `Inputs: ${say(values)}. Change them to ${say(next)}`,
      tabStop: true,
      set: { values: CHOICES.indexOf(next) },
    },
    ...INPUTS.map((i): Area => {
      const other = wires[i] === 0 ? 1 : 0;
      const left = box.at[0] + box.side - box.tile / 2;
      return {
        key: `result ${i}`,
        corners: cornersOf(
          [left, rowAt(box, i, 0) - height / 2],
          [box.at[0] + cards.side + width / 2 - left, height],
        ),
        label: `The ${NAMES[i]} result is the ${NAMES[wires[i]]} input. Change it to the ${NAMES[other]} input`,
        tabStop: true,
        set: { [i === 0 ? "upper" : "lower"]: other },
      };
    }),
  ];
}
