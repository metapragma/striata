/** The picture of a shot, in one of the two forms. */
import { type Drawing, visible, written } from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { joined, type Layer } from "../../../math/layers";
import { mixAll, smooth, within } from "../../../math/motion";
import { areaOf, pillsOf } from "../../../math/parts";
import { bySide, drawTile, type Tile } from "../../../math/tile";
import { COUNTS, type Count, OWN, type Own, type Shot } from "./film";
import type { Form, Word } from "./form";
import {
  ALL,
  LINE_PLACES,
  lineOf,
  ORDERS,
  otherSide,
  PRODUCTS,
  QUESTIONS,
  type Side,
  slotOf,
} from "./orders";
import type { Tone } from "./tones";

const SIDES = ["order", "product"] as const satisfies readonly Side[];

/** The scene has no lines between two things. */
type Parts = Partial<Layer<Tone>>;
const NONE: Parts = {};

/** How a tile looks: its light, its strength, and how well its words can be read. */
interface Seen {
  readonly light: number;
  readonly strength: number;
  readonly words?: Partial<Record<Word, number>>;
}
/** An order or a product. */
function drawPart(
  key: string,
  side: Side,
  value: number,
  tile: Tile<Word>,
  { light, strength, words = {} }: Seen,
): Parts {
  const { number = 0, name = "" } = ORDERS[value] ?? {};
  const values = { number, name, product: PRODUCTS[value] ?? "" };
  const { surfaces, labels } = drawTile<Word, Tone>(key, tile, values, {
    tone: side,
    light,
    strength,
  });
  return {
    surfaces,
    labels: tile.columns.flatMap(({ name: word }, i) => {
      const label = labels[i];
      return label === undefined
        ? []
        : [{ ...label, strength: label.strength * (words[word] ?? 1) }];
    }),
  };
}

/** On the way into the documents of the products, the products go first. At this part of the way, all of them stand. */
const PRODUCTS_STAND = 0.56;

/** `own`: what the person has. Then each question is a click area. */
export function draw(form: Form, shot: Shot, own: Own | null): Drawing<Tone> {
  const { by, named, lists } = shot;
  const heads = headsOf(form, shot);
  const orders = joined<Tone>(LINE_PLACES.map((n) => orderOf(form, shot, n)));
  const products = joined<Tone>(LINE_PLACES.map((n) => productOf(form, shot, n)));
  const listed = joined<Tone>(SIDES.map((side) => listOf(form, shot, side)));
  // These parts go over the words of others on their way. An order goes under the start of its document.
  const isOver = {
    products: by.product > 0 && by.product < PRODUCTS_STAND,
    list: !form.isListBelow && lists.product.at > 0 && lists.product.at < 1,
  };
  const over = joined<Tone>([
    copiesOf(form, shot),
    isOver.products ? products : NONE,
    isOver.list ? listed : NONE,
  ]);
  const under = joined<Tone>([
    isOver.list ? NONE : listed,
    orders,
    heads,
    isOver.products ? NONE : products,
  ]);
  const inTables = 1 - Math.max(by.order, by.product);
  const count = afterOther(shot.answer);
  const { asks } = shot;
  const { ask } = own ?? OWN;
  const pills = SIDES.flatMap((side) => pillsFor(form, side, ask, asks));
  return {
    boxes: [],
    surfaces: visible([
      ...under.surfaces,
      ...pills.map(({ pill, side }) => ({
        key: pill.key,
        outline: pill.outline,
        tone: side,
        light: pill.on ? 1 : 0,
        strength: asks,
      })),
    ]),
    lines: [],
    dots: [],
    labels: visible([
      ...under.labels,
      written<Tone>(
        "orders",
        form.names.heads,
        "orders",
        "text",
        afterOther(inTables) * (1 - named),
      ),
      written<Tone>("lines", form.names.lines, "lines", "text", afterOther(inTables)),
      written<Tone>("documents", form.names.heads, "documents", "text", afterOther(1 - inTables)),
      ...SIDES.map((side) =>
        written<Tone>(
          `list of ${side}`,
          form.lists[side].name,
          "list",
          "text",
          afterOther(lists[side].there),
        ),
      ),
      written<Tone>("number", form.answer.number, `${shot.number}`, "answer", count),
      written<Tone>("word", form.answer.word, wordFor(shot), "text", count),
      ...pills.map(({ pill }) => pill.text),
    ]),
    areas: (own === null ? [] : pills).map(({ pill, i }) =>
      areaOf(pill, { ask: i }, pill.on && i !== OWN.ask),
    ),
    moving: {
      plates: [],
      surfaces: visible(over.surfaces),
      lines: [],
      labels: visible(over.labels),
    },
  };
}

/** What the number counts: one of them, and more than one. */
const WORDS: Readonly<Record<Count, readonly [one: string, more: string]>> = {
  place: ["place", "places"],
  document: ["document opened", "documents opened"],
  name: ["copy of the name", "copies of the name"],
};
const wordFor = ({ number, counts }: Shot): string =>
  WORDS[COUNTS[counts] ?? "place"][number === 1 ? 0 : 1];

/** The rows of the orders. In the documents, they are the start of each one, and so are the products. */
function headsOf(form: Form, { by, named, heads }: Shot): Parts {
  const strength = {
    order: 1 - smooth(within(named, 0.4, 0.8)),
    product: within(by.product, PRODUCTS_STAND - 0.06, PRODUCTS_STAND - 0.02),
  };
  return joined<Tone>(
    SIDES.flatMap((side) =>
      ALL[side].map((value) => {
        const tile = form.head(side, value);
        // A row of the table is round at both ends. A document goes on at the right.
        const [a, , , d] = tile.radii;
        const right = side === "order" ? a * (1 - within(by.order, 0.6, 1)) : 0;
        const light = heads[side][value] ?? 0;
        return drawPart(
          `${side} ${value}`,
          side,
          value,
          { ...tile, radii: [a, right, right, d] },
          {
            light,
            strength: strength[side],
          },
        );
      }),
    ),
  );
}

