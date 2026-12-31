import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { FIRST, type HoursModel, type HoursParams, model } from "./math";
import { ANSWERS } from "./math/draw";
import { shotOf } from "./math/film";
import { CHANGES, PERIODS } from "./math/hour";
import { Overlay } from "./overlay";

type HoursBeat = Beat<HoursParams, HoursModel>;
type Caption = HoursBeat["caption"];

/** The picture goes to a shot. The model gives the shot its soft start. */
const go = (duration: number, shot: string, caption: Caption): HoursBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): HoursBeat => ({ duration, caption });
/** Beats in which the person cannot set a value yet. */
const quiet = (beats: readonly HoursBeat[]): readonly HoursBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const five = "Your flight leaves from gate 5.";
const copy = "Your phone keeps a copy of it.";
const eight = "At 9:26, the gate changes to 8.";
const still = "The phone still says gate 5.";
const asks = "The phone asks every 20 minutes.";

const any = "The change can come at any time.";
const less = "The copy is old for under 20 min.";
const more = "Every 10 minutes: under 10 min.";
const files = "File systems do this, too.";

const nothing = "Now the phone asks nothing.";
const instead = "Instead, the airline calls it.";
const told = "So the copy is old for 1 minute.";

const lost = "Then the call of 9:21 is lost.";
const ask = "How long is this copy old now?";
const reply = ({ value }: HoursModel): string => {
  switch (ANSWERS[value - 1]) {
    case "no limit":
      return "Right, no limit: it hears nothing.";
    case "1 minute":
    case "20 minutes":
      return "No, no limit: it hears nothing.";
    default:
      return "No limit: the phone hears nothing.";
  }
};
const both = "So let the phone also ask.";
const limit = "Now it is under 20 min again.";

const explore = ({ ways, isFirst, lostAt, until }: HoursModel): string => {
  const { every, calls } = ways;
  if (isFirst) {
    return "Click another row to lose its call.";
  }
  if (!calls) {
    return every === 0 ? "Nobody says anything: no limit." : `Only questions: under ${every} min.`;
  }
  if (lostAt === null) {
    return "All calls arrive: 1 minute.";
  }
  return until === null
    ? `The call of ${lostAt} is lost: no limit.`
    : `Lost, but the phone asks at ${until}.`;
};

/**
 * One hour as two strips, for the airline and for the phone. Then the strip of the phone becomes twelve
 * rows, each with the change at another time. A question is a line through all rows.
 */
export const scene = defineScene<HoursParams, HoursModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    value: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: ask, min: 1, max: ANSWERS.length, options: [...ANSWERS] },
    },
    every: {
      initial: FIRST.every,
      snap: true,
      control: { kind: "direct", min: 0, max: PERIODS.length - 1 },
    },
    calls: { initial: FIRST.calls, snap: true, control: { kind: "direct", min: 0, max: 1 } },
    lost: {
      initial: FIRST.lost,
      snap: true,
      control: { kind: "direct", min: 0, max: CHANGES.length },
    },
  },
  steps: [
    {
      id: "hour",
      title: "One hour",
      controls: [],
      beats: [
        rest(3, five),
        go(1, "copy", copy),
        rest(1.8, copy),
        go(1.2, "change", eight),
        rest(1.8, eight),
        go(1.4, "still", still),
        rest(3, still),
        go(1.2, "asks", asks),
        rest(4.4, asks),
      ],
    },
    {
      id: "all",
      title: "Each possible change",
      controls: [],
      beats: [
        go(2.2, "all", any),
        rest(4.6, any),
        go(0.6, "longest", less),
        rest(4.2, less),
        go(1.2, "more", more),
        rest(4.8, more),
        go(0.6, "files", files),
        rest(4.2, files),
      ],
    },
    {
      id: "calls",
      title: "The airline calls",
      controls: [],
      beats: [
        go(1.4, "nothing", nothing),
        rest(1, nothing),
        go(1.6, "one hour", nothing),
        rest(0.6, nothing),
        go(1, "call", instead),
        rest(4, instead),
        go(1.8, "all told", told),
        rest(4.4, told),
      ],
    },
    {
      id: "lost",
      title: "One lost call",
      controls: ["value"],
      beats: [
        ...quiet([go(0.8, "lost", lost), rest(2.2, lost), go(0.6, "ask", ask)]),
        { ...rest(12, ask), ask: "value" as const },
        go(1.4, "no limit", reply),
        rest(4.4, reply),
        go(1.2, "both", both),
        rest(5, both),
        go(0.6, "together", limit),
        rest(5, limit),
      ],
    },
    {
      id: "try",
      title: "Your turn",
      controls: ["every", "calls", "lost"],
      beats: [...quiet([go(0.8, "try", explore)]), rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
