import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { real } from "../test/arbitraries";
import {
  and,
  attribute,
  attributesOf,
  type Comparison,
  type Condition,
  compare,
  constant,
  holds,
  join,
  not,
  or,
  product,
  project,
  type Relation,
  relation,
  sameRelation,
  sameTuple,
  select,
  type Term,
  type Tuple,
  type Value,
} from "./relation";

// Generators. The pools are small, so that equal values, equal tuples and
// shared attribute names really occur.

/** The values of a column. A mixed column has numbers and texts. */
type Kind = "number" | "text" | "mixed";

interface Column {
  readonly name: string;
  readonly kind: Kind;
}

/** A random relation, with the kinds of its columns. */
interface Table {
  readonly columns: readonly Column[];
  /** The tuples before relation() removes the duplicates. */
  readonly rows: readonly Tuple[];
  readonly relation: Relation;
}

const NAMES = ["id", "name", "base", "day", "code"] as const;
const KINDS = ["number", "text", "mixed"] as const;
const ORDER = ["<", "≤", ">", "≥"] as const;
const COMPARISONS = ["=", "≠", ...ORDER] as const;

/** The names of the two relations of a product. */
const RS = ["r", "s"] as const;

/** A value that no pool has. */
const OTHER = "other";

const number = fc.integer({ min: 0, max: 3 });
const text = fc.constantFrom("a", "b", "ab", "1");
/** 1 and "1" are different values. A mixed column has both. */
const mixed = fc.constantFrom<Value>(1, 2, "1", "2");
const VALUES: Readonly<Record<Kind, fc.Arbitrary<Value>>> = { number, text, mixed };
const kind = fc.constantFrom(...KINDS);

/** Columns with different names from the pool. */
function columnsFrom(
  names: readonly string[],
  minLength: number,
  maxLength: number,
): fc.Arbitrary<Column[]> {
  return fc.uniqueArray(fc.record({ name: fc.constantFrom(...names), kind }), {
    minLength,
    maxLength,
    selector: (column) => column.name,
  });
}

/** A relation with these columns and with up to 6 tuples. */
function tableOf(columns: fc.Arbitrary<readonly Column[]>, minRows = 0): fc.Arbitrary<Table> {
  return columns.chain((list) =>
    fc
      .array(fc.tuple(...list.map((column) => VALUES[column.kind])), {
        minLength: minRows,
        maxLength: 6,
      })
      .map((rows): Table => ({ columns: list, rows, relation: relation(namesOf(list), rows) })),
  );
}

const table = tableOf(columnsFrom(NAMES, 1, 4));

/** A table with at least one tuple. */
const filledTable = tableOf(columnsFrom(NAMES, 1, 4), 1);

/**
 * A table with at least one tuple. All its columns have numbers, or all have
 * texts. So an order comparison of two of its attributes cannot throw.
 */
const oneKindTable = tableOf(
  fc
    .tuple(fc.constantFrom<Kind>("number", "text"), columnsFrom(NAMES, 1, 4))
    .map(([one, list]) => list.map((column): Column => ({ name: column.name, kind: one }))),
  1,
);

/** A table with a column "own". No other table has a column with this name. */
const tableWithOwn = tableOf(
  fc.tuple(columnsFrom(NAMES, 0, 3), kind, fc.nat({ max: 3 })).map(([others, ownKind, place]) => {
    const columns = [...others];
    columns.splice(place % (others.length + 1), 0, { name: "own", kind: ownKind });
    return columns;
  }),
);

/** A term and the kind of its values. A constant is a number or a text, never mixed. */
interface TypedTerm {
  readonly term: Term;
  readonly kind: Kind;
}

function typedConstant(value: Value): TypedTerm {
  return { term: constant(value), kind: typeof value === "number" ? "number" : "text" };
}

/** An attribute of the columns or a constant. Four of five terms are attributes. */
function termOver(columns: readonly Column[]): fc.Arbitrary<TypedTerm> {
  const anyConstant = fc.oneof(number, text, mixed).map(typedConstant);
  const attributes = columns.map(
    (column): TypedTerm => ({ term: attribute(column.name), kind: column.kind }),
  );
  return attributes.length === 0
    ? anyConstant
    : fc.oneof(
        { weight: 4, arbitrary: fc.constantFrom(...attributes) },
        { weight: 1, arbitrary: anyConstant },
      );
}

/**
 * A comparison that cannot throw: an order comparison has two numbers or two
 * texts. Only = and ≠ compare values of different kinds.
 *
 * Most comparisons read an attribute, and one half of them compare with a
 * value from the pool of the left term. So a comparison is often true for
 * some tuples and false for other tuples.
 */
function comparisonOver(columns: readonly Column[]): fc.Arbitrary<Condition> {
  const anyTerm = termOver(columns);
  return fc
    .record({
      left: anyTerm,
      other: anyTerm,
      // One value from each pool.
      near: fc.record(VALUES),
      useNear: fc.boolean(),
      op: fc.constantFrom(...COMPARISONS),
      equality: fc.constantFrom("=", "≠"),
      swap: fc.boolean(),
    })
    .map(({ left, other, near, useNear, op, equality, swap }) => {
      const right = useNear ? typedConstant(near[left.kind]) : other;
      const sameKind = left.kind === right.kind && left.kind !== "mixed";
      const [first, second] = swap ? [right, left] : [left, right];
      return compare(first.term, sameKind ? op : equality, second.term);
    });
}

/**
 * A condition that reads only the given columns and cannot throw. The depth
 * is the number of levels: a comparison has depth 1.
 */
function conditionOver(columns: readonly Column[], depth = 3): fc.Arbitrary<Condition> {
  const comparison = comparisonOver(columns);
  if (depth <= 1) {
    return comparison;
  }
  const part = conditionOver(columns, depth - 1);
  const parts = fc.array(part, { maxLength: 3 });
  return fc.oneof(
    { weight: 2, arbitrary: comparison },
    { weight: 1, arbitrary: parts.map((list) => and(...list)) },
    { weight: 1, arbitrary: parts.map((list) => or(...list)) },
    { weight: 1, arbitrary: part.map(not) },
  );
}

const tableAndCondition = table.chain((t) => fc.tuple(fc.constant(t), conditionOver(t.columns)));

const tableAndTwoConditions = table.chain((t) =>
  fc.tuple(fc.constant(t), conditionOver(t.columns), conditionOver(t.columns)),
);

