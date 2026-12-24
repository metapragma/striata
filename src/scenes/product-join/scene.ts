import { linear } from "../../timeline/easing";
import { colored } from "../../ui/tex";
import { defineScene } from "../define";
import {
  grouped,
  type Model,
  model,
  ORDER_MAX,
  type Params,
  PITCH_RANGE,
  TILTED_VIEW,
  TOP_VIEW,
  YAW_RANGE,
} from "./math";
import { MARK_LIMIT } from "./math/order";
import { Overlay } from "./overlay";
import { symbols } from "./symbols";
import { View } from "./view";

// ---- Formulas -------------------------------------------------------------

const pilot = colored(symbols.pilot, "\\text{pilot}");
const flies = colored(symbols.flies, "\\text{flies}");
const sigma = colored(symbols.test, "\\sigma");
const bowtie = colored(symbols.test, "\\bowtie");
const theta = colored(symbols.test, "\\theta");
const sign = (tex: string): string => colored(symbols.test, tex);

const ID_MATCH = `${colored(symbols.pilot, "\\text{pilot.id}")} ${sign("=")} ${colored(symbols.flies, "\\text{flies.id}")}`;
const BASE_OSLO = `${colored(symbols.pilot, "\\text{base}")} ${sign("=")} ${sign("\\text{“Oslo”}")}`;
const DAY_FRI = `${colored(symbols.flies, "\\text{day}")} ${sign("=")} ${sign("\\text{“Fri”}")}`;

/** The condition θ of the model as TeX. */
function condition(m: Model): string {
  const parts = [
    ...(m.recipe.idMatch ? [ID_MATCH] : []),
    ...(m.recipe.baseOslo ? [BASE_OSLO] : []),
    ...(m.recipe.dayFri ? [DAY_FRI] : []),
  ];
  const body = parts.join(` \\;${sign(m.recipe.any ? "\\lor" : "\\land")}\\; `);
  return m.recipe.negate ? `${sign("\\lnot")}(${body})` : body;
}

const product = `${pilot} \\times ${flies}`;
const selection = (m: Model): string => `${sigma}_{${condition(m)}}(${product})`;
const join = (m: Model): string => `${pilot} \\,${bowtie}_{${condition(m)}}\\, ${flies}`;

/** The names of some attributes as a list, each in the color of its relation. */
function listOf(side: "pilot" | "flies", names: readonly string[]): string[] {
  return names.map((name) => colored(symbols[side], `\\text{${name}}`));
}
const OF_PILOT = listOf("pilot", ["pilot.id", "name", "base", "hours"]);
const PROJECTED = {
  all: null,
  "without-flies-id": [...OF_PILOT, ...listOf("flies", ["code", "day"])].join(",\\,"),
  "pilot-only": OF_PILOT.join(",\\,"),
} as const;

/** The expression that the picture shows now. */
function expression(m: Model): string {
  if (m.recipe.parts === 0) {
    return product;
  }
  const body = m.form === 1 ? join(m) : selection(m);
  const kept = PROJECTED[m.projection];
  if (kept === null) {
    return body;
  }
  return `\\Pi_{${kept}}(${body})`;
}

const productSize = (m: Model): string =>
  `${product}: \\quad ${grouped(m.counts.pilots)} \\times ${grouped(m.counts.flights)} = ${grouped(m.counts.cells).replaceAll(",", "{,}")}`;
const definition = `r \\,${bowtie}_{${theta}}\\, s \\;=\\; ${sigma}_{${theta}}(r \\times s)`;
const bothForms = (m: Model): string =>
  `\\begin{aligned}&${selection(m)}\\\\={}&${join(m)}\\end{aligned}`;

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

const TO_THE_GRID =
  "Each pilot goes below a column of a grid, and each row of flies goes beside a row. The grid shows only the id and one more attribute of each. The others are still there.";

const everyPair = (m: Model): string =>
  `The Cartesian product pilot × flies has one tuple for every pair: ${grouped(m.counts.pilots)} × ${grouped(m.counts.flights)} = ${grouped(m.counts.cells)}.`;

const ONE_CELL =
  "A cell is a pilot tuple followed by a flies tuple. Both have an attribute id, so the product names them pilot.id and flies.id. This needs two different relation names: for pilot × pilot, the rename operator gives one side a new name first (book section 2.6.8).";

const FROM_THE_SIDE = "Each cell holds two id values. We look at the grid from the side.";

const TWO_VALUES =
  "Each cell holds two id values. The height of the left post is pilot.id and the height of the right post is flies.id.";

const NOT_KNOWN = "The product does not know which pairs belong together.";

