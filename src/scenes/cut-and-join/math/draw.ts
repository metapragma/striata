/** The picture: a story with the places of one form. */
import {
  cellOf,
  type Form,
  flightPart,
  middleOf,
  mixSpans,
  pilotRow,
  type Span,
  spanOf,
  wholeLeft,
} from "../../../math/cut/form";
import { drawLookUp } from "../../../math/cut/look-up";
import { columnNames, partName } from "../../../math/cut/names";
import { drawBlock, keysOnWay, oneRow, type Tone, text } from "../../../math/cut/rows";
import { type AnyColumn, PILOTS, type PilotColumn, ROWS_OF, TABLE } from "../../../math/cut/table";
import {
  type Area,
  CAPTION,
  type Drawing,
  edgesOf,
  LABEL_STYLES,
  type Label,
  type Line,
  type Place,
  type Surface,
  visible,
} from "../../../math/drawing";
import { mix, mixAll, smooth, smoother, within } from "../../../math/motion";
import { type Box, besideBox, cutOut, roundedBox } from "../../../math/outline";
import { cells, columnOf, type Row, rowOutline } from "../../../math/table";
import { CUTS, type Story } from "./story";

/** The places of the words below the pilots, in the two forms. */
interface Words {
  readonly note: { readonly at: Place; readonly size: number; readonly line: number };
  readonly count: { readonly at: Place; readonly size: number };
  /** A note beside the number, about a cut of the person. */
  readonly luck: { readonly at: Place; readonly size: number; readonly line: number };
  /** The word beside or below the number: its size, and how far it is below the number. */
  readonly word: { readonly size: number; readonly below: number };
}

const WORDS = {
  wide: {
    note: { at: [CAPTION[0], 39], size: LABEL_STYLES.note.size, line: 5 },
    count: { at: [CAPTION[0], 44.5], size: 27 },
    luck: { at: [-22, 44.5], size: LABEL_STYLES.note.size, line: 5 },
    word: { size: 7.6, below: 0 },
  },
  tall: {
    note: { at: [-36.5, 38], size: 3, line: 4.6 },
    count: { at: [-37, 31], size: 18 },
    luck: { at: [-12, 38], size: 3, line: 4.6 },
    word: { size: 6.5, below: 8 },
  },
} as const satisfies Record<string, Words>;

/** The space beside a column that moves over the other columns. */
const SLIT = 0.33;

/** The same row, with the columns on their way from one order to another one. */
function between(a: Row<PilotColumn>, b: Row<PilotColumn>, k: number): Row<PilotColumn> {
  return {
    ...b,
    columns: b.columns.map((column) => ({
      ...column,
      x: mix(columnOf(a, column.name).x, column.x, k),
    })),
  };
}

/** The notes of the scene: the lines of each of them. */
export interface DrawnWords {
  readonly note: readonly string[];
  readonly luck: readonly string[];
}