const filledTableAndCondition = filledTable.chain((t) =>
  fc.tuple(fc.constant(t), conditionOver(t.columns)),
);

/** Some of the names, in any order. One time in ten: no names. */
function someOf(names: readonly string[]): fc.Arbitrary<string[]> {
  if (names.length === 0) {
    return fc.constant([]);
  }
  return fc.oneof(
    { weight: 9, arbitrary: fc.shuffledSubarray([...names], { minLength: 1 }) },
    { weight: 1, arbitrary: fc.constant<string[]>([]) },
  );
}

/** A table and some of its attribute names, in any order. */
const tableAndNames = table.chain((t) => fc.tuple(fc.constant(t), someOf(namesOf(t.columns))));

/**
 * Groups of values that look alike: near numbers, a number and its text,
 * letters in two cases, texts with a space. Two values of a group are never
 * equal, with one exception: 0 and -0 are equal.
 */
const ALIKE: readonly (readonly Value[])[] = [
  [0, -0, "0", ""],
  [1, -1, 1.001, "1", "-1"],
  [1.5, 1.25, "1.5"],
  [0.1 + 0.2, 0.3, "0.3"],
  [1e21, 1e21 + 1e6],
  ["a", "A", " a", "a "],
];

/** Attribute names, and a generator of tuples for them. */
interface Shape {
  readonly names: readonly string[];
  readonly row: fc.Arbitrary<Value[]>;
}

/** The tuples have the values of the kinds of the columns. */
const plainShape = columnsFrom(NAMES, 1, 4).map(
  (list): Shape => ({
    names: namesOf(list),
    row: fc.tuple(...list.map((column) => VALUES[column.kind])),
  }),
);

/** One or two attributes. All the values come from one group of ALIKE. */
const alikeShape = fc.tuple(fc.constantFrom(...ALIKE), fc.constantFrom(1, 2)).map(
  ([group, width]): Shape => ({
    names: ["x", "y"].slice(0, width),
    row: fc.array(fc.constantFrom(...group), { minLength: width, maxLength: width }),
  }),
);

/** Attribute names and up to 6 tuples of values that look alike. */
const alikeRows = alikeShape.chain(({ names, row }) =>
  fc.tuple(fc.constant(names), fc.array(row, { maxLength: 6 })),
);

/**
 * Attribute names and two lists of tuples. The second list is the first in
 * another order, often without one tuple or with one more tuple. So the two
 * lists are often the same set, and often not.
 */
const twoLists = fc.oneof(plainShape, alikeShape).chain(({ names, row }) =>
  fc.array(row, { maxLength: 6 }).chain((first) =>
    fc.tuple(
      fc.constant(names),
      fc.constant(first),
      fc
        .tuple(
          fc.shuffledSubarray(first, { minLength: Math.max(0, first.length - 1) }),
          fc.array(row, { maxLength: 1 }),
        )
        .map(([kept, more]) => [...kept, ...more]),
    ),
  ),
);

/** Tables r and s, and a condition on the attributes of r × s. */
const twoTablesAndCondition = fc
  .tuple(table, table)
  .chain(([r, s]) => fc.tuple(fc.constant(r), fc.constant(s), conditionOver(productColumns(r, s))));

/**
 * Tables r and s, where r has the column "own" and s does not. The first
 * condition reads only attributes that r has and s does not. The second
 * condition is on the attributes of r × s.
 */
const selectionOnR = fc.tuple(tableWithOwn, table).chain(([r, s]) => {
  const inS = namesOf(s.columns);
  const onlyInR = r.columns.filter((column) => !inS.includes(column.name));
  return fc.tuple(
    fc.constant(r),
    fc.constant(s),
    conditionOver(onlyInR),
    conditionOver(productColumns(r, s)),
  );
});

/**
 * r has the key "id": no two tuples have the same id. s has the foreign key
 * "id": each of its values is the id of a tuple of r.
 */
const keyAndForeignKey = fc
  .tuple(columnsFrom(NAMES.slice(1), 0, 3), columnsFrom(NAMES.slice(1), 0, 3))
  .chain(([columnsOfR, columnsOfS]) =>
    fc
      .tuple(
        fc.uniqueArray(
          fc.tuple(
            fc.integer({ min: 0, max: 9 }),
            ...columnsOfR.map((column) => VALUES[column.kind]),
          ),
          { minLength: 1, maxLength: 6, selector: (row) => row[0] },
        ),
        fc.array(fc.tuple(fc.nat(), ...columnsOfS.map((column) => VALUES[column.kind])), {
          maxLength: 6,
        }),
      )
      .map(([rowsOfR, rowsOfS]) => {
        const ids = rowsOfR.map((row) => row[0]);
        return {
          r: relation(["id", ...namesOf(columnsOfR)], rowsOfR),
          s: relation(
            ["id", ...namesOf(columnsOfS)],
            rowsOfS.map(([pick, ...rest]) => [ids[pick % ids.length] ?? OTHER, ...rest]),
          ),
        };
      }),
  );

// Helpers. They do not use the code under test, or only a part that has its own tests.

function namesOf(columns: readonly Column[]): string[] {
  return columns.map((column) => column.name);
}

/** An exact text for a tuple: 1 gives 1, and "1" gives "1" with the quotes. */
function written(tuple: Tuple): string {
  return JSON.stringify(tuple);
}

function has(r: Relation, tuple: Tuple): boolean {
  return r.tuples.some((other) => written(other) === written(tuple));
}

/** Equal tuples: the same length, and each pair of values is equal with ===. */
function equalValues(a: Tuple, b: Tuple): boolean {
  if (a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) {
      return false;
    }
  }
  return true;
}

/** True if each tuple of the first list has an equal tuple in the second list. */
function allIn(first: readonly Tuple[], second: readonly Tuple[]): boolean {
  return first.every((tuple) => second.some((other) => equalValues(tuple, other)));
}

/** The value of one attribute in a tuple of r. */
function read(r: Relation, tuple: Tuple, name: string): Value {
  const value = tuple[r.attributes.indexOf(name)];
  if (value === undefined) {
    throw new Error(`The tuple has no value for "${name}".`);
  }
  return value;
}

/** Fails if the relations are different. Attributes in order, tuples in any order. */
function expectSameRelation(actual: Relation, expected: Relation): void {
  expect(actual.attributes).toEqual(expected.attributes);
  expect(actual.tuples.map(written).sort()).toEqual(expected.tuples.map(written).sort());
  expect(sameRelation(actual, expected)).toBe(true);
}