function wrongPair(m: Model): string {
  const { pilot: p, flight: f } = m.picked;
  if (p === null || f === null) {
    return `Point at a cell to read its two values. ${NOT_KNOWN}`;
  }
  // The id and the code are the texts of the row in the picture.
  const pair = `This cell puts ${p.name}, pilot ${p.id}, together with the row ${f.id} ${f.code} of flies.`;
  if (p.id === f.id) {
    return `${pair} That row names pilot ${f.id}, so this pair belongs together. ${NOT_KNOWN}`;
  }
  return `${pair} But that row names pilot ${f.id}. ${NOT_KNOWN}`;
}

const howMany = (m: Model): string =>
  `The selection σ keeps only the cells where pilot.id = flies.id: the cells where the two posts are level. How many of the ${grouped(m.counts.cells)} stay?`;

const oneInEachRow = (m: Model): string =>
  `${grouped(m.counts.kept)} stay, one in each row of flies. The reason: no two pilots have the same id, and every flies.id is the id of a pilot.`;

function notInResult(m: Model): string {
  const names = listed(m.missing);
  if (m.missing.length === 0) {
    return "Every pilot has a row in flies, so every column of the grid has a cell that passes, and every pilot is in the result.";
  }
  if (m.missing.length === 1) {
    return `${names} has no row in flies, so no cell in this column passes and ${names} is not in the result. The line is at the height of the id of ${names}: no post of flies ends there. The selection gives no warning.`;
  }
  return `${names} have no row in flies, so no cell in these columns passes and they are not in the result. Each line is at the height of one of their ids: no post of flies ends there. The selection gives no warning.`;
}

const JOIN =
  "A selection of a product can be written as one operator, the join. The formula defines it for two relations r and s and a condition θ.";
const JOIN_HERE =
  "Here r is pilot, s is flies, and θ is pilot.id = flies.id. The two forms give the same relation.";

/** The words for a projection of the result. Null: the result table keeps all attributes. */
function projected(m: Model): string | null {
  if (m.projection === "all") {
    return null;
  }
  const size = `${m.counts.resultTuples} tuples with ${m.counts.resultAttributes} attributes`;
  const rule = "The projection Π keeps only the named attributes, and equal tuples become one.";
  // Without flies.id the result says the same, if each tuple has that value in pilot.id too.
  const same =
    m.projection === "without-flies-id" && m.idsAgree
      ? " No information is lost: in each tuple, flies.id is equal to pilot.id."
      : "";
  if (m.counts.kept === m.counts.resultTuples) {
    return `${rule} Here no two tuples are equal: ${size}.${same}`;
  }
  return `${rule} Here ${m.counts.kept} tuples become ${m.counts.resultTuples}: ${size}.${same}`;
}

const joinResult = (m: Model): string =>
  projected(m) ?? "Each cell that passes gives one tuple of the result table.";

const relationAgain = (m: Model): string =>
  projected(m) ??
  `The result is a relation again, with ${m.counts.resultTuples} tuples and ${m.counts.resultAttributes} attributes. It can go into the next operator.`;

function outerJoin(m: Model): string {
  const words = projected(m);
  if (words !== null) {
    return words;
  }
  const end = "The outer join keeps such tuples (book section 4.1.3).";
  if (m.missing.length === 0) {
    return `Every pilot is in this table. A pilot without a row in flies would not be in it. ${end}`;
  }
  return `${listed(m.missing)} ${m.missing.length === 1 ? "is" : "are"} not in this table. ${end}`;
}

const allAgain = (m: Model): string =>
  `The test runs back: all ${grouped(m.counts.cells)} cells of the product are here again.`;

const anotherCondition = (m: Model): string =>
  `Now another condition: base = “Oslo”. How many of the ${grouped(m.counts.cells)} cells does it keep?`;

const fullColumns = (m: Model): string =>
  `${m.counts.kept} stay: ${m.counts.fullColumns} full columns of the grid. A condition that reads only pilot keeps full columns.`;
const fullRows = (m: Model): string =>
  `day = “Fri” keeps ${m.counts.kept} cells: ${m.counts.fullRows} full rows of the grid. A condition that reads only flies keeps full rows.`;
const bothConditions = (m: Model): string =>
  `∧ keeps the cells that pass both conditions: ${m.counts.kept} cells, where the ${m.counts.keptColumns} columns cross the ${m.counts.keptRows} rows.`;
const idAgain = (m: Model): string =>
  `The condition of step 4 again: pilot.id = flies.id keeps ${m.counts.kept} cells.`;
const joinAndOslo = (m: Model): string =>
  `With ∧ base = “Oslo”, ${m.counts.kept} of these ${m.counts.idMatches} cells stay: the cells in the ${m.counts.keptColumns} columns.`;
const ANY_CONDITION =
  "θ can be any condition on the 7 attributes. ∨ keeps the cells that pass at least one condition, and ¬ keeps the cells that fail the condition.";

// ---- Controls -------------------------------------------------------------

type Key = keyof Params & string;

