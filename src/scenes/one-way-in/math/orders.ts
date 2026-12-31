/**
 * Five orders with nine lines. A line has one order and one product. A document has all lines of one order, or all
 * lines of one product. So a question that names this side needs one document, and a question that names the
 * other side needs a list, or all documents.
 */
export const ORDERS: readonly { readonly number: number; readonly name: string }[] = [
  { number: 1, name: "Ana" },
  { number: 2, name: "Ben" },
  { number: 3, name: "Cem" },
  { number: 4, name: "Dora" },
  { number: 5, name: "Eva" },
];
export const PRODUCTS: readonly string[] = ["pen", "ink", "cup", "bag"];

/** The two sides of a line. */
export type Side = "order" | "product";
export const otherSide = (side: Side): Side => (side === "order" ? "product" : "order");

/** The places of its order and of its product in the two lists above. */
export type Line = Readonly<Record<Side, number>>;
/** The products of each order. */
const THINGS: readonly (readonly number[])[] = [[0, 1], [0], [0, 2], [1, 2, 3], [0]];
export const LINES: readonly Line[] = THINGS.flatMap((products, order) =>
  products.map((product) => ({ order, product })),
);
/** The places of the lines in this list. */
export const LINE_PLACES: readonly number[] = LINES.map((_, n) => n);
export const lineOf = (n: number): Line => {
  const line = LINES[n];
  if (line === undefined) {
    throw new Error(`There is no line ${n}.`);
  }
  return line;
};
export const ALL: Readonly<Record<Side, readonly number[]>> = {
  order: ORDERS.map((_, i) => i),
  product: PRODUCTS.map((_, i) => i),
};

/** The lines that have this value at this side. */
export const linesWith = (side: Side, value: number): readonly number[] =>
  LINE_PLACES.filter((n) => lineOf(n)[side] === value);
/** The place of a line in its document. */
export const slotOf = (side: Side, n: number): number =>
  linesWith(side, lineOf(n)[side]).indexOf(n);

/** A question names one order or one product, and it wants all lines of it. */
export interface Question {
  readonly side: Side;
  readonly value: number;
}
/** All questions: first the orders, and then the products. */
export const QUESTIONS: readonly Question[] = (["order", "product"] as const).flatMap((side) =>
  ALL[side].map((value) => ({ side, value })),
);
export const questionOf = (i: number): Question => {
  const question = QUESTIONS[i];
  if (question === undefined) {
    throw new Error(`There is no question ${i}.`);
  }
  return question;
};

/**
 * How the documents are stored: what one document has all of, and if there is a list for the other side. This list has,
 * for each value of the other side, the documents that hold it.
 */
export interface Store {
  readonly by: Side;
  readonly hasList: boolean;
}
export const STORES: readonly (Store & { readonly name: string })[] = [
  { by: "order", hasList: false, name: "order" },
  { by: "order", hasList: true, name: "order + list" },
  { by: "product", hasList: false, name: "product" },
  { by: "product", hasList: true, name: "product + list" },
];
export const storeOf = (i: number): Store => {
  const store = STORES[i];
  if (store === undefined) {
    throw new Error(`There is no store ${i}.`);
  }
  return store;
};

/** The documents that have a part of the answer. */
export const holdersOf = (by: Side, { side, value }: Question): readonly number[] =>
  ALL[by].filter((document) => linesWith(side, value).some((n) => lineOf(n)[by] === document));
/** The documents that must open. Nobody can see what is in a closed one. */
export const openedFor = ({ by, hasList }: Store, question: Question): readonly number[] =>
  question.side === by || hasList ? holdersOf(by, question) : ALL[by];
