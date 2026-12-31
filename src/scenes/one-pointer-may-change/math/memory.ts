/**
 * The rules. A box in memory has a value. A pointer leads to a box, and it has a note: the type of the value
 * that the program finds there. A write through a pointer changes the box and the note of this pointer. It
 * changes no other note.
 */
export type Type = "number" | "text" | "empty";
export interface Value {
  readonly shows: string;
  readonly type: Type;
}
const numberOf = (shows: string): Value => ({ shows, type: "number" });
export const SEVEN = numberOf("7");
export const EIGHT = numberOf("8");
export const FIVE = numberOf("5");
export const CAT: Value = { shows: '"cat"', type: "text" };
export const EMPTY: Value = { shows: "empty", type: "empty" };

export const NAMES = ["p", "q", "r"] as const;
export interface Pointer {
  readonly name: string;
  /** The place of its box in the list of the boxes. */
  readonly to: number;
  readonly note: Type;
}
export interface Memory {
  readonly boxes: readonly Value[];
  readonly pointers: readonly Pointer[];
  /** More than one pointer can lead to the box, so its type is fixed. The rule looks at this, and the word above a note. */
  readonly shared: boolean;
}
export const NOTHING: Memory = { boxes: [], pointers: [], shared: false };

/** What a line does. `by`: the place of the pointer. */
export type Act =
  | { readonly does: "makes"; readonly value: Value }
  | { readonly does: "copies" }
  | { readonly does: "reads"; readonly by: number }
  | { readonly does: "writes"; readonly by: number; readonly value: Value }
  | { readonly does: "frees" }
  | { readonly does: "shares" };
export interface Line {
  readonly code: string;
  readonly act: Act;
}

/** The value that a line puts into the box of a pointer. To free a box is to make it empty. */
export const putBy = (act: Act): { readonly by: number; readonly value: Value } | null =>
  act.does === "writes" ? act : act.does === "frees" ? { by: 0, value: EMPTY } : null;

/** The memory after a line, if nothing stops the line. */
export function after(memory: Memory, act: Act): Memory {
  const { boxes, pointers } = memory;
  const name = NAMES[pointers.length] ?? "";
  const first = pointers[0];
  if (act.does === "makes") {
    return {
      ...memory,
      boxes: [...boxes, act.value],
      pointers: [...pointers, { name, to: boxes.length, note: act.value.type }],
    };
  }
  if (act.does === "copies" && first !== undefined) {
    return { ...memory, pointers: [...pointers, { ...first, name }] };
  }
  if (act.does === "shares") {
    return { ...memory, shared: true };
  }
  const put = putBy(act);
  return put === null
    ? memory
    : {
        ...memory,
        boxes: boxes.map((box, i) => (i === pointers[put.by]?.to ? put.value : box)),
        pointers: pointers.map((one, i) => (i === put.by ? { ...one, note: put.value.type } : one)),
      };
}

/** A note is false if its box has a value of another type. */
export const isFalse = ({ boxes }: Memory, { to, note }: Pointer): boolean =>
  boxes[to]?.type !== note;
export const falseIn = (memory: Memory): number =>
  memory.pointers.filter((one) => isFalse(memory, one)).length;

/** The rule. After `share`, the type is fixed. Before `share`, there can be no second pointer. */
export function isRefused({ boxes, pointers, shared }: Memory, act: Act): boolean {
  const put = putBy(act);
  if (put !== null) {
    return shared && boxes[pointers[put.by]?.to ?? -1]?.type !== put.value.type;
  }
  return act.does === "copies" && !shared;
}

export interface Program {
  /** The first line of a function. Null: the program is not in a function. */
  readonly header: string | null;
  readonly start: Memory;
  readonly lines: readonly Line[];
  /** The type system uses the rule. A line that it refuses does not run. */
  readonly hasRule: boolean;
}
/** The memory at the start and after each line. */
export function memoriesOf({ start, lines, hasRule }: Program): readonly Memory[] {
  let now = start;
  return [
    start,
    ...lines.map(({ act }) => {
      now = hasRule && isRefused(now, act) ? now : after(now, act);
      return now;
    }),
  ];
}

export const makes = (value: Value): Line => ({
  code: `p = new(${value.shows})`,
  act: { does: "makes", value },
});
export const COPY: Line = { code: "q = p", act: { does: "copies" } };
export const reads = (by: number): Line => ({
  code: `*${NAMES[by]} + 1`,
  act: { does: "reads", by },
});
export const writes = (by: number, value: Value): Line => ({
  code: `*${NAMES[by]} = ${value.shows}`,
  act: { does: "writes", by, value },
});

/** Two pointers, and nobody checks the types. The same line comes two times. */
export const TWO: Program = {
  header: null,
  start: NOTHING,
  lines: [makes(SEVEN), reads(0), COPY, writes(1, CAT), reads(0)],
  hasRule: false,
};
/** A function that gets two pointers. The two calls differ only in the memory. */
const inFunction = (start: Memory): Program => ({
  header: "f(p, q):",
  start,
  lines: [writes(1, CAT), reads(0)],
  hasRule: false,
});
const pointer = (i: number, to: number): Pointer => ({ name: NAMES[i] ?? "", to, note: "number" });
export const CALLS = {
  apart: inFunction({
    boxes: [SEVEN, FIVE],
    pointers: [pointer(0, 0), pointer(1, 1)],
    shared: true,
  }),
  same: inFunction({ boxes: [SEVEN], pointers: [pointer(0, 0), pointer(1, 0)], shared: true }),
} as const;
/** One pointer alone. */
export const ONE: Program = {
  header: null,
  start: NOTHING,
  lines: [
    makes(SEVEN),
    writes(0, CAT),
    writes(0, EIGHT),
    { code: "free(p)", act: { does: "frees" } },
  ],
  hasRule: true,
};
export const SHARED: Program = {
  header: null,
  start: NOTHING,
  lines: [
    makes(SEVEN),
    { code: "share(p)", act: { does: "shares" } },
    COPY,
    writes(1, EIGHT),
    writes(1, CAT),
  ],
  hasRule: true,
};

/** The last step: some pointers to one box, and a write through one of them. */
export const VALUES = [EIGHT, CAT] as const;
export const ownProgram = (count: number, by: number, value: Value): Program => ({
  header: null,
  start: {
    boxes: [SEVEN],
    pointers: NAMES.slice(0, count).map((_, i) => pointer(i, 0)),
    shared: count > 1,
  },
  lines: [writes(by, value)],
  hasRule: false,
});
