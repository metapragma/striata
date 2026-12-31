import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { ANSWERS, model, shotOf, type WalkModel, type WalkParams } from "./math";
import { ORDERS, SIZES, WEEKS } from "./math/walk";
import { Overlay } from "./overlay";

type WalkBeat = Beat<WalkParams, WalkModel>;
type Caption = WalkBeat["caption"];

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: Caption): WalkBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): WalkBeat => ({ duration, caption });

const steps = (m: WalkModel): string => `Here are the steps of ${m.weeks} weeks.`;
const byWeek = "You can add them week by week.";
const byDay = "Or day by day, first all Mondays.";
const same = (m: WalkModel): string => `Both ways, the sum is ${m.sum}.`;

const pages = "Each week lies on its own page.";
const table = "The table says where each page is.";
const list = (m: WalkModel): string => `The processor keeps only ${m.places} rows.`;

const first = "The program reads one number.";
const missing = "Page 0 is not in the list yet.";
const looks = "So the processor needs a look-up.";
const keeps = "And it keeps the row in the list.";
const next = "The next one needs no look-up.";
const nor = "Nor does the rest of the week.";
const each = "Each new week needs one look-up.";
const done = "Page 0 leaves, but its week is done.";
const nobody = "Nobody needs its row any more.";
const eight = (m: WalkModel): string => `${m.lookUps.weeks} look-ups for ${m.numbers} numbers.`;

const question = "How many look-ups, day by day?";
const again = "Start again, with an empty list.";
const full = (m: WalkModel): string => `${m.places} Mondays, and the list is full.`;
const noPlace = "There is no free row for page 4.";
const goes = "So the row of page 0 must leave.";
const others = "Then pages 1, 2 and 3 leave, too.";
const tuesday = "Tuesday starts at page 0 again.";
const gone = "But its row is not there any more.";
const helps = "So a second look-up for page 0.";
const before = "Each row leaves before its next use.";
const goesOn = "So it goes on until Sunday.";
const all = ({ guess, lookUps }: WalkModel): string => {
  const start =
    guess === ANSWERS[0]
      ? `No, ${lookUps.days}`
      : guess === ANSWERS[1]
        ? "Far more"
        : guess === ANSWERS[2]
          ? `Yes, ${lookUps.days}`
          : `${lookUps.days}`;
  return `${start}: one for each number.`;
};
const time = "A real processor loses time here.";

const large = "Now put two weeks on each page.";
const room = (m: WalkModel): string => `Day by day again: all ${m.lookUps.large} pages fit.`;
const stays = "So no row must leave the list.";
const four = ({ lookUps }: WalkModel): string =>
  `${lookUps.large} look-ups, and not ${lookUps.days}.`;

const explore = ({ result, places }: WalkModel): string => {
  if (result === null) {
    return "Day by day, how many weeks fit?";
  }
  const { run, pages: count, lookUps, fits } = result;
  const needs = lookUps === 1 ? "1 look-up" : `${lookUps} look-ups`;
  if (run.order === "weeks") {
    return `Week by week: ${needs}.`;
  }
  return fits
    ? `${count === 1 ? "1 page fits" : `${count} pages fit`}: ${needs}.`
    : `${count} pages, ${places} places: ${needs}.`;
};

/**
 * The processor remembers the frames of a few pages. The scene adds the same numbers in two orders.
 * In one of them, each page leaves the list before the program needs it again.
 */
export const scene = defineScene<WalkParams, WalkModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: question,
        min: 1,
        max: ANSWERS.length,
        options: ANSWERS,
      },
    },
    weeks: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: WEEKS } },
    order: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: ORDERS.length } },
    size: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: SIZES.length } },
  },
  steps: [
    {
      id: "sum",
      title: "One sum, two orders",
      controls: [],
      beats: [
        rest(2.8, steps),
        go(0.6, "one week", byWeek),
        rest(1.8, byWeek),
        go(0.6, "one day", byDay),
        rest(1.9, byDay),
        go(0.6, "same sum", same),
        rest(1.6, same),
      ],
    },
    {
      id: "list",
      title: "The table and the short list",
      controls: [],
      beats: [
        go(0.8, "pages", pages),
        rest(1.6, pages),
        go(0.8, "table", table),
        rest(3, table),
        go(0.8, "list", list),
        rest(3.2, list),
      ],
    },
    {
      id: "weeks",
      title: "Week by week",
      controls: [],
      beats: [
        go(0.6, "first number", first),
        rest(1.6, first),
        go(0.7, "not in the list", missing),
        rest(1.4, missing),
        go(0.8, "in the table", looks),
        rest(1.6, looks),
        go(1, "row comes", keeps),
        rest(1.4, keeps),
        go(0.9, "next number", next),
        rest(1.4, next),
        go(1.6, "one week done", nor),
        rest(0.6, nor),
        go(2.8, "four weeks done", each),
        go(1.8, "page 4 comes", done),
        rest(1.6, done),
        go(3, "all weeks done", nobody),
        go(0.4, "eight", eight),
        rest(2.6, eight),
      ],
    },
    {
      id: "days",
      title: "Day by day",
      controls: ["guess"],
      beats: [
        { ...rest(8, question), ask: "guess" },
        go(0.8, "again", again),
        rest(1.4, again),
        go(3.4, "list is full", full),
        rest(0.8, full),
        go(1, "page 4", noPlace),
        rest(1.2, noPlace),
        go(2, "page 0 goes", goes),
        rest(1.8, goes),
        go(2.7, "first day done", others),
        rest(0.4, others),
        go(0.6, "next day", tuesday),
        rest(1.6, tuesday),
        go(0.8, "page 0 is gone", gone),
        rest(1.6, gone),
        go(2, "page 0 again", helps),
        rest(0.5, helps),
        go(3, "second day done", before),
        rest(0.4, before),
        go(4.2, "all days done", goesOn),
        go(0.4, "one for each", all),
        rest(3.4, all),
        go(0.4, "time", time),
        rest(3.8, time),
      ],
    },
    {
      id: "large",
      title: "Larger pages",
      controls: [],
      beats: [
        go(1.4, "two weeks", large),
        rest(1.4, large),
        go(3.6, "room for all", room),
        rest(0.6, room),
        go(3, "large done", stays),
        go(0.4, "four", four),
        rest(2.8, four),
      ],
    },
    {
      id: "try",
      title: "Your own sum",
      controls: ["weeks", "order", "size"],
      // The picture of the person is there at the stop of this step.
      beats: [go(0.05, "ready", explore), go(0.2, "try", explore), rest(4.75, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
