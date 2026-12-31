import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { CHANGES, GUESSES, lightOf, model, type SameModel, type SameParams } from "./math";
import { Overlay } from "./overlay";

type SameBeat = Beat<SameParams, SameModel>;

/** A beat with an even motion. The model gives each part its soft start and its soft end. */
const move = (
  duration: number,
  to: Partial<SameParams>,
  caption: SameBeat["caption"],
): SameBeat => ({ duration, to, caption, ease: linear });

const rest = (duration: number, caption: SameBeat["caption"]): SameBeat => ({ duration, caption });

const sides = "Pilots at the side, flights on top.";
const number = "The number is the id of the pilot.";
const want = "We want flights of Oslo pilots.";

const product = (m: SameModel): string => `Join first: make all ${m.oslo.late.pairs} pairs.`;
const equal = (m: SameModel): string => `Keep equal ids: ${m.joined} rows.`;
const oslo = (m: SameModel): string => `Then keep Oslo: ${m.oslo.late.rows} rows.`;

const other = "Now the other way: filter first.";
const pilots = (m: SameModel): string => `Only ${m.pilots} pilots are from Oslo.`;
const fewer = (m: SameModel): string => `So there are only ${m.oslo.early.pairs} pairs.`;
const same = (m: SameModel): string => `Keep equal ids: the same ${m.oslo.early.rows} rows.`;

const why = "Why? Look at all pairs again.";
const one = "One test: equal ids.";
const two = "The other test: Oslo.";
const both = (m: SameModel): string => `${m.oslo.late.rows} pairs pass both tests.`;
const alone = "Each pair is tested alone.";
const nothing = "So the order changes no row.";
const reads = "The filter reads only the pilot.";
const before = "So it can go before the join.";

const left = "A left join keeps each pilot.";
const place = "A pilot without flights gets a row.";
const full = (m: SameModel): string => `Each pilot has a flight: ${m.joined} rows.`;
const osloLast = (m: SameModel): string => `Oslo last: ${m.oslo.late.rows} rows, as before.`;
const osloFirst = "Oslo first: whole lines go away.";
const others = "The other lines do not change.";

const now = "Now another filter: Friday.";
const friday = (m: SameModel): string => `Friday last: ${m.friday.late.rows} rows.`;
const ask = "Friday first: how many rows now?";
const reply = ({ guess }: SameModel): string =>
  guess === null
    ? "Let us see."
    : guess.right
      ? `Yes, ${guess.rows}. Let us see why.`
      : `It is not ${guess.rows}. Let us see why.`;
const flights = "First keep only Friday.";
const again = "Then the left join, as before.";
const hidden = (m: SameModel): string => `The ${m.leftOutDay} flight of ${m.leftOut} is gone.`;
const gets = (m: SameModel): string => `${m.leftOut} gets a row with no flight.`;
const wrong = (m: SameModel): string =>
  `${m.friday.early.rows} rows, and not ${m.friday.late.rows}.`;
const whole = "“No flight” is about all flights.";
const last = "In a left join, Friday comes last.";
const free = "A filter on pilots can go first.";

const explore =
  (hint: string) =>
  ({ tried }: SameModel): string =>
    tried === null
      ? hint
      : tried.equal
        ? "Equal here, but not for all days."
        : `No Friday flight: ${tried.without}.`;
const click = explore("Click on a flight to change its day.");
const goal = explore("Can both numbers be equal?");

/**
 * When a filter can go before the join. The same places of the grid stay in both
 * orders, because each pair is tested alone. The place without a flight of a left
 * join looks at a whole line, and there the order matters.
 */
