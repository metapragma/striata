/** The picture of a moment, in one of the two forms. */
import {
  type Area,
  between,
  type Drawing,
  inkOn,
  LABEL_STYLES,
  type Label,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { mix, smooth, smoother, within } from "../../../math/motion";
import { arrowAlong } from "../../../math/outline";
import { inMiddle, noteLines, piece } from "../../../math/parts";
import { firstTurn, type Moment, NOTE_IDS, NOTES, nextTurn, type Shot, type Turns } from "./film";
import type { Form } from "./form";
import { type Machine, PROGRAMS, type Program } from "./machine";
import type { Tone } from "./tones";
import { pickedOf } from "./turns";

type Soft = Surface<Tone>;

/** The answers to the question "Who goes on?" */
export const ANSWERS: readonly Program[] = ["Music", "Game"];

/** Where the place of a program is: on the CPU, or in its pile. Null: there is no such program yet. */
function stepOf(
  { does, piles }: Machine,
  program: Program,
): { on: "cpu" | "pile"; step: number } | null {
  if (does !== "kernel" && does.program === program) {
    return { on: "cpu", step: does.step };
  }
  const note = piles[program]?.[0];
  return note === undefined || note === "after switch" ? null : { on: "pile", step: note.step };
}
const waitsInSwitch = ({ piles }: Machine, program: Program): boolean =>
  piles[program]?.includes("after switch") ?? false;

export function draw(form: Form, { before, after, k }: Moment, turns: Turns | null): Drawing<Tone> {
  const soft = smoother(k);
  /** A number of a shot, on its way from one shot to the next one. */
  const now = (of: (shot: Shot) => number): number => mix(of(before), of(after), soft);
  const [wide, high] = form.note.size;

  const cpu: Place = [now(({ machine }) => form.x[machine.at]), form.cpu.y];
  const inPile = (program: Program, level: number): Place => [
    form.x[program],
    form.floor - level * form.next,
  ];
  const lightOf = (program: Program): number => now(({ bright }) => bright[program]);

  /** A pill with its words. The words begin at the left, and a number ends at the right. */
  const pill = (
    key: string,
    at: Place,
    words: readonly {
      readonly words: string;
      readonly strength: number;
      readonly isNumber?: true;
    }[],
    tone: "program" | "kernel",
    light: number,
    strength: number,
  ): { readonly surface: Soft; readonly texts: readonly Label<Tone>[] } => {
    const { room, word } = form.note;
    return {
      surface: {
        key,
        outline: piece(at[0] - wide / 2, at[0] + wide / 2, at[1], high, high / 2),
        tone,
        light,
        strength,
      },
      texts: words.map((part) =>
        inMiddle<Tone>(
          `${key} ${part.words}`,
          [at[0] + (part.isNumber ? 1 : -1) * (wide / 2 - room), at[1]],
          part.words,
          inkOn(light),
          word,
          { anchor: part.isNumber ? "end" : "start", strength: strength * part.strength },
        ),
      ),
    };
  };

  // The place of a program is one pill. It is on the CPU, or it lies in the pile of the program.
  const programs = PROGRAMS.flatMap((program) => {
    const [from, to] = [before, after].map(({ machine }) => stepOf(machine, program));
    const [first, last] = [from ?? to, to ?? from];
    if (first === null || first === undefined || last === null || last === undefined) {
      return [];
    }
    /** 0: on the CPU. 1: in the pile. */
    const away = mix(first.on === "pile" ? 1 : 0, last.on === "pile" ? 1 : 0, soft);
    const numbers =
      first.step === last.step
        ? [{ words: `${first.step}`, strength: 1, isNumber: true as const }]
        : [
            { words: `${first.step}`, strength: afterOther(1 - k), isNumber: true as const },
            { words: `${last.step}`, strength: afterOther(k), isNumber: true as const },
          ];
    return [
      {
        away,
        ...pill(
          program,
          between(cpu, inPile(program, 0), away),
          [{ words: program, strength: 1 }, ...numbers],
          "program",
          mix(1, lightOf(program), away),
          mix(from === null ? 0 : 1, to === null ? 0 : 1, soft),
        ),
      },
    ];
  });

  // The kernel is on the CPU when no program is there. It comes when the program is away.
  const free = Math.min(1, ...programs.map(({ away }) => away));
  const kernel = pill(
    "Kernel",
    cpu,
    [{ words: "Kernel", strength: 1 }],
    "kernel",
    1,
    smooth(within(free, 0.45, 1)),
  );

  // The note of a call comes out of the kernel, and a return takes it back.
  const calls = PROGRAMS.flatMap((program) => {
    const [was, is] = [before, after].map(({ machine }) => waitsInSwitch(machine, program));
    if (!was && !is) {
      return [];
    }
    const place = inPile(program, 1);
    // The kernel writes this note into a pile on which the CPU does not stand.
    const byHand = after.machine.at !== program && !was;
    const away = byHand ? 1 : now(({ machine }) => (waitsInSwitch(machine, program) ? 1 : 0));
    return [
      pill(
        `call ${program}`,
        between(cpu, place, away),
        [{ words: "After switch", strength: smooth(within(away, 0.45, 0.8)) }],
        "kernel",
        mix(1, lightOf(program), away),
        byHand ? soft : smooth(within(away, 0, 0.05)),
      ),
    ];
  });

  const exists = (program: Program): number =>
    now(({ machine }) => (machine.piles[program] === null ? 0 : 1));
  const [top, bottom] = form.pile;
  const box = (
    key: string,
    x: number,
    y: number,
    tall: number,
    tone: Tone,
    strength = 1,
  ): Soft => ({
    key,
    outline: piece(x - form.width / 2, x + form.width / 2, y, tall, form.radius),
    tone,
    light: 0,
    strength,
  });

  // The arrow follows the CPU from the old pile to the new one.
  const from = after.from ?? before.from;
  const arrow = (): readonly Place[] => {
    const target = form.x[after.machine.at];
    if (from === null || form.x[from] === target) {
      return [];
    }
    const side = Math.sign(target - form.x[from]);
    const start = form.x[from] - side * form.arrow.start;
    const end = cpu[0] - side * (form.width / 2 + form.arrow.space);
    return side * (end - start) <= 0
      ? []
      : arrowAlong(
          [
            [start, form.cpu.y],
            [end, form.cpu.y],
          ],
          form.arrow.form,
        );
  };
  const way = arrow();

  // The names of the programs. In some steps, they are buttons.
  const names = PROGRAMS.map((program) => {
    const strength = now((shot) => shot.buttons[program]);
    const at: Place = [form.x[program], form.names.y];
    const [w, h] = form.names.size;
    const outline = piece(at[0] - w / 2, at[0] + w / 2, at[1], h, h / 2);
    /** A click answers the question, and in the last step it is a turn. After the last turn, it starts again. */
    const click = (): Pick<Area, "set" | "startsAgain"> => {
      if (after.buttons.Mail === 0) {
        return { set: { next: ANSWERS.indexOf(program) + 1 } };
      }
      const first = firstTurn(program);
      const following = turns === null ? first : nextTurn(turns, program);
      return following === null
        ? { set: pickedOf(first), startsAgain: true }
        : { set: pickedOf(following) };
    };
    return {
      surface: {
        key: `button ${program}`,
        outline,
        tone: "button",
        light: 1,
        strength,
      } satisfies Soft,
      text: inMiddle<Tone>(
        `name ${program}`,
        at,
        program,
        { from: "muted", to: "text", k: strength },
        form.names.word,
        { strength: exists(program) },
      ),
      areas:
        strength < 1
          ? []
          : [
              {
                key: `button ${program}`,
                corners: outline,
                label: program,
                tabStop: true,
                ...click(),
              },
            ],
    };
  });

  const { at, line } = form.text;
  const place = { half: -at[0], note: { y: at[1], size: LABEL_STYLES.note.size, line } };
  const pills = [kernel, ...calls, ...programs];

  return {
    boxes: [],
    surfaces: visible<Soft>([
      ...PROGRAMS.map((program) =>
        box(
          `pile ${program}`,
          form.x[program],
          (top + bottom) / 2,
          bottom - top,
          "empty",
          exists(program),
        ),
      ),
      ...(way.length === 0
        ? []
        : [
            {
              key: "arrow",
              outline: way,
              tone: "answer" as const,
              light: 1,
              strength: now((shot) => (shot.from === null ? 0 : 1)),
            },
          ]),
      box("cpu", cpu[0], cpu[1], form.cpu.high, "cpu"),
      ...pills.map(({ surface }) => surface),
      ...names.map(({ surface }) => surface),
    ]),
    lines: [],
    dots: [],
    labels: visible([
      typeset<Tone>("cpu name", [cpu[0] - form.width / 2, form.cpu.name], "CPU", "muted", "note", {
        anchor: "start",
      }),
      ...pills.flatMap(({ texts }) => texts),
      ...names.map(({ text }) => text),
      ...NOTE_IDS.flatMap((id) =>
        noteLines<Tone>(
          `note ${id}`,
          place,
          NOTES[id],
          "muted",
          afterOther(now(({ notes }) => notes[id])),
        ),
      ),
    ]),
    areas: names.flatMap(({ areas }) => areas),
  };
}
