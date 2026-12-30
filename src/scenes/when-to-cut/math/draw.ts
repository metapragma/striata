/** The picture: a story with the places of one form. */
import { drawArc } from "../../../math/cut/arc";
import { drawCells } from "../../../math/cut/cells";
import {
  cellOf,
  flightPart,
  middleOf,
  mixSpans,
  PAD,
  pilotRow,
  type Span,
  spanOf,
  wholeLeft,
} from "../../../math/cut/form";
import { drawLookUp } from "../../../math/cut/look-up";
import { partName } from "../../../math/cut/names";
import { blend, keysOnWay, type Tone, text } from "../../../math/cut/rows";
import { type AnyColumn, RULE as KEY, type PilotColumn } from "../../../math/cut/table";
import { type Area, type Drawing, type Label, visible } from "../../../math/drawing";
import { mix, mixAll, smooth, smoother, within } from "../../../math/motion";
import { roundedBox } from "../../../math/outline";
import { columnOf, heads, type Row } from "../../../math/table";
import type { Places } from "./form";
import type { Result } from "./rules";
import { NEW, PICKS, type Story, type StoryRow } from "./story";

/** The space between the table and a new row that is not a part of it, in rows. */
const BELOW = 0.45;
/** The way of a row that comes, in hundredths of the picture height. */
const WAY = 2.4;

/** The word for each result. */
export const ANSWERS: Readonly<Record<Result, string>> = {
  nothing: "no copy",
  everything: "a key",
  some: "a copy",
};

