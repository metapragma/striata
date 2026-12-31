import { count } from "../../math/disk/bill";
import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { model, OWN, type SheetModel, type SheetParams, shotOf } from "./math";
import { ALL_COLUMNS, BLOCKS, COLUMNS, CUTS, SALES } from "./math/sheet";
import { Overlay } from "./overlay";

type SheetBeat = Beat<SheetParams, SheetModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: SheetBeat["caption"]): SheetBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: SheetBeat["caption"]): SheetBeat => ({
  duration,
  caption,
});

const table = `A table: ${SALES.length} sales, ${COLUMNS.length} columns.`;
const disk = "The disk gives only whole blocks.";
const across = "Cut across: a block has 2 sales.";

const sum = ({ bills }: SheetModel): string => `The sum of all prices: ${bills.sum.cells} cells.`;
const ask = "How many blocks must we read?";
const each = "Each block has prices in it.";
const said = ({ guess, bills }: SheetModel): string =>
  guess === null
    ? `So we read all ${bills.sum.across} blocks.`
    : guess === bills.sum.across
      ? `Yes, all ${guess} blocks.`
      : `You said ${guess}. It is ${bills.sum.across}.`;
const waste = ({ bills }: SheetModel): string => `${bills.sum.wasteAcross} cells come for nothing.`;

const again = "The same table, another cut.";
const down = "Cut down: a block is one column.";
const one = ({ bills }: SheetModel): string =>
  `Now the sum reads ${count(bills.sum.down, "block")}.`;
const useful = "And we need each cell of it.";

const sale = "Now show all of sale 7.";
const other = "Each value is in another block.";
const dear = ({ bills }: SheetModel): string =>
  `${bills.sale.down} blocks for only ${bills.sale.cells} cells.`;
const place = "Value 7 of each block is sale 7.";
const back = "And with the first cut?";
const cheap = ({ bills }: SheetModel): string =>
  `Here it is only ${count(bills.sale.across, "block")}.`;

const day = ({ bills }: SheetModel): string =>
  `The sum for each day: ${count(bills.two.columns, "column")}.`;
const grows =
  (id: "two" | "three" | "four" | "five") =>
  ({ bills }: SheetModel): string =>
    `${count(bills[id].columns, "column")}: ${count(bills[id].down, "block")}.`;
const same = ({ bills }: SheetModel): string =>
  `${bills.six.columns} columns: ${bills.six.down} blocks. No gain.`;
const rule = "Few columns, all sales: cut down.";

const alike = "The days repeat down the column.";
const once = "Write equal neighbours only once.";
const short = "The days need 4 places, not 12.";
const change = "Sale 5 gets another day: Fri.";
const moves = "All days after it move down.";

const rights = "Another table: who may do what.";
const file = "Who may open the report?";
const user = "What may Gus open?";
const found =
  (id: "file" | "user") =>
  ({ bills }: SheetModel): string =>
    `The answer is in ${count(bills[id].down, "block")}.`;
const turned = "And with the other cut?";
const key = ({ bills }: SheetModel): string =>
  `Here it is in ${count(bills.user.across, "block")}.`;

const explore = ({ own, untouched }: SheetModel): string =>
  untouched
    ? "When are both cuts equal?"
    : `Across: ${count(own.across, "block")}. Down: ${own.down}.`;

/** The same table on a disk in two ways, and the questions that are cheap in each one. */
export const scene = defineScene<SheetParams, SheetModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: "How many blocks?", min: 1, max: BLOCKS },
    },
    cut: {
      initial: OWN.cut,
      snap: true,
      control: { kind: "choice", label: "The cut", options: CUTS },
    },
    columns: {
      initial: OWN.columns,
      snap: true,
      control: { kind: "direct", min: 1, max: ALL_COLUMNS },
    },
    sale: {
      initial: OWN.sale,
      snap: true,
      control: { kind: "direct", min: 0, max: SALES.length },
    },
  },
  steps: [
    {
      id: "sheet",
      title: "One table, six blocks",
      controls: [],
      beats: [rest(2.6, table), go(1, "across", disk), rest(1.8, disk), rest(2.4, across)],
    },
    {
      id: "sum",
      title: "One column of all sales",
      controls: ["guess"],
      beats: [
        { ...go(0.25, "sum", sum), controls: [] },
        { ...rest(2.4, sum), controls: [] },
        { ...rest(8, ask), ask: "guess" },
        go(2.4, "sum across", each),
        rest(2, said),
        rest(2.2, waste),
      ],
    },
    {
      id: "down",
      title: "The other cut",
      controls: [],
      beats: [
        go(0.25, "other cut", again),
        rest(1.2, again),
        go(0.9, "joined", again),
        go(0.9, "down", down),
        rest(2.2, down),
        go(0.8, "sum down", one),
        rest(1.8, one),
        rest(2, useful),
      ],
    },
    {
      id: "sale",
      title: "One whole sale",
      controls: [],
      beats: [
        go(0.25, "sale", sale),
        rest(1.8, sale),
        go(2, "sale down", other),
        rest(1, other),
        rest(2, dear),
        go(0.4, "place", place),
        rest(2.4, place),
        go(0.8, "sale joined", back),
        go(0.8, "sale cut", back),
        go(0.6, "sale across", cheap),
        rest(2.2, cheap),
      ],
    },
    {
      id: "columns",
      title: "More and more columns",
      controls: [],
      beats: [
        go(0.25, "two", day),
        rest(2.4, day),
        rest(1.4, grows("two")),
        go(0.6, "three", grows("three")),
        rest(1.2, grows("three")),
        go(0.6, "four", grows("four")),
        rest(1.2, grows("four")),
        go(0.6, "five", grows("five")),
        rest(1.2, grows("five")),
        go(0.8, "six", same),
        rest(2.4, same),
        go(0.8, "both", rule),
        rest(2.8, rule),
      ],
    },
    {
      id: "alike",
      title: "Neighbours in a column",
      controls: [],
      beats: [
        go(0.25, "alike", alike),
        rest(2.4, alike),
        go(1.8, "packed", once),
        rest(1.8, once),
        go(0.4, "find", short),
        rest(2.8, short),
        rest(2.4, change),
        go(1.6, "change", moves),
        rest(3.2, moves),
      ],
    },
    {
      id: "rights",
      title: "The same cuts for access rights",
      controls: [],
      beats: [
        go(0.25, "open", rights),
        go(1.2, "rights", rights),
        rest(1.6, rights),
        go(0.6, "file", file),
        rest(1.4, file),
        go(0.6, "file down", found("file")),
        rest(2, found("file")),
        go(0.6, "user", user),
        rest(0.8, user),
        go(1.6, "user down", found("user")),
        rest(1.8, found("user")),
        go(0.8, "user joined", turned),
        go(0.8, "user cut", turned),
        go(0.6, "user across", key),
        rest(2.4, key),
      ],
    },
    {
      id: "try",
      title: "Your own question",
      controls: ["cut", "columns", "sale"],
      // The picture of the person is there at the stop of this step, and then the controls come.
      beats: [{ ...go(0.25, "try", explore), controls: [] }, rest(5.35, explore)],
    },
  ],
  model,
  Overlay,
});
