/**
 * What the picture shows at a moment, without any place: where the table is cut,
 * how far each look-up is, and what is bright. Both forms of the picture show the
 * same story.
 *
 * The scene cuts the table three times: at the id, at the base, and at the id
 * again. The parameters of a cut count on from one round to the next one.
 */
import { lightAt } from "../../../math/cut/lights";
import { type Cut, cutAt } from "../../../math/cut/rows";
import { joinAfterCutAt, type Pair, type PilotColumn, RULE, TABLE } from "../../../math/cut/table";
import { clamp, smooth, smoother, within } from "../../../math/motion";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type CutParams = {
  /** The number of the cut: see `ROUNDS`. */
  readonly round: number;
  /** The steps of a cut, three for each round: see `cutAt`. */
  readonly split: number;
  /** How many flights have looked for their pilots, seven for each round. */
  readonly looked: number;
  /** How far the copies of the pilots have come to the flights, one for each round. */
  readonly copied: number;
  /** From 0 to 1: the long rows become the one table again. Only after the first round. */
  readonly home: number;
  /** From 0 to 1: the column of the next cut goes to the cut. */
  readonly order: number;
  /** The number of what is bright: see `LIGHTS`. Between two numbers, the light changes. */
  readonly light: number;
  /** From 0 to 1: the note about the pilot with two flights. */
  readonly note: number;
  /** From 0 to 1: the number of the rows after the join. */
  readonly count: number;
  /** 1: the picture is away. */
  readonly away: number;
  /** The column at which the person cuts the table: its place in `CUTS`, from 1. 0: none. */
  readonly pick: number;
};

/** In each round, each row of the table looks for its pilots. */
export const LOOK_UPS = TABLE.length;
/** The columns at which the table is cut, one after the other. */
export const ROUNDS = ["id", "base", "id"] as const satisfies readonly PilotColumn[];
/** The columns at which a person can cut the table, in the order of the first picture. */
export const CUTS = ["name", "base", "id"] as const satisfies readonly PilotColumn[];

/** This flight looks for its pilot first after the cut at the base. */
export const ASKER = 1;

/** What is bright, for each pair of a pilot and a flight. A pilot is bright if one of its pairs is. */
interface Light {
  readonly pilots: (pair: Pair, all: readonly Pair[]) => boolean;
  /** A flight, and the copy of the pilot beside it. */
  readonly rows: (pair: Pair, all: readonly Pair[]) => boolean;
  readonly lines: (pair: Pair, all: readonly Pair[]) => boolean;
}

const yes = (): boolean => true;
const no = (): boolean => false;
/** The flight of the pair finds more than one pilot. */
export const isTwice = ({ flight }: Pair, all: readonly Pair[]): boolean =>
  all.filter((other) => other.flight === flight).length > 1;
/** The cut gives the table back, but no rule of the data says that it always does. */
export const isLuck = (column: PilotColumn): boolean =>
  column !== RULE && joinAfterCutAt(column).every(({ isTrue }) => isTrue);
const only = (is: Light["rows"]): Light => ({ pilots: is, rows: is, lines: is });

export const LIGHTS = {
  parts: { pilots: yes, rows: yes, lines: no },
  found: only(yes),
  note: only(({ pilot }) => pilot === 0),
  joined: { pilots: no, rows: yes, lines: no },
  again: { pilots: yes, rows: yes, lines: no },
  asks: { pilots: no, rows: ({ flight }) => flight === ASKER, lines: no },
  two: only(({ flight }) => flight === ASKER),
  many: only(isTwice),
  more: { pilots: no, rows: yes, lines: no },
  false: { pilots: no, rows: ({ isTrue }) => !isTrue, lines: no },
  // The parts do not say which rows of a flight with two pilots are true. The other rows are true for sure.
  unknown: { pilots: no, rows: isTwice, lines: no },
  end: only(yes),
} as const satisfies Record<string, Light>;

