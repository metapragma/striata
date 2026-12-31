/** The picture of a moment, in one of the two forms. */
import { boxAt, cornersOf, type Reach, THERE } from "../../../math/cards";
import {
  type Area,
  type Drawing,
  edgesOf,
  type Label,
  type Line,
  type Paint,
  type Place,
  typeset,
  visible,
} from "../../../math/drawing";
import { notesAt } from "../../../math/lanes";
import { joined, type Layer, lineAround } from "../../../math/layers";
import { mix, smooth, within } from "../../../math/motion";
import { startOfWay } from "../../../math/outline";
import { areaOf, HALF_WORD, inMiddle, pillsOf } from "../../../math/parts";
import { LOOK_IDS, LOOKS, NOTE_IDS, NOTES, type Shot, SIDES, type Side } from "./film";
import type { Form } from "./form";
import {
  BEFORE,
  type Change,
  type Entry,
  NEWS,
  type Pilot,
  pageByTree,
  pageOf,
  ROOM,
  slotOf,
  type Table,
  wayTo,
} from "./table";
import type { Tone } from "./tones";

/** What the picture shows: a shot of the film, or in the last step the choice of the person. */
export interface Moment {
  readonly shot: Shot;
  readonly change: Change;
  /** The place of the new row in `NEWS`, and the place of the entry that the person looks up. */
  readonly news: number;
  readonly name: number;
}

const RADIUS = 0.7;
/** How well the quiet lines show. */
const FAINT = 0.6;

/** The parts of a cut, one after the other. */
const PAGE: readonly [number, number] = [0, 0.2];
/** The rows of the new page go there together, so they do not pass each other. */
const GO: readonly [number, number] = [0.15, 0.5];
const SHIFT: readonly [number, number] = [0.5, 0.65];
const COMES: readonly [number, number] = [0.58, 0.9];
const ENTRY: readonly [number, number] = [0.85, 1];

/** The tree first makes room for a new sign and its page. */
const NEW_SIGN: readonly [number, number] = [0.65, 1];

/** A look-up on its way. The parts of the way of an index with places, and with ids. */
interface Ways {
  readonly line: readonly [number, number];
  readonly tree: readonly [number, number] | null;
  readonly onward: readonly [number, number] | null;
  readonly page: readonly [number, number];
  readonly row: readonly [number, number];
}
const WAYS: Readonly<Record<Side, Ways>> = {
  page: { line: [0, 0.55], tree: null, onward: null, page: [0.55, 0.7], row: [0.75, 1] },
  id: {
    line: [0, 0.35],
    tree: [0.3, 0.42],
    onward: [0.42, 0.75],
    page: [0.75, 0.85],
    row: [0.85, 1],
  },
};

/** A look-up at this moment: the index, the entry, and how far it is. */
interface Look {
  readonly key: string;
  readonly side: Side;
  readonly entry: Entry;
  readonly reach: Reach;
  /** The table that it reads. */
  readonly table: Table;
}
function looksOf({ shot, change, name }: Moment): readonly Look[] {
  if (shot.own === 1) {
    const entry = change.entries[name];
    return entry === undefined
      ? []
      : SIDES.map((side) => ({
          key: `own ${side}`,
          side,
          entry,
          reach: THERE,
          table: change.after,
        }));
  }
  return LOOK_IDS.flatMap((key) => {
    const { side, id, isCut } = LOOKS[key];
    const entry = change.entries.find(({ pilot }) => pilot.id === id);
    const reach = shot.looks[key];
    return entry === undefined || reach.strength === 0
      ? []
      : [{ key, side, entry, reach, table: isCut ? change.after : BEFORE }];
  });
}
/** How much of a part of a look-up is there. */
const partOf = ({ reach }: Look, part: readonly [number, number] | null): number =>
  part === null ? 0 : reach.strength * smooth(within(reach.part, ...part));
/** The page that a look-up reads. The index with places knows only the old page. */
const readBy = ({ side, entry, table }: Look): number =>
  side === "page" ? entry.page : pageByTree(table, entry.pilot.id);
const most = (values: readonly number[]): number => Math.max(0, ...values);

