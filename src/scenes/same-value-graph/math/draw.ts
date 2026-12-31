/** The picture of a moment, in one of the two forms. */
import { boxAt } from "../../../math/cards";
import {
  type Area,
  type Drawing,
  inkOn,
  type Label,
  type Line,
  type Place,
  type Surface,
  shifted,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { joined, type Layer as LayerOf, lineAround } from "../../../math/layers";
import { mix, smooth, within } from "../../../math/motion";
import { roundedBox, startOfWay } from "../../../math/outline";
import { HALF_WORD, inMiddle, noteLines } from "../../../math/parts";
import {
  FIRST,
  LINES,
  type LineId,
  lineAt,
  movedUp,
  NAMES,
  numberOf,
  type Order,
  REGISTERS,
  type Run,
  resultOf,
  runOf,
  type Start,
  sameValue,
  type Value,
  wordsOf,
} from "./code";
import { NOTE_IDS, NOTES, type Shot, TWO, ZERO } from "./film";
import type { Form } from "./form";
import type { Tone } from "./tones";

type Text = Label<Tone>;
type Layer = LayerOf<Tone>;

/** The two orders side by side. */
const SIDES = ["first", "other"] as const;
type Side = (typeof SIDES)[number];
const TITLES: Readonly<Record<Side, string>> = { first: "First order", other: "New order" };

/** The order of the lines in the picture. On their way, the line that is higher comes first. */
export const orderIn = ({ rows }: Shot, side: Side): Order =>
  side === "first" ? FIRST : LINES.toSorted((a, b) => rows[a] - rows[b]);

/** One order at a moment: its run, the run of the other side, and the number of lines that have run. */
interface Now {
  readonly side: Side;
  readonly order: Order;
  readonly run: Run;
  readonly against: Run;
  readonly ran: number;
  readonly strength: number;
  /** The way from a row of values to the next one. It is equal on both sides. */
  readonly down: number;
}
function nowOf({ value: { down, room } }: Form, shot: Shot, side: Side): Now {
  const [mine, others] = [orderIn(shot, side), orderIn(shot, side === "first" ? "other" : "first")];
  const [run, against] = [runOf(mine), runOf(others)];
  const rows = Math.max(...[...run.values, ...against.values].map(({ depth }) => depth));
  return {
    side,
    order: mine,
    run,
    against,
    // Three rows have room. Two orders of a person can need up to five.
    down: Math.min(down, room / rows),
    ran: shot.ran[side],
    strength: side === "first" ? 1 : smooth(shot.there),
  };
}

/** The parts of the time of one line: the line gets bright, its wires grow, and its value comes. */
const BRIGHT = [0, 0.3] as const;
const GROWS = [0.1, 0.65] as const;
const COMES = [0.55, 1] as const;
const timeOf = ({ order, ran }: Now, line: LineId | null): number =>
  line === null ? 1 : ran - order.indexOf(line);
const comes = (now: Now, { line }: Value): number => smooth(within(timeOf(now, line), ...COMES));

/** A line that goes up is a little to the side of the others, and it has an edge of the ground around it. */
const ASIDE = 1.6;
const EDGE = 0.7;

function drawLine({ code, ...form }: Form, shot: Shot, now: Now, line: LineId): Layer {
  const { side, strength } = now;
  const row = side === "first" ? line : shot.rows[line];
  const part = row - Math.floor(row);
  const isLifted = side === "other" && shot.lifted === line;
  const aside = isLifted ? 4 * part * (1 - part) * ASIDE : 0;
  const at: Place = [form[side].code + aside, code.top + row * code.down];
  const light = smooth(within(timeOf(now, line), ...BRIGHT));
  const word = (key: string, x: number, words: string, size: number): Text =>
    inMiddle<Tone>(
      `${key} ${side} ${line}`,
      [at[0] + x, at[1] + code.size[1] / 2],
      words,
      inkOn(light),
      size,
      { anchor: "start", strength },
    );
  const key = `line ${side} ${line}`;
  const round = code.size[1] / 2;
  return {
    surfaces: [boxAt<Tone>(key, at, code.size, round, side, { light, strength })],
    lines: isLifted ? [lineAround<Tone>(key, at, code.size, EDGE, "ground", strength, round)] : [],
    labels: [
      word("number", code.number, `${line + 1}`, 0.75 * code.words),
      word("code", code.text, wordsOf(line), code.words),
    ],
  };
}

const drawTitle = ({ title, ...form }: Form, { side, strength }: Now): Layer => ({
  surfaces: [],
  lines: [],
  labels: [
    typeset<Tone>(`title ${side}`, [form[side].code, title.y], TITLES[side], side, "note", {
      anchor: "start",
      size: title.size,
      strength,
    }),
  ],
});

/** The upper left corner of a value: a column for each register, and a row for each step down. */
const placeOf = (form: Form, { side, down }: Now, { register, depth }: Value): Place => [
  form[side].graph + REGISTERS.indexOf(register) * form.value.across,
  form.value.top + depth * down,
];

/** What a value shows, with the weight of each text: a number, or its sign and what stands beside it. */
function wordsIn({ two, names }: Shot, { line, register, term }: Value) {
  const { sign, by } = line === null ? { sign: "", by: "" } : lineAt(line);
  const named = line === null ? NAMES[register] : typeof by === "number" ? `${sign} ${by}` : sign;
  const texts = new Map<string, number>();
  const add = (words: string, weight: number) => texts.set(words, (texts.get(words) ?? 0) + weight);
  add(`${resultOf(term, ZERO)}`, (1 - two) * (1 - names));
  add(`${resultOf(term, TWO)}`, two * (1 - names));
  add(named, names);
  return [...texts];
}

/** How much a value of one order is also a value of the other one. With numbers, the same line makes both. */
function equalIn({ two, names }: Shot, { against }: Now, value: Value): number {
  const partner = against.values.find(({ line, register }) =>
    value.line === null ? line === null && register === value.register : line === value.line,
  );
  const isEqual = (start: Start): number =>
    partner !== undefined && resultOf(partner.term, start) === resultOf(value.term, start) ? 1 : 0;
  const isSame = against.values.some((other) => sameValue(other, value)) ? 1 : 0;
  return mix(mix(isEqual(ZERO), isEqual(TWO), two), isSame, names);
}

/** The space between a value and the name of its register, as a part of the height of the value. */
const NAME_GAP = 0.13;

/** How round a corner of a wire is, and the lanes of the wires between two columns. */
const BEND = 1;
const LANES = { start: 0.36, line: 0.7 } as const;

/** A wire from the side of a value down to the value that reads it, with two round corners. */
function sideWire(form: Form, now: Now, from: Value, to: Value): readonly Place[] {
  const { size, across } = form.value;
  const [[left, top], [x, y]] = [placeOf(form, now, from), placeOf(form, now, to)];
  const right = x + size[0];
  // Two values of a register have two lanes, so their wires never lie on each other.
  const lane = right + (across - size[0]) * (from.line === null ? LANES.start : LANES.line);
  const [start, end] = [top + size[1] / 2, y + size[1] / 2];
  const quarter = (turn: (angle: number) => Place): readonly Place[] =>
    [0, 1, 2, 3, 4, 5, 6].map((i) => turn((i / 6) * (Math.PI / 2)));
  return [
    [left, start],
    ...quarter((a) => [lane + BEND * (1 - Math.sin(a)), start + BEND * (1 - Math.cos(a))]),
    ...quarter((a) => [lane - BEND * (1 - Math.cos(a)), end - BEND * (1 - Math.sin(a))]),
    [right, end],
  ];
}

function drawGraph(form: Form, shot: Shot, now: Now): Layer {
  const { side, run, strength } = now;
  const { size, words, name } = form.value;
  const equal = new Map(run.values.map((value) => [value, equalIn(shot, now, value)]));
  // If something is not equal, only this is bright. If all is equal, all of it is bright.
  const focus = shot.compare * (1 - Math.min(...equal.values()));
  const surfaces: Surface<Tone>[] = [];
  const lines: Line<Tone>[] = [];
  const labels: Text[] = [];
  for (const value of run.values) {
    const { line, register, before, reads } = value;
    const key = `${side} ${line ?? NAMES[register]}`;
    const at = placeOf(form, now, value);
    const middle: Place = [at[0] + size[0] / 2, at[1] + size[1] / 2];
    const there = comes(now, value) * strength;
    const same = equal.get(value) ?? 0;
    const light = 1 - focus * same;

    const grown = smooth(within(timeOf(now, line), ...GROWS));
    // A wire that comes from another value than in the other order is bright.
    const partner = now.against.values.find((other) => other.line === line);
    const wire = (kind: "before" | "reads", from: Value, way: readonly Place[]): Line<Tone> => ({
      key: `${kind} ${key}`,
      points: startOfWay(way, grown),
      width: 0.45,
      tone: {
        from: "wire",
        to: "text",
        k: focus * (sameValue(from, partner?.[kind] ?? from) ? 0 : 1),
      },
      strength: grown === 0 ? 0 : strength,
    });
    if (before !== null) {
      const [x, y] = placeOf(form, now, before);
      lines.push(
        wire("before", before, [
          [x + size[0] / 2, y + size[1]],
          [middle[0], at[1]],
        ]),
      );
    }
    if (reads !== null) {
      lines.push(wire("reads", reads, sideWire(form, now, reads, value)));
    }

    surfaces.push(
      boxAt<Tone>(`value ${key}`, at, size, 0.2 * size[1], line === null ? "start" : side, {
        light: line === null ? 0 : light,
        strength: there,
      }),
    );
    wordsIn(shot, value).forEach(([text, weight], i) => {
      labels.push(
        inMiddle<Tone>(
          `value ${key} ${i}`,
          middle,
          text,
          line === null ? "text" : inkOn(light),
          words,
          { strength: afterOther(there) * afterOther(weight) },
        ),
      );
    });

    // The name of the register is below its newest value. If it is equal in both orders, it gets a box.
    const next = run.values.find((other) => other.before === value);
    const stays = next === undefined ? 1 : 1 - smooth(within(timeOf(now, next.line), 0, 0.4));
    const [left, top]: Place = [middle[0] - name.size[0] / 2, at[1] + size[1] + NAME_GAP * size[1]];
    const ends = next === undefined ? shot.compare * same : 0;
    surfaces.push(
      boxAt<Tone>(`name ${key}`, [left, top], name.size, name.size[1] / 2, "answer", {
        // A name has its box only if its value is there.
        strength: ends * there,
      }),
    );
    labels.push(
      typeset<Tone>(
        `name ${key}`,
        [middle[0], top + name.size[1] / 2 + HALF_WORD * name.word],
        register,
        inkOn(ends),
        "note",
        { size: name.word, strength: afterOther(there) * stays },
      ),
    );
  }
  return { surfaces, lines, labels };
}

/** A copy of the graph of the new order, with all signs, wires and names. It goes to the first order. */
function drawCopy(form: Form, shot: Shot, other: Now): Layer {
  const { surfaces, lines, labels } = drawGraph(form, shot, other);
  const across = shot.way * (form.first.graph - form.other.graph);
  const there = smooth(within(shot.copied, 0, 0.15));
  const strength = there * (shot.way < 1 ? 1 : shot.copied);
  const moved = (points: readonly Place[]) => points.map((place) => shifted(place, across, 0));
  // At its goal, each value that a line has made gets the color of the answer: it is also there.
  const fits = smooth(within(shot.way, 0.85, 1));
  return {
    surfaces: surfaces.flatMap((surface) => {
      const copy = {
        ...surface,
        key: `copy ${surface.key}`,
        outline: moved(surface.outline),
        strength: surface.strength * strength,
      };
      return surface.tone === "other"
        ? [copy, { ...copy, key: `fit ${surface.key}`, tone: "answer", strength: fits * strength }]
        : [copy];
    }),
    lines: [
      ...surfaces.map(
        ({ key, outline }): Line<Tone> => ({
          key: `edge ${key}`,
          points: moved([...outline, ...outline.slice(0, 2)]),
          width: EDGE,
          tone: "ground",
          // At its goal, the copy lies on the first graph and needs no edge.
          strength: strength * (1 - fits),
        }),
      ),
      ...lines.map((line) => ({
        ...line,
        key: `copy ${line.key}`,
        points: moved(line.points),
        strength: line.strength * strength,
      })),
    ],
    labels: labels.map((text) => ({
      ...text,
      key: `copy ${text.key}`,
      at: shifted(text.at, across, 0),
      strength: text.strength * strength,
    })),
  };
}

export function draw(
  form: Form,
  shot: Shot,
  order: Order,
  ownNote: readonly string[],
): Drawing<Tone> {
  const [first, other] = [nowOf(form, shot, "first"), nowOf(form, shot, "other")];
  const { lifted } = shot;
  const still = joined(
    [first, other].flatMap((now) => [
      drawTitle(form, now),
      ...LINES.filter((line) => now === first || line !== lifted).map((line) =>
        drawLine(form, shot, now, line),
      ),
      drawGraph(form, shot, now),
    ]),
  );
  const moving = joined([
    ...(lifted === null ? [] : [drawLine(form, shot, other, lifted)]),
    ...(shot.copied > 0 ? [drawCopy(form, shot, other)] : []),
  ]);
  return {
    boxes: [],
    surfaces: visible(still.surfaces),
    lines: visible(still.lines),
    dots: [],
    labels: visible([
      ...still.labels,
      ...NOTE_IDS.flatMap((id) =>
        noteLines<Tone>(
          `note ${id}`,
          form,
          id === "own" ? ownNote : NOTES[id],
          "text",
          afterOther(shot.notes[id]),
        ),
      ),
    ]),
    areas: shot.free === 1 ? areasOf(form, order) : [],
    moving: {
      plates: [],
      surfaces: visible(moving.surfaces),
      lines: visible(moving.lines),
      labels: visible(moving.labels),
    },
  };
}

/** Each line of the new order below the first one: a click moves it up by one place. */
function areasOf({ code, other }: Form, order: Order): readonly Area[] {
  const { size, top, down } = code;
  const round = size[1] / 2;
  return order.slice(1).map((line, i) => ({
    key: `up ${i + 1}`,
    corners: roundedBox([other.code + size[0] / 2, top + (i + 1) * down + round], size, [
      round,
      round,
      round,
      round,
    ]),
    label: `Move the line ${wordsOf(line)} up`,
    tabStop: true,
    set: { order: numberOf(movedUp(order, i + 1)) },
  }));
}
