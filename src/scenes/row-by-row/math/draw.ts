/** The picture of a moment, in one of the two forms. */
import { boxAt, boxInRow, cornersOf } from "../../../math/cards";
import { count } from "../../../math/disk/bill";
import {
  type Area,
  type Drawing,
  inkOn,
  type Label,
  type Place,
  typeset,
  visible,
} from "../../../math/drawing";
import { inLayers, notesAt } from "../../../math/lanes";
import { joined, type Layer, lineAround } from "../../../math/layers";
import { mix, smooth, unit, within } from "../../../math/motion";
import { areaOf, HALF, HALF_WORD, inMiddle, pillsOf } from "../../../math/parts";
import { NOTE_IDS, NOTES, type Shot } from "./film";
import { type Form, NAMES } from "./form";
import {
  answerOf,
  answersAt,
  CONDITIONS,
  FIRST,
  FLIES,
  type Flight,
  type Job,
  jobsOf,
  movesOf,
  OPERATIONS,
  ORDERS,
  type Order,
  type Plan,
  passes,
  pilotOf,
} from "./plan";
import type { Tone } from "./tones";

export interface Moment {
  readonly shot: Shot;
  /** The plan of the person, and how many moves are done. */
  readonly plan: Plan;
  readonly clock: number;
}

const RADIUS = 0.8;

/** What the person looks at: the plan of the film, or the plan of the person. */
interface Now {
  readonly plan: Plan;
  readonly clock: number;
  /** How well the last lane shows, and the cells of its moves. */
  readonly sort: number;
}
const nowOf = ({ shot, plan, clock }: Moment): Now =>
  shot.own === 1
    ? { plan, clock, sort: plan.sort ? 1 : 0 }
    : { plan: { condition: 0, sort: shot.sort > 0 }, clock: shot.clock, sort: shot.sort };

/** In a move, the card first goes to its lane. Then the answer gets its color, if there is one. */
const TRAVELS: readonly [number, number] = [0, 0.8];
const ANSWERS: readonly [number, number] = [0.8, 1];

/** How much of each job is done. A clock of 2.5 has done two jobs, and half of the third one. */
const doneOf = (clock: number, i: number): number => unit(clock - i);

/**
 * The last move of a sort has three parts. The last row comes in. Then the first row of the answer goes
 * up over the others, and then the others take their places.
 */
const COMES: readonly [number, number] = [0, 0.35];
const TURNS: readonly (readonly [number, number])[] = [
  [0.4, 0.7],
  [0.7, 1],
];
/** The part of a turn in which the row goes to its place. In the rest, it gets the color of the answer. */
const GOES = 0.8;

/** The way of a row through the plan. */
interface Way {
  /** The lane: 0 is the table, and each operation is one lane more. */
  readonly lane: number;
  /** How much of the test, the look-up and the answer is there. */
  readonly tested: number;
  readonly named: number;
  readonly answer: number;
  /** The place in the lane, from 0 on. */
  readonly place: number;
  /** True: the card is on its way over other cards. */
  readonly isOver: boolean;
}
function wayOf({ plan, clock }: Now, order: Order, row: number): Way {
  const jobs = jobsOf(plan, order);
  const isLast = (i: number): boolean => plan.sort && i === jobs.length - 1;
  const done = (operation: Job["operation"]): number => {
    const i = jobs.findIndex((job) => job.row === row && job.operation === operation);
    const k = i < 0 ? 0 : doneOf(clock, i);
    return smooth(within(k, ...(isLast(i) ? COMES : TRAVELS)));
  };
  const last = jobs.findIndex((job) => job.row === row && job.operation === "join");
  const looked = last < 0 ? 0 : doneOf(clock, last);
  const [tested, named, taken] = [done("where"), done("join"), done("sort")];
  const rank = answerOf(plan).indexOf(row);
  const turn = TURNS[Math.min(rank, TURNS.length - 1)];
  const turned =
    plan.sort && turn !== undefined ? within(doneOf(clock, jobs.length - 1), ...turn) : 0;
  const way = smooth(within(turned, 0, GOES));
  return {
    lane: tested + named + taken,
    tested,
    named,
    answer: smooth(plan.sort ? within(turned, GOES, 1) : within(looked, ...ANSWERS)),
    place: mix(row, Math.max(rank, 0), way),
    // Two rows pass each other. The one that comes sooner in the answer goes over the other one.
    isOver: rank < TURNS.length && way > 0 && way < 1,
  };
}

