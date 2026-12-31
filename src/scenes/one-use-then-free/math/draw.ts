/** The picture of a moment, in one of the two forms. */
import { boxAt, cornersOf } from "../../../math/cards";
import {
  type Area,
  type Dot,
  type Drawing,
  edgesOf,
  inkOn,
  type Label,
  type Part,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { joined as joinedLayers, type Layer, lineAround } from "../../../math/layers";
import { mix, mixAll, smooth, within } from "../../../math/motion";
import { areaOf, inMiddle, noteLines, pillsOf } from "../../../math/parts";
import { ASKED, COUNTS, type Moment, momentOf, NOTE_IDS, NOTES, type Shot } from "./film";
import type { Form, RunForm } from "./form";
import {
  CALLS,
  ENDS,
  endOf,
  FILE,
  isLinear,
  lineOfSlot,
  ownProgram,
  type Program,
  SIDES,
  type Side,
  SLOTS,
  type Slots,
  staysIn,
  UNUSED,
} from "./program";
import type { Tone } from "./tones";

/** The answers to the question "may the box go now?". */
export const ANSWERS = ["yes", "no", "not known"] as const;

interface Parts extends Layer<Tone> {
  readonly dots: readonly Dot<Tone>[];
}
const joined = (parts: readonly Partial<Parts>[]): Parts => ({
  ...joinedLayers<Tone>(parts),
  dots: parts.flatMap(({ dots }) => dots ?? []),
});

const ROUND = 1.6;
/** From a box to its line of code. */
const ROOM = 1.2;

/** Code in the color of the text. Each name in it has its own color. */
function inColors({ names }: Program, code: string, tone: Tone): readonly Part<Tone>[] {
  const sideOf = (text: string): Tone => SIDES.find((side) => names[side] === text) ?? tone;
  return code
    .split(new RegExp(`\\b(${names.first}|${names.second})\\b`))
    .filter((text) => text !== "")
    .map((text) => ({ text, tone: sideOf(text) }));
}

/** The middle of a line of the program. Also between two lines. */
const yOf = ({ top, step }: RunForm, line: number): number => top + (line - 1) * step;
/** The middle of the column of a name. */
const xOf = ({ left, width, bar }: RunForm, side: Side): number =>
  side === "first" ? left + bar[0] / 2 : left + width - bar[0] / 2;

interface Look {
  readonly strength: number;
  /** The lines that are buttons. Their words are in the middle of the button. */
  readonly button?: readonly [width: number, height: number];
}

/**
 * A program and its memory at a moment. The bar of a name starts at the line that makes its box. It grows
 * down with the time, and it ends at the line that takes the box.
 */
function drawRun(
  key: string,
  form: RunForm,
  program: Program,
  { time, shown, lives, missed }: Moment,
  { strength, button }: Look,
): Parts {
  const { left, width, bar, code: inset, size, number, name: nameSize } = form;
  const [across, high] = bar;
  const { lines, names, holds } = program;
  const runs = (line: number, from: number, to: number) =>
    smooth(within(time - line + 1, from, to));
  const codeAt = lines.map((line, i): Label<Tone> | null => {
    if (line === null) {
      return null;
    }
    const y = yOf(form, i + 1);
    const words = inColors(program, line.code, "text");
    const more = { size, strength: strength * afterOther(shown[i] ?? 0) } as const;
    return button !== undefined && line.uses !== undefined
      ? typeset<Tone>(
          `${key} code ${i}`,
          [left + width / 2, y + 0.32 * size],
          words,
          "text",
          "note",
          more,
        )
      : typeset<Tone>(`${key} code ${i}`, [left + inset, y + 0.32 * size], words, "text", "note", {
          ...more,
          anchor: "start",
        });
  });
  const edgeOf = (side: Side): number =>
    side === "first" ? left + across + ROOM : left + width - across - ROOM;

  const columns = SIDES.map((side): Partial<Parts> => {
    const { from, to, moves } = lives[side];
    const comes = runs(from, 0.45, 1);
    // The box is bright while the name has it. If it goes on, the other name gets it at the end of the line.
    const gone = to - 0.5 * moves;
    const light = 1 - smooth(within(time, gone, gone + 0.5));
    const x = xOf(form, side);
    const [top, bottom] = [
      yOf(form, from) - high / 2,
      yOf(form, Math.min(Math.max(time, from), to)) + high / 2,
    ];
    const there = strength * comes;
    return {
      surfaces: [
        boxAt<Tone>(
          `${key} box ${side}`,
          [x - across / 2, top],
          [across, bottom - top],
          ROUND,
          side,
          {
            light,
            strength: there,
          },
        ),
      ],
      labels: [
        inMiddle<Tone>(
          `${key} holds ${side}`,
          [x, yOf(form, from)],
          holds[side],
          inkOn(light),
          number,
          {
            strength: there,
          },
        ),
        typeset<Tone>(
          `${key} name ${side}`,
          [x, top - 0.3 * nameSize],
          names[side],
          side,
          "value",
          {
            size: nameSize,
            strength: there,
          },
        ),
      ],
    };
  });

  /** A line between the code and the column of a name. `miss`: there is no box at its end. */
  const link = (
    i: number,
    side: Side,
    part: number,
    does: "makes" | "uses",
    miss = 0,
  ): Partial<Parts> => {
    const text = codeAt[i];
    if (text === null || text === undefined) {
      return {};
    }
    const y = yOf(form, i + 1);
    const [start, end] =
      button !== undefined && does === "uses"
        ? [left + width / 2 - button[0] / 2, left + width / 2 + button[0] / 2]
        : edgesOf(text);
    const from = side === "first" ? start - ROOM : end + ROOM;
    const to = edgeOf(side) + (side === "first" ? -ROOM : ROOM);
    const there = strength * afterOther(shown[i] ?? 0) * smooth(within(part, 0, 0.15));
    const line = `${key} ${does} ${i}`;
    return {
      lines: [
        {
          key: line,
          points: [
            [from, y],
            [mix(from, to, part), y],
          ],
          width: 0.5,
          tone: side,
          strength: there,
        },
      ],
      dots: [
        {
          key: `${line} end`,
          at: [to, y],
          radius: 0.9,
          tone: side,
          strength: there * (1 - miss) * smooth(within(part, 0.85, 1)),
        },
      ],
    };
  };
  const links = lines.flatMap((line, i): readonly Partial<Parts>[] => {
    const isMove = line?.makes !== undefined && line.uses !== undefined;
    const miss = missed[i] ?? 0;
    return [
      ...(line?.uses === undefined
        ? []
        : [
            link(i, line.uses, runs(i + 1, 0.1, isMove ? 0.45 : 0.8), "uses", miss),
            // The place is empty: the box is gone.
            goneAt(
              form,
              `${key} gone ${i}`,
              i + 1,
              line.uses,
              strength * miss * runs(i + 1, 0.6, 1),
            ),
          ]),
      ...(line?.makes === undefined
        ? []
        : [link(i, line.makes, runs(i + 1, isMove ? 0.45 : 0.1, isMove ? 0.7 : 0.5), "makes")]),
    ];
  });

  const last = yOf(form, endOf(program) - 0.42);
  return joined([
    ...columns,
    ...links,
    {
      lines: [
        {
          key: `${key} last`,
          points: [
            [left, last],
            [left + width, last],
          ],
          width: 0.25,
          tone: "muted",
          strength,
        },
      ],
      labels: [
        ...codeAt.flatMap((text) => (text === null ? [] : [text])),
        typeset<Tone>(
          `${key} end`,
          [
            left + (button === undefined ? inset : width / 2),
            yOf(form, endOf(program)) + 0.32 * size,
          ],
          "end",
          "muted",
          "note",
          { size: 0.8 * size, strength, anchor: button === undefined ? "start" : "middle" },
        ),
      ],
    },
  ]);
}

/** The empty place of a box that is gone. */
function goneAt(
  form: RunForm,
  key: string,
  line: number,
  side: Side,
  strength: number,
): Partial<Parts> {
  const { bar, size } = form;
  const at: Place = [xOf(form, side), yOf(form, line)];
  return {
    lines: [
      lineAround<Tone>(
        key,
        [at[0] - bar[0] / 2, at[1] - bar[1] / 2],
        bar,
        0.3,
        "text",
        strength,
        ROUND,
      ),
    ],
    labels: [
      typeset<Tone>(`${key} words`, [at[0], at[1] + 0.3 * goneSize(size)], "gone", "text", "note", {
        size: goneSize(size),
        strength,
      }),
    ],
  };
}
const goneSize = (size: number): number => Math.min(0.75 * size, 4.2);

/** The words of the type system above a program. */
const judge = (key: string, form: RunForm, program: Program, strength: number): Partial<Parts> => ({
  labels: [
    typeset<Tone>(
      `${key} judged`,
      [form.left + form.code, yOf(form, 0) + 0.32 * form.size],
      isLinear(program) ? "allowed" : "refused",
      "text",
      "value",
      { size: 1.1 * form.size, strength, anchor: "start" },
    ),
  ],
});

/** How many boxes stay, in words beside the number. */
const saysCount = (boxes: number): string => (boxes === 1 ? "box stays" : "boxes stay");

function drawCount(
  { count, words }: Form,
  key: string,
  boxes: number,
  strength: number,
): Partial<Parts> {
  return {
    labels: [
      inMiddle<Tone>(key, count.at, `${boxes}`, "answer", count.size, {
        anchor: "start",
        strength,
      }),
      typeset<Tone>(`${key} words`, words.at, saysCount(boxes), "text", "name", {
        size: words.size,
        anchor: "start",
        strength,
      }),
    ],
  };
}

/** The last step: a program of the person. Each line that uses a name is a button. */
function drawOwn(form: Form, slots: Slots, strength: number) {
  const program = ownProgram(slots);
  const now = momentOf(program, endOf(program));
  const run = drawRun("own", form.own, program, now, { strength, button: form.button });
  const [across, high] = form.button;
  const { left, width, size } = form.own;
  const middle = left + width / 2;
  const buttons = SLOTS.map((_, i) => {
    const y = yOf(form.own, i + 3);
    const corner: Place = [middle - across / 2, y - high / 2];
    const isOn = slots[i] ?? false;
    const { code } = lineOfSlot(i);
    // The middle of the small letters. The middle of the button is a little higher.
    const struck = y + 0.06 * size;
    // A line that is off is still there to click, but it does not run.
    const parts: Partial<Parts> = isOn
      ? { surfaces: [boxAt<Tone>(`slot ${i}`, corner, form.button, ROUND, "button", { strength })] }
      : {
          lines: [
            lineAround<Tone>(`slot ${i} edge`, corner, form.button, 0.22, "muted", strength, ROUND),
            {
              key: `slot ${i} no`,
              points: [
                [middle - across / 2 + 2, struck],
                [middle + across / 2 - 2, struck],
              ],
              width: 0.3,
              tone: "muted",
              strength,
            },
          ],
          labels: [
            typeset<Tone>(`slot ${i} code`, [middle, y + 0.32 * size], code, "muted", "note", {
              size,
              strength,
            }),
          ],
        };
    const area: Area = {
      key: `slot ${i}`,
      corners: cornersOf(corner, form.button),
      label: `${isOn ? "Remove" : "Add"} line ${i + 3}: ${code}`,
      tabStop: true,
      set: { [`line${i + 3}`]: isOn ? 0 : 1 },
    };
    return { parts, area };
  });
  const { verdict } = form;
  return {
    parts: joined([
      ...buttons.map(({ parts }) => parts),
      run,
      drawCount(form, "own count", staysIn(program), strength),
      {
        labels: [
          typeset<Tone>(
            "own verdict",
            verdict.at,
            `Linear types ${isLinear(program) ? "allow" : "refuse"} this program.`,
            "text",
            "note",
            { size: verdict.size, anchor: "start", strength },
          ),
        ],
      },
    ]),
    areas: buttons.map(({ area }) => area),
  };
}

export function draw(form: Form, shot: Shot, slots: Slots, isFree: boolean): Drawing<Tone> {
  const { asks, counts, notes, pair, cover, judged, callsJudged } = shot;
  const yours = drawOwn(form, slots, afterOther(shot.own));
  const first: RunForm = mixAll(form.one, form.pair[0], pair);
  // On a phone, the first one must make place for the other end.
  const other = form.pair[1];
  const again = shot.again * smooth(within(pair, 0.9, 1));
  const answers = pillsOf<Tone>(form.answers, "answer", ANSWERS, afterOther(asks), {
    on: "dark",
    off: "text",
  });
  const coverTop = yOf(first, ASKED + 0.55);
  const parts = joined([
    ...(shot.once > 0
      ? [
          drawRun("once", first, ENDS.once, shot.left, { strength: afterOther(shot.once) }),
          judge("once", first, ENDS.once, afterOther(judged) * afterOther(shot.once)),
          judge("unused", first, UNUSED, afterOther(shot.unusedJudged) * afterOther(shot.once)),
          {
            surfaces: [
              boxAt<Tone>(
                "cover",
                [first.left + first.code - 2, coverTop],
                [first.width - 2 * first.code + 4, 1.9 * first.step],
                ROUND,
                "cover",
                { strength: afterOther(cover) * afterOther(shot.once) },
              ),
            ],
            labels: [
              typeset<Tone>(
                "cover words",
                [first.left + first.width / 2, yOf(first, ASKED + 1.5) + 0.3 * first.size],
                "later lines",
                "muted",
                "note",
                { size: first.size, strength: afterOther(cover) * afterOther(shot.once) },
              ),
            ],
          },
        ]
      : []),
    ...(again > 0
      ? [
          drawRun("again", other, ENDS.again, shot.right, { strength: again }),
          judge("again", other, ENDS.again, afterOther(judged) * again),
        ]
      : []),
    ...(shot.calls > 0
      ? [
          drawRun("calls", form.long, CALLS, shot.callsAt, { strength: afterOther(shot.calls) }),
          judge("calls", form.long, CALLS, afterOther(callsJudged) * afterOther(shot.calls)),
        ]
      : []),
    ...(shot.file > 0
      ? [drawRun("file", form.long, FILE, shot.fileAt, { strength: afterOther(shot.file) })]
      : []),
    ...COUNTS.map((boxes) => drawCount(form, `count ${boxes}`, boxes, afterOther(counts[boxes]))),
    yours.parts,
  ]);
  return {
    boxes: [],
    surfaces: visible([
      ...parts.surfaces,
      ...answers.map(
        ({ key, outline, strength }): Surface<Tone> => ({
          key,
          outline,
          tone: "button",
          light: 1,
          strength,
        }),
      ),
    ]),
    lines: visible(parts.lines),
    dots: visible(parts.dots),
    labels: visible([
      ...parts.labels,
      ...answers.map(({ text }) => text),
      ...NOTE_IDS.flatMap((id) =>
        noteLines<Tone>(`note ${id}`, form, NOTES[id], "text", afterOther(notes[id])),
      ),
    ]),
    areas: [
      ...(asks === 1 ? answers.map((pill) => areaOf(pill, { guess: pill.i + 1 })) : []),
      ...(isFree ? yours.areas : []),
    ],
  };
}
