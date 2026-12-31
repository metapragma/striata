/**
 * The shots of the scene, in order. A shot is the state of the picture at a moment
 * of rest. The timeline goes from shot to shot. The time of the disk is not in a shot:
 * the timeline has its own number for it.
 */
import { filmOf, forAll, lit } from "../../../math/film";
import { ARRIVALS, COUNT, type Gaps, LOADS } from "./queue";

/** The requests, from 1 on. */
export const REQUESTS = Array.from({ length: COUNT }, (_, i) => i + 1);
type Lights = Readonly<Record<number, number>>;

/** All shots have the same parts, so a picture between two shots is a mix of their numbers. */
export interface Shot {
  readonly arrivals: readonly number[];
  /** The disk is busy for so many percent of the time. */
  readonly load: number;
  /** 1: the scene talks about this request. */
  readonly bright: Lights;
  /** 1: the free place before this request has its name. */
  readonly free: Lights;
  /** 1: the number for all requests together is there. */
  readonly waiting: number;
  /** 1: the load has its name above the disk. */
  readonly named: number;
  /** 0: the time of the disk is there. 1: the bars for many requests are there. */
  readonly many: number;
  /** For each load: 1 if its bar is there. */
  readonly bars: Lights;
}

/** A moment of rest, in the words of the idea. */
interface Moment {
  readonly gaps?: Gaps;
  readonly load?: number;
  /** The scene talks only about these requests. */
  readonly only?: readonly number[];
  readonly free?: number;
  readonly waiting?: boolean;
  readonly named?: boolean;
  readonly bars?: number;
}

const shotFor = ({
  gaps = "uneven",
  load = 50,
  only = REQUESTS,
  free,
  waiting = false,
  named = true,
  bars,
}: Moment): Shot => ({
  arrivals: ARRIVALS[gaps],
  load,
  bright: lit(REQUESTS, only),
  free: lit(REQUESTS, free === undefined ? [] : [free]),
  waiting: waiting ? 1 : 0,
  named: named ? 1 : 0,
  many: bars === undefined ? 0 : 1,
  bars: forAll(LOADS, (one) => (LOADS.indexOf(one) < (bars ?? 0) ? 1 : 0)),
});

/** The four requests that come after the free time from 45 to 70 ms. */
export const RUSH = [5, 6, 7, 8] as const;
const [FIRST, , , LAST] = RUSH;

const MOMENTS: readonly (readonly [name: string, moment: Moment])[] = [
  ["start", { gaps: "even", named: false }],
  ["half", { gaps: "even" }],
  ["nobody waits", { gaps: "even", waiting: true }],
  ["back", { gaps: "even" }],
  ["uneven", {}],
  ["free", { free: FIRST }],
  ["a rush", { free: FIRST, only: RUSH }],
  ["the last one", { free: FIRST, only: [LAST] }],
  ["all of them", { free: FIRST }],
  ["all together", { waiting: true }],
  ["70 percent", { load: 70, waiting: true }],
  ["90 percent", { load: 90, waiting: true }],
  ["even again", { gaps: "even", load: 90, waiting: true }],
  ["uneven again", { load: 90, waiting: true }],
  ["many", { load: 90, bars: 1 }],
  ["many, 80", { load: 90, bars: 2 }],
  ["many, 90", { load: 90, bars: 3 }],
  ["many, 95", { load: 90, bars: 4 }],
];

/** Where the person starts. */
export const START = { gaps: "uneven", load: 50 } as const;
export const OWN_LOADS = { min: 50, max: 95, step: 5 } as const;

/** The picture when the person has a load and gaps. */
export const ownShot = (gaps: Gaps, load: number): Shot => shotFor({ gaps, load, waiting: true });

export const FILM = filmOf([
  ...MOMENTS.map(([name, moment]) => [name, shotFor(moment)] as const),
  ["own", ownShot(START.gaps, START.load)] as const,
]);
/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;
