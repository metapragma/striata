/** The picture of a shot, in one of the two forms. */
import {
  type Area,
  type Drawing,
  edgesOf,
  type Label,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { mix, within } from "../../../math/motion";
import { roundedBox } from "../../../math/outline";
import { areaOf, HALF, HALF_WORD, noteLines, type Pill, piece, pillsOf } from "../../../math/parts";
import {
  ACTIONS,
  AT_START,
  COLUMNS,
  CPUS,
  countersAfter,
  FIRST_WRITE,
  type Moment,
  run,
  type Step,
  slotsOf,
  TURNS,
  withStep,
} from "./copies";
import { NOTE_IDS, NOTES, type Shot } from "./film";
import type { Form } from "./form";
import type { Tone } from "./tones";

/** The answers to the question: how many trips. */
export const ANSWERS = ["2", "4", "8"] as const;
export const BUTTONS = ACTIONS.map(
  ({ cpu, writes }) => `${CPUS[cpu] ?? ""} ${writes ? "writes" : "reads"}`,
);

const COLUMN = Array.from({ length: COLUMNS }, (_, k) => k);
/** A column comes with its step. The first one is always there: before the first step, it has no copy. */
const cameWith = (done: number, k: number): number => within(done, k, k + 1);
const isThere = (done: number, k: number): number => (k === 0 ? 1 : cameWith(done, k));

/** The top and the bottom of the row of a CPU. With two CPUs, the third row is flat, at the bottom. */
function rowOf({ top, bottom, gap }: Form, cpu: number, pair: number): readonly [number, number] {
  // Two rows have more space between them, because each of them can have two parts.
  const wide = 2.5 * gap;
  const height = mix((bottom - top - 2 * gap) / 3, (bottom - top - wide) / 2, pair);
  const from = Math.min(bottom, top + cpu * (height + mix(gap, wide, pair)));
  return [from, Math.min(bottom, from + height)];
}
/** What an outline needs, and the middle of it for a text. */
interface Cell {
  readonly outline: readonly Place[];
  readonly middle: Place;
}
/** The place for the copy of a CPU after a step. */
function cellOf(form: Form, cpu: number, k: number, pair: number): Cell {
  const [top, bottom] = rowOf(form, cpu, pair);
  const left = form.first + k * form.next;
  const [x, y] = [left + form.width / 2, (top + bottom) / 2];
  return { outline: piece(left, left + form.width, y, bottom - top, form.radius), middle: [x, y] };
}
/** The upper half of a cell (0) or its lower half (1). If they are apart, each half is a piece of its own. */
function halfOf(form: Form, cpu: number, k: number, half: number, apart: number): Cell {
  const [top, bottom] = rowOf(form, cpu, 1);
  const height = (bottom - top - 0.8 * form.gap * apart) / 2;
  const x = form.first + k * form.next + form.width / 2;
  const y = half === 0 ? top + height / 2 : bottom - height / 2;
  const [outer, inner] = [form.radius, form.radius * apart];
  const corners =
    half === 0 ? ([outer, outer, inner, inner] as const) : ([inner, inner, outer, outer] as const);
  return { outline: roundedBox([x, y], [form.width, height], corners), middle: [x, y] };
}

interface Copy {
  readonly key: string;
  readonly cell: Cell;
  readonly tone: "writer" | "reader";
  /** 1: this CPU works with it now. */
  readonly light: number;
  readonly words: string;
  readonly size: number;
  readonly strength: number;
}
const drawCopy = ({ key, cell, tone, light, words, size, strength }: Copy) => ({
  surface: { key, outline: cell.outline, tone, light, strength } satisfies Surface<Tone>,
  // One number can go away while another one comes at the same place.
  text: typeset<Tone>(
    `${key} number`,
    [cell.middle[0], cell.middle[1] + HALF_WORD * size],
    words,
    { from: "text", to: "dark", k: light },
    "note",
    { size, strength: afterOther(strength) },
  ),
});

/**
 * The copies of one number. The story stops two times at the first write: as if the other copies could
 * stay, and then when they are gone and the number is not changed yet.
 */
function copiesOf(form: Form, { done, old, theirs, early }: Shot, moments: readonly Moment[]) {
  return moments.flatMap(({ holders, writer, cpu, value }, k) => {
    const came = cameWith(done, k);
    const isFirst = k === FIRST_WRITE;
    const copies = holders.map((holder) =>
      drawCopy({
        key: `copy ${holder} ${k}`,
        cell: cellOf(form, holder, k, 0),
        tone: writer === holder ? "writer" : "reader",
        light: Number(holder === cpu) * (isFirst ? 1 - theirs : 1),
        words: `${value}`,
        size: form.number,
        strength: isFirst ? came * (1 - early) : came,
      }),
    );
    if (!isFirst || (old === 0 && early === 0)) {
      return copies;
    }
    const before = CPUS.map((_, holder) =>
      drawCopy({
        key: `before ${holder} ${k}`,
        cell: cellOf(form, holder, k, 0),
        tone: "reader",
        light: holder === cpu ? 1 : theirs,
        words: `${AT_START}`,
        size: form.number,
        // In the question "What if", all copies come together.
        strength: holder === cpu ? early : Math.min(came, old),
      }),
    );
    return [...copies, ...before];
  });
}

/** The copies of the two counters: x lies above, and y below. */
function countersOf(form: Form, { done, apart }: Shot) {
  return TURNS.flatMap(({ cpu }, k) => {
    const counters = countersAfter(k + 1);
    return [0, 1].flatMap((holder) =>
      counters.map((count, i) => {
        // In one piece, only the last writer has a copy. Apart, each CPU keeps its own counter.
        const together = Number(holder === cpu);
        const alone = Number(holder === i && count > 0);
        return drawCopy({
          key: `${i === 0 ? "x" : "y"} ${holder} ${k}`,
          cell: halfOf(form, holder, k, i, apart),
          tone: "writer",
          light: Number(holder === cpu && i === cpu),
          words: `${i === 0 ? "x" : "y"} ${count}`,
          size: form.counter,
          strength: cameWith(done, k) * mix(together, alone, apart),
        });
      }),
    );
  });
}

/** The word "trip" below each step that needs one, and the number of these words. */
function tripsIn(form: Form, shot: Shot, moments: readonly Moment[]): readonly Label<Tone>[] {
  const { done, old, pair, apart, unknown, answer } = shot;
  const { y, size, small } = form.trips;
  const isPair = pair > 0.5;
  // How much of the trip shows. Apart, only the first write of each CPU needs one. The story stops at its
  // first write before the trip: "What if" there was none.
  const tripAt = (k: number): number => {
    const came = cameWith(done, k);
    if (isPair) {
      return came * afterOther(mix(1, Number(k < 2), apart));
    }
    return Number(moments[k]?.trip ?? false) * (k === FIRST_WRITE ? came - old : came);
  };
  const shown = COLUMN.filter((k) => tripAt(k) >= 0.5).length;
  const words = COLUMN.map((k) =>
    typeset<Tone>(
      `trip ${k}`,
      [form.first + k * form.next + form.width / 2, y],
      "trip",
      "muted",
      "note",
      { size: small, strength: afterOther(tripAt(k)) * (1 - unknown) },
    ),
  );
  const number = typeset<Tone>(
    "trips",
    [form.name.at, y],
    unknown > 0.5 ? "?" : `${shown}`,
    // The number counts up to the answer. It gets the color of the answer when it is there.
    { from: "text", to: "answer", k: within(answer, 0.95, 1) },
    "count",
    { size, anchor: "start", strength: within(done, 0, 1) },
  );
  return [number, ...words];
}

/** The answers of the question, and in the last step a button for each thing that a CPU can do. */
function pillsIn(form: Form, shot: Shot) {
  const inPills = { on: "dark", off: "text" } as const;
  const free = afterOther(shot.free);
  const answers = pillsOf<Tone>(form.pills, "ask", ANSWERS, afterOther(shot.ask), inPills);
  const reads = pillsOf<Tone>(form.pills, "reads", BUTTONS.slice(0, CPUS.length), free, inPills);
  const [at, y] = form.pills.at;
  const end = Math.max(...reads.map(({ text }) => edgesOf(text)[1]));
  const writesAt: Place =
    form.writes === null ? [end + 2.4 * form.pills.room, y] : [at, form.writes];
  const writes = pillsOf<Tone>(
    { ...form.pills, at: writesAt },
    "writes",
    BUTTONS.slice(CPUS.length),
    free,
    inPills,
  );
  return { answers, buttons: [...reads, ...writes] };
}

/** `steps`: what the CPUs do with the one number. */
export function draw(form: Form, shot: Shot, steps: readonly Step[]): Drawing<Tone> {
  const { pair, apart, done, ask, free } = shot;
  const moments = run(steps);
  const empty = (key: string, { outline }: Cell, strength: number): Surface<Tone> => ({
    key,
    outline,
    tone: "empty",
    light: 1,
    strength,
  });
  const rows = CPUS.flatMap((_, cpu) =>
    COLUMN.flatMap((k) => {
      const there = isThere(done, k) * (cpu === 2 ? 1 - pair : 1);
      const halves = [0, 1].map((half) =>
        empty(`cell ${cpu} ${k} ${half}`, halfOf(form, cpu, k, half, apart), there * apart),
      );
      return [
        empty(`cell ${cpu} ${k}`, cellOf(form, cpu, k, pair), there * (1 - apart)),
        ...(cpu < 2 ? halves : []),
      ];
    }),
  );
  const names = CPUS.map((name, cpu) => {
    const [top, bottom] = rowOf(form, cpu, pair);
    const { at, size } = form.name;
    return typeset<Tone>(
      `CPU ${name}`,
      [at, (top + bottom) / 2 + HALF * size],
      name,
      "text",
      "name",
      { size, anchor: "start", strength: cpu === 2 ? 1 - within(pair, 0, 0.5) : 1 },
    );
  });
  const copies = pair === 1 ? countersOf(form, shot) : copiesOf(form, shot, moments);
  const { answers, buttons } = pillsIn(form, shot);
  const pills: readonly Pill<Tone>[] = [...answers, ...buttons];
  return {
    boxes: [],
    surfaces: visible([
      ...rows,
      ...copies.map(({ surface }) => surface),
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
    lines: [],
    dots: [],
    labels: visible([
      ...names,
      ...copies.map(({ text }) => text),
      ...tripsIn(form, shot, moments),
      ...pills.map(({ text }) => text),
      ...NOTE_IDS.flatMap((id) =>
        noteLines<Tone>(`note ${id}`, form, NOTES[id], "text", afterOther(shot.notes[id])),
      ),
    ]),
    areas: areasOf({ ask, free }, steps, answers, buttons),
  };
}

function areasOf(
  { ask, free }: Pick<Shot, "ask" | "free">,
  steps: readonly Step[],
  answers: readonly Pill<Tone>[],
  buttons: readonly Pill<Tone>[],
): readonly Area[] {
  if (ask === 1) {
    return answers.map((pill) => areaOf(pill, { value: pill.i + 1 }));
  }
  if (free === 1) {
    return buttons.flatMap((pill, i) => {
      const action = ACTIONS[i];
      return action === undefined ? [] : [areaOf(pill, slotsOf(withStep(steps, action)))];
    });
  }
  return [];
}
