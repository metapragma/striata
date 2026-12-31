/** The picture of a moment, in one of the two forms. */
import {
  type Area,
  type Drawing,
  edgesOf,
  inkOn,
  type Label,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { mix, smooth, within } from "../../../math/motion";
import { cutOut } from "../../../math/outline";
import { areaOf, inMiddle, type NoteForm, noteLines, piece, pillsOf } from "../../../math/parts";
import { NOTE_IDS, NOTES, type Shot } from "./film";
import { type Form, xOf, yOf } from "./form";
import {
  averageOf,
  END,
  type Job,
  movedUp,
  type Order,
  type Piece,
  placeOf,
  type Row,
  timeOf,
  WORK,
} from "./run";
import type { Tone } from "./tones";

type Text = Label<Tone>;

export interface Moment {
  readonly shot: Shot;
  /** The rows of the run. During a swap: the rows before it and after it, and the part of the way. */
  readonly before: readonly Row[];
  readonly after: readonly Row[];
  readonly swapped: number;
  /** The minute now. What comes after it does not show. */
  readonly now: number;
  /** The choice of the person: the order, and if the jobs take turns. */
  readonly order: Order;
  readonly turns: boolean;
}

export const NAMES: Readonly<Record<Job, string>> = {
  video: "Video",
  photo: "Photo",
  mail: "Mail",
};
/** The answers to the question. */
export const ANSWERS = ["The video", "The photo"] as const;
/** The minutes below the rows. */
const TIMES = [0, 3, 6, 9, 12] as const;
/** A job comes in, and a number comes in, in this part of a minute. */
const SOON = 0.3;
/** 1 as soon as it is this minute. */
const isAt = (now: number, minute: number): number => smooth(within(now, minute - SOON, minute));
/** Between the words and the end of their piece. */
const EDGE = 0.8;

/** A number of minutes, in words. With turns, an average can have a third. */
export const inWords = (minutes: number): string => String(Math.round(minutes * 10) / 10);

/** How much of the words shows while another part goes over them, from 0 to 1 on its way: nothing in the middle. */
const besidePassing = (way: number): number => afterOther(Math.abs(1 - 2 * way));

/** A piece of a row, on its way through a swap. */
interface Block extends Piece {
  readonly key: string;
  /** Its length when it is at rest. */
  readonly length: number;
  /** 0 while a shorter block goes over it to its other side. Then its words do not show. */
  readonly free: number;
}

/** The pieces of a row, with a name for each of them. */
function blocksOf(row: Row | undefined): readonly Block[] {
  return (row?.pieces ?? []).map((own, i, all) => {
    const n = all.slice(0, i).filter(({ runner }) => runner === own.runner).length;
    return { ...own, key: `${row?.job} ${own.runner} ${n}`, length: own.to - own.from, free: 1 };
  });
}

/**
 * The pieces of a row between two orders. A wait that is gone gets shorter until nothing is
 * left, directly before the own work. A new wait gets longer at its place.
 */
function blocksBetween(
  before: Row | undefined,
  after: Row | undefined,
  k: number,
): readonly Block[] {
  const [old, next] = [blocksOf(before), blocksOf(after)];
  if (k === 0 || k === 1) {
    return k === 0 ? old : next;
  }
  const ownIn = (blocks: readonly Block[]) => blocks.at(-1)?.from ?? 0;
  const placeIn = (blocks: readonly Block[], key: string) =>
    blocks.findIndex((one) => one.key === key);
  /** True if a shorter block is on one side of this block before the swap, and on the other side after it. */
  const isCrossed = ({ key, length }: Block): boolean =>
    old.some(
      (one) =>
        one.length < length &&
        placeIn(next, one.key) >= 0 &&
        placeIn(old, one.key) > placeIn(old, key) !== placeIn(next, one.key) > placeIn(next, key),
    );
  return [
    ...old.map((one) => {
      const to = next.find(({ key }) => key === one.key);
      const end = to ?? { from: ownIn(next), to: ownIn(next) };
      return {
        ...one,
        from: mix(one.from, end.from, k),
        to: mix(one.to, end.to, k),
        free: to !== undefined && isCrossed(one) ? besidePassing(k) : 1,
      };
    }),
    ...next
      .filter(({ key }) => !old.some((one) => one.key === key))
      .map((one) => ({ ...one, to: mix(one.from, one.to, k) })),
  ];
}

/** The parts of one row. */
interface RowParts {
  readonly surfaces: readonly Surface<Tone>[];
  readonly labels: readonly Text[];
}

function rowParts(form: Form, moment: Moment, job: Job, y: number): RowParts {
  const { shot, before, after, swapped, now } = moment;
  const [old, next] = [before, after].map((rows) => rows.find((row) => row.job === job));
  if (old === undefined || next === undefined) {
    return { surfaces: [], labels: [] };
  }
  const x = (time: number): number => xOf(form, time);
  // A job that comes late is not there before.
  const strength = shot.seen * isThere(old, now);
  const lightOf = (runner: Job): number => shot.row[job] * shot.runner[runner];

  const blocks = blocksBetween(old, next, swapped).filter(({ from }) => from < now);
  // The work that is left stands directly behind the time now.
  const done = blocks
    .filter(({ runner }) => runner === job)
    .reduce((sum, { from, to }) => sum + Math.min(to, now) - from, 0);
  const left = swapped === 0 && shot.known > 0 ? WORK[job] - done : 0;
  const start = Math.max(now, old.from);

  const outlineOf = (from: number, to: number) =>
    piece(x(from), x(to), y, form.thickness, form.radius);
  const surfaces = [
    {
      key: `row ${job}`,
      outline: outlineOf(old.from, END),
      tone: "empty" as const,
      light: 0,
      strength,
    },
    ...(left > 0
      ? [
          {
            key: `left ${job}`,
            outline: outlineOf(start, start + left),
            tone: "work" as const,
            light: 0,
            strength: strength * shot.known,
          },
        ]
      : []),
    ...blocks.map(({ key, runner, from, to }) => {
      const whole = outlineOf(from, to);
      return {
        key,
        outline: cutOut(whole, x(from), x(now)),
        whole,
        tone: runner === job ? ("work" as const) : ("wait" as const),
        light: lightOf(runner),
        strength,
      };
    }),
  ].filter(({ outline }) => outline.length > 0);

  // The words in a piece: long ones if they have room, else only the number.
  const wordsIn = (
    key: string,
    one: Block,
    verb: string,
    minutes: number,
    tone: Tone,
    k: number,
  ) => {
    const middle: Place = [(x(one.from) + x(one.to)) / 2, y];
    const room = (minutes_: number) => x(minutes_) - x(0) - 2 * EDGE;
    const textOf = (words: string) => inMiddle<Tone>(key, middle, words, tone, form.pieceSize);
    const widthOf = (words: string) => {
      const [first, last] = edgesOf(textOf(words));
      return last - first;
    };
    const long = `${verb} ${inWords(minutes)}`;
    const words = widthOf(long) <= room(one.length) ? long : inWords(minutes);
    const fits = smooth(within(room(one.to - one.from), widthOf(words) - EDGE, widthOf(words)));
    return { ...textOf(words), strength: strength * fits * one.free * k };
  };
  const minutesLeft = left > 0 ? Math.max(1, Math.round(left)) : 0;
  const labels = [
    // With turns, many pieces have one minute. A number in each of them says nothing.
    ...blocks
      .filter(({ length }) => length > 1 || !before.some(hasTurns))
      .map((one) =>
        wordsIn(
          `${one.key} words`,
          one,
          one.runner === job ? "works" : "waits",
          one.length,
          inkOn(lightOf(one.runner)),
          isAt(now, one.to),
        ),
      ),
    ...(minutesLeft > 0
      ? [
          wordsIn(
            `left ${job} words`,
            { key: "", runner: job, from: start, to: start + left, length: left, free: 1 },
            now > 0 && done > 0 ? "left:" : "needs",
            minutesLeft,
            "text",
            shot.known,
          ),
        ]
      : []),
    ...timesOf(form, y, old, next, swapped, strength * isAt(now, old.to)),
  ];
  return { surfaces, labels };
}

/** 0 before a late job comes. */
const isThere = ({ from }: Row, now: number): number => (from === 0 ? 1 : isAt(now, from));

/** True if the job runs, stops and runs again: then the jobs take turns. */
const hasTurns = ({ pieces }: Row): boolean => pieces.length > 3;

/** The time of a job in the column at the right. During a swap, the old one goes and then the new one comes. */
function timesOf(
  form: Form,
  y: number,
  old: Row,
  next: Row,
  swapped: number,
  strength: number,
): readonly Text[] {
  const at = (row: Row, k: number) =>
    inMiddle<Tone>(
      `time ${row.job} ${timeOf(row)}`,
      [form.times[0], y],
      inWords(timeOf(row)),
      "text",
      form.timeSize,
      { strength: strength * k },
    );
  return timeOf(old) === timeOf(next)
    ? [at(old, 1)]
    : // Two rows are at the same height in the middle of a swap. Then their numbers are away.
      [at(old, afterOther(1 - 2 * swapped)), at(next, afterOther(2 * swapped - 1))];
}

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const { shot, before, after, swapped, now, order, turns } = moment;
  const placeIn = (rows: readonly Row[], job: Job) => rows.findIndex((row) => row.job === job);
  const rows = before.map((row, place) => {
    const { job } = row;
    const to = placeIn(after, job);
    const y = yOf(form, mix(place, to, swapped));
    const { surfaces, labels } = rowParts(form, moment, job, y);
    const name = inMiddle<Tone>(`name ${job}`, [-form.half, y], NAMES[job], "text", form.nameSize, {
      anchor: "start",
      // The name of the row that goes down makes room for the name that goes up.
      strength: shot.seen * isThere(row, now) * (to > place ? besidePassing(swapped) : 1),
    });
    const goesUp = swapped > 0 && swapped < 1 && to < place;
    return { job, place, goesUp, name, surfaces, labels };
  });
  const resting = rows.filter(({ goesUp }) => !goesUp);
  const rising = rows.filter(({ goesUp }) => goesUp);

  // In the last step, each name is a button. The first job cannot go up. A button belongs to its
  // place and not to its job, so it is still there after a press, and a second press goes back.
  const names = rows
    .filter(({ place }) => place > 0)
    .map(({ job, place, name }) => {
      const [left, right] = edgesOf(name);
      return {
        key: `up ${place}`,
        words: `${NAMES[job]}: one place up`,
        outline: piece(
          left - form.nameRoom,
          right + form.nameRoom,
          yOf(form, place),
          form.pills.height + 1,
          (form.pills.height + 1) / 2,
        ),
        set: { order: placeOf(movedUp(order, place)) },
      };
    });

  const allDone = isAt(now, Math.max(...before.map(({ to }) => to)));
  const [oldAverage, newAverage] = [before, after].map(averageOf);
  const averageAt = (value: number, k: number) =>
    typeset<Tone>(
      `average ${inWords(value)}`,
      form.average,
      `Average ${inWords(value)}`,
      "answer",
      "name",
      {
        size: form.averageSize,
        anchor: form.averageAnchor,
        strength: shot.average * allDone * k,
      },
    );
  const averages =
    oldAverage === newAverage
      ? [averageAt(oldAverage ?? 0, 1)]
      : [
          averageAt(oldAverage ?? 0, afterOther(1 - swapped)),
          averageAt(newAverage ?? 0, afterOther(swapped)),
        ];

  const inPills = { on: "dark", off: "text" } as const;
  const answers = pillsOf<Tone>(form.pills, "who", ANSWERS, afterOther(shot.who), inPills);
  const buttons = pillsOf<Tone>(
    form.pills,
    "button",
    ["Take turns"],
    afterOther(shot.free),
    inPills,
    () => turns,
  );
  const pills = [...answers, ...buttons];
  const [side, height] = form.beside;
  const besidePills: NoteForm = { half: -side, note: { ...form.note, y: height } };

  const firstDone = Math.min(...before.map(({ to }) => to));
  return {
    boxes: [],
    surfaces: visible([
      ...resting.flatMap(({ surfaces }) => surfaces),
      ...names.map(
        ({ key, outline }): Surface<Tone> => ({
          key,
          outline,
          tone: "button",
          light: 1,
          strength: afterOther(shot.free),
        }),
      ),
      ...pills.map(
        ({ key, outline, strength, on }): Surface<Tone> => ({
          key,
          outline,
          tone: on ? "chosen" : "button",
          light: 1,
          strength,
        }),
      ),
    ]),
    lines: [],
    dots: [],
    labels: visible([
      ...resting.flatMap(({ name, labels }) => [name, ...labels]),
      typeset<Tone>("times", form.times, "Done after", "muted", "note", {
        size: form.timesSize,
        strength: shot.seen * isAt(now, firstDone),
      }),
      ...TIMES.map((time) =>
        typeset<Tone>(
          `clock ${time}`,
          [xOf(form, time), form.clock],
          time === END ? `${time} min` : `${time}`,
          "muted",
          "note",
          { size: form.clockSize, anchor: time === 0 ? "start" : time === END ? "end" : "middle" },
        ),
      ),
      ...averages,
      ...pills.map(({ text }) => text),
      ...NOTE_IDS.flatMap((id) =>
        noteLines<Tone>(
          `note ${id}`,
          id === "goal" || id === "aim" ? besidePills : form,
          NOTES[id],
          "text",
          afterOther(shot.notes[id]),
        ),
      ),
    ]),
    areas: [
      ...(shot.who === 1 ? answers.map((pill) => areaOf(pill, { who: pill.i + 1 })) : []),
      ...(shot.free === 1
        ? [
            ...names.map(
              ({ key, words, outline, set }): Area => ({
                key,
                corners: outline,
                label: words,
                tabStop: true,
                set,
              }),
            ),
            ...buttons.map((pill) => areaOf(pill, { turns: pill.on ? 0 : 1 }, pill.on)),
          ]
        : []),
    ],
    moving: {
      plates: [],
      surfaces: visible(rising.flatMap(({ surfaces }) => surfaces)),
      lines: [],
      labels: visible(rising.flatMap(({ name, labels }) => [name, ...labels])),
    },
  };
}
