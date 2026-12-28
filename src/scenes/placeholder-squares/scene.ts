import { colored } from "../../ui/tex";
import { defineScene } from "../define";
import { model, ROWS, type SquaresModel, type SquaresParams } from "./math";
import { Overlay } from "./overlay";
import { symbols } from "./symbols";
import { View } from "./view";

const sum = (m: SquaresModel): string => colored(symbols.cell, m.odd.join(" + "));
const square = (m: SquaresModel): string =>
  `${colored(symbols.side, `${m.rows}`)}^2 = ${colored(symbols.answer, `${m.cells}`)}`;

/**
 * A placeholder. It is not from a book. It exists to prove that the parts for a
 * flat picture work together: beats, a question, each kind of control, boxes, a
 * soft surface, lines and text, areas for a click, a formula in the picture, and
 * a second form of the picture for a phone. Copy this folder for a new flat scene.
 */
export const scene = defineScene<SquaresParams, SquaresModel>({
  id: "placeholder-squares",
  title: "Placeholder: odd numbers make a square",
  source: null,
  stage: { frame: "none", camera: "flat", formula: "picture", tall: true },
  params: {
    rows: {
      initial: 0,
      snap: true,
      control: { kind: "choice", label: "How many rows", options: ROWS.map(String) },
    },
    bend: {
      initial: 0,
      control: { kind: "slider", label: "Bend the rows", min: 0, max: 1, step: 0.01 },
    },
    side: { initial: 0 },
    tint: { initial: 0, snap: true, control: { kind: "toggle", label: "Two colors" } },
    pick: {
      initial: 0,
      snap: true,
      control: { kind: "direct", min: 0, max: Math.max(...ROWS) },
    },
    guess: {
      initial: -1,
      snap: true,
      control: { kind: "answer", label: "How many cells does the square have?", min: 0, max: 99 },
    },
  },
  steps: [
    {
      id: "rows",
      title: "Rows with an odd number of cells",
      duration: 5,
      caption: "This is a placeholder scene. Each row has two cells more than the row above it.",
      formula: sum,
      controls: ["rows", "tint", "pick"],
    },
    {
      id: "square",
      title: "The rows make a square",
      controls: ["guess"],
      beats: [
        {
          duration: 6,
          ask: "guess",
          caption: "The rows turn into a square. How many cells does it have?",
          formula: sum,
        },
        {
          duration: 4,
          to: { bend: 1 },
          caption: "Each row goes around the rows before it.",
          formula: sum,
        },
        {
          duration: 3,
          to: { side: 1 },
          caption: (m) =>
            `The side of the square has ${m.rows} cells, so the square has ${m.cells} cells.`,
          formula: (m) => `${sum(m)} = ${square(m)}`,
        },
      ],
    },
    {
      id: "free",
      title: "Change the rows",
      duration: 5,
      caption: (m) =>
        m.picked === null
          ? "Now change the number of rows, bend them back, or click on a row."
          : `Row ${m.picked.row} has ${m.picked.cells} cells.`,
      formula: (m) => `${sum(m)} = ${square(m)}`,
    },
  ],
  model,
  View,
  Overlay,
});