export function draw(places: Places, story: Story, picked: readonly AnyColumn[]): Drawing<Tone> {
  const { guest, own, apart, melt } = story;
  // First the other rows go away, and then the two rows get large.
  const gone = smooth(within(story.zoom, 0, 0.4));
  const large = smoother(within(story.zoom, 0.2, 1));
  const pad = mix(PAD, places.pad, large);
  const down = places.down * apart;
  const mixed = mixAll(places.table, places.pair, large);
  const form = {
    ...mixed,
    top: mixed.top + down,
    apart: { ...mixed.apart, top: mixed.apart.top + down },
  };

  const pilots = pilotRow(form, form.open, KEY, apart);
  const left = mix(wholeLeft(form), form.apart.pilots, apart);
  const flights = flightPart(form, form.open, KEY, own, apart);
  const seam = left + pilots.width;
  const flightRow: Row<AnyColumn> = {
    ...flights.row,
    columns: flights.row.columns.filter(({ name }) => own > 0 || name !== KEY),
  };

  const spanAt = ({ index, slot }: StoryRow): Span => {
    const at = index === NEW ? index + BELOW * (1 - guest.joined) : index;
    const [top, bottom] = spanOf(places.table.top, places.table.open, at);
    const low = index === NEW ? WAY * (1 - guest.strength) : 0;
    const inTable: Span = [top + low, bottom + low];
    return slot === null
      ? inTable
      : mixSpans(inTable, spanOf(places.pair.top + down, places.pair.open, slot), large);
  };
  const rows = story.rows
    .map((row) => ({
      row,
      span: spanAt(row),
      strength: row.index === NEW ? guest.strength : row.slot === null ? 1 - gone : 1,
    }))
    .filter(({ strength }) => strength > 0);
  const two = rows.filter(({ row }) => row.slot !== null);
  const others = rows.filter(({ row }) => row.slot === null);
  const all: Span = [two[0]?.span[0] ?? 0, two.at(-1)?.span[1] ?? 0];
  // When the two parts leave each other, the melted pilot gets the height of one row.
  const one = mixSpans(all, spanOf(form.apart.top, form.open, 0), apart);
  const half = (one[1] - one[0]) / 2;
  const cellRows = (part: "pilot" | "flight", items: typeof rows) =>
    items.map(({ row, span, strength }, i) => ({
      key: `${part}-${row.index}`,
      span:
        part === "pilot" && apart > 0
          ? ([one[0] + i * half, one[0] + (i + 1) * half] as const)
          : span,
      words:
        part === "flight" && own < 1
          ? { ...row.words, [KEY]: { ...row.words[KEY], strength: 0 } }
          : row.words,
      // The copy of the id is a part of the flight.
      light: part === "flight" ? { ...row.light, [KEY]: row.light.code } : row.light,
      strength,
    }));
  const meltOf = (column: AnyColumn): number => melt[column];
  const parts = [
    ...others.flatMap((item) => [
      drawCells<PilotColumn>(cellRows("pilot", [item]), pilots, left, "pilot"),
      drawCells<AnyColumn>(cellRows("flight", [item]), flightRow, flights.left, "flight"),
    ]),
    // In one table, the two rows are beside each other only when they stand alone.
    drawCells<PilotColumn>(cellRows("pilot", two), pilots, left, "pilot", meltOf, pad),
    drawCells<AnyColumn>(
      cellRows("flight", two),
      flightRow,
      flights.left,
      "flight",
      (column) => (column === KEY ? 0 : meltOf(column)),
      pad,
    ),
  ];

  const keyInFlights = columnOf(flights.row, KEY);
  const keys = keysOnWay(
    keyInFlights,
    two.map(({ row, span }) => ({
      key: `key-${row.index}`,
      word: row.words[KEY].text,
      from: left + columnOf(pilots, KEY).x,
      to: flights.left + keyInFlights.x,
      y: middleOf(span),
      light: row.light.code,
    })),
    own,
  );

  const middle = (index: number): number =>
    middleOf(rows.find(({ row }) => row.index === index)?.span ?? all);
  const arcs = story.links.map(({ column, rows: [a, b], way }) =>
    drawArc(form, {
      key: `link-${column}-${a}`,
      x: column === "name" ? left : seam,
      from: middle(a),
      to: middle(b),
      depth: column === "name" ? places.left : form.arc,
      way,
    }),
  );
  const lookUps = two.map(({ row, span }) =>
    drawLookUp(form, {
      key: `${row.index}`,
      pilot: [seam, middleOf(one)],
      flight: [flights.left, middleOf(span)],
      line: story.lines,
      copy: 0,
      light: Math.min(row.light[KEY], row.light.code),
    }),
  );

  const top = mix(form.top, form.apart.top, apart);
  const headsOf = <Name extends AnyColumn>(
    key: string,
    row: Row<Name>,
    at: number,
    upper: number,
    strengthOf: (name: Name) => number,
  ): readonly Label<Tone>[] =>
    row.columns.flatMap((column) =>
      heads<Tone>(key, [column], [at, upper], blend("muted", "text", story.heads[column.name]), {
        size: form.headSize,
        strength: strengthOf(column.name),
      }),
    );
  const copied = smooth(within(own, 0.5, 1));
  const cut = { melt: 1, own, apart };
  const names = [
    ...headsOf<PilotColumn>("head-pilot", pilots, left, top, () => 1),
    ...headsOf<AnyColumn>("head-flight", flightRow, flights.left, form.top, (name) =>
      name === KEY ? copied : 1,
    ),
    partName(form, "pilot", { left, top, row: pilots }, cut),
    partName(form, "flight", { left: flights.left, top: form.top, row: flights.row }, cut),
  ];

  const answer = text(
    "answer",
    [left + (pilots.columns[0]?.x ?? 0), places.answer.y],
    ANSWERS[story.answer.result],
    "answer",
    "big",
    { anchor: "start", size: places.answer.size, strength: story.answer.strength },
  );

  return {
    boxes: [],
    surfaces: visible(parts.flatMap(({ surfaces }) => surfaces)),
    lines: visible([
      ...arcs.flatMap(({ lines }) => lines),
      ...lookUps.flatMap(({ lines }) => lines),
    ]),
    dots: visible([...arcs.flatMap(({ dots }) => dots), ...lookUps.flatMap(({ dots }) => dots)]),
    labels: visible([...names, ...parts.flatMap(({ labels }) => labels), answer]),
    areas: story.free ? areas() : [],
    moving: { plates: [], surfaces: [], lines: [], labels: visible(keys) },
  };

  /** Each column, with its name above it, is a place for a click. */
  function areas(): readonly Area[] {
    const upper = form.top - form.headUp - form.headSize;
    const place = <Name extends AnyColumn>(row: Row<Name>, name: Name, at: number): Area => {
      const [start, end] = cellOf(row, name, at, pad);
      const isPicked = picked.includes(name);
      return {
        key: `pick-${name}`,
        corners: roundedBox(
          [(start + end) / 2, (upper + all[1]) / 2],
          [end - start, all[1] - upper],
          [0, 0, 0, 0],
        ),
        label: `The two rows are equal in the column "${name}"`,
        pressed: isPicked,
        tabStop: true,
        set: { [PICKS[name]]: isPicked ? 0 : 1 },
      };
    };
    return [
      ...pilots.columns.map(({ name }) => place(pilots, name, left)),
      ...flightRow.columns.map(({ name }) => place(flightRow, name, flights.left)),
    ];
  }
}