/** The columns that r × s must have with the names "r" and "s". */
function productColumns(r: Table, s: Table): Column[] {
  const inR = namesOf(r.columns);
  const inS = namesOf(s.columns);
  return [
    ...r.columns.map((column) => ({
      kind: column.kind,
      name: inS.includes(column.name) ? `r.${column.name}` : column.name,
    })),
    ...s.columns.map((column) => ({
      kind: column.kind,
      name: inR.includes(column.name) ? `s.${column.name}` : column.name,
    })),
  ];
}

/** The same condition with other attribute names. */
function renamed(condition: Condition, rename: (name: string) => string): Condition {
  const term = (one: Term): Term => ("attribute" in one ? attribute(rename(one.attribute)) : one);
  switch (condition.kind) {
    case "compare":
      return compare(term(condition.left), condition.op, term(condition.right));
    case "and":
      return and(...condition.parts.map((part) => renamed(part, rename)));
    case "or":
      return or(...condition.parts.map((part) => renamed(part, rename)));
    case "not":
      return not(renamed(condition.part, rename));
  }
}

/** The answer of one comparison of two constants. */
function answer(left: Value, op: Comparison, right: Value): boolean {
  return holds(compare(constant(left), op, constant(right)), [], []);
}

/** All the lists of true and false with this length. */
function truthLists(length: number): boolean[][] {
  if (length === 0) {
    return [[]];
  }
  return truthLists(length - 1).flatMap((list) => [
    [...list, false],
    [...list, true],
  ]);
}

/** Code unit order, written out. The first different code unit decides. A text is after its start. */
function isBefore(a: string, b: string): boolean {
  for (let i = 0; i < Math.min(a.length, b.length); i += 1) {
    const difference = a.charCodeAt(i) - b.charCodeAt(i);
    if (difference !== 0) {
      return difference < 0;
    }
  }
  return a.length < b.length;
}

describe("relation", () => {
  test.prop([table])(
    "removes duplicate tuples and keeps the first of each",
    ({ columns, rows, relation: r }) => {
      const first = rows.filter(
        (row, index) => rows.findIndex((other) => written(other) === written(row)) === index,
      );
      expect(r.attributes).toEqual(namesOf(columns));
      expect(r.tuples).toEqual(first);
    },
  );

  it("throws if two attributes have the same name", () => {
    expect(() => relation(["id", "name", "id"], [])).toThrow(/two attributes with the name "id"/);
  });

  it("throws if a tuple has the wrong number of values", () => {
    expect(() => relation(["id", "name"], [[1, "a"], [2]])).toThrow(/Tuple 1 has 1 values/);
    expect(() => relation(["id"], [[1, "a"]])).toThrow(/Tuple 0 has 2 values/);
    expect(() => relation([], [[1]])).toThrow(/Tuple 0 has 1 values/);
  });

  it("keeps tuples apart that are equal only when their values are written in one line", () => {
    const pairs: readonly (readonly [Tuple, Tuple])[] = [
      [
        ["a,b", "c"],
        ["a", "b,c"],
      ],
      [
        ['a","b', "c"],
        ["a", 'b","c'],
      ],
      [
        ["", "a"],
        ["a", ""],
      ],
      [
        [1, "1"],
        ["1", 1],
      ],
      [
        [12, 3],
        [1, 23],
      ],
    ];
    for (const [first, second] of pairs) {
      expect(relation(["x", "y"], [first, second]).tuples).toEqual([first, second]);
      expect(sameRelation(relation(["x", "y"], [first]), relation(["x", "y"], [second]))).toBe(
        false,
      );
    }
  });

  it("compares values with ===: 0 and -0 are equal, and NaN is equal to nothing", () => {
    expect(relation(["x"], [[0], [-0]]).tuples).toHaveLength(1);
    expect(relation(["x"], [[Number.NaN], [Number.NaN]]).tuples).toHaveLength(2);
  });

  test.prop([alikeRows])(
    "removes a tuple only if an earlier tuple is equal with ===, also for values that look alike",
    ([names, rows]) => {
      const first = rows.filter(
        (row, index) => rows.findIndex((other) => equalValues(other, row)) === index,
      );
      expect(relation(names, rows).tuples).toEqual(first);
    },
  );

  it("keeps values apart that look alike", () => {
    // -0 is not in the list: it is equal to 0.
    const values = ALIKE.flat().filter((value) => !Object.is(value, -0));
    expect(values).toHaveLength(20);
    const all = relation(
      ["x"],
      values.map((value) => [value]),
    );
    expect(all.tuples).toEqual(values.map((value) => [value]));
    for (const value of values) {
      const others = values.filter((other) => other !== value);
      expect(others).toHaveLength(19);
      for (const other of others) {
        expect(sameRelation(relation(["x"], [[value]]), relation(["x"], [[other]]))).toBe(false);
      }
    }
  });

  it("does not change when the arrays of the caller change later", () => {
    const attributes = ["id", "name"];
    const first: Value[] = [1, "a"];
    const tuples = [first];
    const r = relation(attributes, tuples);
    attributes[0] = "x";
    first[0] = 2;
    tuples.push([3, "c"]);
    expect(r).toEqual({ attributes: ["id", "name"], tuples: [[1, "a"]] });
  });
});

describe("sameTuple", () => {
  const tuple = fc.array(mixed, { maxLength: 2 });

  test.prop([tuple, tuple])(
    "is true for the same length and the same values, and for nothing else",
    (a, b) => {
      expect(sameTuple(a, b)).toBe(written(a) === written(b));
      expect(sameTuple(a, [...a])).toBe(true);
    },
  );

  it("compares values with ===", () => {
    expect(sameTuple([1], ["1"])).toBe(false);
    expect(sameTuple([0], [-0])).toBe(true);
    expect(sameTuple([Number.NaN], [Number.NaN])).toBe(false);
  });
});

