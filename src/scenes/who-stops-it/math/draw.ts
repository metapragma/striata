/** The picture of a moment, in one of the two forms. */
import {
  type Drawing,
  edgesOf,
  type Label,
  type Line,
  type Place,
  between as placeBetween,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { hasStarted, mix, smooth, within } from "../../../math/motion";
import { cutOut } from "../../../math/outline";
import { areaOf, HALF, inMiddle, noteLines, piece, pillsOf } from "../../../math/parts";
import { NOTE_IDS, NOTES, type Shot } from "./film";
import { type Form, placeOf } from "./form";
import {
  type Choice,
  END,
  endOf,
  HOLDERS,
  type Holder,
  KERNEL,
  longestAway,
  type Piece,
  PROGRAMS,
  piecesOf,
  type Rules,
} from "./run";
import type { Tone } from "./tones";

type Text = Label<Tone>;

export interface Moment {
  readonly shot: Shot;
  readonly rules: Rules;
  /** The time now. Nothing shows that is after it. */
  readonly now: number;
  readonly choice: Choice;
}

const NAMES: Readonly<Record<Holder, string>> = { kernel: "Kernel", music: "Music", game: "Game" };
/** The answers to the question. */
export const ANSWERS = ["The kernel", "The music", "Nobody"] as const;
/** What the person can change. The timer belongs to the kernel, and the loops to the programs. */
const BUTTONS = [
  { sets: "off", words: "Timer off", tone: "kernel" },
  { sets: "music", words: "Music loops", tone: "program" },
  { sets: "game", words: "Game loops", tone: "program" },
] as const satisfies readonly { sets: keyof Choice; words: string; tone: Tone }[];
/** The numbers of the time below the rows. */
const TIMES = [0, 10, 20, 30, 40] as const;
/** The CPU goes from one row to the next one in this time after the end of a piece. */
const JUMP = 0.5;
/** A piece without an end goes this far behind the end of its row, before the row cuts it. */
const BEYOND = 10;
/** The space beside a word that stands on a line. */
const EDGE = 1.2;

/** The time that a program keeps the CPU, in words. */
export const lengthOf = ({ from, to }: Piece): string =>
  to === Number.POSITIVE_INFINITY ? "no end" : `${to - from} ms`;

/** Words in the row of the kernel, while the kernel is away. */
interface Words {
  readonly key: string;
  readonly text: string;
  readonly tone: Tone;
  readonly strength: number;
}

/** The line of the timer, from its start to now. It opens for the words in its middle. */
function timerLine(
  form: Form,
  key: string,
  [start, end]: readonly [start: number, end: number],
  strength: number,
  inside: Text | null,
): readonly Line<Tone>[] {
  const y = form.row.kernel;
  const line = (side: string, from: number, to: number): Line<Tone>[] =>
    to > from
      ? [
          {
            key: `${key} ${side}`,
            points: [
              [from, y],
              [to, y],
            ],
            width: form.away.line,
            tone: "answer",
            strength,
          },
        ]
      : [];
  if (inside === null) {
    return line("left", start, end);
  }
  const middle = (start + end) / 2;
  const [left, right] = edgesOf(inside);
  const open = ((right - left) / 2 + EDGE) * inside.strength;
  return [...line("left", start, middle - open), ...line("right", middle + open, end)];
}

export function draw(form: Form, { shot, rules, now, choice }: Moment): Drawing<Tone> {
  const { ends, row, thickness, radius } = form;
  const pieces = piecesOf(rules).filter(({ from }) => hasStarted(from, now));
  const x = (time: number): number => placeOf(form, time);
  const showOf = (holder: Holder): number => (holder === "kernel" ? shot.kernel : 1);

  const parts = pieces.map(({ holder, from, to }): Surface<Tone> => {
    const whole = piece(x(from), Math.min(x(to), ends[1] + BEYOND), row[holder], thickness, radius);
    return {
      key: `${holder} ${from}`,
      outline: cutOut(whole, x(from), x(now)),
      whole,
      tone: holder === "kernel" ? "kernel" : "program",
      light: shot.light[holder],
      strength: shot.past * showOf(holder),
    };
  });

  // Each handover: the CPU goes from one row to another row.
  const jumps = pieces.slice(1).flatMap(({ holder, from, cause }, i) => {
    const before = pieces[i];
    const way = smooth(within(now, from, from + JUMP));
    return before === undefined ? [] : [{ from, cause, before: before.holder, holder, way }];
  });
  const links = jumps.map(({ from, before, holder, way }): Line<Tone> => {
    const [start, end] = row[before] < row[holder] ? [before, holder] : [holder, before];
    const [top, bottom] = [row[start] + thickness / 2, row[end] - thickness / 2];
    const goesDown = start === before;
    return {
      key: `link ${from}`,
      points: [
        [x(from), goesDown ? top : bottom],
        [x(from), goesDown ? mix(top, bottom, way) : mix(bottom, top, way)],
      ],
      width: 0.4,
      tone: "text",
      strength: shot.past,
    };
  });

  // What brought the kernel back.
  const causes = jumps.flatMap(({ from, cause, way }): Text[] =>
    cause === null
      ? []
      : [
          typeset<Tone>(
            `cause ${from}`,
            [x(from), form.cause],
            cause,
            cause === "timer" ? "answer" : "text",
            "value",
            { size: form.causeSize, strength: shot.past * way, anchor: "middle" },
          ),
        ],
  );
  const rings = jumps
    .filter(({ cause }) => cause === "timer")
    .map(({ from, way }): Line<Tone> => {
      const [top, bottom] = [row.kernel - thickness / 2 - 1.6, row.game + thickness / 2 + 1.6];
      return {
        key: `ring ${from}`,
        points: [
          [x(from), top],
          [x(from), mix(top, bottom, way)],
        ],
        width: form.line,
        tone: "answer",
        strength: shot.past,
      };
    });

  // The CPU itself: a dot at the end of the last piece.
  const last = jumps.at(-1);
  const height =
    last === undefined ? row.kernel : mix(row[last.before], row[last.holder], last.way);
  const moves = shot.past * smooth(within(now, 0, 0.5)) * smooth(within(END - now, 0, 0.5));
  const cpuName = inMiddle<Tone>("cpu", [x(now) + 2.4, height], "CPU", "text", form.head.size, {
    anchor: "start",
  });
  const room = smooth(within(ends[1] - edgesOf(cpuName)[1], 0, 3));

  // In the row of the kernel: the times in which the kernel is away. If there is a timer, its line
  // grows in this time. The longest time has its length as words, when it is over.
  const long = longestAway(piecesOf(rules));
  const hasTimer = rules.timer !== null;
  const away = pieces
    .filter(({ holder }) => holder !== "kernel")
    .map((own) => {
      const { from, to } = own;
      const [start, end] = [x(from), x(Math.min(to, now))];
      const wordsAt = (
        at: number,
        anchor: "start" | "middle",
        { key, text, tone, strength }: Words,
      ) => inMiddle<Tone>(key, [at, row.kernel], text, tone, form.away.size, { anchor, strength });

      const isLong = from === long.from && Math.min(to, END) <= now;
      const howLong = isLong ? shot.past * afterOther(shot.long) : 0;
      const length =
        howLong > 0
          ? wordsAt((start + end) / 2, "middle", {
              key: "how long",
              text: lengthOf(own),
              tone: "text",
              strength: howLong,
            })
          : null;
      const notNow = now < to ? shot.past * afterOther(shot.away) : 0;
      // The name of the timer comes when the CPU has left the row of the kernel. It goes with the
      // end of the line, as the word "CPU" goes with its dot.
      const runs = hasTimer
        ? moves *
          smooth(within(now, from + JUMP, from + 2 * JUMP)) *
          smooth(within(to - now, 0, JUMP))
        : 0;
      const timer = wordsAt(end + EDGE, "start", {
        key: "timer",
        text: "timer",
        tone: "answer",
        strength: runs,
      });
      const timerRoom = smooth(within(ends[1] - edgesOf(timer)[1], 0, 3));
      return {
        lines: hasTimer ? timerLine(form, `timer ${from}`, [start, end], shot.past, length) : [],
        texts: [
          ...(length === null ? [] : [length]),
          ...(notNow > 0
            ? [
                wordsAt(start + 2 * EDGE, "start", {
                  key: "away",
                  text: "does not run",
                  tone: "text",
                  strength: notNow,
                }),
              ]
            : []),
          { ...timer, strength: runs * timerRoom },
        ],
      };
    });

  // A program that made an error does not run again.
  const ended = PROGRAMS.flatMap((program): Text[] => {
    const at = endOf(pieces, program);
    return at === null
      ? []
      : [
          inMiddle<Tone>(
            "ended",
            [x(at) + 2 * EDGE, row[program]],
            "ended",
            "text",
            form.away.size,
            {
              anchor: "start",
              strength: shot.past * smooth(within(now, at + KERNEL, at + KERNEL + 1)),
            },
          ),
        ];
  });

  const inPills = { on: "dark", off: "text" } as const;
  const answers = pillsOf<Tone>(form.pills, "who", ANSWERS, afterOther(shot.who), inPills);
  const buttons = pillsOf<Tone>(
    form.pills,
    "button",
    BUTTONS.map(({ words }) => words),
    shot.buttons,
    inPills,
    (i) => choice[BUTTONS[i]?.sets ?? "off"],
  );
  // The note that stands beside the answers makes room for them, and then they come.
  const aside = smooth(within(shot.who, 0, 0.5));
  const noteAt = ([left, y]: Place, line = form.note.line): Form => ({
    ...form,
    half: -left,
    note: { ...form.note, y, line },
  });
  const formOfNote = {
    none: noteAt(placeBetween([-form.half, form.note.y], form.beside, aside)),
    most: noteAt(form.besideButtons.at, form.besideButtons.line),
  };
  const notes = NOTE_IDS.flatMap((id) =>
    noteLines<Tone>(
      `note ${id}`,
      id === "none" || id === "most" ? formOfNote[id] : form,
      NOTES[id],
      "text",
      afterOther(shot.notes[id]),
    ),
  );

  return {
    boxes: [],
    surfaces: visible([
      ...HOLDERS.map(
        (holder): Surface<Tone> => ({
          key: `row ${holder}`,
          outline: piece(ends[0], ends[1], row[holder], thickness, radius),
          tone: "empty",
          light: 0,
          strength: showOf(holder),
        }),
      ),
      ...parts,
      ...[...answers, ...buttons].map(
        ({ key, outline, strength, on, i }): Surface<Tone> => ({
          key,
          outline,
          tone: on ? (BUTTONS[i]?.tone ?? "button") : "button",
          light: 1,
          strength,
        }),
      ),
    ]),
    lines: visible([...away.flatMap(({ lines }) => lines), ...links, ...rings]),
    dots: visible([
      { key: "cpu", at: [x(now), height], radius: form.head.radius, tone: "text", strength: moves },
    ]),
    labels: visible([
      ...HOLDERS.map((holder) =>
        typeset<Tone>(
          holder,
          [-form.half, row[holder] + HALF * form.nameSize],
          NAMES[holder],
          "text",
          "name",
          { anchor: "start", size: form.nameSize, strength: showOf(holder) },
        ),
      ),
      ...TIMES.map((time) =>
        typeset<Tone>(
          `time ${time}`,
          [x(time), form.clock],
          time === 0 ? "0" : `${time} ms`,
          "muted",
          "note",
          { size: form.clockSize, anchor: time === 0 ? "start" : "middle" },
        ),
      ),
      ...causes,
      { ...cpuName, strength: moves * room },
      ...away.flatMap(({ texts }) => texts),
      ...ended,
      ...[...answers, ...buttons].map(({ text }) => text),
      ...notes,
    ]),
    areas: [
      ...(shot.who === 1 ? answers.map((pill) => areaOf(pill, { who: pill.i + 1 })) : []),
      ...(shot.buttons === 1
        ? buttons.flatMap((pill) => {
            const own = BUTTONS[pill.i];
            return own === undefined
              ? []
              : [areaOf(pill, { [own.sets]: pill.on ? 0 : 1 }, pill.on)];
          })
        : []),
    ],
  };
}
