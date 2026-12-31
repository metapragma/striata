import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { CHOICES, ENDS, type JumpModel, type JumpParams, model, shotOf } from "./math";
import { CUTS, type Cut } from "./math/file";
import { Overlay } from "./overlay";

type JumpBeat = Beat<JumpParams, JumpModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: JumpBeat["caption"]): JumpBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: JumpBeat["caption"]): JumpBeat => ({ duration, caption });
/** The disk reads. The time of the film is true to the time of the disk. */
const reads = (duration: number, to: Partial<JumpParams>, caption: JumpBeat["caption"]) => ({
  duration,
  to,
  caption,
  ease: linear,
});

const file = "A file has 20 blocks in one piece.";
const first = "To read, the arm must go there.";
const jump = (m: JumpModel): string => `A jump takes about ${m.jump}.`;
const block = (m: JumpModel): string => `Then it reads a block: ${m.block}.`;
const others = "The others follow without a jump.";
const row = (m: JumpModel): string => `The whole file takes ${m.inOne}.`;

const cut = "Now the file is in twenty pieces.";
const ask = "How long does it take now?";
const runs = "Each piece needs its own jump.";
const apart = (m: JumpModel): string =>
  m.guess === null ? `It takes ${m.inTwenty}.` : `You said ${m.guess} ms. It takes ${m.inTwenty}.`;

const sort = "Now sort the bar: jumps first.";
const same = (m: JumpModel): string => `The reading is the same: ${m.allBlocks}.`;
const pay = "You pay for the jumps.";

const longer = "Now take a file with longer pieces.";
const half = (m: JumpModel): string => `${m.ratio} times the data needs ${m.inLong}.`;
const tenth = "Now a tenth of the time is jumps.";
const hundredth = "Now it is only a hundredth.";

const noArm = "An SSD has no arm. It is faster.";
const closer = (m: JumpModel): string => `But a jump still costs ${m.ssdRatio} blocks.`;
const together = "It can do many jumps at once.";
const memory = "In memory, the jump costs less.";

const explore = (m: JumpModel): string =>
  m.pieces === 1
    ? "Cut the file between two blocks."
    : `${m.pieces} pieces need ${m.pieces} jumps.`;

/** The person can cut the file between two blocks, with a click in the picture. */
const CUT = { initial: 0, snap: true, control: { kind: "direct", min: 0, max: 1 } } as const;
const cuts = Object.fromEntries(CUTS.map((cut) => [cut, CUT])) as Record<Cut, typeof CUT>;

/**
 * Why the place of the data counts. The bar of the time is true to scale, and the
 * film runs in proportion to the time of the disk.
 */
export const scene = defineScene<JumpParams, JumpModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    row: { initial: 0 },
    apart: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: "How many milliseconds?", min: 1, max: 999 },
    },
    ...cuts,
    device: {
      initial: 0,
      snap: true,
      control: { kind: "choice", label: "Device", options: CHOICES.map(({ name }) => name) },
    },
  },
  steps: [
    {
      id: "one",
      title: "One block",
      controls: [],
      beats: [
        rest(2.4, file),
        go(0.4, "goes", first),
        reads(4, { row: ENDS.jump }, first),
        rest(1.8, jump),
        reads(0.1, { row: ENDS.first }, block),
        rest(2.4, block),
      ],
    },
    {
      id: "row",
      title: "Twenty in a row",
      controls: [],
      beats: [
        rest(0.4, others),
        reads(1.9, { row: ENDS.row }, others),
        rest(0.4, others),
        go(0.5, "row", row),
        rest(2.2, row),
      ],
    },
    {
      id: "apart",
      title: "Twenty pieces",
      controls: ["guess"],
      beats: [
        { ...go(1.8, "cut", cut), controls: [] },
        { ...rest(2.2, cut), controls: [] },
        { ...go(0.4, "wait", ask), controls: [] },
        { ...rest(12, ask), ask: "guess" },
        go(0.4, "runs", runs),
        reads(8.2, { apart: ENDS.apart }, runs),
        go(0.6, "82", apart),
        rest(3, apart),
      ],
    },
    {
      id: "why",
      title: "Where the time goes",
      controls: [],
      beats: [
        rest(0.25, sort),
        go(1.8, "sorted", sort),
        rest(0.6, sort),
        go(0.6, "reading", same),
        rest(2.4, same),
        go(0.6, "jumps", pay),
        rest(3, pay),
      ],
    },
    {
      id: "longer",
      title: "Longer pieces",
      controls: [],
      beats: [
        go(0.6, "alone", longer),
        go(0.9, "up", longer),
        rest(0.6, longer),
        go(2, "40", longer),
        rest(2.8, half),
        go(2, "360", tenth),
        rest(2, tenth),
        go(2, "3960", hundredth),
        rest(2.6, hundredth),
      ],
    },
    {
      id: "devices",
      title: "Other devices",
      controls: [],
      beats: [
        go(1.4, "devices", noArm),
        rest(1.8, noArm),
        go(1.8, "ssd", closer),
        rest(2.4, closer),
        go(0.8, "together", together),
        rest(3.6, together),
        go(1.6, "memory", memory),
        rest(2.6, memory),
      ],
    },
    {
      id: "try",
      title: "Cut it yourself",
      controls: [...CUTS, "device"],
      beats: [go(1.2, "try", explore), rest(5, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
