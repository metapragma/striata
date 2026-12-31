import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Drawing, type Label, wordsOf } from "../../math/drawing";
import { expectClose } from "../../test/approx";
import { between } from "../../test/arbitraries";
import { boxOf, doubleKeys, labelsOf, outsideOf, textOf } from "../../test/picture";
import { CHOICES, ENDS, type JumpParams, model, shotOf, type Tone } from "./math";
import { BLOCKS, CUTS, type Cuts, piecesAfter } from "./math/file";
import { FILM } from "./math/film";
import { scene } from "./scene";

/** The times of the scene, written one more time: a jump and a block of each device, in milliseconds. */
const TIMES = [
  [4, 0.1],
  [0.09, 0.01],
  [0.0001, 0.0004],
] as const;

const cutsAt = (all: readonly boolean[]) =>
  Object.fromEntries(CUTS.map((cut, i) => [cut, all[i] ? 1 : 0])) as Cuts;
const START: JumpParams = {
  ...cutsAt([]),
  shot: 0,
  row: 0,
  apart: 0,
  guess: 0,
  device: 0,
};
const READ: JumpParams = { ...START, row: ENDS.row, apart: ENDS.apart };
const TRY: JumpParams = { ...READ, shot: shotOf("try") };
const at = (shot: string): JumpParams => ({ ...READ, shot: shotOf(shot) });

type Picture = Drawing<Tone>;
const formsOf = (p: JumpParams): readonly Picture[] => [model(p).drawing, model(p).tall];
const shown = (picture: Picture): readonly Label<Tone>[] =>
  labelsOf(picture).filter(({ strength }) => strength > 0.02);

/** For each place between two blocks: is it cut? */
const places = fc.array(fc.boolean(), { minLength: BLOCKS - 1, maxLength: BLOCKS - 1 });
const device = fc.nat(CHOICES.length - 1);
/** The moments of the scene. The disk reads only while the film waits. */
const params: fc.Arbitrary<JumpParams> = fc.oneof(
  between(0, ENDS.row).map((row) => ({ ...START, shot: shotOf("goes"), row })),
  between(0, shotOf("runs")).map((shot) => ({ ...READ, shot, apart: 0 })),
  between(0, ENDS.apart).map((apart) => ({ ...READ, shot: shotOf("runs"), apart })),
  between(shotOf("runs"), FILM.names.length - 1).map((shot) => ({ ...READ, shot })),
  fc
    .record({ places, device })
    .map(({ places: all, device: own }) => ({ ...TRY, ...cutsAt(all), device: own })),
);

/** The arcs of the picture, one for each jump. */
const arcsIn = ({ lines }: Picture) => lines.filter(({ key }) => key.startsWith("jump"));

describe("the file", () => {
  test.prop([places])("has one more piece than cuts, and always twenty blocks", (all) => {
    const pieces = piecesAfter(cutsAt(all));
    expect(pieces).toHaveLength(all.filter(Boolean).length + 1);
    expect(pieces.reduce((sum, own) => sum + own, 0)).toBe(BLOCKS);
    expect(Math.min(...pieces)).toBeGreaterThan(0);
  });
});