/** The left ends of the lanes, from the left end of their order. The table and "where" have the day. */
function lanesOf({ card, gap }: Form, { sort }: Now): readonly number[] {
  const space = mix(gap.plain, gap.sorted, sort);
  const where = card.full + space;
  const join = where + card.full + space;
  // The lane of the sort comes in at its own place, and the others make room for it.
  const sorted = 2 * card.full + card.short + 3 * gap.sorted;
  return [0, where, join, sorted];
}
/** The left end of a card that is on its way between two lanes. */
const between = (lanes: readonly number[], lane: number): number => {
  const i = Math.floor(lane);
  return mix(lanes[i] ?? 0, lanes[i + 1] ?? 0, lane - i);
};

/** How much a job is the one that the clock is at. It comes and goes softly. */
const isNowOf = (clock: number, i: number): number =>
  within(clock - i, 0, 0.2) * (1 - within(clock - i - 1, 0, 0.2));

/** One flight in one order: its card, with the pilot at its left end after the look-up. */
function drawCard(form: Form, now: Now, order: Order, row: number, flight: Flight) {
  const { rows, card, texts, sizes, panels } = form;
  const way = wayOf(now, order, row);
  const left = panels[order].left + between(lanesOf(form, now), way.lane);
  // The look-up needs the id, and the answer does not need the day.
  const width = mix(card.full, card.short, way.named);
  const top = panels[order].top + way.place * rows.pitch;
  const middle = top + rows.height / 2;
  const light = passes(now.plan, row) ? 1 : 1 - way.tested;
  const ink = inkOn(light);
  const key = (part: string): string => `${part} ${row} ${order}`;
  const at = jobsOf(now.plan, order).map((job, i) => (job.row === row ? isNowOf(now.clock, i) : 0));
  const layer: Partial<Layer<Tone>> = {
    surfaces: [
      ...inLayers<Tone>(
        key("card"),
        (name, tone, look) =>
          boxAt<Tone>(name, [left, top], [width, rows.height], RADIUS, tone, look),
        { tone: "flight", light, strength: 1 },
        [{ name: "answer", tone: "answer", k: way.answer }],
      ),
      boxAt<Tone>(key("pilot"), [left, top], [card.tile, rows.height], RADIUS, "pilot", {
        strength: way.named,
      }),
    ],
    lines: [
      lineAround<Tone>(
        key("now"),
        [left, top],
        [width, rows.height],
        form.wire,
        "text",
        Math.max(...at),
        RADIUS,
      ),
    ],
    labels: [
      inMiddle(key("id"), [left + texts.id, middle], `${flight.id}`, ink, sizes.value, {
        anchor: "start",
        strength: 1 - within(way.named, 0, 0.5),
      }),
      inMiddle(key("name"), [left + texts.id, middle], pilotOf(flight), "dark", sizes.value, {
        anchor: "start",
        strength: within(way.named, 0.5, 1),
      }),
      inMiddle(
        key("code"),
        [left + mix(texts.code, texts.codeAfter, way.named), middle],
        flight.code,
        ink,
        sizes.value,
        { anchor: "start" },
      ),
      typeset(key("day"), [left + texts.day, middle + HALF * sizes.data], flight.day, ink, "data", {
        anchor: "end",
        size: sizes.data,
        strength: 1 - within(way.named, 0, 0.5),
      }),
    ],
  };
  return { isOver: way.isOver, layer };
}

