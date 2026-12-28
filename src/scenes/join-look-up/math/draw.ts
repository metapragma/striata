/** The picture: a story with the places of one form. */
import {
  type Area,
  type Drawing,
  edgesOf,
  type Line,
  type Place,
  type Surface,
  visible,
} from "../../../math/drawing";
import { mix, smoother, within } from "../../../math/motion";
import { cells, cornersOf, heads, rowOutline } from "../../../math/table";
import { drawCard } from "./card";
import { drawLookUp } from "./look-up";
import { drawNames } from "./names";
import { type Form, type Layout, layoutOf } from "./places";
import { NOTES, type Story } from "./story";
import { DAYS, FLIGHTS, JOIN, type JoinRow, PILOTS } from "./tables";
import { SLIT, type Text, type Tone, text } from "./tones";

/** The click on a long row: a copy of a pilot, and its flight. */
function areaOf(
  { seam, flightRow }: Form,
  at: Layout,
  { flight }: JoinRow,
  j: number,
  close: number,
  picked: boolean,
): Area {
  const start = at.copy(j);
  const width = seam + flightRow.width - start[0];
  return {
    key: `row-${j}`,
    corners: rowOutline(
      start,
      { ...flightRow, width },
      "none",
      cornersOf(j, FLIGHTS.length, close),
    ),
    label: `Look up the pilot of ${flight.code} on ${DAYS[flight.day]}`,
    pressed: picked,
    tabStop: true,
    // A second click on the same flight takes the mark away.
    set: { pick: picked ? 0 : j + 1 },
  };
}

export interface DrawnWords {
  /** The text of each note, by its number. */
  readonly notes: ReadonlyMap<number, string>;
  /** The number of rows of the join. */
  readonly count: number;
}

/** The number of rows, large, and the word next to it. */
function drawAnswer({ answer }: Form, story: Story, count: number): readonly Text[] {
  const number = (size: number, strength: number) =>
    text("answer", answer.at, `${count}`, "answer", "giant", { anchor: "start", size, strength });
  // The word has the place that is right for the full size of the number.
  const [, end] = edgesOf(number(answer.size, 1));
  const place: Place = [end + answer.gap, answer.at[1]];
  return [
    number(answer.size * mix(0.86, 1, story.answer), story.answer),
    text("answer-word", place, "rows", "text", "title", {
      anchor: "start",
      size: answer.wordSize,
      strength: story.answerWord,
    }),
  ];
}

/** One form of the picture. `pick` is the index of the flight that the person picked, or null. */
export function draw(
  form: Form,
  story: Story,
  words: DrawnWords,
  pick: number | null,
): Drawing<Tone> {
  const at = layoutOf(form, story.close);
  const { note, open, seam, flightRow } = form;
  // The line of the picked flight lies on the other lines.
  const lookUps = [...JOIN.keys()]
    .sort((a, b) => Number(a === pick) - Number(b === pick))
    .map((j) => drawLookUp(form, at, story, j));
  const card = drawCard(form, at, story);
  const names = drawNames(form, at, story);
  const arrived = JOIN.map((row, j) => ({ ...row, j })).filter(
    ({ j }) => (story.lookUps[j]?.copy ?? 0) >= 1,
  );
  const light = (j: number): number => story.flights[j] ?? 0;
  const corners = (j: number) => cornersOf(j, FLIGHTS.length, story.close);
  const [bigRow, handRow] = [open.pilotRow, at.pilotRow];

  const surfaces: Surface<Tone>[] = [
    ...PILOTS.map((_, i) => ({
      key: `pilot-${i}`,
      outline: rowOutline(at.pilot(i), handRow, "right"),
      tone: "pilot" as const,
      light: story.pilots[i] ?? 0,
      strength: 1,
    })),
    ...FLIGHTS.map((_, j) => ({
      key: `flight-${j}`,
      outline: rowOutline(at.flight(j), flightRow, "left", corners(j)),
      tone: "flight" as const,
      light: light(j),
      strength: 1,
    })),
    ...arrived.map(({ j }) => ({
      key: `copy-${j}`,
      outline: rowOutline(at.copy(j), bigRow, "right", corners(j)),
      tone: "pilot" as const,
      light: light(j),
      strength: 1,
    })),
  ];

  const seams = FLIGHTS.map((_, j): Line<Tone> => {
    const y = at.flight(j)[1];
    const half = flightRow.height / 2 + 0.05;
    return {
      key: `seam-${j}`,
      points: [
        [seam, y - half],
        [seam, y + half],
      ],
      width: SLIT,
      tone: "ground",
      strength: smoother(within(story.lookUps[j]?.copy ?? 0, 0.97, 1)),
    };
  });

  // A screen reader reads the text in this order: the names of the tables and of the columns come before the rows.
  const labels: Text[] = [
    ...names.labels,
    ...heads("pilot", handRow.columns, [form.left, at.pilotTop], "muted", {
      size: form.headSize,
      // In the wide form the closed pilot table is small, and the long rows have the same names above them.
      strength: form.tall ? 1 : 1 - smoother(3 * story.close),
    }),
    ...PILOTS.flatMap((pilot, i) =>
      cells(`pilot-${i}`, handRow.columns, pilot, at.pilot(i), story.pilots[i] ?? 0),
    ),
    ...heads("copy", bigRow.columns, [seam - bigRow.width, at.flightTop], "muted", {
      size: form.headSize,
      strength: story.heads,
    }),
    ...heads("flies", flightRow.columns, [seam, at.flightTop], "muted", { size: form.headSize }),
    ...JOIN.flatMap(({ pilot, flight }, j) => [
      ...(arrived.some((row) => row.j === j)
        ? cells(`copy-${j}`, bigRow.columns, pilot, at.copy(j), light(j))
        : []),
      ...cells(`flight-${j}`, flightRow.columns, flight, at.flight(j), light(j)),
    ]),
    ...Object.values(NOTES).map((number) =>
      text(`note-${number}`, note.at, words.notes.get(number) ?? "", "text", "note", {
        anchor: "start",
        size: note.size,
        strength: words.notes.has(number) ? story.note(number) : 0,
      }),
    ),
    ...drawAnswer(form, story, words.count),
  ];

  return {
    boxes: [],
    surfaces,
    lines: visible([...lookUps.flatMap((look) => look.lines), ...seams, ...names.lines]),
    dots: visible(lookUps.flatMap((look) => look.dots)),
    labels: visible(labels),
    areas: JOIN.map((row, j) => areaOf(form, at, row, j, story.close, j === pick)),
    moving: {
      plates: [],
      // At its start, a surface is still behind the edge of its row, and it has no outline.
      surfaces: visible([...lookUps.flatMap((look) => look.surfaces), ...card.surfaces]).filter(
        ({ outline }) => outline.length > 0,
      ),
      lines: visible(card.lines),
      labels: visible([...lookUps.flatMap((look) => look.labels), ...card.labels]),
    },
  };
}
