/** The picture of a moment, in one of the two forms. */
import { boxAt, boxInRow, cornersOf, type Reach, THERE } from "../../../math/cards";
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
import { notesAt } from "../../../math/lanes";
import { joined, type Layer, lineAround } from "../../../math/layers";
import { smooth, staggered, within } from "../../../math/motion";
import { areaOf, HALF, HALF_WORD, inMiddle, pillsOf } from "../../../math/parts";
import { type Group, LISTS, NOTE_IDS, NOTES, type Shot, THREE } from "./film";
import type { Ends, Form } from "./form";
import {
  ALL,
  bestWay,
  type Card,
  type Cards,
  type Cut,
  cutsFor,
  keyOf,
  oneByOne,
  ordersFor,
  rowsOf,
  SETS,
  setsIn,
  smallestFirst,
  together,
  type Way,
} from "./search";
import { TABLE_IDS, WEEKS } from "./tables";
import type { Tone } from "./tones";

/** What the picture shows: a shot of the film, or in the last step the choice of the person. */
export interface Moment {
  readonly shot: Shot;
  readonly cards: Cards;
  /** The place of the week in `WEEKS`, and the place of the card in `LARGER`. */
  readonly week: number;
  readonly card: number;
}

/** The sets that have cuts: a person can look into them. */
export const LARGER: readonly string[] = SETS.filter((set) => set.length > 1).map(keyOf);

const RADIUS = 0.7;
/** The numbers of tables for which the scene counts the work. The first one is the one of the film. */
const COUNTS = [TABLE_IDS.length, 6, 8, 10] as const;

/** The ink on a surface on its way from quiet to bright. It changes fast, so it always stands out. */
const inkFrom = (light: number): Paint<Tone> => ({
  from: "text",
  to: "dark",
  k: within(light, 0.4, 0.6),
});
const digits = (n: number): string => n.toLocaleString("en-US");
const widthOf = (text: Label<Tone>): number => {
  const [left, right] = edgesOf(text);
  return right - left;
};

/** The group of a card in the film. A single table is there from the start. */
const groupOf = ({ key, set }: Card): Group | null =>
  set.length === 1
    ? null
    : key === THREE
      ? "three"
      : ((["pairs", "threes", "all"] as const)[set.length - 2] ?? "all");

/** The place of a card: the first table row is the lowest one, and a set with more tables is higher. */
export function placeOf({ cards }: Form, key: string) {
  const { length } = key.split(" ");
  const same = SETS.filter((set) => set.length === length).map(keyOf);
  const row = cards.rows[length - 1] ?? cards.rows[0];
  const width = (cards.width - (row.count - 1) * cards.gap) / row.count;
  return boxInRow(
    { left: cards.left, top: row.top, size: [width, row.height], gap: cards.gap },
    same.indexOf(key) + 1,
  );
}

/** A list of cuts at this moment: whose cuts, how many are there, and if the best one is found. */
interface List {
  readonly id: "three" | "all";
  readonly card: Card;
  readonly reach: Reach;
  readonly best: number;
}
function listsOf({ shot, cards, card }: Moment): readonly List[] {
  if (shot.own === 1) {
    const mine = cards.get(LARGER[card] ?? ALL);
    return mine === undefined ? [] : [{ id: "all", card: mine, reach: THERE, best: 1 }];
  }
  return LISTS.flatMap((id) => {
    const [mine, reach] = [cards.get(id), shot.lists[id]];
    return mine === undefined || reach.strength === 0
      ? []
      : [{ id: id === ALL ? "all" : "three", card: mine, reach, best: shot.best[id] }];
  });
}
/** How much of a cut is there, and how much the picture points at its two parts. */
function cutIn({ card, reach, best }: List, i: number) {
  const own = staggered(reach.part, i, card.cuts.length, 1.4);
  const [comes, goes] = [smooth(within(own, 0, 0.35)), smooth(within(own, 0.6, 0.9))];
  const isBest = i === card.best;
  return {
    shows: reach.strength * comes,
    points: reach.strength * Math.max(comes * (1 - goes), isBest ? best : 0),
    light: isBest ? best : 0,
    quiet: isBest ? 0 : best,
  };
}

