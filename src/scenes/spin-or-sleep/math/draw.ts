/** The picture of a moment, in one of the two forms. */
import {
  type Drawing,
  edgesOf,
  type Label,
  type Line,
  type Paint,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { hasStarted, mix, smooth, within } from "../../../math/motion";
import { cutOut } from "../../../math/outline";
import { areaOf, inMiddle, type NoteForm, noteLines, piece, pillsOf } from "../../../math/parts";
import { NOTE_IDS, NOTES, type Shot } from "./film";
import { type Form, xOf } from "./form";
import {
  adaOn,
  benOn,
  END,
  freeAt,
  LIMITS,
  LONGEST,
  lostIn,
  oneCpu,
  type Piece,
  SHORTEST,
  START,
  WAYS,
  type Way,
} from "./run";
import type { Tone } from "./tones";

export interface Moment {
  readonly shot: Shot;
  /** The time now. Nothing that Ben or the kernel does shows after it. */
  readonly now: number;
  /** The time that Ada still needs the lock. */
  readonly need: number;
}

/** The answers to the question. */
export const ANSWERS = ["Spin", "Sleep"] as const;
const BUTTONS = ["1 ms less", "1 ms more"] as const;
const TIMES = [0, 5, 10, 15] as const;

const NAMES: Readonly<Record<Way, string>> = {
  spin: "Ben spins",
  sleep: "Ben sleeps",
  both: "Spin 4 ms",
};
const ONE_WAYS = ["spin", "sleep"] as const;

const WORDS: Readonly<Record<Piece["does"], string>> = {
  lock: "lock",
  spins: "spins",
  on: "Ada",
  timer: "timer",
  sleep: "sleep",
  wake: "wake",
  music: "music",
};

/** One row: a CPU, and what happens on it. */
interface Row {
  readonly key: string;
  readonly y: number;
  readonly name: string;
  readonly small: string;
  readonly pieces: readonly Piece[];
  /** The time at which Ada lets go. */
  readonly free: number;
  /** The time at which the empty row starts. */
  readonly start: number;
  /** The time until which the pieces show. */
  readonly until: number;
  /** How much of the row shows, and of its pieces. */
  readonly strength: number;
  readonly tried: number;
  /** The number at the end of the row. `known` 0: a question mark is there instead. */
  readonly sum: {
    readonly ms: number;
    readonly small: string;
    readonly strength: number;
    readonly known: number;
  };
  /** True: no other row of its kind has a smaller number. */
  readonly best: boolean;
  /** With one CPU, a piece has the name of its person, because both are in one row. */
  readonly named: boolean;
}

const ms = (time: number): string => `${Math.round(time)} ms`;

/** First a place gets free, and then a new row shows there. */
const beforeOther = (strength: number): number => smooth(within(strength, 0, 0.5));

/** With two CPUs: the middle of the row of a way to wait. */
const heightOf = ({ two }: Form, { below }: Shot, way: Way): number =>
  way === "both" ? mix(two.spin, two.both, beforeOther(below)) : two[way];

/** All rows, with two CPUs and with one CPU. Only the rows of one kind show at rest. */
function rowsOf(form: Form, { shot, now, need }: Moment): readonly Row[] {
  const [two, one] = [afterOther(1 - shot.one), afterOther(shot.one)];
  const ways = WAYS.map((way) => ({ way, pieces: benOn(need, LIMITS[way]) }));
  const least = Math.min(...ways.map(({ pieces }) => lostIn(pieces, END)));
  const ones = ONE_WAYS.map((way) => ({ way, pieces: oneCpu(way) }));
  const soonest = Math.min(...ones.map(({ pieces }) => freeAt(pieces)));
  return [
    {
      key: "Ada",
      y: form.two.Ada,
      name: "Ada",
      small: "CPU 1",
      pieces: adaOn(need),
      free: need,
      start: START,
      until: now,
      strength: two,
      tried: shot.works,
      sum: { ms: need, small: "needed", strength: 1, known: shot.known },
      best: true,
      named: false,
    },
    ...ways.map(
      ({ way, pieces }): Row => ({
        key: way,
        y: heightOf(form, shot, way),
        name: NAMES[way],
        small: way === "both" ? "then sleep" : "CPU 2",
        pieces,
        free: need,
        start: 0,
        until: now,
        strength: two * afterOther(shot.rows[way]),
        tried: shot.tried,
        sum: { ms: lostIn(pieces, now), small: "lost", strength: shot.sums, known: 1 },
        best: Math.round(lostIn(pieces, END)) === Math.round(least),
        named: false,
      }),
    ),
    ...ones.map(
      ({ way, pieces }): Row => ({
        key: `one ${way}`,
        y: form.one[way],
        name: NAMES[way],
        small: "one CPU",
        pieces,
        free: freeAt(pieces),
        start: START,
        until: now,
        strength: one * afterOther(shot.rows[way]),
        tried: shot.tried,
        sum: { ms: freeAt(pieces), small: "until unlock", strength: shot.sums, known: 1 },
        best: freeAt(pieces) === soonest,
        named: true,
      }),
    ),
  ];
}

interface Look {
  readonly tone: Tone;
  readonly light: number;
  readonly ink: Tone;
}
/** The person with the lock is bright. To wait, and to work without the lock, is quiet. */
function lookOf({ who, does }: Piece): Look {
  switch (who) {
    case "kernel":
      return { tone: "kernel", light: 1, ink: "dark" };
    case "music":
      return { tone: "music", light: 1, ink: "text" };
    default:
      return does === "lock"
        ? { tone: who, light: 1, ink: "dark" }
        : { tone: who, light: 0, ink: "text" };
  }
}

const wordsOf = ({ who, does }: Piece, named: boolean): string =>
  !named || who === "kernel" ? WORDS[does] : does === "spins" ? "Ben spins" : who;

interface Parts {
  readonly surfaces: readonly Surface<Tone>[];
  readonly labels: readonly Label<Tone>[];
}

/** The pieces of a row, up to the time now. */
function piecesIn(form: Form, row: Row): Parts {
  const { key, y, until, named } = row;
  const strength = row.strength * row.tried;
  const parts = row.pieces
    .filter(({ from }) => hasStarted(from, until))
    .map((own, i, all) => {
      // With one CPU, Ada works two times, and so does the timer.
      const again = all.slice(0, i).filter(({ does }) => does === own.does).length;
      const name = `${key} ${own.does} ${again}`;
      const [left, right] = [xOf(form, own.from), xOf(form, own.to)];
      const whole = piece(left, right, y, form.thickness, form.radius);
      const end = Math.min(right, xOf(form, until));
      const { tone, light, ink } = lookOf(own);
      const text = inMiddle<Tone>(
        `${name} word`,
        [(left + end) / 2, y],
        wordsOf(own, named),
        ink,
        form.wordSize,
      );
      const [first, last] = edgesOf(text);
      const surface: Surface<Tone> = {
        key: name,
        outline: cutOut(whole, left, end),
        whole,
        tone,
        light,
        strength,
      };
      return {
        surface,
        label: {
          ...text,
          strength: strength * smooth(within(end - left - (last - first), 0.2, 0.9)),
        },
      };
    });
  return { surfaces: parts.map(({ surface }) => surface), labels: parts.map(({ label }) => label) };
}

/** The empty row. In the row of Ada, the time that Ada needs is there from the start. */
function groundOf(
  form: Form,
  { key, y, start, strength, pieces, sum }: Row,
): readonly Surface<Tone>[] {
  const bar = (
    name: string,
    from: number,
    to: number,
    tone: Tone,
    shown: number,
  ): Surface<Tone> => ({
    key: `${key} ${name}`,
    outline: piece(xOf(form, from), xOf(form, to), y, form.thickness, form.radius),
    tone,
    light: 0,
    strength: shown,
  });
  return [
    bar("ground", start, END, "empty", strength),
    ...(key === "Ada"
      ? pieces.map(({ from, to }) => bar("needs", from, to, "Ada", strength * sum.known))
      : []),
  ];
}

/** The name at the left of a row, and its number at the right. */
function headsOf(form: Form, best: number, row: Row): readonly Label<Tone>[] {
  const { key, y, strength, sum } = row;
  const { name, small } = form.head;
  const [first, second] = [y + form.nameDown, y + form.smallDown];
  const text = (
    part: string,
    x: number,
    line: number,
    words: string,
    tone: Paint<Tone>,
    size: number,
    anchor: "start" | "end",
    strong: number,
  ) =>
    typeset<Tone>(`${key} ${part}`, [x, line], words, tone, size === small ? "note" : "value", {
      size,
      anchor,
      strength: strong,
    });
  const left = text("name", -form.half, first, row.name, "text", name, "start", strength);
  const shown = strength * sum.strength;
  const paint: Paint<Tone> = { from: "text", to: row.best ? "text" : "muted", k: best };
  const right = text(
    "sum",
    form.sum,
    first,
    ms(sum.ms),
    paint,
    name,
    "end",
    shown * afterOther(sum.known),
  );
  const unknown = shown * afterOther(1 - sum.known);
  const [afterName, beforeSum] = form.inOneLine
    ? [edgesOf(left)[1] + 1.6, edgesOf(right)[0] - 1.4]
    : [-form.half, form.sum];
  return [
    left,
    text("small", afterName, second, row.small, "muted", small, "start", strength),
    right,
    text("unknown", form.sum, first, "? ms", "text", name, "end", unknown),
    text("sum small", beforeSum, second, sum.small, "muted", small, "end", shown),
  ];
}

/**
 * An upright line in a row at the time when Ada lets go. If a word of a piece is there, only the
 * two ends of the line show. In the row of Ada, only the lower end shows.
 */
function linesOf(
  form: Form,
  { now }: Moment,
  { key, y, free, strength, tried }: Row,
  words: readonly Label<Tone>[],
): readonly Line<Tone>[] {
  const x = xOf(form, free);
  const half = form.thickness / 2;
  const [top, bottom] = [y - half - form.out, y + half + form.out];
  const grown = mix(top, bottom, smooth(within(now, free - 0.5, free)));
  const line = (part: string, from: number, to: number, shown: number): Line<Tone> => ({
    key: `free ${key} ${part}`,
    points: [
      [x, from],
      [x, Math.max(from, Math.min(to, grown))],
    ],
    width: 0.45,
    tone: "text",
    strength: strength * tried * shown,
  });
  const lower = line("bottom", y + half, bottom, 1);
  if (key === "Ada") {
    return [lower];
  }
  const beside = words.map((word) => {
    const [first, last] = edgesOf(word);
    return 1 - (word.strength ?? 1) * (1 - smooth(within(Math.max(first - x, x - last), 0, 0.4)));
  });
  return [
    line("top", top, y - half, 1),
    line("middle", y - half, y + half, Math.min(1, ...beside)),
    lower,
  ];
}

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const { shot, need } = moment;
  const rows = rowsOf(form, moment);
  const pieces = rows.map((row) => piecesIn(form, row));

  const answers = pillsOf<Tone>(form.pills, "start", ANSWERS, afterOther(shot.start), {
    on: "dark",
    off: "text",
  });
  const buttons = pillsOf<Tone>(form.pills, "button", BUTTONS, afterOther(shot.free), {
    on: "dark",
    off: "text",
  });
  const nextNeed = (i: number): number => need + (i === 0 ? -1 : 1);
  const canGo = (i: number): boolean => nextNeed(i) >= SHORTEST && nextNeed(i) <= LONGEST;
  const [side, height] = form.beside;
  const besidePills: NoteForm = { half: -side, note: { ...form.note, y: height } };

  // The numbers of the time are below the lowest row.
  const room = (way: Way): number => beforeOther(shot.rows[way]);
  const lowest = [
    Math.max(...WAYS.map((way) => mix(form.two.Ada, heightOf(form, shot, way), room(way)))),
    Math.max(...ONE_WAYS.map((way) => mix(form.one.spin, form.one[way], room(way)))),
  ];
  const times = ([afterOther(1 - shot.one), afterOther(shot.one)] as const).flatMap(
    (strength, one) =>
      TIMES.map((time) =>
        typeset<Tone>(
          `time ${time} ${one}`,
          [xOf(form, time), (lowest[one] ?? 0) + form.timesDown],
          time === 0 ? "0" : ms(time),
          "muted",
          "note",
          { size: form.timeSize, strength },
        ),
      ),
  );

  return {
    boxes: [],
    surfaces: visible([
      ...rows.flatMap((row) => groundOf(form, row)),
      ...pieces.flatMap(({ surfaces }) => surfaces),
      ...[...answers, ...buttons].map(
        ({ key, i, outline, strength }): Surface<Tone> => ({
          key,
          outline,
          tone: key.startsWith("start") || canGo(i) ? "button" : "empty",
          light: 1,
          strength,
        }),
      ),
    ]),
    lines: visible(rows.flatMap((row, i) => linesOf(form, moment, row, pieces[i]?.labels ?? []))),
    dots: [],
    labels: visible([
      ...rows.flatMap((row) => headsOf(form, shot.best, row)),
      ...times,
      ...pieces.flatMap(({ labels }) => labels),
      ...[...answers, ...buttons].map(({ text }) => text),
      ...NOTE_IDS.flatMap((id) =>
        noteLines<Tone>(
          `note ${id}`,
          id === "own" ? besidePills : form,
          NOTES[id],
          "text",
          afterOther(shot.notes[id]),
        ),
      ),
    ]),
    areas: [
      ...(shot.start === 1 ? answers.map((pill) => areaOf(pill, { start: pill.i + 1 })) : []),
      ...(shot.free === 1
        ? buttons
            .filter(({ i }) => canGo(i))
            .map((pill) => areaOf(pill, { need: nextNeed(pill.i) }))
        : []),
    ],
  };
}
