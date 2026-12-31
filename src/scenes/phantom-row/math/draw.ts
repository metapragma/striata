/** The picture of a shot, in one of the two forms. */
import {
  type Area,
  type Drawing,
  edgesOf,
  type Label,
  type Line,
  type Paint,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { mix, smooth } from "../../../math/motion";
import { arrowAlong } from "../../../math/outline";
import { areaOf, clockAt, HALF_WORD, inMiddle, piece, pillsOf } from "../../../math/parts";
import {
  CARD_IDS,
  type CardId,
  NOTE_IDS,
  NOTES,
  QUESTIONS,
  type Question,
  type Shot,
} from "./film";
import type { Form } from "./form";
import {
  AFTER_RANGE,
  type Day,
  FOUND,
  isInRange,
  LOCKS,
  type Locks,
  lockedRows,
  nextRow,
  OPEN,
  PRICES,
  type Price,
  priceBefore,
  RANGE,
  ROWS,
  type Row,
} from "./shop";
import type { Tone } from "./tones";

type Soft = Surface<Tone>;

/** The answers to the questions. */
export const ANSWERS: Readonly<Record<Question, readonly string[]>> = {
  change: ["Yes", "No"],
  still: ["Yes", "No"],
  outside: ["Yes", "No"],
};
export const LOCK_NAMES: Readonly<Record<Locks, string>> = {
  row: "Row locks",
  wide: "Wide locks",
  more: "Also the bag",
};
/** What Ben adds. */
export const THING = "book";
export const RANGE_WORDS = `from ${RANGE.least} to ${RANGE.most}`;

/** The choice of the person in the last step. */
export interface Choice {
  readonly day: Day;
  /** The person has clicked it. Before the first click, the picture shows a usual choice. */
  readonly picked: { readonly price: boolean; readonly locks: boolean };
}

/** The cards in the row of times. The place 0 is the first minute. */
const CARDS: Readonly<
  Record<
    CardId,
    { place: number; tone: "Ada" | "Ben"; light: number; words: readonly [string, string] }
  >
> = {
  first: { place: 0, tone: "Ada", light: 1, words: ["Ada counts", `${FOUND.length}`] },
  adds: { place: 1, tone: "Ben", light: 1, words: ["Ben adds", THING] },
  waits: { place: 1, tone: "Ben", light: 0, words: ["Ben", "waits"] },
  three: { place: 2, tone: "Ada", light: 1, words: ["Ada counts", `${FOUND.length + 1}`] },
  two: { place: 2, tone: "Ada", light: 1, words: ["Ada counts", `${FOUND.length}`] },
  later: { place: 3, tone: "Ben", light: 1, words: ["Ben adds", THING] },
};
const MINUTES = 4;

export function draw(form: Form, shot: Shot, { day, picked }: Choice): Drawing<Tone> {
  const { line, high, band, names, book, times, radius } = form;
  const x = (price: number): number => line.zero + price * line.step;
  /** Each price has a cell of its own on the line. This is a piece from the start of a cell to the end of another one. */
  const cells = (from: number, to: number, y: number, height: number, less = 0) =>
    piece(x(from - 0.5) + less, x(to + 0.5) - less, y, height, radius);
  const post = (price: number, y: number): readonly Place[] =>
    piece(
      x(price) - (form.wide * line.step) / 2,
      x(price) + (form.wide * line.step) / 2,
      y,
      high.row,
      radius,
    );
  const lockTop = line.y - high.lock / 2;

  // The locks. A wide lock starts after the row before.
  const reach = smooth(shot.wide);
  const between = 0.06 * line.step;
  const lock = (row: Row, start: number, strength: number): Soft => ({
    key: `lock ${row.name}`,
    outline: cells(start, row.price, line.y, high.lock, between),
    tone: "Ada",
    light: 0,
    strength,
  });
  const held = smooth(shot.locks);
  const more = smooth(shot.more);
  const locks: readonly Soft[] = [
    ...FOUND.map((row) => lock(row, mix(row.price, priceBefore(row) + 1, reach), held)),
    ...(AFTER_RANGE === null
      ? []
      : [
          lock(
            AFTER_RANGE,
            mix(AFTER_RANGE.price, priceBefore(AFTER_RANGE) + 1, more),
            held * smooth(shot.more * 4),
          ),
        ]),
  ];
  const isLocked = (row: Row): boolean =>
    lockedRows(shot.more > 0.5 ? "more" : "wide").includes(row);

  // The rows, and the numbers of the last count in them.
  const counted = smooth(shot.counted);
  const second = smooth(shot.recounted);
  const inside = PRICES.find((price) => isInRange(price) && shot.books[price].added > 0);
  const rankIn = (prices: readonly number[], price: number): number =>
    prices.filter((one) => one <= price).length;
  const foundPrices = FOUND.map(({ price }) => price);
  const allPrices = inside === undefined ? foundPrices : [...foundPrices, inside];
  const rank = (key: string, price: number, n: number, strength: number): Label<Tone> =>
    inMiddle<Tone>(`rank ${key}`, [x(price), line.y], `${n}`, "dark", form.rank, { strength });
  const ranks: readonly Label<Tone>[] = [
    ...FOUND.flatMap(({ name, price }) => {
      const [before, after] = [rankIn(foundPrices, price), rankIn(allPrices, price)];
      return before === after
        ? [rank(name, price, before, counted)]
        : [
            rank(name, price, before, counted * afterOther(1 - second)),
            rank(`${name} again`, price, after, counted * afterOther(second)),
          ];
    }),
    ...(inside === undefined
      ? []
      : [rank(THING, inside, rankIn(allPrices, inside), afterOther(second))]),
  ];

  // The book of Ben.
  const bookOf = (
    price: Price,
  ): { readonly surfaces: readonly Soft[]; readonly labels: readonly Label<Tone>[] } => {
    const { here, asks, added } = shot.books[price];
    const next = nextRow(price);
    const strength = smooth(here);
    const down = smooth(added);
    const y = mix(book.waits, line.y, down);
    /** The place is behind a wide lock, so the way down ends there. */
    const isBehind = shot.wide > 0.5 && next !== null && isLocked(next);
    const label = inMiddle<Tone>(
      `book ${price}`,
      [x(price), book.name],
      `${THING} ${price}`,
      "Ben",
      book.size,
      { strength: afterOther(here) },
    );
    const top = book.name + 0.62 * book.size;
    const end = isBehind ? mix(line.y, lockTop, held) : line.y;
    const stem: Soft = {
      key: `stem ${price}`,
      outline: piece(
        x(price) - book.stem / 2,
        x(price) + book.stem / 2,
        (top + end) / 2,
        end - top,
        0,
      ),
      tone: "Ben",
      light: 1,
      strength,
    };
    const body: Soft = {
      key: `row ${price}`,
      outline: post(price, y),
      tone: "Ben",
      light: 1,
      strength,
    };
    if (next === null) {
      return { surfaces: [stem, body], labels: [label] };
    }
    const target = isLocked(next) ? lockTop : line.y - high.row / 2;
    const [side, low] = [x(next.price) - x(price), target - book.waits];
    const grown = smooth(asks) * (side + low);
    const corner: Place = [x(price) + Math.min(grown, side), book.waits];
    const arrow: Soft = {
      key: `asks ${price}`,
      outline: arrowAlong(
        [[x(price), book.waits], corner, [corner[0], book.waits + Math.max(0, grown - side)]],
        book.arrow,
      ),
      tone: "Ben",
      light: 1,
      strength,
    };
    const answer = inMiddle<Tone>(
      `answer ${price}`,
      [x(next.price), book.answer],
      isLocked(next) ? "locked" : "free",
      isLocked(next) ? "Ada" : "text",
      book.size,
      { strength: strength * afterOther(asks) },
    );
    return { surfaces: [stem, arrow, body], labels: [label, answer] };
  };
  const books = PRICES.map(bookOf);

  // In the last step, the other prices of the book. A line below each one shows that a click does something.
  const others = PRICES.filter((price) => price !== day.price).map((price) =>
    inMiddle<Tone>(`price ${price}`, [x(price), book.name], `${price}`, "Ben", book.size, {
      strength: shot.buttons,
    }),
  );
  const marks = others.map((text): Line<Tone> => {
    const [left, right] = edgesOf(text);
    const y = book.name + 0.55 * book.size;
    return {
      key: `can choose ${text.key}`,
      points: [
        [left, y],
        [right, y],
      ],
      width: book.stem / 2,
      tone: "Ben",
      strength: shot.buttons,
    };
  });

  // The row of times.
  const [cardWide, cardHigh] = times.card;
  const slot = (place: number): number => times.left + place * (cardWide + times.gap);
  const cardAt = (place: number): readonly Place[] =>
    piece(slot(place), slot(place) + cardWide, times.y, cardHigh, radius);
  const cards = CARD_IDS.map((id) => {
    const { place, tone, light, words } = CARDS[id];
    const strength = smooth(shot.cards[id]);
    const middle = slot(place) + cardWide / 2;
    const ink: Paint<Tone> = light === 1 ? "dark" : "text";
    const [small, large] = times.sizes;
    const shown = afterOther(shot.cards[id]);
    const surface: Soft = { key: `card ${id}`, outline: cardAt(place), tone, light, strength };
    return {
      surface,
      labels: [
        typeset<Tone>(
          `who ${id}`,
          [middle, times.y + times.words[0] + HALF_WORD * small],
          words[0],
          ink,
          "note",
          { size: small, strength: shown },
        ),
        inMiddle<Tone>(`what ${id}`, [middle, times.y + times.words[1]], words[1], ink, large, {
          strength: shown,
        }),
      ],
    };
  });
  const clock = Array.from({ length: MINUTES }, (_, i) =>
    typeset<Tone>(
      `time ${i + 1}`,
      [slot(i) + cardWide / 2, times.clock + 1.1],
      clockAt(i + 1),
      "muted",
      "note",
      { strength: counted },
    ),
  );

  const inPills = { on: "dark", off: "text" } as const;
  const asked = QUESTIONS.map((key) => ({
    key,
    pills: pillsOf<Tone>(form.pills, key, ANSWERS[key], afterOther(shot.asks[key]), inPills),
  }));
  const ways = pillsOf<Tone>(
    form.pills,
    "way",
    LOCKS.map((one) => LOCK_NAMES[one]),
    shot.buttons,
    inPills,
    (i) => LOCKS[i] === day.locks,
  );
  const pills = [...asked.flatMap((one) => one.pills), ...ways];
  const things = smooth(shot.things);
  const [firstOpen = 0, lastOpen = 0] = [OPEN[0], OPEN.at(-1)];

  return {
    boxes: [],
    surfaces: visible<Soft>([
      {
        key: "band",
        outline: cells(RANGE.least, RANGE.most, (band.top + band.low) / 2, band.low - band.top),
        tone: "empty",
        light: 0,
        strength: smooth(shot.range),
      },
      {
        key: "line",
        outline: piece(line.ends[0], line.ends[1], line.y, line.width, 0),
        tone: "muted",
        light: 0,
        strength: 1,
      },
      ...locks,
      {
        key: "open",
        outline: cells(firstOpen, lastOpen, line.y, high.lock, between),
        tone: "Ben",
        light: 0,
        strength: smooth(shot.open),
      },
      ...ROWS.map(
        ({ name, price }): Soft => ({
          key: name,
          outline: post(price, line.y),
          tone: "row",
          light: 1,
          strength: things,
        }),
      ),
      ...FOUND.map(
        ({ name, price }): Soft => ({
          key: `found ${name}`,
          outline: post(price, line.y),
          tone: "Ada",
          light: 1,
          strength: counted,
        }),
      ),
      ...books.flatMap(({ surfaces }) => surfaces),
      {
        key: "times",
        outline: piece(slot(0), slot(MINUTES - 1) + cardWide, times.y, cardHigh, radius),
        tone: "empty",
        light: 0,
        strength: counted,
      },
      ...cards.map(({ surface }) => surface),
      // The second count is right: its card has the color of an answer.
      {
        key: "right",
        outline: cardAt(CARDS.two.place),
        tone: "answer",
        light: 1,
        strength: smooth(shot.right),
      },
      ...pills.map(
        ({ key, outline, strength, on }): Soft => ({
          key,
          outline,
          tone: on ? "chosen" : "button",
          light: 1,
          strength,
        }),
      ),
    ]).filter(({ outline }) => outline.length > 0),
    lines: visible(marks),
    dots: [],
    labels: visible([
      ...ROWS.map(({ name, price }) =>
        inMiddle<Tone>(
          `name ${name}`,
          [x(price), names.y],
          `${name} ${price}`,
          "text",
          names.size,
          { strength: things },
        ),
      ),
      typeset<Tone>(
        "range",
        [(x(RANGE.least) + x(RANGE.most)) / 2, band.word + 1.1],
        RANGE_WORDS,
        "muted",
        "note",
        { strength: smooth(shot.range) },
      ),
      inMiddle<Tone>(
        "open words",
        [x(firstOpen), form.open],
        `${firstOpen} to ${lastOpen}`,
        "Ben",
        book.size,
        { anchor: "start", strength: afterOther(shot.open) },
      ),
      ...ranks,
      ...books.flatMap(({ labels }) => labels),
      ...others,
      ...clock,
      ...cards.flatMap(({ labels }) => labels),
      ...pills.map(({ text }) => text),
      ...NOTE_IDS.map((id) =>
        typeset<Tone>(`note ${id}`, form.note, NOTES[id], "text", "note", {
          anchor: "start",
          strength: afterOther(shot.notes[id]),
        }),
      ),
    ]),
    areas: [
      ...asked.flatMap(({ key, pills: own }) =>
        shot.asks[key] === 1 ? own.map((pill) => areaOf(pill, { [key]: pill.i + 1 })) : [],
      ),
      ...(shot.buttons === 1
        ? [
            ...PRICES.map((price, i): Area => {
              const half = 1.6 * line.step;
              const [top, low] = [book.name - 0.8 * book.size, band.top];
              return {
                key: `choose ${price}`,
                corners: [
                  [x(price) - half, top],
                  [x(price) + half, top],
                  [x(price) + half, low],
                  [x(price) - half, low],
                ],
                label: `A ${THING} for ${price}`,
                pressed: price === day.price && picked.price,
                tabStop: true,
                set: { price: i + 1 },
              };
            }),
            ...ways.map((pill) => areaOf(pill, { locks: pill.i + 1 }, pill.on && picked.locks)),
          ]
        : []),
    ],
  };
}