/** The order of a line: a part of its row, or a part of the document of its product. */
function orderOf(form: Form, { by, named, open, parts }: Shot, n: number): Parts {
  const { order } = lineOf(n);
  const start = form.head("order", order);
  const inRow = mixAll(form.line("order", n, false), form.line("order", n, true), smooth(named));
  const words = open[n] ?? 0;
  const light = parts.order[n] ?? 0;
  const key = `order of ${n}`;
  if (by.order > 0) {
    // It goes under the start of its document, which has the same number.
    const [width] = inRow.size;
    const under: Tile<Word> = {
      ...inRow,
      at: [start.at[0] + start.size[0] - width - 1, start.at[1]],
      size: [width, start.size[1]],
    };
    const tile = mixAll(inRow, under, smooth(within(by.order, 0, 0.4)));
    return drawPart(key, "order", order, tile, {
      light,
      strength: 1 - within(by.order, 0.4, 0.45),
      words: { number: words * (1 - within(by.order, 0.08, 0.22)), name: 0 },
    });
  }
  const tile =
    by.product > 0
      ? bySide(inRow, form.slot("product", n), within(by.product, PRODUCTS_STAND, 1))
      : inRow;
  // The name comes below a copy of the order that stands there already.
  const name = words * within(named, COPY.stands, COPY.goes);
  return drawPart(key, "order", order, tile, {
    light,
    strength: 1,
    words: { number: words, name },
  });
}

/** The parts of the way of a copy: until `stands` it moves, and from `goes` on its line has the name. */
const COPY = { stands: 0.8, goes: 0.9 } as const;
/** Each line gets a copy of the order with its number. */
function copiesOf(form: Form, { named, parts }: Shot): Parts {
  if (named <= 0 || named >= 1) {
    return NONE;
  }
  return joined<Tone>(
    LINE_PLACES.map((n) => {
      const { order } = lineOf(n);
      const way = smooth(within(named, 0, COPY.stands));
      const tile = mixAll(form.head("order", order), form.line("order", n, true), way);
      // The copies of one order start at the same place. The later ones get their words when they are apart.
      const word = slotOf("order", n) === 0 ? 1 : within(way, 0.8, 1);
      return drawPart(`copy ${n}`, "order", order, tile, {
        light: parts.order[n] ?? 0,
        strength: within(named, 0, 0.1) - within(named, COPY.goes, 1),
        words: { number: word, name: word },
      });
    }),
  );
}

/** The product of a line: a part of its row, or a part of the document of its order. */
function productOf(form: Form, { by, named, open, parts }: Shot, n: number): Parts {
  const { product } = lineOf(n);
  const inRow = mixAll(
    form.line("product", n, false),
    form.line("product", n, true),
    smooth(named),
  );
  const way = within(by.product, 0, PRODUCTS_STAND - 0.06);
  const tile =
    by.order > 0
      ? bySide(inRow, form.slot("order", n), within(by.order, 0.35, 1))
      : bySide(inRow, form.head("product", product), way);
  // Equal products go to one place. Only the first one keeps its word.
  const word = slotOf("product", n) === 0 ? 1 : 1 - within(way, 0.35, 0.5);
  return drawPart(`product of ${n}`, "product", product, tile, {
    light: parts.product[n] ?? 0,
    strength: 1 - within(by.product, PRODUCTS_STAND - 0.02, PRODUCTS_STAND),
    words: { product: word * (open[n] ?? 0) },
  });
}

/** A list has the values of one side, and after each one the parts of its lines. They come from the lines. */
function listOf(form: Form, { lists }: Shot, side: Side): Parts {
  const list = lists[side];
  const places = form.lists[side];
  const other = otherSide(side);
  // On its way, a part goes over the start of a row. So the starts come later.
  const later = afterOther(list.there);
  return joined<Tone>([
    ...ALL[side].map((value) =>
      drawPart(`list ${side} ${value}`, side, value, places.head(value), {
        light: list.heads[value] ?? 0,
        strength: later,
        words: { name: 0 },
      }),
    ),
    ...LINE_PLACES.map((n) => {
      const [from, to] = [form.line(other, n, false), places.entry(n)];
      return drawPart(`entry ${side} ${n}`, other, lineOf(n)[other], bySide(from, to, list.at), {
        light: list.entries[n] ?? 0,
        strength: smooth(within(list.there, 0, 0.5)),
        // A word lies above all tiles. So below a table, a part has no word.
        words: { number: form.isListBelow ? within(list.at, 0.8, 1) : 1, name: 0 },
      });
    }),
  ]);
}

/** The questions of the person about one side. `i`: the place of the question in `QUESTIONS`. */
function pillsFor(form: Form, side: Side, ask: number, strength: number) {
  const first = QUESTIONS.findIndex((question) => question.side === side);
  const words = side === "order" ? ORDERS.map(({ number, name }) => `${number} ${name}`) : PRODUCTS;
  return pillsOf<Tone>(
    form.pills[side],
    `ask ${side}`,
    words,
    strength,
    { on: "dark", off: "text" },
    (k) => first + k === ask,
  ).map((pill) => ({ pill, side, i: first + pill.i }));
}
