/**
 * Three people change three prices at the same time. Each person changes two of
 * them, and each two people meet at one price. A step reads one price and writes
 * a new one, and nobody comes between the two.
 */

export type Person = "Ada" | "Ben" | "Cem";
export type Where = "shop" | "web" | "app";

export const PEOPLE: readonly Person[] = ["Ada", "Ben", "Cem"];
export const PLACES: readonly Where[] = ["shop", "web", "app"];

/** The two steps of each person, in the order in which this person does them. */
export const WORK: Readonly<Record<Person, readonly [Where, Where]>> = {
  Ada: ["shop", "web"],
  Ben: ["shop", "app"],
  Cem: ["web", "app"],
};

export type StepId = `${Person} ${Where}`;
export interface Step {
  readonly id: StepId;
  readonly person: Person;
  readonly where: Where;
}

export const STEPS: readonly Step[] = PEOPLE.flatMap((person) =>
  WORK[person].map((where) => ({ id: `${person} ${where}` as const, person, where })),
);
const stepsOf = (person: Person): readonly Step[] => STEPS.filter((step) => step.person === person);

/** The steps in the order of time. */
export type Mix = readonly Step[];

/** At a price, `from` comes first, and `to` uses the price that `from` wrote. */
export interface Arrow {
  readonly where: Where;
  readonly from: Person;
  readonly to: Person;
}

/** One arrow for each price: from the person who comes first there to the other one. */
export function arrowsOf(mix: Mix): readonly Arrow[] {
  return PLACES.map((where) => {
    const [first, second] = mix.filter((step) => step.where === where);
    if (first === undefined || second === undefined) {
      throw new Error(`Two people must meet at the price "${where}".`);
    }
    return { where, from: first.person, to: second.person };
  });
}

/**
 * The people in a row, so that each arrow goes forward. Null: there is no such
 * row, because the arrows make a ring.
 */
export function orderOf(arrows: readonly Arrow[]): readonly Person[] | null {
  const order: Person[] = [];
  while (order.length < PEOPLE.length) {
    const first = PEOPLE.find(
      (person) =>
        !order.includes(person) &&
        arrows.every(({ from, to }) => to !== person || order.includes(from)),
    );
    if (first === undefined) {
      return null;
    }
    order.push(first);
  }
  return order;
}

/** One person after the other, in this order. */
export const takingTurns = (order: readonly Person[]): Mix => order.flatMap(stepsOf);

/** All ways to mix some lists. Each list keeps its own order. */
function mixesOf(lists: readonly Mix[]): readonly Mix[] {
  const open = lists.filter((list) => list.length > 0);
  return open.length === 0
    ? [[]]
    : open.flatMap((list) =>
        mixesOf(open.map((other) => (other === list ? list.slice(1) : other))).map((rest) => [
          ...list.slice(0, 1),
          ...rest,
        ]),
      );
}

const mixOf = (...ids: readonly StepId[]): Mix =>
  ids.flatMap((id) => STEPS.filter((step) => step.id === id));

/** In this mix, the arrows make a ring. */
export const RING: Mix = mixOf("Ada shop", "Cem web", "Ben shop", "Ben app", "Ada web", "Cem app");
/** The same mix, but Cem comes before Ben at the last price. Nothing else is different. */
export const GOOD: Mix = mixOf("Ada shop", "Cem web", "Ben shop", "Cem app", "Ada web", "Ben app");

/** How different a mix is from the mix with the ring: first by the count of steps at another time, then by the way. */
function wayFromRing(mix: Mix): number {
  const ways = RING.map((step, i) => Math.abs(mix.indexOf(step) - i));
  return ways.filter((way) => way > 0).length * 100 + ways.reduce((sum, way) => sum + way, 0);
}

/** At which prices the other person is first now. */
export type Turns = Readonly<Record<Where, boolean>>;

/** The mix most like the one with the ring, in which these prices have the other person first. */
export function turned(turns: Turns): Mix {
  const wanted = arrowsOf(RING).map(({ where, from, to }) => (turns[where] ? to : from));
  const fitting = mixesOf(PEOPLE.map(stepsOf)).filter((mix) =>
    arrowsOf(mix).every(({ from }, i) => from === wanted[i]),
  );
  return fitting.reduce((best, mix) => (wayFromRing(mix) < wayFromRing(best) ? mix : best));
}
