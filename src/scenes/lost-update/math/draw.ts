/** The picture of a shot, in one of the two forms. */
import { cornersOf } from "../../../math/cards";
import {
  type Area,
  type Dot,
  type Drawing,
  edgesOf,
  inkOn,
  LABEL_STYLES,
  type Label,
  type Line,
  type Paint,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";

import { afterOther } from "../../../math/film";
import { mix, smooth, within } from "../../../math/motion";
import { areaOf, clockAt, HALF, inMiddle, piece, pillsOf, wordsOfWork } from "../../../math/parts";
import { NOTE_IDS, NOTES, QUESTIONS, type Question, runOf, type Shot, TIMES } from "./film";
import type { Form } from "./form";
import {
  historyOf,
  type Outcome,
  PEOPLE,
  type Person,
  STARTS,
  type Version,
  wayBack,
} from "./stock";
import type { Tone } from "./tones";

type Soft = Surface<Tone>;

/** The answers to the questions. */
export const ANSWERS: Readonly<Record<Question, readonly string[]>> = {
  writes: ["7", "8"],
  high: ["0", "5", "8"],
  again: ["7", "8"],
};
export const CHECKS = ["No check", "With a check"] as const;

/** What the person has chosen in the last step. */
export interface Choice {
  /** The time at which Ben reads. */
  readonly start: number;
  readonly check: boolean;
  /** The person has clicked on this, so it is not only the picture of the steps. */
  readonly picked: { readonly start: boolean; readonly check: boolean };
}

/** Parts of a minute: a way grows in this time, and a number gets quiet in this time. */
const GROWS = 0.3;
const FADES = 0.4;
/** A write that is refused goes this far to the row. */
const STOPS = 0.55;

/**
 * For each version, from 0 to 1: how much it is on the way back from the last number to the
 * first one. While a read moves over the start of a version, the version comes in softly.
 */
function onTheWay(versions: readonly Version[], outcomes: readonly Outcome[]): readonly number[] {
  const kept = versions.map((_, i): number => (i === 0 ? 1 : 0));
  let strength = 1;
  for (const i of wayBack(versions)) {
    if (i === 0) {
      break;
    }
    kept[i] = strength;
    const [own, copy] = [outcomes.find(({ made }) => made === i), versions[i]?.madeFrom ?? 0];
    strength *= smooth(within((own?.sale.read ?? 0) - (versions[copy]?.from ?? 0), 0, GROWS));
  }
  return kept;
}

export function draw(form: Form, shot: Shot, choice: Choice): Drawing<Tone> {
  const { ends, row, thickness, radius, lane, work } = form;
  const minute = (ends[1] - ends[0]) / shot.span;
  const x = (time: number): number => ends[0] + (time - 0.5) * minute;
  const { now } = shot;
  const run = runOf(shot);
  const { versions, outcomes } = historyOf(run, shot.check > 0.5, now);
  /** The writes that go only a part of their way. */
  const stopped = new Set(
    historyOf(run, shot.check > 0.5)
      .outcomes.filter(({ refused }) => refused)
      .map(({ sale }) => sale),
  );

  // A number that is not on the way back any more gets quiet after the last write.
  const kept = onTheWay(versions, outcomes);
  const before = onTheWay(versions.slice(0, -1), outcomes);
  const since = smooth(within(now - (versions.at(-1)?.from ?? 0), 0, FADES));
  const lightOf = (i: number): number => mix(before[i] ?? 1, kept[i] ?? 0, since);

  /** While Ben slides over the write of Ada, his numbers change. They are away at this moment. */
  const calmOf = (read: number | undefined): number =>
    read === undefined
      ? 1
      : Math.min(
          ...versions.map(({ from }) => smooth(within(Math.abs(read - from), 0, GROWS / 2))),
        );

  const bars: Soft[] = [];
  const texts: Label<Tone>[] = [];
  versions.forEach(({ value, from, by }, i) => {
    const [left, right] = [x(Math.max(from, 0.5)), x(versions[i + 1]?.from ?? now)];
    if (right <= left) {
      return;
    }
    const light = by === null ? 1 : lightOf(i);
    bars.push({
      key: `number ${i}`,
      outline: piece(left, right, row, thickness, Math.min(radius, (right - left) / 2)),
      tone: by ?? "start",
      light,
      strength: 1,
    });
    const own = outcomes.find(({ made }) => made === i);
    const text = inMiddle<Tone>(
      `number ${i} value`,
      [left + Math.min(form.number.room, minute / 3), row],
      `${value}`,
      by === null ? "text" : inkOn(light),
      form.number.size,
      { anchor: "start" },
    );
    const end = edgesOf(text)[1];
    texts.push({
      ...text,
      strength: smooth(within(right, end, end + 1)) * calmOf(own?.sale.read),
    });
  });

  const pieces: Soft[] = [];
  const lines: Line<Tone>[] = [];
  const dots: Dot<Tone>[] = [];
  const over = Math.min(form.over.most, form.over.part * minute);
  const counts: Record<Person, number> = { Ada: 0, Ben: 0 };
  for (const { sale, copy, made, refused } of outcomes) {
    const { person, sells, read, write } = sale;
    counts[person] += 1;
    const key = `${person} ${counts[person]}`;
    const y = lane[person];
    /** Up or down from the row to the work. */
    const side = Math.sign(y - row);
    const [edge, near] = [row + (side * thickness) / 2, y - (side * work.height) / 2];
    const light = refused
      ? 1 - smooth(within(now - write, 0, FADES))
      : made === null
        ? 1
        : lightOf(made);
    const strength = smooth(within(now, read, read + GROWS));
    const [left, right] = [x(read) - over, x(Math.min(write, now)) + over];
    pieces.push({
      key,
      outline: piece(left, right, y, work.height, Math.min(work.height / 4, (right - left) / 2)),
      tone: person,
      light,
      strength,
    });
    const ink = inkOn(light);
    texts.push(
      ...wordsOfWork<Tone>(
        key,
        `${versions[copy]?.value} − ${sells}`,
        [left, right],
        y,
        work.size,
        { inside: ink, beside: shot.clock === 1 ? "text" : null },
      ).map((text) => ({ ...text, strength: text.strength * strength * calmOf(read) })),
    );

    /** The lines and the dot of a lost sale are quiet too. */
    const clear = mix(0.5, 1, light);
    const way = (name: string, at: number, from: number, to: number): Line<Tone> => ({
      key: `${key} ${name}`,
      points: [
        [x(at), from],
        [x(at), to],
      ],
      width: form.line,
      tone: person,
      strength: clear,
    });
    lines.push(way("reads", read, edge, mix(edge, near, strength)));
    dots.push({
      key: `${key} reads`,
      at: [x(read), edge],
      radius: form.dot,
      tone: person,
      strength: strength * clear,
    });
    const goes = smooth(within(now, write - GROWS, write));
    if (goes > 0) {
      const far = goes * (stopped.has(sale) ? STOPS : 1);
      lines.push(way("writes", write, near, mix(near, edge, far)));
    }
    if (refused) {
      // The way ends before the row, at a short line across it.
      const [stop, wide] = [mix(near, edge, STOPS), 1.6];
      const shown = smooth(within(now, write, write + FADES));
      lines.push({
        key: `${key} stops`,
        points: [
          [x(write) - wide, stop],
          [x(write) + wide, stop],
        ],
        width: form.line,
        tone: "text",
        strength: shown,
      });
      texts.push(
        inMiddle<Tone>(
          `${key} refused`,
          [(x(read) + x(write) - wide) / 2, mix(edge, near, 0.5)],
          "refused",
          "text",
          form.refusedSize,
          { strength: shown },
        ),
      );
    }
  }

  const small = LABEL_STYLES.note.size;
  /** The clock belongs to a day with two sales. It keeps its place while the other day comes. */
  const onClock = (time: number): number => ends[0] + ((time - 0.5) / TIMES) * (ends[1] - ends[0]);
  const times = Array.from({ length: TIMES }, (_, i) => {
    const time = i + 1;
    const start = STARTS.some((one) => one === time);
    const chosen = start && time === choice.start ? shot.buttons : 0;
    const text = typeset<Tone>(
      `time ${time}`,
      [onClock(time), form.clock + HALF * small],
      clockAt(time),
      chosen > 0.5 ? "dark" : start && shot.buttons > 0.5 ? "text" : "muted",
      "note",
      { strength: afterOther(shot.clock) },
    );
    const [first, last] = edgesOf(text);
    const [room, high] = form.button;
    return {
      time,
      start,
      chosen,
      text,
      outline: piece(first - room, last + room, form.clock, high, high / 2),
    };
  });

  const inPills = { on: "dark", off: "text" } as const;
  const asked = QUESTIONS.map((key) => ({
    key,
    pills: pillsOf<Tone>(form.pills, key, ANSWERS[key], afterOther(shot.asks[key]), inPills),
  }));
  const checks = pillsOf<Tone>(form.pills, "check", CHECKS, shot.buttons, inPills, (i) =>
    i === 0 ? !choice.check : choice.check,
  );
  const pills = [...asked.flatMap((one) => one.pills), ...checks];

  const last = versions.at(-1);
  const lastRead = outcomes.find(({ made }) => made === versions.length - 1)?.sale.read;
  const right: Paint<Tone> = { from: "text", to: "answer", k: smooth(shot.right) };

  return {
    boxes: [],
    surfaces: visible([
      {
        key: "row",
        outline: piece(ends[0], ends[1], row, thickness, radius),
        tone: "empty",
        light: 0,
        strength: 1,
      },
      ...bars,
      ...pieces,
      ...times
        .filter(({ start }) => start)
        .map(
          ({ time, chosen, outline }): Soft => ({
            key: `time ${time}`,
            outline,
            tone: chosen > 0 ? "Ben" : "button",
            light: 1,
            strength: shot.buttons,
          }),
        ),
      ...pills.map(
        ({ key, outline, strength, on }): Soft => ({
          key,
          outline,
          // The check is for both people, so its choice has the color of nobody.
          tone: on ? "chosen" : "button",
          light: 1,
          strength,
        }),
      ),
    ]),
    lines: visible(lines),
    dots: visible(dots),
    labels: visible([
      ...PEOPLE.map((person) =>
        typeset<Tone>(person, form.names[person], person, "text", "name", {
          anchor: "start",
          size: form.nameSize,
        }),
      ),
      typeset<Tone>("stock", form.stock.at, "Stock", "text", "name", {
        anchor: form.stock.anchor,
        size: form.nameSize,
      }),
      ...times.map(({ text }) => text),
      typeset<Tone>("now", [form.now.x, form.clock + HALF * small], "Now", "muted", "note"),
      inMiddle<Tone>("now value", [form.now.x, row], `${last?.value}`, right, form.now.size, {
        strength: calmOf(lastRead),
      }),
      ...texts,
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
            ...STARTS.map((time, i): Area => {
              const top = form.clock - form.button[1] / 2;
              const foot = lane.Ben + work.height / 2;
              return {
                key: `start ${i}`,
                corners: cornersOf([x(time) - minute / 2, top], [minute, foot - top]),
                label: `Ben reads at ${clockAt(time)}`,
                pressed: choice.start === time && choice.picked.start,
                tabStop: true,
                set: { start: i + 1 },
              };
            }),
            ...checks.map((pill) =>
              areaOf(pill, { check: pill.i + 1 }, pill.on && choice.picked.check),
            ),
          ]
        : []),
    ],
  };
}