describe("the disk", () => {
  it("jumps one time for one piece, and twenty times for twenty pieces", () => {
    for (const picture of formsOf(at("row"))) {
      expect(arcsIn(picture)).toHaveLength(1);
    }
    for (const picture of formsOf(at("82"))) {
      expect(arcsIn(picture)).toHaveLength(BLOCKS);
    }
  });

  test.prop([between(0, ENDS.apart)])("has read a block when its time is over", (apart) => {
    for (const picture of formsOf({ ...READ, shot: shotOf("runs"), apart })) {
      for (let i = 0; i < BLOCKS; i++) {
        const own = picture.surfaces.find(({ key }) => key === `block ${i + 1}`);
        expect(own?.light).toBe(apart >= (i + 1) * 4.1 - 1e-9 ? 1 : 0);
      }
      const jumps = Math.min(BLOCKS, Math.ceil(apart / 4.1));
      expect(arcsIn(picture).length).toBeLessThanOrEqual(jumps);
      expect(arcsIn(picture).length).toBeGreaterThanOrEqual(Math.floor(apart / 4.1));
    }
  });

  test.prop([params])("has all blocks of the file on it", (p) => {
    for (const picture of formsOf(p)) {
      if (picture.surfaces.some(({ key }) => key === "disk")) {
        const disk = boxOf(picture, "disk");
        const [first, last] = [boxOf(picture, "block 1"), boxOf(picture, `block ${BLOCKS}`)];
        expect(first.left).toBeGreaterThan(disk.left);
        expect(last.right).toBeLessThan(disk.right);
      }
    }
  });

  test.prop([between(0.01, ENDS.row - 0.01)])("has its head where it jumps or reads", (row) => {
    for (const picture of formsOf({ ...START, shot: shotOf("goes"), row })) {
      const [x, y] = picture.dots[0]?.at ?? [0, 0];
      const middleOf = (i: number) => {
        const { left, right } = boxOf(picture, `block ${i}`);
        return (left + right) / 2;
      };
      const [arc, ...others] = arcsIn(picture);
      expect(others).toEqual([]);
      const start = arc?.points[0] ?? [0, 0];
      if (row < 4) {
        // The way is half of an ellipse, from the start to the first block.
        const turn = Math.PI * (row / 4);
        const right = start[0] + ((1 - Math.cos(turn)) / 2) * (middleOf(1) - start[0]);
        expectClose(x + 100, right + 100);
        const height = Math.max(...(arc?.points ?? []).map(([, up]) => start[1] - up));
        expect(start[1] - y).toBeLessThanOrEqual(height + 1e-9);
        expect(start[1] - y).toBeGreaterThan(0);
      } else {
        expectClose(x + 100, middleOf(Math.max(Math.floor((row - 4) / 0.1 + 1e-6), 1)) + 100);
        expectClose(y + 100, start[1] + 100);
      }
    }
  });

  it("has no head when it does not read", () => {
    for (const shot of ["row", "82", "sorted", "40", "try"]) {
      expect(formsOf(at(shot)).map(({ dots }) => dots)).toEqual([[], []]);
    }
  });

  test.prop([places])("has a space and an arc at each cut, and nowhere else", (all) => {
    for (const picture of formsOf({ ...TRY, ...cutsAt(all) })) {
      const spaces = CUTS.map((_, i) => {
        const [one, next] = [`block ${i + 1}`, `block ${i + 2}`].map((key) => boxOf(picture, key));
        return (next?.left ?? 0) - (one?.right ?? 0) > 1;
      });
      expect(spaces).toEqual(all);
      expect(arcsIn(picture).map(({ key }) => key)).toEqual([
        "jump 1",
        ...all.flatMap((cut, i) => (cut ? [`jump ${i + 2}`] : [])),
      ]);
    }
  });
});