export const scene = defineScene<SameParams, SameModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    guess: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "How many rows, if the filter goes first?",
        min: 1,
        max: GUESSES.length,
        options: GUESSES,
      },
    },
    pairs: { initial: 0 },
    joined: { initial: 0 },
    osloFirst: { initial: 0 },
    osloLast: { initial: 0 },
    fridayFirst: { initial: 0 },
    fridayLast: { initial: 0 },
    left: { initial: 0 },
    friday: { initial: 0, snap: true },
    late: { initial: 0 },
    early: { initial: 0 },
    light: { initial: lightOf("all") },
    open: { initial: 0, snap: true },
    change: {
      initial: 0,
      snap: true,
      control: { kind: "direct", min: 0, max: CHANGES },
    },
  },
  steps: [
    {
      id: "join-first",
      title: "Join first",
      controls: [],
      beats: [
        rest(2.4, sides),
        rest(2.2, number),
        rest(2.4, want),
        move(2.6, { pairs: 1 }, product),
        rest(0.8, product),
        move(1.4, { joined: 1 }, equal),
        rest(1.4, equal),
        move(1.2, { osloLast: 1 }, oslo),
        move(0.6, { late: 1 }, oslo),
        rest(1.8, oslo),
      ],
    },
    {
      id: "filter-first",
      title: "Filter first",
      controls: [],
      beats: [
        move(1, { pairs: 0 }, other),
        // Nothing of this shows, because no pair is there.
        move(0.4, { joined: 0, osloLast: 0 }, other),
        rest(0.8, other),
        move(1.2, { osloFirst: 1 }, pilots),
        rest(1.2, pilots),
        move(1.8, { pairs: 1 }, fewer),
        rest(0.8, fewer),
        move(1.4, { joined: 1 }, same),
        move(0.6, { early: 1 }, same),
        rest(1.8, same),
      ],
    },
    {
      id: "why",
      title: "Each pair alone",
      controls: [],
      beats: [
        move(1.2, { osloFirst: 0, joined: 0 }, why),
        rest(1, why),
        move(0.7, { light: lightOf("equal") }, one),
        rest(1.6, one),
        move(0.7, { light: lightOf("oslo") }, two),
        rest(1.6, two),
        move(0.7, { light: lightOf("both") }, both),
        rest(1.8, both),
        rest(2.2, alone),
        rest(2.2, nothing),
        move(0.7, { light: lightOf("reads") }, reads),
        rest(1.8, reads),
        rest(2.2, before),
      ],
    },
    {
      id: "left-join",
      title: "A left join",
      controls: [],
      beats: [
        move(1, { late: 0, early: 0, light: lightOf("again") }, left),
        rest(1.4, left),
        move(1, { left: 1 }, place),
        rest(1.8, place),
        move(1.4, { joined: 1 }, full),
        rest(1.4, full),
        move(1.2, { osloLast: 1 }, osloLast),
        move(0.6, { late: 1 }, osloLast),
        rest(1, osloLast),
        move(0.7, { pairs: 0 }, osloFirst),
        // Nothing of this shows, because no pair is there.
        move(0.3, { joined: 0, osloLast: 0 }, osloFirst),
        move(1.4, { osloFirst: 1 }, osloFirst),
        move(1.6, { pairs: 1 }, others),
        move(1.2, { joined: 1 }, others),
        move(0.6, { early: 1 }, others),
        rest(1.6, others),
      ],
    },
    {
      id: "friday-last",
      title: "Another filter",
      controls: ["guess"],
      beats: [
        { ...move(1.2, { osloFirst: 0, osloLast: 0, late: 0, early: 0 }, now), controls: [] },
        // The numbers do not show now, so nobody sees this change.
        { ...move(0.2, { friday: 1 }, now), controls: [] },
        { ...rest(0.8, now), controls: [] },
        { ...move(1.2, { fridayLast: 1 }, friday), controls: [] },
        { ...move(0.6, { late: 1 }, friday), controls: [] },
        { ...rest(1.4, friday), controls: [] },
        { ...rest(1.6, ask), controls: [] },
        { ...rest(12, ask), ask: "guess" },
        rest(2, reply),
      ],
    },
    {
      id: "friday-first",
      title: "The filter goes first",
      controls: [],
      beats: [
        move(0.8, { pairs: 0 }, flights),
        move(0.4, { joined: 0, fridayLast: 0 }, flights),
        move(1.2, { fridayFirst: 1 }, flights),
        rest(0.6, flights),
        move(1.6, { pairs: 1 }, again),
        move(1.4, { joined: 1 }, again),
        rest(0.4, again),
        move(0.7, { light: lightOf("leftOut") }, gets),
        rest(1.8, gets),
        rest(2.4, hidden),
        move(0.6, { early: 1 }, wrong),
        rest(1.8, wrong),
        rest(3.2, whole),
        move(0.7, { light: lightOf("end") }, last),
        rest(2.4, last),
        rest(2.8, free),
      ],
    },
    {
      id: "try",
      title: "Change a day",
      controls: ["change"],
      beats: [move(3, { open: 1 }, goal), rest(4.4, click)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