export function draw(form: Form, story: Story, words: DrawnWords, pick: number): Drawing<Tone> {
  const { column, cut, pairs, home, room } = story;
  const { open, dense } = form;
  const own = form.tall ? WORDS.tall : WORDS.wide;
  const spanAt = (j: number): Span => spanOf(form.top, open, j);
  const target = pairs.length > TABLE.length ? dense : open;

  // The pilots. If the order of the columns changes, the column of the next cut goes over the others.
  const order = smoother(story.order);
  const left = mix(wholeLeft(form), form.apart.pilots, cut.apart);
  const before = pilotRow(form, open, "id", cut.apart);
  const after = pilotRow(form, open, column, cut.apart);
  const row = between(before, after, order);
  const isMoving = order > 0 && order < 1;
  const seam = left + row.width;
  const blocks = PILOTS.map((pilot, i) => {
    const rows = ROWS_OF[i] ?? [];
    const whole: Span = [spanAt(rows[0] ?? 0)[0], spanAt(rows.at(-1) ?? 0)[1]];
    const one = mixSpans(whole, spanOf(form.apart.top, open, i), cut.apart);
    const drawn = drawBlock<PilotColumn>(
      {
        key: `pilot-${i}`,
        rows: rows.map((j) => ({
          span: cut.apart > 0 ? one : spanAt(j),
          words: pilot,
          light: story.pilots[i] ?? 0,
        })),
        one,
        melt: cut.melt,
      },
      row,
      left,
      "pilot",
      (_, name) => (isMoving && name === column ? 0 : 1),
    );
    return { ...drawn, one };
  });

  // After the join, the long rows go to the place of the one table, and the flights lose the copy of the id.
  const back = 1 - home;
  const state =
    home > 0
      ? { ...cut, own: smoother(within(back, 0, 0.4)), apart: smoother(within(back, 0.35, 1)) }
      : cut;
  const flights = mixAll(
    flightPart(form, open, column, state.own, state.apart),
    flightPart(form, dense, column, state.own, state.apart),
    pairs.length > TABLE.length ? room : 0,
  );
  const slotAt = (s: number): Span => spanOf(form.top, target, s);
  const flightRows = TABLE.map((item, j) => {
    const slots = [...pairs.keys()].filter((s) => pairs[s]?.flight === j);
    return drawBlock<AnyColumn>(
      {
        ...oneRow(`flight-${j}`, spanAt(j), item, 0),
        rows: slots.map((s) => ({ span: slotAt(s), words: item, light: pairs[s]?.row ?? 0 })),
        melt: 1 - (slots.length === 1 && target === open ? 1 : room),
      },
      flights.row,
      flights.left,
      "flight",
      (_, name) => (name === column && state.own < 1 ? 0 : 1),
    );
  });
  // The rows that have come together: the copy of a pilot, and its flight.
  const open1 = pilotRow(form, open, column, state.apart);
  const copyRow = pilotRow(form, target, column, state.apart);
  const copyLeft = mix(wholeLeft(form), form.apart.flights - copyRow.width, state.apart);
  /** The place of a row after the join, while the flights make room. */
  const rowAt = (s: number): Span => {
    const j = pairs[s]?.flight ?? 0;
    const slots = [...pairs.keys()].filter((other) => pairs[other]?.flight === j);
    const [top, bottom] = spanAt(j);
    const share = (bottom - top) / slots.length;
    const index = slots.indexOf(s);
    return target === open
      ? spanAt(j)
      : mixSpans([top + index * share, top + (index + 1) * share], slotAt(s), room);
  };
  const lookUps = [...pairs.keys()]
    .sort((a, b) => (pairs[a]?.light ?? 0) - (pairs[b]?.light ?? 0))
    .flatMap((s) => {
      const pair = pairs[s];
      const pilot = PILOTS[pair?.pilot ?? -1];
      if (pair === undefined || pilot === undefined) {
        return [];
      }
      const middle = middleOf(rowAt(s));
      // Before the flights make room, all lines of a flight end at the middle of its row.
      const end = mix(middleOf(spanAt(pair.flight)), middle, target === open ? 0 : room);
      return [
        drawLookUp(
          form,
          {
            key: `${s}`,
            pilot: [seam, middleOf(blocks[pair.pilot]?.one ?? spanAt(0))],
            flight: [flights.left, end],
            line: pair.line,
            copy: pair.copy,
            light: pair.light,
          },
          { from: open1, to: copyRow, words: pilot, light: pair.row },
        ),
      ];
    });
  const copies = pairs.map((pair, s) =>
    pair.copy >= 1
      ? drawBlock<PilotColumn>(
          oneRow(
            `copy-${s}`,
            rowAt(s),
            PILOTS[pair.pilot] ?? { name: "", base: "", id: 0 },
            pair.row,
          ),
          copyRow,
          copyLeft,
          "pilot",
        )
      : { surfaces: [], labels: [] },
  );

  // The flights get a copy of the column at the cut, and give it back when the long rows become the table.
  const keyInFlights = columnOf(flights.row, column);
  const keys = keysOnWay(
    keyInFlights,
    TABLE.map((item, j) => ({
      key: `key-${j}`,
      word: item[column],
      from: home > 0 ? copyLeft + columnOf(copyRow, column).x : left + columnOf(row, column).x,
      to: flights.left + keyInFlights.x,
      y: middleOf(spanAt(j)),
      light: pairs.find(({ flight }) => flight === j)?.row ?? 0,
    })),
    state.own,
  );

  // The lines of the copies that wait go behind the copies that have arrived.
  const arrived = [...pairs.keys()]
    .filter((s) => (pairs[s]?.copy ?? 0) >= 1)
    .map((s): Box => {
      const [top, bottom] = rowAt(s);
      return [
        [copyLeft, top],
        [copyLeft + copyRow.width, bottom],
      ];
    });
  const lines = lookUps
    .flatMap((look) => look.lines)
    .flatMap((line) =>
      arrived
        .reduce((parts, box) => parts.flatMap((part) => besideBox(part, box)), [
          line.points,
        ] as readonly (readonly Place[])[])
        .map((points, i) => ({ ...line, key: i === 0 ? line.key : `${line.key}-${i}`, points })),
    );

  // When the long rows are the table again, the pilots and the lines are not necessary any more.
  const gone = 1 - smooth(within(home, 0, 0.35));
  const faded = <Item extends { readonly strength: number }>(
    items: readonly Item[],
    more = 1,
  ): readonly Item[] =>
    visible(items.map((item) => ({ ...item, strength: item.strength * more * story.strength })));

  const pilotTable = { left, top: mix(form.top, form.apart.top, cut.apart), row };
  const flightTable = { left: flights.left, top: form.top, row: flights.row };
  const longRows = { left: copyLeft, top: form.top, row: copyRow };
  // The name of the next cut goes with its column. The name of a column below it is away until the column shows again.
  const isUnder = (name: PilotColumn): boolean =>
    name !== column && columnOf(before, name).x !== columnOf(after, name).x;
  const headOf = (name: PilotColumn): number =>
    isUnder(name) ? 1 - smooth(within(Math.min(order, 1 - order), 0.02, 0.2)) : 1;
  const names = [
    ...faded(
      [
        partName(form, "pilot", pilotTable, cut),
        ...columnNames(form, "head-pilot", "pilot", pilotTable, cut, headOf),
      ],
      gone,
    ),
    ...faded(columnNames(form, "head-copy", "pilot", longRows, state), story.heads),
    ...faded([
      partName(form, "flight", flightTable, state),
      ...columnNames(form, "head-flight", "flight", flightTable, state),
    ]),
  ];

  const strip = drawStrip(isMoving, before, after, left, order, story, spanAt);
  const answer = drawCount(own, pairs.length, smooth(story.count));

  return {
    boxes: [],
    surfaces: [
      ...faded(
        blocks.flatMap(({ surfaces }) => surfaces),
        gone,
      ),
      ...faded(copies.flatMap(({ surfaces }) => surfaces)),
      ...faded(flightRows.flatMap(({ surfaces }) => surfaces)),
    ],
    lines: faded(lines, gone),
    dots: faded(
      lookUps.flatMap(({ dots }) => dots),
      gone,
    ),
    labels: [
      ...names,
      ...faded(
        blocks.flatMap(({ labels }) => labels),
        gone,
      ),
      ...faded(copies.flatMap(({ labels }) => labels)),
      ...faded(flightRows.flatMap(({ labels }) => labels)),
      ...faded(noteOf("note", own.note, words.note, story.note)),
      ...faded(noteOf("luck", own.luck, words.luck, story.luck)),
      ...faded(answer),
    ],
    areas: story.free
      ? areasOf(form, row, left, pilotTable.top, blocks.at(-1)?.one[1] ?? 0, pick)
      : [],
    moving: {
      plates: [],
      surfaces: [
        ...faded(strip.surfaces),
        ...faded(lookUps.flatMap(({ surfaces }) => surfaces)).filter(
          ({ outline }) => outline.length > 0,
        ),
      ],
      lines: faded(strip.lines),
      labels: [
        ...faded(strip.labels),
        ...faded(keys),
        ...faded(lookUps.flatMap(({ labels }) => labels)),
      ],
    },
  };
}

