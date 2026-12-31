/** The picture of a shot, in one of the two forms. */
import {
  between,
  type Dot,
  type Drawing,
  edgesOf,
  type Label,
  type Line,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { smooth, within } from "../../../math/motion";
import {
  areaOf,
  clockAt,
  clockOf,
  inMiddle,
  piece,
  pillsOf,
  wordsOfWork,
} from "../../../math/parts";
import { NOTE_IDS, NOTES, QUESTIONS, type Question, type Shot, TIMES } from "./film";
import type { Form } from "./form";
import type { Tone } from "./tones";
import { REPAIRS, type Repair, type Span, STARTS, statesOf, visitOf } from "./visit";

type Soft = Surface<Tone>;

/** The answers to the questions. */
export const ANSWERS: Readonly<Record<Question, readonly string[]>> = {
  early: ["Yes", "No"],
  between: ["Yes", "No"],
  unlock: ["Before the sleep", "When it starts"],
};
export const REPAIR_NAMES: Readonly<Record<Repair, string>> = {
  none: "No repair",
  lock: "A lock",
  note: "A note",
};

/** The choice of the person in the last step. */
export interface Choice {
  readonly wants: number;
  readonly repair: Repair;
  /** The person has clicked it. Before the first click, the picture shows a usual choice. */
  readonly picked: { readonly start: boolean; readonly repair: boolean };
}

/** Parts of a minute: a line grows in this time, and a word goes or comes in this time. */
const GROWS = 0.3;
const FADES = 0.2;

export function draw(form: Form, shot: Shot, choice: Choice): Drawing<Tone> {
  const { ends, thickness, radius, wordSize, line } = form;
  const minute = (ends[1] - ends[0]) / TIMES;
  const x = (time: number): number => ends[0] + (time - 0.5) * minute;
  const { now } = shot;
  const repair: Repair = shot.note > 0.5 ? "note" : shot.lock > 0.5 ? "lock" : "none";
  const visit = visitOf(shot.wants, repair);
  const { ben, looks, sleep, note } = visit;
  /** The edges of the two rows that look at each other. */
  const [under, over] = [form.table + thickness / 2, form.bench - thickness / 2];
  /** From 0 to 1: how much of a thing that starts at a time is there now. */
  const since = (time: number, long = GROWS): number => within(now, time, time + long);

  /** A part of a row, up to now. Its word is in it if there is room, or beside it. */
  const surfaces: Soft[] = [];
  const texts: Label<Tone>[] = [];
  const bar = (
    key: string,
    row: number,
    { from, to }: Span,
    tone: Tone,
    says: string,
    tones: { readonly inside: Tone; readonly beside: Tone | null },
  ): void => {
    const [left, right] = [x(from), x(Math.min(to ?? Number.POSITIVE_INFINITY, now))];
    if (right <= left) {
      return;
    }
    surfaces.push({
      key,
      outline: piece(left, right, row, thickness, Math.min(radius, (right - left) / 2)),
      tone,
      light: 1,
      strength: 1,
    });
    texts.push(...wordsOfWork<Tone>(key, says, [left, right], row, wordSize, tones));
  };

  for (const [i, { from, to }] of visit.locks.entries()) {
    const [left, right] = [x(from), x(Math.min(to ?? now, now))];
    if (right > left) {
      const { over: more, word, size } = form.lock;
      const [top, bottom] = [form.table - thickness / 2 - more, form.bench + thickness / 2 + more];
      surfaces.push({
        key: `lock ${i}`,
        outline: piece(
          left,
          right,
          (top + bottom) / 2,
          bottom - top,
          Math.min(radius, (right - left) / 2),
        ),
        tone: "Ada",
        light: 0,
        strength: 1,
      });
      if (i === 0) {
        // The word is in the area. If the whole area is too short for it, the word is behind the area.
        const end = x(to ?? now);
        const at = (place: number): Label<Tone> =>
          inMiddle<Tone>("locked", [place + 1.4, over - word], "locked", "Ada", size, {
            anchor: "start",
          });
        const inside = at(left);
        const wide = edgesOf(inside)[1];
        texts.push(
          wide < end
            ? { ...inside, strength: smooth(within(right, wide, wide + 1)) }
            : { ...at(end), strength: smooth(since(to ?? now, FADES)) },
        );
      }
    }
  }
  for (const [key, row] of [
    ["table", form.table],
    ["bench", form.bench],
  ] as const) {
    surfaces.push({
      key,
      outline: piece(ends[0], ends[1], row, thickness, radius),
      tone: "empty",
      light: 0,
      strength: 1,
    });
  }
  bar("no bread", form.table, { from: 0.5, to: ben.comes }, "start", "no bread", {
    inside: "text",
    beside: null,
  });
  bar("bread", form.table, { from: ben.comes, to: null }, "Ben", "bread", {
    inside: "dark",
    beside: null,
  });
  if (sleep !== null) {
    bar("sleep", form.bench, sleep, "Ada", "sleeps", { inside: "dark", beside: null });
  }
  if (note !== null) {
    bar("note", form.bench, note, "Ben", "note", { inside: "dark", beside: "Ben" });
  }

  const lines: Line<Tone>[] = [];
  const dots: Dot<Tone>[] = [];
  /** A line that grows from its start to its end. */
  const way = (key: string, tone: Tone, from: Place, to: Place, part: number): void => {
    lines.push({
      key,
      points: [from, between(from, to, Math.max(part, 1e-6))],
      width: line,
      tone,
      strength: smooth(within(part, 0, 0.1)),
    });
  };

  // Ada: a short line up to the table at each look, the way to the bench, and the way back.
  const middle = (under + over) / 2;
  const [first = 0, second] = looks;
  way("Ada comes", "Ada", [x(first), middle], [x(first), under], since(first - GROWS));
  for (const [i, look] of looks.entries()) {
    dots.push({
      key: `look ${i}`,
      at: [x(look), under],
      radius: form.dot,
      tone: "Ada",
      strength: smooth(since(look - 0.05, 0.1)),
    });
  }
  const leaves = sleep?.from ?? note?.to ?? null;
  if (leaves !== null) {
    way("Ada goes", "Ada", [x(first), under], [x(leaves), over], within(now, first, leaves));
  }
  if (second !== undefined) {
    const from = sleep?.to ?? note?.to ?? first;
    way("Ada comes back", "Ada", [x(from), over], [x(second), under], within(now, from, second));
  }

  // Ben: down through the table and the bench at one moment. If there is a lock, Ben waits first.
  const top = form.table - thickness / 2;
  const nameLow = form.ben + 0.5 * form.nameSize;
  const waits = ben.comes > ben.wants;
  const name = inMiddle<Tone>("Ben", [x(ben.wants), form.ben], "Ben", "Ben", form.nameSize, {
    strength: smooth(within(now, ben.wants - GROWS, ben.wants)),
  });
  texts.push(name);
  if (waits) {
    const start = edgesOf(name)[1] + 1;
    way(
      "Ben waits",
      "Ben",
      [start, form.ben],
      [x(ben.comes), form.ben],
      within(x(now), start, x(ben.comes)),
    );
  }
  const from: Place = [x(ben.comes), waits ? form.ben : nameLow];
  const goes = since(ben.comes);
  way("Ben brings bread", "Ben", from, [from[0], top], within(goes, 0, 0.3));
  way(
    "Ben wakes",
    "Ben",
    [from[0], under],
    [from[0], form.bench + thickness / 2],
    within(goes, 0.3, 1),
  );
  if (visit.nobody && note === null) {
    // The word stands on the free side of the line.
    const size = wordSize * 0.92;
    const at = (side: 1 | -1): Label<Tone> =>
      inMiddle<Tone>("nobody", [from[0] + side * 2, form.bench], "wakes nobody", "Ben", size, {
        anchor: side === 1 ? "start" : "end",
        strength: smooth(since(ben.comes + GROWS, FADES)),
      });
    const isFree = edgesOf(at(1))[1] + 1 < x(sleep?.from ?? TIMES);
    texts.push(at(isFree ? 1 : -1));
  }

  // What Ada does now. One word is away before the next one comes.
  const states = statesOf(visit);
  const stateWords = states.map(([state, start], i): Label<Tone> => {
    const next = states[i + 1]?.[1];
    const comes = smooth(within(now, start + FADES, start + 2 * FADES));
    const leaving = next === undefined ? 1 : 1 - smooth(within(now, next, next + FADES));
    return inMiddle<Tone>(
      `state ${i}`,
      [form.state.x, middle],
      state,
      state === "eats" ? "answer" : "Ada",
      form.state.size,
      { strength: comes * leaving },
    );
  });

  const isStart = (time: number): boolean => STARTS.includes(time);
  const times = clockOf<Tone>(form, TIMES, x, (time) =>
    shot.buttons <= 0.5 || !isStart(time) ? "muted" : time === choice.wants ? "dark" : "text",
  );

  const inPills = { on: "dark", off: "text" } as const;
  const asked = QUESTIONS.map((key) => ({
    key,
    pills: pillsOf<Tone>(form.pills, key, ANSWERS[key], afterOther(shot.asks[key]), inPills),
  }));
  const repairs = pillsOf<Tone>(
    form.pills,
    "repair",
    REPAIRS.map((one) => REPAIR_NAMES[one]),
    shot.buttons,
    inPills,
    (i) => REPAIRS[i] === choice.repair,
  );
  const pills = [...asked.flatMap((one) => one.pills), ...repairs];

  return {
    boxes: [],
    surfaces: visible([
      ...surfaces,
      ...times
        .filter(({ time }) => isStart(time))
        .map(
          ({ time, outline }): Soft => ({
            key: `time ${time}`,
            outline,
            tone: time === choice.wants ? "Ben" : "button",
            light: 1,
            strength: shot.buttons,
          }),
        ),
      ...pills.map(
        ({ key, outline, strength, on }): Soft => ({
          key,
          outline,
          // A repair is for both people, so its choice has the color of nobody.
          tone: on ? "chosen" : "button",
          light: 1,
          strength,
        }),
      ),
    ]),
    lines: visible(lines),
    dots: visible(dots),
    labels: visible([
      ...(["Table", "Ada", "Bench"] as const).map((key) =>
        typeset<Tone>(key, form.names[key], key, key === "Ada" ? "Ada" : "text", "name", {
          anchor: "start",
          size: form.nameSize,
        }),
      ),
      ...times.map(({ text }) => text),
      ...texts,
      ...stateWords,
      ...pills.map(({ text }) => text),
      ...NOTE_IDS.map((id) =>
        typeset<Tone>(`note ${id}`, form.note, NOTES[id], "text", "note", {
          anchor: "start",
          strength: afterOther(shot.notes[id]),
        }),
      ),
    ]),
    areas: [
      ...asked.flatMap(({ key, pills: own }) =>
        shot.asks[key] === 1 ? own.map((pill) => areaOf(pill, { [key]: pill.i + 1 })) : [],
      ),
      ...(shot.buttons === 1
        ? [
            ...times
              .filter(({ time }) => isStart(time))
              .map(({ time, outline }) => ({
                key: `time ${time}`,
                corners: outline,
                label: `Ben comes at ${clockAt(time)}`,
                pressed: time === choice.wants && choice.picked.start,
                tabStop: true,
                set: { start: STARTS.indexOf(time) + 1 },
              })),
            ...repairs.map((pill) =>
              areaOf(pill, { repair: pill.i + 1 }, pill.on && choice.picked.repair),
            ),
          ]
        : []),
    ],
  };
}
