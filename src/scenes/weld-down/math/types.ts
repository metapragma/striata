/**
 * Two types as graphs, and what follows if they must be equal.
 *
 * The left type is (X → Y) → Y. The right type is (a → b) → c. Each unknown type is one node, and
 * each use of it is a line to this node. If two functions are equal, then their inputs are equal,
 * and their results are equal.
 */

/** What can stand at a place of the right type: the unknown type Z, a known type, or a function from Z to Z. */
export type Choice = "Z" | "int" | "bool" | "function";
/** The three places of the right type: (a → b) → c. */
export type Slot = "a" | "b" | "c";
export type Right = Readonly<Record<Slot, Choice>>;
/** What a person can put at each place, in the order of the clicks. */
export const CHOICES: Readonly<Record<Slot, readonly Choice[]>> = {
  a: ["Z", "int", "bool"],
  b: ["Z", "int", "bool"],
  c: ["int", "bool", "Z", "function"],
};

/** The nodes, in the order that they have from left to right in the lowest row. */
export const TOPS = ["left top", "right top"] as const;
export const INPUTS = ["left input", "right input"] as const;
export const PARTS = ["X", "a", "Z", "Y", "b", "c"] as const;
export const NODES = [...TOPS, ...INPUTS, ...PARTS] as const;
export type NodeId = (typeof NODES)[number];
/** The nodes of the left type. All others belong to the right type. */
export const LEFT_NODES: readonly NodeId[] = ["left top", "left input", "X", "Y"];

export interface Node {
  /** The word on the node: a letter, the name of a known type, or the arrow of a function. */
  readonly word: string;
  /** The input and the result of a function. */
  readonly parts: readonly [input: NodeId, result: NodeId] | null;
}
export type Graph = ReadonlyMap<NodeId, Node>;

export const ARROW = "→";
const LETTERS: readonly NodeId[] = ["X", "Y", "Z"];

const holds = (id: NodeId, word: string = id): [NodeId, Node] => [id, { word, parts: null }];
const makes = (id: NodeId, input: NodeId, result: NodeId): [NodeId, Node] => [
  id,
  { word: ARROW, parts: [input, result] },
];

/** The two types. Z is a node only if the right type has it. */
export function graphOf(right: Right): Graph {
  const places = ["a", "b", "c"] as const;
  const nodeOf = (place: (typeof places)[number]): NodeId => (right[place] === "Z" ? "Z" : place);
  const own = places.flatMap((place): [NodeId, Node][] => {
    const choice = right[place];
    return choice === "Z"
      ? []
      : [choice === "function" ? makes(place, "Z", "Z") : holds(place, choice)];
  });
  const hasZ = places.some((place) => right[place] === "Z" || right[place] === "function");
  return new Map([
    makes("left top", "left input", "Y"),
    makes("left input", "X", "Y"),
    holds("X"),
    holds("Y"),
    makes("right top", "right input", nodeOf("c")),
    makes("right input", nodeOf("a"), nodeOf("b")),
    ...(hasZ ? [holds("Z")] : []),
    ...own,
  ]);
}

export type Equation = readonly [left: NodeId, right: NodeId];
export type Block = readonly NodeId[];

const blockOf = (blocks: readonly Block[], id: NodeId): Block =>
  blocks.find((block) => block.includes(id)) ?? [id];

export interface Joined {
  /** The equations, in the order in which they were used. */
  readonly equations: readonly Equation[];
  /** The blocks of equal nodes, before the first equation and after each one. */
  readonly stages: readonly (readonly Block[])[];
}

/**
 * Starts with one equation, and uses all equations that follow. `next` says which of the open
 * equations comes next: the last one if there is no other rule, so an input comes with all of its
 * parts before the result.
 */
export function join(
  graph: Graph,
  first: Equation = TOPS,
  next: (count: number) => number = (count) => count - 1,
): Joined {
  let blocks: readonly Block[] = [...graph.keys()].map((id) => [id]);
  const equations: Equation[] = [];
  const stages = [blocks];
  const open: Equation[] = [first];
  while (open.length > 0) {
    const [equation] = open.splice(next(open.length), 1);
    if (equation === undefined) {
      throw new Error("There is no such equation.");
    }
    const [one, other] = [blockOf(blocks, equation[0]), blockOf(blocks, equation[1])];
    if (one !== other) {
      // Each block has at most one function that counts: the others are already equal to it.
      const [f, g] = [one, other].map((block) =>
        block.map((id) => graph.get(id)?.parts).find((parts) => parts),
      );
      if (f && g) {
        open.push([f[1], g[1]], [f[0], g[0]]);
      }
      const both = NODES.filter((id) => one.includes(id) || other.includes(id));
      blocks = [...blocks.filter((block) => block !== one && block !== other), both];
    }
    equations.push(equation);
    stages.push(blocks);
  }
  return { equations, stages };
}

export type Result =
  /** What each letter is: a known type, or null if each type fits. */
  | { readonly kind: "fits"; readonly types: Readonly<Record<"X" | "Y" | "Z", string | null>> }
  /** Two known types that are not the same are in one block. */
  | { readonly kind: "conflict"; readonly block: Block; readonly words: readonly [string, string] }
  /** A type is a part of itself. */
  | { readonly kind: "ring"; readonly block: Block };

const knownIn = (graph: Graph, block: Block): readonly string[] => [
  ...new Set(block.filter((id) => !LETTERS.includes(id)).map((id) => graph.get(id)?.word ?? id)),
];

/** The blocks that a person comes to from this block, in one step down or in many. */
function below(graph: Graph, blocks: readonly Block[], from: Block): ReadonlySet<Block> {
  const seen = new Set<Block>();
  const visit = (block: Block): void => {
    for (const part of block.flatMap((id) => graph.get(id)?.parts ?? [])) {
      const next = blockOf(blocks, part);
      if (!seen.has(next)) {
        seen.add(next);
        visit(next);
      }
    }
  };
  visit(from);
  return seen;
}

export function resultOf(graph: Graph, blocks: readonly Block[]): Result {
  for (const block of blocks) {
    const [one, other] = knownIn(graph, block);
    if (one !== undefined && other !== undefined) {
      return { kind: "conflict", block, words: [one, other] };
    }
  }
  const ring = blocks.find((block) => below(graph, blocks, block).has(block));
  if (ring !== undefined) {
    return { kind: "ring", block: ring };
  }
  const typeOf = (letter: NodeId): string | null =>
    knownIn(graph, blockOf(blocks, letter))[0] ?? null;
  return { kind: "fits", types: { X: typeOf("X"), Y: typeOf("Y"), Z: typeOf("Z") } };
}
