import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { model, type StartModel, type StartParams } from "./math";
import { FIRST, LOAVES, MOST_PLACES } from "./math/counts";
import { ANSWERS } from "./math/draw";
import { shotOf } from "./math/film";
import { Overlay } from "./overlay";

type StartBeat = Beat<StartParams, StartModel>;
type Caption = StartBeat["caption"];

/** The picture goes to a shot. The model gives the shot its soft start. */
const go = (duration: number, shot: string, caption: Caption): StartBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): StartBeat => ({ duration, caption });
/** Beats in which the person cannot set a value yet. */
const quiet = (beats: readonly StartBeat[]): readonly StartBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));
/** A value that only a click in the picture sets. */
const clicked = (initial: number, min: number, max: number) =>
  ({ initial, snap: true, control: { kind: "direct", min, max } }) as const;

const bread = "Ada bakes loaves. Ben takes them.";
const first = "Ben comes first, and must wait.";
const up = "Ada bakes one: the number is 1.";
const down = "Ben takes it: the number is 0.";
const away = "Ada bakes one more. Ben is away.";
const later = "Ben comes later, and need not wait.";
const name = "Such a number is a semaphore.";

const shelf = "But the shelf has only 3 places.";
const second = "A second one counts free places.";
const full = "Ada bakes three, and must wait.";
const place = "Ben takes one: a place is free.";
const again = "So Ada can bake one more.";

const three = "Ada can be 3 ahead, and not more.";
const rests = "Ada rests, and Ben goes on.";
const zero = "Ben can be 0 ahead, and not more.";
const starts = "The start values were 0 and 3.";
const lead = "This is how far one can be ahead.";

const room = "Now nine people need one room.";
const only = "Only one of them may be inside.";
const calls = "To go in, wait. To go out, post.";
const ask = "What is the right start value?";
const reply = ({ value }: StartModel): string => {
  switch (ANSWERS[value - 1]) {
    case "0":
      return "No, 1: with 0, nobody can go in.";
    case "1":
      return "Right: one is in, and the next waits.";
    case "3":
      return "No, 1: with 3, three can be inside.";
    default:
      return "1: one is in, and the next waits.";
  }
};
const next = "One comes out, and one goes in.";
const never = "With 0, nobody can ever go in.";
const many = "With 3, three people are inside.";
const lock = "So a lock has the start value 1.";

const explore = ({ tried, waits, places, baked, taken }: StartModel): string => {
  if (!tried) {
    return "Let Ada bake, or let Ben take one.";
  }
  if (waits.ada && waits.ben) {
    return "No place and no loaf: both wait.";
  }
  if (waits.ada) {
    return places === 0
      ? "No place on the shelf: Ada waits."
      : `Ada is ${baked - taken} ahead, and waits for Ben.`;
  }
  if (waits.ben) {
    return places === 0 ? "No loaf on the shelf: Ben waits." : "Ben is 0 ahead, and waits for Ada.";
  }
  if (baked === LOAVES) {
    return taken === LOAVES ? "All 6 are taken. The day is over." : "All 6 are baked. Ada is done.";
  }
  return `Ada is ${baked - taken} ahead of Ben.`;
};

/**
 * One row of cells, and two people who go along it. The start value of a semaphore is how far one of
 * them can be ahead. Zero makes an order, three makes a limit, and one makes a lock.
 */
export const scene = defineScene<StartParams, StartModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    value: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: ask, min: 1, max: ANSWERS.length, options: [...ANSWERS] },
    },
    ada: clicked(FIRST.ada, 0, LOAVES),
    ben: clicked(FIRST.ben, 0, LOAVES),
    places: clicked(FIRST.places, 0, MOST_PLACES),
  },
  steps: [
    {
      id: "order",
      title: "Bread for Ben",
      controls: [],
      beats: [
        rest(2.8, bread),
        go(0.6, "Ben waits", first),
        rest(2, first),
        go(0.7, "one baked", up),
        rest(1.8, up),
        go(0.7, "one taken", down),
        rest(1.8, down),
        go(0.7, "two baked", away),
        rest(1.8, away),
        go(0.7, "two taken", later),
        rest(1.8, later),
        go(0.6, "names", name),
        rest(3.4, name),
        go(0.6, "below", name),
        rest(3, name),
      ],
    },
    {
      id: "limit",
      title: "A small shelf",
      controls: [],
      beats: [
        go(1, "shelf", shelf),
        rest(1.8, shelf),
        go(0.6, "second", second),
        rest(3.4, second),
        go(1.6, "full", full),
        rest(1.6, full),
        go(0.7, "one place", place),
        rest(1.8, place),
        go(0.7, "full again", again),
        rest(1.4, again),
      ],
    },
    {
      id: "lead",
      title: "How far ahead?",
      controls: [],
      beats: [
        go(0.7, "three ahead", three),
        rest(2.4, three),
        go(1.6, "Ben goes on", rests),
        rest(0.6, rests),
        go(0.7, "zero ahead", zero),
        rest(3.2, zero),
        go(0.6, "the start", starts),
        rest(3, starts),
        go(0.6, "rule", lead),
        rest(4.2, lead),
      ],
    },
    {
      id: "room",
      title: "One at a time",
      controls: ["value"],
      beats: [
        ...quiet([
          go(1.2, "room", room),
          rest(1.8, room),
          go(0.4, "only one", only),
          rest(1.8, only),
          go(0.4, "calls", calls),
          rest(2.4, calls),
          go(0.6, "ask", ask),
        ]),
        { ...rest(12, ask), ask: "value" as const },
        go(0.7, "answer", reply),
        rest(0.6, reply),
        go(0.7, "one in", reply),
        rest(2, reply),
        go(0.7, "one out", next),
        rest(0.6, next),
        go(0.7, "next in", next),
        rest(1.2, next),
        go(0.8, "zero", never),
        rest(2, never),
        go(1.2, "three", many),
        rest(3, many),
        go(1, "lock", lock),
        rest(4, lock),
        go(0.6, "bakers", lock),
        rest(3.4, lock),
      ],
    },
    {
      id: "try",
      title: "Your turn",
      controls: ["ada", "ben", "places"],
      beats: [{ ...go(1.2, "try", explore), controls: [] }, rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
