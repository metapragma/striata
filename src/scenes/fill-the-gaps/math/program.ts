/**
 * Two functions read one record. Each of them has a type for this record, and the two types must be equal.
 *
 *     nextId = (x) => x.id + 1
 *     loud   = (x) => x.city.toUpperCase()
 *     pair   = (x) => [nextId(x), loud(x)]
 *
 * A type names some fields. If it has a rest, the rest stands for all other fields. If it has no rest, all
 * other fields are absent.
 */

/** The rows of the picture. "others" stands for all names that no type can name here. */
export const ROWS = ["id", "others", "city"] as const;
export type Row = (typeof ROWS)[number];
/** The fields that a type can name. */
export const FIELDS = ["id", "city"] as const;
export type Field = (typeof FIELDS)[number];
export type Known = "int" | "text";
export const TYPES: Readonly<Record<Field, Known>> = { id: "int", city: "text" };

/** A record type: the fields that it names, and if it has a rest. */
export type RecordType = Readonly<Record<Field | "rest", boolean>>;
export const SIDES = ["left", "right"] as const;
export type Side = (typeof SIDES)[number];
export type Both<Value> = Readonly<Record<Side, Value>>;

/** The types that `nextId` and `loud` ask for. */
export const FIRST: Both<RecordType> = {
  left: { id: true, city: false, rest: true },
  right: { id: false, city: true, rest: true },
};
/** The same, but `nextId` allows no other fields. */
export const CLOSED: Both<RecordType> = { ...FIRST, left: { ...FIRST.left, rest: false } };

/**
 * What a row of a type has at the end. "own": the type names this field. "given": the rest holds it, because the
 * other type names it. "shared": no type names it, and it is in the new rest of both types. "absent": the rest
 * holds no such field, or there is no rest. "clash": the other type names it, but here it is absent.
 */
export type Entry = "own" | "given" | "shared" | "absent" | "clash";

export interface Equal {
  readonly entries: Both<Readonly<Record<Row, Entry>>>;
  /** The rows in which the two types cannot be equal. */
  readonly clashes: readonly Row[];
  /** Both types get one new rest for the fields that no type names. */
  readonly isOpen: boolean;
}

export const other = (side: Side): Side => (side === "left" ? "right" : "left");
const names = (type: RecordType, row: Row): boolean => row !== "others" && type[row];

/** Makes two types equal: each rest takes the fields that only the other type names. */
export function fill(types: Both<RecordType>): Equal {
  const isOpen = types.left.rest && types.right.rest;
  const entryOf = (side: Side, row: Row): Entry => {
    if (names(types[side], row)) {
      return "own";
    }
    if (names(types[other(side)], row)) {
      return types[side].rest ? "given" : "clash";
    }
    return isOpen ? "shared" : "absent";
  };
  const entriesOf = (side: Side): Readonly<Record<Row, Entry>> => ({
    id: entryOf(side, "id"),
    others: entryOf(side, "others"),
    city: entryOf(side, "city"),
  });
  const entries = { left: entriesOf("left"), right: entriesOf("right") };
  return {
    entries,
    clashes: ROWS.filter((row) => SIDES.some((side) => entries[side][row] === "clash")),
    isOpen,
  };
}

/** The rows that a type does not name. Its rest stands for them, or all of them are absent. */
export const unnamed = (type: RecordType): readonly Row[] =>
  ROWS.filter((row) => !names(type, row));

/** A type as text, with its rest as in the code of a record. */
export function textOf(type: RecordType, rest: string): string {
  const parts = [
    ...FIELDS.filter((field) => type[field]).map((field) => `${field}: ${TYPES[field]}`),
    ...(type.rest ? [`...${rest}`] : []),
  ];
  return `{ ${parts.join(", ")} }`;
}

/** What the rest of a type holds if the two types are equal: the fields that only the other type names. */
export function restOf(types: Both<RecordType>, side: Side): RecordType {
  const { entries, isOpen } = fill(types);
  return {
    id: entries[side].id === "given",
    city: entries[side].city === "given",
    rest: isOpen,
  };
}

/** The one type that two equal types become. */
export const joinedType = (types: Both<RecordType>): RecordType => ({
  id: types.left.id || types.right.id,
  city: types.left.city || types.right.city,
  rest: fill(types).isOpen,
});
