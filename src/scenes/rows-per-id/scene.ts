import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import {
  BOXES,
  type CountModel,
  type CountParams,
  FLIES,
  GUESSES,
  lightOf,
  model,
  PICKS,
} from "./math";
import { Overlay } from "./overlay";

type CountBeat = Beat<CountParams, CountModel>;

/** A beat with an even motion. The model gives each part its soft start and its soft end. */
const move = (
  duration: number,
  to: Partial<CountParams>,
  caption: CountBeat["caption"],
): CountBeat => ({ duration, to, caption, ease: linear });

const rest = (duration: number, caption: CountBeat["caption"]): CountBeat => ({
  duration,
  caption,
});

const pilots = "Each id is a pilot.";
const join = "The join pairs rows with equal ids.";
const ask = "How many rows will the join have?";
const reply = ({ guess }: CountModel): string =>
  guess === null
    ? "Let us count them."
    : guess.right
      ? `Yes, ${guess.rows}. Let us see why.`
      : `It is not ${guess.rows}. Let us count.`;

const sides = "Put the flights on top.";
const meets = (m: CountModel): string => `The first flight meets all ${m.rows} rows.`;
const all = "So does each other flight.";
const product = (m: CountModel): string => `All ${m.pairs} pairs: this is the product.`;
const odd = (m: CountModel): string => `This pair mixes ids ${m.odd[0]} and ${m.odd[1]}.`;
const keep = "Keep only pairs with equal ids.";
const stay = (m: CountModel): string => `${m.joined} pairs stay. This is the join.`;

const why = (m: CountModel): string => `Why ${m.joined}? Give each id its own box.`;
const first = ({ first: { id, left, top } }: CountModel): string =>
  `Id ${id}: ${left} languages and ${top} flights.`;
const times = ({ first: { left, top, rows } }: CountModel): string =>
  `Each with each: ${left} × ${top} = ${rows} rows.`;
const noFlight = (m: CountModel): string => `Id ${m.noFlight} has no flight, so no row.`;
const noLanguage = (m: CountModel): string => `Id ${m.noLanguage} has no language, so no row.`;
const add = (m: CountModel): string => `${m.parts.join(" + ")} = ${m.joined} rows.`;
const rule = "For each id, multiply. Then add.";

const copies = ({ first }: CountModel): string => `Now this flight stands ${first.left} times.`;
const wrong = ({ first: { id, rows } }: CountModel): string =>
  `Count the flights of id ${id}: ${rows}.`;
const right = ({ first: { id, top } }: CountModel): string => `But id ${id} has only ${top}.`;
const before = "So count them before the join.";

const one = "What if each id has one language?";
const low = "No box is higher than one row.";
const most = "So a flight gives one row, or none.";
const key = "Then the id is a key of speaks.";

const explore = ({ taken }: CountModel): string =>
  taken === null
    ? "Click on a row to take it away."
    : taken.less === 0
      ? `${taken.name}: no ${taken.partner}, still ${taken.stay} rows.`
      : taken.less === 1
        ? `${taken.name}: 1 ${taken.partner}, 1 row less.`
        : `${taken.name}: ${taken.less} ${taken.partner}s, ${taken.less} rows less.`;

/**
 * Why a join has this many rows. The picture has no codes: a row stands at the
 * side, and a pair is where two rows meet.
 */
export const scene = defineScene<CountParams, CountModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    guess: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "How many rows will the join have?",
        min: 1,
        max: GUESSES.length,
        options: GUESSES,
      },
    },
    place: { initial: 0 },
    paired: { initial: 0 },
    light: { initial: lightOf("tables") },
    kept: { initial: 0 },
    sums: { initial: 0 },
    once: { initial: 0 },
    pick: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: PICKS } },
  },
  steps: [
    {
      id: "ask",
      title: "How many rows?",
      controls: ["guess"],
      beats: [
        { ...rest(2.4, pilots), controls: [] },
        { ...rest(3, join), controls: [] },
        { ...rest(1.6, ask), controls: [] },
        { ...rest(12, ask), ask: "guess" },
        rest(2.4, reply),
      ],
    },
    {
      id: "pairs",
      title: "Make every pair",
      controls: [],
      beats: [
        move(3, { place: 1 }, sides),
        move(0.6, { light: lightOf("meets") }, meets),
        move(1.6, { paired: 1 }, meets),
        rest(1, meets),
        move(0.4, { light: lightOf("all") }, all),
        move(2.6, { paired: FLIES.length }, all),
        rest(0.6, all),
        rest(3, product),
        move(0.8, { light: lightOf("odd") }, odd),
        rest(2.8, odd),
        move(0.6, { light: lightOf("keep") }, keep),
        move(1.6, { light: lightOf("kept"), kept: 1 }, keep),
        rest(1, keep),
        rest(3, stay),
      ],
    },
    {
      id: "boxes",
      title: "One box for each id",
      controls: [],
      beats: [
        rest(0.8, why),
        move(5, { place: 2 }, why),
        rest(0.4, why),
        move(0.8, { light: lightOf("first") }, first),
        rest(2, first),
        move(0.8, { sums: 1 }, times),
        rest(2.2, times),
        move(0.8, { light: lightOf("noFlight"), sums: 2 }, noFlight),
        rest(1.8, noFlight),
        move(0.8, { light: lightOf("noLanguage"), sums: 3 }, noLanguage),
        rest(1.8, noLanguage),
        move(0.9, { light: lightOf("result"), sums: BOXES.length }, add),
        rest(2.8, add),
        move(0.8, { light: lightOf("rule") }, rule),
        rest(2.8, rule),
      ],
    },
    {
      id: "count",
      title: "A count after the join",
      controls: [],
      beats: [
        move(0.8, { light: lightOf("copies") }, copies),
        rest(2.2, copies),
        move(0.8, { light: lightOf("repeated") }, wrong),
        rest(2, wrong),
        move(0.6, { light: lightOf("flights") }, right),
        rest(1.8, right),
        rest(2.6, before),
      ],
    },
    {
      id: "key",
      title: "Each id one time",
      controls: [],
      beats: [
        move(0.7, { light: lightOf("once") }, one),
        rest(0.6, one),
        move(1.8, { once: 1 }, one),
        rest(0.4, one),
        move(0.7, { light: lightOf("end") }, low),
        rest(2.2, low),
        rest(2.8, most),
        move(0.7, { light: lightOf("once") }, key),
        rest(2.4, key),
      ],
    },
    {
      id: "try",
      title: "Take a row away",
      controls: ["pick"],
      beats: [move(0.8, { once: 0, light: lightOf("end") }, explore), rest(5.2, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
