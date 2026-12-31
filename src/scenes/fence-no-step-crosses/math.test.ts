import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { CAPTION, type Drawing, edgesOf, type Place, typeset } from "../../math/drawing";
import { areaOf, areasOnAreas } from "../../test/area";
import { captionsOf } from "../../test/film";
import {
  doubleKeys,
  jumpsOf,
  labelsOf,
  lettersOf,
  notesOnPills,
  outsideOf,
  textsOnTexts,
} from "../../test/picture";
import { type FenceParams, model, type Tone } from "./math";
import {
  canReach,
  fewestSteps,
  HOLE,
  isIn,
  type Point,
  runsOf,
  runTo,
  SETS,
  type SetName,
  stepsOut,
} from "./math/board";
import { ANSWERS } from "./math/draw";
import { FACTS, FILM, NOTES, RUN, shotOf } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { scene } from "./scene";
import { tones } from "./symbols";

/** A second way: a search from a point. The points to which a run comes, with the number of its steps. */
const WAYS: readonly Point[] = [
  [2, 1],
  [-2, -1],
  [1, -1],
];
const nameOf = ([x, y]: Point): string => `${x} ${y}`;
const next = ([x, y]: Point): Point[] => WAYS.map(([right, up]) => [x + right, y + up]);
const same = (a: Point, b: Point): boolean => nameOf(a) === nameOf(b);
function searchFrom(start: Point, steps: number): ReadonlyMap<string, number> {
  const seen = new Map([[nameOf(start), 0]]);
  let now: Point[] = [start];
  for (let step = 1; step <= steps; step += 1) {
    now = now.flatMap(next).filter((point) => {
      const isNew = !seen.has(nameOf(point));
      seen.set(nameOf(point), seen.get(nameOf(point)) ?? step);
      return isNew;
    });
  }
  return seen;
}
const FOUND = searchFrom([0, 0], 30);
const range = (from: number, to: number): number[] =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);
const pointsIn = (x: number, y: number): Point[] =>
  range(-x, x).flatMap((a) => range(-y, y).map((b): Point => [a, b]));

/** Each place for the hole that a control allows. */
const HOLES = pointsIn(6, 2).filter((point) => !same(point, [0, 0]));
const anyHole = fc.constantFrom(...HOLES);
const anySet = fc.constantFrom(...SETS);

describe("the board", () => {
  it("knows to which points a run comes, and with how many steps", () => {
    for (const point of pointsIn(12, 6)) {
      const steps = FOUND.get(nameOf(point)) ?? null;
      expect(canReach(point), nameOf(point)).toBe(steps !== null);
      expect(fewestSteps(point), nameOf(point)).toBe(steps);
    }
  });

  it("counts all runs", () => {
    let ends: Point[] = [[0, 0]];
    for (const steps of range(0, 6)) {
      expect(runsOf(steps)).toBe(ends.length);
      ends = ends.flatMap(next);
    }
    expect(runsOf(10)).toBe(59049);
  });

  test.prop([anySet, anyHole])("counts the steps that lead out of a set", (set, hole) => {
    const isInSet = (point: Point) => isIn(set, hole, point);
    const out = pointsIn(30, 15)
      .filter(isInSet)
      .flatMap((point) => next(point).filter((to) => !isInSet(to)));
    expect(stepsOut(set, hole)).toBe(out.length);
    expect(out.every((to) => same(to, hole))).toBe(true);
  });

  // The rule of the scene.
  test.prop([anySet, anyHole])(
    "has no run into the hole if the start is in the set, the hole is out, and no step leads out",
    (set, hole) => {
      expect(isIn(set, hole, [0, 0])).toBe(true);
      const isGood = !isIn(set, hole, hole) && stepsOut(set, hole) === 0;
      if (isGood) {
        expect(FOUND.has(nameOf(hole))).toBe(false);
      }
      // The rows are exact: if they give no such answer, a run comes to the hole.
      if (set === "rows") {
        expect(isGood).toBe(!FOUND.has(nameOf(hole)));
      }
    },
  );

  it("has the counts of the research file", () => {
    const board = pointsIn(6, 3);
    const depth = ([x, y]: Point) => x - 2 * y;
    const sets: readonly (readonly [(point: Point) => boolean, number, number])[] = [
      [(point) => depth(point) === 0, 7, 0],
      [(point) => isIn("all", HOLE, point), 90, 71],
      [(point) => isIn("fence", HOLE, point), 55, 36],
      [(point) => isIn("rows", HOLE, point), 19, 0],
      [(point) => depth(point) >= -7, 82, 63],
    ];
    for (const [isInSet, count, never] of sets) {
      const inSet = board.filter(isInSet);
      expect(inSet).toHaveLength(count);
      expect(inSet.filter((point) => !FOUND.has(nameOf(point)))).toHaveLength(never);
    }
  });

  it("does its run with the three steps, and no run comes to the hole", () => {
    RUN.slice(1).forEach((to, i) => {
      expect(next(RUN[i] ?? [99, 99]).some((point) => same(point, to))).toBe(true);
    });
    expect(new Set(RUN.map(nameOf)).size).toBe(5);
    expect(RUN[0]).toEqual([0, 0]);
    expect(FOUND.has(nameOf(HOLE))).toBe(false);
  });

  test.prop([anyHole])("finds a shortest run in a part of the board", (hole) => {
    const part = [
      [-20, -20],
      [20, 20],
    ] as const;
    const run = runTo(hole, part);
    expect(run === null ? null : run.length - 1).toBe(FOUND.get(nameOf(hole)) ?? null);
    expect(run?.at(-1) ?? hole).toEqual(hole);
  });
});

