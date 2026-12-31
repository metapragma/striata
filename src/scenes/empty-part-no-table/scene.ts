import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { ANSWERS, model, type PartsModel, type PartsParams, shotOf } from "./math";
import { Overlay } from "./overlay";

type PartsBeat = Beat<PartsParams, PartsModel>;
type Caption = PartsBeat["caption"];

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: Caption): PartsBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): PartsBeat => ({ duration, caption });

const can = (m: PartsModel): string => `The clock can have ${m.pages} pages.`;
const uses = (m: PartsModel): string => `It uses only ${m.used} of them.`;

const question = "How many entries are in its table?";
const all = ({ guess, pages }: PartsModel): string => {
  const start =
    guess === ANSWERS[0]
      ? `No, ${pages}`
      : guess === ANSWERS[1]
        ? "Far more"
        : guess === ANSWERS[2]
          ? `Yes, ${pages}`
          : `${pages}`;
  return `${start}: one entry for each page.`;
};
const only = (m: PartsModel): string => `Can only the ${m.used} full ones stay?`;
const wrong = ({ lost }: PartsModel): string =>
  `Then the entry of ${lost.page} is at place ${lost.place}.`;
const looks = ({ lost }: PartsModel): string => `But the processor looks at place ${lost.page}.`;
const stay = (m: PartsModel): string => `So one table needs all ${m.pages} entries.`;

const cut = (m: PartsModel): string => `Now cut the table into ${m.parts} parts.`;
const directory = (m: PartsModel): string => `A directory lists all ${m.parts} parts.`;
const empty = (m: PartsModel): string => `${m.emptyParts} parts are empty: it says none.`;
const gone = (m: PartsModel): string => `So these ${m.emptyParts} need not be there.`;
const thirty = (m: PartsModel): string => `${m.entries} entries in place of ${m.pages}.`;

const reads = ({ found }: PartsModel): string => `Now the clock reads ${found.address}.`;
const first = ({ found }: PartsModel): string =>
  `Entry ${found.part}: the part is in frame ${found.partFrame}.`;
const second = ({ found }: PartsModel): string =>
  `Entry ${found.digit}: the page is in frame ${found.frame}.`;
const place = ({ found }: PartsModel): string =>
  `So ${found.address} is at ${found.place} in the memory.`;
const two = ({ found }: PartsModel): string => `That is ${found.looks} looks, and not only 1.`;
const other = ({ none }: PartsModel): string => `Then the clock reads ${none.address}.`;
const says = ({ none }: PartsModel): string => `Entry ${none.part} of the directory says none.`;
const stopped = "So the clock must stop here.";

const apart = (m: PartsModel): string => `A program with ${m.pagesApart} pages far apart.`;
const more = (m: PartsModel): string => `Then all ${m.parts} parts must be there.`;
const count = (m: PartsModel): string => `${m.entriesApart} entries, and one table has ${m.pages}.`;
const together = "Parts help most if pages are close.";

const explore = ({ result }: PartsModel): string => {
  if (result === null) {
    return "1 more page: how many entries?";
  }
  const { page, part, change, entries } = result;
  return change === "used"
    ? `The clock has page ${page} already.`
    : change === "same part"
      ? `Part ${part} is there: still ${entries} entries.`
      : `A new part for page ${page}: ${entries} entries.`;
};

/**
 * Why a table with a place for each page can be small. The scene cuts the table into parts, takes the
 * empty parts away, and then shows a program for which this does not help.
 */
export const scene = defineScene<PartsParams, PartsModel>({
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
    page: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: 100 } },
  },
  steps: [
    {
      id: "pages",
      title: "100 pages, 6 in use",
      controls: [],
      beats: [rest(2.8, can), go(0.8, "six pages", uses), rest(2, uses)],
    },
    {
      id: "flat",
      title: "One table",
      controls: ["guess"],
      beats: [
        { ...go(0.4, "ask", question), controls: [] },
        { ...rest(8, question), ask: "guess" },
        go(1.4, "one for each", all),
        rest(2.2, all),
        go(0.9, "only the full", only),
        go(1.1, "close up", only),
        rest(0.8, only),
        go(0.6, "place 4", wrong),
        rest(3, wrong),
        go(0.5, "place 98", looks),
        rest(2.8, looks),
        go(1.4, "all stay", stay),
        rest(4.6, stay),
      ],
    },
    {
      id: "parts",
      title: "The table in parts",
      controls: [],
      beats: [
        go(1, "cut", cut),
        rest(1.6, cut),
        go(1.4, "directory", directory),
        go(0.6, "joined", directory),
        rest(3.8, directory),
        go(0.6, "says none", empty),
        rest(1.8, empty),
        go(1, "keep 2", gone),
        rest(1.6, gone),
        go(0.6, "thirty", thirty),
        rest(2.6, thirty),
      ],
    },
    {
      id: "look",
      title: "A look-up in two steps",
      controls: [],
      beats: [
        go(0.6, "address", reads),
        rest(1.6, reads),
        go(0.6, "first look", first),
        rest(1.4, first),
        go(0.8, "to the part", first),
        go(0.6, "second look", second),
        rest(2.4, second),
        go(0.6, "place", place),
        rest(1.8, place),
        go(0.6, "two looks", two),
        rest(4.8, two),
        go(0.8, "other address", other),
        rest(1.4, other),
        go(0.6, "none", says),
        rest(2, says),
        go(0.6, "stopped", stopped),
        rest(3.6, stopped),
      ],
    },
    {
      id: "apart",
      title: "Pages far apart",
      controls: [],
      beats: [
        go(1.6, "far apart", apart),
        rest(1.8, apart),
        rest(2.4, more),
        rest(2.8, count),
        go(0.6, "together", together),
        rest(5.4, together),
      ],
    },
    {
      id: "try",
      title: "One more page",
      controls: ["page"],
      // The picture of the person is there at the stop of this step.
      beats: [go(0.2, "try", explore), go(0.05, "own", explore), rest(5.25, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