/** A text from its left end, with the middle of its letters at a height. */
const inRow = (
  key: string,
  x: number,
  middle: number,
  words: string,
  tone: Paint<Tone>,
  size: number,
  more: Partial<Pick<Label<Tone>, "anchor" | "strength">> = {},
): Label<Tone> => inMiddle<Tone>(key, [x, middle], words, tone, size, { anchor: "start", ...more });
/** The ink on a surface on its way from quiet to bright. It changes fast, so it always stands out. */
const inkFrom = (light: number): Paint<Tone> => ({
  from: "text",
  to: "dark",
  k: within(light, 0.4, 0.6),
});

/** The first part of a line, from its start on. */
const lineTo = (
  key: string,
  from: Place,
  to: Place,
  part: number,
  { strength, ...look }: Pick<Line<Tone>, "width" | "tone" | "strength">,
): Line<Tone> => ({
  key,
  points: startOfWay([from, to], part),
  strength: part > 0 ? strength : 0,
  ...look,
});

/** The places of the parts, without the time. */
function placesOf({ index, table, tree }: Form) {
  const step = ROOM * table.pitch + table.gap;
  const center = table.top + (ROOM * table.pitch) / 2;
  const middleOf = (page: number): number => center + (page - 1) * step;
  return {
    /** The left end of a row, and its upper end. The first page is 1, and the first slot 0. */
    rowLeft: table.left + table.tile,
    slot: (page: number, slot: number): number =>
      table.top + (page - 1) * step + slot * table.pitch + (table.pitch - table.height) / 2,
    page: {
      size: [table.width, ROOM * table.pitch + 2 * table.pad] as Place,
      top: (page: number): number => table.top + (page - 1) * step - table.pad,
      middle: middleOf,
    },
    /** The middle of a way in the tree, and of the sign after it. The first one is 0. */
    way: (i: number): number => middleOf(i + 1),
    sign: (i: number): number => middleOf(i + 1.5),
    entry: (i: number): number => index.top + i * index.pitch,
    entryMiddle: (i: number): number => index.top + i * index.pitch + index.height / 2,
    treeRight: tree.left + tree.width,
    tableRight: table.left + table.width,
  };
}

/** The place of a way in the tree, by its page, while the tree gets one more. */
const wayOf = (form: Form, { after }: Change, grown: number, page: number): number => {
  const { way } = placesOf(form);
  const [before, now] = [BEFORE.ways.indexOf(page), after.ways.indexOf(page)];
  return mix(way(before < 0 ? now : before), way(now), grown);
};

/** The way of a row: 0 is its place before the cut, and 1 its place after it. */
function goneOf({ change, shot }: Moment, id: number): number {
  const { after, news } = change;
  if (id === news.id) {
    return smooth(within(shot.cut, ...COMES));
  }
  const stays = pageOf(after, id) === pageOf(BEFORE, id);
  return smooth(within(shot.cut, ...(stays ? SHIFT : GO)));
}

/** One row of the table. A row on its way goes over the others. */
function drawRow(form: Form, moment: Moment, looks: readonly Look[], { id, name }: Pilot) {
  const { shot, change } = moment;
  const { table, sizes } = form;
  const places = placesOf(form);
  const isNew = id === change.news.id;
  const page = pageOf(change.after, id);
  const gone = goneOf(moment, id);
  const from = isNew ? table.waits : places.slot(pageOf(BEFORE, id), slotOf(BEFORE, id));
  const to = places.slot(page, slotOf(change.after, id));
  const top = mix(from, to, gone);
  const found = looks
    .filter((look) => look.entry.pilot.id === id && readBy(look) === pageOf(look.table, id))
    .map((look) => partOf(look, WAYS[look.side].row));
  const light = most([
    ...found,
    isNew ? shot.fresh : page === pageOf(BEFORE, id) ? 0 : shot.moved * gone,
  ]);
  // The new row is there before it moves.
  const strength = isNew ? smooth(within(shot.comes, 0, 0.5)) : 1;
  const middle = top + table.height / 2;
  const width = table.width - table.tile - table.pad;
  const layer: Layer<Tone> = {
    surfaces: [
      boxAt<Tone>(`row ${id}`, [places.rowLeft, top], [width, table.height], RADIUS, "row", {
        light,
        strength,
      }),
    ],
    lines: [],
    labels: [
      inRow(`row ${id} id`, places.rowLeft + table.id, middle, `${id}`, inkFrom(light), sizes.row, {
        strength,
      }),
      inRow(
        `row ${id} name`,
        places.rowLeft + table.name,
        middle,
        name,
        inkFrom(light),
        sizes.row,
        {
          strength,
        },
      ),
    ],
  };
  return { layer, isOver: from !== to && gone > 0 && gone < 1 };
}

