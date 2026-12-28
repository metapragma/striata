import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { type JoinModel, type JoinParams, model } from "./math";
import { FLIGHTS } from "./math/tables";
import { Overlay } from "./overlay";

type JoinBeat = Beat<JoinParams, JoinModel>;

/** A beat with an even motion. The model gives each part its soft start and its soft end. */
const move = (
  duration: number,
  to: Partial<JoinParams>,
  caption: JoinBeat["caption"],
): JoinBeat => ({ duration, to, caption, ease: linear });

const rest = (duration: number, caption: JoinBeat["caption"]): JoinBeat => ({ duration, caption });

const ask = (m: JoinModel): string => `Who flies ${m.first.code} on ${m.first.day}?`;
const who = (m: JoinModel): string => `Pilot ${m.first.id}. But who is that?`;
const found = (m: JoinModel): string => `Pilot ${m.first.id} is ${m.first.pilot}.`;
const copy = "Copy this row to the flight.";
const flies = (m: JoinModel): string => `${m.first.pilot} flies ${m.first.code} on ${m.first.day}.`;
const repeat = "Do the same for each flight.";
const count = (m: JoinModel): string => `${m.flights} flights give ${m.rows.length} rows.`;
const join = "This is a join.";
const explore = ({ picked }: JoinModel): string =>
  picked === null
    ? "Click on a flight to see its pilot."
    : `${picked.code} on ${picked.day}: pilot ${picked.id} is ${picked.pilot}.`;

/**
 * A join is a look-up for each row. The picture has no codes: each mark is a
 * name, a number, a row, or a line between two equal numbers.
 */
export const scene = defineScene<JoinParams, JoinModel>({
  id: "join-look-up",
  title: "Join: look it up",
  source: {
    book: "Abraham Silberschatz, Henry F Korth, S. Sudarshan, Database System Concepts (2019, 7th edition)",
    chapter: "2, section 2.6",
    pages: [50, 53],
  },
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    focus: { initial: 0 },
    large: { initial: 0 },
    equal: { initial: 0 },
    looked: { initial: 0 },
    copied: { initial: 0 },
    note: { initial: 0 },
    close: { initial: 0 },
    name: { initial: 0 },
    free: { initial: 0, snap: true },
    pick: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: FLIGHTS.length } },
  },
  steps: [
    {
      id: "ask",
      title: "Ask a question",
      controls: [],
      beats: [
        rest(3.4, ask),
        // Only one flight stays bright, and the number of its pilot gets large.
        move(1.5, { focus: 1, large: 1 }, ask),
        rest(0.5, ask),
      ],
    },
    {
      id: "look-up",
      title: "Look up the pilot",
      controls: [],
      beats: [
        rest(1, who),
        move(1.7, { looked: 1 }, who),
        move(1.4, { focus: 2, equal: 1 }, found),
        rest(1.25, found),
      ],
    },
    {
      id: "copy",
      title: "Copy the row",
      controls: [],
      beats: [
        rest(0.25, copy),
        // The two numbers go back into their rows. Then the copy comes out.
        move(1.15, { large: 0, equal: 0 }, copy),
        move(1.8, { copied: 1 }, copy),
        rest(2.35, flies),
      ],
    },
    {
      id: "repeat",
      title: "Do it for each flight",
      controls: [],
      beats: [
        rest(0.25, repeat),
        // Each look-up is a little faster than the one before it.
        move(0.85, { looked: 2 }, repeat),
        move(1.3, { copied: 2 }, repeat),
        move(0.5, { note: 1 }, repeat),
        rest(0.5, repeat),
        move(0.65, { looked: 3 }, repeat),
        move(1.05, { copied: 3 }, repeat),
        move(0.55, { looked: 4, note: 2 }, repeat),
        move(0.92, { copied: 4 }, repeat),
        move(0.5, { looked: 5 }, repeat),
        move(0.78, { copied: 5 }, repeat),
        move(0.48, { looked: 6 }, repeat),
        move(0.77, { copied: 6 }, repeat),
      ],
    },
    {
      id: "join",
      title: "This is a join",
      controls: [],
      beats: [
        rest(0.25, count),
        move(0.6, { note: 3 }, count),
        rest(1.15, count),
        move(0.7, { note: 4 }, count),
        rest(1, count),
        // The note goes in the first part of this beat, before the rows move.
        move(1.65, { note: 6, close: 1 }, count),
        rest(0.4, join),
        // The name of what we did comes last: first the words, then the sign, then the condition.
        move(3.2, { name: 1 }, join),
        rest(3.75, join),
      ],
    },
    {
      id: "try",
      title: "Look up a pilot",
      controls: ["pick"],
      beats: [
        // The formula goes with the old caption, because the new caption needs its place.
        move(0.25, { free: 1, name: 2 }, explore),
        rest(5.65, explore),
      ],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
