/** The places of the nodes and of the lines, before the first equation and after each one. */
import type { Place } from "../../../math/drawing";
import { mixAll, smooth, within } from "../../../math/motion";
import type { Form } from "./form";
import {
  type Block,
  type Graph,
  graphOf,
  INPUTS,
  type Joined,
  join,
  type NodeId,
  PARTS,
  type Right,
  TOPS,
} from "./types";

/** The two types of the picture, and all that follows from the first equation. */
export interface Case extends Joined {
  readonly right: Right;
  readonly graph: Graph;
}
export function caseOf(right: Right): Case {
  const graph = graphOf(right);
  return { right, graph, ...join(graph) };
}

type Spots = ReadonlyMap<NodeId, Place>;

const wordOf = (graph: Graph, id: NodeId): string => graph.get(id)?.word ?? "";
export function widthOf({ tile }: Form, graph: Graph, id: NodeId): number {
  const word = wordOf(graph, id);
  return word === "int" ? tile.int : word === "bool" ? tile.bool : tile.letter;
}

const average = (numbers: readonly number[]): number =>
  numbers.reduce((sum, number) => sum + number, 0) / numbers.length;

/** Each type alone. An unknown type stands below the middle of all functions that use it. */
function atHome(form: Form, { graph, right }: Case): Spots {
  const { rows, home } = form;
  const spots = new Map<NodeId, Place>();
  for (const [side, { x, input }] of [
    ["left", home.left],
    ["right", home.right],
  ] as const) {
    spots.set(`${side} top`, [x, rows.top]);
    spots.set(`${side} input`, [x + input, rows.input]);
  }
  spots.set("X", [home.left.x + home.left.first, rows.part]);
  spots.set("Y", [home.left.x + home.left.second, rows.part]);
  const at = home.right;
  if (graph.has("Z")) {
    const inputs = [
      ...(right.a === "Z" ? [at.first] : []),
      ...(right.b === "Z" ? [at.second] : []),
    ];
    const uses = [
      ...(inputs.length === 2 ? [at.shared] : inputs),
      ...(right.c === "Z" || right.c === "function" ? [at.result] : []),
    ];
    spots.set("Z", [at.x + average(uses), rows.part]);
  }
  for (const [place, x, y] of [
    ["a", at.first, rows.part],
    ["b", at.second, rows.part],
    ["c", at.result, rows.input],
  ] as const) {
    if (graph.has(place)) {
      spots.set(place, [at.x + x, y]);
    }
  }
  return spots;
}

/** Tiles side by side, with the middle of the row at `x`. Two tiles of one block almost touch. */
function inRow(form: Form, graph: Graph, blocks: readonly Block[], x: number, y: number): Spots {
  const places: [NodeId, number][] = [];
  let left = 0;
  for (const block of blocks) {
    for (const [i, id] of block.entries()) {
      const width = widthOf(form, graph, id);
      left += i === 0 ? 0 : form.seam;
      places.push([id, left + width / 2]);
      left += width;
    }
    left += form.gap;
  }
  const half = (left - form.gap) / 2;
  // A wide row goes to the left, so that there is room beside it.
  const middle = Math.min(x, form.end - half);
  return new Map(places.map(([id, at]) => [id, [middle + at - half, y]]));
}

/** After the first equation, the parts that belong together lie side by side. */
function spotsOf(form: Form, one: Case, stage: number): Spots {
  if (stage === 0) {
    return atHome(form, one);
  }
  const blocks = one.stages[stage] ?? [];
  const { graph } = one;
  const { rows } = form;
  const ordered = (ids: readonly NodeId[]): readonly Block[] =>
    ids.flatMap((id) =>
      blocks.filter((block) => block.find((other) => ids.includes(other)) === id),
    );
  return new Map([
    ...inRow(form, graph, ordered(TOPS), 0, rows.top),
    ...inRow(form, graph, ordered(INPUTS), form.inputs, rows.input),
    ...inRow(form, graph, ordered(PARTS), form.parts, rows.part),
  ]);
}

