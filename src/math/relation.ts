/**
 * Relational algebra for small tables: Cartesian product, selection,
 * projection and join. A relation is a set of tuples, so it has no duplicates.
 *
 * Pure: no graphics, no DOM.
 */

/** One value in a tuple: a number or a text. */
export type Value = number | string;

/** One line of a relation: one value for each attribute, in the order of the attributes. */
export type Tuple = readonly Value[];

export interface Relation {
  /** Attribute names, in order. All different. */
  readonly attributes: readonly string[];
  /** A set: no two tuples are equal. The order has no meaning, but it is stable. */
  readonly tuples: readonly Tuple[];
}

/**
 * Makes a relation. Throws if two attributes have the same name or a tuple has
 * the wrong number of values. Removes duplicate tuples and keeps the first of
 * each.
 */
export function relation(attributes: readonly string[], tuples: readonly Tuple[]): Relation {
  checkDifferent(
    attributes,
    (name) => `A relation cannot have two attributes with the name "${name}".`,
  );
  tuples.forEach((tuple, index) => {
    if (tuple.length !== attributes.length) {
      throw new Error(
        `Tuple ${index} has ${tuple.length} values, but the relation has ${attributes.length} attributes.`,
      );
    }
  });
  // The copies make the relation independent of the arrays of the caller.
  return { attributes: [...attributes], tuples: unique(tuples.map((tuple) => [...tuple])) };
}

/**
 * True if the tuples have the same length and equal values. Values are
 * compared with ===: 1 and "1" are different, and NaN is equal to nothing.
 */
export function sameTuple(a: Tuple, b: Tuple): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

/**
 * Same attribute names in the same order, and the same set of tuples in any
 * order. A tuple with a NaN is equal to no tuple. So a relation with such a
 * tuple is the same as no relation, and it is not the same as itself.
 */
export function sameRelation(a: Relation, b: Relation): boolean {
  if (!sameTuple(a.attributes, b.attributes)) {
    return false;
  }
  const keysA = keysOf(a.tuples);
  const keysB = keysOf(b.tuples);
  if (keysA === null || keysB === null) {
    return false;
  }
  return keysA.size === keysB.size && [...keysA].every((key) => keysB.has(key));
}

/** One side of a comparison: the value of an attribute, or a fixed value. */
export type Term = { readonly attribute: string } | { readonly constant: Value };

export type Comparison = "=" | "≠" | "<" | "≤" | ">" | "≥";

/** A test that one tuple passes or fails. */
export type Condition =
  | { readonly kind: "compare"; readonly left: Term; readonly op: Comparison; readonly right: Term }
  // No parts: true.
  | { readonly kind: "and"; readonly parts: readonly Condition[] }
  // No parts: false.
  | { readonly kind: "or"; readonly parts: readonly Condition[] }
  | { readonly kind: "not"; readonly part: Condition };

// Small constructors, so that a scene can write conditions shortly.

/** The value that a tuple has for this attribute. */
export function attribute(name: string): Term {
  return { attribute: name };
}

/** A fixed value. */
export function constant(value: Value): Term {
  return { constant: value };
}

export function compare(left: Term, op: Comparison, right: Term): Condition {
  return { kind: "compare", left, op, right };
}

/** True if all parts are true. Without parts: true. */
export function and(...parts: readonly Condition[]): Condition {
  return { kind: "and", parts };
}

/** True if at least one part is true. Without parts: false. */
export function or(...parts: readonly Condition[]): Condition {
  return { kind: "or", parts };
}

export function not(part: Condition): Condition {
  return { kind: "not", part };
}

/**
 * True if the tuple passes the condition. Throws if the condition reads an
 * attribute that is not in the list. A number and a text are never equal. An
 * order comparison (<, ≤, >, ≥) between a number and a text throws. Texts
 * compare by code unit order (the < operator of JavaScript).
 *
 * Every part of the condition is checked, also when the answer is known
 * before the last part. So a wrong comparison always throws: it cannot hide
 * behind another part.
 */
export function holds(condition: Condition, attributes: readonly string[], tuple: Tuple): boolean {
  return passes(condition, positionsFor(condition, attributes), tuple);
}

/** The names of the attributes that the condition reads, each one time, in order of first use. */
export function attributesOf(condition: Condition): readonly string[] {
  const names = new Set<string>();
  collectAttributes(condition, names);
  return [...names];
}

/**
 * σ: the tuples that pass the condition. Same attributes. Throws for a
 * condition that reads an unknown attribute, also when r has no tuples.
 */
export function select(r: Relation, condition: Condition): Relation {
  const positions = positionsFor(condition, r.attributes);
  return {
    attributes: r.attributes,
    tuples: r.tuples.filter((tuple) => passes(condition, positions, tuple)),
  };
}

/**
 * Π: only the named attributes, in the given order. Equal results become one
 * tuple. Throws for an unknown name or a name given two times.
 */
export function project(r: Relation, attributes: readonly string[]): Relation {
  checkDifferent(
    attributes,
    (name) => `A projection cannot name the attribute "${name}" two times.`,
  );
  const positions = attributes.map((name) => {
    const position = r.attributes.indexOf(name);
    if (position < 0) {
      throw new Error(`The projection names "${name}". ${known(r.attributes)}`);
    }
    return position;
  });
  const tuples = r.tuples.map((tuple) => positions.map((position) => valueAt(tuple, position)));
  return { attributes: [...attributes], tuples: unique(tuples) };
}

/**
 * ×: every tuple of r followed by every tuple of s. The order is r first: all
 * pairs of the first tuple of r, then all pairs of the second.
 *
 * names = [name of r, name of s]. An attribute name that is in both r and s
 * gets the relation name in front: "pilot.id" and "flies.id". A name that is
 * in only one of them stays as it is.
 *
 * Throws if the result would have two equal attribute names (for example when
 * both relation names are equal and an attribute is shared).
 */
