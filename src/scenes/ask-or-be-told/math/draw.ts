/** The picture of a moment, in one of the two forms. */
import {
  type Area,
  type Drawing,
  edgesOf,
  type Label,
  type Line,
  type Paint,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { mix, within } from "../../../math/motion";
import { areaOf, HALF, HALF_WORD, noteLines, piece, pillsOf } from "../../../math/parts";
import { FIRST, type Moment, NOTE_IDS, NOTES, QUESTIONS, type Shot, TIMES } from "./film";
import type { Form } from "./form";
import { CHANGES, changeOf, clock, END, LOST_ROW, PERIODS, STORY_ROW, type Ways } from "./hour";
import type { Tone } from "./tones";

/** The answers to the question: how long the copy is old after a lost call. */
export const ANSWERS = ["1 minute", "20 minutes", "no limit"] as const;
/** The buttons of the last step: the time between two questions, and a switch. */
export const BUTTONS = PERIODS.map((every) =>
  every === 0 ? "no questions" : `every ${every} min`,
);
export const SWITCH = "the airline calls";
const GATES = { old: "gate 5", new: "gate 8" } as const;
/** After a piece without an end, two short pieces: it goes on. Their places after `END`, in minutes. */
const GOES_ON = [
  [0.3, 1.2],
  [1.7, 2.3],
] as const;

const xOf = ({ first, minute }: Form, time: number): number => first + time * minute;

/** The place of a row. With one hour, all rows lie at the place of the strip of the phone. */
function rangeOf(form: Form, row: number, rows: number): readonly [top: number, bottom: number] {
  const [top, bottom] = form.rows;
  const next = (bottom - top + form.between) / CHANGES.length;
  const own = top + row * next;
  return [mix(form.phone[0], own, rows), mix(form.phone[1], own + next - form.between, rows)];
}

interface Part {
  readonly key: string;
  readonly from: number;
  readonly to: number;
  readonly tone: Tone;
  readonly light: number;
  readonly strength: number;
  /** The gate in this piece. */
  readonly words: string | null;
}
/** The pieces of a row, up to the time that it has reached. */
function piecesOf(
  form: Form,
  [top, bottom]: readonly [number, number],
  { now, rows }: Shot,
  parts: readonly Part[],
): readonly (Part & { readonly outline: readonly Place[] })[] {
  return parts.flatMap((part) => {
    const from = xOf(form, part.from) + (part.from > 0 ? form.gap / 2 : 0);
    const to = xOf(form, Math.min(part.to, now)) - (part.to < now ? form.gap / 2 : 0);
    return to - from < 0.05
      ? []
      : [
          {
            ...part,
            outline: piece(from, to, (top + bottom) / 2, bottom - top, mix(...form.radius, rows)),
          },
        ];
  });
}
const surfaceOf = ({
  key,
  outline,
  tone,
  light,
  strength,
}: Part & { readonly outline: readonly Place[] }): Surface<Tone> => ({
  key,
  outline,
  tone,
  light,
  strength,
});

/** The gate in a piece, at its left end. It shows when the piece is long enough. */
function gateIn(
  form: Form,
  [top, bottom]: readonly [number, number],
  now: number,
  { key, from, to, words, light, strength }: Part,
  shows: number,
): readonly Label<Tone>[] {
  if (words === null) {
    return [];
  }
  const room = 0.35 * form.gate;
  const left = xOf(form, from) + form.gap / 2 + room;
  const text = typeset<Tone>(
    `${key} gate`,
    [left, (top + bottom) / 2 + HALF_WORD * form.gate],
    words,
    { from: "text", to: "dark", k: light },
    "note",
    { size: form.gate, anchor: "start" },
  );
  const free = xOf(form, Math.min(to, now)) - edgesOf(text)[1] - room;
  return [{ ...text, strength: strength * shows * within(free, 0, 1) }];
}

/** The strip of the airline: it always has the gate that is true at this time. */
function airlineOf(form: Form, shot: Shot) {
  const { now, rows, first, change } = shot;
  const strength = 1 - within(rows, 0, 0.35);
  const moment = changeOf(STORY_ROW);
  const parts: readonly Part[] = [
    {
      key: "airline before",
      from: 0,
      to: moment,
      tone: "airline",
      light: first,
      strength,
      words: GATES.old,
    },
    {
      key: "airline after",
      from: moment,
      to: END,
      tone: "airline",
      light: change,
      strength,
      words: GATES.new,
    },
  ];
  return {
    surfaces: piecesOf(form, form.airline, { ...shot, rows: 0 }, parts).map(surfaceOf),
    texts: parts.flatMap((part) => gateIn(form, form.airline, now, part, 1)),
  };
}

/** The strip of the phone in a row. The bright piece is the time with the old gate. */
function rowOf(form: Form, shot: Shot, row: number) {
  const { now, phone, rows, copy, old, ends, unknown } = shot;
  const range = rangeOf(form, row, rows);
  const isStory = row === STORY_ROW;
  // Each row has its own times from the start, so no moment shows an hour that cannot be.
  const from = changeOf(row);
  const to = ends[row] ?? END;
  // With one hour, the other rows are below the one that shows.
  const there = phone * (isStory ? 1 : within(rows, 0, 0.05));
  const open = row === LOST_ROW ? unknown : 0;
  const key = `row ${row}`;
  // First, the strip is one piece. Then the three pieces come over it, and it goes.
  const [one, three] = [1 - within(old, 0.5, 1), within(old, 0, 0.5)];
  const partOf = (name: string, more: Pick<Part, "from" | "to" | "light" | "words" | "strength">) =>
    ({ ...more, key: `${key} ${name}`, tone: "phone" }) satisfies Part;
  const before = { from: 0, to: from, light: copy, words: GATES.old };
  const parts: readonly Part[] = [
    partOf("before", { ...before, strength: there * three }),
    partOf("after", {
      from: to,
      to: END,
      light: 0,
      words: GATES.new,
      strength: there * three - open,
    }),
    partOf("old", { from, to, light: 1, words: GATES.old, strength: there * three }),
  ];
  const whole = partOf("whole", {
    from: 0,
    to: END,
    light: copy,
    words: null,
    strength: there * one,
  });
  const more = GOES_ON.map(([a, b], i): Surface<Tone> => {
    const [left, right] = [xOf(form, END + a), xOf(form, END + b)];
    return {
      key: `${key} goes on ${i}`,
      outline: piece(
        left,
        right,
        (range[0] + range[1]) / 2,
        range[1] - range[0],
        mix(...form.radius, rows),
      ),
      tone: "phone",
      light: 1,
      strength: there * three * within(Math.min(to, now), END - 1, END),
    };
  });
  return {
    surfaces: [
      ...piecesOf(form, range, shot, isStory ? [whole, ...parts] : parts).map(surfaceOf),
      ...more,
    ],
    texts: isStory
      ? // The first gate stays while the strip gets its pieces.
        [partOf("before", { ...before, strength: there }), ...parts.slice(1)].flatMap((part) =>
          gateIn(form, range, now, part, 1 - within(rows, 0, 0.25)),
        )
      : [],
  };
}

/** The questions, and the call of the one hour. */
function messagesOf(form: Form, { rows, questions, call }: Shot): readonly Line<Tone>[] {
  const pad = 1;
  const top = mix(form.airline[1] + pad, form.rows[0] - pad, rows);
  const bottom = mix(form.phone[0] - pad, form.rows[1] + pad, rows);
  const width = 0.35;
  const asked = QUESTIONS.map((time): Line<Tone> => {
    const x = xOf(form, time);
    const strength = questions[time] ?? 0;
    return {
      key: `question ${time}`,
      points: [
        [x, bottom],
        [x, mix(bottom, top, strength)],
      ],
      width,
      tone: "text",
      strength: within(strength, 0, 0.1),
    };
  });
  const change = changeOf(STORY_ROW);
  const [from, to] = [form.airline[1] + pad, form.phone[0] - pad];
  const told: Line<Tone> = {
    key: "call",
    points: [
      [xOf(form, change), from],
      [xOf(form, change + call), mix(from, to, call)],
    ],
    width: 2 * width,
    tone: "airline",
    strength: within(call, 0, 0.1) * (1 - within(rows, 0, 0.35)),
  };
  return [...asked, told];
}

/** One text that changes between two shots: the first one goes, and then the second one comes. */
function changing(
  key: string,
  { before, after, k }: Moment,
  wordsOf: (shot: Shot) => string,
  textOf: (key: string, words: string, strength: number, isLast: boolean) => Label<Tone>,
): readonly Label<Tone>[] {
  const [first, second] = [wordsOf(before), wordsOf(after)];
  const texts =
    first === second
      ? [textOf(`${key} ${second}`, second, 1, true)]
      : [
          textOf(`${key} ${first}`, first, afterOther(1 - k), false),
          textOf(`${key} ${second}`, second, afterOther(k), true),
        ];
  return texts.filter((text) => text.key !== `${key} `);
}

/** The line below the times: "longest 19 min", and how many messages an hour needs. */
function numbersOf(form: Form, moment: Moment): readonly Label<Tone>[] {
  const { longest, cost, names, small } = form;
  const { before, after, k } = moment;
  // The longest time of all rows is the answer to the question of the scene.
  const toneOf = ({ word }: Shot): Tone => (word === "longest" ? "answer" : "text");
  const isSame = before.number === after.number;
  return [
    ...changing(
      "word",
      moment,
      ({ number, word }) => (number === "" ? "" : word),
      (key, words, strength) =>
        typeset<Tone>(key, [names.x, longest.y], words, "muted", "note", {
          anchor: "start",
          size: small * 1.15,
          strength,
        }),
    ),
    ...changing(
      "number",
      moment,
      ({ number }) => number,
      (key, words, strength, isLast) =>
        typeset<Tone>(
          key,
          [longest.x, longest.y],
          words,
          isSame ? { from: toneOf(before), to: toneOf(after), k } : toneOf(isLast ? after : before),
          "count",
          { anchor: "start", size: longest.size, strength },
        ),
    ),
    ...changing(
      "cost",
      moment,
      (shot) => shot.cost,
      (key, words, strength) =>
        typeset<Tone>(key, [cost.x, cost.y], words, "text", "note", {
          anchor: cost.anchor,
          size: small * 1.08,
          strength,
        }),
    ),
  ];
}

/** The answers of the question, and the buttons of the last step. */
function pillsIn(form: Form, shot: Shot, { every, calls }: Ways) {
  const inPills = { on: "dark", off: "text" } as const;
  const answers = pillsOf<Tone>(form.pills, "ask", ANSWERS, afterOther(shot.ask), inPills);
  const free = afterOther(shot.free);
  const [left, y] = form.pills.at;
  const { wrap } = form;
  const [count, down] = wrap === null ? [PERIODS.length, 0] : [wrap.count, wrap.down];
  const lines = Array.from({ length: Math.ceil(PERIODS.length / count) }, (_, line) => {
    const start = line * count;
    return pillsOf<Tone>(
      { ...form.pills, at: [left, y + line * down] },
      `every ${line}`,
      BUTTONS.slice(start, start + count),
      free,
      inPills,
      (i) => PERIODS[start + i] === every,
    ).map((pill) => ({ ...pill, i: start + pill.i }));
  });
  const periods = lines.flat();
  // The switch is not one of the four times: it stands apart, or on a line of its own.
  const end = Math.max(...periods.map(({ text }) => edgesOf(text)[1]));
  const at: Place =
    wrap === null ? [end + 4 * form.pills.room, y] : [left, y + lines.length * down];
  const switches = pillsOf<Tone>(
    { ...form.pills, at },
    "calls",
    [SWITCH],
    free,
    inPills,
    () => calls,
  );
  return { answers, periods, switches };
}

/** `ways`: what the person has chosen in the last step. */
export function draw(form: Form, moment: Moment, ways: Ways): Drawing<Tone> {
  const { shot, before, after, k } = moment;
  const { rows, now } = shot;
  const airline = airlineOf(form, shot);
  // The row of the story lies on the others, so they come out from below it.
  const order = CHANGES.map((_, row) => row).sort(
    (a, b) => Math.abs(b - STORY_ROW) - Math.abs(a - STORY_ROW),
  );
  const strips = order.map((row) => rowOf(form, shot, row));
  const buttons = pillsIn(form, shot, ways);
  const pills = Object.values(buttons).flat();
  const oneHour = 1 - within(rows, 0, 0.35);
  const name = (key: string, i: 0 | 1, strength: number): Label<Tone> =>
    typeset<Tone>(key, [form.names.x, form.names.y[i]], key, "text", "name", {
      size: form.names.size,
      anchor: "start",
      strength,
    });
  const time = (
    key: string,
    at: Place,
    minute: number,
    tone: Paint<Tone>,
    strength: number,
    anchor: "start" | "middle" = "middle",
  ) => typeset<Tone>(key, at, clock(minute), tone, "data", { size: form.small, strength, anchor });
  const change = changeOf(STORY_ROW);
  const [lostTop, lostBottom] = rangeOf(form, LOST_ROW, rows);
  return {
    boxes: [],
    surfaces: visible([
      ...airline.surfaces,
      ...strips.flatMap(({ surfaces }) => surfaces),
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
    lines: visible(messagesOf(form, shot)),
    dots: [],
    labels: visible([
      // The names go before the rows come to their place.
      name("Airline", 0, 1 - within(rows, 0, 0.08)),
      name("Phone", 1, (1 - within(rows, 0, 0.08)) * shot.phone),
      ...airline.texts,
      ...strips.flatMap(({ texts }) => texts),
      time(
        "change",
        [xOf(form, change), form.airline[0] - 1.6],
        change,
        "text",
        oneHour * within(now, change, change + 2),
      ),
      ...TIMES.map((minute) =>
        time(
          `time ${minute}`,
          [xOf(form, minute), form.times],
          minute,
          "muted",
          shot.times[minute] ?? 0,
        ),
      ),
      typeset<Tone>("rows name", [form.names.x, form.rows[0] - 1.8], "change at", "muted", "data", {
        size: form.small,
        strength: within(rows, 0.6, 1),
        anchor: "start",
      }),
      ...CHANGES.map((minute, row) => {
        const [top, bottom] = rangeOf(form, row, rows);
        const y = (top + bottom) / 2 + HALF * form.small;
        const toneOf = ({ pick }: Shot): Tone => (pick === row ? "text" : "muted");
        const tone = { from: toneOf(before), to: toneOf(after), k };
        const strength = within(rows, 0.6, 1);
        return time(`row ${row} time`, [form.names.x, y], minute, tone, strength, "start");
      }),
      typeset<Tone>(
        "unknown",
        [
          xOf(form, mix(changeOf(LOST_ROW), END, 0.5)),
          (lostTop + lostBottom) / 2 + HALF * form.small,
        ],
        "?",
        "text",
        "data",
        { size: form.small, strength: afterOther(shot.mark) },
      ),
      ...numbersOf(form, moment),
      ...pills.map(({ text }) => text),
      ...NOTE_IDS.flatMap((id) =>
        noteLines<Tone>(`note ${id}`, form, NOTES[id], "text", afterOther(shot.notes[id])),
      ),
    ]),
    areas: areasOf(form, shot, ways, buttons),
  };
}

function areasOf(
  form: Form,
  { ask, free }: Shot,
  { calls, lost }: Ways,
  { answers, periods, switches }: ReturnType<typeof pillsIn>,
): readonly Area[] {
  if (ask === 1) {
    return answers.map((pill) => areaOf(pill, { value: pill.i + 1 }));
  }
  if (free < 1) {
    return [];
  }
  const rows = CHANGES.map((minute, row): Area => {
    const [top, bottom] = rangeOf(form, row, 1);
    const [left, right] = [form.names.x, xOf(form, END)];
    const isLost = calls && lost === row;
    return {
      key: `row ${row}`,
      corners: [
        [left, top],
        [right, top],
        [right, bottom],
        [left, bottom],
      ],
      label: `The call of ${clock(minute)} ${isLost ? "arrives" : "is lost"}`,
      tabStop: true,
      // Without calls, a click on a row brings them back: only a call can be lost.
      set: { calls: 1, lost: isLost ? 0 : row + 1 },
    };
  });
  return [
    ...rows,
    // A click on the chosen time goes back to the time of the steps. That time itself has no click.
    ...periods
      .filter((pill) => !(pill.on && pill.i === FIRST.every))
      .map((pill) => areaOf(pill, { every: pill.i }, pill.on)),
    ...switches.map((pill) => ({
      ...areaOf(pill, { calls: calls ? 0 : 1 }),
      label: calls ? "The airline does not call" : "The airline calls",
    })),
  ];
}
