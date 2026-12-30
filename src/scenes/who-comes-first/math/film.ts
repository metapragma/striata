/**
 * The shots of the scene, in order. A shot is the state of the picture at a
 * moment of rest. The timeline goes from shot to shot.
 */
import { forAll, lit, numberOf } from "../../../math/shots";
import {
  arrowsOf,
  GOOD,
  type Mix,
  orderOf,
  PEOPLE,
  type Person,
  PLACES,
  RING,
  STEPS,
  type StepId,
  type Turns,
  takingTurns,
  turned,
  type Where,
} from "./mix";

export type OfSteps = Readonly<Record<StepId, number>>;
export type OfPeople = Readonly<Record<Person, number>>;
export type OfPrices = Readonly<Record<Where, number>>;

const ORDER = orderOf(arrowsOf(GOOD)) ?? [];
/** The good mix after its steps slide apart. */
export const TURNS: Mix = takingTurns(ORDER);
const [WINNER = "Cem"] = ORDER;

export const NOTES = {
  places: "In the shop, on the web, and in the app.",
  box: "Each step: one person changes one price.",
  turns: "When people take turns, the prices are right.",
  step: "A step reads a price and writes a new one.",
  started: `On the clock, ${GOOD[0]?.person} was first. In turns, ${WINNER} is.`,
  same: "The shop and the web did not change.",
  serializable: "Serializable: as good as taking turns.",
  luck: "By luck, they can still be right.",
  click: "Click on a price to turn its arrow.",
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** All shots have the same parts, so a picture between two shots is a mix of their numbers. */
export interface Shot {
  /** The time of each step: 1 is the first time of the clock. `OUT`: the step is not there. */
  readonly at: OfSteps;
  /** 1: the scene talks about this step. 0: it does not. */
  readonly light: OfSteps;
  /** 1: the times of the clock show. 0: the steps do not lie at their true times. */
  readonly clock: number;
  /** 1: the grooves are shorter, and the people have room beside them. */
  readonly beside: number;
  /** How far the arrow at each price has grown, from the first step to the second one. */
  readonly link: OfPrices;
  /** How far a copy of the two steps at a price has come to the circles of the people. */
  readonly fly: OfPrices;
  /** 1: the scene talks about this person, and about the arrow of this price between the people. */
  readonly person: OfPeople;
  readonly arrow: OfPrices;
  /** 1: the people stand in a row, one after the other. */
  readonly row: number;
  /** 1: the words say who comes first, and who comes then. */
  readonly order: number;
  /** 1: the answer "Nobody" shows. */
  readonly nobody: number;
  /** 1: the names of the prices are buttons. */
  readonly buttons: number;
  readonly notes: Readonly<Record<NoteId, number>>;
}

/** The count of the times on the clock. */
export const TIMES = STEPS.length;
/** The time of a step that is not there. It is after all times of the clock. */
export const OUT = TIMES + 1.4;

const STEP_IDS = STEPS.map(({ id }) => id);
const note = (shown: NoteId | null) => lit(NOTE_IDS, shown === null ? [] : [shown]);

/** The time of each step in a mix. The steps after the first `count` are not there yet. */
function timesOf(mix: Mix, count = mix.length): OfSteps {
  return forAll(STEP_IDS, (id) => {
    const place = mix.findIndex((step) => step.id === id);
    return place < count ? place + 1 : OUT;
  });
}

const EMPTY: Shot = {
  at: timesOf(GOOD, 0),
  light: lit(STEP_IDS, STEP_IDS),
  clock: 1,
  beside: 0,
  link: lit(PLACES, []),
  fly: lit(PLACES, []),
  person: lit(PEOPLE, PEOPLE),
  arrow: lit(PLACES, PLACES),
  row: 0,
  order: 0,
  nobody: 0,
  buttons: 0,
  notes: note(null),
};

type Change = Partial<Shot>;

/** Only the steps at these prices are bright. */
const atPrices = (...places: readonly Where[]): OfSteps =>
  forAll(STEP_IDS, (id) => (places.some((where) => id.endsWith(where)) ? 1 : 0));

/** The first arrows are there: in the grooves, and between the people. */
const first = (count: number): OfPrices => lit(PLACES, PLACES.slice(0, count));

/** All three arrows are there, in a mix. */
const whole = (mix: Mix, more: Change = {}): Shot => ({
  ...EMPTY,
  at: timesOf(mix),
  beside: 1,
  link: first(PLACES.length),
  fly: first(PLACES.length),
  ...more,
});

/** Only these arrows and the people at them are bright, in the grooves and between the people. */
function about(mix: Mix, places: readonly Where[], people: readonly Person[] = []): Change {
  const arrows = arrowsOf(mix).filter(({ where }) => places.includes(where));
  const ends = arrows.flatMap(({ from, to }) => [from, to]);
  return {
    light: atPrices(...places),
    arrow: lit(PLACES, places),
    person: lit(PEOPLE, [...people, ...ends]),
  };
}

/** After an answer, the scene looks at the person that was chosen, and at the arrows that go to this person. */
function chosen(mix: Mix, answer: number): Change {
  const person = PEOPLE[answer - 1];
  if (person === undefined) {
    return {};
  }
  const before = arrowsOf(mix).filter(({ to }) => to === person);
  return about(
    mix,
    before.map(({ where }) => where),
    [person],
  );
}

/** The scene asks again without this person: only the other people and the arrows between them are bright. */
function withoutPerson(mix: Mix, person: Person): Change {
  const between = arrowsOf(mix).filter(({ from, to }) => from !== person && to !== person);
  return {
    light: atPrices(),
    arrow: lit(
      PLACES,
      between.map(({ where }) => where),
    ),
    person: lit(
      PEOPLE,
      PEOPLE.filter((other) => other !== person),
    ),
  };
}

export const LAST_PRICE: Where = "app";

/** Without the arrow of the last price, and without its two steps. They come in again in the other order. */
function without(gone: number): Shot {
  const at = timesOf(RING);
  const steps = RING.filter(({ where }) => where === LAST_PRICE);
  return whole(RING, {
    at: {
      ...at,
      ...Object.fromEntries(steps.slice(steps.length - gone).map(({ id }) => [id, OUT])),
    },
    link: lit(PLACES, ["shop", "web"]),
    ...about(RING, [LAST_PRICE]),
    notes: note("same"),
  });
}

/** The arrow after an arrow, around the ring, from the first price on. */
function aroundRing(): readonly Where[] {
  const arrows = arrowsOf(RING);
  return arrows.reduce<readonly Where[]>(
    (way) => {
      const last = arrows.find(({ where }) => where === way.at(-1));
      const next = arrows.find(({ from }) => from === last?.to);
      return next === undefined || way.includes(next.where) ? way : [...way, next.where];
    },
    PLACES.slice(0, 1),
  );
}
export const AROUND = aroundRing();

/** `one` and `two`: the answers to the two questions. 0: none. */
function film(one: number, two: number): readonly (readonly [string, Shot])[] {
  const mixed = { ...EMPTY, at: timesOf(GOOD) };
  return [
    ["empty", { ...EMPTY, notes: note("places") }],
    ...GOOD.map((_, i): [string, Shot] => [
      `step ${i + 1}`,
      { ...EMPTY, at: timesOf(GOOD, i + 1), notes: note("box") },
    ]),
    ["turns", { ...mixed, notes: note("turns") }],

    ["shop", { ...mixed, light: atPrices("shop"), notes: note("step") }],
    ["shop arrow", { ...mixed, light: atPrices("shop"), link: first(1), notes: note("step") }],
    ["web", { ...mixed, light: atPrices("web"), link: first(1) }],
    ["web arrow", { ...mixed, light: atPrices("web"), link: first(2) }],
    ["app", { ...mixed, light: atPrices("app"), link: first(2) }],
    ["app arrow", { ...mixed, light: atPrices("app"), link: first(3) }],

    ["ready", { ...mixed, beside: 1, link: first(3) }],
    ["fly 1", whole(GOOD, { fly: first(1) })],
    ["fly 2", whole(GOOD, { fly: first(2) })],
    ["fly 3", whole(GOOD)],
    ["who", whole(GOOD, { light: atPrices(), nobody: 1 })],
    ["chosen", whole(GOOD, { ...chosen(GOOD, one) })],
    ["winner", whole(GOOD, { light: atPrices(), person: lit(PEOPLE, [WINNER]) })],
    ["next", whole(GOOD, { ...withoutPerson(GOOD, WINNER) })],
    ["row", whole(GOOD, { light: atPrices(), row: 1 })],
    ["apart", whole(TURNS, { row: 1, clock: 0 })],
    ["order", whole(TURNS, { row: 1, clock: 0, order: 1 })],
    ["started", whole(TURNS, { row: 1, clock: 0, order: 1, notes: note("started") })],

    ["back", whole(GOOD)],
    ["app away", whole(GOOD, { link: first(2), ...about(GOOD, ["app"]) })],
    ["app out", outOf(GOOD)],
    ["app empty", without(2)],
    ["app first", without(1)],
    ["app second", without(0)],
    ["app turned", { ...without(0), link: first(3) }],
    ["who now", whole(RING, { light: atPrices(), nobody: 1 })],
    ["chosen now", whole(RING, { ...chosen(RING, two) })],
    ["each", whole(RING, { light: atPrices() })],
    ...AROUND.map((where): [string, Shot] => [
      `around ${where}`,
      whole(RING, { ...about(RING, [where]) }),
    ]),
    ["ring", whole(RING, { light: atPrices() })],
    ["stuck", whole(RING)],

    ["graph", whole(RING, { light: atPrices() })],
    ["name", whole(RING, { light: atPrices(), notes: note("serializable") })],
    ["luck", whole(RING, { notes: note("luck") })],

    ["try", whole(RING, { buttons: 1, notes: note("click") })],
  ];
}

/** The two steps at the last price go out at the end of the groove. The second one goes first. */
function outOf(mix: Mix): Shot {
  const steps = mix.filter(({ where }) => where === LAST_PRICE);
  return whole(mix, {
    at: {
      ...timesOf(mix),
      ...Object.fromEntries(steps.map(({ id }, i) => [id, OUT + 1.6 * i])),
    },
    link: first(2),
    ...about(mix, [LAST_PRICE]),
    notes: note("same"),
  });
}

const ANSWERS = [0, 1, 2, 3, 4] as const;
const FILMS = ANSWERS.map((one) => ANSWERS.map((two) => film(one, two)));
const names = (FILMS[0]?.[0] ?? []).map(([name]) => name);

/** The shots after these answers to the two questions. 0: no answer. */
export function shotsAfter(one: number, two: number): readonly Shot[] {
  return (FILMS[one]?.[two] ?? []).map(([, shot]) => shot);
}

/** The person has turned some arrows. */
export function afterTurns(turns: Turns): Shot {
  const mix = turned(turns);
  return whole(mix, { buttons: 1, order: orderOf(arrowsOf(mix)) === null ? 0 : 1 });
}

/** The number of a shot, for the timeline. */
export const shotOf = (name: string): number => numberOf(names, name);
