/** The picture of a moment, in one of the two forms. */
import { boxAt, cornersOf } from "../../../math/cards";
import {
  type Area,
  type Drawing,
  type Label,
  type Paint,
  type Place,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther, lit } from "../../../math/film";
import { notesAt } from "../../../math/lanes";
import { joined, type Layer } from "../../../math/layers";
import { mix, smooth, within } from "../../../math/motion";
import { HALF_WORD, inMiddle } from "../../../math/parts";
import { GOES, NOTE_IDS, NOTES, ROWS, type Row, type Shot, WALLS } from "./film";
import type { Form } from "./form";
import { AT_FLIGHT, levelled, type Spot } from "./squares";
import type { Tone } from "./tones";
import {
  averageOf,
  FLIGHTS,
  GAPS,
  HOURS,
  machinesOf,
  NONE,
  readAgain,
  type Totals,
  together,
  totalsAt,
  turned,
  wallAt,
  without,
  wordsFor,
} from "./totals";

/** The choice of a person: the walls, and the flight that is gone. 0: none, 1: the first one. */
export interface Choice {
  readonly walls: number;
  readonly gone: number;
}
export const goneOf = ({ gone }: Choice): number | null => (gone > 0 ? gone - 1 : null);

const RADIUS = 0.8;
/** The squares after each machine levels its own ones, and after all level together. */
const AT_MACHINE = levelled(AT_FLIGHT, machinesOf(WALLS));
const AT_ALL = levelled(AT_MACHINE, [FLIGHTS]);

/** A moment: the shot, the machines, and the flight that goes or that is gone. */
interface Moment {
  readonly shot: Shot;
  readonly walls: number;
  readonly machines: readonly (readonly number[])[];
  readonly gone: number | null;
}
/** What the picture shows: a shot of the film, or in the last step the choice of the person. */
export function momentOf(shot: Shot, choice: Choice): Moment {
  if (shot.own < 1) {
    return { shot, walls: WALLS, machines: machinesOf(WALLS), gone: GOES };
  }
  const [gone, machines] = [goneOf(choice), machinesOf(choice.walls)];
  if (gone === null) {
    return { shot, walls: choice.walls, machines, gone };
  }
  const again = machines.flatMap((flights) => readAgain(flights, gone));
  return {
    shot: {
      ...shot,
      gone: 1,
      read: 1,
      only: 1,
      bright: lit(FLIGHTS, again),
      sends: lit(ROWS, again.length > 0 ? ["sum", "count", "shortest"] : ["sum", "count"]),
    },
    walls: choice.walls,
    machines,
    gone,
  };
}

/** The ink on a surface on its way from quiet to bright. It changes fast, so it always stands out. */
const inkFrom = (light: number): Paint<Tone> => ({
  from: "text",
  to: "dark",
  k: within(light, 0.4, 0.6),
});

/** The left end and the width of some columns that stand side by side. */
function spanOf({ columns: { left, width, pitch } }: Form, flights: readonly number[]) {
  const [first, last] = [flights[0] ?? 0, flights.at(-1) ?? 0];
  return { left: left + first * pitch, width: (last - first) * pitch + width };
}
const middleOf = (form: Form, flights: readonly number[]): number => {
  const { left, width } = spanOf(form, flights);
  return left + width / 2;
};
/** The middle of the space after a column. */
const gapAfter = (form: Form, gap: number): number =>
  (middleOf(form, [gap]) + middleOf(form, [gap + 1])) / 2;

/** The upper left corner of a square. */
const cornerOf = ({ columns, squares }: Form, { column, high }: Spot): Place => [
  columns.left + column * columns.pitch,
  squares.ground - high * squares.pitch - squares.height,
];
const between = ([a, b]: Place, [c, d]: Place, k: number): Place => [mix(a, c, k), mix(b, d, k)];

