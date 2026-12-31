import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { type DocumentModel, type DocumentParams, GUESSES, model } from "./math";
import { OWN, shotOf } from "./math/film";
import { QUESTIONS, STORES } from "./math/orders";
import { Overlay } from "./overlay";

type DocumentBeat = Beat<DocumentParams, DocumentModel>;
type Caption = DocumentBeat["caption"];

/** The picture goes to a shot. */
const go = (duration: number, shot: string, caption: Caption): DocumentBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): DocumentBeat => ({ duration, caption });
/** The picture changes, and then the person has time to read. */
const show = (move: number, shot: string, stay: number, caption: Caption): DocumentBeat[] => [
  go(move, shot, caption),
  rest(stay, caption),
];
/** Beats before a question: the person cannot answer yet. */
const quiet = (beats: readonly DocumentBeat[]): DocumentBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const five = "Five orders, and their nine lines.";
const numbers = "Each line has the order number.";
const dora = "Dora’s order: one row, three lines.";
const two = "So we read in two places.";

const into = "Now put each line into its order.";
const each = "Each order is one document.";
const one = "All of Dora’s order is in one place.";

const close = "Now close all documents.";
const closed = "A closed one is not read yet.";
const bag = "To find all bags, how many open?";
const reply = ({ guess }: DocumentModel): string =>
  guess === null ? "Open them one by one." : `You said ${guess}. Open them one by one.`;
const found = "The fourth one has a bag.";
const last = "Is there one more? Open the last.";
const nothing = "Five open, four for nothing.";
const wayIn = "So far, one way in: the order.";
const tables = "And the two tables?";
const read = "They must read all lines, too.";

const list = "List the orders of each product.";
const fourth = "The bag is in order 4.";
const line = "Read one line, and Dora’s row.";
const too = "And it helps the documents, too.";
const grows = "A new line must update the list.";

const out = "Take the lines out again.";
const customer = "Each line gets its customer.";
const product = "Then put it into its product.";
const opens = "Who buys a bag? One opens.";
const four = "But Dora’s order? All four open.";
const times = "And “Dora” is there three times.";
const change = "To rename her, change all three.";
const longer = "With each pen sold, “pen” grows.";
const decides = "Store it for the usual question.";

const explore = ({ own: { isStart, way, opened, stored } }: DocumentModel): string => {
  if (isStart) {
    return "Get Dora’s order: open only one.";
  }
  return {
    whole: "One document has all of it.",
    list: `The list names ${opened} of ${stored} documents.`,
    all: `No list, so all ${opened} must open.`,
  }[way];
};

/**
 * If each order holds its own lines, which questions are fast? The two tables are
 * connected by a number, as in "Join: look it up". Then each order becomes a document that opens and closes.
 */
export const scene = defineScene<DocumentParams, DocumentModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: bag, min: 1, max: GUESSES.length, options: GUESSES },
    },
    store: {
      initial: OWN.store,
      snap: true,
      control: {
        kind: "choice",
        label: "One document for each",
        options: STORES.map(({ name }) => name),
      },
    },
    ask: {
      initial: OWN.ask,
      snap: true,
      control: { kind: "direct", min: 0, max: QUESTIONS.length - 1 },
    },
  },
  steps: [
    {
      id: "tables",
      title: "Two tables",
      controls: [],
      beats: [
        rest(2.8, five),
        ...show(0.6, "numbers", 2.2, numbers),
        ...show(0.6, "Dora", 2.2, dora),
        ...show(0.6, "two places", 2.2, two),
      ],
    },
    {
      id: "document",
      title: "One document",
      controls: [],
      beats: [
        ...show(2, "documents", 0.6, into),
        rest(2, each),
        ...show(0.7, "one place", 2.6, one),
      ],
    },
    {
      id: "bag",
      title: "Ask for a bag",
      controls: ["guess"],
      beats: [
        ...quiet([...show(0.8, "closed", 1, close), rest(2, closed)]),
        { ...rest(12, bag), ask: "guess" },
        go(0.6, "open 1", reply),
        rest(0.6, reply),
        go(0.6, "open 2", reply),
        rest(0.4, reply),
        go(0.6, "open 3", reply),
        rest(0.4, reply),
        ...show(0.6, "open 4", 2, found),
        ...show(0.8, "open 5", 1.4, last),
        ...show(0.6, "all open", 2.2, nothing),
        ...show(0.8, "closed again", 1.8, wayIn),
        ...show(1.8, "tables, closed", 0.6, tables),
        ...show(0.8, "tables, read", 2.2, read),
      ],
    },
    {
      id: "list",
      title: "A list of products",
      controls: [],
      beats: [
        ...show(1.8, "list", 1.8, list),
        ...show(0.8, "one line", 1.8, fourth),
        rest(2, line),
        go(1.8, "closed, with a list", too),
        ...show(0.8, "one opens", 2.2, too),
        ...show(0.8, "the list grows", 2.2, grows),
      ],
    },
    {
      id: "turn",
      title: "One for each product",
      controls: [],
      beats: [
        ...show(1.6, "tables again", 0.5, out),
        ...show(1.2, "with names", 1.2, customer),
        ...show(3, "products", 0.8, product),
        ...show(0.8, "bag", 2, opens),
        ...show(0.8, "Dora again", 2.2, four),
        ...show(0.7, "three times", 2, times),
        rest(2.2, change),
        ...show(0.7, "pen", 2.2, longer),
        ...show(0.7, "own", 1.8, decides),
      ],
    },
    {
      id: "own",
      title: "Ask your question",
      controls: ["store", "ask"],
      beats: [rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
