import { linear } from "../../timeline/easing";
import { colored } from "../../ui/tex";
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

/** "Bo", "Bo and Chen", "Bo, Chen and Fay". */
function listed(names: readonly string[]): string {
  if (names.length <= 1) {
    return names.join("");
  }
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1) ?? ""}`;
}

const QUESTION =
  "Who flies which flight? The names are in pilot and the flights are in flies, so the answer needs both tables.";
const SAME_ID =
  "Both tables have an attribute id. In flies, it is the id of the pilot of the flight.";

const OPERATOR =
  "The join ⋈ makes a pair of a row of pilot and a row of flies when the pair passes the condition pilot.id = flies.id. We draw one line for each such pair.";
const HOW_MANY = `${OPERATOR} How many lines will there be?`;
const TEST =
  "Each row of flies puts its id into the condition and looks at all pilots. The pairs that fail go away. A pair that passes keeps its line.";
const oneForEach = (m: Model): string =>
  `${m.counts.lines} lines, one for each row of flies. The reason: no two pilots have the same id, and every flies.id is the id of a pilot.`;

function notInResult(m: Model): string {
  const names = listed(m.missing);
  if (m.missing.length === 0) {
    return "Now every pilot has a line, so every pilot is in the result.";
  }
  const one = m.missing.length === 1;
  return `${names} ${one ? "has" : "have"} no line: no row of flies has ${one ? "this id" : "these ids"}. So ${names} ${one ? "is" : "are"} not in the result, and the join gives no warning.`;
}

const TO_ROWS =
  "Each line becomes one row of the result. It pulls its two rows together: the pilot on the left, the flight on the right.";
const relationAgain = (m: Model): string =>
  `${m.counts.lines} lines give ${m.counts.tuples} tuples, each with ${m.counts.attributes} attributes. The result is a relation again, so it can go into the next operator.`;
function twice(m: Model): string {
  const rule = "A row of the result is a line, not a pilot.";
  if (m.repeated.length === 0) {
    return `${rule} Here no pilot has more than one line.`;
  }
  const names = listed(m.repeated);
  return `${rule} ${names} ${m.repeated.length === 1 ? "has" : "have"} more than one line, so ${m.repeated.length === 1 ? "this name is" : "these names are"} in the result more than once.`;
}

const BACK = "The rows of the result go back into their lines.";
const BEND =
  "Now the same join as a grid. The rows of pilot turn and become columns. Each line bends at a right angle, and its corner becomes a cell.";
const sameThing = (m: Model): string =>
  `A line and its cell are the same pair. The grid also has a place for the ${m.counts.failing} pairs that fail. The lines show only the ${m.counts.lines} that pass.`;
const everyPair = (m: Model): string =>
  `Now the ${m.counts.failing} pairs that fail get a line too. In the grid, these lines are the columns and the rows.`;
const KNOT =
  "Between two tables, the same lines are a knot. So lines are good for few pairs, and a grid is good for all pairs.";
const FREE_CHOICE =
  "Two pictures of one join. Change the condition, shuffle the rows, and bend the lines to compare them.";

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
    operator: { initial: 0 },
    draw: { initial: 0 },
    spot: { initial: 0 },
    room: { initial: 0 },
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
        { duration: 6, caption: QUESTION },
        { duration: 5, caption: SAME_ID },
      ],
    },
    {
      id: "lines",
      title: "One line for each match",
      controls: ["guess"],
      formula,
      beats: [
        { duration: 5, to: { operator: 1 }, caption: OPERATOR },
        { duration: 10, ask: "guess", caption: HOW_MANY },
        { duration: 15, to: { draw: 1 }, ease: linear, caption: TEST },
        { duration: 9, caption: oneForEach, controls: ["guess", ...POINT, ...ROWS, "order"] },
      ],
    },
    {
      id: "not-in-result",
      title: "Who is not in the result",
      controls: [...POINT, ...ROWS],
      formula,
      beats: [
        { duration: 3, to: { spot: 1 }, caption: notInResult },
        { duration: 11, caption: notInResult },
      ],
    },
    {
      id: "rows",
      title: "Each line becomes a row",
      controls: [...POINT, ...ROWS],
      formula,
      beats: [
        { duration: 3, to: { spot: 0, room: 1 }, caption: TO_ROWS },
        { duration: 11, to: { fold: 1 }, ease: linear, caption: TO_ROWS },
        { duration: 7, caption: relationAgain, controls: [...POINT, ...ROWS, "fold"] },
        { duration: 7, caption: twice, controls: [...POINT, ...ROWS, "fold"] },
      ],
    },
    {
      id: "grid",
      title: "The same join as a grid",
      controls: POINT,
      formula,
      beats: [
        { duration: 4, to: { fold: 0 }, ease: linear, caption: BACK },
        { duration: 9, to: { grid: 1, room: 0 }, ease: linear, caption: BEND },
        { duration: 8, caption: sameThing, controls: [...POINT, "grid"] },
        { duration: 5, to: { every: 1 }, caption: everyPair },
        { duration: 5, to: { grid: 0 }, ease: linear, caption: KNOT },
        { duration: 5, caption: KNOT },
        { duration: 5, to: { grid: 1, every: 0 }, ease: linear, caption: FREE_CHOICE },
        {
          duration: 8,
          caption: FREE_CHOICE,
          controls: [...POINT, "grid", "every", "oslo", "order", ...ROWS],
        },
      ],
    },
  ],
  model,
  View,
  Overlay,
});