/** The cards of all sets. A bright card is in the best order. */
function drawCards(form: Form, moment: Moment, lists: readonly List[]): Partial<Layer<Tone>> {
  const { names, number } = form.cards;
  const { shot, cards } = moment;
  const inBest = setsIn(bestWay(cards, ALL));
  const parts = [...cards.values()].map((card): Layer<Tone> => {
    const { key, set, fewest } = card;
    const [[left, top], size] = placeOf(form, key);
    const group = groupOf(card);
    const strength = group === null ? 1 : shot.cards[group];
    const light = inBest.includes(key) ? shot.won : 0;
    const points = Math.max(
      0,
      ...lists.flatMap((list) =>
        list.card.cuts.map((cut, i) => (cut.parts.includes(key) ? cutIn(list, i).points : 0)),
      ),
    );
    // The set whose cuts are in the list. At the end, the film looks back at the first one.
    const mine = lists.find((list) => list.card === card)?.reach.strength ?? 0;
    const looks = Math.max(key === THREE ? shot.unused : 0, mine * (1 - shot.unused));
    const around = (name: string, tone: Tone, amount: number): Line<Tone> =>
      lineAround<Tone>(
        `${name} ${key}`,
        [left, top],
        size,
        form.wire,
        tone,
        amount * strength,
        RADIUS,
      );
    const ink = inkFrom(light);
    return {
      surfaces: [
        boxAt<Tone>(`card ${key}`, [left, top], size, RADIUS, "table", { light, strength }),
      ],
      lines: [around("points", "part", points * (1 - shot.unused)), around("looks", "text", looks)],
      labels:
        group === null
          ? [
              typeset<Tone>(
                `name ${key}`,
                [left + names.at[0], top + size[1] / 2 + HALF_WORD * names.size],
                key,
                ink,
                "data",
                { anchor: "start", size: names.size },
              ),
              // To read one table is no join, so its number is 0.
              inMiddle<Tone>(
                `number ${key}`,
                [left + size[0] - number.at[0], top + size[1] / 2],
                `${fewest}`,
                ink,
                number.zero,
                { anchor: "end", strength: shot.known.pairs },
              ),
            ]
          : [
              ...set.map((table, i) =>
                typeset<Tone>(
                  `name ${key} ${table}`,
                  [left + names.at[0], top + names.at[1] + i * names.pitch],
                  table,
                  ink,
                  "data",
                  { anchor: "start", size: names.size, strength },
                ),
              ),
              typeset<Tone>(
                `number ${key}`,
                [left + size[0] - number.at[0], top + size[1] - number.at[1]],
                `${fewest}`,
                ink,
                "count",
                { anchor: "end", size: number.size, strength: strength * shot.known[group] },
              ),
            ],
    };
  });
  return joined(parts);
}

/** The names of a set in a small box. `left`: its left end. */
function smallBox(
  key: string,
  [left, middle]: Place,
  words: string,
  look: { readonly height: number; readonly room: number; readonly size: number },
  {
    light,
    strength,
    ink,
  }: { readonly light: number; readonly strength: number; readonly ink: Paint<Tone> },
) {
  const text = typeset<Tone>(
    `${key} name`,
    [left + look.room, middle + HALF_WORD * look.size],
    words,
    ink,
    "data",
    { anchor: "start", size: look.size, strength },
  );
  const width = widthOf(text) + 2 * look.room;
  const surface: Surface<Tone> = boxAt<Tone>(
    key,
    [left, middle - look.height / 2],
    [width, look.height],
    RADIUS,
    "table",
    { light, strength },
  );
  return { text, surface, width };
}

