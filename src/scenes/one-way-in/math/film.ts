/**
 * The shots of the scene, in order. A shot is the state of the picture at a moment of rest. The nine lines are in
 * their own table, in the document of their order, or in the document of their product. A closed document shows
 * only its start.
 */
import { filmOf, lit } from "../../../math/film";
import { mixAll, within } from "../../../math/motion";
import {
  ALL,
  holdersOf,
  LINE_PLACES,
  lineOf,
  linesWith,
  openedFor,
  otherSide,
  PRODUCTS,
  type Question,
  questionOf,
  type Side,
  type Store,
  storeOf,
} from "./orders";

/** What the large number counts. */
export const COUNTS = ["place", "document", "name"] as const;
export type Count = (typeof COUNTS)[number];

type Lights = Readonly<Record<number, number>>;
/** `at` 0: the parts of the list are still at the lines. */
export interface ListShot {
  readonly at: number;
  readonly there: number;
  readonly heads: Lights;
  readonly entries: Lights;
}
/** All shots have the same parts, so a picture between two shots is a mix of their numbers. */
export interface Shot {
  /** 1: the lines are in the documents of their orders, or of their products. Both 0: they are in their table. */
  readonly by: Readonly<Record<Side, number>>;
  /** 1: each line has the name of its customer, and the table of the orders is gone. */
  readonly named: number;
  /** 1: the words of a line can be read. In a document, its start can always be read. */
  readonly open: Lights;
  /** The light of the orders and of the products at the start of the documents. */
  readonly heads: Readonly<Record<Side, Lights>>;
  /** The light of the two parts of each line. */
  readonly parts: Readonly<Record<Side, Lights>>;
  /** For each product the numbers of its orders, and for each order its products. */
  readonly lists: Readonly<Record<Side, ListShot>>;
  /** 1: the large number shows. */
  readonly answer: number;
  readonly number: number;
  /** The place of its word in `COUNTS`. */
  readonly counts: number;
  /** 1: the questions of the person show. */
  readonly asks: number;
}

/** The parts that are bright. */
interface Bright {
  /** The orders and the products at the start of the documents. */
  readonly heads: Partial<Readonly<Record<Side, readonly number[]>>>;
  /** The lines of which the order, or the product, is bright. */
  readonly parts: Partial<Readonly<Record<Side, readonly number[]>>>;
  /** In the list: the starts of its rows, and the lines whose parts are bright. */
  readonly listed: readonly number[];
  readonly entries: readonly number[];
}
/** A moment of rest, in the words of the idea. */
interface Moment {
  readonly at: "tables" | Side;
  readonly named?: boolean;
  /** The lines that can be read. Without this, all of them. */
  readonly open?: readonly number[];
  /** The list of the other side. The two tables have the one of the products. "gone": it was there before. */
  readonly list?: "there" | "gone";
  /** Without this, all parts are bright. */
  readonly bright?: Partial<Bright>;
  readonly count?: readonly [number: number, of: Count];
}

const NOTHING: Bright = { heads: {}, parts: {}, listed: [], entries: [] };
const everything = (listed: Side): Bright => ({
  heads: ALL,
  parts: { order: LINE_PLACES, product: LINE_PLACES },
  listed: ALL[listed],
  entries: LINE_PLACES,
});

function shotFor({
  at,
  named = at === "product",
  open = LINE_PLACES,
  list,
  bright,
  count,
}: Moment): Shot {
  const listed = otherSide(at === "tables" ? "order" : at);
  const lights = bright === undefined ? everything(listed) : { ...NOTHING, ...bright };
  // Only one of the two lists can be there, so the light of the other one says nothing.
  const listFor = (side: Side): ListShot => ({
    at: list === undefined ? 0 : 1,
    there: list === "there" && side === listed ? 1 : 0,
    heads: lit(ALL[side], lights.listed),
    entries: lit(LINE_PLACES, lights.entries),
  });
  const [number, of] = count ?? [0, "place"];
  return {
    by: { order: at === "order" ? 1 : 0, product: at === "product" ? 1 : 0 },
    named: named ? 1 : 0,
    open: lit(LINE_PLACES, open),
    heads: {
      order: lit(ALL.order, lights.heads.order ?? []),
      product: lit(ALL.product, lights.heads.product ?? []),
    },
    parts: {
      order: lit(LINE_PLACES, lights.parts.order ?? []),
      product: lit(LINE_PLACES, lights.parts.product ?? []),
    },
    lists: { order: listFor("order"), product: listFor("product") },
    answer: count === undefined ? 0 : 1,
    number,
    counts: COUNTS.indexOf(of),
    asks: 0,
  };
}

