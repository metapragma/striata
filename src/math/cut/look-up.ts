/**
 * The look-up between the two parts of a cut table: a line from a flight to a
 * pilot with an equal value, and the copy of the pilot that flows along this line
 * to the flight. It is the same motion as in the scene `join-look-up`.
 *
 * The tall form has almost no space between the pilots and the place of the copies.
 * There, the copy lies on the pilots first. It goes to the height of its flight, and
 * then to the side.
 */
import {
  alongWay,
  type Dot,
  edgesOf,
  type Label,
  type Line,
  type Place,
  type Surface,
} from "../drawing";
import { mix, mixAll, smooth, smoother, within } from "../motion";
import { cutOut, lineAlong, roundedBox, strip } from "../outline";
import { cells, type Row, rowOutline } from "../table";
import type { LineForm } from "./form";
import { blend, type Tone } from "./rows";

/** From the edge of the pilots to the start of the bend, so that the first part of a line is level. */
const LEVEL = 0.9;
/** A narrow space between two surfaces that belong together. */
const SLIT = 0.33;
/** The dark space around a copy on its way, so that its edge shows when it lies on other rows. */
const RIM = 0.5;

/** A copy of a row of the pilots: its form at the start and at the end of its way. */
interface Copy<Name extends string> {
  readonly from: Row<Name>;
  readonly to: Row<Name>;
  readonly words: Readonly<Record<Name, string | number>>;
  readonly light: number;
}

export interface LookUp {
  readonly key: string;
  /** The right side of the pilot, and the left side of the flight. */
  readonly pilot: Place;
  readonly flight: Place;
  /** How far the line has come from the flight to the pilot. */
  readonly line: number;
  /** How far the copy has come from the pilot to the flight. This goes on evenly, and the copy starts and ends softly. */
  readonly copy: number;
  /** 0: the line is quiet. 1: it is bright. */
  readonly light: number;
}

interface Drawn {
  readonly lines: readonly Line<Tone>[];
  readonly dots: readonly Dot<Tone>[];
  /** The copy on its way. A copy that has arrived is a row, and the scene draws it. */
  readonly surfaces: readonly Surface<Tone>[];
  readonly labels: readonly Label<Tone>[];
}

