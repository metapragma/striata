/** One look-up in the picture: its line with two dots, and the copy of the row that flows along it. */
import { alongWay, type Dot, edgesOf, type Line, type Surface } from "../../../math/drawing";
import { mix, smooth, smoother, within } from "../../../math/motion";
import { cutOut, lineAlong, roundedBox, strip } from "../../../math/outline";
import { cells } from "../../../math/table";
import type { Form, Layout } from "./places";
import type { LookUp, Story } from "./story";
import { FLIGHTS_OF, JOIN } from "./tables";
import { blend, SLIT, type Tone } from "./tones";

/** From the edge of the pilot table to the start of the bend, so the first part of a line is level. */
const LEVEL = 0.9;

/**
 * The way of a look-up: the height at each x. It is level beside the flight, and
 * it bends one time in the space between the tables. In the tall form this space
 * is small. If the way goes up there, the bend is wide at first, and it gets
 * short while the copy comes.
 */
function wayOf({ tall, seam }: Form, at: Layout, j: number, { pilot, copy }: LookUp) {
  const [from, to] = [at.pilot(pilot)[1], at.flight(j)[1]];
  const start = at.edge + LEVEL;
  const short = at.copy(j)[0] - start;
  const wide = tall && from > to ? (seam - at.edge) * 0.92 : short;
  const length = mix(wide, short, copy * copy);
  return (x: number): number => mix(from, to, smooth((x - start) / length));
}

/** The line of one look-up with its two dots, and the copy that flows along it. */
export function drawLookUp(form: Form, at: Layout, story: Story, j: number) {
  const look = story.lookUps[j];
  const row = JOIN[j];
  if (look === undefined || row === undefined || look.line <= 0) {
    return { lines: [], dots: [], surfaces: [], labels: [] };
  }
  const { line, copy, rest } = look;
  const way = wayOf(form, at, j, look);
  const { seam, open } = form;
  // The copy is the part of the way from `back` to `front`.
  const front = mix(at.edge, seam, copy);
  const back = front - open.pilotRow.width;
  const head = mix(seam, at.edge, line);
  const color = blend("text", "muted", rest);
  // When the copy has arrived, nothing of the line is in front of it.
  const pieces = [
    { key: `line-${j}`, from: Math.max(front, head), to: copy < 1 ? seam : front },
    { key: `line-back-${j}`, from: at.edge, to: copy > 0 ? back : at.edge },
  ].filter(({ from, to }) => to > from);
  const lines = pieces.map(
    ({ key, from, to }): Line<Tone> => ({
      key,
      points: lineAlong(way, [from, to]),
      width: mix(...form.line, rest),
      tone: color,
      strength: 1,
    }),
  );
  // While something comes out of the row of the pilot, it hides the dot there.
  const hidden = Math.max(
    j === 0
      ? smooth(story.large.pilot * 15) * (1 - smooth(within(story.large.pilot, 0.42, 0.5)))
      : 0,
    ...(FLIGHTS_OF[look.pilot] ?? []).map((k) => {
      const other = story.lookUps[k]?.copy ?? 0;
      const out = open.pilotRow.width / (seam - at.edge);
      return other > 0 ? 1 - smooth(within(other, out + 0.015, out + 0.045)) : 0;
    }),
  );
  const dots: Dot<Tone>[] = [
    {
      key: `from-${j}`,
      at: [seam, way(seam)],
      radius: form.dot[0],
      tone: "text",
      strength: 1 - smoother(within(copy, 0.9, 1)),
    },
    {
      key: `to-${j}`,
      at: [head, way(head)],
      radius: mix(...form.dot, rest),
      tone: color,
      strength: 1 - hidden,
    },
  ];
  if (copy <= 0 || copy >= 1) {
    return { lines, dots, surfaces: [], labels: [] };
  }

  const cut = at.edge + SLIT;
  const { height, radius } = open.pilotRow;
  // While the copy comes out of the row, the space between them is dark. It hides the other lines of this pilot.
  const slit: Surface<Tone> = {
    key: `slit-${j}`,
    outline: roundedBox(
      [at.edge + SLIT / 2, at.pilot(look.pilot)[1]],
      [SLIT, height],
      [0, 0, 0, 0],
    ),
    tone: "ground",
    light: 0,
    strength: back < at.edge && front > cut ? 1 : 0,
  };
  const whole = strip(way, [back, front], height / 2, radius);
  const light = story.flights[j] ?? 1;
  const surface: Surface<Tone> = {
    key: `copy-${j}`,
    outline: cutOut(whole, cut, Number.POSITIVE_INFINITY),
    whole,
    tone: "pilot",
    light,
    strength: 1,
  };
  // A word comes only when all of it is out of the row. So no half number is beside the number of the row.
  const labels = cells(`copy-${j}`, open.pilotRow.columns, row.pilot, [back, 0], light).map(
    (word) => ({
      ...alongWay(word, way),
      strength: word.strength * smooth(within(edgesOf(word)[0] - cut, 0.55, 3)),
    }),
  );
  return { lines, dots, surfaces: [slit, surface], labels };
}
