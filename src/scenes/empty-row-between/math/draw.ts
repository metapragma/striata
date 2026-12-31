/** The picture of a moment, in one of the two forms. */
import { boxAt, cornersOf } from "../../../math/cards";
import { count } from "../../../math/disk/bill";
import {
  type Area,
  type Drawing,
  inkOn,
  type Label,
  type LabelStyle,
  type Paint,
  type Place,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { notesAt } from "../../../math/lanes";
import { joined, type Layer, lineAround } from "../../../math/layers";
import { mix, smooth, staggered, within } from "../../../math/motion";
import { HALF, HALF_WORD } from "../../../math/parts";
import { afterWhere, NOTE_IDS, NOTES, type Shot, STATIONS, type StationId } from "./film";
import type { Form } from "./form";
import {
  CONDITIONS,
  type Condition,
  PLACES,
  type PlaceId,
  type Result,
  resultOf,
  rowsIn,
  SLOTS,
} from "./join";
import type { Tone } from "./tones";

export interface Moment {
  readonly shot: Shot;
  /** The place of the condition of the person: 0 is "on", and 1 is "where". */
  readonly place: number;
  /** The condition of the person: its place in `CONDITIONS`. */
  readonly condition: number;
}

const RADIUS = 0.9;

const WORDS: Readonly<Record<StationId, string>> = {
  on: "same id",
  left: "adds the missing pilots",
  where: "",
};

/** What the person looks at. In the film, the first condition stands where the film has it. */
interface Now {
  readonly condition: Condition | null;
  readonly place: PlaceId;
  readonly results: readonly Result[];
  /** The picture has the rows of these results, and the words of "where" beside them. */
  readonly shot: Shot;
}
function nowOf({ shot, place, condition }: Moment): Now {
  const isOwn = shot.own === 1;
  const now = CONDITIONS[isOwn ? condition : 0] ?? null;
  const at = PLACES[isOwn ? place : Math.round(shot.place)] ?? "on";
  const results = resultOf(shot.condition === 0 ? null : now, at);
  return {
    condition: now,
    place: at,
    results,
    shot: isOwn
      ? {
          ...shot,
          ...afterWhere(results),
          place,
          mark: 0,
          says: 1,
          rows: rowsIn(results),
        }
      : shot,
  };
}

const topOf = ({ rows }: Form, place: number): number => rows.top + place * rows.step;
const firstOf = (i: number): number =>
  SLOTS.findIndex(({ pilot }) => pilot.id === SLOTS[i]?.pilot.id);

/** A text in a row, with its baseline so that the row has it in its middle. */
const inRow = (
  key: string,
  x: number,
  middle: number,
  words: string,
  tone: Paint<Tone>,
  style: LabelStyle,
  size: number,
  strength: number,
  anchor: "start" | "end" = "start",
): Label<Tone> =>
  typeset<Tone>(key, [x, middle + HALF * size], words, tone, style, { anchor, size, strength });

/** One place of the rows: the half of the pilot, and the half of the flight or the empty half. */
function drawSlot(form: Form, { shot, results }: Now, i: number): Partial<Layer<Tone>> {
  const slot = SLOTS[i];
  if (slot === undefined) {
    return {};
  }
  const { rows, halves, texts, sizes } = form;
  const { pilot, flight } = slot;
  const own = (list: readonly number[]): number => list[i] ?? 0;
  const light = own(shot.light);
  const together = own(shot.joined);
  const top = topOf(form, own(shot.places));
  // A copy of a pilot comes from the first row of the pilot.
  const from = slot.first
    ? top
    : mix(topOf(form, shot.places[firstOf(i)] ?? 0), top, within(together, 0, 0.6));
  const seam = rows.left + halves.pilot + halves.gap;
  const right = seam + halves.apart * (1 - together);
  const middle = top + rows.height / 2;
  const ink = inkOn(light);
  const [pilotShows, flightShows, blankShows] = [
    own(shot.pilots),
    own(shot.flights),
    own(shot.blanks),
  ];
  const nameShows = slot.first ? pilotShows : pilotShows * within(together, 0.6, 1);
  const word = results[i]?.says ?? "";
  const told = smooth(staggered(shot.says, i, SLOTS.length, 2));
  const half = (key: string, x: number, y: number, width: number, tone: Tone, strength: number) =>
    boxAt<Tone>(key, [x, y], [width, rows.height], RADIUS, tone, { light, strength });
  return {
    surfaces: [
      half(`pilot ${slot.key}`, rows.left, from, halves.pilot, "pilot", pilotShows),
      half(`flight ${slot.key}`, right, top, halves.flight, "flight", flightShows),
      boxAt<Tone>(`empty ${slot.key}`, [seam, top], [halves.flight, rows.height], RADIUS, "empty", {
        strength: blankShows,
      }),
    ],
    lines: [
      lineAround<Tone>(
        `mark ${slot.key}`,
        [seam, top],
        [halves.flight, rows.height],
        form.wire,
        "flight",
        blankShows * shot.mark,
      ),
    ],
    labels: [
      ...(
        [
          ["name", texts.name, pilot.name, "value", sizes.name, "start"],
          ["base", texts.base, pilot.base, "data", sizes.data, "start"],
          ["id", texts.id, `${pilot.id}`, "value", sizes.name, "end"],
        ] as const
      ).map(([key, x, words, style, size, anchor]) =>
        inRow(
          `${key} ${slot.key}`,
          rows.left + x,
          middle,
          words,
          ink,
          style,
          size,
          nameShows,
          anchor,
        ),
      ),
      ...(flight === null
        ? []
        : (
            [
              ["flight id", texts.flightId, `${flight.id}`, "value", sizes.name, "start"],
              ["code", texts.code, flight.code, "value", sizes.name, "start"],
              ["day", texts.day, flight.day, "data", sizes.data, "end"],
            ] as const
          ).map(([key, x, words, style, size, anchor]) =>
            inRow(
              `${key} ${slot.key}`,
              right + x,
              middle,
              words,
              ink,
              style,
              size,
              flightShows,
              anchor,
            ),
          )),
      typeset<Tone>(
        `says ${slot.key}`,
        [seam + halves.flight + form.says, middle + HALF_WORD * sizes.says],
        word,
        word === "yes" ? "text" : "muted",
        "note",
        { anchor: "start", size: sizes.says, strength: word === "" ? 0 : told },
      ),
    ],
  };
}

/** The names of the two tables and of their columns. The column of the condition is bright. */
function drawHeads(form: Form, { shot, condition }: Now): Partial<Layer<Tone>> {
  const { rows, halves, head, texts, sizes } = form;
  // The right table is at its pilots when it has a row beside one of them, also an empty one.
  const apart = 1 - Math.max(...shot.joined, ...shot.blanks);
  const right = rows.left + halves.pilot + halves.gap + halves.apart * apart;
  const names = [
    ["pilot", rows.left + texts.name],
    ["flies", right + texts.flightId],
  ] as const;
  const columns = [
    ["name", "name", rows.left + texts.name, "start"],
    ["base", "base", rows.left + texts.base, "start"],
    ["id", "id", rows.left + texts.id, "end"],
    ["flight id", "id", right + texts.flightId, "start"],
    ["code", "code", right + texts.code, "start"],
    ["day", "day", right + texts.day, "end"],
  ] as const;
  return {
    labels: [
      ...names.map(([name, x]) =>
        typeset<Tone>(`table ${name}`, [x, head], name, "text", "name", {
          anchor: "start",
          size: sizes.head,
        }),
      ),
      ...columns.map(([key, words, x, anchor]) =>
        typeset<Tone>(
          `column ${key}`,
          [x, form.columns],
          words,
          { from: "muted", to: "text", k: condition?.column === key ? shot.condition : 0 },
          "note",
          { anchor, size: sizes.column },
        ),
      ),
    ],
  };
}

/** The upper left corner of the tile of the condition in a station. */
const tileAt = ({ stations, tile, sizes }: Form, place: PlaceId): Place => [
  stations.at[0] + tile.left,
  stations.at[1] +
    STATIONS.indexOf(place) * stations.step -
    HALF * sizes.station -
    tile.size[1] / 2,
];

/** A condition on its tile. */
function tileOf(
  form: Form,
  key: string,
  at: Place,
  words: string,
  tone: Tone,
  ink: Tone,
  strength: number,
): Partial<Layer<Tone>> {
  const { size } = form.tile;
  return {
    surfaces: [boxAt<Tone>(key, at, size, RADIUS, tone, { strength })],
    labels: [
      typeset<Tone>(
        key,
        [at[0] + size[0] / 2, at[1] + size[1] / 2 + HALF_WORD * form.sizes.tile],
        words,
        ink,
        "note",
        { size: form.sizes.tile, strength },
      ),
    ],
  };
}

/** The three stations, the tile with the condition in one of them, and the number of rows. */
function drawStations(form: Form, { shot, condition }: Now): Partial<Layer<Tone>> {
  const { stations, sizes, tile } = form;
  const [x, y] = stations.at;
  const [on, where] = [tileAt(form, "on"), tileAt(form, "where")];
  const at: Place = [mix(on[0], where[0], shot.place), mix(on[1], where[1], shot.place)];
  const baseline = (i: number): number => y + i * stations.step;
  return joined([
    {
      lines: [0, 1].map((i) => ({
        key: `way ${i}`,
        points: [
          [x + 1.2, baseline(i) + 0.32 * sizes.station],
          [x + 1.2, baseline(i + 1) - 0.95 * sizes.station],
        ],
        width: 0.3,
        tone: "edge",
        strength: shot.stations,
      })),
      labels: STATIONS.flatMap((id, i) => [
        typeset<Tone>(
          `station ${id}`,
          [x, baseline(i)],
          id,
          { from: "muted", to: "text", k: shot.works[id] },
          "name",
          { anchor: "start", size: sizes.station, strength: shot.stations },
        ),
        typeset<Tone>(`does ${id}`, [x + stations.words, baseline(i)], WORDS[id], "muted", "note", {
          anchor: "start",
          size: sizes.words,
          strength: WORDS[id] === "" ? 0 : shot.stations,
        }),
      ]),
      // The place that the condition can go to.
      surfaces: (["on", "where"] as const).map((place) =>
        boxAt<Tone>(`place ${place}`, place === "on" ? on : where, tile.size, RADIUS, "empty", {
          strength: shot.condition,
        }),
      ),
    },
    tileOf(form, "condition", at, condition?.words ?? "", "condition", "text", shot.condition),
    {
      labels: [
        typeset<Tone>("count", form.count.at, count(shot.rows, "row"), "answer", "title", {
          anchor: form.count.anchor,
          size: form.count.size,
          strength: afterOther(shot.counted),
        }),
      ],
    },
  ]);
}

/** The conditions that the person can take. Their number is the place in `CONDITIONS`. */
const othersOf = (condition: number): readonly number[] =>
  CONDITIONS.map((_, i) => i).filter((i) => i !== condition);

/** The note of the last step, for each condition and each place. */
const OWN_NOTES: readonly Readonly<Record<PlaceId, string>>[] = [
  {
    on: "The empty rows come after the condition, so they stay.",
    where: "Unknown is not a yes, so the empty row goes.",
  },
  {
    on: "No flight has an empty day, so nobody has a pair.",
    where: "Here, this finds the pilots without a flight.",
  },
  {
    on: "“On” takes only flights away. Each pilot stays.",
    where: "“Where” takes pilots away too.",
  },
];

/** In the last step, a click moves the condition, or takes another one. */
function areasOf(form: Form, { shot, place, condition }: Moment): readonly Area[] {
  if (shot.own < 1) {
    return [];
  }
  const [now, other] = place === 0 ? (["on", "where"] as const) : (["where", "on"] as const);
  const { size } = form.tile;
  const move = {
    label: `Move the condition to “${other}”`,
    tabStop: true,
    set: { place: 1 - place },
  };
  return [
    { key: "condition", corners: cornersOf(tileAt(form, now), size), ...move },
    { key: "free place", corners: cornersOf(tileAt(form, other), size), ...move, tabStop: false },
    ...othersOf(condition).map((i, k) => ({
      key: `other ${k}`,
      corners: cornersOf(form.others.at[k] ?? [0, 0], size),
      label: `Take the condition “${CONDITIONS[i]?.words}”`,
      tabStop: true,
      set: { condition: i },
    })),
  ];
}

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const now = nowOf(moment);
  const { own, notes } = moment.shot;
  // A copy of a pilot comes out from under the first row of the pilot.
  const order = SLOTS.map((_, i) => i).toSorted(
    (a, b) => Number(SLOTS[a]?.first) - Number(SLOTS[b]?.first),
  );
  const { surfaces, lines, labels } = joined([
    drawHeads(form, now),
    drawStations(form, now),
    ...order.map((i) => drawSlot(form, now, i)),
    ...othersOf(moment.condition).map((i, k) =>
      tileOf(
        form,
        `other ${k}`,
        form.others.at[k] ?? [0, 0],
        CONDITIONS[i]?.words ?? "",
        "empty",
        "muted",
        own,
      ),
    ),
  ]);
  const more = typeset<Tone>("other conditions", form.others.head, "or take", "muted", "note", {
    anchor: "start",
    size: form.sizes.tile,
    strength: own,
  });
  const texts = [
    ...NOTE_IDS.map((id) => [id, NOTES[id], notes[id]] as const),
    ["own", OWN_NOTES[moment.condition]?.[now.place] ?? "", own] as const,
  ];
  return {
    boxes: [],
    surfaces: visible(surfaces),
    lines: visible(lines),
    dots: [],
    labels: visible([
      ...labels,
      more,
      ...notesAt<Tone>(texts, form.note.at, form.note.size, "text"),
    ]),
    areas: areasOf(form, moment),
  };
}
