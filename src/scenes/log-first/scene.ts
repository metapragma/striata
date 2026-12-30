import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { type LogFirstModel, type LogFirstParams, model } from "./math";
import { DISK_NAMES } from "./math/draw";
import { shotOf } from "./math/film";
import { Overlay } from "./overlay";

type RecoveryBeat = Beat<LogFirstParams, LogFirstModel>;
type Caption = RecoveryBeat["caption"];

/** The picture goes to a shot. The model gives each part its soft start and its soft end. */
const go = (duration: number, shot: string, caption: Caption): RecoveryBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): RecoveryBeat => ({ duration, caption });
const quiet = (beats: readonly RecoveryBeat[]): RecoveryBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const costs = ({ old }: LogFirstModel): string => `A shirt costs ${old}.`;
const copies = "The change starts in memory.";
const writes = ({ now }: LogFirstModel): string => `Ada writes ${now}, but is not finished.`;
const keeps = "A note keeps the old price.";
const both = "Both must go down to the disk.";
const oneByOne = "But only one can go at a time.";
const which = "Which one must go first?";

const reply = ({ first }: LogFirstModel): string => {
  switch (first) {
    case "page":
      return "The page? Let us try it.";
    case "note":
      return "The note? Look why not the page.";
    case "no difference":
      return "No difference? Try the page first.";
    case null:
      return "Let us try the page first.";
  }
};
const covers = ({ old, now }: LogFirstModel): string => `On the disk, ${now} replaces ${old}.`;
const fails = "Then the power fails.";
const gone = "All that was in memory is gone.";
const mustGo = ({ now }: LogFirstModel): string => `Ada was not finished: ${now} must go.`;
const before = "But what was the price before?";
const maybeOld = ({ old, now }: LogFirstModel): string => `Perhaps ${old}, and Ada made it ${now}.`;
const maybeNew = ({ now }: LogFirstModel): string => `Perhaps it was ${now} all the time.`;
const same = "Both leave the same disk.";
const nobody = "So no program can repair it.";

const again = "Now the note goes first.";
const samePlace = "The power fails at the same place.";
const still = ({ old }: LogFirstModel): string => `The page still says ${old}. All is good.`;
const too = "And if the page goes down, too?";
const failsAgain = "The power fails again.";
const says = ({ now, old }: LogFirstModel): string => `${now} must go, and the note says ${old}.`;

const four = "A crash can leave these four disks.";
const pick = "Which one can nobody repair?";
const picked = ({ found, now }: LogFirstModel): string =>
  found ? `Right: ${now}, and no note.` : `It is this one: ${now}, and no note.`;
const start = "Each order starts at this disk.";
const end = "And each order ends at that one.";
const harmless = "So the order looks harmless.";
const through = "But one way goes through this disk.";
const rule = "So the note must go first.";
const name = "This is write-ahead logging.";

const explore = ({ pressed: { note, page, cut }, old, now }: LogFirstModel): string => {
  if (!cut) {
    if (note && page) {
      return "Both are down. Cut the power.";
    }
    if (page) {
      return "Now cut the power.";
    }
    return note ? "Send the page, or cut the power." : "Press the page or the note.";
  }
  if (page) {
    return note ? `The note brings the ${old} back.` : `${old} or ${now}? Nobody can know it.`;
  }
  return `The page still says ${old}. All is good.`;
};

const PRESS = { initial: 0, snap: true, control: { kind: "direct", min: 0, max: 1 } } as const;

/**
 * Why the log goes to the disk before the page. The picture has two places, and the
 * crash takes one of them away. A person sees what is left, and must repair it.
 */
export const scene = defineScene<LogFirstParams, LogFirstModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    first: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "Which one must go first?",
        min: 1,
        max: 3,
        options: ["The page", "The note", "It makes no difference"],
      },
    },
    disk: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "Which disk can nobody repair?",
        min: 1,
        max: DISK_NAMES.length,
        options: DISK_NAMES,
      },
    },
    sendNote: PRESS,
    sendPage: PRESS,
    cut: PRESS,
  },
  steps: [
    {
      id: "change",
      title: "One change, and its note",
      controls: ["first"],
      beats: [
        ...quiet([
          rest(2.2, costs),
          go(1.4, "copy", copies),
          rest(1.4, copies),
          go(0.9, "new price", writes),
          rest(1.7, writes),
          go(0.9, "with note", keeps),
          rest(1.6, keeps),
          go(0.6, "early", both),
          rest(2.4, both),
          rest(2.4, oneByOne),
          go(0.4, "which first", which),
        ]),
        { ...rest(12, which), ask: "first" as const },
      ],
    },
    {
      id: "page-first",
      title: "The page goes first",
      controls: ["first"],
      beats: [
        go(0.4, "reply", reply),
        rest(1.6, reply),
        ...quiet([
          go(1.5, "page down", covers),
          rest(1.1, covers),
          go(0.5, "page crash", fails),
          rest(1.3, fails),
          go(0.5, "lost", gone),
          rest(1.9, gone),
          rest(2.5, mustGo),
          go(0.5, "before", before),
          rest(2.1, before),
          go(0.9, "was old", maybeOld),
          rest(1.8, maybeOld),
          go(0.9, "was new", maybeNew),
          rest(1.8, maybeNew),
          rest(2.3, same),
          rest(2.6, nobody),
        ]),
      ],
    },
    {
      id: "note-first",
      title: "The note goes first",
      controls: [],
      beats: [
        go(1, "again", again),
        rest(0.5, again),
        go(1.4, "note down", again),
        rest(0.4, again),
        go(0.5, "note crash", samePlace),
        rest(1.8, samePlace),
        go(1, "note repair", still),
        rest(1.8, still),
        go(0.7, "power again", too),
        go(1.4, "both down", too),
        rest(0.4, too),
        go(0.5, "both crash", failsAgain),
        rest(1.3, failsAgain),
        go(1.6, "both repair", says),
        rest(1.9, says),
      ],
    },
    {
      id: "four",
      title: "Four disks",
      controls: ["disk"],
      beats: [
        ...quiet([go(1.8, "square", four), rest(1.4, four), go(0.4, "which disk", pick)]),
        { ...rest(12, pick), ask: "disk" as const },
        go(0.5, "this disk", picked),
        rest(2.2, picked),
        ...quiet([
          go(0.5, "first disk", start),
          rest(1.6, start),
          go(0.8, "two ways", end),
          rest(1.6, end),
          rest(2.2, harmless),
          go(0.5, "bad way", through),
          rest(2.1, through),
          go(0.7, "good way", rule),
          rest(2, rule),
          go(0.5, "name", name),
          rest(2.7, name),
        ]),
      ],
    },
    {
      id: "try",
      title: "Send them, and cut the power",
      controls: ["sendNote", "sendPage", "cut"],
      beats: [go(0.25, "try", explore), rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