/** The cuts of a set, one below the other: the two parts, their rows and the rows of the last join, and the sum. */
function drawList(form: Form, moment: Moment, list: List): Partial<Layer<Tone>> {
  const { list: place, column, head } = form;
  const { id, card, reach } = list;
  const { later } = moment.shot;
  const ends = place.ends[id];
  const more = moment.cards.get(ALL)?.rows ?? 0;
  const heads: readonly Label<Tone>[] = [
    typeset<Tone>(
      `head ${id}`,
      [place.left, place.head],
      card.key === ALL
        ? "cuts of all four tables"
        : card.set.length === 2
          ? "its only cut"
          : "its three cuts",
      "text",
      "value",
      { anchor: "start", size: head, strength: reach.strength },
    ),
    ...(
      [
        ["sum", "two parts + join", 1],
        ["all", "in all", 1],
        ["later", "with hotels", later],
      ] as const
    ).map(([end, words, strength]) =>
      typeset<Tone>(`head ${id} ${end}`, [ends[end], place.head], words, "muted", "data", {
        anchor: "end",
        size: column,
        strength: reach.strength * strength,
      }),
    ),
  ];
  const rows = card.cuts.map((cut: Cut, i): Layer<Tone> => {
    const { shows, light, quiet } = cutIn(list, i);
    const middle = place.top + i * place.pitch + place.height / 2;
    const look = { height: place.height, room: place.room, size: place.name };
    const inks = { light, strength: shows, ink: light > 0 ? inkFrom(light) : faded(quiet) };
    const first = smallBox(`${id} ${i} first`, [place.left, middle], cut.parts[0], look, inks);
    const second = smallBox(
      `${id} ${i} second`,
      [place.left + first.width + place.gap, middle],
      cut.parts[1],
      look,
      inks,
    );
    const number = (end: keyof Ends, words: string, tone: Paint<Tone>, strength: number) =>
      inMiddle<Tone>(`${id} ${i} ${end}`, [ends[end], middle], words, tone, place.number, {
        anchor: "end",
        strength,
      });
    return {
      surfaces: [first.surface, second.surface],
      lines: [],
      labels: [
        first.text,
        second.text,
        number("sum", [...cut.before, cut.last].join(" + "), faded(quiet), shows),
        number(
          "all",
          `${cut.all}`,
          light > 0 ? { from: "text", to: "answer", k: light } : faded(quiet),
          shows,
        ),
        number("later", `+ ${more} = ${cut.all + more}`, faded(quiet), shows * later),
      ],
    };
  });
  return joined([{ labels: heads }, ...rows]);
}
const faded = (quiet: number): Paint<Tone> => ({ from: "text", to: "muted", k: quiet });

/** An order as boxes in boxes. The number in a box is the rows that its join makes. */
function drawOrder(
  form: Form,
  id: "one" | "two" | "best",
  way: Way,
  title: string,
  strength: number,
): Partial<Layer<Tone>> {
  const { wire, column } = form;
  const down = id === "two" ? form.order.pitch : 0;
  const order = {
    ...form.order,
    middle: form.order.middle + down,
    head: form.order.head + down,
  };
  const parts: Layer<Tone>[] = [];
  const floorsOf = ({ parts: both }: Way): number =>
    both === null ? 0 : 1 + Math.max(floorsOf(both[0]), floorsOf(both[1]));
  /** Draws a part of the order, and gives its right end. */
  const put = (one: Way, left: number): number => {
    if (one.parts === null) {
      const { surface, text, width } = smallBox(
        `${id} ${one.key}`,
        [left, order.middle],
        one.key,
        { height: order.height, room: order.room, size: order.name },
        { light: 1, strength, ink: "dark" },
      );
      parts.push({ surfaces: [surface], lines: [], labels: [text] });
      return left + width;
    }
    const [first, second] = one.parts;
    const middle = put(first, left + order.pad) + order.gap;
    const end = put(second, middle) + order.gap;
    const number = inMiddle<Tone>(
      `${id} join ${one.key}`,
      [end, order.middle],
      `${one.rows}`,
      "text",
      order.number,
      { anchor: "start", strength },
    );
    const right = edgesOf(number)[1] + order.pad;
    const height = order.height + 2 * order.pad * floorsOf(one);
    parts.push({
      surfaces: [],
      lines: [
        lineAround<Tone>(
          `${id} around ${one.key}`,
          [left, order.middle - height / 2],
          [right - left, height],
          wire,
          "part",
          strength,
          RADIUS,
        ),
      ],
      labels: [number],
    });
    return right;
  };
  const right = put(way, order.left);
  const total = typeset<Tone>(
    `${id} total`,
    [right + 2 * order.gap, order.middle + HALF * order.total],
    `${rowsOf(way)}`,
    id === "best" ? "answer" : "text",
    "count",
    { anchor: "start", size: order.total, strength },
  );
  return joined([
    ...parts,
    {
      labels: [
        typeset<Tone>(`${id} head`, [order.left, order.head], title, "muted", "data", {
          anchor: "start",
          size: column,
          strength,
        }),
        total,
        typeset<Tone>(
          `${id} unit`,
          [edgesOf(total)[1] + 0.4 * order.unit, order.middle + HALF * order.total],
          "in all",
          "text",
          "data",
          { anchor: "start", size: order.unit, strength },
        ),
      ],
    },
  ]);
}