describe("sameRelation", () => {
  test.prop([
    table.chain((t) =>
      fc.tuple(
        fc.constant(t),
        fc.shuffledSubarray([...t.rows], { minLength: t.rows.length }),
        fc.shuffledSubarray([...t.rows], { minLength: t.rows.length }),
      ),
    ),
  ])("ignores the order of the tuples", ([{ relation: r }, first, second]) => {
    expect(sameRelation(r, r)).toBe(true);
    expect(sameRelation(relation(r.attributes, first), relation(r.attributes, second))).toBe(true);
  });

  test.prop([filledTable, fc.nat(), fc.nat()])(
    "is false if one tuple differs",
    ({ relation: r }, row, column) => {
      const place = row % r.tuples.length;
      const changed = relation(
        r.attributes,
        r.tuples.map((tuple, index) =>
          index === place ? tuple.with(column % tuple.length, OTHER) : tuple,
        ),
      );
      expect(changed.tuples).toHaveLength(r.tuples.length);
      expect(sameRelation(r, changed)).toBe(false);
      expect(sameRelation(changed, r)).toBe(false);
    },
  );

  test.prop([table])("is false if one relation has a tuple more", ({ relation: r }) => {
    const larger = relation(r.attributes, [...r.tuples, r.attributes.map(() => OTHER)]);
    expect(sameRelation(r, larger)).toBe(false);
    expect(sameRelation(larger, r)).toBe(false);
  });

  it("is false for other attribute names or another attribute order", () => {
    const r = relation(["x", "y"], [[1, 1]]);
    expect(sameRelation(r, relation(["x", "y"], [[1, 1]]))).toBe(true);
    expect(sameRelation(r, relation(["x", "z"], [[1, 1]]))).toBe(false);
    expect(sameRelation(r, relation(["y", "x"], [[1, 1]]))).toBe(false);
    expect(sameRelation(relation(["x"], []), relation(["x", "y"], []))).toBe(false);
  });

  test.prop([twoLists])(
    "is true exactly when each tuple of one relation is in the other",
    ([names, first, second]) => {
      const same = allIn(first, second) && allIn(second, first);
      const a = relation(names, first);
      const b = relation(names, second);
      expect(sameRelation(a, b)).toBe(same);
      expect(sameRelation(b, a)).toBe(same);
    },
  );

  it("is false for a relation with a NaN, also for the relation itself", () => {
    const r = relation(["x"], [[1], [Number.NaN]]);
    expect(sameRelation(r, r)).toBe(false);
    expect(sameRelation(r, relation(["x"], [[1]]))).toBe(false);
    expect(sameRelation(relation(["x"], [[1]]), r)).toBe(false);
  });
});

describe("conditions", () => {
  it("the small constructors make plain objects", () => {
    const condition = and(compare(attribute("x"), "≤", constant(3)), not(or()));
    expect(condition).toEqual({
      kind: "and",
      parts: [
        { kind: "compare", left: { attribute: "x" }, op: "≤", right: { constant: 3 } },
        { kind: "not", part: { kind: "or", parts: [] } },
      ],
    });
  });
});

describe("attribute names", () => {
  it("are compared exactly: letter case and spaces count", () => {
    const r = relation(["id", "ID", "id "], [[1, 2, 3]]);
    const is = (name: string, value: Value) => compare(attribute(name), "=", constant(value));
    expect(select(r, is("id", 1)).tuples).toHaveLength(1);
    expect(select(r, is("ID", 2)).tuples).toHaveLength(1);
    expect(select(r, is("id ", 3)).tuples).toHaveLength(1);
    expect(() => select(r, is("Id", 1))).toThrow(/reads "Id"/);
    expect(project(r, ["id ", "ID"]).tuples).toEqual([[3, 2]]);
    expect(() => project(r, [" id"])).toThrow(/names " id"/);
  });
});

