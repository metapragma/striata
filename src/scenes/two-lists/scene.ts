import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { GUESSES, type ListsModel, type ListsParams, model } from "./math";
import { shotOf } from "./math/film";
import { ALL_ROWS, LANGUAGES, LESSONS, maskOf } from "./math/pairs";
import { Overlay } from "./overlay";

type ListsBeat = Beat<ListsParams, ListsModel>;
type Caption = ListsBeat["caption"];

/** The picture goes to a shot. */
const go = (duration: number, shot: string, caption: Caption): ListsBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): ListsBeat => ({ duration, caption });
/** The picture changes, and then the person has time to read. */
const show = (move: number, shot: string, stay: number, caption: Caption): ListsBeat[] => [
  go(move, shot, caption),
  rest(stay, caption),
];
/** Beats before a question: the person cannot answer yet. */
const quiet = (beats: readonly ListsBeat[]): ListsBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const plane = "Ada flies one plane, the A320.";
const languages = "Ada speaks two languages.";
const both = "On any plane, Ada can speak both.";
const rows = "Two languages, so two rows.";

const now = "Now Ada flies the B737, too.";
const which = "Which language goes with it?";
const reply = ({ guess }: ListsModel): string =>
  guess === null
    ? "First, try only English."
    : `You said ${guess}. ${guess === LANGUAGES[0] ? "Let us try it." : "Try only English."}`;
const alone = "Now Polish is only with the A320.";
const any = "But Ada speaks it on any plane.";
const too = "So the B737 needs Polish, too.";
const cost = "One new plane, two new rows.";

const box = "Put the planes on top.";
const full = "A full place is one row.";
const danish = "Ada learns Danish: two new places.";
const fill = "Danish needs a row for each plane.";
const atr = "The ATR opens three new places.";
const three = "Again, each language needs a row.";
const facts = ({ languages: a, planes: b }: ListsModel): string =>
  `${a} + ${b} facts, but ${a} × ${b} rows.`;

const cut = "Give each list its own table.";
const enough = ({ languages: a, planes: b }: ListsModel): string =>
  `Now ${a} + ${b} rows are enough.`;
const one = "The ATR is one row, not three.";
const join = "A join gives each pair again.";
const same = "The same rows, so nothing is lost.";
const form = "Both are in fourth normal form.";

const lessons = "Another table: Ada gives lessons.";
const only = "On the A320, only in English.";
const empty = "Empty: Ada gives no such lesson.";
const again = "Cut this table, and join it again.";
const wrong = ({ falseLessons }: ListsModel): string => `The join adds ${falseLessons} false rows.`;
const keep = "So keep the lessons in one table.";

const explore = ({ own: { isStart, rows: count, false: wrongs } }: ListsModel): string => {
  if (isStart) {
    return "Click until a join adds no row.";
  }
  if (count === 0) {
    return "No rows, so no false rows.";
  }
  return wrongs === 0
    ? "Today, a join gives the same rows."
    : `A join adds ${wrongs} false ${wrongs === 1 ? "row" : "rows"}.`;
};

/**
 * Why two independent lists need two tables. The box of the pilot is the one of "Join: count the rows": the
 * languages stand at the side, the planes on top, and a row is where two of them meet.
 */
export const scene = defineScene<ListsParams, ListsModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: which, min: 1, max: GUESSES.length, options: GUESSES },
    },
    rows: {
      initial: maskOf(LESSONS),
      snap: true,
      control: { kind: "direct", min: 0, max: ALL_ROWS },
    },
  },
  steps: [
    {
      id: "one",
      title: "One plane",
      controls: [],
      beats: [
        rest(2.8, plane),
        ...show(0.6, "the languages", 1.8, languages),
        rest(2.2, both),
        ...show(0.6, "two rows", 2, rows),
      ],
    },
    {
      id: "second",
      title: "A second plane",
      controls: ["guess"],
      beats: [
        ...quiet(show(0.8, "the new plane", 1.8, now)),
        { ...rest(12, which), ask: "guess" },
        ...show(0.7, "only English", 1.6, reply),
        ...show(0.6, "Polish with one plane", 2.2, alone),
        ...show(0.6, "Polish without a plane", 2.2, any),
        ...show(0.9, "Polish, too", 1.6, too),
        ...show(0.6, "two new rows", 2, cost),
      ],
    },
    {
      id: "box",
      title: "Each with each",
      controls: [],
      beats: [
        go(0.5, "four rows", box),
        ...show(1.8, "box", 0.6, box),
        ...show(0.8, "four", 1.8, full),
        ...show(0.8, "Danish", 1.7, danish),
        ...show(0.9, "six", 1.7, fill),
        ...show(0.8, "ATR", 1.6, atr),
        ...show(0.9, "nine", 1.6, three),
        ...show(0.6, "full", 2.6, facts),
      ],
    },
    {
      id: "lists",
      title: "Two tables",
      controls: [],
      beats: [
        go(1.8, "edges", cut),
        ...show(1.4, "lists", 0.8, cut),
        ...show(0.7, "lists, counted", 1.9, enough),
        ...show(0.6, "ATR, one row", 2, one),
        ...show(0.6, "two tables", 2, form),
        go(1.4, "edges again", join),
        ...show(1.8, "joined", 0.5, join),
        ...show(0.7, "joined, counted", 2.4, same),
      ],
    },
    {
      id: "lessons",
      title: "Each pair is a fact",
      controls: [],
      beats: [
        ...show(1, "lessons", 2, lessons),
        ...show(0.6, "one lesson", 1.9, only),
        rest(2.4, empty),
        go(1.6, "lessons, cut", again),
        ...show(1.6, "lessons, joined", 0.6, again),
        ...show(0.8, "false rows", 2, wrong),
        rest(2.2, keep),
        go(0.4, "own", keep),
      ],
    },
    {
      id: "own",
      title: "Write the rows",
      controls: ["rows"],
      beats: [rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
