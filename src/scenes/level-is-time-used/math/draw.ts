/** The picture of a moment, in one of the two forms. */
import {
  type Drawing,
  inkOn,
  type Label,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { within } from "../../../math/motion";
import { areaOf, inMiddle, type NoteForm, noteLines, piece, pillsOf } from "../../../math/parts";
import { NOTE_IDS, NOTES, type Shot } from "./film";
import { BETWEEN, COLUMNS, type Column, type Form, levelEnds, xOf, yOf } from "./form";
import type { Block, StateName } from "./moment";
import { LEVELS, OWN_END, STARTS } from "./run";
import type { Tone } from "./tones";

export interface Moment {
  readonly shot: Shot;
  readonly blocks: readonly Block[];
  /** The choice of the person in the last step. */
  readonly minute: number;
  readonly countsAll: boolean;
  readonly lifts: boolean;
}

export const NAMES: Readonly<Record<Column, string>> = {
  video: "Video",
  mail: "Mail",
  photo: "Photo",
  game: "Game",
};
/** The levels, and the CPU time that a job on this level has used. */
export const LEVEL_NAMES = ["Top", "Middle", "Bottom"] as const;
const LIMITS = STARTS.map((start, level) => {
  const next = STARTS[level + 1];
  return next === undefined ? `from ${start} min` : `${start} to ${next} min`;
});
/** The answers to the question. */
export const ANSWERS = ["At the top", "In the middle"] as const;
/** The buttons of the last step. The first one shows how the minutes go. */
const BUTTONS = ["Next minute", "Count all", "Lift at 5 min"] as const;
const AGAIN = "Start again";

const inPills = { on: "dark", off: "text" } as const;

interface Parts {
  readonly surfaces: readonly Surface<Tone>[];
  readonly labels: readonly Label<Tone>[];
}

/** The time that a job has used, minute below minute, and below it the block with its state. */
function partsOf(form: Form, shot: Shot, block: Block): Parts {
  const { id, column, counted, state } = block;
  const x = xOf(form, column);
  const strength = shot.seen * shot.placed[column] * block.strength;
  const [left, right] = [x - form.width / 2, x + form.width / 2];
  const at = yOf(form, counted);
  const boxOf = (top: number, bottom: number) =>
    piece(left, right, (top + bottom) / 2, bottom - top, form.radius);

  const used = Array.from({ length: Math.ceil(counted) }, (_, i): Surface<Tone> => {
    const [top, bottom] = [yOf(form, i), Math.min(at, yOf(form, i) + form.minute)];
    return {
      key: `used ${id} ${i}`,
      outline: boxOf(top, Math.max(top, bottom - BETWEEN)),
      tone: "work",
      light: 0,
      // It grows from nothing.
      strength: strength * within(counted - i, 0, 0.3),
    };
  });
  const outline = boxOf(at, at + form.minute - BETWEEN);
  const layer = (name: StateName, tone: Tone, light: number, k: number): Surface<Tone> => ({
    key: `${name} ${id}`,
    outline,
    tone,
    light,
    strength: strength * k,
  });
  const word = (name: StateName, tone: Tone): Label<Tone> =>
    inMiddle<Tone>(
      `${name} ${id} word`,
      [x, at + (form.minute - BETWEEN) / 2],
      name,
      tone,
      form.stateSize,
      { strength: strength * afterOther(state[name]) },
    );
  // The color of the next state comes over the color of the state before.
  const bright = Math.max(state.works, state.next);
  const covered = within(Math.max(bright, state.break), 0.6, 1);
  return {
    surfaces: [
      ...used,
      layer("waits", "wait", shot.waiting, (1 - covered) * (1 - state.done)),
      layer("break", "work", 0, within(state.break, 0, 0.4)),
      layer("works", "work", 1, bright),
    ],
    labels: [
      word("waits", inkOn(shot.waiting)),
      word("works", "dark"),
      word("next", "dark"),
      word("break", "text"),
      word("done", "muted"),
    ],
  };
}

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const { shot, blocks, minute, countsAll, lifts } = moment;
  const jobs = blocks.map((block) => partsOf(form, shot, block));

  const levels = LEVELS.map((_, level) => {
    const [top, bottom] = levelEnds(form, level);
    const middle = (top + bottom) / 2;
    return {
      surface: {
        key: `level ${level}`,
        outline: piece(...form.ends, middle, bottom - top, form.radius),
        tone: "empty",
        light: 0,
        strength: 1,
      } satisfies Surface<Tone>,
      labels: [
        typeset<Tone>(
          `level ${level} name`,
          [-form.half, middle],
          LEVEL_NAMES[level] ?? "",
          "text",
          "value",
          { size: form.levelSize, anchor: "start" },
        ),
        typeset<Tone>(
          `level ${level} limit`,
          [-form.half, middle + form.limitDown],
          LIMITS[level] ?? "",
          "muted",
          "note",
          { size: form.limitSize, anchor: "start" },
        ),
      ],
    };
  });

  const heads = COLUMNS.flatMap((column) => {
    // Of many mails, the last one that came.
    const last = blocks.findLast((block) => block.column === column);
    const strength = shot.seen * shot.there[column];
    const x = xOf(form, column);
    return [
      typeset<Tone>(`name ${column}`, [x, form.nameLine], NAMES[column], "text", "value", {
        size: form.nameSize,
        strength,
      }),
      ...(last === undefined
        ? []
        : [
            typeset<Tone>(
              `time ${column}`,
              [x, form.usedLine],
              `${last.used} min`,
              "text",
              "note",
              {
                size: form.usedSize,
                strength: strength * shot.placed[column] * last.strength,
              },
            ),
          ]),
    ];
  });

  const answers = pillsOf<Tone>(form.pills, "start", ANSWERS, afterOther(shot.start), inPills);
  const buttons = pillsOf<Tone>(
    form.pills,
    "button",
    [minute === OWN_END ? AGAIN : BUTTONS[0], BUTTONS[1], BUTTONS[2]],
    afterOther(shot.free),
    inPills,
    (i) => (i === 1 && countsAll) || (i === 2 && lifts),
  );
  const [side, height] = form.beside;
  const besidePills: NoteForm = { half: -side, note: { ...form.note, y: height } };

  return {
    boxes: [],
    surfaces: visible([
      ...levels.map(({ surface }) => surface),
      ...jobs.flatMap(({ surfaces }) => surfaces),
      ...[...answers, ...buttons].map(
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
      ...levels.flatMap(({ labels }) => labels),
      typeset<Tone>("times", [-form.half, form.usedLine], "CPU time", "muted", "note", {
        size: form.usedSize,
        anchor: "start",
      }),
      ...heads,
      ...jobs.flatMap(({ labels }) => labels),
      ...[...answers, ...buttons].map(({ text }) => text),
      ...NOTE_IDS.filter((id) => id !== "own" && id !== "noMails").flatMap((id) =>
        noteLines<Tone>(`note ${id}`, form, NOTES[id], "text", afterOther(shot.notes[id])),
      ),
      ...noteLines<Tone>(
        "note own",
        besidePills,
        NOTES[countsAll && lifts ? "noMails" : "own"],
        "text",
        afterOther(shot.notes.own),
      ),
    ]),
    areas: [
      ...(shot.start === 1 ? answers.map((pill) => areaOf(pill, { start: pill.i + 1 })) : []),
      ...(shot.free === 1
        ? buttons.map((pill) =>
            pill.i === 0
              ? areaOf(pill, { minute: minute === OWN_END ? 0 : minute + 1 })
              : areaOf(
                  pill,
                  pill.i === 1 ? { countsAll: pill.on ? 0 : 1 } : { lifts: pill.on ? 0 : 1 },
                  pill.on,
                ),
          )
        : []),
    ],
  };
}
