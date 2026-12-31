/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmOf, forAll, lit, shotsFrom } from "../../../math/film";
import { type Both, FIELDS, type Field, fill, type RecordType, SIDES, type Side } from "./program";

/** The parts of a note. On a phone, each part has its own line. */
export const NOTES = {
  languages: [
    "This is so in languages with such rests.",
    "TypeScript asks less: x must only fit both.",
  ],
  unknown: ["“?” stands for all other fields.", "Nobody knows them yet."],
  typescript: ["TypeScript needs no T here. You write", "{ id: number } & { city: string }."],
  others: ["This record has", "no more fields."],
  written: ["A person can write such a type", "by hand."],
  only: ["At the left, all others are absent.", "So S has no others, too."],
  permits: ["TypeScript gives no error here:", "there, x can have more fields."],
  own: [
    "A click adds a field or a rest, or takes it",
    "away. The field that the code reads stays.",
  ],
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** Lines of text: the three functions, a record with its call, and the types of the last two steps. */
export const LINES = ["nextId", "loud", "pair", "call", "types"] as const;
export type LineId = (typeof LINES)[number];

/** All numbers go from 0 to 1, if there is no other word. */
export interface Shot {
  readonly lines: Readonly<Record<LineId, number>>;
  /** The names above the columns, and the fields that each type names. */
  readonly own: Both<number>;
  /** The rest of each type as one closed tile. */
  readonly rest: Both<number>;
  /** The type has no rest: an empty place for each other name. */
  readonly none: Both<number>;
  /** The closed tile is open, and shows what the rest holds. */
  readonly open: Both<number>;
  /** The field goes from the type that names it into the rest of the other type. */
  readonly given: Readonly<Record<Field, number>>;
  /** 0: in each rest, the others are not known. 1: they are one new rest. */
  readonly shared: number;
  /** What a rest is, as text. */
  readonly facts: Both<number>;
  /** 0: two types. 1: one type. */
  readonly merged: number;
  /** The new rest holds the field of a record. */
  readonly used: number;
  /** The rows in which the two types cannot be equal are bright, if there are such rows. */
  readonly clash: number;
  /** What the compiler says: the type of `x` in `pair`, and if the two types are equal. */
  readonly says: number;
  readonly bright: Both<number>;
  readonly notes: Readonly<Record<NoteId, number>>;
  readonly answer: number;
  readonly ask: number;
  /** 1: the person changes the two types. */
  readonly free: number;
}

const lines = (...ids: readonly LineId[]) => ({ lines: lit(LINES, ids) });
const note = (id: NoteId) => ({ notes: lit(NOTE_IDS, [id]) });
const both = (left: number, right: number): Both<number> => ({ left, right });
const bright = (...sides: readonly Side[]) => ({ bright: lit(SIDES, sides) });
const ALL = bright("left", "right");
const given = (...fields: readonly Field[]) => ({ given: lit(FIELDS, fields) });

const START: Shot = {
  ...lines("nextId"),
  own: both(0, 0),
  rest: both(0, 0),
  none: both(0, 0),
  open: both(0, 0),
  ...given(),
  shared: 0,
  facts: both(0, 0),
  merged: 0,
  used: 0,
  clash: 0,
  says: 0,
  ...ALL,
  notes: lit(NOTE_IDS, []),
  answer: 0,
  ask: 0,
  free: 0,
};
const ONCE = { notes: forAll(NOTE_IDS, () => 0), ask: 0, answer: 0 };

export const FILM = filmOf<Shot>(
  shotsFrom<Shot>(START, ONCE, [
    ["code", {}],
    ["left", { own: both(1, 0) }],
    ["left rest", { rest: both(1, 0) }],
    ["right", { ...lines("nextId", "loud"), own: both(1, 1), ...bright("right") }],
    ["right rest", { rest: both(1, 1) }],
    ["pair", { ...lines("nextId", "loud", "pair"), ...ALL }],
    ["equal", note("languages")],

    ["one names", bright("left")],
    ["ask", { ask: 1, ...ALL }],
    ["id", { open: both(0, 1), ...given("id"), ...ALL, ...note("unknown") }],
    ["city", { open: both(1, 1), ...given("id", "city") }],

    ["shared", { shared: 1 }],
    ["fact R", { facts: both(1, 0), ...bright("left") }],
    ["fact S", { facts: both(1, 1), ...bright("right") }],
    ["answer", { answer: 1, ...ALL }],

    ["merged", { merged: 1, facts: both(0, 0), ...note("typescript") }],
    ["used", { used: 1, ...lines("nextId", "loud", "pair", "call"), ...note("others") }],

    ["back", { ...lines("types"), merged: 0, used: 0, shared: 0, open: both(0, 0), ...given() }],
    [
      "closed",
      {
        rest: both(0, 1),
        none: both(1, 0),
        ...bright("left"),
        ...note("written"),
      },
    ],
    ["id again", { open: both(0, 1), ...given("id"), ...ALL, ...note("only") }],
    ["absent", { clash: 1 }],
    ["error", { says: 1, ...note("permits") }],

    ["try", { free: 1, ...note("own") }],
  ]),
);

/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;

/** The picture of two types of the person in the last step. */
export function tried(types: Both<RecordType>): Shot {
  const each = (value: (type: RecordType) => boolean): Both<number> =>
    both(value(types.left) ? 1 : 0, value(types.right) ? 1 : 0);
  return {
    ...FILM.at(shotOf("try")),
    rest: each(({ rest }) => rest),
    open: each(({ rest }) => rest),
    none: each(({ rest }) => !rest),
    ...given(...FIELDS),
    shared: fill(types).isOpen ? 1 : 0,
  };
}
