/** Measures of a flat drawing, for the tests of flat scenes. */
import {
  type Drawing,
  edgesOf,
  type Label,
  onBaseline,
  type Place,
  shifted,
  wordsOf,
} from "../math/drawing";

/** The height of a tall letter, and the part of a letter such as "p" that is below the baseline. For the size 1. */
const LETTERS = { up: 0.75, down: 0.25 } as const;

/** Two corners of the box around the letters of a text that does not lean. */
export function lettersOf(text: Label<string>): readonly [upper: Place, lower: Place] {
  const [left, right] = edgesOf(text);
  // A text with its baseline at the height 0 has its own height above it.
  const [, up] = onBaseline({ ...text, at: [0, 0] }).at;
  const baseline = text.at[1] - up;
  const down = /[gjpqy,]/.test(wordsOf(text)) ? LETTERS.down : 0;
  return [
    [left, baseline - LETTERS.up * text.size],
    [right, baseline + down * text.size],
  ];
}

/** Two corners of a box around a place. */
function around(at: Place, width: number, height: number): readonly Place[] {
  return [shifted(at, -width / 2, -height / 2), shifted(at, width / 2, height / 2)];
}

/** The parts of a drawing that are not completely in the picture. `right` is half of its width. */
export function outsideOf(drawing: Drawing<string>, right: number): string[] {
  const { boxes, surfaces, lines, dots, labels, areas, moving } = drawing;
  const parts: readonly (readonly [key: string, places: readonly Place[]])[] = [
    ...boxes.map(({ at, size }, i) => [`box ${i}`, around(at, ...size)] as const),
    ...[...surfaces, ...(moving?.surfaces ?? [])].map(
      ({ key, outline }) => [key, outline] as const,
    ),
    ...[...lines, ...(moving?.lines ?? [])].map(({ key, points }) => [key, points] as const),
    ...[...dots, ...(moving?.dots ?? [])].map(
      ({ key, at, radius }) => [key, around(at, 2 * radius, 2 * radius)] as const,
    ),
    ...[...areas, ...(moving?.plates ?? [])].map(({ key, corners }) => [key, corners] as const),
    ...[...labels, ...(moving?.labels ?? [])].map((text) => [text.key, lettersOf(text)] as const),
  ];
  const inside = ([x, y]: Place): boolean => Math.abs(x) <= right && Math.abs(y) <= 50;
  return parts.filter(([, places]) => !places.every(inside)).map(([key]) => key);
}

/** All texts of a drawing, also the moving ones. */
export const labelsOf = <Tone extends string>({ labels, moving }: Drawing<Tone>) => [
  ...labels,
  ...(moving?.labels ?? []),
];

/** The words of the text with this key. */
export function textOf(drawing: Drawing<string>, key: string): string | undefined {
  const found = labelsOf(drawing).find((text) => text.key === key);
  return found === undefined ? undefined : wordsOf(found);
}

/** How strong the surface with this key is, or 0 if the picture does not have it. */
export const strengthOf = ({ surfaces }: Drawing<string>, key: string): number =>
  surfaces.find((surface) => surface.key === key)?.strength ?? 0;

/** The sides of the surface with this key. For a part of a row, these are the sides of the whole row. */
export function boxOf(drawing: Drawing<string>, key: string) {
  const all = [...drawing.surfaces, ...(drawing.moving?.surfaces ?? [])];
  const found = all.find((surface) => surface.key === key);
  const outline = found?.whole ?? found?.outline;
  if (outline === undefined) {
    throw new Error(`The picture has no surface "${key}".`);
  }
  const [xs, ys] = [outline.map(([x]) => x), outline.map(([, y]) => y)];
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  };
}

type Sides = ReturnType<typeof boxOf>;

export const isIn = ([x, y]: Place, { left, right, top, bottom }: Sides): boolean =>
  left <= x && x <= right && top <= y && y <= bottom;

/**
 * The texts that lie on another text, if no moving surface covers one of them. The words
 * of the moving rows are compared with each other. A text that is almost gone does not
 * count.
 */
export function textsOnTexts(drawing: Drawing<string>): string[] {
  const { labels, moving } = drawing;
  const covers = (moving?.surfaces ?? []).map(({ key }) => boxOf(drawing, key));
  const seen = (texts: readonly Label<string>[]) =>
    texts
      .filter(({ strength }) => strength > 0.15)
      .map((text) => ({ key: text.key, box: lettersOf(text) }));
  const still = seen(labels).filter(
    ({ box }) => !covers.some((cover) => box.every((corner) => isIn(corner, cover))),
  );
  return [still, seen(moving?.labels ?? [])].flatMap((texts) =>
    texts.flatMap(({ key, box: [[left, top], [right, bottom]] }, i) =>
      texts
        .slice(i + 1)
        .filter(
          ({ box: [from, to] }) =>
            Math.min(right, to[0]) - Math.max(left, from[0]) > TOUCH &&
            Math.min(bottom, to[1]) - Math.max(top, from[1]) > TOUCH,
        )
        .map((other) => `${key} on ${other.key}`),
    ),
  );
}
const TOUCH = 0.4;

/**
 * The surfaces that get bright or dark for a short time only, and then go back.
 * The pictures follow each other in time. A light that stays needs more than
 * `span` pictures. A flash says "look here", and nothing is there.
 */
