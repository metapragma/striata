/**
 * The rules. A block has its own memory with the name `m`. In the block, `p = new(7)` makes one box in this
 * memory. The last line of the block is its result. At the end of the block, the result leaves and the box
 * is freed. A check reads the type of the result: a result with `m` in its type may not leave.
 */

/** What a calculation does. `x`: the input of a function. */
export type Body =
  | { readonly is: "x" }
  | { readonly is: "number"; readonly value: number }
  /** A read of the box: `*p`. */
  | { readonly is: "read" }
  | { readonly is: "sum"; readonly a: Body; readonly b: Body }
  /** `x > 0 ? yes : no` */
  | { readonly is: "choice"; readonly yes: Body; readonly no: Body }
  /** `q = p`, and then the rest. It copies the pointer, but it does not read the box. */
  | { readonly is: "hold"; readonly rest: Body };

/** The result of a block. A number is calculated in the block. */
export type Result =
  | { readonly is: "number"; readonly value: number }
  | { readonly is: "pointer" }
  | { readonly is: "function"; readonly body: Body };

const partsOf = (body: Body): readonly Body[] =>
  body.is === "sum"
    ? [body.a, body.b]
    : body.is === "choice"
      ? [body.yes, body.no]
      : body.is === "hold"
        ? [body.rest]
        : [];
/** Somewhere in the body is a read of the box. A call can take another way, so this is "may read". */
export const mayRead = (body: Body): boolean => body.is === "read" || partsOf(body).some(mayRead);
const hasPointer = (body: Body): boolean =>
  body.is === "read" || body.is === "hold" || partsOf(body).some(hasPointer);

/** The result has a real pointer to the box. */
export const isLinked = (result: Result): boolean =>
  result.is === "pointer" || (result.is === "function" && hasPointer(result.body));
/** The type of the result has the name of the memory in it. `effects`: the arrow says what a call may read. */
export const namesMemory = (result: Result, effects: boolean): boolean =>
  result.is === "pointer" || (result.is === "function" && effects && mayRead(result.body));

/** What a calculation gives. `box`: the value in the box. Null: it reads an empty box, and it goes wrong. */
export function run(body: Body, x: number, box: number | null): number | null {
  if (body.is === "x") {
    return x;
  }
  if (body.is === "number") {
    return body.value;
  }
  if (body.is === "read") {
    return box;
  }
  if (body.is === "sum") {
    const [a, b] = [run(body.a, x, box), run(body.b, x, box)];
    return a === null || b === null ? null : a + b;
  }
  return run(body.is === "hold" ? body.rest : x > 0 ? body.yes : body.no, x, box);
}
/** This call reads the box. */
export const doesRead = (body: Body, x: number): boolean =>
  body.is === "choice"
    ? doesRead(x > 0 ? body.yes : body.no, x)
    : body.is === "read" || partsOf(body).some((part) => doesRead(part, x));

export const IN_BOX = 7;
const X: Body = { is: "x" };
const READ: Body = { is: "read" };

/** What a line does. */
export type Act =
  | { readonly does: "opens" }
  | { readonly does: "makes" }
  /** The line gives a value. `reads`: it reads the box for this. */
  | { readonly does: "gives"; readonly result: Result; readonly reads: boolean }
  | { readonly does: "ends" }
  /** A use of the result after the block. `x`: the input of a function, or the number that is added. */
  | { readonly does: "uses"; readonly x: number };
export interface Line {
  readonly code: string;
  readonly act: Act;
}
export interface Program {
  /** The name of the result. */
  readonly name: string;
  readonly lines: readonly Line[];
}

/** The number that the block gives with `*p + 1`, or with a call of `f`. */
export const GIVEN: Result = { is: "number", value: IN_BOX + 1 };
const giving = (code: string, result: Result, reads = false): Line => ({
  code,
  act: { does: "gives", result, reads },
});
const programOf = (name: string, inner: readonly Line[], uses: readonly Line[]): Program => ({
  name,
  lines: [
    { code: `${name} = block m {`, act: { does: "opens" } },
    { code: `p = new(${IN_BOX})`, act: { does: "makes" } },
    ...inner,
    { code: "}", act: { does: "ends" } },
    ...uses,
  ],
});
const call = (x: number): Line => ({ code: `f(${x})`, act: { does: "uses", x } });
const functionOf = (code: string, body: Body, inputs: readonly number[]): Program =>
  programOf("f", [giving(code, { is: "function", body })], inputs.map(call));

