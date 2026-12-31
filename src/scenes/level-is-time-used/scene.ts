import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { type LevelModel, type LevelParams, model } from "./math";
import { ANSWERS } from "./math/draw";
import { shotOf } from "./math/film";
import { BREAK } from "./math/moment";
import { LIFT, OWN_END, RECOUNT, STORY } from "./math/run";
import { Overlay } from "./overlay";

type LevelBeat = Beat<LevelParams, LevelModel>;

/** The picture goes to a shot, and the time goes on. The model gives the shot its soft start. */
const go = (
  duration: number,
  shot: string,
  caption: LevelBeat["caption"],
  now?: number,
): LevelBeat => ({
  duration,
  to: { shot: shotOf(shot), ...(now === undefined ? {} : { now }) },
  caption,
  ease: linear,
});
/** Only the time goes on. */
const runs = (duration: number, now: number, caption: LevelBeat["caption"]): LevelBeat => ({
  duration,
  to: { now },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: LevelBeat["caption"]): LevelBeat => ({
  duration,
  caption,
});

const nobody = "Nobody knows which job is short.";
const top = "So each new job starts at the top.";
const sinks = "It sinks while it uses the CPU.";
const leaves = "After 2 minutes, it leaves the top.";
const bottom = "After 5, it is at the bottom.";

const mail = "A mail comes. It starts at the top.";
const first = "The highest level goes first.";
const done = "The mail is done at the top.";

const ask = "Where does a new photo start?";
const reply = ({ start }: LevelModel): string =>
  start === 2 ? "No: at the top, like each new job." : "At the top, like each new job.";
const photo = "After 2, it goes to the middle.";
const middle = "It is done after 4, in the middle.";
const meaning = "So far, the level shows CPU time.";

const game = "A game wants to stay at the top.";
const pause = "After 1 minute, it makes a break.";
const zero = "But a break sets the count to 0.";
const stays = "Break after break, it stays up.";
const used = "It used 5 minutes, and is still up.";
const count = "Better: count all minutes it used.";
const turns = "At the bottom, the two take turns.";

const mails = "But new mails come all the time.";
const wait = "The two at the bottom only wait.";
const lift = "So now and then, we lift all jobs.";
const again = "At the top, all jobs take turns.";

const explore = ({ own }: LevelModel): string =>
  own.next === null
    ? `The video got ${own.video} of ${OWN_END}${own.plain ? ". Try a rule." : " minutes."}`
    : own.lifted
      ? "The lift: both start at the top."
      : own.alone
        ? `Next, the ${own.next}: it is higher up.`
        : `Next, the ${own.next}: it is its turn.`;

/**
 * Each job starts at the top and goes down with the time that it uses. Then a job that breaks
 * the count shows why the level must be the used time, and many new jobs show why the count
 * must start again from time to time.
 */
export const scene = defineScene<LevelParams, LevelModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    now: { initial: 0 },
    own: { initial: 0, snap: true },
    start: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: ask, min: 1, max: ANSWERS.length, options: [...ANSWERS] },
    },
    minute: {
      initial: OWN_END,
      snap: true,
      control: { kind: "direct", min: 0, max: OWN_END },
    },
    countsAll: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: 1 } },
    lifts: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: 1 } },
  },
  steps: [
    {
      id: "unknown",
      title: "As if it were short",
      controls: [],
      beats: [
        rest(3.4, nobody),
        go(0.8, "as if short", top),
        rest(3, top),
        go(0.6, "works", sinks, 0.4),
        runs(2.2, 2, sinks),
        rest(2.6, leaves),
        runs(3, 5, bottom),
        rest(1, bottom),
      ],
    },
    {
      id: "mail",
      title: "A short job",
      controls: [],
      beats: [
        go(0.8, "mail comes", mail),
        rest(2.2, mail),
        go(0.8, "mail first", first, 5.4),
        rest(2, first),
        runs(1.4, 6, first),
        go(0.6, "mail done", done),
        rest(2.4, done),
      ],
    },
    {
      id: "photo",
      title: "A longer job",
      controls: ["start"],
      beats: [
        ...[go(0.8, "photo comes", ask), go(0.6, "ask", ask)].map((beat) => ({
          ...beat,
          controls: [],
        })),
        { ...rest(12, ask), ask: "start" as const },
        go(0.8, "photo starts", reply),
        go(0.6, "photo works", reply, 6.4),
        rest(1.4, reply),
        runs(2, 8, photo),
        rest(0.8, photo),
        runs(2.4, 10, middle),
        rest(1.4, middle),
        go(0.8, "meaning", meaning),
        rest(3.4, meaning),
      ],
    },
    {
      id: "trick",
      title: "A trick",
      controls: [],
      beats: [
        go(0.8, "short ones go", game),
        go(0.8, "game comes", game),
        go(0.6, "game works", game, 10.25),
        rest(1.4, game),
        go(1.2, "break", pause, 10 + BREAK + 0.1),
        rest(2, pause),
        go(1.4, "zero", zero, 11),
        rest(2.6, zero),
        go(0.8, "again", stays, 11.8),
        runs(3.6, RECOUNT, stays),
        go(0.8, "still up", used),
        rest(3, used),
        go(1.6, "count all", count),
        rest(2, count),
        go(0.8, "turns", turns, RECOUNT + 0.6),
        runs(1.8, RECOUNT + 2, turns),
        rest(1, turns),
      ],
    },
    {
      id: "lift",
      title: "Lift all jobs",
      controls: [],
      beats: [
        go(0.6, "mails", mails, RECOUNT + 2.2),
        runs(3, LIFT - 0.5, mails),
        go(0.6, "they wait", wait),
        rest(2.6, wait),
        runs(0.6, LIFT, wait),
        go(1.8, "lift", lift),
        rest(2.4, lift),
        go(0.6, "all take turns", again, LIFT + 0.4),
        runs(3.2, STORY.until, again),
        rest(0.8, again),
      ],
    },
    {
      id: "try",
      title: "Your rules",
      controls: ["minute", "countsAll", "lifts"],
      beats: [
        ...[
          go(0.1, "away", explore),
          { duration: 0.05, to: { own: 1 }, caption: explore, ease: linear },
          go(0.1, "own", explore),
        ].map((beat) => ({ ...beat, controls: [] })),
        rest(6, explore),
      ],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
