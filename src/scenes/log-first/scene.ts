import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { type LogFirstModel, type LogFirstParams, model } from "./math";
import { DISK_NAMES } from "./math/draw";
import { shotOf } from "./math/film";
import { BAD_DISK } from "./math/story";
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

const costs = ({ old }: LogFirstModel): string => `This page says: a shirt costs ${old}.`;
const copies = "A copy goes up to the memory.";
const keeps = ({ now }: LogFirstModel): string => `Ada wants ${now}. First comes a note.`;
const writes = ({ now }: LogFirstModel): string => `Ada writes ${now}, but is not finished.`;
const both = "Both must go down to the disk.";
const oneByOne = "But only one can go at a time.";
const which = "Which one must go first?";

const reply = ({ first }: LogFirstModel): string => {
  switch (first) {
    case "page":
      return "The page? Let us try it.";
    case "note":
      return "Right, the note. But look why.";
    case "no difference":
      return "No difference? Try the page first.";
    case null:
      return "Let us try the page first.";
  }
};
const covers = ({ old, now }: LogFirstModel): string => `On the disk, ${now} replaces ${old}.`;
const fails = "Then the power fails.";
const gone = "All that was in memory is gone.";
const sees = "A program must repair this disk.";
const before = ({ now }: LogFirstModel): string => `Is this ${now} old, or is it Ada's?`;
const maybeOld = ({ old }: LogFirstModel): string => `Perhaps Ada wrote it over a ${old}.`;
const maybeNew = ({ now }: LogFirstModel): string => `Perhaps it was ${now} all the time.`;
const same = "Both stories leave the same disk.";
const nobody = "So no program can repair it.";

const again = "Once more, but the note goes first.";
const between = "Again, the power fails in between.";
const still = ({ old }: LogFirstModel): string => `The note says: was ${old}. It still is.`;
const too = "This time, both of them go down.";
const failsLater = "The power fails after both.";
const says = ({ now, old }: LogFirstModel): string => `${now} must go. The note says: was ${old}.`;

const four = "A crash can leave these four disks.";
const pick = "Which one can nobody repair?";
const isBad = ({ found, now }: LogFirstModel): string =>
  found ? `Right: ${now}, and no note.` : `This one: ${now}, and no note.`;
const picked = (seen: LogFirstModel): string => {
  if (seen.found || seen.disk === 0) {
    return isBad(seen);
  }
  const hasNote = seen.disk > BAD_DISK + 1;
  return hasNote ? `There, the note says ${seen.old}.` : `There, the page still says ${seen.old}.`;
};
const start = "Both ways start at this disk.";
const end = "And both ways end at that one.";
const harmless = "So the order looks harmless.";
const through = "But one way goes through here.";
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
    return note ? "Send the page, or cut the power." : "Send the page or the note down.";
  }
  if (page) {
    return note ? `The note brings the ${old} back.` : `${old} or ${now}? Nobody can know it.`;
  }
  return note
    ? `The note says: was ${old}. It still is.`
    : `The page still says ${old}. All is good.`;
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
          rest(2.6, costs),
          go(1.4, "copy", copies),
          rest(1.4, copies),
          go(0.9, "with note", keeps),
          rest(1, keeps),
          go(0.5, "rule", keeps),
          rest(2.8, keeps),
          go(0.9, "new price", writes),
          rest(1.8, writes),
          go(0.6, "early", both),
          rest(2.8, both),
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
          rest(2.3, gone),
          go(0.5, "lost", sees),
          rest(2.6, sees),
          go(0.5, "before", before),
          rest(2.1, before),
          go(0.9, "was old", maybeOld),
          rest(1.8, maybeOld),
          go(0.9, "was new", maybeNew),
          rest(1.8, maybeNew),
          rest(2.5, same),
          rest(2.6, nobody),
        ]),
      ],
    },
    {
      id: "note-first",
      title: "The note goes first",
      controls: [],
      beats: [
        go(1.2, "again", again),
        rest(0.8, again),
        go(1.4, "note down", again),
        rest(0.3, again),
        go(0.5, "note crash", between),
        rest(1.8, between),
        go(1.6, "note repair", still),
        rest(1.6, still),
        go(1.2, "power again", too),
        rest(0.5, too),
        go(1.4, "both down", too),
        rest(0.3, too),
        go(0.5, "both crash", failsLater),
        rest(1.5, failsLater),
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
        go(0.5, "your disk", picked),
        rest(1.7, picked),
        go(0.5, "this disk", isBad),
        rest(1.7, isBad),
        ...quiet([
          go(0.8, "first disk", start),
          rest(1.7, start),
          go(0.6, "two ways", end),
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
      beats: [...quiet([go(0.25, "try", explore)]), rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
