import { count } from "../../math/disk/bill";
import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { model, OWN, type SortModel, type SortParams, shotOf } from "./math";
import { COUNT, FEWEST, PAGES } from "./math/rows";
import { Overlay } from "./overlay";

type SortBeat = Beat<SortParams, SortModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: SortBeat["caption"]): SortBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: SortBeat["caption"]): SortBeat => ({ duration, caption });

const pages = "12 pages, with 2 rows on each.";
const want = "We want all rows in order.";
const small = "The memory holds only 4 pages.";

const where = "Which page has row 1?";
const any = "It can be any page: read all 12.";
const again = "And row 2? Read all pages again.";
const simple = (m: SortModel): string => `All 24 rows: ${m.simple} pages read.`;

const fill = "So first fill the memory.";
const sort = "Sort the rows that are there.";
const apart = "Now the pages do not overlap.";
const line = "So they fit on one line: a run.";
const same = "The same for the other pages.";
const three = "12 lines are now 3 sorted runs.";

const ask = "Row 1 again. How many pages?";
const said = (m: SortModel): string =>
  m.guess === null
    ? "Only 3 pages: one of each run."
    : m.guess === m.runs
      ? "Yes, only 3: one of each run."
      : `Not ${m.guess}, but 3: one of each run.`;

const free = "The free place is for the output.";
const first = "In front: 2, 1 and 3. So 1 goes.";
const then = "Then 2, 3 and 4.";
const empty = "Page empty? Read the next one.";
const next = "In front: 5, 9 and 6. 5 is next.";
const on = "And so on, up to row 24.";
const reads = (m: SortModel): string => `${m.reads} pages read, and not ${m.simple}.`;

const less = "Only 3 places? Then 4 runs.";
const two = "A merge can take only 2 runs now.";
const pass = "4 runs become 2.";
const one = "And 2 runs become 1.";
const thrice = (m: SortModel): string => `3 places: ${m.smaller} pages read, not ${m.reads}.`;
const many = "1000 places can merge 999 runs.";

const explore = ({ own, untouched }: SortModel): string =>
  untouched
    ? "What if the memory is larger?"
    : `${own.places} places: ${count(own.runs, "run")}, ${own.reads} pages read.`;

/** Why a merge of sorted runs needs only one page of each run in memory. */
export const scene = defineScene<SortParams, SortModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: "How many pages?", min: 1, max: PAGES.length },
    },
    places: {
      initial: OWN.places,
      snap: true,
      control: { kind: "direct", min: FEWEST, max: PAGES.length },
    },
    out: {
      initial: OWN.out,
      snap: true,
      control: { kind: "direct", min: 1, max: COUNT },
    },
  },
  steps: [
    {
      id: "table",
      title: "A table without order",
      controls: [],
      beats: [rest(2.6, pages), rest(2.2, want), go(0.4, "memory", small), rest(2.2, small)],
    },
    {
      id: "simple",
      title: "The simplest way",
      controls: [],
      beats: [
        go(0.25, "row 1", where),
        rest(1.6, where),
        go(0.6, "1 a", any),
        go(0.8, "1 b", any),
        go(0.8, "1 c", any),
        go(0.6, "1 found", any),
        rest(0.6, any),
        go(0.5, "2 a", again),
        go(0.6, "2 b", again),
        go(0.6, "2 c", again),
        go(0.5, "2 found", again),
        go(3, "all", simple),
        rest(2, simple),
      ],
    },
    {
      id: "runs",
      title: "Sort what fits",
      controls: [],
      beats: [
        go(0.25, "start", fill),
        rest(0.5, fill),
        go(0.6, "fill", fill),
        rest(0.8, fill),
        go(1.8, "sort", sort),
        rest(0.6, sort),
        rest(2.2, apart),
        go(1.2, "line", line),
        rest(1.8, line),
        go(0.6, "disk", line),
        rest(1.6, line),
        go(0.6, "2 fill", same),
        go(1, "2 sort", same),
        go(0.8, "2 disk", same),
        go(0.6, "3 fill", same),
        go(1, "3 sort", same),
        go(0.8, "3 disk", same),
        go(1.2, "runs", three),
        rest(1.8, three),
      ],
    },
    {
      id: "front",
      title: "Where is row 1 now?",
      controls: ["guess"],
      beats: [
        { ...go(0.25, "who", ask), controls: [] },
        { ...rest(8, ask), ask: "guess" },
        go(0.8, "fronts", said),
        rest(2.6, said),
      ],
    },
    {
      id: "merge",
      title: "Merge the runs",
      controls: [],
      beats: [
        go(0.25, "output", free),
        rest(2.4, free),
        rest(1.4, first),
        go(1.2, "out 1", first),
        rest(0.4, first),
        go(3, "out 4", then),
        rest(0.4, then),
        rest(1.2, empty),
        go(0.8, "next", empty),
        rest(0.6, empty),
        rest(2.4, next),
        go(8, "out", on),
        rest(0.4, on),
        go(0.4, "reads", reads),
        rest(2.8, reads),
        go(0.4, "writes", reads),
        rest(2.2, reads),
      ],
    },
    {
      id: "smaller",
      title: "A smaller memory",
      controls: [],
      beats: [
        go(0.25, "3 places", less),
        rest(2, less),
        go(0.4, "pair", two),
        rest(2, two),
        go(2.6, "pair 1", pass),
        go(0.2, "pair 2 start", pass),
        go(2.6, "pair 2", pass),
        go(1, "2 runs", one),
        go(0.3, "last start", one),
        go(4, "last", one),
        go(0.4, "3 times", thrice),
        rest(2.2, thrice),
        go(0.4, "many", many),
        rest(2.8, many),
        go(0.4, "less jumps", many),
        rest(2.8, many),
      ],
    },
    {
      id: "try",
      title: "Choose the memory",
      controls: ["places", "out"],
      // The picture of the person is there at the stop of this step, and then the controls come.
      beats: [{ ...go(0.25, "try", explore), controls: [] }, rest(5.35, explore)],
    },
  ],
  model,
  Overlay,
});