describe("the time", () => {
  it("is 6 ms in one piece and 82 ms in twenty pieces, and the reading is 2 ms in both", () => {
    const { inOne, inTwenty, allBlocks, jump, block, ratio, ssdRatio } = model(START);
    expect([inOne, inTwenty, allBlocks]).toEqual(["6 ms", "82 ms", "2 ms"]);
    expect([jump, block, ratio, ssdRatio]).toEqual(["4 ms", "0.1 ms", 40, 9]);
    for (const picture of formsOf(at("reading"))) {
      expect(textOf(picture, "row time")).toBe("6 ms");
      expect(textOf(picture, "apart time")).toBe("82 ms");
      expect(textOf(picture, "row blocks")).toBe(textOf(picture, "apart blocks"));
    }
  });

  it("has the blocks between the jumps, and later all of them at the end of the bar", () => {
    const blocksIn = (picture: Picture, bar: string) =>
      picture.surfaces.filter(({ key }) => key.startsWith(`${bar} blocks`));
    for (const picture of formsOf(at("82"))) {
      expect(blocksIn(picture, "apart")).toHaveLength(BLOCKS);
    }
    for (const picture of formsOf(at("sorted"))) {
      for (const bar of ["row", "apart"]) {
        const [blocks, ...others] = blocksIn(picture, bar);
        expect(others).toEqual([]);
        const end = Math.max(...(blocks?.outline ?? []).map(([x]) => x));
        expectClose(end + 100, boxOf(picture, `${bar} jumps`).right + 100);
      }
    }
  });

  it.each([
    ["82", 1, 1],
    ["reading", 0, 1],
    ["jumps", 1, 0],
  ])("has the light on its subject in the shot %s", (shot, jumps, blocks) => {
    for (const { surfaces } of formsOf(at(shot))) {
      const lightsOf = (start: string) => [
        ...new Set(surfaces.filter(({ key }) => key.startsWith(start)).map(({ light }) => light)),
      ];
      expect(lightsOf("apart jumps")).toEqual([jumps]);
      expect(lightsOf("apart blocks")).toEqual([blocks]);
      expect(lightsOf("block ")).toEqual([blocks]);
    }
  });

  it.each([
    ["40", 40, "160 ms", 1 / 2],
    ["360", 360, "800 ms", 1 / 10],
    ["3960", 3960, "8 s", 1 / 100],
  ])(
    "with pieces of %s blocks: the jumps are the same, and a smaller part",
    (shot, n, all, part) => {
      for (const picture of formsOf(at(shot))) {
        expect(textOf(picture, "many name")).toBe(
          `20 pieces of ${n.toLocaleString("en-US")} blocks`,
        );
        expect(textOf(picture, "many time")).toBe(all);
        expect(textOf(picture, "many jumps")).toBe("20 jumps: 80 ms");
        const blocks = picture.surfaces.filter(({ key }) => key.startsWith("many blocks"));
        const width = blocks.reduce((sum, { outline }) => {
          const xs = outline.map(([x]) => x);
          return sum + Math.max(...xs) - Math.min(...xs);
        }, 0);
        const whole = boxOf(picture, "many jumps");
        expectClose(1 - width / (whole.right - whole.left), part, 1e-6);
      }
    },
  );

  test.prop([places, device])(
    "of the person is a jump for each piece and the blocks",
    (all, own) => {
      const [jump, block] = TIMES[own] ?? [0, 0];
      const pieces = all.filter(Boolean).length + 1;
      const right = pieces * jump + BLOCKS * block;
      const m = model({ ...TRY, ...cutsAt(all), device: own });
      expect(m.pieces).toBe(pieces);
      for (const picture of [m.drawing, m.tall]) {
        const words = `${textOf(picture, "answer")} ${textOf(picture, "answer unit")}`;
        expect(words).toMatch(/^[\d.]+ ms$/);
        expect(Math.abs(Number.parseFloat(words) / right - 1)).toBeLessThan(0.051);
        expect(textOf(picture, "own name")).toBe(`${pieces} ${pieces === 1 ? "piece" : "pieces"}`);
        // The width of the picture is the time for twenty pieces.
        const { left, right: end } = boxOf(picture, "own jumps");
        const [first, last] = [boxOf(picture, "disk").left, boxOf(picture, "disk").right];
        expectClose((end - left) / (last - first), right / (BLOCKS * (jump + block)), 1e-6);
      }
    },
  );

  it.each([
    ["row", 1],
    ["apart", 10],
  ] as const)("of the film is in proportion to the time of the disk: %s", (name, right) => {
    const every = 0.05;
    const values = Array.from(
      { length: Math.floor(scene.duration / every) },
      (_, i) => scene.frame(i * every, {}).params[name] ?? 0,
    );
    // Milliseconds of the disk for a second of the film.
    const speeds = values
      .slice(1)
      .map((value, i) => (value - (values[i] ?? 0)) / every)
      .filter((speed) => speed > 1e-6);
    // At a start and at an end, the disk reads only for a part of the time between two values.
    const whole = speeds.filter((speed) => Math.abs(speed - right) < 1e-6);
    expect(speeds.length - whole.length).toBeLessThanOrEqual(4);
    expect(whole.length).toBeGreaterThan(50);
    expect(Math.max(...speeds)).toBeLessThan(right + 1e-6);
  });
});

describe("the short text", () => {
  const noteAt = (p: JumpParams) =>
    formsOf(p).map((picture) =>
      shown(picture)
        .filter(({ key }) => key.startsWith("note"))
        .map(wordsOf)
        .join(" "),
    );
  const both = (words: string) => [words, words];

  it.each([
    ["file", ""],
    ["goes", "The film is 1000 times slower than the disk."],
    ["wait", "Millions of other blocks lie between two pieces."],
    ["runs", "The film is now 100 times slower than the disk."],
    ["jumps", "The arm must move, and the disk must turn. 4 ms is the average of a fast disk."],
    ["40", "A block has 4 KB, so a piece of 40 blocks has 160 KB."],
    ["3960", "A piece now has 16 MB."],
    ["devices", "Nothing moves in an SSD. Here, a jump is only a wait."],
    ["ssd", "Each bar has its own scale now."],
    ["together", "With many requests at once, the waits overlap. Each bar has its own scale now."],
    ["memory", "Each bar has its own scale now."],
  ])("of the shot %s is: %s", (shot, words) => {
    expect(noteAt(at(shot))).toEqual(both(words));
  });

  it("is about the device that the person has selected", () => {
    const texts = CHOICES.map((_, own) => noteAt({ ...TRY, device: own }));
    expect(texts).toEqual([
      both("On this disk, a jump costs as much as 40 blocks. On a modern disk, it is hundreds."),
      both(
        "On this SSD, a jump costs as much as 9 blocks. With many requests at once, it is much less.",
      ),
      both("In memory, a jump costs less than a block. For whole blocks, the place counts little."),
    ]);
  });
});