/** The pages below the rows, with their numbers. A new page comes at the end. */
function drawPages(form: Form, moment: Moment, looks: readonly Look[]): Partial<Layer<Tone>> {
  const { table, sizes, wire } = form;
  const places = placesOf(form);
  const pages = moment.change.after.pages.map((_, i) => {
    const page = i + 1;
    return {
      page,
      strength: page > BEFORE.pages.length ? smooth(within(moment.shot.cut, ...PAGE)) : 1,
      read: most(
        looks
          .filter((look) => readBy(look) === page)
          .map((look) => partOf(look, WAYS[look.side].page)),
      ),
    };
  });
  return {
    surfaces: pages.map(({ page, strength }) =>
      boxAt<Tone>(
        `page ${page}`,
        [table.left, places.page.top(page)],
        places.page.size,
        RADIUS,
        "place",
        { light: 0, strength },
      ),
    ),
    lines: pages.map(({ page, read }) =>
      lineAround<Tone>(
        `read ${page}`,
        [table.left, places.page.top(page)],
        places.page.size,
        wire.bright,
        "entry",
        read,
        RADIUS,
      ),
    ),
    labels: pages.map(({ page, strength }) =>
      inRow(
        `number ${page}`,
        table.left + table.tile / 2,
        places.page.middle(page),
        `${page}`,
        "text",
        sizes.page,
        { anchor: "middle", strength },
      ),
    ),
  };
}

/** An index by name, and its lines: to the pages, or to the ways of the tree. */
function drawIndex(
  form: Form,
  moment: Moment,
  looks: readonly Look[],
  side: Side,
): Partial<Layer<Tone>> {
  const { shot, change } = moment;
  const { index, table, sizes, wire } = form;
  const places = placesOf(form);
  const left = index.left[side];
  const there = side === "page" ? 1 : shot.right;
  const mine = looks.filter((look) => look.side === side);
  const from = (i: number): Place => [
    side === "page" ? left + index.width : left,
    places.entryMiddle(i),
  ];
  const to = ({ pilot, page }: Entry): Place => {
    if (side === "page") {
      return [table.left, places.page.middle(page)];
    }
    const { id } = pilot;
    const { way } = places;
    // The way of an old row in the tree changes with the tree.
    const now = way(wayTo(change.after, id));
    const old = id === change.news.id ? now : way(wayTo(BEFORE, id));
    return [places.treeRight, mix(old, now, shot.grown)];
  };
  const entries = change.entries.map((entry, i) => ({
    ...entry,
    i,
    strength:
      there * (entry.pilot === change.news ? shot.comes * smooth(within(shot.cut, ...ENTRY)) : 1),
    light: most(mine.filter((look) => look.entry === entry).map(({ reach }) => reach.strength)),
    wrong: side === "page" && change.wrong.includes(entry.pilot.id) ? shot.wrong.page : 0,
  }));
  return {
    surfaces: entries.flatMap(({ pilot, i, strength, light, wrong }) => [
      boxAt<Tone>(
        `entry ${side} ${i}`,
        [left, places.entry(i)],
        [index.width, index.height],
        RADIUS,
        "entry",
        { light, strength },
      ),
      boxAt<Tone>(
        `wrong ${pilot.id}`,
        [left + index.width - index.mark, places.entry(i)],
        [index.mark, index.height],
        RADIUS,
        "answer",
        { strength: wrong * strength },
      ),
    ]),
    lines: [
      ...entries.map((entry) =>
        lineTo(`line ${side} ${entry.i}`, from(entry.i), to(entry), 1, {
          width: wire.quiet,
          tone: "quiet",
          strength: FAINT * entry.strength,
        }),
      ),
      ...mine.flatMap((look) => {
        const i = change.entries.indexOf(look.entry);
        const { line, onward } = WAYS[side];
        const bright = {
          width: wire.bright,
          tone: "entry",
          strength: look.reach.strength,
        } as const;
        const page = readBy(look);
        const parts = [
          lineTo(
            `look ${look.key}`,
            from(i),
            to(look.entry),
            smooth(within(look.reach.part, ...line)),
            bright,
          ),
        ];
        return onward === null
          ? parts
          : [
              ...parts,
              lineTo(
                `onward ${look.key}`,
                [form.tree.left, wayOf(form, change, shot.grown, page)],
                [places.tableRight, places.page.middle(page)],
                smooth(within(look.reach.part, ...onward)),
                bright,
              ),
            ];
      }),
    ],
    labels: entries.flatMap(({ pilot, page, i, strength, light, wrong }) => [
      inRow(
        `name ${side} ${i}`,
        left + index.name,
        places.entryMiddle(i),
        pilot.name,
        inkFrom(light),
        sizes.entry,
        { strength },
      ),
      inRow(
        `value ${side} ${i}`,
        left + index.width - index.value,
        places.entryMiddle(i),
        `${side === "page" ? page : pilot.id}`,
        inkFrom(most([light, wrong])),
        sizes.entry,
        { anchor: "end", strength },
      ),
    ]),
  };
}

