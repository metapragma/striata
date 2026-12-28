/**
 * Two people work at the same time. Each of them changes both prices of a shirt,
 * the one in the shop and the one on the web. A step reads one price and writes
 * a new one, and nobody comes between the two.
 */

export type Person = "Ada" | "Ben";
export type Where = "shop" | "web";

export interface Step {
  readonly person: Person;
  readonly where: Where;
}

export const PLACES: readonly Where[] = ["shop", "web"];
export const PEOPLE: readonly Person[] = ["Ada", "Ben"];

/** All steps, by their names. */
export const STEPS = {
  adaShop: { person: "Ada", where: "shop" },
  adaWeb: { person: "Ada", where: "web" },
  benShop: { person: "Ben", where: "shop" },
  benWeb: { person: "Ben", where: "web" },
} as const satisfies Record<string, Step>;

export type StepId = keyof typeof STEPS;
export const STEP_IDS = Object.keys(STEPS) as readonly StepId[];

/** The four steps in the order of time. */
export type Mix = readonly StepId[];

/** What a person does with a price. */
export interface Change {
  readonly words: string;
  readonly run: (price: number) => number;
}

export type Work = Readonly<Record<Person, Change>>;

export const START = 60;

const add = (amount: number): Change => ({
  words: `+ ${amount}`,
  run: (price) => price + amount,
});

export const ADDS = 20;
/** Ben halves the price. In this work the order matters. */
export const HALVES: Work = {
  Ada: add(ADDS),
  Ben: { words: "half", run: (price) => price / 2 },
};
export const ADDS_TOO = 10;
/** Ben adds, too. The order of two additions does not matter. */
export const BOTH_ADD: Work = { ...HALVES, Ben: add(ADDS_TOO) };

/** The numbers of one price: the start, and then the number after each step on it. */
export function pricesOf(mix: Mix, where: Where, work: Work, start = START): readonly number[] {
  const prices = [start];
  for (const id of mix) {
    const { person, where: own } = STEPS[id];
    if (own === where) {
      prices.push(work[person].run(prices.at(-1) ?? start));
    }
  }
  return prices;
}

export type Ends = Readonly<Record<Where, number>>;

/** The two prices after all steps. */
export function endsOf(mix: Mix, work: Work, start = START): Ends {
  const end = (where: Where): number => pricesOf(mix, where, work, start).at(-1) ?? start;
  return { shop: end("shop"), web: end("web") };
}

/** Two steps of two people are in conflict if they work on the same price. Each step writes. */
export function inConflict(a: StepId, b: StepId): boolean {
  return STEPS[a].person !== STEPS[b].person && STEPS[a].where === STEPS[b].where;
}

/** Two neighbours in time can change places. A person keeps the order of the own steps. */
export function canSwap(a: StepId, b: StepId): boolean {
  return STEPS[a].person !== STEPS[b].person && !inConflict(a, b);
}

/** The mix after its steps `i` and `i + 1` change places. */
export function swapped(mix: Mix, i: number): Mix {
  const [a, b] = [mix[i], mix[i + 1]];
  return a === undefined || b === undefined ? mix : [...mix.slice(0, i), b, a, ...mix.slice(i + 2)];
}

/** Who is first at a price. */
export function firstAt(mix: Mix, where: Where): Person | null {
  const id = mix.find((step) => STEPS[step].where === where);
  return id === undefined ? null : STEPS[id].person;
}

/** The person who is first at both prices, or null. Then the mix is stuck. */
export function firstOf(mix: Mix): Person | null {
  const [first, ...others] = PLACES.map((where) => firstAt(mix, where));
  return first !== undefined && others.every((person) => person === first) ? first : null;
}

/** The mixes of the scene. In each of them, both people start in the shop. */
export const ADA_FIRST: Mix = ["adaShop", "adaWeb", "benShop", "benWeb"];
export const BEN_FIRST: Mix = ["benShop", "benWeb", "adaShop", "adaWeb"];
export const WRONG: Mix = ["benShop", "adaShop", "adaWeb", "benWeb"];
export const GOOD: Mix = ["adaShop", "benShop", "adaWeb", "benWeb"];
export const STUCK: Mix = ["adaShop", "benShop", "benWeb", "adaWeb"];
