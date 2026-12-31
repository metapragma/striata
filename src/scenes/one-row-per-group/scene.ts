import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import {
  ANSWERS,
  FLIES,
  type GroupModel,
  type GroupParams,
  GUESSES,
  KEYS,
  lightOf,
  model,
  NONE,
} from "./math";
import { Overlay } from "./overlay";

type GroupBeat = Beat<GroupParams, GroupModel>;

/** A beat with an even motion. The model gives each part its soft start and its soft end. */
const move = (
  duration: number,
  to: Partial<GroupParams>,
  caption: GroupBeat["caption"],
): GroupBeat => ({ duration, to, caption, ease: linear });

const rest = (duration: number, caption: GroupBeat["caption"]): GroupBeat => ({
  duration,
  caption,
});

const pilot = "Each id is a pilot.";
const flight = "Each row is one flight.";
const by = "Now group the flights by the id.";
const ask = "How many rows will come out?";
const reply = ({ guess }: GroupModel): string =>
  guess === null
    ? "Let us see."
    : guess.right
      ? `Yes, ${guess.rows}. Let us see why.`
      : `It is not ${guess.rows}. Let us see why.`;

const together = "Equal ids come together.";
const melt = "They become one id.";
const fit = "Each group must fit in one row.";
const rows = (m: GroupModel): string => `${m.groups} groups give ${m.groups} rows.`;

const place = "One row has room for one code.";
const two = ({ many: { id, codes } }: GroupModel): string =>
  `But id ${id} has ${codes.length} codes.`;
const which = "Which code can stand in its row?";
const answer = (m: GroupModel): string =>
  m.which === null || m.which === NONE
    ? `${m.which === NONE ? "Yes, none" : "None"}: no rule says which one.`
    : `Why ${m.which}? No rule says which one.`;
const luck = (m: GroupModel): string => `Id ${m.one} has one code. It can get more.`;
const refuse = "So SQL does not take a code alone.";
const day = "The day has the same problem.";

const hours = ({ many }: GroupModel): string =>
  `The hours, too: id ${many.id} has ${many.hours.join(" and ")}.`;
const one = "A function turns them into one.";
const sum = ({ many: { parts, sum: whole } }: GroupModel): string =>
  `Add the hours: ${parts} = ${whole}.`;
const count = ({ many }: GroupModel): string => `Count the flights: ${many.count}.`;
const each = "Now each place has one value.";
const only = "Only the id or a function fits here.";
const result = (m: GroupModel): string => `${m.rows} flights became ${m.groups} rows.`;

const back = "Go back to the flights.";
const away = (m: GroupModel): string => `Now id ${m.one} loses its only flight.`;
const noGroup = "Without a row, there is no group.";
const noZero = "So no row says 0 flights.";

const all = "Now all flights are back.";
/** The caption of the last step: what a person can do, or the groups of the picture that the person made. */
const explore =
  (hint: string) =>
  ({ tried }: GroupModel): string => {
    if (tried.isFirst && tried.without === null) {
      return hint;
    }
    const without = tried.without === null ? "" : `, without ${tried.without}`;
    return `By ${tried.by}${without}: ${tried.groups} groups.`;
  };
const byName = explore("Group by code or day: click on it.");
const byRow = explore("Or click on a row to take it away.");

/**
 * What "group by" does. The rows of a group come together, and the equal ids melt
 * into one. Then the group must fit in one row, so each place takes one value.
 */
export const scene = defineScene<GroupParams, GroupModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    guess: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "How many rows will come out?",
        min: 1,
        max: GUESSES.length,
        options: GUESSES,
      },
    },
    which: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "Which code can stand in the row of this id?",
        min: 1,
        max: ANSWERS.length,
        options: ANSWERS,
      },
    },
    together: { initial: 0 },
    melt: { initial: 0 },
    low: { initial: 0 },
    refused: { initial: 0 },
    made: { initial: 0 },
    result: { initial: 0 },
    total: { initial: 0 },
    alone: { initial: 0 },
    open: { initial: 0 },
    light: { initial: lightOf("all") },
    by: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: KEYS.length - 1 } },
    pick: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: FLIES.length } },
  },
  steps: [
    {
      id: "ask",
      title: "How many rows?",
      controls: ["guess"],
      beats: [
        { ...rest(2, pilot), controls: [] },
        { ...rest(2, flight), controls: [] },
        { ...rest(2.4, by), controls: [] },
        { ...rest(1.6, ask), controls: [] },
        { ...rest(12, ask), ask: "guess" },
        rest(2.2, reply),
      ],
    },
    {
      id: "groups",
      title: "One row for each group",
      controls: [],
      beats: [
        move(4, { together: 1 }, together),
        rest(0.6, together),
        move(1.8, { melt: 1 }, melt),
        rest(1, melt),
        move(2, { low: 1 }, fit),
        rest(0.8, fit),
        move(0.6, { total: 1 }, rows),
        rest(1.8, rows),
      ],
    },
    {
      id: "code",
      title: "One place, two codes",
      controls: ["which"],
      beats: [
        { ...rest(2.4, place), controls: [] },
        { ...move(0.7, { light: lightOf("codes") }, two), controls: [] },
        { ...rest(1.8, two), controls: [] },
        { ...rest(1.8, which), controls: [] },
        { ...rest(12, which), ask: "which" },
        rest(3, answer),
        move(0.7, { light: lightOf("oneCode") }, luck),
        rest(2.4, luck),
        move(0.7, { light: lightOf("code") }, refuse),
        rest(1, refuse),
        move(1, { refused: 1 }, refuse),
        rest(0.4, refuse),
        move(0.7, { light: lightOf("day") }, day),
        rest(1, day),
        move(1, { refused: 2 }, day),
        rest(0.4, day),
      ],
    },
    {
      id: "function",
      title: "One value from many",
      controls: [],
      beats: [
        move(0.7, { light: lightOf("hours") }, hours),
        rest(2.2, hours),
        rest(2.4, one),
        move(1, { made: 1 }, sum),
        rest(1, sum),
        move(1, { made: 2 }, sum),
        rest(1.4, sum),
        move(0.8, { light: lightOf("count"), made: 3 }, count),
        rest(2.2, count),
        // The hours go away with these words: they are the last places with two values.
        move(1, { light: lightOf("result"), result: 0.4 }, each),
        rest(1.6, each),
        rest(2.4, only),
        move(1.4, { result: 1 }, result),
        rest(2.4, result),
      ],
    },
    {
      id: "none",
      title: "No row, no group",
      controls: [],
      beats: [
        move(2.4, { result: 0, low: 0, refused: 0, light: lightOf("one") }, back),
        rest(0.4, back),
        rest(1, away),
        move(1.2, { alone: 1 }, away),
        rest(0.6, away),
        rest(2.4, noGroup),
        rest(2.4, noZero),
      ],
    },
    {
      id: "try",
      title: "Group by another column",
      controls: ["by", "pick"],
      beats: [
        { ...move(1, { alone: 0, light: lightOf("back") }, all), controls: [] },
        { ...rest(1.2, all), controls: [] },
        { ...move(0.8, { open: 1, light: lightOf("end") }, byName), controls: [] },
        rest(2.6, byName),
        rest(4, byRow),
      ],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
