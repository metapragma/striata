/**
 * A join is a look-up for each row. Each flight has the id of its pilot. The id
 * leads to a row of the pilot table, and a copy of that row goes to the flight.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`:
 * `tables.ts` has the data and the join, `story.ts` what shows at a moment,
 * `places.ts` the places of the two forms, and `draw.ts` the picture. Its parts
 * are in `look-up.ts`, `card.ts` and `names.ts`.
 */
import type { Drawing } from "../../math/drawing";
import { draw } from "./math/draw";
import { TALL, WIDE } from "./math/places";
import { type JoinParams, NOTES, storyOf } from "./math/story";
import { DAYS, FLIGHTS, FLIGHTS_OF, JOIN, type JoinRow, PILOTS } from "./math/tables";
import type { Tone } from "./math/tones";

export type { JoinParams } from "./math/story";
export type { Tone } from "./math/tones";

/** A row of the join, in the words of a sentence. */
export interface SaidRow {
  readonly id: number;
  readonly pilot: string;
  readonly code: string;
  readonly day: string;
}

export interface JoinModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly flights: number;
  /** All rows of the join. */
  readonly rows: readonly JoinRow[];
  /** The row of the first flight. */
  readonly first: SaidRow;
  /** The row of the flight that the person picked, or null. */
  readonly picked: SaidRow | null;
}

const NUMBERS = ["no", "one", "two", "three", "four", "five", "six"];

const inWords = (count: number): string => NUMBERS[count] ?? `${count}`;
const flightsInWords = (count: number): string =>
  `${inWords(count)} ${count < 2 ? "flight" : "flights"}`;

function said({ pilot, flight }: JoinRow): SaidRow {
  return { id: flight.id, pilot: pilot.name, code: flight.code, day: DAYS[flight.day] };
}

/** The notes of the scene. Their numbers are the numbers of the rows of a pilot. */
function notes(): ReadonlyMap<number, string> {
  const pilots = PILOTS.map(({ name }, i) => ({ name, count: FLIGHTS_OF[i]?.length ?? 0 }));
  const first = pilots.find(({ name }) => name === JOIN[0]?.pilot.name);
  const most = Math.max(...pilots.map(({ count }) => count));
  const namesWith = (count: number): string =>
    pilots
      .filter((pilot) => pilot.count === count)
      .map(({ name }) => name)
      .join(" and ");
  const count = first?.count ?? 0;
  return new Map([
    [NOTES.firstPilot, `${first?.name} has ${flightsInWords(count)}: ${inWords(count)} rows.`],
    [NOTES.twoRows, `${namesWith(most)} have ${flightsInWords(most)}: ${inWords(most)} rows each.`],
    [NOTES.noRow, `${namesWith(0)} has ${flightsInWords(0)}: no row.`],
  ]);
}

const WORDS = { notes: notes(), count: JOIN.length };

export function model(params: JoinParams): JoinModel {
  const [first] = JOIN;
  if (first === undefined) {
    throw new Error("The scene needs a flight with a pilot.");
  }
  const picked = JOIN[params.pick - 1];
  const pick = picked === undefined ? null : params.pick - 1;
  const story = storyOf(params, pick);
  return {
    drawing: draw(WIDE, story, WORDS, pick),
    tall: draw(TALL, story, WORDS, pick),
    flights: FLIGHTS.length,
    rows: JOIN,
    first: said(first),
    picked: picked === undefined ? null : said(picked),
  };
}