/** The page above the rows: page numbers, and a sign between two of them. */
function drawTree(form: Form, moment: Moment, looks: readonly Look[]): Partial<Layer<Tone>> {
  const { shot, change } = moment;
  const { tree, table, sizes, wire } = form;
  const { after } = change;
  const places = placesOf(form);
  const middle = tree.left + tree.width / 2;
  const there = shot.right;
  const isOld = (page: number): boolean => BEFORE.ways.includes(page);
  const comes = there * smooth(within(shot.grown, ...NEW_SIGN));
  const ways = after.ways.map((page) => ({
    page,
    y: wayOf(form, change, shot.grown, page),
    strength: isOld(page) ? there : comes,
    light: most(
      looks
        .filter((look) => look.side === "id" && readBy(look) === page)
        .map((look) => partOf(look, WAYS.id.tree)),
    ),
  }));
  const signs = after.signs.map((sign, i) => {
    const before = BEFORE.signs.indexOf(sign);
    return {
      sign,
      y: mix(places.sign(before < 0 ? i : before), places.sign(i), shot.grown),
      strength: before < 0 ? comes : there,
      light: before < 0 ? shot.moved * smooth(within(shot.grown, ...NEW_SIGN)) : 0,
    };
  });
  const last = after.ways.length - 1;
  const bottom = mix(places.way(BEFORE.ways.length - 1), places.way(last), shot.grown);
  const half = places.page.size[1] / 2;
  return {
    surfaces: [
      boxAt<Tone>(
        "tree",
        [tree.left, places.way(0) - half],
        [tree.width, bottom - places.way(0) + 2 * half],
        RADIUS,
        "place",
        { light: 0, strength: there },
      ),
      ...ways.map(({ page, y, strength, light }) =>
        boxAt<Tone>(
          `way ${page}`,
          [middle - tree.way[0] / 2, y - tree.way[1] / 2],
          tree.way,
          RADIUS,
          "entry",
          { strength: strength * light },
        ),
      ),
      ...signs.map(({ sign, y, strength, light }) =>
        boxAt<Tone>(
          `sign ${sign}`,
          [middle - tree.sign[0] / 2, y - tree.sign[1] / 2],
          tree.sign,
          RADIUS,
          "entry",
          { light, strength },
        ),
      ),
    ],
    lines: ways.map(({ page, y, strength }) =>
      lineTo(
        `line tree ${page}`,
        [tree.left, y],
        [table.left + table.width, places.page.middle(page)],
        1,
        { width: wire.quiet, tone: "quiet", strength: FAINT * strength },
      ),
    ),
    labels: [
      ...ways.map(({ page, y, strength, light }) =>
        typeset<Tone>(
          `way ${page}`,
          [middle, y + HALF_WORD * sizes.way],
          `page ${page}`,
          inkFrom(light),
          "data",
          { size: sizes.way, strength },
        ),
      ),
      ...signs.map(({ sign, y, strength, light }) =>
        inRow(`sign ${sign}`, middle, y, `${sign}`, inkFrom(light), sizes.sign, {
          anchor: "middle",
          strength,
        }),
      ),
    ],
  };
}