type Picture = Drawing<Tone>;
const NOTHING: FenceParams = { shot: 0, guess: 0, set: 0, holeX: HOLE[0], holeY: HOLE[1] };
const TRY = { ...NOTHING, shot: shotOf("try") };
const SHOTS = FILM.names.map((_, shot): FenceParams => ({ ...NOTHING, shot }));
const CHOICES = SETS.flatMap((_, set) =>
  HOLES.map(([holeX, holeY]): FenceParams => ({ ...TRY, set, holeX, holeY })),
);
const picturesOf = (p: FenceParams) => {
  const now = model(p);
  return [
    { form: "wide", picture: now.drawing, right: 800 / 9, size: WIDE },
    { form: "phone", picture: now.tall, right: 40, size: TALL },
  ] as const;
};
/** The pictures at rest. Many tests look at them, so each one is drawn one time. */
const known = new Map([...SHOTS, ...CHOICES].map((p) => [p, picturesOf(p)] as const));
const formsOf = (p: FenceParams) => known.get(p) ?? picturesOf(p);

/** Is a place in this outline? */
function isInside([x, y]: Place, outline: readonly Place[]): boolean {
  return outline.reduce((inside, [ax, ay], i) => {
    const [bx, by] = outline[(i + 1) % outline.length] ?? [ax, ay];
    const crosses = ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax);
    return crosses ? !inside : inside;
  }, false);
}

/** What a person sees: the points of the board from the places of the dots, with the start as 0, 0. */
function seenIn(picture: Picture, gap: number, start: Place) {
  const near = ([x, y]: Place): Point => [
    Math.round((x - start[0]) / gap) + 0,
    Math.round((start[1] - y) / gap) + 0,
  ];
  const placeOf = ([x, y]: Point): Place => [start[0] + x * gap, start[1] - y * gap];
  const exact = (at: Place): Point => {
    const point = near(at);
    const place = placeOf(point);
    expect(Math.hypot(place[0] - at[0], place[1] - at[1])).toBeLessThan(0.001);
    return point;
  };
  const dots = picture.dots.filter(({ strength }) => strength > 0.5);
  const small = Math.min(...dots.map(({ radius }) => radius));
  // The three points before the hole are large, but they do not have the color of the robot. At the hole, there is no small point.
  const board = dots.filter(({ tone }) => tone !== "robot").map(({ at }) => exact(at));
  const large = dots
    .filter(({ tone, radius }) => tone !== "robot" && radius > 1.5 * small)
    .map(({ at }) => exact(at));
  const coral = dots.filter(({ tone }) => tone === "robot");
  const surfaces = picture.surfaces.filter(({ strength }) => strength > 0.5);
  const holes = surfaces
    .filter(({ tone }) => tone === "hole")
    .map(({ outline }) => {
      const middle = [0, 1].map((axis) => {
        const all = outline.map((place) => place[axis] ?? 0);
        return (Math.min(...all) + Math.max(...all)) / 2;
      });
      return exact(middle as unknown as Place);
    });
  const sets = surfaces.filter(({ tone }) => tone === "set");
  const inSet = (point: Point) => sets.some(({ outline }) => isInside(placeOf(point), outline));
  const arrows = surfaces
    .filter(({ tone, outline }) => tone === "robot" && outline.length === 7)
    .map(({ key, outline }) => {
      const [a, , , tip, , , b] = outline as readonly [
        Place,
        Place,
        Place,
        Place,
        Place,
        Place,
        Place,
      ];
      const tail: Place = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      return { key, tail, tip, from: near(tail), to: near(tip) };
    });
  return {
    gap,
    board: [...board, ...holes],
    holes,
    large,
    coral,
    exact,
    inSet,
    arrows,
    placeOf,
    light: sets.map(({ light }) => light),
  };
}
type Seen = ReturnType<typeof seenIn>;
/** The place of the start: the robot stands there, if it does not run. */
const seen = (p: FenceParams, form: "wide" | "phone"): Seen => {
  const found = formsOf(p).find((one) => one.form === form);
  if (found === undefined) {
    throw new Error("There is no such form.");
  }
  const { picture, size } = found;
  const { shot } = p;
  const isRun = ["run", "never", "answer"].map(shotOf).includes(shot);
  const robot = picture.dots.find(({ key }) => key === "robot")?.at ?? [0, 0];
  return seenIn(picture, size.gap, isRun ? size.start : robot);
};
const FORMS = ["wide", "phone"] as const;
const inOrder = (texts: readonly string[]): string[] => [...texts].sort();
const waysOf = ({ arrows }: Seen): string[] =>
  inOrder(arrows.map(({ from, to }) => `${nameOf(from)} to ${nameOf(to)}`));