describe("holds", () => {
  /** Two numbers or two texts. */
  const pair = fc.oneof(fc.tuple(number, number), fc.tuple(text, text));

  /** Two numbers that are equal or near each other. */
  const nearPair = fc
    .tuple(real(), fc.constantFrom(0, 1e-9, -1e-9, 0.5, -0.5, 1, -1))
    .map(([x, step]): [number, number] => [x, x + step]);

  /** Short texts. Some have a letter that needs two code units. */
  const word = fc.string({ unit: fc.constantFrom("a", "b", "Z", "1", "～", "😀"), maxLength: 3 });

  /**
   * Two texts with the same start. After the start, each text can have "～" or
   * "😀". "😀" needs two code units, and its first code unit is before "～".
   * But the code point of "😀" is after "～". So these pairs show a
   * comparison that uses code points.
   */
  const wordPair = fc
    .tuple(word, fc.constantFrom("", "～", "😀"), fc.constantFrom("", "～", "😀"), word, word)
    .map(([start, x, y, endOfA, endOfB]): [string, string] => [
      start + x + endOfA,
      start + y + endOfB,
    ]);

  test.prop([pair])(
    "exactly one of <, = and > is true, and ≥, ≠ and ≤ are their opposites",
    ([x, y]) => {
      const answers = [answer(x, "<", y), answer(x, "=", y), answer(x, ">", y)];
      expect(answers.filter((one) => one)).toHaveLength(1);
      expect(answer(x, "≥", y)).toBe(!answer(x, "<", y));
      expect(answer(x, "≠", y)).toBe(!answer(x, "=", y));
      expect(answer(x, "≤", y)).toBe(!answer(x, ">", y));
    },
  );

  test.prop([real(), real()])("numbers compare by size", (x, y) => {
    expect(answer(x, "<", y)).toBe(x < y);
    expect(answer(x, ">", y)).toBe(x > y);
    expect(answer(x, "=", x)).toBe(true);
  });

  test.prop([nearPair])("numbers that are near each other compare by size too", ([x, y]) => {
    expect(answer(x, "<", y)).toBe(x < y);
    expect(answer(x, "≤", y)).toBe(x <= y);
    expect(answer(x, ">", y)).toBe(x > y);
    expect(answer(x, "≥", y)).toBe(x >= y);
    expect(answer(x, "=", y)).toBe(x === y);
    expect(answer(x, "≠", y)).toBe(x !== y);
  });

  test.prop([wordPair])("texts compare by code unit order", ([a, b]) => {
    expect(answer(a, "<", b)).toBe(isBefore(a, b));
    expect(answer(a, ">", b)).toBe(isBefore(b, a));
    expect(answer(a, "≤", b)).toBe(!isBefore(b, a));
    expect(answer(a, "≥", b)).toBe(!isBefore(a, b));
  });

  it("gives the known answers for some comparisons", () => {
    expect(answer(2, "<", 10)).toBe(true);
    expect(answer(-1, "≥", 0)).toBe(false);
    expect(answer(3, "≤", 3)).toBe(true);
    expect(answer(3, "≥", 3)).toBe(true);
    expect(answer(3, ">", 3)).toBe(false);
    expect(answer(3, "≠", 3)).toBe(false);
    // Texts of digits do not compare as numbers.
    expect(answer("2", "<", "10")).toBe(false);
    // Capital letters are before small letters.
    expect(answer("Z", "<", "a")).toBe(true);
    // Code units, not code points: "😀" starts with the unit d83d, and "～" is the unit ff5e.
    expect(answer("😀", "<", "～")).toBe(true);
    expect(answer("～", "≤", "😀")).toBe(false);
    expect(answer("a", "<", "ab")).toBe(true);
    expect(answer("", "<", "a")).toBe(true);
    expect(answer("Oslo", "=", "Oslo")).toBe(true);
    expect(answer("Oslo", "=", "oslo")).toBe(false);
    expect(answer(1, "=", "1")).toBe(false);
    expect(answer(1, "≠", "1")).toBe(true);
    // Numbers that are near each other are not equal.
    expect(answer(0.1 + 0.2, "=", 0.3)).toBe(false);
    expect(answer(0.1 + 0.2, "≠", 0.3)).toBe(true);
    expect(answer(0.1 + 0.2, ">", 0.3)).toBe(true);
    expect(answer(0.1 + 0.2, "≤", 0.3)).toBe(false);
  });

  test.prop([number, text])("a number and a text are never equal", (x, y) => {
    expect(answer(x, "=", y)).toBe(false);
    expect(answer(y, "=", x)).toBe(false);
    expect(answer(x, "≠", y)).toBe(true);
    expect(answer(y, "≠", x)).toBe(true);
  });

  test.prop([number, text, fc.constantFrom(...ORDER)])(
    "an order comparison between a number and a text throws",
    (x, y, op) => {
      expect(() => answer(x, op, y)).toThrow(/compares a number with a text/);
      expect(() => answer(y, op, x)).toThrow(/compares a number with a text/);
    },
  );

  test.prop([filledTable])(
    "an attribute has the value at its place in the tuple",
    ({ relation: r }) => {
      for (const tuple of r.tuples) {
        tuple.forEach((value, index) => {
          const here = attribute(r.attributes[index] ?? OTHER);
          expect(holds(compare(here, "=", constant(value)), r.attributes, tuple)).toBe(true);
          expect(holds(compare(here, "=", constant(OTHER)), r.attributes, tuple)).toBe(false);
        });
      }
    },
  );

  test.prop([
    fc
      .oneof(filledTable, oneKindTable)
      .chain((t) => fc.tuple(fc.constant(t), termOver(t.columns), termOver(t.columns))),
  ])(
    "a comparison gives the answer for the values of its two terms, left and right",
    ([{ relation: r }, left, right]) => {
      // An order comparison is correct only for two numbers or two texts.
      const canOrder = left.kind === right.kind && left.kind !== "mixed";
      const ops = canOrder ? COMPARISONS : (["=", "≠"] as const);
      for (const tuple of r.tuples) {
        const valueIn = ({ term }: TypedTerm) =>
          "attribute" in term ? read(r, tuple, term.attribute) : term.constant;
        for (const op of ops) {
          expect(holds(compare(left.term, op, right.term), r.attributes, tuple)).toBe(
            answer(valueIn(left), op, valueIn(right)),
          );
        }
      }
    },
  );

  test.prop([filledTable])(
    "a constant text with the name of an attribute is still a constant",
    ({ relation: r }) => {
      for (const tuple of r.tuples) {
        for (const name of r.attributes) {
          // No value in the pools is the name of an attribute.
          const equal = compare(attribute(name), "=", constant(name));
          const different = compare(constant(name), "≠", attribute(name));
          expect(holds(equal, r.attributes, tuple)).toBe(false);
          expect(holds(different, r.attributes, tuple)).toBe(true);
        }
      }
    },
  );

  it("reads a constant as a value, also when an attribute has this name", () => {
    const r = relation(
      ["a", "b"],
      [
        ["b", "a"],
        ["a", "a"],
        ["b", "b"],
      ],
    );
    expect(select(r, compare(attribute("a"), "=", constant("b"))).tuples).toEqual([
      ["b", "a"],
      ["b", "b"],
    ]);
    expect(select(r, compare(attribute("a"), "=", attribute("b"))).tuples).toEqual([
      ["a", "a"],
      ["b", "b"],
    ]);
    expect(select(r, compare(constant("a"), "=", constant("b"))).tuples).toEqual([]);
  });

  test.prop([
    filledTable.chain((t) =>
      fc.tuple(fc.constant(t), fc.array(conditionOver(t.columns, 2), { maxLength: 3 })),
    ),
  ])(
    "and needs all parts, or needs one part, and not gives the opposite",
    ([{ relation: r }, parts]) => {
      for (const tuple of r.tuples) {
        const answers = parts.map((part) => holds(part, r.attributes, tuple));
        expect(holds(and(...parts), r.attributes, tuple)).toBe(answers.every((one) => one));
        expect(holds(or(...parts), r.attributes, tuple)).toBe(answers.some((one) => one));
        expect(parts.map((part) => holds(not(part), r.attributes, tuple))).toEqual(
          answers.map((one) => !one),
        );
      }
    },
  );

  it("and, or and not give the known answers for all lists of up to 4 parts", () => {
    const yes = compare(constant(1), "=", constant(1));
    const no = compare(constant(1), "=", constant(2));
    expect(holds(not(yes), [], [])).toBe(false);
    expect(holds(not(no), [], [])).toBe(true);
    for (const length of [0, 1, 2, 3, 4]) {
      const lists = truthLists(length);
      expect(lists).toHaveLength(2 ** length);
      for (const list of lists) {
        const parts = list.map((truth) => (truth ? yes : no));
        expect(holds(and(...parts), [], [])).toBe(!list.includes(false));
        expect(holds(or(...parts), [], [])).toBe(list.includes(true));
        expect(holds(not(and(...parts)), [], [])).toBe(list.includes(false));
        expect(holds(not(or(...parts)), [], [])).toBe(!list.includes(true));
      }
    }
  });

  test.prop([filledTableAndCondition])(
    "throws if the condition reads an attribute that is not in the list",
    ([{ relation: r }, condition]) => {
      for (const missing of attributesOf(condition)) {
        const others = r.attributes.filter((name) => name !== missing);
        for (const tuple of r.tuples) {
          const values = others.map((name) => read(r, tuple, name));
          expect(() => holds(condition, others, values)).toThrow(`reads "${missing}"`);
        }
      }
    },
  );

  it("throws for an unknown attribute, also in a part that cannot change the answer", () => {
    const unknown = compare(attribute("y"), "=", constant(1));
    expect(() => holds(unknown, ["x"], [1])).toThrow(/reads "y"/);
    expect(() => holds(or(and(), unknown), ["x"], [1])).toThrow(/reads "y"/);
    expect(() => holds(and(or(), not(unknown)), ["x"], [1])).toThrow(/reads "y"/);
    expect(() => holds(unknown, [], [])).toThrow(/reads "y"/);
  });

  it("throws for a tuple that is too short", () => {
    expect(() => holds(compare(attribute("y"), "=", constant(1)), ["x", "y"], [1])).toThrow(
      /no value at position 1/,
    );
  });

  test.prop([filledTableAndCondition, number, text, fc.constantFrom(...ORDER)])(
    "a wrong comparison throws in any place: no other part hides it",
    ([{ relation: r }, good], x, y, op) => {
      const wrong = compare(constant(x), op, constant(y));
      const conditions = [
        and(good, wrong),
        and(wrong, good),
        or(good, wrong),
        or(wrong, good),
        not(wrong),
        or(and(good, not(wrong)), good),
      ];
      for (const tuple of r.tuples) {
        for (const condition of conditions) {
          expect(() => holds(condition, r.attributes, tuple)).toThrow(
            /compares a number with a text/,
          );
        }
      }
    },
  );
});

