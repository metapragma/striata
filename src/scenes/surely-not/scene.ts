import { count } from "../../math/disk/bill";
import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { ANSWERS, type FilterModel, type FilterParams, model, shotOf } from "./math";
import { ALL_NAMES, FILM_NAMES } from "./math/names";
import { Overlay } from "./overlay";

type FilterBeat = Beat<FilterParams, FilterModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: FilterBeat["caption"]): FilterBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: FilterBeat["caption"]): FilterBeat => ({
  duration,
  caption,
});

const question = "Is Otto in this list?";
const slow = "Reading the disk takes time.";

const row = "Here is a row of 16 empty cells.";
const numbers = "Ada gets three numbers.";
const ada = "They fill the cells 3, 6 and 10.";
const ida = "Bo and Ida do the same.";
const kai = "Kai: 4 and 10 are full already.";

const away = "The row does not know the names.";
const otto = "Otto gets 6, 7 and 14.";
const empty = "Cell 7 is empty.";
const proof = "Otto would have filled cell 7.";
const not = "So Otto is not in the list.";

const lin = "Lin gets 6, 9 and 11. All full.";
const tells = "What can the row say about Lin?";
const said = ({ says }: FilterModel): string =>
  says === null ? "The row cannot tell." : `${says === 3 ? "Right" : "No"}: it cannot tell.`;
const makers = "Other names filled these cells.";
const maybe = "So the row only says: perhaps.";
const alarm = "The disk says no: a false alarm.";

const own = "Kai is in the list.";
const cells = "A new name empties no cell.";
const never = "So “surely not” is never wrong.";

const seven = "Mia, Nora and Omar join the list.";
const again = "Now Otto is a false alarm too.";
const long = "More cells for each name help.";
const bloom = "This row is a Bloom filter.";

const explore = ({ untouched, others, alarms }: FilterModel): string =>
  untouched
    ? "Click a name: it goes in or out."
    : others === 0
      ? "All names are in the list."
      : `False alarms: ${alarms} of ${count(others, "other")}.`;

/** How a few cells can say "surely not", and why they cannot say "yes". */
export const scene = defineScene<FilterParams, FilterModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    says: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "Is Lin in the list? What can the row say?",
        min: 1,
        max: ANSWERS.length,
        options: ANSWERS,
      },
    },
    list: {
      initial: FILM_NAMES,
      snap: true,
      control: { kind: "direct", min: 0, max: ALL_NAMES },
    },
  },
  steps: [
    {
      id: "question",
      title: "A slow list",
      controls: [],
      beats: [rest(3, question), go(0.5, "slow", slow), rest(2.6, slow)],
    },
    {
      id: "fill",
      title: "Three numbers for each name",
      controls: [],
      beats: [
        go(0.6, "row", row),
        rest(2, row),
        go(0.7, "numbers", numbers),
        rest(2.4, numbers),
        go(1.3, "ada", ada),
        rest(2, ada),
        go(3, "ida", ida),
        rest(1.2, ida),
        go(1.8, "kai", kai),
        rest(2.6, kai),
      ],
    },
    {
      id: "empty",
      title: "One empty cell",
      controls: [],
      beats: [
        go(0.7, "away", away),
        rest(2.4, away),
        go(0.6, "otto", otto),
        rest(1.6, otto),
        go(0.6, "empty", empty),
        rest(1.6, empty),
        go(0.4, "proof", proof),
        rest(2.4, proof),
        go(0.4, "not", not),
        rest(2.6, not),
      ],
    },
    {
      id: "full",
      title: "Three full cells",
      controls: ["says"],
      beats: [
        { ...go(1, "lin", lin), controls: [] },
        { ...rest(2, lin), controls: [] },
        { ...go(0.25, "tells", tells), controls: [] },
        { ...rest(1, tells), controls: [] },
        { ...rest(9, tells), ask: "says" },
        go(0.25, "said", said),
        rest(1.8, said),
        go(1, "makers", makers),
        rest(2.6, makers),
        go(0.4, "perhaps", maybe),
        rest(2, maybe),
        go(0.4, "alarm", alarm),
        rest(3, alarm),
      ],
    },
    {
      id: "never",
      title: "A name in the list",
      controls: [],
      beats: [
        go(1, "own", own),
        rest(2, own),
        go(0.4, "cells", cells),
        rest(2.4, cells),
        go(0.4, "never", never),
        rest(2.6, never),
      ],
    },
    {
      id: "more",
      title: "More names",
      controls: [],
      beats: [
        go(6, "seven", seven),
        rest(1.6, seven),
        go(1, "again", again),
        rest(2.4, again),
        go(0.4, "long", long),
        rest(3, long),
        go(0.4, "bloom", bloom),
        rest(2.6, bloom),
      ],
    },
    {
      id: "try",
      title: "Fill the list yourself",
      controls: ["list"],
      // The picture of the person is there at the stop of this step, and then the control comes.
      beats: [{ ...go(0.8, "try", explore), controls: [] }, rest(4.8, explore)],
    },
  ],
  model,
  Overlay,
});