const wordsAt = (picture: Picture, key: string): string =>
  picture.labels
    .filter((label) => label.key.startsWith(key) && label.strength > 0.95)
    .map(({ parts }) => parts.map(({ text }) => text).join(""))
    .join(" ");

describe("the picture", () => {
  it("shows the board around the start, and the same hole in both forms", () => {
    for (const p of [...SHOTS, ...CHOICES]) {
      const hole: Point = [p.holeX, p.holeY];
      for (const form of FORMS) {
        const { board, holes } = seen(p, form);
        const [columns, rows] = form === "wide" ? [13, 5] : [7, 5];
        expect(board).toHaveLength(columns * rows);
        expect(new Set(board.map(([x]) => x)).size).toBe(columns);
        expect(new Set(board.map(nameOf)).size).toBe(columns * rows);
        expect(board.some((point) => same(point, [0, 0]))).toBe(true);
        expect(holes).toEqual(p.shot < shotOf("hole") ? [] : [hole]);
      }
    }
  });

  it("makes the three points large from which a step leads into the hole", () => {
    for (const p of [...SHOTS, ...CHOICES]) {
      const isThere = [shotOf("there"), shotOf("single")].includes(p.shot);
      for (const form of FORMS) {
        const { large, coral, exact } = seen(p, form);
        expect(inOrder(large.map(nameOf))).toEqual(isThere ? ["-2 2", "-3 0", "1 2"] : []);
        // The robot never comes there.
        const reached = coral.map(({ at }) => nameOf(exact(at)));
        expect(large.some((point) => reached.includes(nameOf(point)))).toBe(false);
      }
    }
  });

  /** For each shot with a set: the depths that are in it. */
  const depth = ([x, y]: Point): number => x - 2 * y;
  const under = (point: Point) => depth(point) > -1.5;
  const setAt = (name: string): ((point: Point) => boolean) => {
    const i = shotOf(name);
    if (i < shotOf("all")) {
      return () => false;
    }
    if (i < shotOf("fence")) {
      return () => true;
    }
    switch (name) {
      case "rows":
        return (point) => FOUND.has(nameOf(point));
      case "one row":
        return (point) => depth(point) === 0;
      case "too far":
        return (point) => depth(point) > -7.5;
      default:
        return under;
    }
  };
  it("shows exactly the points of the set", () => {
    for (const p of SHOTS) {
      const name = FILM.names[p.shot] ?? "";
      for (const form of FORMS) {
        const { board, inSet } = seen(p, form);
        for (const point of board) {
          expect(inSet(point), `${form} ${name} ${nameOf(point)}`).toBe(setAt(name)(point));
        }
      }
    }
    for (const p of CHOICES) {
      const set = SETS[p.set] as SetName;
      const hole: Point = [p.holeX, p.holeY];
      for (const form of FORMS) {
        const { board, inSet } = seen(p, form);
        for (const point of board.filter((one) => !same(one, hole))) {
          expect(inSet(point), `${form} ${JSON.stringify(p)} ${nameOf(point)}`).toBe(
            isIn(set, hole, point),
          );
        }
      }
    }
  });

  it("has a line at the edge of the set if the set is under a fence", () => {
    for (const p of [...SHOTS, ...CHOICES]) {
      const name = FILM.names[p.shot] ?? "";
      const isFence =
        name === "try"
          ? p.set === 0
          : p.shot >= shotOf("fence") && !["rows", "one row"].includes(name);
      for (const { form, picture, size } of formsOf(p)) {
        expect(picture.lines.map(({ key }) => key)).toEqual(isFence ? ["fence"] : []);
        const { board, inSet, placeOf } = seen(p, form);
        for (const { points } of picture.lines) {
          const [[ax, ay], [bx, by]] = points as readonly [Place, Place];
          // One up for two to the right, as the two steps along it.
          expect((ay - by) / (bx - ax)).toBeCloseTo(1 / 2);
          for (const point of board) {
            const [x, y] = placeOf(point);
            const below = y - (ay + ((by - ay) * (x - ax)) / (bx - ax));
            expect(below > 0).toBe(inSet(point));
            expect(Math.abs(below)).toBeGreaterThan(0.2 * size.gap);
          }
        }
      }
    }
  });

  const RUNS = {
    run: ["0 0 to 2 1", "2 1 to 3 0", "3 0 to 1 -1", "1 -1 to 2 -2"],
    into: ["-3 0 to -1 1", "1 2 to -1 1", "-2 2 to -1 1"],
  };
  it("shows the steps that the words name", () => {
    /** The steps from each point of the picture at this depth to another point of the picture. */
    const from = (row: number, board: readonly Point[], ways: readonly Point[]): string[] =>
      board
        .filter((point) => depth(point) === row)
        .flatMap(([x, y]) =>
          ways.map(
            ([right, up]) =>
              [
                [x, y],
                [x + right, y + up],
              ] as const,
          ),
        )
        .filter(([, to]) => board.some((point) => same(point, to)))
        .map(([a, b]) => `${nameOf(a)} to ${nameOf(b)}`);
    for (const p of SHOTS) {
      const name = FILM.names[p.shot] ?? "";
      for (const form of FORMS) {
        const now = seen(p, form);
        const { board } = now;
        const expected: Readonly<Record<string, readonly string[]>> = {
          steps: WAYS.map((to) => `0 0 to ${nameOf(to)}`),
          hole: WAYS.map((to) => `0 0 to ${nameOf(to)}`),
          run: RUNS.run,
          never: RUNS.run,
          answer: RUNS.run,
          into: RUNS.into,
          there: RUNS.into,
          single: RUNS.into,
          along: from(-1, board, WAYS.slice(0, 2)),
          away: from(-1, board, WAYS),
          closed: from(-1, board, WAYS),
          rules: from(-1, board, WAYS),
          "one row": from(0, board, WAYS.slice(2)),
        };
        expect(waysOf(now), `${form} ${name}`).toEqual(inOrder(expected[name] ?? []));
        // No step leads out of the set but in the shots that say so.
        const out = now.arrows.filter(
          ({ from: a, to }) => now.inSet(a) && (!now.inSet(to) || same(to, HOLE)),
        );
        const isOut = ["one row", "into", "there", "single"].includes(name);
        expect(out.length, `${form} ${name}`).toBe(isOut ? now.arrows.length : 0);
      }
    }
  });

  it("has arrows that end beside the hole, and not in it", () => {
    let count = 0;
    for (const p of [...SHOTS, ...CHOICES]) {
      for (const { form, picture } of formsOf(p)) {
        const holes = picture.surfaces.filter(
          ({ tone, strength }) => tone === "hole" && strength > 0.5,
        );
        for (const { key, tip } of seen(p, form).arrows) {
          for (const { outline } of holes) {
            expect(isInside(tip, outline), `${form} ${JSON.stringify(p)} ${key}`).toBe(false);
            count += 1;
          }
        }
      }
    }
    expect(count).toBeGreaterThan(0);
  });

  it("shows the steps out of the set of the person, or a run into the hole", () => {
    for (const p of CHOICES) {
      const hole: Point = [p.holeX, p.holeY];
      const now = model(p);
      const falls = FOUND.has(nameOf(hole));
      expect(now.fall !== null).toBe(p.set === 1 && falls);
      for (const { form, picture } of formsOf(p)) {
        const name = `${form} ${JSON.stringify(p)}`;
        const view = seen(p, form);
        const { arrows, board, placeOf } = view;
        const at = placeOf(hole);
        if (p.set === 2) {
          // One arrow from each side, also if it comes from outside of the picture.
          expect(arrows, name).toHaveLength(3);
          const sides = arrows.map(({ tail, tip, to }) => {
            expect(to, name).toEqual(hole);
            const [dx, dy] = [tip[0] - tail[0], tail[1] - tip[1]];
            expect(Math.hypot(at[0] - tip[0], at[1] - tip[1])).toBeLessThan(5);
            // Also the end of a step from outside of the picture can be seen.
            expect(Math.hypot(dx, dy) / view.gap, name).toBeGreaterThan(0.35);
            return (dy / Math.hypot(dx, dy)).toFixed(3) + (dx > 0 ? " right" : " left");
          });
          expect(inOrder(sides)).toEqual(["-0.447 left", "-0.707 right", "0.447 right"]);
        } else if (p.set === 1 && falls) {
          expect(arrows, name).toHaveLength(now.fall ?? -1);
          let point: Point = [0, 0];
          for (const { from, to } of arrows) {
            expect(from, name).toEqual(point);
            expect(next(from).some((one) => same(one, to))).toBe(true);
            expect(
              board.some((one) => same(one, to)),
              name,
            ).toBe(true);
            point = to;
          }
          expect(point).toEqual(hole);
        } else {
          expect(arrows, name).toEqual([]);
        }
        // An arrow comes at most a little over the edge of the board.
        const xs = board.map((one) => placeOf(one)[0]);
        const ys = board.map((one) => placeOf(one)[1]);
        const half = 0.85 * (form === "wide" ? WIDE.gap : TALL.gap);
        for (const [x, y] of picture.surfaces
          .filter(({ tone }) => tone === "robot")
          .flatMap(({ outline }) => outline)) {
          expect(x > Math.min(...xs) - half && x < Math.max(...xs) + half, name).toBe(true);
          expect(y > Math.min(...ys) - half && y < Math.max(...ys) + half, name).toBe(true);
        }
      }
    }
  });

  it("shows where the robot can come after ten steps", () => {
    const ten = searchFrom([0, 0], 10);
    for (const p of SHOTS) {
      const name = FILM.names[p.shot] ?? "";
      const shows = ["many", "on", "there", "single", "rows", "one row", "more"].includes(name);
      for (const form of FORMS) {
        const { coral, exact, board } = seen(p, form);
        const reached = coral.map(({ at }) => exact(at)).map(nameOf);
        const others = ["run", "never", "answer"].includes(name) ? ["2 -2"] : ["0 0"];
        expect(inOrder([...new Set(reached)]), `${form} ${name}`).toEqual(
          inOrder(shows ? board.map(nameOf).filter((point) => ten.has(point)) : others),
        );
      }
    }
  });

  it("has words that can be read: beside the arrows, the points, the hole and the fence", () => {
    for (const p of [...SHOTS, ...CHOICES]) {
      for (const { form, picture, size } of formsOf(p)) {
        const at = `${form} ${JSON.stringify(p)}`;
        const { inSet, exact, light, placeOf, board } = seen(p, form);
        const [xs, ys] = [board.map((one) => placeOf(one)[0]), board.map((one) => placeOf(one)[1])];
        const [right, bottom] = [Math.max(...xs) + size.gap / 2, Math.max(...ys) + size.gap / 2];
        const names = picture.labels.filter(({ key }) => key.startsWith("name "));
        for (const text of names) {
          const box = lettersOf(text);
          const [[x0, y0], [x1, y1]] = box;
          expect(x1, at).toBeLessThanOrEqual(right);
          expect(y1, at).toBeLessThanOrEqual(bottom);
          const isOver = ([x, y]: Place) => x > x0 && x < x1 && y > y0 && y < y1;
          for (const line of picture.lines) {
            const [a, b] = line.points as readonly [Place, Place];
            const sides = [
              [x0, y0],
              [x1, y0],
              [x1, y1],
              [x0, y1],
            ].map(([x = 0, y = 0]) => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) > 0);
            expect(new Set(sides).size, `${at} ${text.key} on the fence`).toBe(1);
          }
          for (const { key, outline } of picture.surfaces.filter(
            ({ tone }) => tone === "robot" || tone === "hole",
          )) {
            // All along its edge, and not only at its corners.
            const isOn = outline.some((one, i) => {
              const [x, y] = one;
              const [toX, toY] = outline[(i + 1) % outline.length] ?? one;
              return range(0, 20).some((k) =>
                isOver([x + ((toX - x) * k) / 20, y + ((toY - y) * k) / 20]),
              );
            });
            expect(isOn, `${at} ${text.key} on ${key}`).toBe(false);
          }
          for (const { key, at: middle, radius, strength } of picture.dots) {
            const far = Math.hypot(
              middle[0] - Math.min(Math.max(middle[0], x0), x1),
              middle[1] - Math.min(Math.max(middle[1], y0), y1),
            );
            if (strength > 0) {
              expect(far, `${at} ${text.key} on ${key}`).toBeGreaterThan(radius);
            }
          }
          // All of the word is on a bright set, and then it is dark. Or all of it is on other surfaces.
          const corners = [0, 0.25, 0.5, 0.75, 1].flatMap((k): Place[] => [
            [x0 + k * (x1 - x0), y0],
            [x0 + k * (x1 - x0), y1],
          ]);
          const grounds = corners.map(
            (place) =>
              light[0] === 1 &&
              picture.surfaces.some(
                ({ tone, outline }) => tone === "set" && isInside(place, outline),
              ),
          );
          expect(new Set(grounds).size, `${at} ${text.key}`).toBe(1);
          expect(text.parts[0]?.tone, `${at} ${text.key}`).toBe(grounds[0] ? "dark" : "text");
        }
        for (const { key, at: place, tone } of picture.dots) {
          if (key.startsWith("point ")) {
            const isDark = light[0] === 1 && inSet(exact(place));
            expect(tone, `${at} ${key}`).toBe(
              isDark ? "dark" : tone === "muted" ? "muted" : "text",
            );
          }
        }
      }
    }
  });

  it("is bright only while the words talk about the set", () => {
    const quiet = ["into", "there", "single", "along", "away", "program", "stuck"];
    for (const p of SHOTS.filter(({ shot }) => shot >= shotOf("all"))) {
      const name = FILM.names[p.shot] ?? "";
      for (const form of FORMS) {
        expect([...new Set(seen(p, form).light)], name).toEqual([quiet.includes(name) ? 0 : 1]);
      }
    }
  });

  it("has the notes and the words on the board at their shots", () => {
    const notes: Readonly<Record<string, keyof typeof NOTES>> = {
      steps: "same",
      many: "choices",
      on: "back",
      single: "check",
      fence: "find",
      along: "near",
      away: "near",
      closed: "name",
      rows: "rows",
      more: "more",
      program: "state",
      stuck: "stuck",
      typed: "typed",
      rules: "rules",
      errors: "errors",
    };
    const names: Readonly<Record<string, string>> = {
      board: "robot",
      run: "hole",
      home: "robot hole",
      all: "robot hole the set",
      into: "robot the set",
      there: "robot",
      fence: "hole the set",
      clear: "hole",
      program: "program hole",
      stuck: "program stuck",
      typed: "program stuck well typed",
      rules: "stuck well typed",
      try: "",
    };
    let now = "";
    for (const p of SHOTS) {
      const name = FILM.names[p.shot] ?? "";
      now = name === "hole" ? "robot hole" : (names[name] ?? now);
      for (const { picture } of formsOf(p)) {
        const own = notes[name];
        expect(wordsAt(picture, "note "), name).toBe(own === undefined ? "" : NOTES[own].join(" "));
        expect(wordsAt(picture, "name "), name).toBe(now);
      }
    }
  });

  /** The three facts, calculated from the set that a person sees. */
  const factsOf = (inSet: (point: Point) => boolean, hole: Point): string => {
    const out = pointsIn(30, 15)
      .filter(inSet)
      .flatMap((from) => next(from).map((to, i) => ({ i, to })))
      .filter(({ to }) => !inSet(to));
    const kinds = new Set(out.map(({ i }) => i));
    return [
      inSet([0, 0]) ? FACTS.start[1] : "",
      inSet(hole) ? FACTS.in[1] : FACTS.out[1],
      out.length === 0
        ? FACTS.closed[1]
        : out.length === 3
          ? FACTS.three[1]
          : kinds.size === 1 && kinds.has(2)
            ? FACTS.third[1]
            : "",
    ].join(" ");
  };
  it("says the three facts of the set below the board", () => {
    for (const p of SHOTS) {
      const name = FILM.names[p.shot] ?? "";
      const isAll = p.shot < shotOf("fence");
      const all = factsOf(isAll ? (point) => !same(point, HOLE) : setAt(name), HOLE);
      const own: Readonly<Record<string, string>> = {
        // The third fact comes after the arrows.
        "in and out": "The start is in. The hole is out.",
        ask: "The start is in. The hole is out.",
        fence: "The start is in. The hole is out.",
        along: "The start is in. The hole is out.",
        away: "The start is in. The hole is out.",
        program: "",
        stuck: "",
        typed: "It starts well typed.",
        rules: "It starts well typed. Stuck is out. No rule leads out.",
        errors: "It starts well typed. Stuck is out. No rule leads out.",
      };
      for (const { picture } of formsOf(p)) {
        const words = wordsAt(picture, "fact ");
        expect(words, name).toBe(p.shot <= shotOf("all") ? "" : (own[name] ?? all));
        expect(all.startsWith(words) || p.shot > shotOf("too far"), name).toBe(true);
      }
    }
    for (const p of CHOICES) {
      const hole: Point = [p.holeX, p.holeY];
      const set = SETS[p.set] as SetName;
      const facts = factsOf((point) => isIn(set, hole, point), hole);
      expect(model(p).passes).toBe(
        facts === "The start is in. The hole is out. No step leads out.",
      );
      for (const { picture } of formsOf(p)) {
        expect(wordsAt(picture, "fact "), JSON.stringify(p)).toBe(facts);
      }
    }
  });

  it("has cream only for the answer", () => {
    expect(tones).toEqual({
      robot: "sym-1",
      set: "sym-2",
      answer: "sym-3",
      board: "grid",
      hole: "dark",
      button: "region",
      text: "fg",
      muted: "muted",
      dark: "dark",
    });
    for (const p of [...SHOTS, ...CHOICES]) {
      for (const { picture } of formsOf(p)) {
        const cream = labelsOf(picture).filter(({ parts }) =>
          parts.some(({ tone }) => tone === "answer"),
        );
        expect(cream.length > 0).toBe(p.shot === shotOf("answer"));
        expect(picture.surfaces.some(({ tone }) => tone === "answer")).toBe(false);
      }
    }
    for (const { picture } of formsOf({ ...NOTHING, shot: shotOf("answer") })) {
      expect(wordsAt(picture, "answer")).toBe(
        "Three kinds of steps to check, for runs of any length.",
      );
    }
  });

  it("asks with three answers, and does not show the steps yet", () => {
    for (const { picture } of formsOf({ ...NOTHING, shot: shotOf("ask") })) {
      expect(picture.areas.map(({ label, set }) => [label, set])).toEqual([
        ["None", { guess: 1 }],
        ["One", { guess: 2 }],
        ["Three", { guess: 3 }],
      ]);
      expect(picture.surfaces.some(({ tone }) => tone === "robot")).toBe(false);
    }
    expect(ANSWERS[2]).toBe("Three");
  });

  it("has a click for each set and for each point but the start", () => {
    for (const p of CHOICES) {
      for (const { form, picture } of formsOf(p)) {
        const name = `${form} ${JSON.stringify(p)}`;
        const { board, placeOf } = seen(p, form);
        const count = p.set === 0 ? 2 : 3;
        const [pills, points] = [picture.areas.slice(0, count), picture.areas.slice(count)];
        expect(pills.map(({ label, set, pressed }) => [label, set, pressed])).toEqual([
          ["Rows", { set: 1 }, p.set === 1],
          ["All but the hole", { set: 2 }, p.set === 2],
          // It is there already, so a click would do nothing.
          ...(p.set === 0 ? [] : [["Fence", { set: 0 }, false]]),
        ]);
        const isOn = (key: string) => picture.surfaces.find((one) => one.key === key)?.tone;
        expect([0, 1, 2].map((i) => isOn(`choice ${i}`) === "text")).toEqual(
          [0, 1, 2].map((i) => i === p.set),
        );
        // Not the start, and not the hole at its first place: a click there would do nothing.
        const isFirst = same([p.holeX, p.holeY], HOLE);
        expect(inOrder(points.map(({ set }) => `${set.holeX} ${set.holeY}`)), name).toEqual(
          inOrder(
            board.map(nameOf).filter((one) => one !== "0 0" && !(isFirst && one === nameOf(HOLE))),
          ),
        );
        for (const { corners, set, pressed, label } of points) {
          const { holeX = 99, holeY = 99 } = set;
          expect(isInside(placeOf([holeX, holeY]), corners), name).toBe(true);
          const isHole = holeX === p.holeX && holeY === p.holeY;
          expect(pressed, name).toBe(isHole);
          expect(label === "The hole").toBe(isHole);
        }
        expect(areasOnAreas(picture.areas), name).toEqual([]);
      }
    }
    const [{ picture }] = formsOf(TRY);
    const labels = picture.areas.map(({ label }) => label);
    const labelAt = (x: number, y: number) =>
      picture.areas.find(({ set }) => set.holeX === x && set.holeY === y)?.label;
    expect(labelAt(-2, -1)).toBe("Move the hole to the point 2 to the left and 1 down");
    expect(labelAt(0, 1)).toBe("Move the hole to the point 1 up");
    expect(labelAt(3, 0)).toBe("Move the hole to the point 3 to the right");
    expect(new Set(labels).size).toBe(labels.length);
  });

  it("does not put the hole at the start, also if a link says so", () => {
    for (const set of [0, 1, 2]) {
      const [now, first] = [
        { ...TRY, set, holeX: 0, holeY: 0 },
        { ...TRY, set },
      ].map(model);
      expect(now).toEqual(first);
    }
  });

  it("has a click only while it asks, and in the last step", () => {
    for (const p of SHOTS) {
      const isOpen = [shotOf("ask"), shotOf("try")].includes(p.shot);
      for (const shot of [p.shot, p.shot - 0.4]) {
        for (const { picture } of formsOf({ ...p, shot })) {
          expect(picture.areas.length > 0).toBe(isOpen && shot === p.shot);
        }
      }
    }
  });

  it("stays in the frame, and no text lies on another one", () => {
    const way = Array.from({ length: (FILM.names.length - 1) * 8 }, (_, i) => ({
      ...NOTHING,
      shot: i / 8,
    }));
    for (const p of [...way, ...SHOTS, ...CHOICES]) {
      for (const { form, picture, right } of formsOf(p)) {
        const name = `${form} ${JSON.stringify(p)}`;
        expect(outsideOf(picture, right), name).toEqual([]);
        expect(textsOnTexts(picture), name).toEqual([]);
        expect(notesOnPills(picture, ["answer", "choice"]), name).toEqual([]);
        expect(doubleKeys(picture), name).toEqual([]);
      }
    }
  });
});