/** What the person has now: how the documents are stored, and the question. */
export interface Own {
  readonly store: number;
  readonly ask: number;
}
/** A question: which documents open, and which parts are the answer. */
function answerTo(store: Store, question: Question): Moment {
  const { by, hasList } = store;
  const opened = openedFor(store, question);
  const answer = linesWith(question.side, question.value);
  const usesList = hasList && question.side !== by;
  return {
    at: by,
    open: LINE_PLACES.filter((n) => opened.includes(lineOf(n)[by])),
    list: hasList ? "there" : "gone",
    bright: {
      heads: { [by]: holdersOf(by, question) },
      parts: { [otherSide(by)]: answer },
      listed: usesList ? [question.value] : [],
      entries: usesList ? answer : [],
    },
    count: [opened.length, "document"],
  };
}
export const ownShot = ({ store, ask }: Own): Shot => ({
  ...shotFor(answerTo(storeOf(store), questionOf(ask))),
  asks: 1,
});

const DORA = 3;
const [PEN, BAG] = [PRODUCTS.indexOf("pen"), PRODUCTS.indexOf("bag")];
const DORAS = linesWith("order", DORA);
const BAGS = linesWith("product", BAG);
const askDora: Question = { side: "order", value: DORA };
const askBag: Question = { side: "product", value: BAG };

const tables: Moment = { at: "tables" };
const dora: Moment = {
  ...tables,
  bright: { heads: { order: [DORA] }, parts: { order: DORAS, product: DORAS } },
};
const closed: Moment = { at: "order", open: [], bright: { heads: { order: ALL.order } } };
/** The documents up to this one are open. The one that opens now is bright, and so is the bag after it is found. */
const openedTo = (order: number): Moment => {
  const found = order >= DORA;
  return {
    at: "order",
    open: LINE_PLACES.filter((n) => lineOf(n).order <= order),
    bright: {
      heads: { order: found ? [DORA, order] : [order] },
      parts: { product: [...linesWith("order", order), ...(found ? BAGS : [])] },
    },
    count: [order + 1, "document"],
  };
};
const withList: Moment = { ...tables, list: "there" };
const inList = { listed: [BAG], entries: BAGS };
/** In the tables: the line with the bag, and the row of its order. */
const theBag = { heads: { order: [DORA] }, parts: { order: BAGS, product: BAGS } };
const byProduct: Moment = { at: "product", list: "gone" };

const MOMENTS: readonly (readonly [name: string, moment: Moment])[] = [
  ["tables", tables],
  [
    "numbers",
    { ...tables, bright: { heads: { order: ALL.order }, parts: { order: LINE_PLACES } } },
  ],
  ["Dora", dora],
  ["two places", { ...dora, count: [2, "place"] }],

  ["documents", { at: "order" }],
  [
    "one place",
    {
      at: "order",
      bright: { heads: { order: [DORA] }, parts: { product: DORAS } },
      count: [1, "place"],
    },
  ],

  ["closed", closed],
  ...ALL.order.map((order) => [`open ${order + 1}`, openedTo(order)] as const),
  ["all open", answerTo({ by: "order", hasList: false }, askBag)],
  ["closed again", closed],
  ["tables, closed", { ...tables, open: [], bright: { heads: { order: ALL.order } } }],
  ["tables, read", { ...tables, bright: theBag }],

  ["list", withList],
  ["one line", { ...withList, open: BAGS, bright: { ...inList, ...theBag } }],
  [
    "closed, with a list",
    { ...closed, list: "there", bright: { ...inList, heads: { order: [DORA] } } },
  ],
  ["one opens", answerTo({ by: "order", hasList: true }, askBag)],
  [
    "the list grows",
    { ...closed, list: "there", bright: { listed: ALL.product, entries: LINE_PLACES } },
  ],

  ["tables again", { ...tables, list: "gone" }],
  ["with names", { ...tables, list: "gone", named: true }],
  ["products", byProduct],
  ["bag", answerTo({ by: "product", hasList: false }, askBag)],
  ["Dora again", answerTo({ by: "product", hasList: false }, askDora)],
  [
    "three times",
    { ...byProduct, bright: { parts: { order: DORAS } }, count: [DORAS.length, "name"] },
  ],
  [
    "pen",
    {
      ...byProduct,
      bright: { heads: { product: [PEN] }, parts: { order: linesWith("product", PEN) } },
    },
  ],
];

/** The film ends with the documents by product, and with the question about the order of Dora. */
export const OWN: Own = { store: 2, ask: DORA };

/**
 * A number of documents goes to the next one in one step. If the number counts other things after it, the old one goes
 * first.
 */
export const FILM = filmOf<Shot>(
  [
    ...MOMENTS.map(([name, moment]) => [name, shotFor(moment)] as const),
    ["own", ownShot(OWN)] as const,
  ],
  (before, after, k) => {
    const { number, counts } = k < 0.5 ? before : after;
    const mixed = mixAll(before, after, k);
    const stays =
      before.counts === after.counts ? 1 : k < 0.5 ? 1 - within(k, 0, 0.5) : within(k, 0.5, 1);
    return { ...mixed, number, counts, answer: mixed.answer * stays };
  },
);
/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;
