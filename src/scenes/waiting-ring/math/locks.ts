/**
 * Locks on things, and people who need two of them. A person takes one lock, then the other
 * one, keeps both until the work is done, and lets go of both. A lock has one holder.
 */

export type Person = "Ada" | "Ben" | "Cem" | "Dan";
export const PEOPLE: readonly Person[] = ["Ada", "Ben", "Cem", "Dan"];
export type Thing = "Hat" | "Shirt" | "Shoes" | "Bag";
export const THINGS: readonly Thing[] = ["Hat", "Shirt", "Shoes", "Bag"];

/** The two locks of a person, in the order in which the person takes them. */
export type Plan = readonly [first: Thing, second: Thing];
export type Plans = Readonly<Partial<Record<Person, Plan>>>;

/** Three people around three things, and a fourth person who also needs the hat. */
export const NEEDS: Readonly<Record<Person, Plan>> = {
  Ada: ["Hat", "Shirt"],
  Ben: ["Shirt", "Shoes"],
  Cem: ["Shoes", "Hat"],
  Dan: ["Bag", "Hat"],
};
export const turned = ([first, second]: Plan): Plan => [second, first];

/** The people of the ring, and the numbers of their things in the one order for all. */
export const RING = ["Ada", "Ben", "Cem"] as const satisfies readonly Person[];
export type Member = (typeof RING)[number];
export const LEVELS: readonly Thing[] = ["Shirt", "Shoes", "Hat"];
export const levelOf = (thing: Thing): number => LEVELS.indexOf(thing) + 1;
/** The plan goes from a lower number to a higher one. */
export const goesUp = ([first, second]: Plan): boolean => levelOf(first) < levelOf(second);
/** Each person takes the lower number first. */
export const RULED: Readonly<Record<Member, Plan>> = {
  Ada: ruled(NEEDS.Ada),
  Ben: ruled(NEEDS.Ben),
  Cem: ruled(NEEDS.Cem),
};
function ruled(plan: Plan): Plan {
  return goesUp(plan) ? plan : turned(plan);
}

/** What each person has now: no lock, the first one, or both. A person who is not in the list has nothing and wants nothing. */
export type Held = Readonly<Partial<Record<Person, 0 | 1 | 2>>>;

/** Who has the lock of a thing. */
export function holderOf(thing: Thing, plans: Plans, held: Held): Person | null {
  return (
    PEOPLE.find((person) => plans[person]?.slice(0, held[person] ?? 0).includes(thing)) ?? null
  );
}

/** For a person who waits: the thing, and who has it. Null: the person can go on, or wants nothing. */
export function waitOf(
  person: Person,
  plans: Plans,
  held: Held,
): { readonly thing: Thing; readonly holder: Person } | null {
  const count = held[person];
  const thing = count === undefined || count === 2 ? undefined : plans[person]?.[count];
  const holder = thing === undefined ? null : holderOf(thing, plans, held);
  return thing === undefined || holder === null ? null : { thing, holder };
}

/** The people on a ring of waiting: the way from holder to holder comes back to them. */
export function onRing(plans: Plans, held: Held): readonly Person[] {
  return PEOPLE.filter((start) => {
    const seen = new Set<Person>();
    let next = waitOf(start, plans, held)?.holder;
    while (next !== undefined && next !== start && !seen.has(next)) {
      seen.add(next);
      next = waitOf(next, plans, held)?.holder;
    }
    return next === start;
  });
}

/** All start at the same time and take their first lock. If two want the same one, the first in the alphabet gets it. */
export function allStart(plans: Plans): Held {
  const held: Partial<Record<Person, 0 | 1 | 2>> = {};
  for (const person of PEOPLE) {
    const plan = plans[person];
    if (plan !== undefined) {
      held[person] = holderOf(plan[0], plans, held) === null ? 1 : 0;
    }
  }
  return held;
}

/**
 * The people who get done, in this order. If more than one can go on, the person who has the
 * highest number does. This is one of the possible courses.
 */
export function endOf(plans: Plans, start: Held): readonly Person[] {
  const done: Person[] = [];
  let held = start;
  const highest = (person: Person): number =>
    Math.max(0, ...(plans[person]?.slice(0, held[person] ?? 0) ?? []).map(levelOf));
  const nextOne = (): Person | undefined =>
    PEOPLE.filter(
      (person) => held[person] !== undefined && waitOf(person, plans, held) === null,
    ).sort((a, b) => highest(b) - highest(a))[0];
  for (let next = nextOne(); next !== undefined; next = nextOne()) {
    const { [next]: count = 0, ...others } = held;
    if (count === 2) {
      done.push(next);
      held = others;
    } else {
      held = { ...held, [next]: count === 0 ? 1 : 2 };
    }
  }
  return done;
}
