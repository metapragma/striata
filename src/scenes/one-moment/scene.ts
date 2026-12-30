import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { type MomentModel, type MomentParams, model } from "./math";
import { MOMENTS, PRICES } from "./math/draw";
import { shotOf } from "./math/film";
import { STARTS } from "./math/store";
import { Overlay } from "./overlay";

type MomentBeat = Beat<MomentParams, MomentModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: MomentBeat["caption"]): MomentBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: MomentBeat["caption"]): MomentBeat => ({
  duration,
  caption,
});

const shirt = "A shirt has a shop and a web price.";
const shop = "Ben reads the price in the shop.";
const change = "Then Ada changes both prices.";
const place = ({ old, fresh }: MomentModel): string =>
  `The ${fresh} takes the place of the ${old}.`;
const web = ({ reads }: MomentModel): string => `At ${reads}, Ben reads the web price.`;
const when = ({ mixed }: MomentModel): string =>
  `When were the prices ${mixed[0]} and ${mixed[1]}?`;
const reply = ({ when: said, starts, reads, old, fresh }: MomentModel): string =>
  said === 1
    ? `At ${starts}, the web price was ${old}.`
    : said === 2
      ? `At ${reads}, the shop price was ${fresh}.`
      : said === 3
        ? "Right, never."
        : "Look at both rows.";
const never = ({ mixed }: MomentModel): string =>
  `Never: ${mixed[0]} ended when ${mixed[1]} began.`;

const stay = "Again, but the old prices stay.";
const beside = ({ old, fresh }: MomentModel): string => `The ${fresh} goes beside the old ${old}.`;
const back = ({ starts, old }: MomentModel): string =>
  `Ben started at ${starts}, so he gets ${old}.`;
const one = ({ snapshot, starts }: MomentModel): string =>
  `${snapshot[0]} and ${snapshot[1]}, both from ${starts}.`;

const early = "This time Ada starts before Ben.";
const busy = ({ fresh }: MomentModel): string => `Ada wrote ${fresh}, but is not done.`;
const which = "Which shop price does Ben get?";
const answer = ({ which: said, old, fresh }: MomentModel): string =>
  said === 1
    ? `Right, ${old}. Ada is not done yet.`
    : said === 2
      ? `Not ${fresh}. Ada is not done yet.`
      : `${old}. Ada is not done yet.`;
const done = "Ada is done. Both new prices begin.";
const still = ({ snapshot }: MomentModel): string =>
  `Ben still gets ${snapshot[0]} and ${snapshot[1]}.`;

const single = ({ old, fresh }: MomentModel): string => `What if ${fresh} replaces ${old} again?`;
const waits = "To prevent a mix, Ada must wait.";
const kept = "Now keep the old prices again.";
const nobody = "If old prices stay, neither waits.";

const long = "What if Ben needs a long time?";
const again = "Ada changes the prices once more.";
const room = "Ben is not done. All three stay.";
const old = "Ben is done. The old ones can go.";

const third = "A new day, and a third value.";
const explore = ({ own }: MomentModel): string =>
  !own.touched
    ? "Choose a time. Ben starts then."
    : own.kept
      ? `All three are from ${own.start}.`
      : own.together
        ? `All three were true at ${own.moment}, by luck.`
        : "These three were never together.";

/**
 * A reader and a writer at the same time. Each price has a row, and time goes to the
 * right. A version is a bar from one finished change to the next one. The way of the
 * reader leans if the reads are at different times, and it stands upright if the store
 * keeps the old versions: all values are from one moment.
 */
export const scene = defineScene<MomentParams, MomentModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    when: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "When were the prices 60 and 80?",
        min: 1,
        max: MOMENTS.length,
        options: MOMENTS,
      },
    },
    which: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: which, min: 1, max: PRICES.length, options: PRICES },
    },
    start: {
      initial: 0,
      snap: true,
      control: { kind: "direct", min: STARTS[0], max: STARTS[3] },
    },
    store: { initial: 0, snap: true, control: { kind: "direct", min: 1, max: 2 } },
  },
  steps: [
    {
      id: "mix",
      title: "Two reads at two times",
      controls: ["when"],
      beats: [
        ...[
          rest(2.4, shirt),
          go(1.2, "shop read", shop),
          rest(1, shop),
          go(1.8, "Ada works", change),
          rest(0.4, change),
          go(1, "replaced", place),
          rest(1.2, place),
          go(1.2, "web read", web),
          rest(1.4, web),
          go(0.9, "when", when),
        ].map((beat) => ({ ...beat, controls: [] })),
        { ...rest(12, when), ask: "when" as const },
        go(0.6, "chosen", reply),
        rest(2, reply),
        go(0.8, "edge", never),
        rest(2.2, never),
      ],
    },
    {
      id: "keep",
      title: "The old prices stay",
      controls: [],
      beats: [
        go(1.6, "old again", stay),
        go(0.8, "shop again", stay),
        go(1.6, "Ada works again", stay),
        go(1, "beside", beside),
        rest(1, beside),
        go(1, "web later", web),
        rest(1.1, web),
        go(1.6, "stands up", back),
        rest(1, back),
        go(0.7, "one moment", one),
        rest(2.4, one),
      ],
    },
    {
      id: "finished",
      title: "When does a change count?",
      controls: ["which"],
      beats: [
        ...[
          go(1.5, "earlier", early),
          go(0.05, "earlier, empty", early),
          rest(0.6, early),
          go(1.8, "at work", busy),
          rest(0.6, busy),
          go(0.7, "which", which),
        ].map((beat) => ({ ...beat, controls: [] })),
        { ...rest(12, which), ask: "which" as const },
        go(0.6, "not yet", answer),
        rest(2.2, answer),
        go(2.2, "finished", done),
        rest(1.2, done),
        go(0.9, "web after", web),
        rest(1, web),
        go(1.4, "still one", still),
        rest(1.6, still),
      ],
    },
    {
      id: "waits",
      title: "Who must wait?",
      controls: [],
      beats: [
        go(1.6, "one place again", single),
        go(0.05, "one place, empty", single),
        rest(0.8, single),
        go(2.2, "waits", waits),
        go(1.3, "after Ben", waits),
        rest(0.8, waits),
        go(0.8, "stands up again", kept),
        rest(1.2, kept),
        go(1.4, "no wait", nobody),
        rest(2.2, nobody),
      ],
    },
    {
      id: "room",
      title: "Old prices need room",
      controls: [],
      beats: [
        go(1.4, "long", long),
        rest(1, long),
        go(2, "changed again", again),
        rest(0.4, again),
        go(0.5, "all stay", room),
        rest(2, room),
        go(1, "old ones go", old),
        rest(1.8, old),
      ],
    },
    {
      id: "try",
      title: "You choose the start",
      controls: ["start", "store"],
      beats: [
        { ...go(0.8, "new day", third), controls: [] },
        { ...rest(1.8, third), controls: [] },
        { ...go(1.4, "try", explore), controls: [] },
        rest(6, explore),
      ],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