describe("attributesOf", () => {
  it("gives each name one time, in order of first use", () => {
    const condition = and(
      compare(attribute("day"), "=", constant("Fri")),
      or(
        compare(attribute("id"), "<", attribute("day")),
        not(compare(constant(1), "≠", attribute("base"))),
      ),
      compare(attribute("id"), "=", constant(2)),
    );
    expect(attributesOf(condition)).toEqual(["day", "id", "base"]);
    // The left term is before the right term.
    const day = attribute("day");
    const base = attribute("base");
    expect(attributesOf(compare(day, "<", base))).toEqual(["day", "base"]);
    expect(attributesOf(compare(base, "<", day))).toEqual(["base", "day"]);
    expect(attributesOf(compare(attribute("id"), "=", attribute("id")))).toEqual(["id"]);
    expect(attributesOf(compare(constant("id"), "=", constant(1)))).toEqual([]);
    expect(attributesOf(and())).toEqual([]);
  });

  test.prop([tableAndCondition])(
    "gives exactly the names that are in the condition, in order of first use",
    ([{ columns }, condition]) => {
      // The text of the condition has the terms from left to right.
      const whole = JSON.stringify(condition);
      const firstUse = (name: string) => whole.indexOf(JSON.stringify({ attribute: name }));
      const expected = namesOf(columns)
        .filter((name) => firstUse(name) >= 0)
        .sort((a, b) => firstUse(a) - firstUse(b));
      expect(attributesOf(condition)).toEqual(expected);
    },
  );
});

describe("select", () => {
  test.prop([tableAndCondition])(
    "keeps the tuples that pass and drops the tuples that fail",
    ([{ relation: r }, condition]) => {
      const kept = select(r, condition);
      expect(kept.attributes).toEqual(r.attributes);
      expect(kept.tuples.length).toBeLessThanOrEqual(r.tuples.length);
      for (const tuple of kept.tuples) {
        expect(has(r, tuple)).toBe(true);
      }
      for (const tuple of r.tuples) {
        expect(has(kept, tuple)).toBe(holds(condition, r.attributes, tuple));
      }
    },
  );

  test.prop([tableAndCondition])(
    "keeps the tuples in the order that they have in r",
    ([{ relation: r }, condition]) => {
      const passing = r.tuples.filter((tuple) => holds(condition, r.attributes, tuple));
      expect(select(r, condition).tuples).toEqual(passing);
    },
  );

  test.prop([table])("with and() keeps all tuples, and with or() keeps none", ({ relation: r }) => {
    expect(select(r, and())).toEqual(r);
    expect(select(r, or())).toEqual(relation(r.attributes, []));
  });

  it("throws for an unknown attribute, also when the relation has no tuples", () => {
    const unknown = compare(attribute("y"), "=", constant(1));
    expect(() => select(relation(["x"], [[1]]), unknown)).toThrow(/reads "y"/);
    expect(() => select(relation(["x"], []), unknown)).toThrow(/reads "y"/);
  });

  test.prop([tableAndCondition])(
    "throws if one attribute of the condition is unknown, also when the relation has no tuples",
    ([{ relation: r }, condition]) => {
      for (const missing of attributesOf(condition)) {
        const others = r.attributes.filter((name) => name !== missing);
        expect(() => select(relation(others, []), condition)).toThrow(`reads "${missing}"`);
      }
    },
  );

  it("throws for a tuple that is too short", () => {
    // Made by hand: relation() does not accept this tuple.
    const short: Relation = { attributes: ["x", "y"], tuples: [[1]] };
    expect(() => select(short, compare(attribute("y"), "=", constant(1)))).toThrow(
      /no value at position 1/,
    );
  });

  test.prop([tableAndTwoConditions])(
    "σ with a ∧ b is σ with a after σ with b, and the intersection of the two",
    ([{ relation: r }, a, b]) => {
      const both = select(r, and(a, b));
      const onlyA = select(r, a);
      const onlyB = select(r, b);
      expectSameRelation(both, select(onlyB, a));
      expectSameRelation(
        both,
        relation(
          r.attributes,
          onlyA.tuples.filter((tuple) => has(onlyB, tuple)),
        ),
      );
    },
  );

  test.prop([tableAndTwoConditions])(
    "σ with a ∨ b is the union of the two",
    ([{ relation: r }, a, b]) => {
      const union = relation(r.attributes, [...select(r, a).tuples, ...select(r, b).tuples]);
      expectSameRelation(select(r, or(a, b)), union);
    },
  );

  test.prop([tableAndCondition])("σ with ¬a is r without σ with a", ([{ relation: r }, a]) => {
    const passing = select(r, a);
    const failing = select(r, not(a));
    expectSameRelation(
      failing,
      relation(
        r.attributes,
        r.tuples.filter((tuple) => !has(passing, tuple)),
      ),
    );
    expect(passing.tuples.length + failing.tuples.length).toBe(r.tuples.length);
  });

  test.prop([tableAndTwoConditions])(
    "De Morgan: ¬(a ∧ b) keeps the same tuples as ¬a ∨ ¬b",
    ([{ relation: r }, a, b]) => {
      expectSameRelation(select(r, not(and(a, b))), select(r, or(not(a), not(b))));
    },
  );

  test.prop([tableAndTwoConditions])(
    "De Morgan: ¬(a ∨ b) keeps the same tuples as ¬a ∧ ¬b",
    ([{ relation: r }, a, b]) => {
      expectSameRelation(select(r, not(or(a, b))), select(r, and(not(a), not(b))));
    },
  );
});

