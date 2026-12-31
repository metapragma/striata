import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { ANSWERS, model, PICKS, shotOf, type TouchModel, type TouchParams, WORD } from "./math";
import { Overlay } from "./overlay";

type TouchBeat = Beat<TouchParams, TouchModel>;
type Caption = TouchBeat["caption"];

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: Caption): TouchBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): TouchBeat => ({ duration, caption });

const starts = (m: TouchModel): string => `The clock program has ${m.pages} pages.`;
const two = (m: TouchModel): string => `But only ${m.free} frames are free.`;
const later = ({ guess, free }: TouchModel): string => {
  if (guess === ANSWERS[0]) {
    return "It can: each row just says later.";
  }
  return guess === ANSWERS[1]
    ? `Not even ${free}: each row says later.`
    : "With no frame: each row says later.";
};

const noon = ({ write }: TouchModel): string => `The clock writes to address ${write.address}.`;
const stops = "No frame yet: the clock must stop.";
const itsPage = ({ write }: TouchModel): string => `Page ${write.page} belongs to the clock.`;
const takes = "So the system takes a free frame.";
const zeros = "It fills the frame with zeros.";
const row = ({ write }: TouchModel): string => `And it writes frame ${write.frame} in the row.`;
const again = "Then the same write runs again.";

const tea = ({ write }: TouchModel): string => `Now the clock writes ${write.again} there.`;
const passes = "No stop: the row has a frame now.";
const slow = "The stop made the first write slow.";

const alarm = ({ file }: TouchModel): string => `Now it reads the address ${file.address}.`;
const inFile = ({ file }: TouchModel): string => `Page ${file.page} is in the program file.`;
const copies = "So the system copies it to a frame.";
const readAgain = "Then the same read runs again.";
const longer = "The disk makes a stop far longer.";

const nowFull = ({ full }: TouchModel): string => `It reads ${full.address}, but no frame is free.`;
const leaves = "So another page must leave first.";
const gets = ({ full }: TouchModel): string => `Then page ${full.page} gets this frame.`;

const gone = ({ write }: TouchModel): string => `Now a read of page ${write.page} stops again.`;
const end = (m: TouchModel): string => `Other programs end: ${m.freeLater} free frames.`;
const back = ({ write }: TouchModel): string => `Page ${write.page} comes back to a free frame.`;

const copy = "The clock starts a copy of itself.";
const same = "A new table, but the same frames.";
const only = "Now both can only read them.";
const party = (m: TouchModel): string => `Clock 2 writes ${m.copy.word} to ${m.copy.address}.`;
const locked = "Its row says read, so it stops.";
const onePage = "The system copies only this page.";
const still = (m: TouchModel): string => `The first clock still reads ${m.copy.old}.`;

const explore = ({ result }: TouchModel): string => {
  if (result === null) {
    return "Which writes need a new frame?";
  }
  const { program, page, kind, was } = result;
  switch (kind) {
    case "ends":
      return `Row ${page} says none: ${program === "clock" ? "the clock" : "clock 2"} ends.`;
    case "passes":
      return `No stop: row ${page} does not say read.`;
    case "alone":
      return "It stops, but needs no new frame.";
    case "copy":
      return `Frame ${was} was shared: a stop, a copy.`;
    case "zeros":
      return `Page ${page} starts with zeros, then ${WORD}.`;
    // In the last step, no page is still on the disk.
    case "file":
    case "disk":
      return `Page ${page} comes from the disk.`;
  }
};

/**
 * A page can exist without a frame. The scene shows the first touch step by step, then a page from
 * the disk, a full memory with a page that must leave and comes back, and the copy of a page at the
 * first write.
 */
export const scene = defineScene<TouchParams, TouchModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "Can the clock start now?",
        min: 1,
        max: ANSWERS.length,
        options: ANSWERS,
      },
    },
    pick: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: PICKS } },
  },
  steps: [
    {
      id: "start",
      title: "Four pages, two frames",
      controls: ["guess"],
      beats: [
        { ...rest(2.4, starts), controls: [] },
        { ...go(0.6, "two free", two), controls: [] },
        { ...rest(1.2, two), controls: [] },
        { ...rest(8, two), ask: "guess" },
        go(0.8, "later", later),
        rest(3.4, later),
      ],
    },
    {
      id: "touch",
      title: "The first write",
      controls: [],
      beats: [
        go(0.7, "noon", noon),
        rest(1.8, noon),
        go(0.6, "noon stops", stops),
        rest(2.2, stops),
        go(0.5, "its page", itsPage),
        rest(3, itsPage),
        go(0.7, "taken", takes),
        rest(2.4, takes),
        go(0.7, "zeros", zeros),
        rest(2.8, zeros),
        go(0.8, "in the row", row),
        rest(1.6, row),
        go(1, "noon again", again),
        rest(1.8, again),
      ],
    },
    {
      id: "second",
      title: "The second write",
      controls: [],
      beats: [
        go(0.7, "tea", tea),
        rest(1.4, tea),
        go(0.9, "tea passes", passes),
        rest(1.6, passes),
        go(0.6, "two times", slow),
        rest(2.8, slow),
      ],
    },
    {
      id: "file",
      title: "A page from the disk",
      controls: [],
      beats: [
        go(0.7, "alarm", alarm),
        rest(1.4, alarm),
        go(0.7, "in the file", inFile),
        rest(3, inFile),
        go(1.3, "alarm comes", copies),
        rest(1.2, copies),
        go(0.6, "alarm in the row", readAgain),
        go(0.9, "alarm again", readAgain),
        rest(1, readAgain),
        go(0.6, "disk time", longer),
        rest(2, longer),
      ],
    },
    {
      id: "full",
      title: "No frame is free",
      controls: [],
      beats: [
        go(0.7, "hand", nowFull),
        go(0.6, "hand stops", nowFull),
        rest(3, nowFull),
        go(1.3, "tea leaves", leaves),
        rest(2.6, leaves),
        go(1.3, "hand comes", gets),
        go(0.6, "hand in the row", gets),
        go(0.9, "hand again", gets),
        rest(1.2, gets),
      ],
    },
    {
      id: "back",
      title: "The page comes back",
      controls: [],
      beats: [
        go(0.8, "others end", end),
        rest(1.6, end),
        go(0.7, "tea stops", gone),
        rest(1.8, gone),
        go(1.3, "tea comes", back),
        rest(1.3, back),
        go(0.6, "tea in the row", readAgain),
        go(0.9, "tea again", readAgain),
        rest(1.2, readAgain),
      ],
    },
    {
      id: "copy",
      title: "A copy of the clock",
      controls: [],
      beats: [
        go(0.5, "disk goes", copy),
        go(0.9, "clock 2", copy),
        rest(1.2, copy),
        rest(2.4, same),
        go(0.7, "only read", only),
        rest(3, only),
        go(0.7, "party", party),
        rest(1.4, party),
        go(0.6, "party stops", locked),
        rest(1.6, locked),
        go(1, "one copy", onePage),
        rest(2.4, onePage),
        go(0.6, "copy in the row", again),
        go(0.9, "party again", again),
        rest(1, again),
        go(0.7, "still tea", still),
        rest(1.6, still),
      ],
    },
    {
      id: "try",
      title: "Write to a page yourself",
      controls: ["pick"],
      // The picture of the person is there at the stop of this step.
      beats: [go(0.05, "ready", explore), go(0.2, "try", explore), rest(4.75, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