export function drawLookUp<Name extends string>(
  form: LineForm,
  look: LookUp,
  copied?: Copy<Name>,
): Drawn {
  const { key, line, light } = look;
  const [edge, seam] = [look.pilot[0], look.flight[0]];
  if (line <= 0) {
    return { lines: [], dots: [], surfaces: [], labels: [] };
  }
  // One copy after the other: in the tall form, two copies on their way would lie on each other.
  const own = within(look.copy, 0.5, 1);
  if (form.tall && copied !== undefined && own > 0 && own < 1) {
    return slideOver(form, look, copied, own);
  }
  // In the tall form, a copy beside its flight touches the pilots, so there is no place for a line between them.
  if (form.tall && copied !== undefined && look.copy >= 1) {
    return { lines: [], dots: [], surfaces: [], labels: [] };
  }
  const copy = form.tall ? 0 : smoother(look.copy);
  const row = copied === undefined ? null : mixAll(copied.from, copied.to, copy);
  const width = row?.width ?? 0;
  // The bend is wide at first. While the copy comes, it gets short, so that the copy ends level.
  const start = edge + LEVEL;
  const end = mix(seam - LEVEL, Math.max(seam - width, start + LEVEL), smoother(copy));
  const way = (x: number): number =>
    mix(look.pilot[1], look.flight[1], smooth(within(x, start, end)));

  // The copy is the part of the way from `back` to `front`.
  const front = mix(edge, seam, copy);
  const back = front - width;
  const head = mix(seam, edge, line);
  const tone = blend("muted", "text", light);
  const lines = [
    { key: `line-${key}`, from: Math.max(front, head), to: copy < 1 ? seam : front },
    { key: `line-back-${key}`, from: edge, to: copy > 0 ? back : edge },
  ]
    .filter(({ from, to }) => to > from)
    .map(
      (piece): Line<Tone> => ({
        key: piece.key,
        points: lineAlong(way, [piece.from, piece.to]),
        width: mix(form.line[1], form.line[0], light),
        tone,
        strength: 1,
      }),
    );
  const radius = mix(form.dot[1], form.dot[0], light);
  // The dot at the pilot is away while the copy comes out of the row there.
  const out = copy > 0 ? smooth(within(back, edge + 0.5, edge + 2)) : 1;
  const dots: Dot<Tone>[] = [
    { key: `from-${key}`, at: [head, way(head)], radius, tone, strength: out },
    {
      key: `to-${key}`,
      at: [seam, way(seam)],
      radius,
      tone,
      strength: 1 - smoother(within(copy, 0.9, 1)),
    },
  ];
  if (row === null || copied === undefined || copy <= 0 || copy >= 1) {
    return { lines, dots, surfaces: [], labels: [] };
  }

  const cut = edge + SLIT;
  // While the copy comes out of the row, the space between them is dark. It hides the other lines of this pilot.
  const slit: Surface<Tone> = {
    key: `slit-${key}`,
    outline: roundedBox([edge + SLIT / 2, look.pilot[1]], [SLIT, copied.from.height], [0, 0, 0, 0]),
    tone: "ground",
    light: 0,
    strength: back < edge && front > cut ? 1 : 0,
  };
  const whole = strip(way, [back, front], row.height / 2, row.radius);
  const rim: Surface<Tone> = {
    key: `rim-${key}`,
    outline: cutOut(
      strip(way, [back - RIM, front], row.height / 2 + RIM, row.radius + RIM),
      cut,
      Number.POSITIVE_INFINITY,
    ),
    tone: "ground",
    light: 0,
    strength: 1,
  };
  const surface: Surface<Tone> = {
    key: `copy-${key}`,
    outline: cutOut(whole, cut, Number.POSITIVE_INFINITY),
    whole,
    tone: "pilot",
    light: copied.light,
    strength: 1,
  };
  // A word comes only when all of it is out of the row.
  const labels = cells(`copy-${key}`, row.columns, copied.words, [back, 0], copied.light).map(
    (word) => ({
      ...alongWay(word, way),
      strength: word.strength * smooth(within(edgesOf(word)[0] - cut, 0.55, 3)),
    }),
  );
  return { lines, dots, surfaces: [slit, rim, surface], labels };
}

/** The copy on its way in the tall form. `progress` goes from 0, on its pilot, to 1, beside its flight. */
function slideOver<Name extends string>(
  form: LineForm,
  look: LookUp,
  copied: Copy<Name>,
  progress: number,
): Drawn {
  const { key, light } = look;
  const [[edge, from], [seam, to]] = [look.pilot, look.flight];
  const down = smoother(within(progress, 0.08, 0.62));
  const side = smoother(within(progress, 0.45, 1));
  const row = mixAll(copied.from, copied.to, side);
  const [front, y] = [mix(edge, seam, side), mix(from, to, down)];
  const left = front - row.width;
  // At first, the copy only gets bright on its pilot.
  const strength = smooth(within(progress, 0, 0.08));
  const outline = rowOutline([left, y], row, "right");
  const width = mix(form.line[1], form.line[0], light);
  const tone = blend("muted", "text", light);
  const middle = (x: number): number => mix(y, to, smooth(within(x, front, seam - LEVEL)));
  return {
    // The line goes from the flight to the copy, and gets shorter until the copy is there.
    lines:
      seam - front > LEVEL
        ? [
            {
              key: `line-${key}`,
              points: lineAlong(middle, [front, seam]),
              width,
              tone,
              strength: 1,
            },
          ]
        : [],
    dots: [
      {
        key: `to-${key}`,
        at: [seam, to],
        radius: mix(form.dot[1], form.dot[0], light),
        tone,
        strength: 1 - smoother(within(progress, 0.8, 0.95)),
      },
    ],
    surfaces: [
      {
        key: `rim-${key}`,
        outline: rowOutline(
          [left - RIM, y],
          { ...row, width: row.width + 2 * RIM, height: row.height + 2 * RIM },
          "right",
        ),
        tone: "ground",
        light: 0,
        strength,
      },
      { key: `copy-${key}`, outline, whole: outline, tone: "pilot", light: copied.light, strength },
    ],
    labels: cells(`copy-${key}`, row.columns, copied.words, [left, y], copied.light).map(
      (word) => ({
        ...word,
        strength: word.strength * strength,
      }),
    ),
  };
}