/** The hours of all flights. A square that moves lies over the others. */
function drawSquares(form: Form, { shot, gone }: Moment): Layer<Tone> {
  const { width } = form.columns;
  const { height } = form.squares;
  // First the walls go, and then the squares move.
  const all = within(shot.open, 0.25, 1);
  const squares = AT_FLIGHT.map((spot, i) => {
    const [own, wide] = [AT_MACHINE[i] ?? spot, AT_ALL[i] ?? spot];
    const isMoving = own !== spot || wide !== own;
    const corner = between(
      between(cornerOf(form, spot), cornerOf(form, own), shot.level),
      cornerOf(form, wide),
      all,
    );
    const { column, high } = spot;
    const surface = boxAt<Tone>(
      `square ${column} ${high}`,
      corner,
      [width, height],
      RADIUS,
      "hours",
      {
        light: shot.bright[column] ?? 0,
        strength: column === gone ? 1 - shot.gone : 1,
      },
    );
    return { surface, isMoving };
  });
  const [still, moving] = [false, true].map((is) =>
    squares.filter(({ isMoving }) => isMoving === is).map(({ surface }) => surface),
  );
  return {
    surfaces: [...(still ?? []), ...(moving ?? [])],
    lines: [],
    labels: FLIGHTS.map((flight) =>
      inMiddle<Tone>(
        `hours ${flight}`,
        [middleOf(form, [flight]), form.squares.ground - height / 2],
        `${HOURS[flight]}`,
        inkFrom(shot.bright[flight] ?? 0),
        form.hours,
        // The number is the height of its column. When the squares level, it is not.
        {
          strength:
            (flight === gone ? 1 - shot.gone : 1) * (1 - smooth(within(shot.level, 0, 0.3))),
        },
      ),
    ),
  };
}

/** The walls between the machines, and below each machine the box with its number. */
function drawMachines(form: Form, { shot, walls, machines }: Moment): Layer<Tone> {
  const { ground, pitch } = form.squares;
  const closed = 1 - smooth(within(shot.open, 0, 0.25));
  const { top, height } = form.tray;
  // Without a wall, the boxes below two machines meet in the middle between them.
  const more = ((form.columns.pitch - form.columns.width) / 2) * (1 - closed);
  return {
    surfaces: machines.map((flights, i) => {
      const { left, width } = spanOf(form, flights);
      const [before, after] = [i > 0 ? more : 0, i < machines.length - 1 ? more : 0];
      return boxAt<Tone>(
        `machine ${i}`,
        [left - before, top],
        [width + before + after, height],
        RADIUS,
        "machine",
        { light: 1 },
      );
    }),
    lines: GAPS.filter((gap) => wallAt(walls, gap)).map((gap) => {
      const x = gapAfter(form, gap);
      const high = ground - 8 * pitch;
      return {
        key: `wall ${gap}`,
        points: [
          [x, top + height],
          [x, mix(ground, high, closed)],
        ],
        width: form.wire,
        tone: "machine",
        strength: smooth(within(closed, 0, 0.2)),
      };
    }),
    labels: machines.map((flights, i) =>
      inMiddle<Tone>(
        `machine ${i}`,
        [middleOf(form, flights), top + height / 2],
        `${i + 1}`,
        "dark",
        form.number,
      ),
    ),
  };
}

const ofRow = (totals: Totals, row: Row): number | null =>
  row === "average" ? averageOf(totals) : totals[row];
/** The words that can stand at one place, and how much of each is there. Equal words are one text. */
type Words = readonly (readonly [words: string, strength: number])[];
const inOne = (words: Words): Words =>
  [...new Set(words.map(([one]) => one))].map((one) => [
    one,
    words.reduce((sum, [other, strength]) => sum + (one === other ? strength : 0), 0),
  ]);
/** The words before a flight goes, and after it. A lost value is a question mark until the machine reads again. */
const wordsAt = (before: string, after: string, isLost: boolean, { gone, read }: Shot): Words =>
  inOne([
    [before, 1 - gone],
    ["?", isLost ? gone * (1 - read) : 0],
    [after, isLost ? gone * read : gone],
  ]);

