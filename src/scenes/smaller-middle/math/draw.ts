/** The picture of a moment, in one of the two forms. */
import { boxAt, cornersOf, wire } from "../../../math/cards";
import {
  type Area,
  type Dot,
  type Drawing,
  edgesOf,
  inkOn,
  type Label,
  type Line,
  type Paint,
  type Place,
  type Surface,
  shifted,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { notesAt } from "../../../math/lanes";
import { mix, smooth, staggered, within } from "../../../math/motion";
import { roundedBox } from "../../../math/outline";
import { HALF_WORD, inMiddle } from "../../../math/parts";
import { cells, heads, rowOutline } from "../../../math/table";
import { NOTE_IDS, NOTES, OWN_ORDER, type Shot } from "./film";
import type { Form, Slot } from "./form";
import {
  ALL_ROWS,
  answerOf,
  BITS,
  isGone,
  isPart,
  type Joined,
  middleOf,
  nameOf,
  ORDERS,
  type Order,
  type Rows,
  rowsLeft,
  sizesOf,
  TABLE_IDS,
  TABLES,
  type TableId,
} from "./tables";
import type { Tone } from "./tones";

type Text = Label<Tone>;

/** What the person has selected in the last step: the rows that are gone, and the order. 0: no order yet. */
export interface Own {
  readonly gone: number;
  readonly order: number;
}
export interface Moment {
  readonly shot: Shot;
  readonly own: Own;
}

const RADIUS = 1.5;
const COLUMN = 9;
const TONES: Readonly<Record<TableId, Tone>> = { speaks: "outer", flies: "flight", stops: "outer" };

/** What the picture shows now: the rows of the tables, and what the order makes from them. */
interface Now {
  readonly shot: Shot;
  readonly gone: number;
  readonly rows: Rows;
  readonly order: Order;
  readonly place: number;
  readonly middle: readonly Joined[];
  readonly answer: readonly Joined[];
}

function nowOf({ shot, own }: Moment): Now {
  const mine = shot.own > 0;
  const gone = mine ? own.gone : 0;
  const place = mine ? (own.order > 0 ? own.order - 1 : OWN_ORDER) : shot.order;
  const order = ORDERS[place] ?? ORDERS[0];
  const rows = rowsLeft(gone);
  return {
    shot,
    gone,
    rows,
    order,
    place,
    middle: middleOf(order, rows),
    answer: answerOf(order, rows),
  };
}

const startOf = ({ tables, top, pitch }: Form, table: TableId, row: number): Place => [
  tables[table].left,
  top + row * pitch + tables[table].row.height / 2,
];
/** The short table stands in the middle of the others, so its lines are short. */
const LOWER = { speaks: 0, flies: 0, stops: 1.5 } as const;
const rowAt = (form: Form, table: TableId, row: number): Place =>
  startOf(form, table, row + LOWER[table]);

/** The three tables with their names. A row that the person took away leaves its empty place. */
function drawTables(form: Form, { shot, gone }: Now) {
  const parts = TABLE_IDS.map((table) => {
    const { left, row: look } = form.tables[table];
    const there = table === "flies" ? shot.flights : 1;
    const straight = ({ speaks: "right", flies: "none", stops: "left" } as const)[table];
    const rows = ALL_ROWS[table].map((row) => {
      const at = rowAt(form, table, row);
      const away = isGone(gone, table, row);
      const light = away ? 0 : (shot.lights[table][row] ?? 0);
      const surface: Surface<Tone> = {
        key: `${table} ${row}`,
        outline: rowOutline(at, look, straight),
        tone: away ? "empty" : TONES[table],
        light,
        strength: there * (away ? 0.6 : 1),
      };
      const values = TABLES[table][row] ?? {};
      const labels = cells(`${table} ${row}`, look.columns, values, at, light).map(
        (text): Text =>
          away
            ? { ...text, parts: text.parts.map((part) => ({ ...part, tone: "muted" as const })) }
            : { ...text, strength: text.strength * there },
      );
      return { surface, labels };
    });
    const top = form.top + LOWER[table] * form.pitch;
    const name = typeset<Tone>(`${table} name`, [left, top - form.name.up], table, "text", "name", {
      anchor: "start",
      size: form.name.size,
      strength: there,
    });
    const columns = heads<Tone>(`${table} head`, look.columns, [left, top], "muted", {
      size: form.head,
      strength: there,
    });
    return {
      surfaces: rows.map(({ surface }) => surface),
      labels: [name, ...columns, ...rows.flatMap(({ labels }) => labels)],
    };
  });
  return {
    surfaces: parts.flatMap(({ surfaces }) => surfaces),
    labels: parts.flatMap(({ labels }) => labels),
  };
}

/** A line between two rows of two tables. */
interface Link {
  readonly from: readonly [TableId, number];
  readonly to: readonly [TableId, number];
}
interface Shown extends Link {
  readonly part: number;
  readonly strength: number;
  readonly tone: Paint<Tone>;
}
const keyOf = ({ from, to }: Link): string => `link ${[...from, ...to].join(" ")}`;

/** The lines that a row has: from left to right, between its rows of two tables. */
function linksIn({ speaks, flies, stops }: Joined): readonly Link[] {
  const pair = (a: TableId, i: number | undefined, b: TableId, j: number | undefined) =>
    i === undefined || j === undefined ? [] : [{ from: [a, i], to: [b, j] } as const];
  return flies === undefined
    ? pair("speaks", speaks, "stops", stops)
    : [...pair("speaks", speaks, "flies", flies), ...pair("flies", flies, "stops", stops)];
}
const linksOf = (rows: readonly Joined[]): ReadonlySet<string> =>
  new Set(rows.flatMap(linksIn).map(keyOf));

/** When row `i` of `count` rows is made: first its line comes, and then its strip. */
function madeAt(first: number, i: number, count: number) {
  const own = staggered(first, i, count, 2.5);
  return { line: smooth(within(own, 0, 0.6)), strip: smooth(within(own, 0.45, 1)) };
}

/** The lines of the first join. A line that does not reach the last table gets weak. */
function firstLinks({ shot, middle, answer }: Now): readonly Shown[] {
  const { first, last, closed, way, shows } = shot;
  const leading = linksOf(answer.slice(0, 1));
  return middle.flatMap((row, i) => {
    const alive = answer.some((whole) => isPart(row, whole));
    const { line: part } = madeAt(first, i, middle.length);
    return linksIn(row).map((link): Shown => {
      if (row.flies === undefined) {
        // Two tables without a shared column. When the flights come, two short lines are there for each long one.
        const stays = alive ? 1 - within(last, 0.4, 0.8) : 1 - within(last, 0, 0.3);
        return { ...link, part, strength: 0.6 * shows * stays, tone: "text" };
      }
      const stays = alive ? (leading.has(keyOf(link)) ? 1 : 1 - 0.8 * way) : 1 - 0.75 * last;
      const tone = { from: "text", to: "answer", k: alive ? closed : 0 } as const;
      return { ...link, part, strength: shows * stays, tone };
    });
  });
}

/** The lines to the last table. */
function lastLinks({ shot, middle, answer }: Now): readonly Shown[] {
  const { last, closed, way, shows } = shot;
  const [there, leading] = [linksOf(middle), linksOf(answer.slice(0, 1))];
  return answer.flatMap((row, i) =>
    linksIn(row)
      .filter((link) => !there.has(keyOf(link)))
      .map((link): Shown => {
        const part = smooth(staggered(last, i, answer.length, 3));
        const stays = leading.has(keyOf(link)) ? 1 : 1 - 0.8 * way;
        const tone = { from: "text", to: "answer", k: closed } as const;
        return { ...link, part, strength: shows * stays * Math.min(1, 10 * part), tone };
      }),
  );
}

/** For the person, all lines between equal numbers are there. The ones of the first join are brighter, and a way of the answer has its color. */
function ownLinks({ shot, rows, order, answer }: Now): readonly Shown[] {
  const ways = linksOf(answer);
  return [ORDERS[0], ORDERS[1]].flatMap((one) =>
    middleOf(one, rows)
      .flatMap(linksIn)
      .map((link): Shown => {
        const isWay = ways.has(keyOf(link));
        const strength = isWay ? 1 : one === order ? 0.8 : 0.35;
        return {
          ...link,
          part: 1,
          strength: shot.shows * strength,
          tone: isWay ? "answer" : "text",
        };
      }),
  );
}

/** The two lines of the one row in the first step. */
function oneLinks({ shot, answer }: Now): readonly Shown[] {
  return answer
    .slice(0, 1)
    .flatMap(linksIn)
    .map((link, i): Shown => {
      const part = i === 0 ? shot.one.id : shot.one.code;
      const tone = { from: "text", to: "answer", k: shot.one.strip } as const;
      return { ...link, part, strength: Math.min(1, 10 * part), tone };
    });
}

function drawLinks(form: Form, now: Now) {
  const { shot } = now;
  const all = shot.own > 0 ? ownLinks(now) : [...firstLinks(now), ...lastLinks(now)];
  // Two rows of a join can have the same line. It is there one time, as well as the strongest one.
  const links = new Map<string, Shown>();
  for (const [name, list] of [
    ["", all],
    ["one ", oneLinks(now)],
  ] as const) {
    for (const link of list) {
      const key = `${name}${keyOf(link)}`;
      if (
        link.strength * link.part >
        (links.get(key)?.strength ?? 0) * (links.get(key)?.part ?? 0)
      ) {
        links.set(key, link);
      }
    }
  }
  const wires = [...links].map(([key, { from, to, part, strength, tone }]) => {
    const [a, b] = [rowAt(form, ...from), rowAt(form, ...to)];
    const right = shifted(a, form.tables[from[0]].row.width, 0);
    const { line, dots } = wire<Tone>(key, right, b, { part, strength }, tone, {
      leaves: "sideways",
    });
    // A dot comes softly: the first one with the start of the line, and the last one with its end.
    const shows = [within(part, 0, 0.2), within(part, 0.8, 1)];
    return {
      line: { ...line, width: form.line },
      dots: dots.map(
        (dot, i): Dot<Tone> => ({
          ...dot,
          radius: 1.5 * form.line,
          strength: strength * (shows[i] ?? 0),
        }),
      ),
    };
  });
  return {
    lines: wires.map(({ line }): Line<Tone> => line),
    dots: wires.flatMap(({ dots }) => dots),
  };
}

/** How much of each part of a strip is there. */
interface Parts {
  readonly outer: number;
  readonly flight: number;
  readonly city: number;
  /** 1: the two outer parts have the id and the code too, because no flight is there. */
  readonly wide: number;
  readonly light: number;
  readonly strength: number;
  readonly words: number;
}

/** A row of a join. Each value has its own place, and the color says from which table it is. */
function drawStrip(form: Form, key: string, at: Place, row: Joined, parts: Parts) {
  const { height, width, size, slots } = form.strips;
  const { wide, light, strength, words } = parts;
  const { language, id, code, city } = slots;
  const piece = (
    name: string,
    tone: Tone,
    from: number,
    to: number,
    shows: number,
    [left, right]: readonly [number, number],
  ): Surface<Tone> => ({
    key: `${key} ${name}`,
    outline: roundedBox(
      [at[0] + (from + to) / 2, at[1] + height / 2],
      [to - from, height],
      [left, right, right, left],
    ),
    tone,
    light,
    strength: strength * shows,
  });
  const text = (
    name: string,
    [from, room]: Slot,
    value: string | number | undefined,
    shows: number,
  ) =>
    inMiddle<Tone>(
      `${key} ${name}`,
      [at[0] + from + room / 2, at[1] + height / 2],
      `${value ?? ""}`,
      inkOn(light),
      size,
      { strength: value === undefined ? 0 : words * strength * shows },
    );
  const flight = row.flies === undefined ? undefined : TABLES.flies[row.flies];
  const speaker = row.speaks === undefined ? undefined : TABLES.speaks[row.speaks];
  const stop = row.stops === undefined ? undefined : TABLES.stops[row.stops];
  const middle = Math.max(parts.flight, wide);
  return {
    surfaces: [
      piece("empty", "empty", 0, width, 0.5, [RADIUS, RADIUS]),
      piece("language", "outer", 0, language[1] + wide * id[1], parts.outer, [RADIUS, 0]),
      piece("city", "outer", city[0] - wide * code[1], width, parts.city, [0, RADIUS]),
      piece("flight", "flight", id[0], city[0], parts.flight, [0, 0]),
    ],
    labels: [
      text("language", language, speaker?.language, parts.outer),
      text("id", id, flight?.id ?? speaker?.id, middle),
      text("code", code, flight?.code ?? stop?.code, middle),
      text("city", city, stop?.city, parts.city),
    ],
  };
}

/** The way of a strip to its new place. With two columns, all strips first go up or down, and then one goes to the side. So no strip crosses another one. */
function onWay(from: Place, to: Place, closed: number, columns: 1 | 2): Place {
  const turn = columns === 1 ? 1 : 0.65;
  const [down, across] = [smooth(within(closed, 0.3, turn)), smooth(within(closed, turn, 1))];
  return [mix(from[0], to[0], across), mix(from[1], to[1], down)];
}
/** The place of a strip: the rows fill the first column, and then the second one. */
const stripAt = ({ strips: { left, top, pitch, width, gap } }: Form, i: number): Place => [
  left + Math.floor(i / COLUMN) * (width + gap),
  top + (i % COLUMN) * pitch,
];

const FULL: Parts = {
  outer: 1,
  flight: 1,
  city: 1,
  wide: 0,
  light: 1,
  strength: 1,
  words: 1,
};
const nameOfStrip = (place: number, { speaks, flies, stops }: Joined): string =>
  `strip ${place} ${speaks ?? "-"} ${flies ?? "-"} ${stops ?? "-"}`;

/** The rows of the middle, and then the rows of the answer that come from them. */
function drawStrips(form: Form, { shot, place, middle, answer }: Now) {
  const { first, last, closed, way, shows, own } = shot;
  const partsOf = (row: Joined): Parts => ({
    ...FULL,
    outer: row.speaks === undefined ? 0 : 1,
    flight: row.flies === undefined ? 0 : 1,
    city: row.stops === undefined ? 0 : 1,
    wide: row.flies === undefined ? 1 : 0,
  });
  const alive = (row: Joined) => answer.some((whole) => isPart(row, whole));
  const rest = middle.map((row, i) => {
    if (closed > 0 && alive(row)) {
      return null;
    }
    const made = own > 0 ? 1 : madeAt(first, i, middle.length).strip;
    return drawStrip(form, nameOfStrip(place, row), stripAt(form, i), row, {
      ...partsOf(row),
      light: alive(row) ? 1 : own > 0 ? 0 : 1 - last,
      strength: shows * made * (1 - within(closed, 0, 0.35)),
    });
  });
  const out = answer.map((row, i) => {
    const source = middle.findIndex((part) => isPart(part, row));
    const from = middle[source];
    if (closed === 0 || from === undefined) {
      return null;
    }
    // One row of the middle can give some rows of the answer. They lie on each other at the start, and the first one is on top.
    const copy = answer.slice(0, i).filter((other) => isPart(from, other)).length;
    const here = partsOf(from);
    const comes = smooth(within(closed, 0.5, 1));
    const key = `${nameOfStrip(place, from)}${copy > 0 ? ` copy ${copy}` : ""}`;
    const way1 = i === 0 ? 1 : 1 - way;
    return drawStrip(
      form,
      key,
      onWay(stripAt(form, source), stripAt(form, i), closed, middle.length > COLUMN ? 2 : 1),
      row,
      {
        outer: Math.max(here.outer, comes),
        flight: Math.max(here.flight, comes),
        city: Math.max(here.city, comes),
        wide: here.wide * (1 - comes),
        light: way1,
        strength: shows * (copy > 0 ? within(closed, 0.3, 0.5) : 1),
        words: copy > 0 ? within(closed, 0.8, 1) : 1,
      },
    );
  });
  const one = answer
    .slice(0, 1)
    .map((row) =>
      drawStrip(form, "one strip", stripAt(form, 0), row, { ...FULL, strength: shot.one.strip }),
    );
  const strips = [...rest, ...out.toReversed(), ...one].filter((strip) => strip !== null);
  return {
    surfaces: strips.flatMap(({ surfaces }) => surfaces),
    labels: strips.flatMap(({ labels }) => labels),
  };
}

/** The name of the strips, and their number: first the middle, and then the answer. */
function drawCounts(form: Form, { shot, middle, answer }: Now): readonly Text[] {
  const { counts, first, own } = shot;
  const { y, size, word } = form.count;
  const made = middle.filter((_, i) => own > 0 || madeAt(first, i, middle.length).strip > 0.5);
  const texts = [
    ["middle", made.length, "text", counts.middle],
    ["answer", answer.length, "answer", counts.answer],
  ] as const;
  return texts.flatMap(([words, n, tone, shows]) => {
    const more = { anchor: "start", strength: afterOther(shows) } as const;
    const name = typeset<Tone>(`${words} name`, [form.strips.left, y], words, "text", "name", {
      ...more,
      size: word,
    });
    const at: Place = [edgesOf(name)[1] + 0.5 * word, y];
    return [name, typeset<Tone>(`${words} count`, at, `${n}`, tone, "title", { ...more, size })];
  });
}

/** One line for each order: the two tables, a mark for each row of the middle, their number, and the rows of the answer. */
function drawBill(form: Form, { shot, rows, place, answer }: Now) {
  const { y, pitch, left, step, right, size, number, height } = form.bill;
  const sizes = sizesOf(rows);
  const lines = ORDERS.map((order, i) => {
    const strength = shot.bill[i]?.middle ?? 0;
    const [n, middle] = [sizes[i] ?? 0, y + i * pitch];
    const runs = shot.own > 0 ? Number(i === place) : (shot.runs[i] ?? 0);
    const bright = mix(0.4, 0.9, runs);
    const tone = { from: "muted", to: "text", k: runs } as const;
    return {
      marks: Array.from({ length: n }, (_, k) =>
        boxAt<Tone>(
          `bill ${i} ${k}`,
          [left + k * step, middle - height / 2],
          [step - 0.5, height],
          0.4,
          "text",
          { strength: strength * bright },
        ),
      ),
      labels: [
        typeset<Tone>(
          `bill ${i} name`,
          [-form.half, middle + HALF_WORD * size],
          nameOf(order),
          tone,
          "note",
          { anchor: "start", size, strength },
        ),
        inMiddle<Tone>(`bill ${i} number`, [left + n * step + 0.8, middle], `${n}`, tone, number, {
          anchor: "start",
          strength,
        }),
        inMiddle<Tone>(`bill ${i} answer`, [right, middle], `${answer.length}`, "answer", number, {
          anchor: "end",
          strength: shot.bill[i]?.answer ?? 0,
        }),
      ],
    };
  });
  const headAt = (words: string, x: number, anchor: "start" | "end", strength = 0) =>
    typeset<Tone>(`bill ${words}`, [x, y - 0.8 * pitch], words, "muted", "data", {
      anchor,
      size: form.head,
      strength,
    });
  return {
    surfaces: lines.flatMap(({ marks }) => marks),
    labels: [
      headAt("middle", left, "start", shot.bill[0]?.middle),
      headAt("answer", right, "end", shot.bill[0]?.answer),
      ...lines.flatMap(({ labels }) => labels),
    ],
  };
}

/** The note of the last step. */
function ownNote({ gone, middle, answer }: Now): string {
  const lost = middle.filter((row) => !answer.some((whole) => isPart(row, whole))).length;
  if (gone === 0) {
    return "Can another pair win? Click on its name to see its rows.";
  }
  if (middle.length === 0) {
    return "The middle is empty, so the answer is empty too.";
  }
  return lost === 0
    ? "Each row in the middle reaches the answer."
    : `${lost} of ${middle.length} in the middle ${lost === 1 ? "does" : "do"} not reach the answer.`;
}

function drawNotes(form: Form, now: Now): readonly Text[] {
  const { notes, ownNote: ownStrength } = now.shot;
  const texts = [
    ...NOTE_IDS.map((id) => [id, NOTES[id], notes[id]] as const),
    ["own", ownNote(now), ownStrength] as const,
  ];
  return notesAt<Tone>(texts, [-form.half, form.note.y], form.note.size, "text");
}

/** The space at the two ends of a line that the person can click. */
const AROUND = 1.6;
/** In the last step, a click takes a row away or puts it back, and a click on a line of the bill takes this order. */
function areasOf(form: Form, { shot, gone }: Now, own: Own): readonly Area[] {
  if (shot.own === 0) {
    return [];
  }
  const { bill, half, pitch } = form;
  return [
    ...BITS.map(({ table, row, bit }) => {
      const [left, middle] = rowAt(form, table, row);
      const away = isGone(gone, table, row);
      const name = Object.values(TABLES[table][row] ?? {}).join(" ");
      return {
        key: `row ${table} ${row}`,
        corners: cornersOf([left, middle - pitch / 2], [form.tables[table].row.width, pitch]),
        label: `${away ? "Put back" : "Take away"} ${name} in ${table}`,
        tabStop: true,
        set: { gone: away ? gone - bit : gone + bit },
      };
    }),
    ...ORDERS.map((order, i) => ({
      key: `order ${i}`,
      corners: cornersOf(
        [-half - AROUND, bill.y + (i - 0.5) * bill.pitch],
        [half + bill.right + 2 * AROUND, bill.pitch],
      ),
      label: `Join ${nameOf(order)} first`,
      // At first no line is pressed. A click on the one that shows marks it as the choice.
      pressed: own.order === i + 1,
      tabStop: true,
      set: { order: i + 1 },
    })),
  ];
}

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const now = nowOf(moment);
  const tables = drawTables(form, now);
  const links = drawLinks(form, now);
  const strips = drawStrips(form, now);
  const bill = drawBill(form, now);
  return {
    boxes: [],
    surfaces: visible([...tables.surfaces, ...strips.surfaces, ...bill.surfaces]),
    lines: visible(links.lines),
    dots: visible(links.dots),
    labels: visible([
      ...tables.labels,
      ...drawCounts(form, now),
      ...strips.labels,
      ...bill.labels,
      ...drawNotes(form, now),
    ]),
    areas: areasOf(form, now, moment.own),
  };
}