/** The column of the next cut on its way over the other columns, to the last place. */
function drawStrip(
  isMoving: boolean,
  before: Row<PilotColumn>,
  after: Row<PilotColumn>,
  left: number,
  k: number,
  story: Story,
  spanAt: (j: number) => Span,
) {
  if (!isMoving) {
    return { surfaces: [], lines: [], labels: [] };
  }
  const { column } = story;
  const [from, to] = [cellOf(before, column, left), cellOf(after, column, left)];
  const [start, end] = [mix(from[0], to[0], k), mix(from[1], to[1], k)];
  const x = mix(columnOf(before, column).x, columnOf(after, column).x, k);
  const tiles = TABLE.map((item, j) => {
    const place: Place = [left, middleOf(spanAt(j))];
    const light = story.pilots[PILOTS.findIndex(({ id }) => id === item.id)] ?? 0;
    const whole = rowOutline(place, before, "right");
    const side = (key: string, at: number): Line<Tone> => ({
      key: `strip-${key}-${j}`,
      points: [
        [at, place[1] - before.height / 2],
        [at, place[1] + before.height / 2],
      ],
      width: SLIT,
      tone: "ground",
      strength: 1,
    });
    return {
      surface: {
        key: `strip-${j}`,
        outline: cutOut(whole, start, end),
        whole,
        tone: "pilot",
        light,
        strength: 1,
      } as Surface<Tone>,
      lines: [side("left", start), side("right", end)],
      labels: cells(`strip-${j}`, [{ ...columnOf(before, column), x }], item, place, light),
    };
  });
  return {
    surfaces: tiles.map(({ surface }) => surface),
    lines: tiles.flatMap(({ lines }) => lines),
    labels: tiles.flatMap(({ labels }) => labels) as readonly Label<Tone>[],
  };
}

