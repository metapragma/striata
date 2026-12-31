/** The picture of a moment, in one of the two forms. */
import { boxAt } from "../../../math/cards";
import {
  type Area,
  type Dot,
  type Drawing,
  type Line as DrawnLine,
  edgesOf,
  type Label,
  type Part,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { joined as joinedLayers, type Layer, lineAround } from "../../../math/layers";
import { mix, smooth, unit, within } from "../../../math/motion";
import { areaOf, choiceLayer, inMiddle, noteLines, type Pill, pillsOf } from "../../../math/parts";
import { NOTE_IDS, NOTES, RUN_IDS, RUNS, type Shot } from "./film";
import type { CodeForm, Form } from "./form";
import {
  givesTo,
  IN_BOX,
  isLinked,
  type Line,
  linesThatRun,
  namesMemory,
  outcomeOf,
  type Program,
  READS,
  type Result,
  reachesBox,
  type State,
  statesOf,
  VALUES,
} from "./rules";
import type { Tone } from "./tones";

/** The answers to the question "what does f(1) give?". The last one is right. */
export const ANSWERS = [`${IN_BOX + 1}`, "1", "it goes wrong"] as const;

interface Parts extends Layer<Tone> {
  readonly dots: readonly Dot<Tone>[];
  /** The values on their way. They lie over the lines. */
  readonly copies: readonly Partial<Layer<Tone>>[];
}
const joined = (parts: readonly Partial<Parts>[]): Parts => ({
  ...joinedLayers<Tone>(parts),
  dots: parts.flatMap(({ dots }) => dots ?? []),
  copies: parts.flatMap(({ copies }) => copies ?? []),
});

const ROUND = 2;
const EMPTY = "empty";

/** When the parts of a line of the program happen. The whole line is from 0 to 1. */
const TIMES = {
  /** A value goes from the box to the reader, and then it goes away. */
  copy: [0.08, 0.5],
  copied: [0.52, 0.64],
  /** The line gives its value, with its type. */
  given: [0.3, 0.6],
  /** An older result goes when the value has come into it. */
  old: [0.4, 0.54],
  givenAfterRead: [0.54, 0.8],
  typed: [0.6, 0.9],
  typedAfterRead: [0.75, 1],
  /** The result leaves, and then the box is freed. */
  leaves: [0, 0.6],
  freed: [0.6, 0.95],
  says: [0.75, 1],
} as const;
type Span = readonly [from: number, to: number];
const during = (k: number, [from, to]: Span): number => smooth(within(k, from, to));

/** The word on the value that is the result. */
const wordOf = (result: Result, program: Program): string =>
  result.is === "number" ? `${result.value}` : result.is === "pointer" ? program.name : "f";

const partsOfType = (result: Result): readonly Part<Tone>[] =>
  result.is === "pointer"
    ? [
        { text: "pointer to ", tone: "ink" },
        { text: "m", tone: "memory" },
      ]
    : [{ text: result.is === "number" ? "number" : "number → number", tone: "ink" }];

/**
 * The value of the box on its way into its reader. It starts at the right side of the box and goes to the
 * middle of the reader. Nothing is in an empty box, and the reader finds this.
 */
function copyOf(
  key: string,
  { size, text }: Form["copy"],
  isEmpty: boolean,
  k: number,
  [from, to]: readonly [from: number, to: number],
  y: number,
  strength: number,
): Partial<Layer<Tone>> {
  const x = mix(from + size[0] / 2 + 0.8, to, during(k, TIMES.copy));
  const there = strength * during(k, [0, 0.1]) * (1 - during(k, TIMES.copied));
  const [word, tone, letters] = isEmpty
    ? ([EMPTY, "ink", 0.62 * text] as const)
    : ([`${IN_BOX}`, "dark", text] as const);
  return {
    surfaces: visible([
      boxAt<Tone>(
        `${key} copy`,
        [x - size[0] / 2, y - size[1] / 2],
        size,
        ROUND,
        isEmpty ? "empty" : "memory",
        { strength: there },
      ),
    ]),
    labels: visible([
      inMiddle<Tone>(`${key} copy value`, [x, y], word, tone, letters, { strength: there }),
    ]),
  };
}

/** The block, the box, the result and its type, while a program runs. `named`: how well its effect shows. */
function drawBlock(
  key: string,
  form: Form,
  program: Program,
  effects: boolean,
  time: number,
  named: number,
  strength: number,
): Parts {
  const { frame, name, box, card, type, copy } = form;
  const states = statesOf(program, effects);
  const i = Math.max(0, Math.min(Math.ceil(time) - 1, program.lines.length - 1));
  const k = unit(time - i);
  const [now, next] = [states[i], states[i + 1]];
  const act = program.lines[i]?.act;
  if (now === undefined || next === undefined || act === undefined) {
    return joined([]);
  }
  const opened = strength * (now.open || now.isOut ? 1 : during(k, [0, 0.8]));
  const freed = now.box === "empty" ? 1 : next.box === "empty" ? during(k, TIMES.freed) : 0;
  const boxed =
    now.box !== "none" ? strength : next.box === "none" ? 0 : strength * during(k, [0.1, 0.8]);

  const [left, top] = box.at;
  const [width, height] = box.size;
  const middle: Place = [left + width / 2, top + height / 2];
  const right = left + width;
  const boxParts: readonly Partial<Parts>[] = [
    {
      lines: [
        // The frame of the block is quiet after its end.
        lineAround<Tone>(
          `${key} frame`,
          frame.at,
          frame.size,
          0.7,
          { from: "memory", to: "empty", k: freed },
          opened,
          4,
        ),
      ],
      surfaces: [
        boxAt<Tone>(`${key} box`, box.at, box.size, ROUND, "memory", {
          strength: boxed * (1 - smooth(within(freed, 0.5, 1))),
        }),
        boxAt<Tone>(`${key} empty box`, box.at, box.size, ROUND, "empty", {
          strength: boxed * smooth(within(freed, 0, 0.5)),
        }),
      ],
      labels: [
        typeset<Tone>(
          `${key} memory`,
          name.at,
          [{ text: "m", tone: { from: "memory", to: "muted", k: freed } }],
          "memory",
          "name",
          { size: name.size, anchor: "start", strength: opened },
        ),
        inMiddle<Tone>(`${key} box value`, middle, `${IN_BOX}`, "dark", box.text, {
          strength: boxed * (1 - smooth(within(freed, 0, 0.5))),
        }),
        inMiddle<Tone>(`${key} box empty`, middle, EMPTY, "ink", 0.52 * box.text, {
          strength: boxed * smooth(within(freed, 0.5, 1)),
        }),
      ],
    },
  ];

  /** The place of the result. If the check refuses it, it goes a little to the right and comes back. */
  const x = next.isOut
    ? mix(card.inside, card.outside, now.isOut ? 1 : during(k, TIMES.leaves))
    : next.isRefused
      ? mix(card.inside, card.stop, 4 * smooth(k) * (1 - smooth(k)))
      : card.inside;
  const cardLeft = x - card.size[0] / 2;
  const reads =
    (act.does === "gives" && act.reads) ||
    (act.does === "uses" && next.isOut && now.result !== null && reachesBox(now.result, act.x));

  /** A result comes with a line, and an older one goes. */
  const resultParts = (result: Result, old: Result | null): Partial<Parts> => {
    const isNew = old !== result;
    const isAfterRead = act.does === "gives" && act.reads;
    const comes = isNew ? during(k, isAfterRead ? TIMES.givenAfterRead : TIMES.given) : 1;
    const typed = isNew ? during(k, isAfterRead ? TIMES.typedAfterRead : TIMES.typed) : 1;
    const goes = isNew && old !== null ? 1 - during(k, TIMES.old) : 0;
    const word = (one: Result, shown: number) =>
      inMiddle<Tone>(
        `${key} result ${one.is}`,
        [x, middle[1]],
        wordOf(one, program),
        "dark",
        card.text,
        { strength: strength * shown },
      );
    const typeWords = (one: Result, shown: number): readonly Label<Tone>[] => [
      typeset<Tone>(`${key} type ${one.is}`, [x, type.first], partsOfType(one), "ink", "note", {
        size: type.size,
        strength: strength * shown,
      }),
      ...(one.is === "function" && namesMemory(one, effects)
        ? [
            typeset<Tone>(
              `${key} effect`,
              [x, type.second],
              [
                { text: "reads ", tone: "answer" },
                { text: "m", tone: "memory" },
              ],
              "answer",
              "note",
              { size: type.size, strength: strength * shown * named },
            ),
          ]
        : []),
    ];
    const link = (one: Result, shown: number): readonly DrawnLine<Tone>[] =>
      isLinked(one)
        ? [
            {
              key: `${key} link`,
              points: [
                [cardLeft, middle[1]],
                [mix(cardLeft, right, smooth(within(shown, 0, 0.7))), middle[1]],
              ],
              width: 0.5,
              tone: "ink",
              strength: strength * smooth(within(shown, 0, 0.2)),
            },
          ]
        : [];
    const end = (one: Result, shown: number): readonly Dot<Tone>[] =>
      isLinked(one)
        ? [
            {
              key: `${key} link end`,
              at: [right, middle[1]],
              radius: 0.055 * width,
              tone: "ink",
              strength: strength * smooth(within(shown, 0.6, 1)),
            },
          ]
        : [];
    const shows: readonly (readonly [Result, number, number])[] = [
      ...(old !== null && isNew ? [[old, goes, goes] as const] : []),
      [result, comes, typed],
    ];
    return {
      surfaces: [
        boxAt<Tone>(
          `${key} result`,
          [cardLeft, middle[1] - card.size[1] / 2],
          card.size,
          ROUND,
          "value",
          { strength: strength * (old === null ? comes : 1) },
        ),
      ],
      lines: shows.flatMap(([one, shown]) => link(one, shown)),
      dots: shows.flatMap(([one, shown]) => end(one, shown)),
      labels: shows.flatMap(([one, shown, told]) => [word(one, shown), ...typeWords(one, told)]),
    };
  };

  return joined([
    ...boxParts,
    ...(next.result === null ? [] : [resultParts(next.result, now.result)]),
    ...(reads
      ? [
          {
            copies: [copyOf(key, copy, now.box === "empty", k, [right, x], middle[1], strength)],
          },
        ]
      : []),
  ]);
}

/** What stands beside a line that has run: the result of a use, or that the check refuses the block. */
function saysOf({ act }: Line, state: State, next: State): string | null {
  if (act.does === "ends" && next.isRefused) {
    return "refused";
  }
  if (act.does !== "uses" || state.result === null || state.isRefused) {
    return null;
  }
  const gives = givesTo(state.result, act.x, null);
  return gives === null ? "goes wrong" : `is ${gives}`;
}

/** The code. A line is quiet until it runs. */
function drawCode(
  key: string,
  { left, top, step, size, inside }: CodeForm,
  program: Program,
  effects: boolean,
  time: number,
  strength: number,
): Partial<Parts> {
  const states = statesOf(program, effects);
  const text = (name: string, at: Place, words: readonly Part<Tone>[], shown: number) =>
    typeset<Tone>(`${key} ${name}`, at, words, "ink", "note", {
      size,
      strength: strength * shown,
      anchor: "start",
    });
  return {
    labels: program.lines.flatMap((line, i) => {
      const [state, next] = [states[i], states[i + 1]];
      if (state === undefined || next === undefined) {
        return [];
      }
      const runs = time - i;
      const bright = smooth(within(runs, 0, 0.15));
      const isInside = line.act.does === "makes" || line.act.does === "gives";
      // The name of the memory has the color of the block, and the value in the box, too.
      const parts = line.code
        .split(/(\bm\b|7)/)
        .filter((part) => part !== "")
        .map(
          (part): Part<Tone> => ({
            text: part,
            tone: { from: "muted", to: /^[m7]$/.test(part) ? "memory" : "ink", k: bright },
          }),
        );
      const y = top + i * step;
      const code = text(`line ${i}`, [left + (isInside ? inside : 0), y], parts, 1);
      const says = saysOf(line, state, next);
      return [
        code,
        ...(says === null
          ? []
          : [
              text(
                `says ${i}`,
                [edgesOf(code)[1] + 0.8 * size, y],
                [{ text: says, tone: says.startsWith("is") ? "muted" : "ink" }],
                during(runs, TIMES.says),
              ),
            ]),
      ];
    }),
  };
}

/** What the person sets: what leaves the block (a place in `VALUES`), and if the types have effects. */
export interface Own {
  readonly value: number;
  readonly effects: number;
}
/** The first picture of the last step: a function leaves, and its type does not say what it reads. */
export const OWN: Own = { value: 2, effects: 0 };
export const ownOf = ({ value, effects }: Own) => ({
  program: VALUES[value] ?? READS,
  effects: effects === 1,
});
export const ownOutcome = (own: Own) => outcomeOf(ownOf(own).program, ownOf(own).effects);
const VALUE_WORDS = ["8", "q", "f reads", "f may read", "f holds"] as const;
const EFFECT_WORDS = ["off", "on"] as const;

/** The last step. */
function drawOwn(form: Form, own: Own, strength: number) {
  const { program, effects } = ownOf(own);
  const pills = (place: Form["values"], key: string, words: readonly string[], on: number) =>
    pillsOf<Tone>(place, key, words, strength, { on: "ink", off: "muted" }, (i) => i === on);
  const values = pills(form.values, "value", VALUE_WORDS, own.value);
  const switches = pills(form.effects, "effects", EFFECT_WORDS, own.effects);
  const area = (pill: Pill<Tone>, key: keyof Own, label: string): Area => ({
    ...areaOf(pill, { [key]: pill.i }, pill.on && own[key] !== OWN[key]),
    label,
  });
  return {
    areas: [
      ...values.map((pill) => area(pill, "value", `Let ${pill.words} leave`)),
      ...switches.map((pill) => area(pill, "effects", `Effects ${pill.words}`)),
    ],
    parts: joined([
      choiceLayer<Tone>([...values, ...switches], { filled: "button", edge: "muted" }),
      {
        labels: [
          typeset<Tone>("effects title", form.effects.title, "effects", "ink", "note", {
            size: form.effects.size,
            anchor: "start",
            strength,
          }),
        ],
      },
      ...drawRun("own", form, program, effects, linesThatRun(program, effects), 1, strength),
    ]),
  };
}

/** A program with its block. */
const drawRun = (
  key: string,
  form: Form,
  program: Program,
  effects: boolean,
  time: number,
  named: number,
  strength: number,
): readonly Partial<Parts>[] =>
  strength > 0
    ? [
        drawCode(key, form.code, program, effects, time, strength),
        drawBlock(key, form, program, effects, time, named, strength),
      ]
    : [];

export function draw(form: Form, shot: Shot, own: Own, isFree: boolean): Drawing<Tone> {
  const { asks, notes } = shot;
  const yours = shot.own > 0 ? drawOwn(form, own, afterOther(shot.own)) : null;
  const answers = pillsOf<Tone>(form.answers, "answer", ANSWERS, afterOther(asks), {
    on: "dark",
    off: "ink",
  });
  const parts = joined([
    ...RUN_IDS.flatMap((id) => {
      const { program, effects } = RUNS[id];
      const named = id === "effect" ? shot.named : 1;
      return drawRun(id, form, program, effects, shot.at[id], named, afterOther(shot.runs[id]));
    }),
    yours?.parts ?? {},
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
        noteLines<Tone>(`note ${id}`, form, NOTES[id], "ink", afterOther(notes[id])),
      ),
    ]),
    moving: { plates: [], ...joinedLayers<Tone>(parts.copies) },
    areas: [
      ...(asks === 1 ? answers.map((pill) => areaOf(pill, { guess: pill.i + 1 })) : []),
      ...(isFree ? (yours?.areas ?? []) : []),
    ],
  };
}
