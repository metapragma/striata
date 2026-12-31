import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { GUESSES, lightOf, model, type NeverModel, type NeverParams, PICKS } from "./math";
import { Overlay } from "./overlay";

type NeverBeat = Beat<NeverParams, NeverModel>;

/** A beat with an even motion. The model gives each part its soft start and its soft end. */
const move = (
  duration: number,
  to: Partial<NeverParams>,
  caption: NeverBeat["caption"],
): NeverBeat => ({ duration, to, caption, ease: linear });

const rest = (duration: number, caption: NeverBeat["caption"]): NeverBeat => ({
  duration,
  caption,
});

const tables = (m: NeverModel): string => `Here are ${m.pilots} pilots and ${m.flights} flights.`;
const ask = (m: NeverModel): string => `Which pilots never flew ${m.code}?`;
const reply = ({ guess }: NeverModel): string =>
  guess === null
    ? "Let us see."
    : guess.right
      ? "Yes. Now let a query find them."
      : "Not quite. Let us see why.";

const first = "A first try: a filter on the flights.";
const rows = (m: NeverModel): string => `Keep each row that is not ${m.code}.`;
const found = (m: NeverModel): string => `It finds ${m.filter}.`;

const check = "But is this the right answer?";
const lines = "Put each flight beside its pilot.";
const flew = (m: NeverModel): string => `${m.wrong} has a row with ${m.code}, too.`;
const alone = "The filter saw each row alone.";
const lost = (m: NeverModel): string => `And ${m.lost} has no flight at all.`;
const nobody = (m: NeverModel): string => `So the filter could not find ${m.lost}.`;

const proves = "One row can prove “did”.";
const cannot = "No single row can prove “never”.";
const did = "So first find the pilots who did.";
const others = "Then keep all others.";
const answer = (m: NeverModel): string => `${m.answer} never flew ${m.code}.`;
const too = (m: NeverModel): string => `${m.lost} too: no row says ${m.code}.`;

const explore =
  (hint: string) =>
  ({ tried, code }: NeverModel): string =>
    tried === null
      ? hint
      : tried.more === null
        ? `Never: still ${tried.names}.`
        : `Now ${tried.more} never flew ${code}.`;
const click = explore("Click on a flight to take it away.");
const which = explore("Which flights change “never”?");

/**
 * Why a plain filter cannot find "never". It sees one row at a time, and "never" is
 * about all rows of a pilot. So the query finds the pilots who did, and keeps the
 * others.
 */
export const scene = defineScene<NeverParams, NeverModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    guess: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "Which pilots never flew OS1?",
        min: 1,
        max: GUESSES.length,
        options: GUESSES,
      },
    },
    filter: { initial: 0 },
    together: { initial: 0 },
    keep: { initial: 0 },
    wrong: { initial: 0 },
    right: { initial: 0 },
    light: { initial: lightOf("all") },
    open: { initial: 0, snap: true },
    pick: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: PICKS } },
  },
  steps: [
    {
      id: "ask",
      title: "Who never did?",
      controls: ["guess"],
      beats: [
        { ...rest(3, tables), controls: [] },
        { ...rest(2.4, ask), controls: [] },
        { ...rest(14, ask), ask: "guess" },
        rest(2.4, reply),
      ],
    },
    {
      id: "filter",
      title: "A filter on the flights",
      controls: [],
      beats: [
        rest(2.6, first),
        move(0.6, { light: lightOf("waiting") }, rows),
        rest(0.7, rows),
        move(4.2, { filter: 1 }, rows),
        rest(0.5, rows),
        move(0.8, { light: lightOf("left") }, found),
        move(0.6, { wrong: 1 }, found),
        rest(2, found),
      ],
    },
    {
      id: "lines",
      title: "All flights of a pilot",
      controls: [],
      beats: [
        move(0.8, { light: lightOf("lines"), filter: 0 }, check),
        rest(1.6, check),
        move(2.8, { together: 1 }, lines),
        rest(0.8, lines),
        move(0.7, { light: lightOf("wrong") }, flew),
        rest(2, flew),
        move(0.6, { light: lightOf("taken") }, alone),
        rest(1, alone),
        move(0.6, { light: lightOf("kept") }, alone),
        rest(1.2, alone),
        move(0.7, { light: lightOf("lost") }, lost),
        rest(1.8, lost),
        rest(2.4, nobody),
      ],
    },
    {
      id: "others",
      title: "Find who did, keep the others",
      controls: [],
      beats: [
        move(0.7, { light: lightOf("proof") }, proves),
        rest(2.6, proves),
        move(0.7, { light: lightOf("silent") }, cannot),
        rest(2.8, cannot),
        move(0.7, { light: lightOf("did") }, did),
        rest(2, did),
        move(1.2, { keep: 1, light: lightOf("never") }, others),
        rest(1, others),
        move(0.6, { right: 1 }, answer),
        rest(2.4, answer),
        rest(2.4, too),
      ],
    },
    {
      id: "try",
      title: "Take a flight away",
      controls: ["pick"],
      beats: [
        move(0.8, { light: lightOf("end"), open: 1 }, which),
        rest(2.4, which),
        rest(4.4, click),
      ],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
