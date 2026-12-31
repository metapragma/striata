/** The picture of a moment, in one of the two forms. */
import { boxAt, cornersOf } from "../../../math/cards";
import {
  type Area,
  type Dot,
  type Drawing,
  edgesOf,
  type Part,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { joined as joinedLayers, type Layer, lineAround } from "../../../math/layers";
import { mix, smooth, unit, within } from "../../../math/motion";
import { areaOf, inMiddle, noteLines, pillsOf } from "../../../math/parts";
import { NOTE_IDS, NOTES, type Shot } from "./film";
import type { CodeForm, Form, MemoryForm } from "./form";
import {
  type Act,
  CALLS,
  CAT,
  falseIn,
  isFalse,
  isRefused,
  type Memory,
  memoriesOf,
  NAMES,
  NOTHING,
  ONE,
  ownProgram,
  type Program,
  putBy,
  SHARED,
  TWO,
  type Type,
  VALUES,
  type Value,
} from "./memory";
import type { Tone } from "./tones";

/** The answers to the question "what does p find now?". */
export const ANSWERS = ["7", '"cat"', "nothing"] as const;

interface Parts extends Layer<Tone> {
  readonly dots: readonly Dot<Tone>[];
  /** The values on their way. They lie over the lines. */
  readonly cards: readonly Partial<Layer<Tone>>[];
}
const joined = (parts: readonly Partial<Parts>[]): Parts => ({
  ...joinedLayers<Tone>(parts),
  dots: parts.flatMap(({ dots }) => dots ?? []),
  cards: parts.flatMap(({ cards }) => cards ?? []),
});

const ROUND = 2;
/** The text on a surface of a type. An empty box is dark, so its text is light. */
const inkOf = (type: Type): Tone => (type === "empty" ? "ink" : "dark");

/** When the parts of a line of the program happen. The whole line is from 0 to 1. */
const WAY = { writes: [0.12, 0.6], reads: [0.12, 0.56] } as const;
/** When a value starts to go: a write is over soon, and a read stays at the note for a moment. */
const GOES = { writes: 0.6, reads: 0.8 } as const;
/** The box and the note of the writer change together. So this note is never false. */
const ARRIVES = [0.58, 0.84] as const;
const SAID = [0.84, 1] as const;

/** A box or a note that changes its type: the new color comes over the old one, and then the old one goes. */
function turned(
  key: string,
  corner: Place,
  size: readonly [width: number, height: number],
  [from, to]: readonly [from: Type, to: Type],
  k: number,
  strength: number,
): readonly Surface<Tone>[] {
  const box = (type: Type, shown: number) =>
    boxAt<Tone>(`${key} ${type}`, corner, size, ROUND, type, { strength: strength * shown });
  return from === to
    ? [box(to, 1)]
    : [box(from, 1 - smooth(within(k, 0.5, 1))), box(to, smooth(within(k, 0, 0.5)))];
}
/** The words in a box or in a note: the old ones go, and then the new ones come. */
const wordsOf = (
  key: string,
  at: Place,
  [from, to]: readonly [from: Value, to: Value],
  k: number,
  { size, empty }: { readonly size: number; readonly empty: number },
  strength: number,
): Partial<Parts> => {
  // The word in an empty box is not a value, and it is long. So it is smaller there.
  const words = ({ shows, type }: Value, shown: number) =>
    inMiddle<Tone>(`${key} ${shows}`, at, shows, inkOf(type), type === "empty" ? empty : size, {
      strength: strength * shown,
    });
  return {
    labels:
      from.shows === to.shows
        ? [words(to, 1)]
        : [words(from, 1 - smooth(within(k, 0, 0.5))), words(to, smooth(within(k, 0.5, 1)))],
  };
};

/** The height of a row, and the end of a line that goes from a height to a box. */
interface Places {
  readonly rowAt: (row: number) => number;
  readonly endOf: (to: number, y: number) => number;
}

/**
 * The pointers, their notes and the boxes, while a program runs. `time`: how many lines have run. `rows`:
 * the places for the pointers.
 */
function drawMemory(
  key: string,
  form: MemoryForm,
  program: Program,
  time: number,
  rows: number,
  strength: number,
): Parts {
  const { names, from: start, to: end, middle, gap, box, tag, along, text } = form;
  const memories = memoriesOf(program);
  const i = Math.max(0, Math.min(Math.ceil(time) - 1, program.lines.length - 1));
  const k = unit(time - i);
  const [now, next] = [memories[i] ?? program.start, memories[i + 1] ?? program.start];
  const line = program.lines[i];
  const act = line === undefined || now === next ? null : line.act;
  const put = act === null ? null : putBy(act);
  /** How far the box and the note of the writer are on the way to the new type. */
  const turns = act?.does === "frees" ? within(k, 0.1, 0.8) : within(k, ...ARRIVES);

  const rowAt = (row: number): number => middle + (row - (rows - 1) / 2) * gap;
  const boxes = next.boxes.length;
  const boxRow = (j: number): number => (boxes > 1 ? rowAt(j) : middle);
  /** The end of a line at its box. The lines to one box end close to each other. */
  const endOf = (to: number, y: number): number => mix(boxRow(to), y, 0.24);

  const boxParts = next.boxes.map((value, j): Partial<Parts> => {
    const old = now.boxes[j] ?? value;
    const there = strength * (now.boxes[j] === undefined ? smooth(within(k, 0, 0.35)) : 1);
    const y = boxRow(j);
    return joined([
      {
        surfaces: turned(
          `${key} box ${j}`,
          [end, y - box[1] / 2],
          box,
          [old.type, value.type],
          turns,
          there,
        ),
      },
      wordsOf(
        `${key} value ${j}`,
        [end + box[0] / 2, y],
        [old, value],
        turns,
        { size: text.value, empty: text.name },
        there,
      ),
    ]);
  });

  const pointers = next.pointers.map((pointer, row): Partial<Parts> => {
    const isNew = now.pointers[row] === undefined;
    const old = now.pointers[row] ?? pointer;
    const isCopy = isNew && act?.does === "copies";
    // A copy starts at the first pointer and goes down to its own row.
    const y = isCopy ? mix(rowAt(0), rowAt(row), smooth(within(k, 0.1, 0.9))) : rowAt(row);
    const grows = isNew && !isCopy;
    const there = strength * (isCopy ? smooth(within(k, 0.1, 0.3)) : 1);
    const part = grows ? smooth(within(k, 0.3, 0.9)) : 1;
    const named =
      there * (grows ? smooth(within(k, 0.1, 0.4)) : isCopy ? smooth(within(k, 0.4, 0.7)) : 1);
    const noted = there * (grows ? smooth(within(k, 0.3, 0.6)) : 1);
    const written =
      there * (grows ? smooth(within(k, 0.7, 1)) : isCopy ? smooth(within(k, 0.4, 0.7)) : 1);
    const stop = endOf(pointer.to, y);
    const at = (part_: number): Place => [mix(start, end, part_), mix(y, stop, part_)];
    const [x, tagY] = at(along);
    const corner: Place = [x - tag[0] / 2, tagY - tag[1] / 2];
    const half = tag[0] / 2 / (end - start);
    const turn = put?.by === row ? turns : 1;
    const note = (type: Type): Value => ({ shows: type, type });
    const wrong = mix(
      Number(!isNew && isFalse(now, old)),
      Number(isFalse(next, pointer)),
      smooth(within(k, ...SAID)),
    );
    const above = tagY - tag[1] / 2 - 0.42 * text.word;
    /** The word above a note. */
    const word = (words: string, shown: number) =>
      typeset<Tone>(`${key} ${words} ${row}`, [x, above], words, "ink", "note", {
        size: text.word,
        strength: shown,
      });
    const sharing = mix(Number(now.shared), Number(next.shared), k);
    return joined([
      {
        lines: [
          // The line has two pieces, because the note lies between them.
          ...(
            [
              ["line", 0, along - half],
              ["to box", along + half, 1],
            ] as const
          ).map(([name, first, last]) => ({
            key: `${key} ${name} ${row}`,
            points: [at(first), at(Math.max(first, Math.min(part, last)))],
            width: 0.5,
            tone: "ink" as const,
            strength: there * smooth(within(part, first, first + 0.1)),
          })),
          lineAround<Tone>(
            `${key} ring ${row}`,
            [corner[0] - 1.2, corner[1] - 1.2],
            [tag[0] + 2.4, tag[1] + 2.4],
            0.4,
            "ink",
            strength * wrong,
            ROUND + 1,
          ),
        ],
        dots: [
          {
            key: `${key} end ${row}`,
            at: at(1),
            radius: 1,
            tone: "ink",
            strength: there * smooth(within(part, 0.9, 1)),
          },
        ],
        labels: [
          inMiddle<Tone>(`${key} name ${row}`, [names, y], pointer.name, "ink", text.name, {
            strength: named,
          }),
          word("false", strength * afterOther(wrong)),
          // With the rule, a pointer without `share` is always the only one.
          ...(program.hasRule
            ? [
                word("only pointer", written * afterOther(1 - sharing)),
                word("shared", written * afterOther(sharing)),
              ]
            : []),
        ],
        surfaces: turned(`${key} note ${row}`, corner, tag, [old.note, pointer.note], turn, noted),
      },
      wordsOf(
        `${key} type ${row}`,
        [x, tagY - 0.05 * text.tag],
        [note(old.note), note(pointer.note)],
        turn,
        { size: text.tag, empty: text.tag },
        written,
      ),
    ]);
  });

  return joined([
    ...boxParts,
    ...pointers,
    cardOf(key, form, [now, next], line?.act ?? null, k, strength, { rowAt, endOf }),
  ]);
}

/** A value on its way: a write takes it from the note to the box, and a read takes it from the box to the note. */
function cardOf(
  key: string,
  { from, to, tag, along, card, text }: MemoryForm,
  [now, next]: readonly [Memory, Memory],
  act: Act | null,
  k: number,
  strength: number,
  { rowAt, endOf }: Places,
): Partial<Parts> {
  if (act?.does !== "reads" && act?.does !== "writes") {
    return {};
  }
  const pointer = now.pointers[act.by];
  const value =
    act.does === "writes" ? (now === next ? null : act.value) : now.boxes[pointer?.to ?? -1];
  if (pointer === undefined || value === undefined || value === null) {
    return {};
  }
  const y = rowAt(act.by);
  const [first, last] = [
    mix(from, to, along) + tag[0] / 2 + card[0] / 2 + 1,
    to - card[0] / 2 - 1.4,
  ];
  const [comes, comesTo] = WAY[act.does];
  const goes = GOES[act.does];
  const way = smooth(within(k, comes, comesTo));
  const x = act.does === "reads" ? mix(last, first, way) : mix(first, last, way);
  const at: Place = [x, mix(y, endOf(pointer.to, y), (x - from) / (to - from))];
  const there =
    strength *
    smooth(within(k, comes - 0.1, comes + 0.05)) *
    (1 - smooth(within(k, goes, goes + 0.14)));
  const corner: Place = [at[0] - card[0] / 2, at[1] - card[1] / 2];
  const words = inMiddle<Tone>(`${key} card value`, at, value.shows, inkOf(value.type), text.card, {
    strength: there,
  });
  return {
    cards: [
      {
        surfaces: visible([
          boxAt<Tone>(`${key} card`, corner, card, ROUND, value.type, { strength: there }),
        ]),
        labels: visible([words]),
      },
    ],
  };
}

/** What stands beside a line that has run: the result of a read, or that the rule refuses the line. */
function saysOf({ hasRule }: Program, memory: Memory, act: Act): string | null {
  if (hasRule && isRefused(memory, act)) {
    return "refused";
  }
  if (act.does !== "reads") {
    return null;
  }
  const pointer = memory.pointers[act.by];
  const value = memory.boxes[pointer?.to ?? -1];
  return pointer === undefined || value === undefined || isFalse(memory, pointer)
    ? "goes wrong"
    : `is ${Number(value.shows) + 1}`;
}

/**
 * The code. A line of a program is quiet until it runs, and the lines of a function are always bright.
 * `next`: how bright the next line is before it runs.
 */
function drawCode(
  key: string,
  { left, top, step, size, inside }: CodeForm,
  program: Program,
  time: number,
  next: number,
  strength: number,
): Partial<Parts> {
  const memories = memoriesOf(program);
  const isFunction = program.header !== null;
  const text = (name: string, at: Place, words: string | readonly Part<Tone>[], shown: number) =>
    typeset<Tone>(`${key} ${name}`, at, words, "ink", "note", {
      size,
      strength: strength * shown,
      anchor: "start",
    });
  const labels = program.lines.flatMap(({ code, act }, i) => {
    const y = top + (i + Number(isFunction)) * step;
    const runs = time - i;
    const bright = isFunction
      ? 1
      : Math.max(smooth(within(runs, 0, 0.15)), next * Number(runs >= 0 && runs < 1));
    // A value has the color of its type.
    const parts = code
      .split(/("\w+"|\b[78]\b)/)
      .filter((part) => part !== "")
      .map((part): Part<Tone> => {
        const tone: Tone = part.startsWith('"') ? "text" : /^[78]$/.test(part) ? "number" : "ink";
        return { text: part, tone: { from: "muted", to: tone, k: bright } };
      });
    const line = text(`line ${i}`, [left + (isFunction ? inside : 0), y], parts, 1);
    const says = saysOf(program, memories[i] ?? program.start, act);
    return [
      line,
      ...(says === null || isFunction
        ? []
        : [
            text(
              `says ${i}`,
              [edgesOf(line)[1] + 0.8 * size, y],
              [{ text: says, tone: says.startsWith("is") ? "muted" : "ink" }],
              smooth(within(runs, 0.85, 1)),
            ),
          ]),
    ];
  });
  return {
    labels: [
      ...(program.header === null ? [] : [text("header", [left, top], program.header, 1)]),
      ...labels,
    ],
  };
}

/** How many notes are false, in words beside the number. */
const saysCount = (count: number): string => (count === 1 ? "false note" : "false notes");

const drawCount = (
  key: string,
  { at, size }: Form["count"],
  words: Form["words"],
  count: number,
  strength: number,
): Partial<Parts> => ({
  labels: [
    inMiddle<Tone>(key, at, `${count}`, "answer", size, { anchor: "start", strength }),
    typeset<Tone>(`${key} words`, words.at, saysCount(count), "ink", "name", {
      size: words.size,
      anchor: "start",
      strength,
    }),
  ],
});

/** What the person sets: how many pointers, which one writes, and which value. */
export interface Own {
  readonly pointers: number;
  /** From 1 on. */
  readonly writer: number;
  /** A place in `VALUES`. */
  readonly value: number;
}
/** The first picture of the last step. In the film `q` writes, so here it is `p`: then the note of `q` is false. */
export const OWN: Own = { pointers: 2, writer: 1, value: 1 };
/** If the pointer that writes is not there any more, the last one writes. */
const ownOf = ({ pointers, writer, value }: Own) =>
  ownProgram(pointers, Math.min(writer, pointers) - 1, VALUES[value] ?? CAT);
/** The number of the false notes in the last step. */
export const ownFalse = (own: Own): number => falseIn(memoriesOf(ownOf(own)).at(-1) ?? NOTHING);

/** The last step. */
function drawOwn(form: Form, own: Own, strength: number) {
  const program = ownOf(own);
  const { own: memory, button, title } = form;
  const [line] = program.lines;
  const writer = Math.min(own.writer, own.pointers);
  const isWrong = line !== undefined && isRefused(program.start, line.act);
  const pills = (place: Form["counts"], key: string, words: readonly string[], on: number) =>
    pillsOf<Tone>(place, key, words, strength, { on: "ink", off: "muted" }, (i) => i === on);
  const counts = pills(
    form.counts,
    "pointers",
    NAMES.map((_, i) => `${i + 1}`),
    own.pointers - 1,
  );
  const values = pills(
    form.values,
    "value",
    VALUES.map(({ shows }) => shows),
    own.value,
  );
  const buttons = program.start.pointers.map(({ name }, row) => {
    const y = memory.middle + (row - (NAMES.length - 1) / 2) * memory.gap;
    const corner: Place = [memory.names - button[0] / 2, y - button[1] / 2];
    return { name, row, corner, isOn: row + 1 === writer };
  });
  const areas: readonly Area[] = [
    ...counts.map((pill) => ({
      ...areaOf(
        pill,
        { pointers: pill.i + 1 },
        pill.i + 1 === own.pointers && own.pointers !== OWN.pointers,
      ),
      label: `${pill.i + 1} ${pill.i === 0 ? "pointer" : "pointers"}`,
    })),
    ...values.map((pill) => ({
      ...areaOf(pill, { value: pill.i }, pill.i === own.value && own.value !== OWN.value),
      label: `Write ${pill.words}`,
    })),
    ...buttons.map(({ name, row, corner }) => ({
      key: `writer ${name}`,
      corners: cornersOf(corner, button),
      label: `Write through ${name}`,
      tabStop: true,
      set: { writer: row + 1 },
      pressed: row + 1 === own.writer && own.writer !== OWN.writer,
    })),
  ];
  const edge = (key: string, outline: readonly Place[]) => ({
    key: `${key} edge`,
    points: [...outline, ...outline.slice(0, 2)],
    width: 0.22,
    tone: "muted" as const,
    strength,
  });
  const words = (key: string, at: Place, text: string, size: number) =>
    typeset<Tone>(key, at, text, "ink", "note", { size, anchor: "start", strength });
  return {
    areas,
    parts: joined([
      {
        surfaces: [
          ...[...counts, ...values].flatMap(({ key, outline, on }): Surface<Tone>[] =>
            on ? [{ key, outline, tone: "button", light: 1, strength }] : [],
          ),
          ...buttons.flatMap(({ name, corner, isOn }) =>
            isOn
              ? [boxAt<Tone>(`writer ${name}`, corner, button, ROUND, "button", { strength })]
              : [],
          ),
        ],
        lines: [
          ...[...counts, ...values].flatMap(({ key, outline, on }) =>
            on ? [] : [edge(key, outline)],
          ),
          ...buttons.flatMap(({ name, corner, isOn }) =>
            isOn
              ? []
              : [
                  lineAround<Tone>(
                    `writer ${name} edge`,
                    corner,
                    button,
                    0.22,
                    "muted",
                    strength,
                    ROUND,
                  ),
                ],
          ),
        ],
        labels: [
          ...[...counts, ...values].map(({ text }) => text),
          words("pointers title", form.counts.title, "pointers", title),
          words("value title", form.values.title, "write", title),
          words(
            "own verdict",
            form.verdict.at,
            `So the rule ${isWrong ? "refuses" : "allows"} ${line?.code}.`,
            form.verdict.size,
          ),
        ],
      },
      drawMemory("own", memory, program, 1, NAMES.length, strength),
      drawCount("own count", form.ownCount, form.ownWords, ownFalse(own), strength),
    ]),
  };
}

export function draw(form: Form, shot: Shot, own: Own, isFree: boolean): Drawing<Tone> {
  const { asks, notes } = shot;
  const yours = shot.own > 0 ? drawOwn(form, own, afterOther(shot.own)) : null;
  const answers = pillsOf<Tone>(form.answers, "answer", ANSWERS, afterOther(asks), {
    on: "dark",
    off: "ink",
  });
  /** A program with its memory. */
  const run = (
    key: string,
    program: Program,
    time: number,
    rows: number,
    strength: number,
    next = 0,
  ): readonly Partial<Parts>[] =>
    strength > 0
      ? [
          drawCode(key, form.code, program, time, next, strength),
          drawMemory(key, form.memory, program, time, rows, strength),
        ]
      : [];
  const calls = afterOther(shot.calls);
  const parts = joined([
    ...run("two", TWO, shot.twoAt, 2, afterOther(shot.two), shot.next),
    ...(calls > 0
      ? [
          drawCode("call", form.code, CALLS.apart, shot.callsAt, 0, calls),
          ...form.calls.flatMap((call, i) => [
            drawMemory(
              `call ${i + 1}`,
              call,
              i === 0 ? CALLS.apart : CALLS.same,
              shot.callsAt,
              2,
              calls,
            ),
            {
              labels: [
                typeset<Tone>(`call ${i + 1} title`, call.title, `call ${i + 1}`, "ink", "note", {
                  size: call.text.word,
                  anchor: "start",
                  strength: calls,
                }),
              ],
            },
          ]),
        ]
      : []),
    ...run("one", ONE, shot.oneAt, 1, afterOther(shot.one)),
    ...run("shared", SHARED, shot.sharedAt, 2, afterOther(shot.shared)),
    drawCount("counted", form.count, form.words, falseIn(endOf(TWO)), afterOther(shot.counted)),
    drawCount("none", form.count, form.words, falseIn(endOf(ONE)), afterOther(shot.none)),
    yours?.parts ?? {},
  ]);
  const cards = joinedLayers<Tone>(parts.cards);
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
    moving: { plates: [], ...cards },
    areas: [
      ...(asks === 1 ? answers.map((pill) => areaOf(pill, { guess: pill.i + 1 })) : []),
      ...(isFree ? (yours?.areas ?? []) : []),
    ],
  };
}
/** The memory after the last line of a program. */
const endOf = (program: Program): Memory => memoriesOf(program).at(-1) ?? NOTHING;