/** The lanes of an order: a quiet strip for the table and for each operation, and their names. */
function drawLanes(form: Form, now: Now, shot: Shot, order: Order): Partial<Layer<Tone>> {
  const { rows, card, pad, texts, sizes, panels } = form;
  const { left, top, name, heads } = panels[order];
  const lefts = lanesOf(form, now);
  const widths = [card.full, card.full, card.short, card.short];
  const at = (i: number): number => left + (lefts[i] ?? 0);
  const height = (FLIES.length - 1) * rows.pitch + rows.height + 2 * pad;
  const end = at(3) + card.short + 3 * pad;
  const lanes = [
    ["flies", "", 1],
    [OPERATIONS[0], CONDITIONS[now.plan.condition]?.words ?? "", 1],
    [OPERATIONS[1], "by id", 1],
    // This lane comes when the others have made room for it.
    [OPERATIONS[2], "by code", within(now.sort, 0.6, 1)],
  ] as const;
  const columns = 1 - within(now.sort, 0, 0.4);
  const word = (
    key: string,
    x: number,
    words: string,
    tone: Tone,
    more: Partial<Pick<Label<Tone>, "anchor" | "strength">> = {},
  ) =>
    typeset<Tone>(`${key} ${order}`, [x, heads?.words ?? 0], words, tone, "note", {
      anchor: "start",
      size: sizes.words,
      ...more,
    });
  return {
    surfaces: lanes.map(([lane, , strength], i) =>
      boxAt<Tone>(
        `lane ${lane} ${order}`,
        [at(i) - pad, top - pad],
        [(widths[i] ?? 0) + 2 * pad, height],
        RADIUS + pad,
        "place",
        { strength },
      ),
    ),
    // Only the rows that go all the way are in a pipeline.
    lines:
      order === "by row"
        ? [
            {
              key: "end",
              points: [
                [end, top - pad],
                [end, top - pad + height],
              ],
              width: form.wire,
              tone: "text",
              strength: shot.ends,
            },
          ]
        : [],
    labels: [
      typeset<Tone>(
        `order ${order}`,
        [left, name],
        NAMES[order],
        { from: "muted", to: "text", k: shot.speaks[order] },
        "name",
        { anchor: "start", size: sizes.panel },
      ),
      ...(heads === null
        ? []
        : [
            ...lanes.map(([lane, , strength], i) =>
              typeset<Tone>(`head ${lane} ${order}`, [at(i), heads.name], lane, "text", "name", {
                anchor: "start",
                size: sizes.lane,
                strength,
              }),
            ),
            ...lanes
              .slice(1)
              .map(([lane, words, strength], i) =>
                word(`words ${lane}`, at(i + 1), words, "text", { strength }),
              ),
            // With a sort, there is no room between these names and the words of the next lane.
            word("column id", left + texts.id, "id", "muted", { strength: columns }),
            word("column code", left + texts.code, "code", "muted", { strength: columns }),
            word("column day", left + texts.day, "day", "muted", {
              anchor: "end",
              strength: columns,
            }),
          ]),
    ],
  };
}

/** The upper left corner of a cell of the clock. The first move is 1. */
const cellAt = ({ clock }: Form, order: Order, move: number): Place =>
  boxInRow({ ...clock, top: clock.lines[order] }, move)[0];

/** The moves that can be on the clock now. The moves of a new sort come in with the sort. */
const cellsOf = ({ plan, sort }: Now): readonly (readonly [move: number, strength: number])[] => {
  const before = movesOf({ ...plan, sort: false });
  return Array.from({ length: movesOf(plan) }, (_, i) => [i + 1, i < before ? 1 : sort] as const);
};

/** The clock: the same moves for both orders. A move that has given an answer is cream. */
function drawClock(form: Form, now: Now, shot: Shot, order: Order): Partial<Layer<Tone>> {
  const { clock, sizes, wire } = form;
  const answers = answersAt(now.plan, order);
  const cells = cellsOf(now).map(([move, strength]) => {
    const done = doneOf(now.clock, move - 1);
    // The answer of a sort is there at the end of its last move.
    const gives = answers.includes(move) ? within(done, ...ANSWERS) : 0;
    return { move, done, gives, strength: strength * shot.cells, at: cellAt(form, order, move) };
  });
  return {
    surfaces: cells.flatMap(({ move, done, gives, strength, at }) =>
      inLayers<Tone>(
        `cell ${move} ${order}`,
        (key, tone, look) => boxAt<Tone>(key, at, clock.size, RADIUS, tone, look),
        { tone: "place", light: 0, strength: strength * mix(0.45, 1, done) },
        [{ name: "answer", tone: "answer", k: gives }],
      ),
    ),
    lines: cells.map(({ move, strength, at }) =>
      lineAround<Tone>(
        `cell ${move} ${order}`,
        at,
        clock.size,
        wire,
        "text",
        strength * isNowOf(now.clock, move - 1),
        RADIUS,
      ),
    ),
    labels: [
      typeset<Tone>(
        `clock ${order}`,
        [clock.names, clock.lines[order] + clock.size[1] / 2 + HALF_WORD * sizes.name],
        clock.words[order],
        { from: "muted", to: "text", k: shot.speaks[order] },
        "note",
        { anchor: "start", size: sizes.name, strength: shot.cells },
      ),
      ...cells.map(({ move, done, gives, strength, at }) =>
        inMiddle(
          `move ${move} ${order}`,
          [at[0] + clock.size[0] / 2, at[1] + clock.size[1] / 2],
          `${move}`,
          gives > 0
            ? // The number is never half as bright as its cell for long.
              { from: "text", to: "dark", k: within(gives, 0.35, 0.5) }
            : { from: "muted", to: "text", k: done },
          sizes.move,
          { strength },
        ),
      ),
    ],
  };
}