describe("project", () => {
  test.prop([tableAndNames])(
    "has the named attributes, no duplicates, and not more tuples than r",
    ([{ relation: r }, names]) => {
      const result = project(r, names);
      expect(result.attributes).toEqual(names);
      expect(result.tuples.length).toBeLessThanOrEqual(r.tuples.length);
      expect(new Set(result.tuples.map(written)).size).toBe(result.tuples.length);
    },
  );

  test.prop([tableAndNames])(
    "has exactly the tuples of r, cut to the named attributes",
    ([{ relation: r }, names]) => {
      const cut = r.tuples.map((tuple) => names.map((name) => read(r, tuple, name)));
      expectSameRelation(project(r, names), relation(names, cut));
    },
  );

  test.prop([table])("over all attributes in their order is r", ({ relation: r }) => {
    expectSameRelation(project(r, r.attributes), r);
  });

  test.prop([
    tableAndNames.chain(([t, outer]) =>
      fc.tuple(fc.constant(t), fc.constant(outer), someOf(outer)),
    ),
  ])("a projection of a projection is the projection", ([{ relation: r }, outer, inner]) => {
    expectSameRelation(project(project(r, outer), inner), project(r, inner));
  });

  test.prop([table])(
    "throws for an unknown name and for a name given two times",
    ({ relation: r }) => {
      expect(() => project(r, [...r.attributes, OTHER])).toThrow(`names "${OTHER}"`);
      for (const name of r.attributes) {
        expect(() => project(r, [...r.attributes, name])).toThrow(`"${name}" two times`);
      }
    },
  );

  it("on no attributes gives one empty tuple, or no tuple for an empty relation", () => {
    expect(project(relation(["x"], [[1], [2]]), [])).toEqual({ attributes: [], tuples: [[]] });
    expect(project(relation(["x"], []), [])).toEqual({ attributes: [], tuples: [] });
  });

  it("throws for a tuple that is too short", () => {
    // Made by hand: relation() does not accept this tuple.
    const short: Relation = { attributes: ["x", "y"], tuples: [[1]] };
    expect(() => project(short, ["y"])).toThrow(/no value at position 1/);
    expect(project(short, ["x"]).tuples).toEqual([[1]]);
  });
});

describe("product", () => {
  test.prop([table, table])(
    "has |r| · |s| tuples, and the numbers of attributes add",
    ({ relation: r }, { relation: s }) => {
      const result = product(r, s, RS);
      expect(result.tuples).toHaveLength(r.tuples.length * s.tuples.length);
      expect(result.attributes).toHaveLength(r.attributes.length + s.attributes.length);
    },
  );

  test.prop([table, table])(
    "tuple k · |s| + j is tuple k of r followed by tuple j of s",
    ({ relation: r }, { relation: s }) => {
      const result = product(r, s, RS);
      r.tuples.forEach((left, k) => {
        s.tuples.forEach((right, j) => {
          expect(result.tuples[k * s.tuples.length + j]).toEqual([...left, ...right]);
        });
      });
    },
  );

  test.prop([table, table])(
    "the product with an empty relation is empty",
    ({ relation: r }, { relation: s }) => {
      expect(product(r, relation(s.attributes, []), RS).tuples).toEqual([]);
      expect(product(relation(r.attributes, []), s, RS).tuples).toEqual([]);
    },
  );

  test.prop([table, table])(
    "a name that is in r and in s gets the relation name in front, another name stays",
    ({ relation: r }, { relation: s }) => {
      const result = product(r, s, RS);
      r.attributes.forEach((name, index) => {
        expect(result.attributes[index]).toBe(s.attributes.includes(name) ? `r.${name}` : name);
      });
      s.attributes.forEach((name, index) => {
        expect(result.attributes[r.attributes.length + index]).toBe(
          r.attributes.includes(name) ? `s.${name}` : name,
        );
      });
    },
  );

  test.prop([table, table])(
    "throws for two equal relation names, but only if r and s share an attribute",
    ({ relation: r }, { relation: s }) => {
      const shared = r.attributes.some((name) => s.attributes.includes(name));
      let message = "";
      try {
        product(r, s, ["t", "t"]);
      } catch (error) {
        message = String(error);
      }
      expect(message.includes("two attributes with the name")).toBe(shared);
    },
  );

  it("throws if a new name is already the name of another attribute", () => {
    const r = relation(["id", "s.id"], []);
    const s = relation(["id"], []);
    expect(() => product(r, s, RS)).toThrow(/two attributes with the name "s.id"/);
  });

  it("gives the prefix only to a name that is exactly the same in r and in s", () => {
    const r = relation(["id", "day", "Code"], []);
    const s = relation(["idx", "da", "code"], []);
    expect(product(r, s, RS).attributes).toEqual(["id", "day", "Code", "idx", "da", "code"]);
    expect(product(s, r, RS).attributes).toEqual(["idx", "da", "code", "id", "day", "Code"]);
  });
});