/** How many orders and how many cuts there are, for some numbers of tables. */
function drawWork(form: Form, { shot }: Moment): readonly Label<Tone>[] {
  const { ends, head, top, pitch, size } = form.work;
  const cell = (
    key: string,
    column: number,
    y: number,
    words: string,
    tone: Tone,
    strength: number,
  ) =>
    typeset<Tone>(key, [ends[column] ?? 0, y], words, tone, "value", {
      anchor: "end",
      size,
      strength,
    });
  return [
    ...["tables", "orders", "cuts"].map((words, i) =>
      typeset<Tone>(`work ${words}`, [ends[i] ?? 0, head], words, "muted", "data", {
        anchor: "end",
        size: form.head,
        strength: shot.work,
      }),
    ),
    ...COUNTS.flatMap((n, i) => {
      const comes =
        i === 0 ? shot.work : shot.work * smooth(staggered(shot.more, i - 1, COUNTS.length - 1, 2));
      const [y, isLast] = [top + i * pitch, i === COUNTS.length - 1];
      return [
        cell(`work ${n} tables`, 0, y, `${n}`, "text", comes),
        cell(`work ${n} orders`, 1, y, digits(ordersFor(n)), "text", comes),
        cell(`work ${n} cuts`, 2, y, digits(cutsFor(n)), isLast ? "answer" : "text", comes),
      ];
    }),
  ];
}

const chipsOf = (form: Form, { week }: Moment, strength: number) =>
  pillsOf<Tone>(
    form.chips,
    "week",
    WEEKS.map((_, i) => `week ${i + 1}`),
    strength,
    { on: "text", off: "text" },
    (i) => i === week,
  );

/** What the picture of the person shows, in one sentence. */
export function sayOf(cards: Cards, card: number): string {
  const key = LARGER[card] ?? ALL;
  const [best, short] = [cards.get(ALL)?.fewest ?? 0, rowsOf(smallestFirst(cards))];
  if (key !== ALL) {
    return setsIn(bestWay(cards, ALL)).includes(key)
      ? "The best order of all four uses this card."
      : "The best order of all four does not use this card.";
  }
  return short === best
    ? `Always the smallest join next: also ${short} in all.`
    : `Always the smallest join next: ${short} in all, not the best.`;
}

/** The person can look into each card, and take another week. */
function areasOf(
  form: Form,
  moment: Moment,
  start: Pick<Moment, "week" | "card">,
): readonly Area[] {
  if (moment.shot.own < 1) {
    return [];
  }
  return [
    ...LARGER.map((key, i): Area => {
      const [corner, size] = placeOf(form, key);
      return {
        key: `card ${key}`,
        corners: cornersOf(corner, size),
        label: `Look into ${key}`,
        tabStop: true,
        set: { card: i },
        pressed: i === moment.card && i !== start.card,
      };
    }),
    ...chipsOf(form, moment, 1).map((chip) =>
      areaOf(chip, { week: chip.i }, chip.on && chip.i !== start.week),
    ),
  ];
}

export function draw(
  form: Form,
  moment: Moment,
  start: Pick<Moment, "week" | "card">,
): Drawing<Tone> {
  const { shot, cards, card } = moment;
  const lists = listsOf(moment);
  const chips = chipsOf(form, moment, shot.own);
  const { surfaces, lines, labels } = joined<Tone>([
    drawCards(form, moment, lists),
    ...lists.map((list) => drawList(form, moment, list)),
    drawOrder(form, "one", oneByOne(cards, TABLE_IDS), "one order", shot.one),
    drawOrder(
      form,
      "two",
      together(cards, "speaks flies", "stops hotels"),
      "another order",
      shot.two,
    ),
    drawOrder(form, "best", bestWay(cards, ALL), "the best order", shot.won),
    { labels: drawWork(form, moment) },
    {
      surfaces: chips.map(({ key, outline, strength, on }) => ({
        key,
        outline,
        tone: on ? "choice" : "place",
        light: 0,
        strength,
      })),
      labels: chips.map(({ text }) => text),
    },
  ]);
  const notes = [
    ...NOTE_IDS.map((id) => [id, NOTES[id], shot.notes[id]] as const),
    ["own", sayOf(cards, card), shot.own] as const,
  ];
  return {
    boxes: [],
    surfaces: visible(surfaces),
    lines: visible(lines),
    dots: [],
    labels: visible([...labels, ...notesAt<Tone>(notes, form.note.at, form.note.size, "text")]),
    areas: areasOf(form, moment, start),
  };
}
