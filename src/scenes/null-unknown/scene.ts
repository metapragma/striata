import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { ANSWERS, model, type NullModel, type NullParams, shotOf } from "./math";
import { ALL_PILOTS, CHEN, QUESTIONS } from "./math/pilots";
import { Overlay } from "./overlay";

type NullBeat = Beat<NullParams, NullModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: NullBeat["caption"]): NullBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: NullBeat["caption"]): NullBeat => ({ duration, caption });

const pilots = "Five pilots and their hours.";
const asks = "Who is under 5000? Who is not?";

const ada = "5200 is not under 5000: no.";
const bo = "3100 is under 5000: yes.";
const last = "Dara: yes. Eli: no.";
const chen = "Is an empty cell under 5000?";
const stuck = "The table cannot say: unknown.";
const take = "The answer takes only the yes.";

const opposite = "“Not”: yes and no change places.";
const still = "“Not unknown” is still unknown.";
const other = "This answer: Ada and Eli.";
const neither = "Chen is in neither answer.";

const empty = "Now: who has an empty cell?";
const has = "This question finds Chen.";

const ids = "Now: who never flew OS1?";
const two = "Ada and Dara are in the list: no.";
const three = "So the answer has three names.";
const flight = "One more OS1 flight has no pilot.";
const many = "How many names are left?";
const said = ({ says }: NullModel): string =>
  says === null ? "None." : `${says === 3 ? "Right" : "No"}: none.`;
const again = "Ada and Dara: still a no.";
const maybe = "Did Bo fly it? The table cannot say.";
const same = "The same for Chen and Eli.";
const nobody = "One empty cell, an empty answer.";

const explore = ({ untouched, lost, pilots: all }: NullModel): string =>
  untouched
    ? "Click a row or a question."
    : lost === 0
      ? "The first two answers have all five."
      : `The first two answers lose ${lost} of ${all}.`;

/** Why a row with an empty cell is missing in an answer and in the opposite answer. */
export const scene = defineScene<NullParams, NullModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    says: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "How many names are in the answer now?",
        min: 1,
        max: ANSWERS.length,
        options: ANSWERS,
      },
    },
    asks: {
      initial: 0,
      snap: true,
      control: { kind: "direct", min: 0, max: QUESTIONS.length - 1 },
    },
    gone: {
      initial: CHEN,
      snap: true,
      control: { kind: "direct", min: 0, max: ALL_PILOTS },
    },
  },
  steps: [
    {
      id: "question",
      title: "Two questions",
      controls: [],
      beats: [rest(3, pilots), go(0.5, "asks", asks), rest(3, asks)],
    },
    {
      id: "under",
      title: "Under 5000 hours",
      controls: [],
      beats: [
        go(1.4, "ada", ada),
        rest(1.6, ada),
        go(0.8, "bo", bo),
        rest(1.4, bo),
        go(1, "last", last),
        rest(1.6, last),
        go(0.4, "chen", chen),
        rest(2, chen),
        go(0.4, "stuck", stuck),
        rest(2.8, stuck),
        go(0.5, "take", take),
        rest(2.8, take),
      ],
    },
    {
      id: "not",
      title: "The opposite question",
      controls: [],
      beats: [
        go(2, "not", opposite),
        rest(2.4, opposite),
        go(0.4, "still", still),
        rest(2.8, still),
        go(0.5, "other", other),
        rest(1.8, other),
        go(0.4, "neither", neither),
        rest(2.8, neither),
      ],
    },
    {
      id: "empty",
      title: "Ask for the empty cell",
      controls: [],
      beats: [go(2, "null", empty), rest(2.4, empty), go(0.5, "has", has), rest(3.2, has)],
    },
    {
      id: "list",
      title: "Not in a list",
      controls: ["says"],
      beats: [
        { ...go(1.4, "ids", ids), controls: [] },
        { ...rest(2.4, ids), controls: [] },
        { ...go(1.6, "two", two), controls: [] },
        { ...rest(2, two), controls: [] },
        { ...go(0.5, "three", three), controls: [] },
        { ...rest(1.6, three), controls: [] },
        { ...go(1.4, "flight", flight), controls: [] },
        { ...rest(2.6, flight), controls: [] },
        { ...go(0.25, "many", many), controls: [] },
        { ...rest(1, many), controls: [] },
        { ...rest(9, many), ask: "says" },
        go(0.25, "said", said),
        rest(1.4, said),
        go(1.4, "again", again),
        rest(1.6, again),
        go(0.4, "maybe", maybe),
        rest(2.2, maybe),
        go(0.4, "perhaps", maybe),
        rest(2, maybe),
        go(0.4, "same", same),
        rest(1.4, same),
        go(0.5, "nobody", nobody),
        rest(3, nobody),
      ],
    },
    {
      id: "try",
      title: "Make cells empty yourself",
      controls: ["asks", "gone"],
      // The picture of the person is there at the stop of this step, and then the control comes.
      beats: [{ ...go(1.4, "try", explore), controls: [] }, rest(4.8, explore)],
    },
  ],
  model,
  Overlay,
});
