/** The picture of a moment, in one of the two forms. */
import {
  type Area,
  type Drawing,
  edgesOf,
  type Label,
  type Paint,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { smooth, within } from "../../../math/motion";
import { cutOut } from "../../../math/outline";
import { areaOf, HALF_WORD, noteLines, piece, pillsOf } from "../../../math/parts";
import { NOTE_IDS, NOTES, type Shot } from "./film";
import { type Form, xOf } from "./form";
import type { Tone } from "./tones";
import {
  COMES,
  LONG,
  type Longs,
  PEOPLE,
  type Person,
  SHORT,
  visitsOf,
  WRITER,
  waitedAt,
} from "./visits";

export interface Moment {
  readonly shot: Shot;
  /** The time now. Nothing shows after it. */
  readonly now: number;
  readonly longs: Longs;
  /** True: nobody passes a person who waits. */
  readonly inLine: boolean;
}

/** The answers to the question. */
export const ANSWERS = ["After Ben", "After Cid", "After Eve"] as const;
/** The button of the last step. It is on while the readers may pass. */
const PASS = "Let readers pass Ada";
const TIMES = [0, 5, 10, 15] as const;
/** A bar ends this much before the next one of the same person starts. */
const GAP = 0.3;
/** A word shows when it has this much room beside it. */
const CLEAR = 0.3;

/** The row of a person: the name, the bar of the wait, the bar of the visit, and the minutes. */
interface Row {
  readonly person: Person;
  readonly y: number;
  readonly bars: readonly Bar[];
  readonly waited: number;
  readonly waits: boolean;
}
interface Bar {
  readonly key: string;
  readonly words: string;
  readonly from: number;
  readonly to: number;
  /** True: the person has the lock, and the bar has the color of the person. False: an empty bar. */
  readonly has: boolean;
}

const rowsOf = (form: Form, { longs, inLine, now }: Moment): readonly Row[] => {
  const visits = visitsOf(longs, inLine);
  return PEOPLE.map((person, i): Row => {
    const visit = visits[person];
    const { comes, starts, ends } = visit;
    return {
      person,
      y: form.first + i * form.next,
      bars: [
        { key: `${person} waits`, words: "waits", from: comes, to: starts, has: false },
        {
          key: `${person} has it`,
          words: person === WRITER ? "writes" : "reads",
          from: starts,
          to: ends,
          has: true,
        },
      ],
      waited: waitedAt(visit, now),
      waits: now <= starts,
    };
  });
};

const toneOf = (person: Person): Tone => (person === WRITER ? "writer" : "reader");

/** A bar grows until the time now. Its word stays at the left end, and shows when it has room. */
function barOf(
  form: Form,
  { person, y }: Row,
  { key, words, from, to, has }: Bar,
  now: number,
): readonly { readonly surface: Surface<Tone>; readonly text: Label<Tone> }[] {
  if (to <= from || now <= from) {
    return [];
  }
  const [left, right] = [xOf(form, from), xOf(form, to) - GAP];
  const end = Math.min(right, xOf(form, now));
  const whole = piece(left, right, y, form.thickness, form.radius);
  const text = typeset<Tone>(
    `${key} word`,
    [left + form.room, y + HALF_WORD * form.word],
    words,
    has ? "dark" : "text",
    "value",
    { size: form.word, anchor: "start" },
  );
  const beside = end - edgesOf(text)[1];
  return [
    {
      surface: {
        key,
        outline: cutOut(whole, left, end),
        whole,
        tone: has ? toneOf(person) : "empty",
        light: has ? 1 : 0,
        strength: 1,
      },
      text: { ...text, strength: smooth(within(beside, 0, CLEAR)) },
    },
  ];
}

/** The name of a person, and the minutes that this person has waited until now. */
function headOf(form: Form, answer: number, { person, y, waited, waits }: Row, now: number) {
  const { name, sum } = form;
  const line = y + name.down;
  const shown = smooth(within(now, COMES[person], COMES[person] + 0.4));
  const counted = smooth(within(waited, 0.8, 1));
  const tone: Paint<Tone> = { from: "text", to: "answer", k: person === WRITER ? answer : 0 };
  const [beside, below] = sum.place;
  const minutes = typeset<Tone>(
    `${person} minutes`,
    [form.half, line],
    `${Math.max(1, Math.floor(waited))} min`,
    tone,
    "value",
    { size: sum.size, anchor: "end", strength: counted },
  );
  return [
    typeset<Tone>(person, [-form.half, line], person, "text", "name", {
      size: name.size,
      anchor: "start",
      strength: shown,
    }),
    minutes,
    typeset<Tone>(
      `${person} small`,
      [beside === 0 ? form.half : edgesOf(minutes)[0] + beside, line + below],
      waits ? "waits" : "waited",
      "muted",
      "note",
      { size: sum.small, anchor: "end", strength: counted },
    ),
  ];
}

/** In the last step, the row of a reader takes a click: this reader reads for a long time, or not. */
function areasOf(form: Form, longs: Longs): readonly Area[] {
  return PEOPLE.flatMap((person, i): readonly Area[] => {
    if (person === WRITER) {
      return [];
    }
    const top = form.first + i * form.next - form.top;
    const long = longs[person];
    return [
      {
        key: `row ${person}`,
        corners: [
          [-form.half, top],
          [form.half, top],
          [form.half, top + form.next],
          [-form.half, top + form.next],
        ],
        label: `${person} reads for ${long ? LONG : SHORT} minutes. Change it to ${long ? SHORT : LONG}.`,
        tabStop: true,
        set: { [person.toLowerCase()]: long ? 0 : 1 },
      },
    ];
  });
}

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const { shot, now, longs, inLine } = moment;
  const rows = rowsOf(form, moment);
  const bars = rows.flatMap((row) => row.bars.flatMap((bar) => barOf(form, row, bar, now)));
  const inPills = { on: "dark", off: "text" } as const;
  const answers = pillsOf<Tone>(form.pills, "ask", ANSWERS, afterOther(shot.ask), inPills);
  const pass = pillsOf<Tone>(
    form.pills,
    "pass",
    [PASS],
    afterOther(shot.free),
    inPills,
    () => !inLine,
  );
  const pills = [...answers, ...pass];
  return {
    boxes: [],
    surfaces: visible([
      ...bars.map(({ surface }) => surface),
      ...pills.map(
        ({ key, outline, strength, on }): Surface<Tone> => ({
          key,
          outline,
          tone: on ? "text" : "button",
          light: 1,
          strength,
        }),
      ),
    ]),
    lines: [],
    dots: [],
    labels: visible([
      ...rows.flatMap((row) => headOf(form, shot.answer, row, now)),
      ...bars.map(({ text }) => text),
      ...TIMES.map((time) =>
        typeset<Tone>(
          `time ${time}`,
          [xOf(form, time), form.times],
          time === 0 ? "0" : `${time} min`,
          "muted",
          "note",
          { size: form.sum.small, anchor: time === 0 ? "start" : "middle" },
        ),
      ),
      ...pills.map(({ text }) => text),
      ...NOTE_IDS.flatMap((id) =>
        noteLines<Tone>(`note ${id}`, form, NOTES[id], "text", afterOther(shot.notes[id])),
      ),
    ]),
    areas: [
      ...(shot.ask === 1 ? answers.map((pill) => areaOf(pill, { start: pill.i + 1 })) : []),
      ...(shot.free === 1
        ? [...areasOf(form, longs), ...pass.map((pill) => areaOf(pill, { rule: 0 }, pill.on))]
        : []),
    ],
  };
}