describe("join", () => {
  test.prop([twoTablesAndCondition])(
    "is the selection on the product",
    ([{ relation: r }, { relation: s }, condition]) => {
      expect(join(r, s, RS, condition)).toEqual(select(product(r, s, RS), condition));
    },
  );

  test.prop([selectionOnR])(
    "a condition on attributes that only r has keeps full lines: σ(r × s) = σ(r) × s",
    ([{ relation: r }, { relation: s }, onR]) => {
      expectSameRelation(select(product(r, s, RS), onR), product(select(r, onR), s, RS));
    },
  );

  test.prop([
    fc
      .tuple(table, table)
      .chain(([r, s]) => fc.tuple(fc.constant(r), fc.constant(s), conditionOver(r.columns))),
  ])(
    "the same is true for a shared attribute, with the name that it has in the product",
    ([{ relation: r }, { relation: s }, onR]) => {
      const inProduct = renamed(onR, (name) => (s.attributes.includes(name) ? `r.${name}` : name));
      expectSameRelation(select(product(r, s, RS), inProduct), product(select(r, onR), s, RS));
    },
  );

  test.prop([selectionOnR])(
    "a selection on r before the join gives the same relation as the selection after the join",
    ([{ relation: r }, { relation: s }, onR, theta]) => {
      expectSameRelation(join(select(r, onR), s, RS, theta), select(join(r, s, RS, theta), onR));
    },
  );

  test.prop([keyAndForeignKey])(
    "with a key and a foreign key, each tuple of s is in exactly one tuple of the join",
    ({ r, s }) => {
      const joined = join(r, s, RS, compare(attribute("r.id"), "=", attribute("s.id")));
      expect(joined.tuples).toHaveLength(s.tuples.length);
      const width = r.attributes.length;
      for (const tuple of s.tuples) {
        const lines = joined.tuples.filter((line) => written(line.slice(width)) === written(tuple));
        expect(lines).toHaveLength(1);
        const partner = lines[0]?.slice(0, width) ?? [];
        expect(has(r, partner)).toBe(true);
        expect(partner[0]).toBe(tuple[0]);
      }
    },
  );
});

// Known answers. The numbers were counted by hand, not with this code.
describe("pilots and flights", () => {
  const names = ["pilot", "flies"] as const;
  const sameId = compare(attribute("pilot.id"), "=", attribute("flies.id"));
  const inOslo = compare(attribute("base"), "=", constant("Oslo"));
  const onFriday = compare(attribute("day"), "=", constant("Fri"));

  // Functions, so that an error in the code under test fails one test and not the whole file.
  const pilot = () =>
    relation(
      ["id", "name", "base", "hours"],
      [
        [10, "Ada", "Oslo", 5200],
        [20, "Bo", "Lima", 3100],
        [30, "Chen", "Lima", 2800],
        [40, "Dara", "Oslo", 4400],
        [50, "Eli", "Kyiv", 6100],
      ],
    );
  const flies = () =>
    relation(
      ["id", "code", "day"],
      [
        [10, "OS1", "Mon"],
        [10, "OS2", "Fri"],
        [20, "LM7", "Mon"],
        [40, "OS1", "Fri"],
        [50, "KV3", "Tue"],
        [50, "KV4", "Fri"],
      ],
    );
  const all = () => product(pilot(), flies(), names);
  const flights = () => join(pilot(), flies(), names, sameId);

  it("the product has 30 tuples and 7 attributes", () => {
    const { attributes, tuples } = all();
    expect(tuples).toHaveLength(30);
    expect(attributes).toEqual(["pilot.id", "name", "base", "hours", "flies.id", "code", "day"]);
    expect(tuples[0]).toEqual([10, "Ada", "Oslo", 5200, 10, "OS1", "Mon"]);
    expect(tuples[8]).toEqual([20, "Bo", "Lima", 3100, 20, "LM7", "Mon"]);
    expect(tuples[29]).toEqual([50, "Eli", "Kyiv", 6100, 50, "KV4", "Fri"]);
  });

  it("the join on the id has one tuple for each flight", () => {
    expect(flights()).toEqual({
      attributes: ["pilot.id", "name", "base", "hours", "flies.id", "code", "day"],
      tuples: [
        [10, "Ada", "Oslo", 5200, 10, "OS1", "Mon"],
        [10, "Ada", "Oslo", 5200, 10, "OS2", "Fri"],
        [20, "Bo", "Lima", 3100, 20, "LM7", "Mon"],
        [40, "Dara", "Oslo", 4400, 40, "OS1", "Fri"],
        [50, "Eli", "Kyiv", 6100, 50, "KV3", "Tue"],
        [50, "Eli", "Kyiv", 6100, 50, "KV4", "Fri"],
      ],
    });
  });

  it("selections on the product keep the known numbers of tuples", () => {
    const count = (condition: Condition) => select(all(), condition).tuples.length;
    expect(count(inOslo)).toBe(12);
    expect(count(onFriday)).toBe(15);
    expect(count(and(inOslo, onFriday))).toBe(6);
    expect(count(or(inOslo, onFriday))).toBe(21);
    expect(count(and(sameId, inOslo))).toBe(3);
    expect(count(not(sameId))).toBe(24);
  });

  it("order comparisons keep the known numbers of tuples", () => {
    const count = (condition: Condition) => select(pilot(), condition).tuples.length;
    expect(count(compare(attribute("hours"), ">", constant(4000)))).toBe(3);
    expect(count(compare(attribute("hours"), "≤", constant(3100)))).toBe(2);
    expect(count(compare(attribute("name"), "<", constant("C")))).toBe(2);
    const before = compare(attribute("pilot.id"), "<", attribute("flies.id"));
    expect(join(pilot(), flies(), names, before).tuples).toHaveLength(12);
    // The border: 4400 is one of the values.
    expect(count(compare(attribute("hours"), "≥", constant(4400)))).toBe(3);
    expect(count(compare(attribute("hours"), ">", constant(4400)))).toBe(2);
    // The constant on the left.
    expect(count(compare(constant(4000), "<", attribute("hours")))).toBe(3);
    expect(count(compare(constant(4000), ">", attribute("hours")))).toBe(2);
    // Two attributes with texts. The numbers for < and > are different.
    const base = attribute("base");
    const code = attribute("code");
    expect(join(pilot(), flies(), names, compare(base, "<", code)).tuples).toHaveLength(10);
    expect(join(pilot(), flies(), names, compare(base, ">", code)).tuples).toHaveLength(20);
  });

  it("projections of the join have the known numbers of tuples", () => {
    const withoutSecondId = ["pilot.id", "name", "base", "hours", "code", "day"];
    expect(project(flights(), withoutSecondId).tuples).toHaveLength(6);
    expect(project(flights(), ["pilot.id", "name", "base", "hours"]).tuples).toEqual([
      [10, "Ada", "Oslo", 5200],
      [20, "Bo", "Lima", 3100],
      [40, "Dara", "Oslo", 4400],
      [50, "Eli", "Kyiv", 6100],
    ]);
    expect(project(flights(), ["base", "day"]).tuples).toEqual([
      ["Oslo", "Mon"],
      ["Oslo", "Fri"],
      ["Lima", "Mon"],
      ["Kyiv", "Tue"],
      ["Kyiv", "Fri"],
    ]);
  });
});