/** A line from a function to its input or to its result. */
export interface Way {
  readonly from: Place;
  readonly to: Place;
}
export interface Layout {
  readonly spots: Readonly<Partial<Record<NodeId, Place>>>;
  /** The lines of the two types. The name has the function, and "input" or "result". */
  readonly ways: Readonly<Record<string, Way>>;
}

/** The equations 1 to 4 come from two functions that are equal: from the tops, or from the inputs. */
const CAUSES = [
  { equation: 1, functions: TOPS, cause: 0, part: "input" },
  { equation: 2, functions: INPUTS, cause: 1, part: "input" },
  { equation: 3, functions: INPUTS, cause: 1, part: "result" },
  { equation: 4, functions: TOPS, cause: 0, part: "result" },
] as const;

const middle = (a: Place, b: Place): Place => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/** `stage`: how many equations the picture has used. */
export function layoutOf(form: Form, one: Case, stage: number): Layout {
  const spots = spotsOf(form, one, stage);
  const placeOf = (id: NodeId): Place => spots.get(id) ?? [0, 0];
  const half = form.tile.height / 2;
  const ways = CAUSES.flatMap(({ equation, functions, cause, part }) => {
    const pair = one.equations[equation] ?? TOPS;
    const way = part === "input" ? -1 : 1;
    const starts = functions.map(placeOf);
    const ends = pair.map(placeOf);
    // Two functions in one block have one line for their input, and one for their result.
    const start = (at: Place): Place => {
      const [left = at, right = at] = starts;
      return stage > cause
        ? [
            middle(left, right)[0] + way * ((right[0] - left[0]) / 2 + form.port),
            at[1] + half + form.pad,
          ]
        : [at[0] + way * form.port, at[1] + half];
    };
    const end = (at: Place): Place => {
      const [left = at, right = at] = ends;
      return stage > equation
        ? [middle(left, right)[0], at[1] - half - form.pad]
        : [at[0], at[1] - half];
    };
    return functions.map((id, i): [string, Way] => [
      `${id} ${part}`,
      { from: start(starts[i] ?? [0, 0]), to: end(ends[i] ?? [0, 0]) },
    ]);
  });
  return { spots: Object.fromEntries(spots), ways: Object.fromEntries(ways) };
}

/** The line of the right type that ends at the right side of each equation. */
const LINE_TO = [
  "",
  "right top input",
  "right input input",
  "right input result",
  "right top result",
];

/** How the two types leave each other: first the blocks open, and then each type goes home. */
export const opening = (apart: number): number => smooth(within(apart, 0, 0.4));
export const goingHome = (apart: number): number => smooth(within(apart, 0.4, 1));

/**
 * The places at a moment. `joined`: how many equations the picture has used, also a part of one.
 * `apart`: 1 if the two types are at their first places again. Between the first places and the
 * tops that join, Z passes another tile of its row, so it goes below it.
 */
export function placesAt(
  form: Form,
  one: Case,
  { joined, apart }: { readonly joined: number; readonly apart: number },
): Layout {
  const before = Math.floor(joined);
  const k = smooth(joined - before);
  const now = mixAll(layoutOf(form, one, before), layoutOf(form, one, Math.ceil(joined)), k);
  const { spots, ways } = mixAll(
    mixAll(now, layoutOf(form, one, 1), opening(apart)),
    layoutOf(form, one, 0),
    goingHome(apart),
  );
  const way = joined < 1 ? k : 1 - goingHome(apart);
  const deep = form.dive * smooth(within(way, 0, 0.35)) * (1 - smooth(within(way, 0.88, 1)));
  if (spots.Z === undefined || deep === 0) {
    return { spots, ways };
  }
  const lower = ([x, y]: Place): Place => [x, y + deep];
  const toZ = LINE_TO.filter((_, i) => one.equations[i]?.[1] === "Z");
  return {
    spots: { ...spots, Z: lower(spots.Z) },
    ways: Object.fromEntries(
      Object.entries(ways).map(([key, way]): [string, Way] => [
        key,
        toZ.includes(key) ? { ...way, to: lower(way.to) } : way,
      ]),
    ),
  };
}