/** The names of the lists and of their columns. */
function headsOf(form: Form, { shot }: Moment): readonly Label<Tone>[] {
  const { index, table, tree, heads, sizes } = form;
  const { rowLeft } = placesOf(form);
  const head = (
    key: string,
    x: number,
    words: string,
    tone: Paint<Tone>,
    more: Partial<Pick<Label<Tone>, "anchor" | "strength">> = {},
  ) =>
    typeset<Tone>(`head ${key}`, [x, heads.name], words, tone, "value", {
      anchor: "start",
      size: sizes.head,
      ...more,
    });
  const column = (
    key: string,
    x: number,
    words: string,
    tone: Paint<Tone>,
    more: Partial<Pick<Label<Tone>, "anchor" | "strength">> = {},
  ) =>
    typeset<Tone>(`column ${key}`, [x, heads.columns], words, tone, "data", {
      anchor: "start",
      size: sizes.column,
      ...more,
    });
  return [
    ...SIDES.flatMap((side) => {
      const left = index.left[side];
      const strength = side === "page" ? 1 : shot.right;
      const tone: Paint<Tone> = { from: "muted", to: "text", k: shot.speaks[side] };
      return [
        side === "page"
          ? head(side, left, heads.index.page, tone)
          : head(side, left + index.width, heads.index.id, tone, { anchor: "end", strength }),
        column(`${side} name`, left + index.name, "name", "muted", { strength }),
        // What the entry stores is the difference between the two indexes.
        column(`${side} value`, left + index.width - index.value, side, tone, {
          anchor: "end",
          strength,
        }),
      ];
    }),
    head("table", table.left, "table by id", "text"),
    column("row id", rowLeft + table.id, "id", "muted"),
    column("row name", rowLeft + table.name, "name", "muted"),
    head("tree", tree.left + tree.width / 2, "tree by id", "text", {
      anchor: "middle",
      strength: shot.right,
    }),
  ];
}

/** The number of the wrong entries below each index, and the number of the pages that a look-up reads. */
function countsOf(form: Form, { shot, change, name }: Moment): readonly Label<Tone>[] {
  const { counts, index } = form;
  const count = (
    key: string,
    side: Side,
    y: number,
    n: number,
    words: string,
    tone: Paint<Tone>,
    strength: number,
  ): readonly Label<Tone>[] => {
    const large = typeset<Tone>(key, [index.left[side], y], `${n}`, tone, "title", {
      anchor: "start",
      size: counts.large,
      strength,
    });
    const at: Place =
      counts.below === null
        ? [edgesOf(large)[1] + 0.5 * counts.small, y]
        : [index.left[side], y + counts.below];
    return [
      large,
      typeset<Tone>(`${key} words`, at, words, "text", "note", {
        anchor: "start",
        size: counts.small,
        strength,
      }),
    ];
  };
  return SIDES.flatMap((side) => {
    const wrong = side === "page" ? change.wrong.length : 0;
    // A page of the table, and before it the page of the tree. The index itself is not in this number.
    const reads = WAYS[side].tree === null ? 1 : 2;
    const id = change.entries[name]?.pilot.id ?? 0;
    const isLost = side === "page" && shot.own > 0 && change.wrong.includes(id);
    return [
      ...count(
        `wrong ${side}`,
        side,
        counts.wrong,
        wrong,
        wrong === 1 ? "wrong entry" : "wrong entries",
        "answer",
        smooth(shot.wrong[side]),
      ),
      ...count(
        `reads ${side}`,
        side,
        counts.reads,
        reads,
        isLost ? "page read, not found" : reads === 1 ? "page read" : "pages read",
        "text",
        smooth(shot.reads),
      ),
    ];
  });
}

