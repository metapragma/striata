/**
 * The rules of the bakery. A table has room for one bread. A customer wants one bread, and a baker
 * brings one. Only one person is inside at a time, and only this person can use the table. Who can do
 * nothing goes to the bench and sleeps. A call moves a sleeper to the end of the line, and not inside.
 */
export type Customer = "Ada" | "Cid";
export type Baker = "Ben" | "Dan";
export type Person = Customer | Baker;
export const BAKERS: readonly Baker[] = ["Ben", "Dan"];
export const PEOPLE: readonly Person[] = ["Ada", "Cid", ...BAKERS];

export const isBaker = (person: Person): person is Baker => person === "Ben" || person === "Dan";

/** Where everybody is, and who has each bread. A person who is at no place is not in the story now. */
export interface Bakery {
  /** The first one goes in next. */
  readonly line: readonly Person[];
  readonly inside: Person | null;
  readonly bench: readonly Person[];
  readonly out: readonly Person[];
  /** The people on the bench who are awake already. */
  readonly called: readonly Person[];
  /** A bread has the name of its baker. */
  readonly breads: Readonly<Record<Baker, Person | "table">>;
}

export type Move = (now: Bakery) => Bakery;

const onTable = ({ breads }: Bakery): Baker | undefined =>
  BAKERS.find((baker) => breads[baker] === "table");

export const NOBODY: Bakery = {
  line: [],
  inside: null,
  bench: [],
  out: [],
  called: [],
  breads: { Ben: "Ben", Dan: "Dan" },
};
/** Customers who came to an empty table, and sleep now. */
export const asleep = (...bench: readonly Customer[]): Bakery => ({ ...NOBODY, bench });

/** The person inside. A move of nobody is an error in the story. */
const insideOf = ({ inside }: Bakery): Person => {
  if (inside === null) {
    throw new Error("Nobody is inside.");
  }
  return inside;
};

export const comes =
  (person: Person): Move =>
  (now) => ({ ...now, line: [...now.line, person] });

/** The first one of the line goes in. The room must be free. */
export const enters: Move = (now) => {
  const [first, ...line] = now.line;
  if (now.inside !== null || first === undefined) {
    throw new Error("Nobody can go in.");
  }
  return { ...now, inside: first, line };
};

/** The person inside takes the bread from the table, or puts one on it. Null: this person can do nothing. */
export function acts(now: Bakery): Bakery | null {
  const person = insideOf(now);
  const bread = onTable(now);
  if (isBaker(person)) {
    return bread === undefined ? { ...now, breads: { ...now.breads, [person]: "table" } } : null;
  }
  return bread === undefined ? null : { ...now, breads: { ...now.breads, [bread]: person } };
}

/** The person inside wakes people on the bench. They are still on it. */
export const calls =
  (...people: readonly Person[]): Move =>
  (now) => ({ ...now, called: people.filter((person) => now.bench.includes(person)) });

/** The people who are awake now go from the bench to the end of the line. */
export const joins: Move = (now) => ({
  ...now,
  line: [...now.line, ...now.called],
  bench: now.bench.filter((person) => !now.called.includes(person)),
  called: [],
});

export const leaves: Move = (now) => ({
  ...now,
  inside: null,
  out: [...now.out, insideOf(now)],
});

/** The person inside can do nothing, and goes to the bench. The room is free again. */
export const sleeps: Move = (now) => ({
  ...now,
  inside: null,
  bench: [...now.bench, insideOf(now)],
});

/** Whom the call of Ada wakes in the last step. With two benches, it goes to the bench of the bakers. */
export type Wake = "Cid" | "Dan" | "both" | "benches";
export const WAKES: readonly Wake[] = ["Cid", "Dan", "both", "benches"];

/** A person was inside, and could do something there, or not. */
export interface Visit {
  readonly person: Person;
  readonly acts: boolean;
}

/** Whom a later call wakes: all sleepers, or one. Then it is the first one of the bench. */
const heard = (now: Bakery, wake: Wake): readonly Person[] => {
  const caller = insideOf(now);
  if (wake === "both") {
    return now.bench;
  }
  const bench =
    wake === "benches"
      ? now.bench.filter((person) => isBaker(person) !== isBaker(caller))
      : now.bench;
  return bench.slice(0, 1);
};

/**
 * All that happens from a call to the end, when nobody is in the line and nobody is inside. If
 * the call wakes one person by name, only this first call does so.
 */
export function endOf(
  start: Bakery,
  wake: Wake,
): { readonly now: Bakery; readonly visits: readonly Visit[] } {
  const first = wake === "Cid" || wake === "Dan" ? [wake] : heard(start, wake);
  let now = leaves(joins(calls(...first)(start)));
  const visits: Visit[] = [];
  for (let person = now.line[0]; person !== undefined; person = now.line[0]) {
    now = enters(now);
    const done = acts(now);
    visits.push({ person, acts: done !== null });
    now = done === null ? sleeps(now) : leaves(joins(calls(...heard(done, wake))(done)));
  }
  return { now, visits };
}
