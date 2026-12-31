/**
 * What the picture shows at a moment, without any place: which rows are bright,
 * which are there, and the two answers. Both forms of the picture show the same
 * story.
 */
import { lightAt } from "../../../math/cut/lights";
import { smooth, staggered, within } from "../../../math/motion";
import { didFly, FLIES, isAsked, neverFlew, otherCode, PILOTS, pilotOf } from "./tables";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type NeverParams = {
  /** The answer to the question: its place in `GUESSES`, from 1. 0: no answer. */
  readonly guess: number;
  /** From 0 to 1: the filter goes from row to row. It lights one row, and keeps it or takes it away. */
  readonly filter: number;
  /** From 0 to 1: each flight goes to the line of its pilot. */
  readonly together: number;
  /** From 0 to 1: the pilots who flew the code go away. */
  readonly keep: number;
  /** From 0 to 1: the names of the two answers show: of the filter, and of "never". */
  readonly wrong: number;
  readonly right: number;
  /** The number of what is bright: see `LIGHTS`. Between two numbers, the light changes. */
  readonly light: number;
  /** 1: the flights are places for a click. */
  readonly open: number;
  /** The flight that the person takes away, from 1. 0: none. Only while the picture is open. */
  readonly pick: number;
};

/** What is bright. */
interface Light {
  readonly pilot: (i: number) => boolean;
  readonly flight: (j: number) => boolean;
}

const yes = (): boolean => true;
const no = (): boolean => false;
const asked = (j: number): boolean => FLIES.filter(isAsked).some((flight) => flight === FLIES[j]);
const isOf = (i: number, j: number): boolean => {
  const flight = FLIES[j];
  return flight !== undefined && pilotOf(flight) === i;
};

const DID = didFly(FLIES);
const NEVER = neverFlew(FLIES);
const OTHER = otherCode(FLIES);
/** The pilot who is in the answer of the filter and flew the code, and the pilot who is not in it and never did. */
export const WRONG = OTHER.find((i) => DID.includes(i)) as number;
export const LOST = NEVER.find((i) => !OTHER.includes(i)) as number;

/** In the order of the steps: a change of the light goes only to a neighbour, because it shows all lights on its way. */
export const LIGHTS = {
  all: { pilot: yes, flight: yes },
  // The filter reads only the flights, and it has not seen a row yet.
  waiting: { pilot: no, flight: no },
  left: { pilot: (i) => OTHER.includes(i), flight: (j) => !asked(j) },
  lines: { pilot: yes, flight: yes },
  wrong: { pilot: (i) => i === WRONG, flight: (j) => isOf(WRONG, j) },
  // The two rows of this pilot one after the other, as the filter saw them.
  taken: { pilot: (i) => i === WRONG, flight: (j) => isOf(WRONG, j) && asked(j) },
  kept: { pilot: (i) => i === WRONG, flight: (j) => isOf(WRONG, j) && !asked(j) },
  lost: { pilot: (i) => i === LOST, flight: no },
  proof: { pilot: no, flight: asked },
  silent: { pilot: no, flight: (j) => !asked(j) },
  did: { pilot: (i) => DID.includes(i), flight: asked },
  never: { pilot: (i) => NEVER.includes(i), flight: no },
  end: { pilot: yes, flight: yes },
} as const satisfies Record<string, Light>;

export type LightName = keyof typeof LIGHTS;
const LIGHT_LIST: readonly Light[] = Object.values(LIGHTS);

/** The number of a light, for the timeline. */
export const lightOf = (name: LightName): number => Object.keys(LIGHTS).indexOf(name);

/** A row: how bright it is, and how far it is taken away. */
export interface Shown {
  readonly light: number;
  readonly gone: number;
}

export interface Story {
  readonly pilots: readonly Shown[];
  readonly flights: readonly Shown[];
  readonly together: number;
  /** The pilots of the two answers, and how far the answers show. */
  readonly wrong: { readonly pilots: readonly number[]; readonly strength: number };
  readonly right: { readonly pilots: readonly number[]; readonly strength: number };
  /** The picture has places for a click. */
  readonly free: boolean;
}

/** The filter at one row, from 0 to 1: first the row is bright, and then it goes away or stays. */
const readOf = (filter: number, j: number): { readonly seen: number; readonly judged: number } => {
  const at = staggered(filter, j, FLIES.length);
  return { seen: smooth(within(at, 0, 0.4)), judged: smooth(within(at, 0.6, 1)) };
};

export function storyOf(params: NeverParams): Story {
  const free = params.open >= 1;
  const pick = free ? params.pick : 0;
  const light = lightAt(LIGHT_LIST, params.light);
  const flies = FLIES.filter((_, j) => pick !== j + 1);
  const did = didFly(flies);
  return {
    pilots: PILOTS.map((_, i) => ({
      light: light((l) => l.pilot(i)),
      gone: did.includes(i) ? smooth(params.keep) : 0,
    })),
    flights: FLIES.map((flight, j) => {
      const { seen, judged } = readOf(params.filter, j);
      return {
        light: Math.max(
          light((l) => l.flight(j)),
          seen,
        ),
        gone: pick === j + 1 ? 1 : isAsked(flight) ? judged : 0,
      };
    }),
    together: params.together,
    wrong: { pilots: otherCode(flies), strength: smooth(params.wrong) },
    right: { pilots: neverFlew(flies), strength: smooth(params.right) },
    free,
  };
}
