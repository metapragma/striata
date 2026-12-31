/** The two tables of the scene. The right one is the table `flies` of the scene "Join: look it up". */

export interface Skill {
  readonly language: string;
  /** The id of the pilot who speaks it. */
  readonly id: number;
}

export interface Flight {
  /** The id of its pilot. */
  readonly id: number;
  readonly code: string;
  readonly day: string;
}

/** Sorted by the id. The scene starts with another order. */
export const SPEAKS: readonly Skill[] = [
  { language: "Dutch", id: 10 },
  { language: "Greek", id: 20 },
  { language: "Irish", id: 30 },
  { language: "Czech", id: 50 },
  { language: "Dutch", id: 50 },
  { language: "Polish", id: 60 },
];

export const FLIES: readonly Flight[] = [
  { id: 10, code: "OS1", day: "Mon" },
  { id: 10, code: "OS2", day: "Fri" },
  { id: 20, code: "LM7", day: "Mon" },
  { id: 40, code: "OS1", day: "Fri" },
  { id: 50, code: "KV3", day: "Tue" },
  { id: 50, code: "KV4", day: "Fri" },
];

/** The order of the rows at the start: the first number is the row that stands first. */
export const FIRST_ORDER = {
  left: [5, 3, 2, 4, 0, 1],
  right: [0, 2, 1, 4, 3, 5],
} as const;

export type Side = "left" | "right";
export const SIDES: readonly Side[] = ["left", "right"];

/** The keys of the rows in the picture. */
export const leftKey = (i: number): string => `language ${i}`;
export const rightKey = (j: number): string => `flight ${j}`;
export const KEYS: Readonly<Record<Side, readonly string[]>> = {
  left: SPEAKS.map((_, i) => leftKey(i)),
  right: FLIES.map((_, j) => rightKey(j)),
};

export const IDS: Readonly<Record<Side, readonly number[]>> = {
  left: SPEAKS.map(({ id }) => id),
  right: FLIES.map(({ id }) => id),
};