/** The conditions in their pills, and apart from them the pill that takes the sort out. */
function chipsOf(form: Form, { plan }: Moment, strength: number) {
  const { at, sortAt, ...pill } = form.chips;
  const tones = { on: "text", off: "muted" } as const;
  const words = CONDITIONS.map((condition) => condition.words);
  return {
    conditions: pillsOf<Tone>(
      { ...pill, at },
      "condition",
      words,
      strength,
      tones,
      (i) => i === plan.condition,
    ),
    sort: pillsOf<Tone>(
      { ...pill, at: sortAt },
      "sort",
      ["no sort"],
      strength,
      tones,
      () => !plan.sort,
    ),
  };
}

/** What the picture of the person shows, in one sentence. */
export function sayOf(plan: Plan, clock: number): string {
  const moves = movesOf(plan);
  const [byRow, byOperation] = [answersAt(plan, "by row"), answersAt(plan, "by operation")];
  const isEarly = byRow[0] !== byOperation[0];
  if (clock < moves) {
    const until = (answers: readonly number[]): number =>
      answers.filter((move) => move <= clock).length;
    return plan.sort
      ? `Move ${clock}: no answer yet. More rows can still come.`
      : isEarly
        ? `Move ${clock}: ${count(until(byRow), "answer")} row by row, ${until(byOperation)} by operation.`
        : `Move ${clock}: no answer yet. Only the last row passes.`;
  }
  return plan.sort
    ? "The sort needs all its rows before it gives the first one."
    : isEarly
      ? "Without a sort, row by row gives its first answer sooner."
      : "Only the last row passes, so no answer can come sooner.";
}

/** In the last step, a click on the clock goes to a move, and a click on a chip changes the plan. */
function areasOf(form: Form, moment: Moment): readonly Area[] {
  if (moment.shot.own < 1) {
    return [];
  }
  const { clock, plan } = moment;
  const moves = movesOf(plan);
  const { gap, size, lines } = form.clock;
  const [top, bottom] = [lines["by operation"], lines["by row"] + size[1]];
  const chips = chipsOf(form, moment, 1);
  return [
    // The sort is the main thing to change, so the Tab key goes there first.
    ...chips.sort.map((chip) => areaOf(chip, { sort: chip.on ? 1 : 0 }, chip.on)),
    ...chips.conditions.map((chip) => areaOf(chip, { condition: chip.i }, chip.on && chip.i > 0)),
    ...Array.from({ length: moves }, (_, i): Area => {
      const move = i + 1;
      const [left] = cellAt(form, "by row", move);
      return {
        key: `move ${move}`,
        // The area goes over the cells of both orders.
        corners: cornersOf([left - gap / 2, top], [size[0] + gap, bottom - top]),
        label: `Go to move ${move}`,
        tabStop: true,
        set: { clock: move },
        pressed: clock === move && move !== FIRST,
      };
    }),
  ];
}

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const now = nowOf(moment);
  const { shot } = moment;
  const { sort, conditions } = chipsOf(form, moment, shot.own);
  const chips = [...conditions, ...sort];
  const cards = ORDERS.flatMap((order) =>
    FLIES.map((flight, row) => drawCard(form, now, order, row, flight)),
  );
  const { surfaces, lines, labels } = joined<Tone>([
    ...ORDERS.map((order) => drawLanes(form, now, shot, order)),
    ...cards.filter(({ isOver }) => !isOver).map(({ layer }) => layer),
    ...ORDERS.map((order) => drawClock(form, now, shot, order)),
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
  const over = joined<Tone>(cards.filter(({ isOver }) => isOver).map(({ layer }) => layer));
  const notes = [
    ...NOTE_IDS.map((id) => [id, NOTES[id], shot.notes[id]] as const),
    ["own", sayOf(moment.plan, moment.clock), shot.own] as const,
  ];
  return {
    boxes: [],
    surfaces: visible(surfaces),
    lines: visible(lines),
    dots: [],
    labels: visible([...labels, ...notesAt<Tone>(notes, form.note.at, form.note.size, "text")]),
    areas: areasOf(form, moment),
    moving: {
      plates: [],
      surfaces: visible(over.surfaces),
      lines: visible(over.lines),
      labels: visible(over.labels),
    },
  };
}
