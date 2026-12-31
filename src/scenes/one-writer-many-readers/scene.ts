import { forAll } from "../../math/film";
import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { type CopiesModel, type CopiesParams, model } from "./math";
import { ACTIONS, CPUS, SLOTS } from "./math/copies";
import { ANSWERS } from "./math/draw";
import { shotOf } from "./math/film";
import { Overlay } from "./overlay";

type CopiesBeat = Beat<CopiesParams, CopiesModel>;
type Caption = CopiesBeat["caption"];

/** The picture goes to a shot. The model gives the shot its soft start. */
const go = (duration: number, shot: string, caption: Caption): CopiesBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): CopiesBeat => ({ duration, caption });
/** Beats in which the person cannot set a value yet. */
const quiet = (beats: readonly CopiesBeat[]): readonly CopiesBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const three = "Three CPUs use the same number.";
const one = "A reads it, and keeps a copy.";
const all = "B and C read it, and keep copies.";
const again = "B reads again, without a trip.";

const whatIf = "What if A now writes a 6?";
const old = "B and C would still have a 5.";
const away = "So first, the other copies go away.";
const change = "Then A writes the 6.";
const alone = "A writes two more times: no trip.";
const returns = "B reads: it needs a new copy.";
const rule = "To write, a CPU must be alone.";
const locks = "But programs still need locks.";

const two = "Now two CPUs, and two counters.";
const counters = "A counts in x, and B counts in y.";
const piece = "x and y lie in one piece of memory.";
const turns = "A, B, A, B: each writes 4 times.";
const ask = "How many trips do 8 writes need?";
const reply = ({ value }: CopiesModel): string => {
  const travels = "the piece travels each time.";
  switch (ANSWERS[value - 1]) {
    case "2":
    case "4":
      return `No, 8: ${travels}`;
    case "8":
      return `Right: ${travels}`;
    default:
      return `8: ${travels}`;
  }
};
const share = "They share a piece, but no variable.";
const apart = "In two pieces, they need 2 trips.";

const back = "Back to three CPUs.";
const explore = ({ last, isNew }: CopiesModel): string => {
  if (last === null) {
    return "Let a CPU read, or let it write.";
  }
  const { cpu, writes, had, gone } = last;
  const name = CPUS[cpu] ?? "";
  if (isNew) {
    return `A new row: ${name} ${writes ? "writes" : "gets a copy"}.`;
  }
  if (!writes) {
    return had ? `${name} reads its own copy: no trip.` : `${name} gets a copy: one trip.`;
  }
  if (gone === 0) {
    return `${name} is alone, and writes: no trip.`;
  }
  if (!had) {
    return `${name} gets the only copy, and writes.`;
  }
  return gone === 1
    ? `${name} writes: the other copy goes away.`
    : `${name} writes: the other copies go away.`;
};

/**
 * One row for each CPU, and one column for each step. A column comes with its step. A write leaves one
 * copy in its column. Two CPUs that write in turns make a zigzag, and each corner of it is a trip.
 */
export const scene = defineScene<CopiesParams, CopiesModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    value: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: ask, min: 1, max: ANSWERS.length, options: [...ANSWERS] },
    },
    ...forAll(SLOTS, () => ({
      initial: 0,
      snap: true,
      control: { kind: "direct" as const, min: 0, max: ACTIONS.length },
    })),
  },
  steps: [
    {
      id: "copies",
      title: "Three copies",
      controls: [],
      beats: [
        rest(4, three),
        go(0.7, "A reads", one),
        rest(3.6, one),
        go(1.4, "all read", all),
        rest(1.8, all),
        go(0.7, "B again", again),
        rest(2, again),
      ],
    },
    {
      id: "write",
      title: "One of them writes",
      controls: [],
      beats: [
        go(0.7, "what if", whatIf),
        rest(1.6, whatIf),
        go(0.5, "old copies", old),
        rest(2.1, old),
        go(1, "others go", away),
        rest(3.4, away),
        go(0.8, "A writes", change),
        rest(3.2, change),
        go(1.4, "A again", alone),
        rest(1.8, alone),
        go(0.7, "B returns", returns),
        rest(3.6, returns),
        go(0.6, "the rule", rule),
        rest(2.4, rule),
        go(0.6, "locks", locks),
        rest(4.8, locks),
      ],
    },
    {
      id: "counters",
      title: "Two counters",
      controls: ["value"],
      beats: [
        ...quiet([
          go(0.8, "empty", two),
          go(0.8, "two counters", two),
          rest(1, two),
          go(0.7, "first x", counters),
          rest(1.8, counters),
          go(0.6, "one piece", piece),
          rest(3.6, piece),
          go(0.6, "in turns", turns),
          rest(2, turns),
          go(0.6, "ask", ask),
        ]),
        { ...rest(12, ask), ask: "value" as const },
        go(2.8, "turns", reply),
        rest(3.4, reply),
        go(0.6, "no variable", share),
        rest(5.2, share),
        go(1.2, "apart", apart),
        rest(4.4, apart),
      ],
    },
    {
      id: "try",
      title: "Your turn",
      controls: SLOTS,
      beats: [
        ...quiet([
          go(0.8, "empty again", back),
          go(0.9, "one number", back),
          rest(0.6, back),
          go(1, "try", explore),
        ]),
        rest(6, explore),
      ],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
