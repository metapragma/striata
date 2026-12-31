/** The picture of a shot at a time, in one of the two forms. */
import { boxAt } from "../../../math/cards";
import {
  type Drawing,
  type Label,
  type Line,
  type Place,
  type Surface,
  typeset,
  visible,
  written,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { mix, smooth, within } from "../../../math/motion";
import { HALF } from "../../../math/parts";
import { REQUESTS, type Shot } from "./film";
import type { Form } from "./form";
import { averageInLongLine, COUNT, FRAME, LOADS, runOf, waitingOf, workFor } from "./queue";
import type { Tone } from "./tones";

type Text = Label<Tone>;
/** The space between two pieces of work that follow each other, in hundredths of the height. */
const CUT = 0.3;
const CLOCK = [0, 60, 120, 180, FRAME] as const;

export function draw(form: Form, shot: Shot, now: number): Drawing<Tone> {
  const { left, right, radius, disk, rows, bars } = form;
  const x = (time: number): number => mix(left, right, time / FRAME);
  // The rows are away before the bars come.
  const there = 1 - smooth(within(shot.many, 0, 0.5));
  const many = smooth(within(shot.many, 0.5, 1));
  const work = workFor(shot.load);
  const pieces = runOf(shot.arrivals, work);

  /** The part of a piece of time that is over. */
  const past = (
    key: string,
    [from, to]: readonly [from: number, to: number],
    top: number,
    height: number,
    tone: Tone,
    light: number,
    space = 0,
  ): Surface<Tone> => {
    const [start, end] = [x(from), Math.max(x(from), x(Math.min(to, now)) - space)];
    return boxAt<Tone>(
      key,
      [start, top],
      [end - start, height],
      Math.min(radius, (end - start) / 2),
      tone,
      {
        light,
        strength: end > start ? there : 0,
      },
    );
  };

  const requests = REQUESTS.flatMap((request, i): readonly Surface<Tone>[] => {
    const piece = pieces[i];
    if (piece === undefined) {
      return [];
    }
    const { comes, starts, ends } = piece;
    const top = rows.top + i * rows.pitch;
    const light = smooth(shot.bright[request] ?? 0);
    return [
      past(`disk ${request}`, [starts, ends], disk.top, disk.height, "work", 1, CUT),
      past(`wait ${request}`, [comes, starts], top, rows.height, "wait", light),
      past(`work ${request}`, [starts, ends], top, rows.height, "work", light),
    ];
  });

  /** A request that is on its way is a dot at the time at which it comes. */
  const dots = REQUESTS.map((request, i) => {
    const comes = pieces[i]?.comes ?? 0;
    return {
      key: `comes ${request}`,
      at: [x(comes) + rows.height / 3, rows.top + i * rows.pitch + rows.height / 2] as Place,
      radius: rows.height / 3,
      tone: "text" as const,
      strength: there * (1 - smooth(within(now, comes, comes + 3))),
    };
  });

  const free = REQUESTS.flatMap((request, i) => {
    const strength = smooth(shot.free[request] ?? 0) * there;
    const [before, after] = [pieces[i - 1]?.ends ?? 0, pieces[i]?.starts ?? 0];
    if (strength === 0 || after <= before) {
      return [];
    }
    const [from, to] = [x(before), x(after) - CUT];
    return [
      {
        surface: boxAt<Tone>(
          `free ${request}`,
          [from, disk.top],
          [to - from, disk.height],
          radius,
          "free",
          {
            strength,
          },
        ),
        label: typeset<Tone>(
          `free ${request}`,
          [(from + to) / 2, disk.top + disk.height / 2 + HALF * disk.free.size],
          `${Math.round(after - before)}${disk.free.unit}`,
          "text",
          "name",
          { anchor: "middle", size: disk.free.size, strength: afterOther(strength) },
        ),
      },
    ];
  });

  /** The time goes over the disk and over the rows, but not over the words between them. */
  const passes = there * smooth(within(now, 0, 4)) * smooth(within(FRAME - now, 0, 4));
  const time = (key: string, from: number, to: number): Line<Tone> => ({
    key: `now ${key}`,
    points: [
      [x(now), from],
      [x(now), to],
    ],
    width: 0.35,
    tone: "text",
    strength: passes,
  });
  const lines = [
    time("disk", disk.top - 1, disk.top + disk.height + 1),
    time("rows", rows.top - 1, rows.top + (COUNT - 1) * rows.pitch + rows.height + 1),
  ];

  const chart = LOADS.map((load, i) => {
    const average = averageInLongLine(load);
    const come = smooth(shot.bars[load] ?? 0) * many;
    const top = bars.top + i * bars.pitch;
    const wide = Math.max(average * bars.scale * come, 0.01);
    const down = top + bars.height / 2;
    const text = (key: string, at: number, size: number, words: string): Text =>
      typeset<Tone>(`${key} ${load}`, [at, down + HALF * size], words, "text", "name", {
        anchor: "start",
        size,
        strength: afterOther(come),
      });
    return {
      surface: boxAt<Tone>(
        `bar ${load}`,
        [bars.left, top],
        [wide, bars.height],
        Math.min(radius, wide / 2),
        "wait",
        {
          strength: come > 0 ? 1 : 0,
        },
      ),
      labels: [
        text("load", bars.load.x, bars.load.size, `load ${load}%`),
        text("average", bars.left + wide + 2, bars.size, `${Math.round(average)} ms`),
      ],
    };
  });

  return {
    boxes: [],
    surfaces: visible([
      boxAt<Tone>(
        "time of the disk",
        [left, disk.top],
        [right - left, disk.height],
        radius,
        "empty",
        {
          strength: there,
        },
      ),
      ...free.map(({ surface }) => surface),
      ...requests,
      ...chart.map(({ surface }) => surface),
    ]),
    lines: visible(lines),
    dots: visible(dots),
    labels: visible([
      written("disk", disk.name, "Disk", "text", there),
      written(
        "load",
        disk.load,
        `load ${Math.round(shot.load)}%`,
        "text",
        afterOther(shot.named) * there,
      ),
      written("requests", rows.name, `${COUNT} requests`, "text", there),
      ...free.map(({ label }) => label),
      written(
        "waiting",
        form.waiting,
        [
          { text: "total wait ", tone: "text" },
          { text: `${Math.round(waitingOf(pieces))} ms`, tone: "answer" },
        ],
        "text",
        afterOther(shot.waiting) * there,
      ),
      ...CLOCK.map((time, i) =>
        typeset<Tone>(
          `clock ${time}`,
          [x(time), form.clock.y],
          time === FRAME ? `${time} ms` : `${time}`,
          "muted",
          "data",
          {
            anchor: i === 0 ? "start" : time === FRAME ? "end" : "middle",
            size: form.clock.size,
            strength: there,
          },
        ),
      ),
      written("many", bars.name, "One request waits, on average", "text", many),
      written(
        "condition",
        bars.note,
        "one disk, equal work, requests at random times",
        "text",
        many,
      ),
      ...chart.flatMap(({ labels }) => labels),
    ]),
    areas: [],
  };
}
