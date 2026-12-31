/**
 * The shots of the scene, in order. A shot is the state of the picture at a moment of rest, in the words of the
 * idea. The words on the tiles are not in the shots: the modules and the function give them.
 */
import { filmWith, shotsFrom } from "../../../math/film";
import type { FunctionNumber, ModuleNumber, Values } from "./modules";

/** The two halves of a module and of a function. */
export type Half = "type" | "value";
export const HALVES = ["type", "value"] as const satisfies readonly Half[];

/** The short texts below the picture, each in two parts. */
export const NOTES = {
  module: ["A module is a package of code. This one", "holds one type and one value of it."],
  down: ["Another function can have a line down:", "a value may use a type."],
  compiler: ["The compiler checks the code here.", "It cannot check the file."],
  erased: ["TypeScript checks the types.", "Then it removes them, and the values run."],
  open: ["The program can start again tomorrow,", "with another file."],
  late: ["Now the type, too, is known", "only in the run."],
  refused: ["Standard ML and Rust do. TypeScript", "can say: one of the two types."],
  dependent: ["That is a dependent type. Then the compiler", "must also calculate with values."],
  columns: ["Many databases must know the columns", "before they read the rows."],
  names: ["This is so in PostgreSQL and SQL Server.", "DuckDB can read the rows first."],
  own: ["Click the file, a module, or “as text”.", "Click a module again to change its value."],
} as const satisfies Record<string, readonly string[]>;
export type NoteId = keyof typeof NOTES;

/** A thing that can be bright. "lanes": the lines in the two halves. "way": the line that goes up from the file. */
export type Thing =
  | "own type"
  | "own value"
  | "other type"
  | "other value"
  | "new type"
  | "new value"
  | "file"
  | "lanes"
  | "way"
  | "size"
  | "rows"
  | "heads";

export interface Shot {
  /** The module that goes in. `null`: nobody knows it yet. */
  readonly module: ModuleNumber | null;
  /** The value of each module. `known`: everybody can see it before the run. */
  readonly values: Values;
  readonly known: boolean;
  readonly fn: FunctionNumber;
  /** The words of the module that is alone, or that stands at the right. */
  readonly own: ModuleNumber;
  /** Both modules are there, and one of them goes in. */
  readonly both: boolean;
  /** The function, and which of its halves have worked. */
  readonly box: boolean;
  readonly done: readonly Half[];
  /** The scene asks for the result. So its places are empty. */
  readonly asks: boolean;
  /**
   * What the file says: the value, or which module goes in. Then a line goes up from it to the types. "apart": it
   * is there, but nobody reads it.
   */
  readonly file: "no" | "apart" | "value" | "module";
  /** A language refuses the line that goes up. So this line is weak. */
  readonly refuses: boolean;
  readonly cut: boolean;
  /** The run has picked the module. So the upper half, too, works only in the run. */
  readonly late: boolean;
  /** Only this half works now. The other one is quiet. */
  readonly works: Half | null;
  readonly bright: readonly Thing[];
  /** The type of the result is the answer. */
  readonly answer: boolean;
  /** On the way to this shot, a tile goes through these halves of the function. */
  readonly runs: readonly Half[];
  /** The table with its columns and rows. Then the modules are gone. */
  readonly table: "no" | "rows" | "pivot" | "names";
  readonly note: NoteId | null;
  /** The person changes the picture. */
  readonly free: boolean;
}

const FIRST: Values = [0, 0];

const START: Shot = {
  module: 0,
  values: FIRST,
  known: true,
  fn: 0,
  own: 0,
  both: false,
  box: false,
  done: [],
  asks: false,
  file: "no",
  refuses: false,
  cut: false,
  late: false,
  works: null,
  bright: ["own type", "own value"],
  answer: false,
  runs: [],
  table: "no",
  note: null,
  free: false,
};
/** These parts are there for one shot only. */
const ONCE = {
  refuses: false,
  late: false,
  works: null,
  bright: [],
  answer: false,
  runs: [],
  note: null,
} as const;

const SHOTS = shotsFrom<Shot>(START, ONCE, [
  ["module", { bright: ["own type", "own value"], note: "module" }],
  ["box", { box: true, bright: ["own type", "own value"] }],
  ["type", { done: ["type"], runs: ["type"], bright: ["own type", "new type"] }],
  ["value", { done: HALVES, runs: ["value"], bright: ["own value", "new value"] }],

  ["9", { values: [1, 0], runs: ["value"], bright: ["own value", "new value"] }],
  [
    "text",
    {
      module: 1,
      own: 1,
      runs: HALVES,
      bright: ["own type", "own value", "new type", "new value"],
    },
  ],
  ["rule", { bright: ["lanes"], note: "down" }],

  ["file", { known: false, file: "value", bright: ["file"] }],
  ["known", { bright: ["own type", "new type"], answer: true }],
  ["cut", { cut: true }],
  ["compiler", { works: "type", bright: ["own type", "new type"], note: "compiler" }],
  [
    "program",
    {
      known: true,
      works: "value",
      runs: ["value"],
      bright: ["file", "own value", "new value"],
      note: "erased",
    },
  ],

  [
    "module from file",
    { module: null, known: false, both: true, asks: true, file: "module", bright: ["file"] },
  ],
  ["open", { bright: ["file"], note: "open" }],
  ["not known", { asks: false, bright: ["file"], note: "open" }],
  [
    "int run",
    {
      module: 0,
      known: true,
      late: true,
      runs: HALVES,
      bright: ["other type", "other value", "new type", "new value"],
      note: "late",
    },
  ],
  [
    "text run",
    {
      module: 1,
      known: true,
      late: true,
      runs: HALVES,
      bright: ["own type", "own value", "new type", "new value"],
      note: "late",
    },
  ],
  ["up", { module: null, known: false, bright: ["file", "way"] }],
  ["no answer", { works: "type", bright: ["way"] }],
  ["refused", { refuses: true, note: "refused" }],
  ["dependent", { bright: ["way"], note: "dependent" }],

  ["table", { cut: false, table: "rows", bright: ["size", "rows"], note: "columns" }],
  ["pivot", { table: "pivot", bright: ["rows", "heads"], note: "columns" }],
  ["names", { table: "names", bright: ["heads"], note: "names" }],

  ["back", { cut: true, table: "no", note: "own" }],
  ["try", { note: "own", free: true }],
]);

/** Two shots, and the way between them. At a moment of rest, both are the same, and `k` is 0. */
export interface Moment {
  readonly before: Shot;
  readonly after: Shot;
  readonly k: number;
}
export const FILM = filmWith<Shot, Moment>(SHOTS, (before, after, k) => ({ before, after, k }));

/** What the person has: which module goes in, the value of each module, and the function. */
export interface Own {
  /** `null`: the file picks the module. */
  readonly module: ModuleNumber | null;
  readonly values: Values;
  readonly fn: FunctionNumber;
}

/** The shot for the choice of the person. */
export const shotFor = (shot: Shot, { module, values, fn }: Own): Shot => ({
  ...shot,
  module,
  values,
  fn,
  known: true,
  file: module === null ? "module" : "apart",
  bright:
    module === null
      ? ["file"]
      : module === shot.own
        ? ["own type", "own value", "new value"]
        : ["other type", "other value", "new value"],
  answer: true,
});
