import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { CAPTION, type Drawing, edgesOf, type Line, type Place, typeset } from "../../math/drawing";
import { areasOnAreas } from "../../test/area";
import { captionsOf } from "../../test/film";
import {
  boxOf,
  doubleKeys,
  isIn,
  jumpsOf,
  labelsOf,
  lettersOf,
  outsideOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { model, type PathParams, type Tone } from "./math";
import { diskAfter, type FileName, treeOf } from "./math/disk";
import { ANSWERS } from "./math/draw";
import { FILM, shotOf } from "./math/film";
import { scene } from "./scene";
import { tones } from "./symbols";

/**
 * A second way: no block is written here. A place has a new block at each change of a file at it or below it.
 * So the number of a block follows from its place and from the change that made it.
 */
const FILES: readonly FileName[] = ["sun", "sea", "list", "plan"];
const PATHS = {
  sun: "/photos/sun",
  sea: "/photos/sea",
  list: "/notes/list",
  plan: "/notes/plan",
  photos: "/photos",
  notes: "/notes",
  root: "",
} as const;
type Name = keyof typeof PATHS;
const NAMES = Object.keys(PATHS) as Name[];
const isBelow = (name: Name, other: Name) => PATHS[name].startsWith(PATHS[other]);
const deep = (name: Name) => PATHS[name].split("/").length;
/** The last change at a place or below it, up to the change `time`. 0: the start. */
const lastAt = (changes: readonly Name[], time: number, place: Name): number =>
  changes.slice(0, time).reduce((last, file, i) => (isBelow(file, place) ? i + 1 : last), 0);
const numberOf = (changes: readonly Name[], time: number, place: Name): number => {
  const last = lastAt(changes, time, place);
  return last === 0 ? NAMES.indexOf(place) + 1 : 7 + 3 * (last - 1) + 4 - deep(place);
};
const childrenOf = (place: Name): Name[] =>
  NAMES.filter((name) => name !== place && isBelow(name, place) && deep(name) === deep(place) + 1);
/** For each block, its place and the numbers in it: "9 photos: 1 8". */
function blocksBy(changes: readonly Name[]): string[] {
  const times = [0, ...changes.map((_, i) => i + 1)];
  const all = times.flatMap((time) =>
    NAMES.map((place) => {
      const names = childrenOf(place).map((name) => numberOf(changes, time, name));
      return `${numberOf(changes, time, place)} ${place}: ${names.join(" ")}`;
    }),
  );
  return inOrder([...new Set(all)]);
}
const treeBy = (changes: readonly Name[], time: number): number[] =>
  NAMES.map((place) => numberOf(changes, time, place)).sort((a, b) => a - b);
const inOrder = (texts: readonly string[]): string[] =>
  [...texts].sort((a, b) => Number.parseInt(a, 10) - Number.parseInt(b, 10));
const sorted = (numbers: readonly number[]): number[] => [...numbers].sort((a, b) => a - b);

const files = fc.array(fc.constantFrom(...FILES), { maxLength: 7 });

describe("the disk", () => {
  test.prop([files])("has the blocks and the trees of the second way", (changes) => {
    const disk = diskAfter(changes);
    expect(
      disk.blocks.map(({ number, place, names }) => `${number} ${place}: ${names.join(" ")}`),
    ).toEqual(blocksBy(changes));
    expect(disk.roots).toHaveLength(changes.length + 1);
    disk.roots.forEach((root, time) => {
      const tree = treeOf(disk, root);
      expect(new Set(tree).size).toBe(7);
      expect(sorted(tree)).toEqual(treeBy(changes, time));
    });
  });

  test.prop([files, fc.constantFrom(...FILES)])(
    "never changes a block, and a change writes one block on each level",
    (changes, file) => {
      const [before, after] = [diskAfter(changes), diskAfter([...changes, file])];
      expect(after.blocks.slice(0, before.blocks.length)).toEqual(before.blocks);
      expect(after.roots.slice(0, -1)).toEqual(before.roots);
      const fresh = after.blocks.slice(before.blocks.length);
      expect(fresh.map(({ place }) => deep(place))).toEqual([3, 2, 1]);
      for (const { number, place, names, old } of fresh) {
        // A block can name only blocks that are on the disk already.
        expect(names.every((name) => name < number)).toBe(true);
        expect(old?.place).toBe(place);
      }
    },
  );

  // The tables of the research file.
  it("has the numbers of the research file", () => {
    const disk = diskAfter(["sea", "plan", "sun"]);
    expect(disk.roots).toEqual([7, 10, 13, 16]);
    const trees = disk.roots.map((root) => treeOf(disk, root));
    const alone = trees.map((tree, i) =>
      sorted(tree.filter((number) => !trees.some((other, j) => i !== j && other.includes(number)))),
    );
    expect(alone).toEqual([[2, 5, 7], [10], [13], [14, 15, 16]]);
    const [first = [], second = []] = trees;
    expect(sorted(first.filter((number) => second.includes(number)))).toEqual([1, 3, 4, 6]);
  });
});

type Picture = Drawing<Tone>;
const minus = ([a, b]: Place, [c, d]: Place): [number, number] => [a - c, b - d];
const NOTHING: PathParams = { shot: 0, value: 0, second: 0, third: 0, look: 0 };
const TRY = { ...NOTHING, shot: shotOf("try") };
/** The two forms, with half of the width of each one. */
const formsOf = (p: PathParams) => {
  const now = model(p);
  return [
    { form: "wide", picture: now.drawing, right: 800 / 9 },
    { form: "phone", picture: now.tall, right: 40 },
  ] as const;
};
const lightOf = ({ tone }: Line<Tone>): number => (typeof tone === "object" ? tone.k : 1);
const isStart = ({ tone }: Line<Tone>): boolean =>
  typeof tone === "object" ? tone.to === "start" : tone === "start";

/** What a person sees: the blocks with their numbers and the names beside them, and which blocks a line joins. */
function seenIn(picture: Picture) {
  const boxes = picture.surfaces
    .filter(({ tone }) => tone === "block")
    .map(({ key, light, strength }) => {
      const box = boxOf(picture, key);
      const inside = picture.labels.filter((text) =>
        lettersOf(text).every((corner) => isIn(corner, box)),
      );
      expect(inside, key).toHaveLength(1);
      const [label] = inside;
      // Dark on a bright block and light on a quiet one, also while the light changes.
      expect(label?.parts[0]?.tone, key).toBe(light > 0.5 ? "dark" : "text");
      return { number: Number(label && textOf(picture, label.key)), box, light, strength };
    });
  const names = picture.labels.flatMap((text) => {
    const words = textOf(picture, text.key) as Name;
    const [[left, top], [right, bottom]] = lettersOf(text);
    return NAMES.includes(words) ? [{ words, left, top, right, bottom }] : [];
  });
  // The name of a file is below its blocks. The other names are at the left of their first block.
  const placeOf = ({ left, right, top, bottom }: (typeof boxes)[number]["box"]): Name => {
    const near = names
      .filter((name) =>
        name.top > bottom
          ? name.top - bottom < 6 && name.left < right
          : name.right < left && name.top < bottom && name.bottom > top,
      )
      .sort((a, b) => b.left - a.left);
    const [first] = near;
    if (first === undefined) {
      throw new Error("The block has no name.");
    }
    return first.words;
  };
  const startBox = picture.surfaces.some(({ key }) => key === "start")
    ? boxOf(picture, "start")
    : null;
  /** The block at an end of a line: the line begins just below a block and ends just above another one. */
  const at = ([x, y]: Place, side: "top" | "bottom"): number | "start" => {
    const isAt = (box: { left: number; right: number; top: number; bottom: number }) => {
      const way = side === "top" ? box.top - y : y - box.bottom;
      return Math.abs(x - (box.left + box.right) / 2) < 0.01 && way > 0 && way < 1;
    };
    if (startBox !== null && side === "bottom" && isAt(startBox)) {
      return "start";
    }
    const block = boxes.find(({ box }) => isAt(box));
    if (block === undefined) {
      throw new Error(`The line ends at no block: ${x}, ${y}.`);
    }
    return block.number;
  };
  const lines = picture.lines.map((line) => {
    const from = at(line.points[0] ?? [0, 0], "bottom");
    const to = at(line.points.at(-1) ?? [0, 0], "top");
    return { from, to, light: lightOf(line), line };
  });
  return { boxes, placeOf, lines };
}
/** "9 photos: 1 8" for each block, from the places of the lines. */
function blocksIn(picture: Picture): string[] {
  const { boxes, placeOf, lines } = seenIn(picture);
  return inOrder(
    boxes.map(({ number, box }) => {
      // From the left to the right, as in the block.
      const names = lines
        .filter(({ from }) => from === number)
        .sort((a, b) => (a.line.points.at(-1)?.[0] ?? 0) - (b.line.points.at(-1)?.[0] ?? 0))
        .map(({ to }) => to);
      return `${number} ${placeOf(box)}: ${names.join(" ")}`;
    }),
  );
}
const brightIn = (picture: Picture): number[] =>
  sorted(
    seenIn(picture)
      .boxes.filter(({ light }) => light === 1)
      .map(({ number }) => number),
  );
/** The root to which the line of the start goes, and if it is bright. */
function startIn(picture: Picture): { root: number; isBright: boolean } | null {
  const own = seenIn(picture).lines.filter(({ from }) => from === "start");
  expect(own.length).toBeLessThan(2);
  const [line] = own;
  if (line === undefined) {
    return null;
  }
  expect(isStart(line.line)).toBe(true);
  const { light } = picture.surfaces.find(({ key }) => key === "start") ?? { light: -1 };
  expect([0, 1]).toContain(light);
  expect(line.light).toBe(light);
  const word = picture.labels.find(({ key }) => key === "start word");
  expect(word?.parts[0]?.tone).toBe(light > 0.5 ? "dark" : "text");
  return { root: Number(line.to), isBright: light === 1 };
}
const wordsAt = (picture: Picture, key: string): string =>
  picture.labels
    .filter((label) => label.key.startsWith(key) && label.strength > 0.95)
    .map(({ parts }) => parts.map(({ text }) => text).join(""))
    .join(" ");

/** What a person can choose: two more changes, and the tree that is bright. */
const CHOICES = [0, 1, 2, 3, 4].flatMap((second) =>
  [0, 1, 2, 3, 4].flatMap((third) =>
    [0, 1, 2, 3].map((look): PathParams => ({ ...TRY, second, third, look })),
  ),
);
const changesOf = ({ second, third }: PathParams): FileName[] => [
  "sea",
  ...[second, third].flatMap((i) => FILES[i - 1] ?? []),
];
/** The place of the bright tree in the list of trees. */
const timeOf = (p: PathParams): number => {
  const newest = changesOf(p).length;
  return p.look === 0 || p.look > newest + 1 ? newest : p.look - 1;
};

describe("the picture", () => {
  it("shows the blocks of the second way with one bright tree, for each choice of the last step", () => {
    expect(CHOICES).toHaveLength(100);
    for (const p of CHOICES) {
      const [changes, time] = [changesOf(p), timeOf(p)];
      const tree = treeBy(changes, time);
      for (const { form, picture } of formsOf(p)) {
        const name = `${form} ${JSON.stringify(p)}`;
        expect(blocksIn(picture), name).toEqual(blocksBy(changes));
        expect(brightIn(picture), name).toEqual(tree);
        expect(startIn(picture), name).toEqual({
          root: numberOf(changes, changes.length, "root"),
          isBright: time === changes.length,
        });
        // The bright lines are the six lines of the bright tree, and they lie on the quiet ones.
        const { lines } = seenIn(picture);
        const own = lines.filter(({ from }) => from !== "start");
        const lit = own.filter(({ light }) => light === 1);
        expect(lit).toHaveLength(6);
        expect(
          lit.every(({ from, to }) => [from, to].every((end) => tree.includes(Number(end)))),
        ).toBe(true);
        expect(own.map(({ light }) => light)).toEqual(sorted(own.map(({ light }) => light)));
        // The caption says how many blocks are new.
        expect(wordsAt(picture, "count")).toBe("");
        const all = blocksBy(changes).length;
        expect(wordsAt(picture, "sum")).toBe(
          `${changes.length + 1} trees of 7 blocks: ${all} in all.`,
        );
        expect(wordsAt(picture, "note")).toBe(
          `${p.second * p.third > 0 ? "The picture has no room for more changes. " : ""}A click on a root shows its tree.`,
        );
      }
    }
  });

  it("has a new block at the right of the one that it replaces, and nothing old moves", () => {
    for (const p of CHOICES) {
      for (const { form, picture } of formsOf(p)) {
        const [now, first] = [seenIn(picture), formsOf(TRY).find((one) => one.form === form)];
        const story = seenIn(first?.picture ?? picture);
        for (const { number, box } of story.boxes) {
          expect(now.boxes.find((one) => one.number === number)?.box).toEqual(box);
        }
        for (const place of NAMES) {
          const row = now.boxes.filter(({ box }) => now.placeOf(box) === place);
          row.sort((a, b) => a.box.left - b.box.left);
          const numbers = row.map(({ number }) => number);
          expect(numbers).toEqual(sorted(numbers));
          expect(new Set(row.map(({ box }) => box.top)).size).toBe(1);
          for (const [i, { box }] of row.entries()) {
            expect(box.left).toBeGreaterThan(row[i - 1]?.box.right ?? -99);
          }
        }
      }
    }
  });

  it("has no line over a block or over a word", () => {
    for (const p of [...CHOICES, ...FILM.names.map((_, shot) => ({ ...NOTHING, shot }))]) {
      for (const { form, picture } of formsOf(p)) {
        const things = [
          ...picture.surfaces.map(({ key }) => ({ key, ...boxOf(picture, key) })),
          ...picture.labels.map((text) => {
            const [[left, top], [right, bottom]] = lettersOf(text);
            return { key: text.key, left, top, right, bottom };
          }),
        ];
        for (const { key, points } of picture.lines) {
          const [[x0, y0], [x1, y1]] = [points[0] ?? [0, 0], points.at(-1) ?? [0, 0]];
          for (let i = 0; i <= 40; i += 1) {
            const at: Place = [x0 + ((x1 - x0) * i) / 40, y0 + ((y1 - y0) * i) / 40];
            const over = things.filter((thing) => isIn(at, thing)).map((thing) => thing.key);
            expect(over, `${form} ${key} ${JSON.stringify(p)}`).toEqual([]);
          }
        }
      }
    }
  });

  it("has cream only for the number of new blocks", () => {
    expect(tones).toEqual({
      block: "sym-1",
      "quiet block": "quiet-1",
      start: "sym-2",
      "quiet start": "quiet-2",
      answer: "sym-3",
      text: "fg",
      dark: "dark",
      button: "region",
    });
    const shots = FILM.names.map((_, shot) => ({ ...NOTHING, shot }));
    for (const p of [...shots, ...CHOICES]) {
      const { shot } = p;
      for (const { picture } of formsOf(p)) {
        const cream = labelsOf(picture).filter(({ parts }) =>
          parts.some(({ tone }) => tone === "answer"),
        );
        // Not before the question has its answer.
        const isThere = ["levels", "still", "switch"].map(shotOf).includes(shot);
        expect(cream.map(({ key }) => key)).toEqual(isThere ? ["count"] : []);
        expect(picture.surfaces.some(({ tone }) => tone === "answer")).toBe(false);
      }
    }
  });

  it("asks with three answers, and shows only the new block of the file", () => {
    for (const { picture } of formsOf(paramsAt(askAt()))) {
      expect(picture.areas.map(({ label, set }) => [label, set])).toEqual([
        ["1 block", { value: 1 }],
        ["3 blocks", { value: 2 }],
        ["7 blocks", { value: 3 }],
      ]);
      expect(blocksIn(picture)).toEqual([...blocksBy([]), "8 sea: "]);
      expect(brightIn(picture)).toEqual([8]);
      expect(wordsAt(picture, "count")).toBe("");
    }
  });

  it("has a click for each file, each other root, and the first picture", () => {
    for (const p of CHOICES) {
      const [changes, time] = [changesOf(p), timeOf(p)];
      const isFull = p.second > 0 && p.third > 0;
      const isChanged = p.second > 0 || p.third > 0;
      const roots = [...changes, null].map((_, i) => numberOf(changes, i, "root"));
      for (const { form, picture } of formsOf(p)) {
        const name = `${form} ${JSON.stringify(p)}`;
        expect(areasOnAreas(picture.areas), name).toEqual([]);
        const clicks = picture.areas.map(({ label, set, pressed, startsAgain }) => {
          const to = { ...p, ...set };
          return {
            label,
            changes: changesOf(to),
            time: timeOf(to),
            isBack: pressed === true,
            isAgain: startsAgain === true,
          };
        });
        const plain = { isBack: false, isAgain: false };
        const [files, others] = [
          FILES.map((file, i) => ({
            ...plain,
            label: `Change ${file}`,
            // The change comes after the others, also after a link with a third change alone.
            changes: [...changes, file],
            time: changes.length + 1,
            i,
          })).map(({ i: _, ...click }) => click),
          roots
            .map((root, i) => ({
              ...plain,
              label: `Show the tree of root ${root}`,
              changes,
              time: i,
              isBack: i === time,
            }))
            .filter(({ isBack, time: to }) => !(isBack && to === changes.length)),
        ];
        expect(clicks, name).toEqual([
          ...(isFull ? [] : files),
          ...(isChanged
            ? [{ ...plain, label: "Begin again", changes: ["sea"], time: 1, isAgain: true }]
            : []),
          ...others,
        ]);
        // The button is there only with its click.
        expect(wordsAt(picture, "again"), name).toBe(isChanged ? "Begin again" : "");
        // Each area lies around its blocks and its name.
        const { boxes, placeOf } = seenIn(picture);
        for (const { label, corners } of picture.areas) {
          const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
          const area = {
            left: Math.min(...xs),
            right: Math.max(...xs),
            top: Math.min(...ys),
            bottom: Math.max(...ys),
          };
          const inside = boxes.filter(({ box }) =>
            [
              [box.left, box.top],
              [box.right, box.bottom],
            ].every((corner) => isIn(corner as unknown as Place, area)),
          );
          const [, file, root] = /^Change (.*)$|^Show the tree of root (.*)$/.exec(label) ?? [];
          const own = boxes.filter(
            ({ box, number }) => placeOf(box) === file || number === Number(root),
          );
          expect(
            inside.map(({ number }) => number),
            `${name} ${label}`,
          ).toEqual(own.map(({ number }) => number));
          const text = picture.labels.find(({ key }) => key === `name ${file}`);
          if (text !== undefined) {
            expect(lettersOf(text).every((corner) => isIn(corner, area))).toBe(true);
          }
        }
      }
    }
  });

  it("has nothing to click in the other shots and while the picture moves", () => {
    const clicks = ["ask", "try"].map(shotOf);
    for (let shot = 0; shot <= FILM.names.length - 1; shot += 0.25) {
      if (!clicks.includes(shot)) {
        for (const { picture } of formsOf({ ...NOTHING, shot })) {
          expect(picture.areas, `${shot}`).toEqual([]);
        }
      }
    }
  });

  const params: fc.Arbitrary<PathParams> = fc.record({
    shot: fc.integer({ min: 0, max: (FILM.names.length - 1) * 20 }).map((n) => n / 20),
    value: fc.nat(ANSWERS.length),
    second: fc.nat(4),
    third: fc.nat(4),
    look: fc.nat(3),
  });
  test.prop([params])("is in the frame, and no text lies on another text or on a pill", (p) => {
    // The last step comes more often, because it has the most choices.
    for (const some of [p, { ...p, shot: shotOf("try") }]) {
      for (const { form, picture, right } of formsOf(some)) {
        expect(outsideOf(picture, right), form).toEqual([]);
        expect(textsOnTexts(picture), form).toEqual([]);
        expect(doubleKeys(picture), form).toEqual([]);
        for (const { key } of picture.surfaces.filter(({ tone }) => tone === "button")) {
          const { left, right: end, top, bottom } = boxOf(picture, key);
          const over = picture.labels.filter((text) => {
            const [[x0, y0], [x1, y1]] = lettersOf(text);
            return x0 < end && x1 > left && y0 < bottom && y1 > top;
          });
          expect(
            over.map((text) => text.key),
            form,
          ).toEqual([key]);
        }
      }
    }
  });
});

const paramsAt = (t: number): PathParams => scene.frame(t, {}).params as unknown as PathParams;
const stepOf = (id: string) => {
  const found = scene.steps.find((step) => step.id === id);
  if (found === undefined) {
    throw new Error(`There is no step ${id}.`);
  }
  return found;
};
/** A moment at which the scene waits for the answer. */
function askAt(): number {
  const { start, end } = stepOf("change");
  for (let t = end; t > start; t -= 0.05) {
    if (paramsAt(t).shot === shotOf("ask")) {
      return t - 0.2;
    }
  }
  throw new Error("The scene has no question.");
}

describe("the film", () => {
  it("has no jump: no part comes or goes at once", () => {
    for (const form of ["drawing", "tall"] as const) {
      const at = (part: number) => model(paramsAt(part * 4))[form];
      expect(jumpsOf(at, scene.duration / 4, "lines too")).toEqual([]);
    }
  });

  it("moves each block and each line without a jump, and a line begins just below its block", () => {
    const placesOf = (picture: Picture) =>
      new Map([
        ...picture.surfaces
          .filter(({ key }) => key.startsWith("block") || key === "start")
          .map(({ key }) => {
            const { left, top, right, bottom } = boxOf(picture, key);
            const corners: readonly Place[] = [
              [left, top],
              [right, bottom],
            ];
            return [key, corners] as const;
          }),
        ...picture.lines.map(({ key, points }) => [key, points] as const),
      ]);
    for (const form of ["drawing", "tall"] as const) {
      let before = new Map<string, readonly Place[]>();
      const lightsAt = (shot: number) =>
        new Map(model({ ...NOTHING, shot })[form].surfaces.map(({ key, light }) => [key, light]));
      const rests = FILM.names.map((_, shot) => lightsAt(shot));
      for (let shot = 0; shot < FILM.names.length; shot += 0.01) {
        const picture = model({ ...NOTHING, shot })[form];
        const now = placesOf(picture);
        // The two texts at the same place are never there together.
        const texts = picture.labels.filter(({ key }) => key === "count" || key === "sum");
        expect(texts.length, `${shot}`).toBeLessThan(2);
        // A block shows no number but its own.
        for (const { key } of picture.labels.filter((one) => one.key.startsWith("number "))) {
          expect(`number ${textOf(picture, key)}`).toBe(key);
        }
        // A block does not get dark on its way from one light to the other.
        const [low, high] = [rests[Math.floor(shot)], rests[Math.ceil(shot)] ?? rests.at(-1)];
        for (const { key, light } of picture.surfaces) {
          const ends = [low, high].flatMap((lights) => lights?.get(key) ?? []);
          if (ends.length === 2) {
            expect(light).toBeGreaterThanOrEqual(Math.min(...ends) - 1e-9);
            expect(light).toBeLessThanOrEqual(Math.max(...ends) + 1e-9);
          }
        }
        for (const [key, places] of now) {
          const was = before.get(key);
          for (const [i, [x, y]] of places.entries()) {
            const [x0, y0] = was?.[i] ?? [x, y];
            expect(Math.hypot(x - x0, y - y0), `${form} ${key} ${shot}`).toBeLessThan(2);
          }
          const [, number] = /^(?:line (\d+) \d|start line)$/.exec(key) ?? [null, null];
          const [begin, end] = places;
          if (number !== null && begin !== undefined && end !== undefined) {
            const own = boxOf(picture, number === undefined ? "start" : `block ${number}`);
            expect(begin[0]).toBeCloseTo((own.left + own.right) / 2, 9);
            expect(begin[1] - own.bottom).toBeGreaterThan(0);
            expect(begin[1] - own.bottom).toBeLessThan(1);
            // It is short when it comes.
            const isNew = was === undefined && shot > 0;
            expect(!isNew || Math.hypot(...minus(begin, end)) < 3, `${form} ${key}`).toBe(true);
          }
        }
        before = now;
      }
    }
  });

  it("writes the new blocks in their order, and no old block changes or moves", () => {
    for (const form of ["drawing", "tall"] as const) {
      const at = (shot: number) => model({ ...NOTHING, shot })[form];
      const [before, after] = [at(shotOf("start")), at(shotOf("levels"))];
      const still = (picture: Picture, key: string) => ({
        surface: picture.surfaces
          .filter((one) => one.key === key)
          .map(({ outline, strength }) => ({ outline, strength })),
        line: picture.lines
          .filter((one) => one.key.startsWith(`${key.replace("block", "line")} `))
          .map((one) => ({ key: one.key, points: one.points }))
          .sort((a, b) => (a.key < b.key ? -1 : 1)),
      });
      const middle = (picture: Picture, number: number): number => {
        const { left, right } = boxOf(picture, `block ${number}`);
        return (left + right) / 2;
      };
      const fresh: number[] = [];
      for (let shot = shotOf("start"); shot <= shotOf("try"); shot += 0.02) {
        const picture = at(shot);
        for (const number of [1, 2, 3, 4, 5, 6, 7]) {
          expect(still(picture, `block ${number}`)).toEqual(still(before, `block ${number}`));
        }
        // The start stays at its place. It is the only block that is overwritten.
        expect(boxOf(picture, "start")).toEqual(boxOf(before, "start"));
        for (const number of [8, 9, 10]) {
          const own = picture.surfaces.find(({ key }) => key === `block ${number}`);
          if (own === undefined) {
            continue;
          }
          // It is on its way from the old block to its own place.
          const old = { 8: 2, 9: 5, 10: 7 }[number] ?? 0;
          const x = middle(picture, number);
          expect(x).toBeGreaterThanOrEqual(middle(before, old));
          expect(x).toBeLessThanOrEqual(middle(after, number) + 1e-9);
          const way = (x - middle(before, old)) / (middle(after, number) - middle(before, old));
          // Its lines are on their way to the blocks that they name at the end, and to no other block.
          for (const { key, points } of picture.lines) {
            if (key.startsWith(`line ${number} `)) {
              const [[x0, y0], [x1, y1]] = [points[0] ?? [0, 0], points.at(-1) ?? [0, 0]];
              const [x2, y2] = after.lines.find((one) => one.key === key)?.points.at(-1) ?? [0, 0];
              const part = (y1 - y0) / (y2 - y0);
              expect(part).toBeLessThan(1 + 1e-9);
              expect(x1).toBeCloseTo(x0 + (x2 - x0) * part, 6);
              expect(way).toBeGreaterThan(0.5);
            }
          }
          // It is a full block as soon as a part of it shows.
          expect(way < 0.25 || own.strength === 1).toBe(true);
          if (own.strength > 0 && !fresh.includes(number)) {
            fresh.push(number);
          }
          // It comes out from below the old block.
          const order = (key: string) => picture.surfaces.findIndex((one) => one.key === key);
          expect(order(`block ${number}`)).toBeLessThan(order(`block ${old}`));
        }
        // The start goes to the new root only after all new blocks are there.
        const line = picture.lines.find(({ key }) => key === "start line");
        const end = line?.points.at(-1)?.[0] ?? 0;
        // Between the two roots, it goes from the one to the other.
        expect(end).toBeGreaterThan(middle(before, 7) - 1e-9);
        expect(end).toBeLessThan(middle(after, 10) + 1e-9);
        if (Math.abs(end - middle(before, 7)) > 1e-9) {
          expect(fresh).toEqual([8, 9, 10]);
          expect(middle(picture, 10)).toBe(middle(after, 10));
        }
      }
      expect(fresh).toEqual([8, 9, 10]);
    }
  });

  it("shows what the caption says, at each moment of rest", () => {
    const seen: Record<string, string[]> = {};
    for (let t = 0.05; t < scene.duration; t += 0.1) {
      const p = paramsAt(t);
      const { caption } = scene.frame(t, {});
      seen[caption] ??= [];
      if (Number.isInteger(p.shot)) {
        const [first, second] = formsOf(p).map(({ picture }) => {
          for (const { key, strength } of [
            ...picture.labels,
            ...picture.surfaces,
            ...picture.lines,
          ]) {
            expect(strength, `${caption} ${key}`).toBe(1);
          }
          const start = startIn(picture);
          // Each block has its name and its lines, and no name is there before its block.
          const own = blocksIn(picture);
          expect(own, caption).toEqual(blocksBy(["sea"]).slice(0, own.length));
          const names = NAMES.filter((name) => wordsAt(picture, `name ${name}`) !== "");
          expect(own.every((words) => names.some((name) => words.includes(` ${name}:`)))).toBe(
            true,
          );
          expect(names.every((name) => own.some((words) => words.includes(` ${name}:`)))).toBe(
            true,
          );
          return [
            `${seenIn(picture).boxes.length} blocks`,
            `bright ${brightIn(picture).join(" ")}`,
            start === null ? "" : `start ${start.root}${start.isBright ? "!" : ""}`,
            wordsAt(picture, "count"),
            wordsAt(picture, "sum"),
            wordsAt(picture, "note "),
          ]
            .filter((part) => part !== "")
            .join(" | ");
        });
        expect(second).toBe(first);
        if (first !== undefined && seen[caption].at(-1) !== first) {
          seen[caption].push(first);
        }
      }
    }
    const [old, fresh] = [treeBy(["sea"], 0), treeBy(["sea"], 1)].map((tree) => tree.join(" "));
    const both = treeBy(["sea"], 0).filter((number) => treeBy(["sea"], 1).includes(number));
    expect(both).toHaveLength(4);
    const alone = treeBy(["sea"], 0).filter((number) => !both.includes(number));
    const count = "3 new blocks";
    const sum = "2 trees of 7 blocks: 10 in all.";
    expect(seen).toEqual({
      "Here, each file is one block.": [
        "4 blocks | bright 1 2 3 4 | The number of a block says where it is on the disk.",
      ],
      "A folder points to its files.": [
        "6 blocks | bright 1 2 3 4 5 6 | Block 5 has the numbers 1 and 2 in it. A line in the picture is such a number.",
      ],
      "The root points to the two folders.": ["7 blocks | bright 5 6 7"],
      "The start points to the root.": [
        "7 blocks | bright 7 | start 7! | The start is always at the same place. The file system begins there.",
      ],
      "Sea changes. Its old block stays.": [
        "8 blocks | bright 2 8 | start 7 | If a write over block 2 fails, sea can break. So the new sea goes to a free place.",
      ],
      "Block 8 is new. How many in all?": ["8 blocks | bright 8 | start 7"],
      "Three. Nothing points to 8 yet.": ["8 blocks | bright 8 | start 7"],
      "So photos needs a new block: 9.": ["9 blocks | bright 1 8 9 | start 7"],
      "It points to 8, not to 2.": [
        "9 blocks | bright 1 8 9 | start 7 | Block 5 itself must not change: root 7 still points to it.",
      ],
      "The same for the root: block 10.": ["10 blocks | bright 6 9 10 | start 7"],
      "One new block on each level.": [
        `10 blocks | bright 8 9 10 | start 7 | ${count} | If each block has room for 1,024 numbers, this is true for a million files, too.`,
      ],
      "The start still points to 7.": [
        `10 blocks | bright ${old} | start 7! | ${count} | If the power fails at any moment before the last write, the old tree is still whole.`,
      ],
      "One more write: it points to 10.": [
        `10 blocks | bright ${fresh} | start 10! | ${count} | Only the start is overwritten. Real systems can keep two starts, in case this write fails.`,
      ],
      "Four blocks are in both trees.": [
        `10 blocks | bright ${both.join(" ")} | start 10 | ${sum}`,
      ],
      "And root 7 still has the old sea.": [
        `10 blocks | bright ${old} | start 10 | ${sum} | If a system keeps the number 7, it can go back. Git and the file system WAFL do this.`,
      ],
      "Without root 7, these are free.": [
        `10 blocks | bright ${alone.join(" ")} | start 10 | ${sum} | The other four blocks are in the new tree, so they must stay.`,
      ],
      "Click a file to change it.": [
        `10 blocks | bright ${fresh} | start 10! | ${sum} | A click on a root shows its tree.`,
      ],
    });
  });

  it("replies to each answer", () => {
    const reply = (value: number) => captionsOf(scene, "change", { value })[2];
    expect([1, 2, 3].map(reply)).toEqual([
      "No, three. Nothing points to 8.",
      "Right, three. Nothing points to 8.",
      "No, three: the others can stay.",
    ]);
  });

  it("waits with the choices until the picture of the last step stands still", () => {
    const { start } = stepOf("try");
    for (let t = start; paramsAt(t).shot < shotOf("try"); t += 0.1) {
      const chosen = scene.frame(t, { second: 4, third: 1, look: 1 });
      expect(chosen.caption).toBe("Click a file to change it.");
      expect(chosen.params).toEqual(paramsAt(t));
    }
  });

  it("says what each choice of a person does", () => {
    const { start, end } = stepOf("try");
    for (const p of CHOICES) {
      const { second, third, look } = p;
      const { caption } = scene.frame((start + end) / 2, { second, third, look });
      const line = typeset("caption", CAPTION, caption, "text", "title", { anchor: "start" });
      expect(edgesOf(line)[1], caption).toBeLessThan(800 / 9);
      const [changes, time] = [changesOf(p), timeOf(p)];
      const last = changes.length;
      if (time < last) {
        // The first change after a tree is the one that this tree does not have.
        const root = numberOf(changes, time, "root");
        expect(caption).toBe(`Root ${root} still has the old ${changes[time]}.`);
      } else if (last === 1) {
        expect(caption).toBe("Click a file to change it.");
      } else {
        const tree = treeBy(changes, last);
        const [a, b, c] = tree.filter((number) => !treeBy(changes, last - 1).includes(number));
        expect(caption).toBe(`Three new blocks: ${a}, ${b} and ${c}.`);
      }
    }
  });
});
