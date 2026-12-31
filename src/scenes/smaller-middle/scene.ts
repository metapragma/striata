import { count } from "../../math/disk/bill";
import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { GUESSES, model, type OrderModel, type OrderParams, shotOf } from "./math";
import { ALL_GONE, ORDERS } from "./math/tables";
import { Overlay } from "./overlay";

type OrderBeat = Beat<OrderParams, OrderModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: OrderBeat["caption"]): OrderBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: OrderBeat["caption"]): OrderBeat => ({
  duration,
  caption,
});

const which = "Which languages reach each stop?";
const danish = "Pilot 10 speaks Danish.";
const pilot = "Pilot 10 flies OS2.";
const riga = "OS2 stops in Riga.";
const row = "So Danish reaches Riga.";
const all = "Now find all such rows.";

const a = "Join speaks and flies first.";
const nine = (m: OrderModel): string => `${m.sizes[0]} rows are in the middle.`;
const thenStops = "Then join stops: equal codes.";
const lost = (m: OrderModel): string => `${m.lost} rows find no stop.`;
const answer = (m: OrderModel): string => `These ${m.answer} rows are the answer.`;
const ask = "Is there a smaller middle?";
const said = ({ guess }: OrderModel): string =>
  guess === null || guess === 1
    ? "Yes: flies and stops."
    : guess === 2
      ? "Yes, but with flies and stops."
      : "There is one: flies and stops.";

const b = "Join flies and stops first.";
const three = (m: OrderModel): string => `Only ${m.sizes[1]} rows are in the middle.`;
const thenSpeaks = "Then join speaks: equal ids.";
const same = (m: OrderModel): string => `The same ${m.answer} rows.`;

const why = "Why the same rows?";
const way = "A row is one way through 3 tables.";
const both = "It needs both lines, in any order.";
const ways = "So each order finds the same ways.";

const c = "What about speaks and stops?";
const apart = "These two share no column.";
const each = "So each row meets each row.";
const product = (m: OrderModel): string => `${m.sizes[2]} rows are in the middle.`;
const thenFlies = "Then join flies: id and code.";
const again = (m: OrderModel): string => `Again the same ${m.answer} rows.`;
const choose = "Same answer, different middles.";
const guess = "A system must choose an order.";

const explore = ({ own: { untouched, best, size } }: OrderModel): string =>
  untouched
    ? "Click on rows to take them away."
    : best.length === 1
      ? `Fewest: ${best[0]}, ${count(size, "row")}.`
      : best.length === 2
        ? `Two pairs tie with ${count(size, "row")}.`
        : `All pairs tie with ${count(size, "row")}.`;

/** Why the order of joins does not change the answer, but changes the rows in the middle. */
export const scene = defineScene<OrderParams, OrderModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "Which two tables make a smaller middle?",
        min: 1,
        max: GUESSES.length,
        options: GUESSES,
      },
    },
    gone: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: ALL_GONE } },
    order: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: ORDERS.length } },
  },
  steps: [
    {
      id: "one-row",
      title: "One row of the answer",
      controls: [],
      beats: [
        rest(3.4, which),
        go(0.5, "danish", danish),
        rest(1.6, danish),
        go(0.8, "pilot", pilot),
        rest(1.6, pilot),
        go(0.8, "riga", riga),
        rest(1.4, riga),
        go(0.7, "row", row),
        rest(1.8, row),
        go(0.5, "all", all),
        rest(2.6, all),
      ],
    },
    {
      id: "speaks-flies",
      title: "speaks and flies first",
      controls: ["guess"],
      beats: [
        { ...go(0.25, "a", a), controls: [] },
        { ...rest(1.2, a), controls: [] },
        { ...go(3.4, "a made", a), controls: [] },
        { ...go(0.5, "a size", nine), controls: [] },
        { ...rest(2.4, nine), controls: [] },
        { ...go(1.8, "a last", thenStops), controls: [] },
        { ...rest(0.8, thenStops), controls: [] },
        { ...go(0.4, "a lost", lost), controls: [] },
        { ...rest(1.6, lost), controls: [] },
        { ...go(1.6, "a closed", lost), controls: [] },
        { ...rest(2.4, answer), controls: [] },
        { ...go(0.4, "ask", ask), controls: [] },
        { ...rest(9, ask), ask: "guess" },
        rest(2, said),
      ],
    },
    {
      id: "flies-stops",
      title: "flies and stops first",
      controls: [],
      beats: [
        go(0.25, "b", b),
        rest(1.2, b),
        go(1.8, "b made", b),
        go(0.5, "b size", three),
        rest(2.2, three),
        go(1.6, "b last", thenSpeaks),
        rest(0.8, thenSpeaks),
        go(1.6, "b closed", thenSpeaks),
        rest(3, same),
      ],
    },
    {
      id: "why",
      title: "Why the same rows",
      controls: [],
      beats: [
        go(0.25, "why", why),
        rest(1.4, why),
        go(0.6, "way", way),
        rest(2.4, way),
        go(0.4, "both", both),
        rest(2.6, both),
        go(0.8, "ways", ways),
        rest(2.4, ways),
      ],
    },
    {
      id: "speaks-stops",
      title: "No shared column",
      controls: [],
      beats: [
        go(0.25, "c", c),
        rest(1.8, c),
        go(0.6, "c apart", apart),
        rest(2, apart),
        go(3.6, "c made", each),
        go(0.5, "c size", product),
        rest(2.4, product),
        go(2, "c last", thenFlies),
        rest(0.8, thenFlies),
        go(1.8, "c closed", thenFlies),
        rest(2.4, again),
        go(0.4, "choose", choose),
        rest(2.6, choose),
        go(0.4, "guess", guess),
        rest(3, guess),
      ],
    },
    {
      id: "try",
      title: "Take rows away",
      controls: ["gone", "order"],
      // The picture of the person is there at the stop of this step, and then the controls come.
      beats: [{ ...go(0.25, "try", explore), controls: [] }, rest(5.35, explore)],
    },
  ],
  model,
  Overlay,
});
