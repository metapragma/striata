/**
 * The rules. A function gets two coins, and each place of its result takes one of them. A line goes from
 * each name to each place that takes it. Such lines can make three moves, and a type system can forbid
 * each of them.
 */
export const NAMES = ["a", "b"] as const;
export type Name = (typeof NAMES)[number];
/** The name that each place of the result takes. */
export type Picks = readonly Name[];

/** Two lines cross, the line of a name stops before the result, or the line of a name forks. */
export const MOVES = ["cross", "stop", "fork"] as const;
export type Move = (typeof MOVES)[number];
export type Allowed = Readonly<Record<Move, boolean>>;

/** The moves in the lines of a function. `names`: the names that the function gets. */
export function movesOf(picks: Picks, names: readonly Name[] = NAMES): Allowed {
  const order = picks.map((name) => names.indexOf(name));
  return {
    cross: order.some((name, i) => order.slice(i + 1).some((later) => later < name)),
    stop: names.some((name) => !picks.includes(name)),
    fork: names.some((name) => picks.filter((one) => one === name).length > 1),
  };
}
export const listOf = (allowed: Allowed): readonly Move[] => MOVES.filter((move) => allowed[move]);

/** The numbers of places that a result can have in this scene. */
export const SIZES = [1, 2, 3] as const;
export type Size = (typeof SIZES)[number];
const rank = (picks: Picks): number => {
  const { cross, stop } = movesOf(picks);
  return 2 * Number(stop) + Number(cross);
};
/** All functions with this number of places. The ones with fewer moves come first. */
export function functionsOf(size: Size): readonly Picks[] {
  const all = Array.from({ length: size }).reduce<readonly Picks[]>(
    (rows) => rows.flatMap((row) => NAMES.map((name) => [...row, name])),
    [[]],
  );
  return all.toSorted((one, other) => rank(one) - rank(other));
}

/** A function stays if it needs no move that is forbidden. */
export const stays = (allowed: Allowed, picks: Picks): boolean =>
  listOf(movesOf(picks)).every((move) => allowed[move]);
export const countOf = (allowed: Allowed, size: Size): number =>
  functionsOf(size).filter((picks) => stays(allowed, picks)).length;

export const settingOf = (...moves: readonly Move[]): Allowed => ({
  cross: moves.includes("cross"),
  stop: moves.includes("stop"),
  fork: moves.includes("fork"),
});
/** The settings that have a common name. */
export const SYSTEMS = [
  { name: "ordinary", allowed: settingOf("cross", "stop", "fork") },
  { name: "affine", allowed: settingOf("cross", "stop") },
  { name: "relevant", allowed: settingOf("cross", "fork") },
  { name: "linear", allowed: settingOf("cross") },
  { name: "ordered", allowed: settingOf() },
] as const;
export type System = (typeof SYSTEMS)[number]["name"];
/** The name of a setting. Null: this setting has no common name. */
export const systemOf = (allowed: Allowed): System | null =>
  SYSTEMS.find((one) => MOVES.every((move) => one.allowed[move] === allowed[move]))?.name ?? null;

/** What a setting promises for each name. */
export function promiseOf({ cross, stop, fork }: Allowed): string {
  const uses = stop
    ? fork
      ? "any number of times"
      : "at most once"
    : fork
      ? "at least once"
      : "exactly once";
  return cross ? uses : `${uses}, in order`;
}

/** The result of a function as code. */
export const codeOf = (picks: Picks): string => `[${picks.join(", ")}]`;
