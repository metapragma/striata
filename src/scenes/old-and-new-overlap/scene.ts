import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { ANSWERS, type LoopModel, type LoopParams, model, OWN, ROUNDS, shotOf } from "./math";
import { Overlay } from "./overlay";

type LoopBeat = Beat<LoopParams, LoopModel>;
type Caption = LoopBeat["caption"];

/** The picture goes to a shot. The film has the soft start and the soft end. */
const go = (duration: number, shot: string, caption: Caption): LoopBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): LoopBeat => ({ duration, caption });
const quiet = (beats: readonly LoopBeat[]): LoopBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const lives = "A box lives as long as its block.";
const above = "A block in it puts its box on top.";
const inner = "The inner block must end first.";
const early = "The outer block cannot end first.";

const loop = "A loop adds 3, 4, 2, 5 and 1.";
const both = "Old and new are needed together.";
const waits = "Then nobody needs the old box.";

const inside = "Round 2 runs in the new block.";
const ask = `How many boxes after ${ROUNDS} rounds?`;
const reply = ({ said }: LoopModel): string =>
  said === null
    ? `It takes ${ANSWERS.at(-1)} boxes.`
    : said === ANSWERS.at(-1)
      ? `Right: it takes ${said} boxes.`
      : `No, it takes ${ANSWERS.at(-1)} boxes.`;
const needed = "But only 2 are needed at once.";

const cut = "Free each box after its last read.";
const again = "The next box can use the hole.";
const linearTypes = "But no block says when to free.";

const copy = "Or copy the new total down.";
const nests = "Then the new block can end.";
const price = "But each round makes a copy.";

const explore = ({ own: { way, rounds, boxes, copies } }: LoopModel): string =>
  way === "blocks"
    ? `${rounds} ${rounds === 1 ? "round piles" : "rounds pile"} up ${boxes} boxes.`
    : way === "free"
      ? `Freed early: ${boxes} boxes, no copy.`
      : `Copied down: ${boxes} boxes, ${copies} ${copies === 1 ? "copy" : "copies"}.`;

const direct = (initial: number, min: number, max: number) =>
  ({ initial, snap: true, control: { kind: "direct", min, max } }) as const;

/**
 * Each round of a loop makes a new box from the old one, so for a moment both are needed. With blocks, the old
 * box must wait until the new one goes. The pile grows with each round, until the box is freed after its last
 * read, or until the new total is copied into the old box.
 */
export const scene = defineScene<LoopParams, LoopModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: ask, min: 1, max: ANSWERS.length, options: [...ANSWERS] },
    },
    rounds: direct(OWN.rounds, 1, 6),
    way: direct(OWN.way, 0, 2),
  },
  steps: [
    {
      id: "blocks",
      title: "A block in a block",
      controls: [],
      beats: [
        rest(0.6, lives),
        go(1.8, "outer", lives),
        rest(2.4, lives),
        go(2, "inner", above),
        rest(1.6, above),
        go(2, "ended", inner),
        rest(2.8, inner),
        go(1.2, "early", early),
        rest(2.8, early),
        go(0.8, "back", early),
        rest(0.6, early),
      ],
    },
    {
      id: "round",
      title: "One round of a loop",
      controls: [],
      beats: [
        go(1.6, "loop", loop),
        rest(3, loop),
        go(2, "both", both),
        rest(3, both),
        go(1.6, "waits", waits),
        rest(3.2, waits),
      ],
    },
    {
      id: "pile",
      title: "Five rounds with blocks",
      controls: ["guess"],
      beats: [
        ...quiet([go(1.8, "inside", inside), rest(3.2, inside), go(0.8, "ask", ask)]),
        { ...rest(12, ask), ask: "guess" as const },
        go(0.6, "counted", reply),
        go(6, "grown", reply),
        rest(1, reply),
        ...quiet([
          go(1.6, "all ended", needed),
          rest(3, needed),
          go(0.5, "hundred", needed),
          rest(3, needed),
        ]),
      ],
    },
    {
      id: "free",
      title: "Free it early",
      controls: [],
      beats: [
        go(2.4, "cut", cut),
        rest(3, cut),
        go(1.2, "next run", again),
        go(4.6, "again", again),
        rest(2, again),
        go(0.5, "linear", linearTypes),
        rest(3.4, linearTypes),
      ],
    },
    {
      id: "copy",
      title: "Copy it down",
      controls: [],
      beats: [
        go(1.8, "copy", copy),
        rest(2.4, copy),
        go(2, "down", nests),
        rest(2.8, nests),
        go(1.2, "next copy", price),
        go(3.8, "copies", price),
        rest(2.8, price),
        go(0.5, "turns", price),
        rest(3.2, price),
      ],
    },
    {
      id: "try",
      title: "Choose the rounds and the way",
      controls: ["rounds", "way"],
      beats: [...quiet([go(1.4, "try", explore)]), rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
