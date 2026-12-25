import { linear } from "../../timeline/easing";
import { colored } from "../../ui/tex";
import { listed } from "../../ui/words";
import { defineScene } from "../define";
import { type Model, model, ORDER_MAX, type Params } from "./math";
import { Overlay } from "./overlay";
import { symbols } from "./symbols";
import { View } from "./view";

// ---- Formula --------------------------------------------------------------

const pilot = (text: string): string => colored(symbols.pilot, `\\text{${text}}`);
const flies = (text: string): string => colored(symbols.flies, `\\text{${text}}`);
const test = (tex: string): string => colored(symbols.test, tex);

const ID_MATCH = `${pilot("pilot.id")} ${test("=")} ${flies("flies.id")}`;
const BASE_OSLO = `${pilot("base")} ${test("=")} ${test("\\text{“Oslo”}")}`;
const formula = (m: Model): string =>
  `${pilot("pilot")} \\,${test("\\bowtie")}_{${m.condition === "id" ? ID_MATCH : BASE_OSLO}}\\, ${flies("flies")}`;

// ---- Words ----------------------------------------------------------------

const QUESTION =
  "Who flies which flight? The names are in pilot and the flights are in flies, so the answer needs both tables.";
const SAME_ID =
  "Both tables have an attribute id. In flies, it is the id of the pilot of the flight.";

const OPERATOR =
  "The join ⋈ looks at every pair of a row of pilot and a row of flies. It keeps the pairs that pass the condition pilot.id = flies.id.";
const HOW_MANY = "We draw one line for each pair that passes. How many lines will there be?";
const TEST =
  "Each row of flies puts its id into the condition and tries all pilots. A pair that fails goes away. A pair that passes keeps its line.";
const oneForEach = (m: Model): string =>
  `There are ${m.counts.lines} lines, one for each row of flies. The reason: no two pilots have the same id, and every flies.id is the id of a pilot.`;

function notInResult(m: Model): string {
  const rule = "The result has one row for each line";
  if (m.missing.length === 0) {
    return `Now every pilot has a line. ${rule}, so every pilot is in it.`;
  }
  const names = listed(m.missing);
  if (m.missing.length === 1) {
    return `${names} has no line, because no row of flies has the id of ${names}. ${rule}, so ${names} is not in it. The join gives no warning.`;
  }
  return `${names} have no line, because no row of flies has one of their ids. ${rule}, so they are not in it. The join gives no warning.`;
}

/** The words while each pilot without a line tries all rows of flies again. */
function triesAgain(m: Model): string {
  if (m.missing.length === 0) {
    return notInResult(m);
  }
  const verb = m.missing.length === 1 ? "tries" : "try";
  return `${listed(m.missing)} ${verb} all rows of flies again. No pair passes the condition, so no line stays.`;
}

const TO_ROWS =
  "Each line becomes one row of the result. It pulls its two rows together: the pilot on the left, the flight on the right.";
const relationAgain = (m: Model): string =>
  `${m.counts.lines} lines give ${m.counts.rows} rows, each with ${m.counts.attributes} attributes. The result is a relation again, so it can go into the next operator.`;
const moreThanOnce = (m: Model): string =>
  `The result has one row for each line, not one row for each pilot. ${listed(m.repeated)} have more than one line, so these names are in the result more than once.`;

const BACK = "The rows of the result go back into their lines.";
const TO_COLUMNS =
  "Now we draw the same join as a grid. Each pilot gets a column. Below it there is room for the id and the name only.";
const BEND = "Each line bends at a right angle, and a cell comes at its corner.";
const sameThing = (m: Model): string =>
  `A line and its cell show the same pair. The grid also has a cell for each of the ${m.counts.failing} pairs that fail. The lines show only the ${m.counts.lines} pairs that pass.`;
const everyPair = (m: Model): string =>
  `Now the ${m.counts.failing} pairs that fail get a line too. In the grid, many lines lie on each other, along the columns and the rows.`;
const crossing = (m: Model): string =>
  `Between two tables, the same ${m.counts.pairs} lines cross many times, and it is hard to follow one of them. In the grid, each pair has its own place.`;
const BEND_AGAIN = "The lines bend into the grid again.";
const COMPARE =
  "The lines and the grid are two pictures of one join. Bend the lines with the slider to go from one to the other. Change the condition or shuffle the rows, and compare.";

// ---- Controls -------------------------------------------------------------

type Key = keyof Params & string;

const POINT: readonly Key[] = ["pickP", "pickF"];
const ROWS: readonly Key[] = ["extraPilot", "extraFlight", "removeFlight"];