export type LightName = keyof typeof LIGHTS;
const LIGHT_LIST: readonly Light[] = Object.values(LIGHTS);

/** The number of a light, for the timeline. */
export const lightOf = (name: LightName): number => Object.keys(LIGHTS).indexOf(name);

export interface Found extends Pair {
  /** How far the line has come from the flight to the pilot. */
  readonly line: number;
  /** How far the copy of the pilot has come to the flight. This goes on evenly. */
  readonly copy: number;
  /** The light of the row, and of the line. */
  readonly row: number;
  readonly light: number;
}

export interface Story {
  readonly column: PilotColumn;
  readonly cut: Cut;
  /** How far the column at the cut has come to its place. Before, the id is there. */
  readonly order: number;
  /** One for each row after the join, in the order of the flights. */
  readonly pairs: readonly Found[];
  /** The light of each pilot. */
  readonly pilots: readonly number[];
  /** From 0 to 1: each flight makes room for all of its pilots. */
  readonly room: number;
  /** The strength of the names of the columns above the copies. */
  readonly heads: number;
  readonly home: number;
  readonly note: number;
  /** The strength of the note about a cut that is only good by luck. */
  readonly luck: number;
  readonly count: number;
  /** The strength of all parts of the picture. */
  readonly strength: number;
  /** The picture has places for a click. The page shows them only in a step that offers this control. */
  readonly free: boolean;
}

/** The part of the motion in which the flights make room, if a flight has more than one pilot. */
const ROOM = 0.22;
/** How many copies are on their way at the same time. */
const TOGETHER = 2;

export function storyOf(params: CutParams): Story {
  const picked = CUTS[params.pick - 1];
  const round = clamp(params.round, 0, ROUNDS.length - 1);
  const column = picked ?? ROUNDS[round] ?? "id";
  const all = joinAfterCutAt(column);
  const own = (value: number, each: number): number =>
    picked === undefined ? clamp(value - round * each, 0, each) : each;

  const looked = own(params.looked, LOOK_UPS);
  const copied = picked === undefined ? own(params.copied, 1) : 0;
  const more = all.length > TABLE.length;
  const room = more ? smoother(within(copied, 0, ROOM)) : 0;
  const flow = more ? within(copied, ROOM, 1) : copied;

  // After the cut at the base, the flight with the question is the first one.
  const line = [...TABLE.keys()];
  const queue = column === "base" ? [ASKER, ...line.filter((j) => j !== ASKER)] : line;
  const many = all.some((pair) => isTwice(pair, all));

  const between = lightAt(LIGHT_LIST, params.light);
  const lit = (kind: keyof Light, pair: Pair): number =>
    picked === undefined
      ? between((light) => light[kind](pair, all))
      : !many || isTwice(pair, all)
        ? 1
        : 0;

  const slots = all.length - 1 + TOGETHER;
  const pairs = all.map((pair, s): Found => {
    const turn = queue.indexOf(pair.flight);
    return {
      ...pair,
      line: smooth(within(looked, turn, turn + 1)),
      copy: within(flow, s / slots, (s + TOGETHER) / slots),
      row: lit("rows", pair),
      light: lit("lines", pair),
    };
  });
  const cut = cutAt(own(params.split, 3));
  return {
    column,
    cut,
    order: picked === undefined && column === "base" ? params.order : 1,
    pairs,
    pilots: [...new Set(all.map(({ pilot }) => pilot))]
      .sort((a, b) => a - b)
      .map((i) => Math.max(...all.filter(({ pilot }) => pilot === i).map((p) => lit("pilots", p)))),
    room,
    heads: smooth(within(copied, 0.8, 1)),
    home: round === 0 && picked === undefined ? params.home : 0,
    note: smooth(params.note),
    luck: picked !== undefined && isLuck(picked) ? 1 : 0,
    count: picked === undefined ? params.count : 1,
    strength: 1 - smooth(params.away),
    free: picked !== undefined || (round === ROUNDS.length - 1 && cut.apart >= 1),
  };
}
