/**
 * What the picture shows at a moment, without any place: which rows are bright,
 * how far each look-up is, and which words are there. Both forms of the picture
 * show the same story.
 *
 * A bright row is a row that the scene talks about now, or a finished row.
 */
import { smooth, smoother, within } from "../../../math/motion";
import { FLIGHTS, FLIGHTS_OF, PARTNERS, PILOTS } from "./tables";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type JoinParams = {
  /** 1: the other flights are quiet. 2: the other pilots are quiet too. */
  readonly focus: number;
  /** From 0 to 1: the number of the first flight goes to the middle and grows. */
  readonly large: number;
  /** From 0 to 1: the number of the pilot comes to it. */
  readonly equal: number;
  /** How many flights have looked up their pilot. */
  readonly looked: number;
  /** How many copies are beside their flight. */
  readonly copied: number;
  /** The number of the note that shows. Halfway between two notes there is none. */
  readonly note: number;
  /** From 0 to 1: the long rows become one table, and then the number of rows comes. */
  readonly close: number;
  /**
   * From 0 to 1: the formula comes, one part after the other. From 1 to 2: the
   * names are back at their tables.
   */
  readonly name: number;
  /** 1: the person can pick a flight. The formula is not there, because the caption needs its place. */
  readonly free: number;
  /** The flight that the person picked, from 1. 0: none. */
  readonly pick: number;
};

/** The numbers of the notes. The other numbers have no text. */
export const NOTES = { firstPilot: 1, twoRows: 3, noRow: 4 } as const;

export interface LookUp {
  readonly pilot: number;
  /** How far the line has come on its way to the pilot. */
  readonly line: number;
  /** How far the copy has come on its way to the flight. */
  readonly copy: number;
  /** 0: the line is bright. 1: it is quiet. */
  readonly rest: number;
}

export interface Story {
  /** The light of each row, from 0 (quiet) to 1 (bright). A copy has the light of its flight. */
  readonly pilots: readonly number[];
  readonly flights: readonly number[];
  readonly lookUps: readonly LookUp[];
  /** The two large numbers, and what comes with them: the empty place, and the sign between them. */
  readonly large: {
    readonly flight: number;
    readonly pilot: number;
    readonly empty: number;
    readonly question: number;
    readonly equal: number;
  };
  /** The strength of the names of the columns above the copies. */
  readonly heads: number;
  /** The strength of the note with this number. */
  readonly note: (number: number) => number;
  readonly close: number;
  readonly answer: number;
  readonly answerWord: number;
  readonly name: {
    /** The name of the pilot table gets quiet. */
    readonly past: number;
    /** The name of the flights goes to the formula. */
    readonly flights: number;
    readonly pilot: number;
    readonly word: number;
    /** The sign takes the place of the word. */
    readonly sign: number;
    /** The two sides of the condition, and the sign between them. */
    readonly sides: readonly [pilot: number, flight: number];
    readonly equal: number;
    /** The formula has its place in the picture. */
    readonly shown: boolean;
    /** The name of the flights is back at its table. */
    readonly back: number;
  };
}

/** The part of its motion in which a large number is on its way. At the end it stands, and the sign comes. */
const OUT = [0.2, 0.9] as const;
/** The rows get quiet in the first half of the motion. Then the eye is free for the number. */
const QUIET = 0.5;

/** `picked` is the index of the flight that the person picked, or null. */
export function storyOf(params: JoinParams, picked: number | null): Story {
  const { focus, large, equal, looked, copied, close } = params;
  // A person who looks up a pilot needs the names of the tables, and no formula.
  const name = picked === null ? params.name : 2;
  const note = (number: number) =>
    smooth(within(params.note, number - 0.5, number)) *
    (1 - smooth(within(params.note, number, number + 0.5)));

  const pilotLight = (i: number): number => {
    const flights = FLIGHTS_OF[i] ?? [];
    const [first, last] = [flights[0], flights.at(-1)];
    // Before the first look-up is done, nobody knows the pilot, so all rows are bright.
    const open = 1 - smoother((focus - 1) / QUIET);
    if (first === undefined || last === undefined) {
      return Math.max(open, note(NOTES.noRow));
    }
    const found = i === PARTNERS[0] ? 1 : smoother(within(looked, first + 0.75, first + 1));
    // The row stays bright until the look-up of the next pilot starts. The last row waits for its note.
    const done =
      last + 1 < FLIGHTS.length
        ? smoother(within(looked, last + 1, last + 1.5))
        : smooth(within(params.note, NOTES.twoRows, NOTES.twoRows + 0.5));
    const twice = flights.length > 1 ? note(NOTES.twoRows) : 0;
    return Math.max(open, found * (1 - done), twice);
  };

  const flightLight = (j: number): number =>
    j === 0 ? 1 : Math.max(1 - smoother(focus / QUIET), smoother(within(looked, j, j + 0.35)));

  return {
    pilots: PILOTS.map((_, i) =>
      picked === null ? pilotLight(i) : i === PARTNERS[picked] ? 1 : 0,
    ),
    flights: FLIGHTS.map((_, j) => (picked === null ? flightLight(j) : j === picked ? 1 : 0)),
    lookUps: PARTNERS.map((pilot, j) => {
      const copy = within(copied, j, j + 1);
      return {
        pilot,
        line: smooth(within(looked, j + 0.2, j + 1)),
        copy: smoother(copy),
        rest: picked === null ? smooth(within(copy, 0.85, 1)) : j === picked ? 0 : 1,
      };
    }),
    large: {
      flight: within(large, ...OUT),
      pilot: within(equal, ...OUT),
      empty: smoother(within(large, 0.7, 1)) * (equal < OUT[1] ? 1 : 0),
      question: smoother(within(large, 0.7, 1)) * (1 - smoother(within(equal, 0.25, 0.5))),
      equal: smoother(within(equal, 0.85, 1)),
    },
    heads: smoother(within(copied, 0.85, 1)),
    note,
    close: smoother(within(close, 0.12, 0.73)),
    answer: smoother(within(close, 0.55, 0.91)),
    answerWord: smoother(within(close, 0.67, 1)),
    name: {
      past: smoother(within(name, 0, 0.19)) * (1 - smoother(name - 1)),
      flights: smoother(within(name, 0.03, 0.345)),
      pilot: smoother(within(name, 0.17, 0.36)),
      word: smoother(within(name, 0.28, 0.375)),
      sign: smoother(within(name, 0.47, 0.625)),
      sides: [smoother(within(name, 0.6875, 0.8125)), smoother(within(name, 0.8125, 0.9375))],
      equal: smoother(within(name, 0.9375, 1)),
      shown: params.free === 0 && picked === null,
      back: smooth(within(name, 1.2, 2)),
    },
  };
}
