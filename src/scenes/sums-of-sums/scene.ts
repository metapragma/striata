import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { ANSWERS, model, START, shotOf, type TotalsModel, type TotalsParams } from "./math";
import { FLIGHTS, GAPS } from "./math/totals";
import { Overlay } from "./overlay";

type TotalsBeat = Beat<TotalsParams, TotalsModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: TotalsBeat["caption"]): TotalsBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: TotalsBeat["caption"]): TotalsBeat => ({
  duration,
  caption,
});
/** The controls of a step come with its question. */
const before = (...beats: readonly TotalsBeat[]): readonly TotalsBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const start = "Six flights lie on three machines.";
const sum = "Each machine sends only its sum.";

const level = "Now each machine levels its hours.";
const ask = "What is the average of all six?";
const said = ({ says }: TotalsModel): string =>
  `${says === null ? "It is" : ANSWERS[says - 1] === "4" ? "Right," : "No,"} 4: take the walls away.`;

const why = "5 counts each machine one time.";
const send = "So send the sum and the count.";

const shortest = "The shortest needs one number.";

const drop = "Now delete the flight of 1 hour.";
const lost = "But what is the shortest now?";
const read = "Machine 3 reads its flights again.";

const explore = ({ untouched, gone, again, hasEmpty, wrong, right }: TotalsModel): string => {
  if (untouched) {
    return "Click a flight, or a mark on top.";
  }
  if (gone === null) {
    return wrong === right
      ? `Here the averages give ${right}, too.`
      : `The averages give ${wrong}, not ${right}.`;
  }
  const taken = `24 − ${gone.hours} = ${gone.sum}.`;
  if (hasEmpty) {
    return `${taken} A machine is empty.`;
  }
  return again === 0
    ? `${taken} No flight is read.`
    : `${taken} Read ${again} ${again === 1 ? "flight" : "flights"} again.`;
};

/** How the totals of separate parts give the full total, and what a deleted row does to them. */
export const scene = defineScene<TotalsParams, TotalsModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    says: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "What is the average of all six flights?",
        min: 1,
        max: ANSWERS.length,
        options: ANSWERS,
      },
    },
    walls: {
      initial: START.walls,
      snap: true,
      control: { kind: "direct", min: 0, max: 2 ** GAPS.length - 1 },
    },
    gone: {
      initial: START.gone,
      snap: true,
      control: { kind: "direct", min: 0, max: FLIGHTS.length },
    },
  },
  steps: [
    {
      id: "sum",
      title: "Each machine sends its sum",
      controls: [],
      beats: [rest(3.4, start), go(1.8, "sum", sum), rest(4, sum)],
    },
    {
      id: "average",
      title: "The average of all",
      controls: ["says"],
      beats: [
        ...before(go(2.4, "level", level), rest(3.4, level), go(0.8, "ask", ask), rest(1, ask)),
        { ...rest(9, ask), ask: "says" },
        go(2.8, "said", said),
        rest(3.8, said),
      ],
    },
    {
      id: "send",
      title: "Send two numbers",
      controls: [],
      beats: [go(2.4, "why", why), rest(4.2, why), go(1.4, "send", send), rest(4.2, send)],
    },
    {
      id: "shortest",
      title: "The shortest flight",
      controls: [],
      beats: [go(2.2, "shortest", shortest), rest(3.6, shortest)],
    },
    {
      id: "delete",
      title: "Delete a flight",
      controls: [],
      beats: [
        go(1.8, "drop", drop),
        rest(4.2, drop),
        go(1, "lost", lost),
        rest(3.6, lost),
        go(1.6, "read", read),
        rest(3.8, read),
      ],
    },
    {
      id: "try",
      title: "Your flight and your walls",
      controls: ["walls", "gone"],
      // The picture of the person is there at the stop of this step, and then the control comes.
      beats: [
        ...before(go(1.6, "back", explore), rest(0.8, explore), go(0.8, "try", explore)),
        rest(4.8, explore),
      ],
    },
  ],
  model,
  Overlay,
});