/** A small text of one or two lines. */
const noteOf = (
  key: string,
  { at, size, line }: Words["note"],
  lines: readonly string[],
  strength: number,
): readonly Label<Tone>[] =>
  lines.map((words, i) =>
    text(`${key}-${i}`, [at[0], at[1] + i * line], words, "text", "note", {
      anchor: "start",
      size,
      strength,
    }),
  );

/** The number of rows after the join, large, and the word next to it. */
function drawCount({ count, word }: Words, rows: number, strength: number): readonly Label<Tone>[] {
  const number = text("count", count.at, `${rows}`, "answer", "giant", {
    anchor: "start",
    size: count.size,
    strength,
  });
  const [start, end] = edgesOf(number);
  const place: Place =
    word.below > 0 ? [start, count.at[1] + word.below] : [end + 0.35 * word.size, count.at[1]];
  return [
    number,
    text("count-word", place, "rows", "text", "title", {
      anchor: "start",
      size: word.size,
      strength,
    }),
  ];
}

/**
 * Each column of the pilots, with its name above it, is a place for a click. A
 * place belongs to its column: when a cut moves the column, the place goes with it.
 */
function areasOf(
  form: Form,
  row: Row<PilotColumn>,
  left: number,
  top: number,
  bottom: number,
  pick: number,
): readonly Area[] {
  const upper = top - form.headUp - form.headSize;
  return CUTS.map((name, i): Area => {
    const [start, end] = cellOf(row, name, left);
    return {
      key: `cut-${name}`,
      corners: roundedBox(
        [(start + end) / 2, (upper + bottom) / 2],
        [end - start, bottom - upper],
        [0, 0, 0, 0],
      ),
      label: `Cut the table at the column "${name}"`,
      pressed: pick === i + 1,
      tabStop: true,
      set: { pick: pick === i + 1 ? 0 : i + 1 },
    };
  });
}