/** The scene "Join with lines": one line for each pair, and what a line can become. */
export const scene = defineScene<Params, Model>({
  id: "join-with-lines",
  title: "Join with lines: one line for each match",
  source: {
    book: "Abraham Silberschatz, Henry F Korth, S. Sudarshan, Database System Concepts (2019, 7th edition)",
    chapter: "2, section 2.6",
    pages: [50, 53],
  },
  stage: { frame: "none", camera: "scene", formula: "words" },
  params: {
    ids: { initial: 0 },
    operator: { initial: 0 },
    draw: { initial: 0 },
    spot: { initial: 0 },
    search: { initial: 0 },
    room: { initial: 0 },
    repeat: { initial: 0 },
    fold: {
      initial: 0,
      control: {
        kind: "slider",
        label: "Pull the lines together into rows",
        min: 0,
        max: 1,
        step: 0.01,
      },
    },
    grid: {
      initial: 0,
      control: {
        kind: "slider",
        label: "Bend the lines into a grid",
        min: 0,
        max: 1,
        step: 0.01,
      },
    },
    every: {
      initial: 0,
      control: { kind: "toggle", label: "Show the lines of all pairs" },
    },
    oslo: {
      initial: 0,
      snap: true,
      control: {
        kind: "choice",
        label: "The condition",
        options: ["pilot.id = flies.id", "base = “Oslo”"],
      },
    },
    extraPilot: { initial: 0, snap: true, control: { kind: "toggle", label: "Add the pilot Fay" } },
    extraFlight: {
      initial: 0,
      snap: true,
      control: { kind: "toggle", label: "Add a flies row for Chen" },
    },
    removeFlight: {
      initial: 0,
      snap: true,
      control: { kind: "toggle", label: "Remove the flies row of Bo" },
    },
    order: {
      initial: 0,
      snap: true,
      control: { kind: "slider", label: "Shuffle the rows", min: 0, max: ORDER_MAX, step: 1 },
    },
    pickP: { initial: -1, snap: true, control: { kind: "direct", min: -1, max: 5 } },
    pickF: { initial: -1, snap: true, control: { kind: "direct", min: -1, max: 6 } },
    guess: {
      initial: -1,
      snap: true,
      control: { kind: "answer", label: "How many lines will there be?", min: 0, max: 30 },
    },
  },
  steps: [
    {
      id: "two-tables",
      title: "Two tables, one question",
      controls: [],
      beats: [
        { duration: 9, caption: QUESTION },
        { duration: 1.5, to: { ids: 1 }, caption: SAME_ID },
        { duration: 6.5, caption: SAME_ID },
      ],
    },
    {
      id: "lines",
      title: "One line for each match",
      controls: ["guess"],
      formula,
      beats: [
        { duration: 2, to: { ids: 0, operator: 1 }, caption: OPERATOR },
        { duration: 9, caption: OPERATOR },
        { duration: 10, ask: "guess", caption: HOW_MANY },
        { duration: 15, to: { draw: 1 }, ease: linear, caption: TEST },
        { duration: 11, caption: oneForEach, controls: ["guess", ...POINT, ...ROWS, "order"] },
      ],
    },
    {
      id: "not-in-result",
      title: "Who is not in the result",
      controls: [...POINT, ...ROWS],
      formula,
      beats: [
        { duration: 2, to: { spot: 1 }, caption: triesAgain },
        { duration: 5, to: { search: 1 }, ease: linear, caption: triesAgain },
        { duration: 13, caption: notInResult },
      ],
    },
    {
      id: "rows",
      title: "Each line becomes a row",
      controls: [...POINT, ...ROWS],
      formula,
      beats: [
        { duration: 3, to: { spot: 0, room: 1 }, caption: TO_ROWS },
        // The first line goes slowly.
        { duration: 4, to: { fold: 0.19 }, ease: linear, caption: TO_ROWS },
        { duration: 9, to: { fold: 1 }, ease: linear, caption: TO_ROWS },
        { duration: 10, caption: relationAgain, controls: [...POINT, ...ROWS, "fold"] },
        {
          duration: 1.5,
          to: { repeat: 1 },
          caption: moreThanOnce,
          controls: [...POINT, ...ROWS, "fold"],
        },
        { duration: 11, caption: moreThanOnce, controls: [...POINT, ...ROWS, "fold"] },
      ],
    },
    {
      id: "grid",
      title: "The same join as a grid",
      controls: [...POINT, ...ROWS],
      formula,
      beats: [
        { duration: 1, to: { repeat: 0 }, caption: BACK },
        { duration: 4, to: { fold: 0 }, ease: linear, caption: BACK },
        { duration: 6, to: { grid: 0.45, room: 0 }, ease: linear, caption: TO_COLUMNS },
        { duration: 5, caption: TO_COLUMNS },
        { duration: 6, to: { grid: 1 }, ease: linear, caption: BEND },
        { duration: 13, caption: sameThing, controls: [...POINT, ...ROWS, "grid"] },
        { duration: 2, to: { every: 1 }, caption: everyPair },
        { duration: 8, caption: everyPair },
        { duration: 5, to: { grid: 0 }, ease: linear, caption: crossing },
        { duration: 7, caption: crossing },
        { duration: 5, to: { grid: 1, every: 0 }, ease: linear, caption: BEND_AGAIN },
        {
          duration: 12,
          caption: COMPARE,
          controls: [...POINT, "grid", "every", "oslo", "order", ...ROWS],
        },
      ],
    },
  ],
  model,
  View,
  Overlay,
});
