import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { model, type QueueModel, type QueueParams } from "./math";
import { ANSWERS } from "./math/draw";
import { shotOf } from "./math/film";
import { COMES, END, LONG, SHORT } from "./math/visits";
import { Overlay } from "./overlay";

type QueueBeat = Beat<QueueParams, QueueModel>;
type Caption = QueueBeat["caption"];
type Numbers = Partial<Pick<QueueParams, "now" | "rule" | "ben">>;

/** The picture goes to a shot, and the time can go on. The model gives the shot its soft start. */
const go = (duration: number, shot: string, caption: Caption, more: Numbers = {}): QueueBeat => ({
  duration,
  to: { shot: shotOf(shot), ...more },
  caption,
  ease: linear,
});
/** Only the time goes on. */
const runs = (duration: number, now: number, caption: Caption, more: Numbers = {}): QueueBeat => ({
  duration,
  to: { now, ...more },
  caption,
  ease: linear,
});
/** The time goes back. */
const back = (duration: number, now: number, shot: string, caption: Caption): QueueBeat => ({
  duration,
  to: { now, shot: shotOf(shot) },
  caption,
});
const rest = (duration: number, caption: Caption): QueueBeat => ({ duration, caption });
/** The time stops this much before Ben stops. At the end, the round ends of the bars would show who is next. */
const BEFORE_END = 0.3;

/** A value that only a click in the picture sets. */
const clicked = {
  initial: 0,
  snap: true,
  control: { kind: "direct", min: 0, max: 1 },
} as const;
/** Beats in which the person cannot set a value yet. */
const quiet = (beats: readonly QueueBeat[]): readonly QueueBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const ben = "Ben reads the list.";
const ada = "Ada wants to change the list.";
const alone = "A writer must be alone: Ada waits.";
const share = "Cid may read, too: readers share.";

const stillCid = "Ben stops, but Cid still reads.";
const dan = "Dan starts before Cid stops.";
const eve = "Eve starts before Dan stops.";
const always = "So there is always a reader.";
const never = "If this goes on, Ada never writes.";
const last = "Here, Ada can write after Eve.";
const eight = "Ada waited for 8 minutes.";

const again = "Back to the time when Cid comes.";
const rule = "Now nobody may pass Ada.";
const behind = "So Cid must wait behind Ada.";
const ask = "When can Ada write now?";
const reply = ({ start }: QueueModel): string => {
  switch (ANSWERS[start - 1]) {
    case "After Ben":
      return "Right: then nobody else reads.";
    case "After Cid":
      return "No, after Ben: Cid is behind Ada.";
    case "After Eve":
      return "No, after Ben: Eve comes later.";
    default:
      return "After Ben: then nobody else reads.";
  }
};
const soon = "Ada waited only 2 minutes.";
const together = "Then Cid and Dan read together.";
const direct = "Eve can read at once: Ada is done.";
const price = "But Cid and Dan had to wait, too.";

const what = "What if Ben reads for 7 minutes?";
const adaWaits = "Then Ada waits for longer.";
const all = "And all others wait behind Ada.";
const four = "Only Ben reads, and four wait.";
const after = "Ada writes, then the others read.";

const explore = ({ tried, waits: { writer, readers } }: QueueModel): string =>
  tried
    ? `Ada waits ${writer} min, readers ${readers} in all.`
    : "Who reads longer? Click a reader.";

/**
 * A writer needs a time in which nobody reads. The visits of the readers are bars over time, and a
 * new reader closes each gap. With the rule that nobody passes, the gap comes. Then one long reader
 * makes everybody wait.
 */
export const scene = defineScene<QueueParams, QueueModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    now: { initial: 0 },
    rule: clicked,
    ben: clicked,
    cid: clicked,
    dan: clicked,
    eve: clicked,
    start: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: ask, min: 1, max: ANSWERS.length, options: [...ANSWERS] },
    },
  },
  steps: [
    {
      id: "writer",
      title: "One writer",
      controls: [],
      beats: [
        runs(1.6, COMES.Ada, ben),
        rest(0.8, ben),
        runs(1.6, COMES.Cid, ada),
        rest(1, ada),
        go(0.6, "alone", alone),
        rest(2.8, alone),
        go(0.6, "share", share, { now: 2.4 }),
        runs(1, SHORT, share),
        rest(2.8, share),
      ],
    },
    {
      id: "gap",
      title: "One after the other",
      controls: [],
      beats: [
        go(0.6, "no gap", stillCid, { now: 3.4 }),
        runs(1, COMES.Dan, stillCid),
        rest(1.2, stillCid),
        runs(2.4, 5.6, dan),
        rest(0.8, dan),
        runs(2, 7, eve),
        rest(1.2, eve),
        runs(1.6, 8, always),
        rest(0.8, always),
        go(0.6, "never", never),
        rest(3.2, never),
        go(0.6, "at last", last, { now: 8.6 }),
        runs(2.6, 11, last),
        go(0.6, "late", eight),
        rest(1.8, eight),
      ],
    },
    {
      id: "rule",
      title: "A new rule",
      controls: ["start"],
      beats: [
        ...quiet([
          back(1.8, COMES.Cid, "back", again),
          rest(1, again),
          { ...rest(2, rule), to: { rule: 1 } },

          runs(1.4, SHORT - BEFORE_END, behind),
          rest(1.4, behind),
          go(0.6, "ask", ask),
        ]),
        { ...rest(12, ask), ask: "start" as const },
        go(0.6, "answer", reply, { now: 3.4 }),
        runs(2.2, 5, reply),
        rest(0.6, reply),
        go(0.6, "soon", soon),
        rest(1.6, soon),
        go(0.6, "together", together),
        runs(1.2, COMES.Eve, together),
        rest(1, together),
        runs(2.4, 9, direct),
        go(0.6, "price", price),
        rest(3.8, price),
      ],
    },
    {
      id: "long",
      title: "A long reader",
      controls: [],
      beats: [
        back(1.8, SHORT - BEFORE_END, "long", what),
        rest(0.8, what),
        runs(1.4, 4, adaWaits, { ben: 1 }),
        rest(0.8, adaWaits),
        runs(2.4, LONG - BEFORE_END, all),
        go(0.6, "again", all),
        rest(3.8, all),
        go(0.6, "all wait", four),
        rest(3.8, four),
        go(0.6, "after", after, { now: 7.5 }),
        runs(3.4, 12, after),
        rest(0.8, after),
      ],
    },
    {
      id: "try",
      title: "Your turn",
      controls: ["rule", "ben", "cid", "dan", "eve"],
      beats: [{ ...go(0.4, "try", explore, { now: END }), controls: [] }, rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
