import { count } from "../../math/disk/bill";
import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { model, OWN, type PairModel, type PairParams, shotOf } from "./math";
import { COLUMNS, countOf, otherOf } from "./math/grid";
import { Overlay } from "./overlay";

type PairBeat = Beat<PairParams, PairModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: PairBeat["caption"]): PairBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: PairBeat["caption"]): PairBeat => ({ duration, caption });
const pieces = (n: number): string => count(n, "piece");

const table = "Each box is one row of a table.";
const line = "An index has them all in one line.";
const order = "First the day, then the hour.";

const tuesday = "Find Tuesday at 10, 11 and 12.";
const jump = "One jump, then read on.";
const neighbours = (m: PairModel): string => `They are neighbours: ${pieces(m.one)}.`;
const whole = (m: PairModel): string => `All of Tuesday is also ${pieces(m.whole)}.`;

const each = "Now find each day at 10.";
const ask = "How many pieces in the index?";
const groups = "Each day is in another group.";
const five = (m: PairModel): string =>
  m.guess === null ? `So we find ${pieces(m.each)}.` : `You said ${m.guess}. It is ${m.each}.`;
const year = "With 365 days, it is 365 pieces.";
const instead = "Reading the table can be faster.";

const ranges = "Tue and Wed, at 10, 11 and 12.";
const forEachDay = "One piece for each day.";
const over = (m: PairModel): string => `Or 1 jump, and read all ${m.all} rows.`;

const again = (m: PairModel): string => `Back to each day at 10: ${pieces(m.each)}.`;
const swap = "Can the hour come first?";
const same = "The same rows, in another order.";
const other = "First the hour, then the day.";
const one = (m: PairModel): string => `Each day at 10: now ${pieces(m.turned.each)}.`;
const rule = "First the column with one value.";
const but = "But Tuesday at 10, 11 and 12?";
const butNow = (m: PairModel): string => `${pieces(m.turned.one)} now, and ${m.one} before.`;
const both = "And Tue and Wed, 10 to 12?";
const bothNow = (m: PairModel): string => `${pieces(m.turned.both)} now, and ${m.both} before.`;
const noOrder = "No order is good for all questions.";

const explore = (m: PairModel): string => {
  if (m.untouched) {
    return "Find a question with 1 piece.";
  }
  return m.own.rows === 1
    ? "1 row is always 1 piece."
    : `${m.own.rows} rows: ${pieces(m.own.pieces)}.`;
};

/** The person asks for some days and some hours, with a click on their names. */
const direct = (initial: number, max: number) =>
  ({ initial, snap: true, control: { kind: "direct", min: 1, max } }) as const;

/** Which questions find their rows in one piece of an index on two columns. */
export const scene = defineScene<PairParams, PairModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: "How many pieces?", min: 1, max: 30 },
    },
    first: {
      initial: OWN.first,
      snap: true,
      control: {
        kind: "choice",
        label: "Index on",
        options: COLUMNS.map((column) => `${column}, ${otherOf(column)}`),
      },
    },
    dayFrom: direct(OWN.dayFrom, countOf("day")),
    dayTo: direct(OWN.dayTo, countOf("day")),
    hourFrom: direct(OWN.hourFrom, countOf("hour")),
    hourTo: direct(OWN.hourTo, countOf("hour")),
  },
  steps: [
    {
      id: "line",
      title: "First the day, then the hour",
      controls: [],
      beats: [
        rest(3, table),
        go(3.2, "index", line),
        rest(0.8, line),
        go(0.4, "groups", order),
        rest(3, order),
      ],
    },
    {
      id: "one",
      title: "One day",
      controls: [],
      beats: [
        go(0.25, "one", tuesday),
        rest(2.2, tuesday),
        go(1.6, "one found", jump),
        rest(0.8, jump),
        rest(3, neighbours),
        go(0.6, "whole", whole),
        go(1.4, "whole found", whole),
        rest(2.4, whole),
      ],
    },
    {
      id: "each",
      title: "Each day",
      controls: ["guess"],
      beats: [
        { ...go(0.25, "each", each), controls: [] },
        { ...rest(2, each), controls: [] },
        { ...rest(8, ask), ask: "guess" },
        go(4, "each found", groups),
        rest(0.4, groups),
        rest(2.4, five),
        go(0.6, "many", year),
        rest(2.6, year),
        go(0.4, "all", instead),
        rest(3.2, instead),
      ],
    },
    {
      id: "both",
      title: "Two ranges",
      controls: [],
      beats: [
        go(0.25, "both", ranges),
        rest(2.2, ranges),
        go(2.2, "both found", forEachDay),
        rest(1.8, forEachDay),
        go(2, "over", over),
        rest(3.4, over),
      ],
    },
    {
      id: "swap",
      title: "The hour comes first",
      controls: [],
      beats: [
        go(0.25, "each again", again),
        rest(2.2, again),
        go(0.4, "bright", swap),
        rest(1.6, swap),
        go(1.8, "away", same),
        go(0.1, "turned", same),
        go(3, "other index", same),
        rest(2.2, other),
        go(1.4, "each in one", one),
        rest(1.6, one),
        go(0.4, "rule", rule),
        rest(4, rule),
        go(0.6, "one again", but),
        go(2.4, "one in three", but),
        rest(2.4, butNow),
        go(0.6, "both again", both),
        go(2.4, "both in three", both),
        rest(2.4, bothNow),
        go(0.4, "end", noOrder),
        rest(3.2, noOrder),
      ],
    },
    {
      id: "try",
      title: "Ask your own question",
      controls: ["first", "dayFrom", "dayTo", "hourFrom", "hourTo"],
      // The picture of the person is there at the stop of this step, and then the controls come.
      beats: [{ ...go(0.25, "try", explore), controls: [] }, rest(5.35, explore)],
    },
  ],
  model,
  Overlay,
});