const chipsOf = (form: Form, { news }: Moment, strength: number) =>
  pillsOf<Tone>(
    form.chips,
    "news",
    NEWS.map(({ id, name }) => `${id} ${name}`),
    strength,
    { on: "text", off: "text" },
    (i) => i === news,
  );

/** What the picture of the person shows, in one sentence. */
export function sayOf({ after, entries }: Change, name: number): string {
  const entry = entries[name];
  if (entry === undefined) {
    return "";
  }
  const { pilot, page } = entry;
  const now = pageOf(after, pilot.id);
  return page === now
    ? `${pilot.name} is in page ${now}. Both ways find the row.`
    : `${pilot.name} is in page ${now}. Only the way by the id finds it.`;
}

/** The person can take another new row, or look for a name. Each entry of the name does the same. */
function areasOf(
  form: Form,
  moment: Moment,
  start: Pick<Moment, "news" | "name">,
): readonly Area[] {
  if (moment.shot.own < 1) {
    return [];
  }
  const { index } = form;
  const { entry } = placesOf(form);
  const entries = (side: Side): readonly Area[] =>
    moment.change.entries.map(({ pilot }, i) => ({
      key: `entry ${side} ${i}`,
      corners: cornersOf(
        [index.left[side], entry(i) - (index.pitch - index.height) / 2],
        [index.width, index.pitch],
      ),
      label: `Look for ${pilot.name}: the entry with the ${side}`,
      tabStop: true,
      set: { name: i },
      pressed: i === moment.name && i !== start.name,
    }));
  // From left to right: the entries with the page, the new rows, and the entries with the id.
  return [
    ...entries("page"),
    ...chipsOf(form, moment, 1).map((chip) =>
      areaOf(chip, { news: chip.i }, chip.on && chip.i !== start.news),
    ),
    ...entries("id"),
  ];
}

export function draw(
  form: Form,
  moment: Moment,
  start: Pick<Moment, "news" | "name">,
): Drawing<Tone> {
  const { shot, change, name } = moment;
  const looks = looksOf(moment);
  const chips = chipsOf(form, moment, shot.own);
  const rows = change.entries.map(({ pilot }) => drawRow(form, moment, looks, pilot));
  const [x, y] = form.chips.name;
  const newRow: Place = [x, y + HALF_WORD * form.sizes.column];
  const { surfaces, lines, labels } = joined<Tone>([
    drawPages(form, moment, looks),
    ...rows.filter(({ isOver }) => !isOver).map(({ layer }) => layer),
    drawTree(form, moment, looks),
    ...SIDES.map((side) => drawIndex(form, moment, looks, side)),
    {
      surfaces: chips.map(({ key, outline, strength, on }) => ({
        key,
        outline,
        tone: on ? "choice" : "place",
        light: 0,
        strength,
      })),
      labels: [
        typeset<Tone>("news", newRow, "new row", "muted", "note", {
          anchor: "start",
          size: form.sizes.column,
          strength: shot.own,
        }),
        ...chips.map(({ text }) => text),
      ],
    },
  ]);
  const over = joined<Tone>(rows.filter(({ isOver }) => isOver).map(({ layer }) => layer));
  const notes = [
    ...NOTE_IDS.map((id) => [id, NOTES[id], shot.notes[id]] as const),
    ["own", sayOf(change, name), shot.own] as const,
  ];
  return {
    boxes: [],
    surfaces: visible(surfaces),
    lines: visible(lines),
    dots: [],
    labels: visible([
      ...labels,
      ...headsOf(form, moment),
      ...countsOf(form, moment),
      ...notesAt<Tone>(notes, form.note.at, form.note.size, "text"),
    ]),
    areas: areasOf(form, moment, start),
    moving: {
      plates: [],
      surfaces: visible(over.surfaces),
      lines: visible(over.lines),
      labels: visible(over.labels),
    },
  };
}