export const NUMBER = programOf(
  "n",
  [giving("*p + 1", GIVEN, true)],
  [{ code: "n + 1", act: { does: "uses", x: 1 } }],
);
export const POINTER = programOf(
  "q",
  [giving("p", { is: "pointer" })],
  [{ code: "*q + 1", act: { does: "uses", x: 1 } }],
);
const SUM: Body = { is: "sum", a: X, b: READ };
export const READS = functionOf("x => x + *p", SUM, [1]);
export const MAY_READ = functionOf(
  "x => x > 0 ? x : *p",
  { is: "choice", yes: X, no: READ },
  [1, 0],
);
export const HOLDS = functionOf("x => { q = p; x }", { is: "hold", rest: X }, [1]);
/** The repair: the call is in the block. */
export const INSIDE = programOf(
  "n",
  [giving("f = x => x + *p", { is: "function", body: SUM }), giving("f(1)", GIVEN, true)],
  [{ code: "n + 1", act: { does: "uses", x: 1 } }],
);

/** The picture of a program after some of its lines. */
export interface State {
  readonly open: boolean;
  readonly box: "none" | "full" | "empty";
  readonly result: Result | null;
  readonly isOut: boolean;
  readonly isRefused: boolean;
}
const NOTHING: State = {
  open: false,
  box: "none",
  result: null,
  isOut: false,
  isRefused: false,
};
/** A line that comes after the end of a refused block does nothing: the program does not run. */
export function after(state: State, act: Act, effects: boolean): State {
  if (act.does === "opens") {
    return { ...state, open: true };
  }
  if (act.does === "makes") {
    return { ...state, box: "full" };
  }
  if (act.does === "gives") {
    return { ...state, result: act.result };
  }
  if (act.does === "ends" && state.result !== null) {
    return namesMemory(state.result, effects)
      ? { ...state, isRefused: true }
      : { ...state, isOut: true, open: false, box: "empty" };
  }
  return state;
}
/** The states before the first line and after each line. */
export function statesOf({ lines }: Program, effects: boolean): readonly State[] {
  let now = NOTHING;
  return [
    now,
    ...lines.map(({ act }) => {
      now = after(now, act, effects);
      return now;
    }),
  ];
}

/** How many lines run. If the check refuses the program, the lines after its block do not run. */
export function linesThatRun(program: Program, effects: boolean): number {
  const states = statesOf(program, effects);
  return states.at(-1)?.isRefused
    ? states.findIndex(({ isRefused }) => isRefused)
    : program.lines.length;
}

/** What a use of the result gives after the block. Null: it goes wrong. */
export function givesTo(result: Result, x: number, box: number | null): number | null {
  if (result.is === "number") {
    return result.value + x;
  }
  return result.is === "pointer" ? (box === null ? null : box + x) : run(result.body, x, box);
}
/** The call reads the box. Only a function comes here: a pointer never leaves the block. */
export const reachesBox = (result: Result, x: number): boolean =>
  result.is === "function" && doesRead(result.body, x);

/** The last step: what leaves the block. */
export const VALUES = [NUMBER, POINTER, READS, MAY_READ, HOLDS] as const;
export interface Outcome {
  readonly isRefused: boolean;
  /** For each use: what it gives. Empty if the check refuses the program. */
  readonly uses: readonly (number | null)[];
}
export function outcomeOf(program: Program, effects: boolean): Outcome {
  const { isRefused, result } = statesOf(program, effects).at(-1) ?? NOTHING;
  return {
    isRefused,
    uses:
      isRefused || result === null
        ? []
        : program.lines.flatMap(({ act }) =>
            act.does === "uses" ? [givesTo(result, act.x, null)] : [],
          ),
  };
}