export function flashesIn(pictures: readonly Drawing<string>[], span: number): string[] {
  const lights = pictures.map(({ surfaces }) => new Map(surfaces.map((s) => [s.key, s.light])));
  return lights.slice(span, -span).flatMap((now, n) =>
    [...now].flatMap(([key, light]) => {
      const [before, after] = [lights[n]?.get(key), lights[n + 2 * span]?.get(key)];
      const [up, down] = [light - (before ?? light), light - (after ?? light)];
      return up * down > 0 && Math.min(Math.abs(up), Math.abs(down)) > 0.5
        ? [`${key} in picture ${n + span}`]
        : [];
    }),
  );
}

/** The keys that two parts of the same list have. */
export function doubleKeys({ surfaces, lines, dots, labels, areas, moving }: Drawing<string>) {
  const lists = [
    surfaces,
    lines,
    dots,
    labels,
    areas,
    moving?.plates,
    moving?.surfaces,
    moving?.lines,
    moving?.dots,
    moving?.labels,
  ];
  return lists.flatMap((list) => {
    const keys = (list ?? []).map(({ key }) => key);
    return keys.filter((key, i) => keys.indexOf(key) !== i);
  });
}

type Lines = "lines too" | "no lines";

/** How well each part shows, and the light of a surface. A part that grows from nothing comes in slowly too. */
function strengthsOf(drawing: Drawing<string>, lines: Lines): ReadonlyMap<string, number> {
  const along = (places: readonly Place[], axis: 0 | 1): number => {
    const all = places.map((place) => place[axis]);
    return Math.max(...all) - Math.min(...all);
  };
  const seen = lines === "lines too" ? [...drawing.lines, ...(drawing.moving?.lines ?? [])] : [];
  const all = [
    ...[...drawing.surfaces, ...(drawing.moving?.surfaces ?? [])].flatMap(
      ({ key, outline, strength, light }) => {
        const shows = strength * Math.min(1, along(outline, 0) / 2);
        return [[`surface ${key}`, shows] as const, [`light ${key}`, shows * light] as const];
      },
    ),
    ...seen.map(({ key, points, strength }) => {
      const long = Math.max(along(points, 0), along(points, 1));
      return [`line ${key}`, strength * Math.min(1, long / 2)] as const;
    }),
    ...[...drawing.dots, ...(drawing.moving?.dots ?? [])].map(
      ({ key, strength }) => [`dot ${key}`, strength] as const,
    ),
    ...labelsOf(drawing).map(({ key, strength }) => [`text ${key}`, strength ?? 1] as const),
  ];
  return new Map(all);
}

/** The notes that stand on a pill, and not beside the pills or below them. `pills`: how their keys start. */
export function notesOnPills(drawing: Drawing<string>, pills: readonly string[]): string[] {
  const boxes = drawing.surfaces
    .filter(({ key }) => pills.some((start) => key.startsWith(`${start} `)))
    .map(({ key }) => [key, boxOf(drawing, key)] as const);
  return labelsOf(drawing)
    .filter(({ key }) => key.startsWith("note "))
    .flatMap(({ key, at, size }) =>
      boxes
        .filter(
          ([, { right, top, bottom }]) =>
            at[0] < right + 1 && at[1] + size / 2 > top && at[1] - size / 2 < bottom,
        )
        .map(([pill]) => `${key} on ${pill}`),
    );
}

/**
 * The parts of a film that come or go at once. `pictureAt` gives the picture at a place
 * from 0 to `last`. If a part changes a lot in a small step, the function looks into the
 * step again and again: a fast motion becomes small there, and a jump stays.
 *
 * "lines too": it also looks at the lines. Do not use this if a line can break into two
 * lines, because the second one is then new.
 */
export function jumpsOf(
  pictureAt: (place: number) => Drawing<string>,
  last: number,
  lines: Lines = "no lines",
): string[] {
  const at = (place: number) => ({ place, strengths: strengthsOf(pictureAt(place), lines) });
  type Moment = ReturnType<typeof at>;
  const changeOf = (key: string, a: Moment, b: Moment): number =>
    Math.abs((a.strengths.get(key) ?? 0) - (b.strengths.get(key) ?? 0));
  const jumps: string[] = [];
  let before = at(0);
  for (let i = 1; i <= last * STEPS; i++) {
    const now = at(i / STEPS);
    // Many parts change in the same step, and all of them look at the same moments in it.
    const inside = new Map<number, Moment>();
    const between = (a: Moment, b: Moment): Moment => {
      const place = (a.place + b.place) / 2;
      const middle = inside.get(place) ?? at(place);
      inside.set(place, middle);
      return middle;
    };
    for (const key of new Set([...before.strengths.keys(), ...now.strengths.keys()])) {
      let [low, high] = [before, now];
      for (let k = 0; k < 8 && changeOf(key, low, high) > JUMP; k++) {
        const middle = between(low, high);
        [low, high] =
          changeOf(key, low, middle) > changeOf(key, middle, high) ? [low, middle] : [middle, high];
      }
      if (changeOf(key, low, high) > JUMP) {
        jumps.push(`${key} at ${high.place.toFixed(3)}`);
      }
    }
    before = now;
  }
  return jumps;
}
const STEPS = 40;
const JUMP = 0.2;