export function product(r: Relation, s: Relation, names: readonly [string, string]): Relation {
  const [nameOfR, nameOfS] = names;
  const attributes = [
    ...r.attributes.map((name) => (s.attributes.includes(name) ? `${nameOfR}.${name}` : name)),
    ...s.attributes.map((name) => (r.attributes.includes(name) ? `${nameOfS}.${name}` : name)),
  ];
  checkDifferent(
    attributes,
    (name) => `The product would have two attributes with the name "${name}".`,
  );
  // r and s are sets, so all the pairs are different.
  const tuples = r.tuples.flatMap((left) => s.tuples.map((right): Tuple => [...left, ...right]));
  return { attributes, tuples };
}

/** ⋈ with a condition θ. By definition: select(product(r, s, names), condition). */
export function join(
  r: Relation,
  s: Relation,
  names: readonly [string, string],
  condition: Condition,
): Relation {
  return select(product(r, s, names), condition);
}

/** Throws if a name is in the list two times. */
function checkDifferent(names: readonly string[], message: (name: string) => string): void {
  const seen = new Set<string>();
  for (const name of names) {
    if (seen.has(name)) {
      throw new Error(message(name));
    }
    seen.add(name);
  }
}

/** The second sentence of an error about an unknown attribute. */
function known(attributes: readonly string[]): string {
  return `The attributes are: ${attributes.map((name) => `"${name}"`).join(", ")}.`;
}

/**
 * A value as text: a number as it is, a text in quotes. The quotes keep "1"
 * apart from 1. 0 and -0 give the same text, and they are equal with === too.
 */
function show(value: Value): string {
  return typeof value === "string" ? JSON.stringify(value) : String(value);
}

/**
 * A text that two tuples share exactly when sameTuple is true for them.
 * Null for a tuple with a NaN, because such a tuple is equal to no tuple.
 */
function keyOf(tuple: Tuple): string | null {
  if (tuple.some((value) => Number.isNaN(value))) {
    return null;
  }
  // A comma in a text is inside quotes, so it is not the comma between values.
  return tuple.map(show).join(",");
}

/** The keys of all the tuples. Null if a tuple has no key. */
function keysOf(tuples: readonly Tuple[]): ReadonlySet<string> | null {
  const keys = new Set<string>();
  for (const tuple of tuples) {
    const key = keyOf(tuple);
    if (key === null) {
      return null;
    }
    keys.add(key);
  }
  return keys;
}

/** The tuples without duplicates. The first of each stays, in its place. */
function unique(tuples: readonly Tuple[]): readonly Tuple[] {
  const seen = new Set<string>();
  return tuples.filter((tuple) => {
    const key = keyOf(tuple);
    if (key === null) {
      return true;
    }
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

/** The value at a position of a tuple. Throws if the tuple is too short. */
function valueAt(tuple: Tuple, position: number): Value {
  const value = tuple[position];
  if (value === undefined) {
    throw new Error(`A tuple with ${tuple.length} values has no value at position ${position}.`);
  }
  return value;
}

/**
 * The position of each attribute in a tuple. Throws if the condition reads an
 * attribute that is not in the list.
 */
function positionsFor(
  condition: Condition,
  attributes: readonly string[],
): ReadonlyMap<string, number> {
  const positions = new Map<string, number>();
  attributes.forEach((name, position) => {
    if (!positions.has(name)) {
      positions.set(name, position);
    }
  });
  for (const name of attributesOf(condition)) {
    if (!positions.has(name)) {
      throw new Error(`The condition reads "${name}". ${known(attributes)}`);
    }
  }
  return positions;
}

function collectAttributes(condition: Condition, names: Set<string>): void {
  switch (condition.kind) {
    case "compare":
      for (const term of [condition.left, condition.right]) {
        if ("attribute" in term) {
          names.add(term.attribute);
        }
      }
      return;
    case "and":
    case "or":
      for (const part of condition.parts) {
        collectAttributes(part, names);
      }
      return;
    case "not":
      collectAttributes(condition.part, names);
      return;
  }
}

function passes(
  condition: Condition,
  positions: ReadonlyMap<string, number>,
  tuple: Tuple,
): boolean {
  switch (condition.kind) {
    case "compare":
      return compareValues(
        termValue(condition.left, positions, tuple),
        condition.op,
        termValue(condition.right, positions, tuple),
      );
    // "map" and not "every" or "some": no part is skipped, so each part can throw.
    case "and":
      return !condition.parts.map((part) => passes(part, positions, tuple)).includes(false);
    case "or":
      return condition.parts.map((part) => passes(part, positions, tuple)).includes(true);
    case "not":
      return !passes(condition.part, positions, tuple);
  }
}

function termValue(term: Term, positions: ReadonlyMap<string, number>, tuple: Tuple): Value {
  // The same test as in collectAttributes, so that both agree on what a term reads.
  if (!("attribute" in term)) {
    return term.constant;
  }
  const position = positions.get(term.attribute);
  if (position === undefined) {
    throw new Error(`The condition reads "${term.attribute}", which is not an attribute.`);
  }
  return valueAt(tuple, position);
}

function compareValues(left: Value, op: Comparison, right: Value): boolean {
  if (op === "=") {
    return left === right;
  }
  if (op === "≠") {
    return left !== right;
  }
  if (typeof left !== typeof right) {
    throw new Error(`${show(left)} ${op} ${show(right)} compares a number with a text.`);
  }
  switch (op) {
    case "<":
      return left < right;
    case "≤":
      return left <= right;
    case ">":
      return left > right;
    case "≥":
      return left >= right;
  }
}
