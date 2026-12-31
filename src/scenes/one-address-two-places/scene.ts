import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { type AddressModel, type AddressParams, ANSWERS, model, OWN, shotOf } from "./math";
import { FRAMES, PROGRAMS, SHOWN } from "./math/programs";
import { Overlay } from "./overlay";

type AddressBeat = Beat<AddressParams, AddressModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: AddressBeat["caption"]): AddressBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: AddressBeat["caption"]): AddressBeat => ({
  duration,
  caption,
});

const two = "A clock and a mail program run.";
const reads = (m: AddressModel): string => `The clock reads the address ${m.address}.`;
const noon = (m: AddressModel): string => `It gets the word ${m.found.clock.word}.`;
const too = (m: AddressModel): string => `The mail reads ${m.address} too.`;
const hello = (m: AddressModel): string => `But it gets the word ${m.found.mail.word}.`;
const how = (m: AddressModel): string => `How can ${m.address} be two places?`;

const alone = "First, there is only the clock.";
const addresses = (m: AddressModel): string => `Its addresses go from 0 to ${m.needs - 1}.`;
const from = (m: AddressModel): string => `It lies in the memory from ${m.shift} on.`;
const adds = (m: AddressModel): string => `So the computer adds ${m.shift}.`;
const becomes = (m: AddressModel): string =>
  `So ${m.address} leads to the place ${m.found.clock.place}.`;

const needs = (m: AddressModel): string => `Now the mail needs ${m.needs} places.`;
const holes = (m: AddressModel): string => `${m.free} are free, but not together.`;
const largest = (m: AddressModel): string => `The largest free part has only ${m.largest}.`;

const cut = (m: AddressModel): string => `So cut both into pages of ${m.pageSize}.`;
const frames = "And cut the memory into frames.";
const placed = "Each page goes to a free frame.";
const tables = "A table has the frame of each page.";
const each = "Each program has its own table.";

const again = (m: AddressModel): string =>
  `${m.address} is page ${m.page}, and place ${m.inPage} in it.`;
const inFive = (m: AddressModel): string =>
  `The clock has page ${m.page} in frame ${m.found.clock.frame}.`;
const inEight = (m: AddressModel): string =>
  `The mail has page ${m.page} in frame ${m.found.mail.frame}.`;
const answer = "One address, but two tables.";

const ask = (m: AddressModel): string => `The mail reads the address ${m.wrong}.`;
const five = (m: AddressModel): string =>
  `${m.wrong} is page ${m.wrongPage}, and place ${m.inPage} in it.`;
const none = (m: AddressModel): string => `Page ${m.wrongPage} of the mail has no frame.`;
const stopped = (m: AddressModel): string => {
  const wrong = m.guess !== null && m.guess !== ANSWERS.at(-1);
  return wrong ? `Not ${m.guess}: the mail is stopped.` : "So the computer stops the mail.";
};
const safe = (m: AddressModel): string => `No row of the mail leads to ${m.found.clock.word}.`;

const threads = "Two threads run in the clock.";
const same = "Both use the same table.";
const one = (m: AddressModel): string => `So ${m.address} is one place for both.`;

const explore = ({ untouched, found, result }: AddressModel): string => {
  const { program, frame, word, shared, twins } = result;
  if (untouched) {
    return `Can you let the mail read ${found.clock.word}?`;
  }
  if (frame === null) {
    return `No frame: the ${program} is stopped.`;
  }
  if (shared) {
    return `The ${program} gets the word ${word} too.`;
  }
  if (twins !== null) {
    return `Pages ${twins.join(" and ")} are both in frame ${frame}.`;
  }
  return word === null
    ? `No word is in frame ${frame} yet.`
    : `The ${program} gets the word ${word}.`;
};

/** The person selects something with a click in the picture. */
const direct = (initial: number, max: number) =>
  ({ initial, snap: true, control: { kind: "direct", min: 0, max } }) as const;

/**
 * Why one address can be two places. The scene starts with one shift for a whole program. Then it
 * cuts the programs into pages, and each program gets a table.
 */
export const scene = defineScene<AddressParams, AddressModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "What does the mail get?",
        min: 1,
        max: ANSWERS.length,
        options: ANSWERS,
      },
    },
    picked: direct(0, 1),
    program: direct(OWN.program, PROGRAMS.length - 1),
    page: direct(OWN.page, SHOWN - 1),
    frame: direct(OWN.frame, FRAMES - 1),
  },
  steps: [
    {
      id: "same",
      title: "The same address",
      controls: [],
      beats: [
        rest(2.2, two),
        go(0.6, "clock reads", reads),
        rest(1.6, reads),
        go(0.6, "noon", noon),
        rest(1.5, noon),
        go(0.6, "mail reads", too),
        rest(1.4, too),
        go(0.6, "hello", hello),
        rest(1.5, hello),
        go(0.6, "both", how),
        rest(2.2, how),
      ],
    },
    {
      id: "shift",
      title: "One program alone",
      controls: [],
      beats: [
        go(1.4, "only the clock", alone),
        rest(1, alone),
        rest(2.4, addresses),
        go(0.8, "from its place", from),
        rest(1.8, from),
        go(0.6, "plus its place", adds),
        rest(1.8, adds),
        go(1, "the place", becomes),
        rest(1.6, becomes),
      ],
    },
    {
      id: "holes",
      title: "Room for the mail",
      controls: [],
      beats: [
        go(0.8, "mail comes", needs),
        rest(1.6, needs),
        go(0.6, "holes", holes),
        rest(1.8, holes),
        go(1.4, "too long", largest),
        rest(1.8, largest),
      ],
    },
    {
      id: "pages",
      title: "Pages and frames",
      controls: [],
      beats: [
        go(1, "pages", cut),
        rest(1.8, cut),
        go(1, "frames", frames),
        rest(1.6, frames),
        go(3.4, "placed", placed),
        rest(0.6, placed),
        go(1, "clock table", tables),
        rest(1.6, tables),
        go(1, "mail table", each),
        rest(1.8, each),
      ],
    },
    {
      id: "again",
      title: "The same address again",
      controls: [],
      beats: [
        go(0.7, "again", again),
        rest(2.2, again),
        go(1, "clock leads", inFive),
        rest(1.8, inFive),
        go(1, "mail leads", inEight),
        rest(1.8, inEight),
        rest(2.6, answer),
      ],
    },
    {
      id: "wrong",
      title: "The place of the other word",
      controls: ["guess"],
      beats: [
        { ...go(0.8, "asked", ask), controls: [] },
        { ...rest(8, ask), ask: "guess" },
        go(0.6, "wrong page", five),
        rest(2, five),
        go(0.6, "no row", none),
        rest(1.8, none),
        go(0.6, "stopped", stopped),
        rest(2.2, stopped),
        go(0.6, "not there", safe),
        rest(2.2, safe),
      ],
    },
    {
      id: "threads",
      title: "Two threads of one program",
      controls: [],
      beats: [
        go(0.3, "nobody reads", threads),
        go(0.05, "ready", threads),
        go(0.7, "threads", threads),
        rest(1.5, threads),
        go(1, "one table", same),
        rest(1.4, same),
        rest(2.6, one),
      ],
    },
    {
      id: "try",
      title: "Write a row yourself",
      controls: ["picked", "program", "page", "frame"],
      // The picture of the person is there at the stop of this step.
      beats: [go(0.25, "try", explore), rest(5.35, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
