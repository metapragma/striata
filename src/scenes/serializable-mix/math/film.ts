/**
 * The shots of the scene, in order. A shot is the state of the picture at a
 * moment of rest. The timeline goes from shot to shot.
 */
import {
  ADA_FIRST,
  BEN_FIRST,
  BOTH_ADD,
  endsOf,
  GOOD,
  HALVES,
  inConflict,
  type Mix,
  type Person,
  pricesOf,
  START,
  STEP_IDS,
  STUCK,
  type StepId,
  swapped,
  type Where,
  WRONG,
} from "./mix";

export type OfSteps = Readonly<Record<StepId, number>>;

/** The number between the two steps on a price: the first step made it, and the second one needs it. */
const between = (mix: Mix, where: Where): number => pricesOf(mix, where, HALVES)[1] ?? START;
export const IN_THE_WAY = {
  good: between(GOOD, "shop"),
  shop: between(STUCK, "shop"),
  web: between(STUCK, "web"),
} as const;

export const NOTES = {
  step: "A step reads a price and writes it in one go.",
  benFinds: `Before Ada, Ben would find ${START}, not ${IN_THE_WAY.good}.`,
  conflict: "Two people, one price: a conflict.",
  same: `Ben still finds ${IN_THE_WAY.good}. Ada still finds ${START}.`,
  adaFinds: `Before Ben, Ada would find ${START}, not ${IN_THE_WAY.web}.`,
  orders: "Shop says Ada first. Web says Ben first.",
  still: `Still stuck, but any order gives ${endsOf(STUCK, BOTH_ADD).shop}.`,
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** All shots have the same parts, so a picture between two shots is a mix of their numbers. */
export interface Shot {
  /** The time of each step: 1 is the first time of the clock. `OUT`: the step is not there. */
  readonly at: OfSteps;
  /** 1: the scene talks about this step. 0: it does not. */
  readonly light: OfSteps;
  /** 1: the step pushes against the number before it. */
  readonly push: OfSteps;
  /** 1: the last prices show. 0: a question mark is at their place. */
  readonly known: number;
  /** 1: Ben adds. 0: Ben halves the price. */
  readonly adds: number;
  /** 1: the words "swap" show between the times. */
  readonly swaps: number;
  /** 1: the possible answers to "Can this one slide apart?" show. */
  readonly choices: number;
  /** 1: the words say that this person is first. */
  readonly first: Readonly<Record<Person, number>>;
  /** 1: these words are the answer. */
  readonly answer: number;
  readonly notes: Readonly<Record<NoteId, number>>;
}

/** The time of a step that is not there. It is after all times of the clock. */
export const OUT = 5.6;
/** The count of the times on the clock. */
export const TIMES = STEP_IDS.length;
/** How far a step moves when it pushes against a number that is in the way, and how far it goes back before that. */
export const PUSHED = 0.03;
const BACK = 0.12;

const all = <Key extends string>(keys: readonly Key[], value: (key: Key) => number) =>
  Object.fromEntries(keys.map((key) => [key, value(key)])) as Readonly<Record<Key, number>>;

const lightOn = (steps: Mix): OfSteps => all(STEP_IDS, (id) => (steps.includes(id) ? 1 : 0));
const note = (shown: NoteId | null) => all(NOTE_IDS, (id) => (id === shown ? 1 : 0));

/** The first `count` steps of a mix are there. */
function after(mix: Mix, count: number): OfSteps {
  return all(STEP_IDS, (id) => {
    const place = mix.indexOf(id);
    return place >= 0 && place < count ? place + 1 : OUT;
  });
}

const EMPTY: Shot = {
  at: after([], 0),
  light: lightOn(STEP_IDS),
  push: lightOn([]),
  known: 1,
  adds: 0,
  swaps: 0,
  choices: 0,
  first: { Ada: 0, Ben: 0 },
  answer: 0,
  notes: note(null),
};

type Change = Partial<Shot>;

/** The steps of a mix come one after the other. */
const comes = (name: string, mix: Mix, more: Change = {}): [string, Shot][] =>
  mix.map((_, i) => [`${name} ${i + 1}`, { ...EMPTY, at: after(mix, i + 1), ...more }]);

/** The steps go out together, so that no step comes over another one. Then all of them are ready to come again. */
const leaves = (name: string, mix: Mix, last: Change = {}): [string, Shot][] => [
  [
    name,
    {
      ...EMPTY,
      at: all(STEP_IDS, (id) => OUT + mix.indexOf(id)),
      ...last,
    },
  ],
  [`${name}, empty`, { ...EMPTY, ...last }],
];

const whole = (mix: Mix, more: Change = {}): Shot => ({
  ...EMPTY,
  at: after(mix, mix.length),
  ...more,
});

/** Two neighbours are bright. */
const pair = (mix: Mix, i: number): Shot => whole(mix, { light: lightOn(mix.slice(i, i + 2)) });

/** A step pushes to go before the other person's step on the same price. A number is in the way. */
function pushes(mix: Mix, id: StepId, shown: NoteId, more: Change = {}): Shot {
  const other = STEP_IDS.filter((step) => inConflict(step, id));
  const rest = whole(mix, { light: lightOn([id, ...other]), notes: note(shown), ...more });
  return {
    ...rest,
    at: { ...rest.at, [id]: rest.at[id] - PUSHED },
    push: lightOn([id]),
  };
}

/** The step goes back a little, to push again. */
const goesBack = (shot: Shot, mix: Mix, id: StepId): Shot => ({
  ...shot,
  at: { ...after(mix, mix.length), [id]: mix.indexOf(id) + 1 + BACK },
  push: lightOn([]),
});

const stops = (shot: Shot, mix: Mix): Shot => ({
  ...shot,
  at: after(mix, mix.length),
  push: lightOn([]),
});

/** The second swap is free: the two steps work on two prices. */
export const FREE_SWAP = 2;
export const APART: Mix = swapped(GOOD, FREE_SWAP - 1);

/** A step pushes two times against the number that is in its way, and stops. */
function tries(
  name: string,
  mix: Mix,
  id: StepId,
  shown: NoteId,
  more: Change = {},
): [string, Shot][] {
  const push = pushes(mix, id, shown, more);
  const back = goesBack(push, mix, id);
  return [
    [`${name} back`, back],
    [name, push],
    [`${name} back again`, back],
    [`${name} again`, push],
    [`${name} is stuck`, stops(push, mix)],
  ];
}

/** After the first question, the pair is bright that the person chose. */
function film(swap: number): readonly (readonly [string, Shot])[] {
  const same = GOOD.slice(FREE_SWAP - 1, FREE_SWAP + 1);
  return [
    ["price", EMPTY],

    ["ada shop", { ...EMPTY, at: after(ADA_FIRST, 1), notes: note("step") }],
    ["ada web", { ...EMPTY, at: after(ADA_FIRST, 2), notes: note("step") }],
    ["ben shop", { ...EMPTY, at: after(ADA_FIRST, 3) }],
    ["ben web", whole(ADA_FIRST)],
    ["ada first", whole(ADA_FIRST, { first: { Ada: 1, Ben: 0 } })],
    ...leaves("again", ADA_FIRST),
    ...comes("ben", BEN_FIRST),
    ["ben first", whole(BEN_FIRST, { first: { Ada: 0, Ben: 1 } })],

    ...leaves("same time", BEN_FIRST),
    ...comes("wrong", WRONG),

    ...leaves("another", WRONG),
    ...comes("good", GOOD),
    ["pair 1", pair(GOOD, 0)],
    ["pair 2", pair(GOOD, 1)],
    ["pair 3", pair(GOOD, 2)],
    ["which swap", whole(GOOD, { swaps: 1 })],
    ["chosen", swap === 0 ? whole(GOOD) : pair(GOOD, swap - 1)],
    ...tries("first pair", GOOD, "benShop", "benFinds"),
    ...tries("last pair", GOOD, "benWeb", "conflict"),
    ["this swap", pair(GOOD, FREE_SWAP - 1)],
    ["apart", whole(APART, { light: lightOn(same), notes: note("same") })],
    ["safe", whole(APART, { first: { Ada: 1, Ben: 0 }, answer: 1 })],

    ...leaves("one more", APART, { known: 0 }),
    ...comes("stuck", STUCK, { known: 0 }),
    ["can it", whole(STUCK, { known: 0, choices: 1 })],
    ["why", whole(STUCK, { known: 0 })],
    ...tries("web", STUCK, "adaWeb", "adaFinds", { known: 0 }),
    ...tries("shop", STUCK, "benShop", "benFinds", { known: 0 }),
    ["nobody", whole(STUCK, { known: 0, notes: note("orders") })],
    ["prices", whole(STUCK)],

    ["ben adds", whole(STUCK, { adds: 1, notes: note("still") })],

    ...leaves("last", STUCK),
    ...comes("last", GOOD),
    ["last apart", whole(APART)],
    ["name", whole(APART, { first: { Ada: 1, Ben: 0 }, answer: 1 })],
  ];
}

const FILMS = Array.from({ length: TIMES }, (_, swap) => film(swap));
const names = (FILMS[0] ?? []).map(([name]) => name);

/** The shots, after the person chose this swap. 0: none. */
export function shotsAfter(swap: number): readonly Shot[] {
  return (FILMS[swap] ?? FILMS[0] ?? []).map(([, shot]) => shot);
}

/** The number of a shot, for the timeline. */
export function shotOf(name: string): number {
  const found = names.indexOf(name);
  if (found < 0 || names.lastIndexOf(name) !== found) {
    throw new Error(`The scene needs one shot "${name}".`);
  }
  return found;
}
