import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { ANSWERS, model, type SharesModel, type SharesParams, shotOf } from "./math";
import { FIELDS, MOST_SWAPS } from "./math/pilots";
import { Overlay } from "./overlay";

type SharesBeat = Beat<SharesParams, SharesModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: SharesBeat["caption"]): SharesBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: SharesBeat["caption"]): SharesBeat => ({
  duration,
  caption,
});

const both = "How many pilots match both?";
const need = "First, a database guesses it.";

const square = "The square is all 100 pilots.";
const base = "20 of 100 have the base Oslo.";
const language = "20 of 100 speak Norwegian.";
const area = "The usual way: 20% of 20% is 4%.";
const guess = (m: SharesModel): string => `So the guess is ${m.guess} rows.`;

const look = "Now look at the real pilots.";
const mix = "Each base has the same mix.";
const right = (m: SharesModel): string => `${m.rows} rows. The guess is right.`;

const must = "Must it be 4 with these shares?";
const said = ({ most }: SharesModel): string =>
  most === null ? "It can be 0 to 20." : `${most === 2 ? "Right" : "No"}: it can be 0 to 20.`;
const swap = "Two pilots swap their languages.";
const five = (m: SharesModel): string => `Both shares stay. Now ${m.rows} match.`;
const swaps = (m: SharesModel): string => `${m.others} more swaps. Both shares stay.`;
const low = (m: SharesModel): string => `${m.rows} rows. The guess is still ${m.guess}.`;
const cost = "A wrong guess can cost much time.";

const spanish = "Now Oslo and Spanish.";
const six = (m: SharesModel): string => `The guess is ${m.guess} rows. But ${m.rows} match.`;
const link = "Base and language are linked.";
const hidden = "The shares do not show this.";
const pairs = "Some systems can count pairs too.";

const explore = ({ untouched, guess: n, rows }: SharesModel): string =>
  untouched
    ? "Click an area. Move the slider."
    : `Guess ${n}, real ${rows}: ${rows === n ? "right" : rows > n ? "too low" : "too high"}.`;

/** Why the product of two shares can be far from the number of rows. */
export const scene = defineScene<SharesParams, SharesModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    most: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "The shares are 20% and 20%. How many pilots can match both?",
        min: 1,
        max: ANSWERS.length,
        options: ANSWERS,
      },
    },
    field: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: FIELDS.length } },
    swaps: {
      initial: MOST_SWAPS,
      snap: true,
      control: {
        kind: "slider",
        label: "Swaps of two languages",
        min: 0,
        max: MOST_SWAPS,
        step: 1,
      },
    },
  },
  steps: [
    {
      id: "two-conditions",
      title: "Two conditions",
      controls: [],
      beats: [rest(3, both), go(0.5, "need", need), rest(2.8, need)],
    },
    {
      id: "two-shares",
      title: "Two shares",
      controls: [],
      beats: [
        go(0.25, "square", square),
        rest(1.8, square),
        go(0.8, "base", base),
        rest(2, base),
        go(0.8, "language", language),
        rest(2, language),
        go(0.8, "area", area),
        rest(2.2, area),
        go(0.4, "guess", guess),
        rest(2.6, guess),
      ],
    },
    {
      id: "right",
      title: "No link",
      controls: [],
      beats: [
        go(1.8, "pilots", look),
        rest(1.4, look),
        go(0.4, "mix", mix),
        rest(3, mix),
        go(0.6, "right", right),
        rest(2.4, right),
      ],
    },
    {
      id: "swaps",
      title: "Swap two languages",
      controls: ["most"],
      beats: [
        { ...go(0.25, "must", must), controls: [] },
        { ...rest(1.2, must), controls: [] },
        { ...rest(9, must), ask: "most" },
        go(0.4, "upper", said),
        rest(2.8, said),
        go(0.4, "lower", said),
        rest(2.8, said),
        go(1.8, "swap", swap),
        rest(0.6, swap),
        go(0.4, "five", five),
        rest(2.4, five),
        go(4.5, "swaps", swaps),
        rest(0.4, swaps),
        go(0.5, "low", low),
        rest(2.8, low),
        go(0.4, "cost", cost),
        rest(2.8, cost),
      ],
    },
    {
      id: "too-high",
      title: "Another language",
      controls: [],
      beats: [
        go(0.25, "spanish", spanish),
        rest(1.6, spanish),
        go(0.5, "none", six),
        rest(2.4, six),
        go(0.4, "link", link),
        rest(2.4, link),
        go(0.4, "hidden", hidden),
        rest(2.6, hidden),
        go(0.4, "pairs", pairs),
        rest(2.6, pairs),
      ],
    },
    {
      id: "try",
      title: "Swap them yourself",
      controls: ["field", "swaps"],
      // The picture of the person is there at the stop of this step, and then the controls come.
      beats: [{ ...go(0.25, "try", explore), controls: [] }, rest(5.35, explore)],
    },
  ],
  model,
  Overlay,
});
