/**
 * A function that sets the field `id` of a record and keeps all others, and three types for it.
 *
 *     setId = (x) => ({ ...x, id: 1 })
 *
 * A record type says for each name: this field is present and has a type, or it is absent.
 */

/** The names in the picture. "others" stands for all names that are not in the picture. */
export const NAMES = ["id", "city", "size", "others"] as const;
export type Name = (typeof NAMES)[number];
/** The names that a person can put into a record. */
export const FIELDS = ["id", "city", "size"] as const;
export type Field = (typeof FIELDS)[number];

export type Known = "int" | "text";
/** The type of a field. `null`: the field is absent. */
export type Entry = Known | null;
export type Fields = Readonly<Record<Name, Entry>>;
const NONE: Fields = { id: null, city: null, size: null, others: null };

/** Which of the fields a record has. In this scene, each field has always the same type. */
export type Has = Readonly<Record<Field, boolean>>;
const TYPES: Readonly<Record<Field, Known>> = { id: "text", city: "text", size: "int" };
/** The values of the fields, as in the code, and the value that the function sets. */
export const VALUES: Readonly<Record<Field, string>> = { id: '"a7"', city: '"Rio"', size: "3" };
export const NEW_ID = "1";

export const typeOf = (has: Has): Fields => ({
  ...NONE,
  id: has.id ? TYPES.id : null,
  city: has.city ? TYPES.city : null,
  size: has.size ? TYPES.size : null,
});

/** The record in the code. */
export const codeOf = (has: Has): string => {
  const fields = FIELDS.filter((field) => has[field]).map((field) => `${field}: ${VALUES[field]}`);
  return fields.length === 0 ? "{ }" : `{ ${fields.join(", ")} }`;
};

/**
 * The types of the function. "exact": the input has only `city`, and the output has only `id` and `city`.
 * "loose": any record goes in, and a record with an `id` comes out. The type says nothing about the others.
 * "rest": all fields that are not `id` have one name, and this name is in the input and in the output.
 */
export const RULES = ["exact", "loose", "rest"] as const;
export type Rule = (typeof RULES)[number];
export const EXACT: Has = { id: false, city: true, size: false };

export interface Verdict {
  /** The names for which the record is not what the type says. The call is an error if there is one. */
  readonly clashes: readonly Name[];
  /** What the compiler knows about the output. `null`: it knows that the field is absent. */
  readonly out: Fields;
  /** The names that the compiler knows nothing about. */
  readonly lost: readonly Name[];
}

/** `reads`: the function also reads `id`, and needs a text there. */
export function judge(rule: Rule, has: Has, reads = false): Verdict {
  const given = typeOf(has);
  const input = rule === "exact" ? typeOf(EXACT) : reads ? { ...given, id: TYPES.id } : given;
  return {
    clashes: NAMES.filter((name) => given[name] !== input[name]),
    out: rule === "loose" ? { ...NONE, id: "int" } : { ...input, id: "int" },
    lost: rule === "loose" ? NAMES.filter((name) => name !== "id") : [],
  };
}

/** The type forgets a field that the record has. */
export const forgets = (rule: Rule, has: Has): boolean =>
  judge(rule, has).lost.some((name) => typeOf(has)[name] !== null);
