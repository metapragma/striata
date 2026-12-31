import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { ANSWERS, type CubeModel, type CubeParams, model, NONE, shotOf } from "./math";
import { cupWord, NUMBERS } from "./math/cube";
import { Overlay } from "./overlay";

type CubeBeat = Beat<CubeParams, CubeModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: CubeBeat["caption"]): CubeBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: CubeBeat["caption"]): CubeBeat => ({ duration, caption });
/** The controls of a step come after these beats. */
const before = (...beats: readonly CubeBeat[]): readonly CubeBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const start = "A small shop sold these cups.";
const heats = "Hot and cold: one more column.";
const drinks = "All drinks: one more row.";
const days = "Both days: one more sheet.";
const whole = "A data cube: 4 × 3 × 3 places.";

const one = "Now a total has an address, too.";

const ask = "How many numbers would grow?";
const said = ({ says }: CubeModel): string =>
  `${says === null ? "It is" : ANSWERS[says - 1] === "8" ? "Right," : "No,"} 8 numbers: 2 × 2 × 2.`;
const add = "So never add all 36 numbers.";

const explore = ({ untouched, address, cups }: CubeModel): string =>
  untouched
    ? "Click a total to see its parts."
    : `${address.charAt(0).toUpperCase()}${address.slice(1)}: ${cups} ${cupWord(cups)}.`;

/** How "all" is one more place in each direction of a data cube, and what is in such a place. */
export const scene = defineScene<CubeParams, CubeModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    says: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label:
          "Somebody buys one more hot tea on Monday. How many of the 36 numbers would grow by 1?",
        min: 1,
        max: ANSWERS.length,
        options: ANSWERS,
      },
    },
    place: {
      initial: NONE,
      snap: true,
      control: { kind: "direct", min: NONE, max: NUMBERS.length - 1 },
    },
  },
  steps: [
    {
      id: "column",
      title: "One more column",
      controls: [],
      beats: [rest(4, start), go(2.6, "heats", heats), rest(3.6, heats)],
    },
    {
      id: "row",
      title: "One more row",
      controls: [],
      beats: [go(3.4, "drinks", drinks), rest(4.2, drinks)],
    },
    {
      id: "sheet",
      title: "One more sheet",
      controls: [],
      beats: [go(3, "days", days), rest(3.4, days), go(1, "whole", whole), rest(4.4, whole)],
    },
    {
      id: "address",
      title: "A total has an address",
      controls: [],
      beats: [go(1.4, "one", one), rest(4.6, one)],
    },
    {
      id: "cup",
      title: "One more cup",
      controls: ["says"],
      beats: [
        ...before(go(1.2, "ask", ask), rest(1, ask)),
        { ...rest(9, ask), ask: "says" },
        go(1.4, "said", said),
        rest(4.4, said),
        go(1.2, "add", add),
        rest(4.4, add),
      ],
    },
    {
      id: "try",
      title: "Your place",
      controls: ["place"],
      // The picture of the person is there at the stop of this step, and then the control comes.
      beats: [
        ...before(go(1.2, "back", explore), rest(0.4, explore), go(0.4, "try", explore)),
        rest(4.8, explore),
      ],
    },
  ],
  model,
  Overlay,
});
