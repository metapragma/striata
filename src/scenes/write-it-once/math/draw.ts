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
import {
  type AnyColumn,
  CHEN,
  RULE as KEY,
  PILOTS,
  type PilotColumn,
  ROWS_OF,
  TABLE,
} from "../../../math/cut/table";
import {
  type Area,
  type Dot,
  type Drawing,
  inkOn,
  type Line,
  type Place,
  type Surface,
  visible,
} from "../../../math/drawing";
import { mix, smooth, within } from "../../../math/motion";
import { cutOut, roundedBox } from "../../../math/outline";
import { cells, columnOf, rowOutline } from "../../../math/table";
import { ALL_PILOTS, flightsOf, type Story } from "./story";

/** The space between the table and the row of the pilot who has no flight, in rows. */
const BELOW = 0.45;
/** The way of a row that comes, in hundredths of the picture height. */
const WAY = { below: 2.4, beside: { wide: 6, tall: 1.5 } } as const;
/** The parts of the round line between two rows. */
const ARC_PARTS = 32;

export function draw(form: Form, story: Story, pick: number): Drawing<Tone> {
  const { cut, chen } = story;
  const rows = form.open;
  const row = pilotRow(form, rows, KEY, cut.apart);
  const left = mix(wholeLeft(form), form.apart.pilots, cut.apart);
  const flights = flightPart(form, rows, KEY, cut.own, cut.apart);
  const seam = left + row.width;

  const spanAt = (j: number): Span => spanOf(form.top, rows, j);
  /** The place of a pilot in the table of the pilots. The pilot without a flight makes room between the others. */
  const placeOf = (id: number): Span => {
    const before = ALL_PILOTS.filter((pilot) => pilot.id < id);
    const others = before.filter((pilot) => pilot.id !== CHEN.id).length;
    const room = before.length > others ? smooth(within(chen.seat, 0, 0.6)) : 0;
    return spanOf(form.apart.top, rows, others + room);
  };

  // The pilots: one block for each of them.
  const base = columnOf(row, "base");
  const covered = (j: number): number =>
    Math.max(0, ...story.covers.filter((cover) => cover.row === j).map(({ strength }) => strength));
  const blocks = PILOTS.map((pilot, i) => {
    const own = ROWS_OF[i] ?? [];
    const [top] = spanAt(own[0] ?? 0);
    const [, bottom] = spanAt(own.at(-1) ?? 0);
    const one = mixSpans([top, bottom], placeOf(pilot.id), cut.apart);
    const drawn = drawBlock<PilotColumn>(
      {
        key: `pilot-${i}`,
        rows: own.map((j) => ({
          span: cut.apart > 0 ? one : spanAt(j),
          words: { ...pilot, base: story.bases[j]?.text ?? pilot.base },
          light: story.pilots[j] ?? 0,
        })),
        one,
        melt: cut.melt,
      },
      row,
      left,
      "pilot",
      (index, column) => {
        const j = own[index] ?? -1;
        return column === "base"
          ? (story.bases[j]?.strength ?? 1) * (1 - smooth(within(covered(j), 0, 0.5)))
          : 1;
      },
    );
    return { ...drawn, one };
  });

  // The flights: they never change their height.
  const flightRows = TABLE.map((item, j) =>
    drawBlock<AnyColumn>(
      oneRow(`flight-${j}`, spanAt(j), item, story.flights[j] ?? 0),
      flights.row,
      flights.left,
      "flight",
      (_, column) => (column === KEY && cut.own < 1 ? 0 : 1),
    ),
  );

  const keyInFlights = columnOf(flights.row, KEY);
  const keys = keysOnWay(
    keyInFlights,
    PILOTS.flatMap((pilot, i) =>
      (ROWS_OF[i] ?? []).map((j) => ({
        key: `key-${j}`,
        word: pilot[KEY],
        from: left + columnOf(row, KEY).x,
        to: flights.left + keyInFlights.x,
        y: middleOf(spanAt(j)),
        light: story.flights[j] ?? 0,
      })),
    ),
    cut.own,
  );

  const chenRow = drawChen(form, story, placeOf(CHEN.id));
  const cover = drawCovers(form, story);

  // The line between two rows of the same pilot. It starts and ends beside the two ids.
  const [from, to] = story.link.rows.map((j) => middleOf(spanAt(j))) as [number, number];
  const arc = Array.from({ length: ARC_PARTS + 1 }, (_, i): Place => {
    const angle = (i / ARC_PARTS) * story.link.way * Math.PI;
    return [seam + form.arc * Math.sin(angle), mix(from, to, (1 - Math.cos(angle)) / 2)];
  });
  const linked = story.link.way > 0 ? 1 : 0;

  // The lines between equal ids of the two parts. A bright line lies on the others.
  const lookUps = PILOTS.flatMap((_, i) => (ROWS_OF[i] ?? []).map((j) => ({ i, j })))
    .sort((a, b) => (story.lights[a.j] ?? 0) - (story.lights[b.j] ?? 0))
    .map(({ i, j }) =>
      drawLookUp(form, {
        key: `${j}`,
        pilot: [seam, middleOf(blocks[i]?.one ?? spanAt(j))],
        flight: [flights.left, middleOf(spanAt(j))],
        line: story.lines,
        copy: 0,
        light: story.lights[j] ?? 0,
      }),
    );

  const pilotPart = { left, top: mix(form.top, form.apart.top, cut.apart), row };
  const flightTable = { left: flights.left, top: form.top, row: flights.row };
  const names = [
    partName(form, "pilot", pilotPart, cut),
    ...columnNames(form, "head-pilot", "pilot", pilotPart, cut),
    partName(form, "flight", flightTable, cut),
    ...columnNames(form, "head-flight", "flight", flightTable, cut),
  ];

  return {
    boxes: [],
    surfaces: visible<Surface<Tone>>([
      ...blocks.flatMap(({ surfaces }) => surfaces),
      ...chenRow.surfaces,
      ...flightRows.flatMap(({ surfaces }) => surfaces),
      ...cover.surfaces,
    ]),
    lines: visible([
      ...lookUps.flatMap(({ lines }) => lines),
      {
        key: "link",
        points: arc,
        width: form.line[0],
        tone: "text",
        strength: linked,
      } as Line<Tone>,
    ]),
    dots: visible([
      ...lookUps.flatMap(({ dots }) => dots),
      { key: "link-from", at: [seam, from], radius: form.dot[0], tone: "text", strength: linked },
      {
        key: "link-to",
        at: arc.at(-1) ?? [seam, from],
        radius: form.dot[0],
        tone: "text",
        strength: linked,
      },
    ] as Dot<Tone>[]),
    labels: visible([
      ...names,
      ...blocks.flatMap(({ labels }) => labels),
      ...chenRow.labels,
      ...flightRows.flatMap(({ labels }) => labels),
      ...cover.labels,
    ]),
    areas: story.free
      ? ALL_PILOTS.map((pilot, i): Area => {
          const [upper, lower] = placeOf(pilot.id);
          return {
            key: `move-${i}`,
            corners: rowOutline([left, (upper + lower) / 2], row, "right"),
            label: `Move ${pilot.name} to another base. Flights: ${flightsOf(pilot)}`,
            pressed: pick === i + 1,
            tabStop: true,
            // A second click on the same pilot moves this pilot back.
            set: { pick: pick === i + 1 ? 0 : i + 1 },
          };
        })
      : [],
    moving: {
      plates: [],
      lines: [],
      surfaces: visible(cover.moving.surfaces),
      labels: visible([...cover.moving.labels, ...keys]),
    },
  };

  /** The covers, and the copy of a cell that goes to a covered cell. */
  function drawCovers(place: Form, { covers, copy, bases }: Story) {
    const [start, end] = cellOf(row, "base", left);
    const box = ([upper, lower]: Span): readonly Place[] =>
      roundedBox(
        [(start + end) / 2, (upper + lower) / 2],
        [end - start, lower - upper],
        [0, 0, 0, 0],
      );
    const wordAt = (key: string, span: Span, word: string, tone: Tone, strength: number) =>
      text(key, [left + base.x, middleOf(span) + base.down], word, tone, base.style, {
        anchor: "start",
        size: base.size,
        strength,
      });
    const span = mixSpans(spanAt(copy.from), spanAt(copy.to), copy.way);
    const moves =
      copy.way > 0
        ? Math.max(
            ...covers
              .filter(({ row: j }) => j === copy.to)
              .map(({ strength }) => (strength > 0 ? 1 : 0)),
          )
        : 0;
    const light = story.pilots[copy.from] ?? 1;
    const whole = rowOutline([left, middleOf(span)], row, "right");
    return {
      surfaces: covers.map(
        ({ row: j, strength }): Surface<Tone> => ({
          key: `cover-${j}`,
          outline: box(spanAt(j)),
          tone: "empty",
          light: 0,
          strength,
        }),
      ),
      labels: covers.map(({ row: j, strength }) =>
        text(
          `cover-${j}`,
          [(start + end) / 2, middleOf(spanAt(j)) + place.open.down],
          "?",
          "text",
          "value",
          { size: place.open.sizes.name, strength: smooth(within(strength, 0.5, 1)) },
        ),
      ),
      moving: {
        surfaces: [
          {
            key: "copy",
            outline: cutOut(whole, start, end),
            whole,
            tone: "pilot",
            light,
            strength: moves,
          } as Surface<Tone>,
        ],
        labels: [wordAt("copy", span, bases[copy.from]?.text ?? "", inkOn(light), 0.9 * moves)],
      },
    };
  }

  /** The pilot without a flight: a row below the table with empty places, and later a row of the pilots. */
  function drawChen(place: Form, { chen: { light, below, seat }, chenBase }: Story, own: Span) {
    const values = { ...CHEN, base: chenBase.text };
    const apart = spanOf(place.top + BELOW * rows.pitch, rows, TABLE.length);
    const y = middleOf(apart) + WAY.below * (1 - below);
    const comes = smooth(within(seat, 0.35, 1));
    const beside = place.tall ? WAY.beside.tall : WAY.beside.wide;
    const stand = (key: string, start: Place, strength: number) => ({
      surfaces: [
        {
          key,
          outline: rowOutline(start, row, "right"),
          tone: "pilot",
          light,
          strength,
        } as Surface<Tone>,
      ],
      labels: cells(key, row.columns, values, start, light).map((word) => ({
        ...word,
        strength: word.strength * strength,
      })),
    });
    const outside = stand("chen-below", [left, y], below);
    const inside = stand("chen", [left - beside * (1 - comes), middleOf(own)], comes);
    return {
      surfaces: [
        ...outside.surfaces,
        {
          key: "chen-empty",
          outline: rowOutline([seam, y], flights.row, "left"),
          tone: "empty",
          light: 0,
          strength: below,
        } as Surface<Tone>,
        ...inside.surfaces,
      ],
      labels: [...outside.labels, ...inside.labels],
    };
  }
}