/** The messages below the machines, and beside them the totals of all flights. */
function drawTotals(form: Form, moment: Moment): Layer<Tone> {
  const { shot, walls, machines, gone } = moment;
  const { rows, number, all, tray } = form;
  const before = machines.map(totalsAt);
  const after = machines.map((flights) => totalsAt(without(flights, gone)));
  const isLost = machines.map((flights) => readAgain(flights, gone).length > 0);
  const word = (key: string, x: number, y: number, words: string, strength: number) =>
    typeset<Tone>(`name ${key}`, [x, y + HALF_WORD * form.word], words, "muted", "data", {
      anchor: "start",
      size: form.word,
      strength,
    });
  const parts = ROWS.map((row, i): Partial<Layer<Tone>> => {
    const y = rows.first + i * rows.pitch;
    const there = shot.rows[row];
    const isShortest = row === "shortest";
    const boxes = machines.map((flights, k) => {
      const { left, width } = spanOf(form, flights);
      const isIn = gone !== null && flights.includes(gone);
      const light = shot.sends[row] * (isIn ? 1 : 1 - shot.only);
      const words = wordsAt(
        wordsFor(ofRow(before[k] ?? totalsAt([]), row)),
        wordsFor(ofRow(after[k] ?? totalsAt([]), row)),
        isShortest && isLost[k] === true,
        shot,
      );
      return {
        surface: boxAt<Tone>(
          `${row} ${k}`,
          [left, y - rows.height / 2],
          [width, rows.height],
          RADIUS,
          "hours",
          { light, strength: there },
        ),
        labels: words.map(([one, strength]) =>
          inMiddle<Tone>(
            `${row} ${k} ${one}`,
            [left + width / 2, y],
            one,
            inkFrom(light),
            // The word is longer than a number, and a machine can be narrow.
            one === NONE ? form.word : number,
            { strength: there * afterOther(strength) },
          ),
        ),
      };
    });
    const known = row === "average" ? 1 - shot.asks : 1;
    const totals = inOne([
      ...(row === "average" ? [["?", shot.asks] as const] : []),
      ...wordsAt(
        wordsFor(ofRow(together(before), row)),
        wordsFor(ofRow(together(after), row)),
        isShortest && isLost.includes(true),
        shot,
      ).map(([one, strength]) => [one, strength * known] as const),
    ]);
    const isAdded = row === "sum" || row === "count";
    return {
      surfaces: boxes.map(({ surface }) => surface),
      labels: [
        word(row, form.left, y, row, there),
        ...boxes.flatMap(({ labels }) => labels),
        ...GAPS.filter((gap) => isAdded && wallAt(walls, gap)).map((gap) =>
          inMiddle<Tone>(`plus ${row} ${gap}`, [gapAfter(form, gap), y], "+", "text", number, {
            strength: shot.totals[row],
          }),
        ),
        ...totals.map(([one, strength]) =>
          inMiddle<Tone>(`all ${row} ${one}`, [all.x, y], one, "answer", all.size, {
            strength: shot.totals[row] * afterOther(strength),
          }),
        ),
      ],
    };
  });
  const head = tray.top + tray.height / 2;
  const heads: readonly Label<Tone>[] = [
    word("machine", form.left, head, "machine", 1),
    typeset<Tone>("name all", [all.x, head + HALF_WORD * form.word], "all", "text", "data", {
      size: form.word,
      strength: shot.totals.sum,
    }),
  ];
  return joined([...parts, { labels: heads }]);
}

/** The marks above the places where a wall can stand. */
const drawMarks = (form: Form, { shot, walls }: Moment): Partial<Layer<Tone>> => ({
  surfaces: GAPS.map((gap) => {
    const { y, half } = form.marks;
    const isWall = wallAt(walls, gap);
    return boxAt<Tone>(
      `mark ${gap}`,
      [gapAfter(form, gap) - half, y - half],
      [2 * half, 2 * half],
      half,
      "machine",
      { light: isWall ? 1 : 0, strength: shot.marks },
    );
  }),
});

/** The person can take a flight away, and put a wall at each place or take it away. */
function areasOf(form: Form, { own }: Shot, choice: Choice, start: Choice): readonly Area[] {
  if (own < 1) {
    return [];
  }
  const { ground, pitch } = form.squares;
  const { y, area } = form.marks;
  return [
    ...FLIGHTS.map((flight): Area => {
      const { left, width } = spanOf(form, [flight]);
      return {
        key: `flight ${flight}`,
        corners: cornersOf([left, ground - 8 * pitch], [width, 8 * pitch]),
        label: `Delete the flight of ${HOURS[flight]} ${HOURS[flight] === 1 ? "hour" : "hours"}`,
        tabStop: true,
        set: { gone: flight + 1 },
        pressed: choice.gone === flight + 1,
      };
    }),
    ...GAPS.map((gap): Area => {
      const walls = turned(choice.walls, gap);
      return {
        key: `wall ${gap}`,
        corners: cornersOf(
          [gapAfter(form, gap) - 0.45 * form.columns.pitch, y - area],
          [0.9 * form.columns.pitch, 2 * area],
        ),
        label: `Wall after flight ${gap + 1}`,
        tabStop: true,
        set: { walls },
        // This press gives the first walls back.
        pressed: walls === start.walls,
      };
    }),
  ];
}

export function draw(
  form: Form,
  film: Shot,
  choice: Choice,
  start: Choice,
  own: string,
): Drawing<Tone> {
  const moment = momentOf(film, choice);
  const { surfaces, lines, labels } = joined<Tone>([
    drawMachines(form, moment),
    drawSquares(form, moment),
    drawTotals(form, moment),
    drawMarks(form, moment),
  ]);
  const notes = [
    ...NOTE_IDS.map((id) => [id, NOTES[id], film.notes[id]] as const),
    ["own", own, film.marks] as const,
  ];
  return {
    boxes: [],
    surfaces: visible(surfaces),
    lines: visible(lines),
    dots: [],
    labels: visible([...labels, ...notesAt<Tone>(notes, form.note.at, form.note.size, "text")]),
    areas: areasOf(form, film, choice, start),
  };
}