describe("a click", () => {
  test.prop([places])("has a place between each two blocks", (all) => {
    for (const picture of formsOf({ ...TRY, ...cutsAt(all) })) {
      expect(picture.areas).toHaveLength(CUTS.length);
      for (const [i, { corners, pressed, set }] of picture.areas.entries()) {
        // A second click takes the cut away again.
        expect(pressed).toBe(all[i]);
        expect(set).toEqual({ [CUTS[i] ?? ""]: all[i] ? 0 : 1 });
        const xs = corners.map(([x]) => x);
        const [one, next] = [`block ${i + 1}`, `block ${i + 2}`].map((key) => boxOf(picture, key));
        const middle = (Math.min(...xs) + Math.max(...xs)) / 2;
        expect(middle).toBeGreaterThan((one?.right ?? 0) - 1e-9);
        expect(middle).toBeLessThan((next?.left ?? 0) + 1e-9);
      }
    }
  });

  it("has a place only in the last step", () => {
    for (let shot = 0; shot < shotOf("try"); shot += 0.25) {
      for (const { areas } of formsOf({ ...READ, shot })) {
        expect(areas).toEqual([]);
      }
    }
  });
});

describe("the picture", () => {
  test.prop([params])("stays inside of its edges in both forms", (p) => {
    const { drawing, tall } = model(p);
    expect(outsideOf(drawing, 800 / 9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
  });

  test.prop([params])("says the same in both forms", (p) => {
    const [wide, tall] = formsOf(p).map((picture) =>
      shown(picture)
        // The blocks of the small form have no numbers, and its long texts have two lines.
        .filter(({ key }) => !key.startsWith("block"))
        .map(wordsOf)
        .join(" "),
    );
    expect(tall).toBe(wide);
  });

  test.prop([params])("has one name for each part, and only the time is cream", (p) => {
    for (const picture of formsOf(p)) {
      expect(doubleKeys(picture)).toEqual([]);
      const { labels, ...others } = picture;
      const cream = labels.filter(({ parts }) =>
        parts.some(({ tone }) => JSON.stringify(tone).includes('"answer"')),
      );
      for (const { key } of cream) {
        expect(["apart time", "answer"]).toContain(key);
      }
      expect(JSON.stringify(others)).not.toContain('"answer"');
    }
  });

  it("has no sudden change of the light on its way to twenty pieces", () => {
    let before: number | null = null;
    for (let shot = shotOf("row"); shot <= shotOf("cut"); shot += 0.01) {
      const { drawing } = model({ ...READ, apart: 0, shot });
      const light = drawing.surfaces.find(({ key }) => key === "block 1")?.light ?? 0;
      expect(Math.abs(light - (before ?? 1))).toBeLessThan(0.05);
      before = light;
    }
    expect(before).toBeLessThan(0.01);
  });

  test.prop([params, params])("depends only on the parameters", (p, other) => {
    const before = JSON.stringify(model(p));
    model(other);
    expect(JSON.stringify(model({ ...p }))).toBe(before);
  });
});

describe("the captions", () => {
  it("ask first: the time is cream only when it is the answer", () => {
    const toneOf = (shot: string) =>
      formsOf(at(shot)).map(({ labels }) =>
        JSON.stringify(labels.find(({ key }) => key === "apart time")?.parts[0]?.tone),
      );
    expect(toneOf("runs")).toEqual(
      [0, 0].map((k) => JSON.stringify({ from: "text", to: "answer", k })),
    );
    expect(toneOf("82")).toEqual(
      [1, 1].map((k) => JSON.stringify({ from: "text", to: "answer", k })),
    );
  });

  it("answer the person", () => {
    const step = scene.steps.findIndex(({ id }) => id === "apart");
    const end = (scene.steps[step]?.end ?? 0) - 0.01;
    expect(scene.frame(end, {}).caption).toBe("It takes 82 ms.");
    expect(scene.frame(end, { guess: 30 }).caption).toBe("You said 30 ms. It takes 82 ms.");
  });

  it("say how many jumps the pieces of the person need", () => {
    const end = scene.duration - 0.01;
    expect(scene.frame(end, {}).caption).toBe("Cut the file between two blocks.");
    expect(scene.frame(end, { cut1: 1, cut3: 1 }).caption).toBe("3 pieces need 3 jumps.");
  });
});