describe("the film", () => {
  const last = FILM.names.length - 1;
  const at = (shot: number) => ({ ...NOTHING, shot });

  it("has no part that comes or goes at once", () => {
    for (const form of [0, 1] as const) {
      // The set can fall apart into rows. The next test looks at it.
      const pictureAt = (shot: number): Picture => {
        const { picture } = formsOf(at(shot))[form];
        return { ...picture, surfaces: picture.surfaces.filter(({ tone }) => tone !== "set") };
      };
      expect(jumpsOf(pictureAt, last, "lines too")).toEqual([]);
    }
  });

  it("changes the area of the set without a jump", () => {
    for (const form of [0, 1] as const) {
      const board = areaOf(formsOf(at(0))[form].picture.surfaces[0]?.outline ?? []);
      const areaAt = (shot: number): number =>
        formsOf(at(shot))
          [form].picture.surfaces.filter(({ tone }) => tone === "set")
          .reduce((sum, { outline, strength }) => sum + strength * areaOf(outline), 0) / board;
      let before = areaAt(0);
      for (let shot = 0; shot <= last; shot += 1 / 100) {
        const now = areaAt(shot);
        expect(Math.abs(now - before), `at ${shot}`).toBeLessThan(0.05);
        before = now;
      }
    }
  });

  it("moves the robot only along its steps, and it is away while it goes back", () => {
    let before: { place: Place; strength: number } | null = null;
    for (let shot = 0; shot <= last; shot += 1 / 200) {
      const { drawing } = model(at(shot));
      const robot = drawing.dots.find(({ key }) => key === "robot");
      const now = robot === undefined ? null : { place: robot.at, strength: robot.strength };
      if (before !== null && now !== null) {
        const far = Math.hypot(now.place[0] - before.place[0], now.place[1] - before.place[1]);
        // In a small step, the robot moves a little, or nobody sees it.
        expect(far * Math.min(now.strength, before.strength), `at ${shot}`).toBeLessThan(1.6);
      }
      if (now !== null) {
        const isOnWay = RUN.slice(1).some((to, i) => {
          const [a, b] = [RUN[i] ?? to, to].map(
            ([x, y]): Place => [WIDE.start[0] + x * WIDE.gap, WIDE.start[1] - y * WIDE.gap],
          ) as [Place, Place];
          const [x, y] = now.place;
          const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const beside = Math.abs((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / long;
          const along = ((b[0] - a[0]) * (x - a[0]) + (b[1] - a[1]) * (y - a[1])) / long;
          return beside < 0.001 && along > -0.001 && along < long + 0.001;
        });
        expect(isOnWay, `at ${shot}`).toBe(true);
      }
      before = now;
    }
  });

  it("does not move the words on the board, and has them only at one place", () => {
    for (const form of [0, 1] as const) {
      const places = new Map<string, string>();
      for (let shot = 0; shot <= last; shot += 1 / 40) {
        for (const { key, at: place } of formsOf(at(shot))[form].picture.labels) {
          if (key.startsWith("name ")) {
            expect(places.get(key) ?? place.join(" "), `${key} at ${shot}`).toBe(place.join(" "));
            places.set(key, place.join(" "));
          }
        }
      }
      expect(places.size).toBe(6);
    }
  });

  it("moves the edge of the set without a jump, and the line goes with it", () => {
    for (const form of [0, 1] as const) {
      let before: ReadonlyMap<string, readonly Place[]> = new Map();
      for (let shot = shotOf("into"); shot <= last; shot += 1 / 100) {
        const { picture } = formsOf(at(shot))[form];
        const now = new Map([
          ...picture.surfaces
            .filter(({ tone }) => tone === "set")
            .map(({ key, outline }) => [key, outline] as const),
          ...picture.lines.map(({ key, points }) => [key, points] as const),
        ]);
        for (const [key, places] of now) {
          // The leftmost and the lowest place of the set.
          const ends = (all: readonly Place[]) => [
            Math.min(...all.map(([x]) => x)),
            Math.max(...all.map(([, y]) => y)),
          ];
          const [a, b] = [ends(before.get(key) ?? places), ends(places)];
          a.forEach((side, i) => {
            expect(Math.abs(side - (b[i] ?? 0)), `${key} at ${shot}`).toBeLessThan(8);
          });
        }
        before = now;
      }
    }
  });

  it("has arrows that grow from their start and then get weak, and do not run back", () => {
    for (let shot = 0; shot < last; shot += 1 / 50) {
      const [now, then] = [model(at(shot)).drawing, model(at(shot + 1 / 50)).drawing];
      for (const { key, outline, strength } of now.surfaces.filter(
        ({ tone }) => tone === "robot",
      )) {
        const later = then.surfaces.find((one) => one.key === key);
        if (later !== undefined && later.strength > 0 && strength > 0) {
          const [a, b] = [outline, later.outline].map((all) => {
            const [first = [0, 0], tip = [0, 0]] = [all[0], all[(all.length - 1) / 2]];
            return Math.hypot(tip[0] - first[0], tip[1] - first[1]);
          }) as [number, number];
          expect(b, `${key} at ${shot}`).toBeGreaterThan(a - 0.01);
        }
      }
    }
  });
});

describe("the words", () => {
  it("fit into the picture", () => {
    const all = [0, 1, 2, 3].flatMap((guess) =>
      scene.steps.flatMap(({ id }) => captionsOf(scene, id, { guess })),
    );
    const own = CHOICES.map(({ set, holeX, holeY }) => captionAt({ set, holeX, holeY }));
    for (const words of new Set([...all, ...own])) {
      const [, right] = edgesOf(
        typeset("caption", CAPTION, words, "text", "title", { anchor: "start" }),
      );
      expect(right, words).toBeLessThan(88.8);
    }
  });

  const lastStep = scene.steps.at(-1);
  const captionAt = (own: Partial<FenceParams>) =>
    scene.frame((lastStep?.end ?? 0) - 1, own as Record<string, number>).caption;

  it("answer the question", () => {
    const replies = [{}, { guess: 1 }, { guess: 2 }, { guess: 3 }].map((guess) =>
      captionsOf(scene, "set", guess).find((words) => words.includes("each kind")),
    );
    expect(replies).toEqual([
      "Three: one of each kind.",
      "No, three: one of each kind.",
      "No, three: one of each kind.",
      "Right, three: one of each kind.",
    ]);
    expect(captionsOf(scene, "runs")).toContain("Ten steps: 59,049 different runs.");
  });

  it("say what the set of the person tells about the hole", () => {
    expect(captionAt({})).toBe("Click a point to move the hole.");
    for (const p of CHOICES) {
      const { set, holeX, holeY } = p;
      if (set === 0 && same([holeX, holeY], HOLE)) {
        continue;
      }
      const steps = FOUND.get(nameOf([holeX, holeY]));
      const words = captionAt({ set, holeX, holeY });
      const name = JSON.stringify(p);
      if (set === 2) {
        expect(words, name).toBe("No answer. Try another set.");
      } else if (set === 1 && steps !== undefined) {
        expect(words, name).toBe(
          `It can fall in, with ${steps} ${steps === 1 ? "step" : "steps"}.`,
        );
      } else if (set === 0 && holeX - 2 * holeY >= -1) {
        expect(words, name).toBe("No answer. Try another set.");
      } else {
        expect(steps, name).toBeUndefined();
        expect(words, name).toBe("The robot never falls in.");
      }
    }
  });
});