const POINT: readonly Key[] = ["pickP", "pickF"];
const TURN: readonly Key[] = ["yaw", "pitch"];
const ROWS: readonly Key[] = ["extraPilot", "extraFlight", "removeFlight"];
const ANSWER_4: readonly Key[] = ["guess4", "marks4", ...TURN];
const ANSWER_7: readonly Key[] = ["guess7", "marks7"];
const FREE: readonly Key[] = [
  ...POINT,
  "idMatch",
  "baseOslo",
  "dayFri",
  "any",
  "negate",
  ...ROWS,
  "order",
  "large",
  ...TURN,
  "posts",
  "sift",
];

/** The scene "Product and join": every pair, then the pairs that match. */
export const scene = defineScene<Params, Model>({
  id: "product-and-join",
  title: "Product and join: every pair, then the pairs that match",
  source: {
    book: "Abraham Silberschatz, Henry F Korth, S. Sudarshan, Database System Concepts (2019, 7th edition)",
    chapter: "2, section 2.6",
    pages: [50, 53],
  },
  stage: { frame: "none", camera: "scene", formula: "picture" },
  params: {
    idMatch: { initial: 0, snap: true, control: { kind: "toggle", label: "pilot.id = flies.id" } },
    focus: { initial: 1 },
    narrow: { initial: 1 },
    baseOslo: { initial: 0, snap: true, control: { kind: "toggle", label: "base = “Oslo”" } },
    dayFri: { initial: 0, snap: true, control: { kind: "toggle", label: "day = “Fri”" } },
    any: {
      initial: 0,
      snap: true,
      control: { kind: "choice", label: "Join the parts with", options: ["∧ (and)", "∨ (or)"] },
    },
    negate: { initial: 0, snap: true, control: { kind: "toggle", label: "¬ in front (not)" } },
    sift: {
      initial: 0,
      control: { kind: "slider", label: "Test of the condition", min: 0, max: 1, step: 0.01 },
    },
    form: {
      initial: 0,
      snap: true,
      control: { kind: "choice", label: "Write it as", options: ["σ of ×", "⋈"] },
    },
    projection: {
      initial: 0,
      snap: true,
      control: {
        kind: "choice",
        label: "The result table keeps",
        options: ["all attributes", "all but flies.id", "the attributes of pilot"],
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
      control: {
        kind: "slider",
        label: "Shuffle the rows",
        min: 0,
        max: ORDER_MAX,
        step: 1,
      },
    },
    large: {
      initial: 0,
      snap: true,
      control: { kind: "toggle", label: "1000 pilots × 1200 flights" },
    },
    yaw: {
      initial: TOP_VIEW.yaw,
      control: {
        kind: "slider",
        // From above, a turn would put the text of the tables at an angle. So the turn shows only in a tilted view.
        label: "Turn of the tilted view (degrees)",
        min: YAW_RANGE[0],
        max: YAW_RANGE[1],
        step: 1,
      },
    },
    pitch: {
      initial: TOP_VIEW.pitch,
      control: {
        kind: "slider",
        label: "Tilt (degrees)",
        min: PITCH_RANGE[0],
        max: PITCH_RANGE[1],
        step: 1,
      },
    },
    posts: {
      initial: 0,
      control: { kind: "slider", label: "Height of the posts", min: 0, max: 1, step: 0.01 },
    },
    axes: { initial: 0 },
    more: { initial: 0 },
    fill: { initial: 0 },
    spot: { initial: 0 },
    result: { initial: 0 },
    dim: { initial: 0 },
    pickP: { initial: -1, snap: true, control: { kind: "direct", min: -1, max: 5 } },
    pickF: { initial: -1, snap: true, control: { kind: "direct", min: -1, max: 6 } },
    quiz: { initial: 0, snap: true },
    review: { initial: 0, snap: true },
    guess4: {
      initial: -1,
      snap: true,
      control: { kind: "answer", label: "How many of the 30 cells stay?", min: 0, max: 30 },
    },
    marks4: {
      initial: 0,
      snap: true,
      control: { kind: "direct", min: 0, max: MARK_LIMIT, sticky: true },
    },
    guess7: {
      initial: -1,
      snap: true,
      control: {
        kind: "answer",
        label: "How many cells does base = “Oslo” keep?",
        min: 0,
        max: 30,
      },
    },
    marks7: {
      initial: 0,
      snap: true,
      control: { kind: "direct", min: 0, max: MARK_LIMIT, sticky: true },
    },
  },
  steps: [
    {
      id: "two-tables",
      title: "Two tables, one question",
      controls: POINT,
      beats: [
        { duration: 6, caption: QUESTION },
        { duration: 8, to: { axes: 1 }, caption: TO_THE_GRID },
        { duration: 5, caption: TO_THE_GRID },
      ],
    },
    {
      id: "product",
      title: "The Cartesian product: every pair",
      controls: [...POINT, ...ROWS],
      formula: productSize,
      beats: [
        { duration: 15, to: { fill: 1 }, ease: linear, caption: everyPair },
        { duration: 4, caption: everyPair },
        { duration: 20, to: { pickP: 0, pickF: 0 }, caption: ONE_CELL },
      ],
    },
    {
      id: "two-values",
      title: "Two values in every cell",
      controls: [...POINT, ...TURN],
      formula: () => product,
      beats: [
        {
          duration: 6,
          to: { pickP: -1, pickF: -1, pitch: TILTED_VIEW.pitch, yaw: TILTED_VIEW.yaw },
          caption: FROM_THE_SIDE,
        },
        // One cell is the example of the whole step.
        { duration: 9, to: { posts: 1, pickP: 4, pickF: 0 }, ease: linear, caption: TWO_VALUES },
        { duration: 5, caption: TWO_VALUES },
        { duration: 18, caption: wrongPair },
      ],
    },
    {
      id: "predict-cut",
      title: "Predict, then cut",
      controls: ANSWER_4,
      formula: expression,
      beats: [
        // The focus goes from the one cell back to all cells. Then no cell is pointed at.
        { duration: 1.5, to: { focus: 0, idMatch: 1, quiz: 1 }, caption: howMany },
        { duration: 3.5, to: { pickP: -1, pickF: -1, focus: 1 }, caption: howMany },
        { duration: 10, ask: "guess4", caption: howMany },
        { duration: 12, to: { quiz: 0, review: 1, sift: 1 }, ease: linear, caption: howMany },
        {
          duration: 18,
          caption: oneInEachRow,
          controls: [...ANSWER_4, "pickP", "pickF", "order", "large"],
        },
      ],
    },
    {
      id: "not-in-result",
      title: "Who is not in the result",
      controls: [...POINT, "extraFlight", "removeFlight", ...TURN],
      formula: expression,
      beats: [
        { duration: 8, to: { spot: 1, review: 0 }, caption: notInResult },
        { duration: 20, caption: notInResult },
      ],
    },
    {
      id: "join",
      title: "One symbol for both: the join",
      controls: [...POINT, "form", "projection"],
      formula: expression,
      beats: [
        // The choices of the form and of the result table come with the result table.
        {
          duration: 4,
          to: { posts: 0, spot: 0 },
          caption: JOIN,
          formula: () => definition,
          controls: POINT,
        },
        {
          duration: 5,
          to: { pitch: TOP_VIEW.pitch, yaw: TOP_VIEW.yaw },
          caption: JOIN,
          formula: () => definition,
          controls: POINT,
        },
        { duration: 5, to: { form: 1 }, caption: JOIN_HERE, formula: bothForms, controls: POINT },
        { duration: 9, to: { result: 1 }, ease: linear, caption: joinResult },
        { duration: 8, caption: relationAgain },
        { duration: 8, caption: outerJoin },
      ],
    },
    {
      id: "any-condition",
      title: "The condition can be any condition",
      controls: [...ANSWER_7, "pickP", "pickF"],
      formula: expression,
      beats: [
        {
          duration: 4,
          to: { dim: 1, sift: 0, more: 1, quiz: 2 },
          caption: allAgain,
          // The marks come with the question in the next beat.
          controls: [],
        },
        {
          duration: 10,
          to: { idMatch: 0, baseOslo: 1, result: 0 },
          ask: "guess7",
          caption: anotherCondition,
          controls: ANSWER_7,
        },
        {
          duration: 5,
          to: { sift: 1, quiz: 0, review: 2, dim: 0 },
          ease: linear,
          caption: anotherCondition,
          controls: ANSWER_7,
        },
        { duration: 9, caption: fullColumns },
        { duration: 1.2, to: { sift: 0, review: 0 }, caption: fullColumns },
        { duration: 7, to: { baseOslo: 0, dayFri: 1, sift: 1 }, caption: fullRows },
        { duration: 1.2, to: { sift: 0 }, caption: fullRows },
        { duration: 8, to: { baseOslo: 1, sift: 1 }, caption: bothConditions },
        { duration: 1.2, to: { sift: 0 }, caption: bothConditions },
        {
          duration: 6,
          // Without base = “Oslo” in the condition, `narrow` changes nothing. It is ready for the next beat.
          to: { baseOslo: 0, dayFri: 0, idMatch: 1, sift: 1, narrow: 0 },
          caption: idAgain,
        },
        { duration: 2, to: { baseOslo: 1, narrow: 1 }, caption: joinAndOslo },
        { duration: 5, caption: joinAndOslo },
        { duration: 8, caption: ANY_CONDITION, controls: FREE },
      ],
    },
  ],
  model,
  View,
  Overlay,
});
