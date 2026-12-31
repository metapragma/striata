import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Drawing, edgesOf, type Label, wordsOf } from "../../math/drawing";
import { expectClose } from "../../test/approx";
import { between } from "../../test/arbitraries";
import { captionsOf, restsOf } from "../../test/film";
import {
  boxOf,
  doubleKeys,
  jumpsOf,
  labelsOf,
  lettersOf,
  outsideOf,
  strengthOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { type BufferParams, model, OWN, shotOf, type Tone } from "./math";
import {
  BLOCKS,
  countOf,
  LIST_IDS,
  LISTS,
  RULES,
  type Rule,
  readsOf,
  type Setting,
  staysOf,
  USES,
} from "./math/buffer";
import { COUNTED, COUNTED_IDS, FILM } from "./math/film";
import { scene } from "./scene";

const START: BufferParams = { shot: 0, guess: 0, ...OWN };
const at = (shot: string): BufferParams => ({ ...START, shot: shotOf(shot) });
type Picture = Drawing<Tone>;
const formsOf = (p: BufferParams): readonly Picture[] => [model(p).drawing, model(p).tall];
const shown = (picture: Picture): readonly Label<Tone>[] =>
  labelsOf(picture).filter(({ strength }) => (strength ?? 1) > 0.02);
const wordsIn = (picture: Picture, key: RegExp): readonly string[] =>
  shown(picture)
    .filter((text) => key.test(text.key))
    .map(wordsOf);
/** The number of the reads and its unit. */
const countIn = (picture: Picture): string => wordsIn(picture, /count$|unit$/).join(" ");

const SETTINGS: readonly Setting[] = LIST_IDS.flatMap((list) =>
  RULES.flatMap((rule) => BLOCKS.map((places) => ({ list, rule, places }))),
);
const ofPerson = ({ list, rule, places }: Setting): BufferParams => ({
  ...at("try"),
  list: LIST_IDS.indexOf(list),
  rule: RULES.indexOf(rule),
  places,
});
const film = between(0, shotOf("try")).map((shot) => ({ ...START, shot }));
const params: fc.Arbitrary<BufferParams> = fc.oneof(
  film,
  fc.constantFrom(...SETTINGS).map(ofPerson),
);

/** The memory after each use, from the words of each rule. A second way, without the stays. */
function memoryOf({ list, rule, places }: Setting): readonly (readonly number[])[] {
  const uses: readonly number[] = LISTS[list];
  /** The blocks in the order in which they came. */
  let memory: readonly number[] = [];
  return uses.map((block, i) => {
    const goes = (): number | undefined => {
      const [before, after] = [uses.slice(0, i), uses.slice(i)];
      const ways: Readonly<Record<Rule, () => number | undefined>> = {
        // The first one of the blocks when each block has only its last use.
        LRU: () => before.find((one, k) => memory.includes(one) && !before.includes(one, k + 1)),
        // The block of the use just before this one.
        MRU: () => before.at(-1),
        FIFO: () => memory[0],
        // A block that has no next use, or the last one when each block has only its next use.
        best: () => {
          const old = [...memory].sort((a, b) => before.lastIndexOf(a) - before.lastIndexOf(b));
          const never = old.find((one) => !after.includes(one));
          return never ?? old.sort((a, b) => after.indexOf(b) - after.indexOf(a))[0];
        },
      };
      return ways[rule]();
    };
    if (!memory.includes(block)) {
      const out = memory.length === places ? goes() : undefined;
      memory = [...memory.filter((one) => one !== out), block];
    }
    return memory;
  });
}
const readsByHand = (setting: Setting): readonly number[] => {
  const memory = memoryOf(setting);
  const uses: readonly number[] = LISTS[setting.list];
  return uses.flatMap((block, i) => (memory[i - 1]?.includes(block) ? [] : [i + 1]));
};

/** The smallest number of reads of all ways to choose the block that goes. */
function fewest(uses: readonly number[], places: number): number {
  let ways = new Map<string, number>([["", 0]]);
  for (const block of uses) {
    const next = new Map<string, number>();
    const add = (memory: readonly number[], reads: number): void => {
      const key = [...memory].sort().join(" ");
      next.set(key, Math.min(reads, next.get(key) ?? Number.POSITIVE_INFINITY));
    };
    for (const [key, reads] of ways) {
      const memory = key === "" ? [] : key.split(" ").map(Number);
      if (memory.includes(block)) {
        add(memory, reads);
      } else if (memory.length < places) {
        add([...memory, block], reads + 1);
      } else {
        for (const out of memory) {
          add([...memory.filter((one) => one !== out), block], reads + 1);
        }
      }
    }
    ways = next;
  }
  return Math.min(...ways.values());
}

describe("the memory", () => {
  it("has the reads and the blocks of the rule in its own words", () => {
    for (const setting of SETTINGS) {
      const name = JSON.stringify(setting);
      const memory = memoryOf(setting);
      const stays = staysOf(setting);
      expect(readsOf(setting), name).toEqual(readsByHand(setting));
      for (const [i, blocks] of memory.entries()) {
        const here = LISTS[setting.list].filter((_, k) => k <= i && i < k + (stays[k] ?? 0));
        expect([...here].sort(), `${name} after use ${i + 1}`).toEqual([...blocks].sort());
        expect(blocks.length).toBeLessThanOrEqual(setting.places);
      }
    }
  });

  it("has the fewest reads of all with the best rule", () => {
    for (const setting of SETTINGS.filter(({ rule }) => rule === "best")) {
      expect(countOf(setting)).toBe(fewest(LISTS[setting.list], setting.places));
    }
  });

  it("finds a block with LRU if fewer blocks than places were used since its last use", () => {
    for (const setting of SETTINGS.filter(({ rule }) => rule === "LRU")) {
      const uses: readonly number[] = LISTS[setting.list];
      const misses = uses.flatMap((block, i) => {
        const last = uses.slice(0, i).lastIndexOf(block);
        const between = new Set(uses.slice(last + 1, i)).size;
        return last >= 0 && between < setting.places ? [] : [i + 1];
      });
      expect(readsOf(setting)).toEqual(misses);
    }
  });

  it("has these reads", () => {
    const readsFor = (list: Setting["list"], rule: Rule) =>
      BLOCKS.map((places) => countOf({ list, rule, places }));
    for (const list of ["loop", "programs"] as const) {
      expect(readsFor(list, "LRU")).toEqual([18, 18, 18, 18, 18, 6]);
      expect(readsFor(list, "FIFO")).toEqual([18, 18, 18, 18, 18, 6]);
      expect(readsFor(list, "MRU")).toEqual([18, 15, 12, 10, 8, 6]);
      expect(readsFor(list, "best")).toEqual([18, 15, 12, 10, 8, 6]);
    }
    expect(readsFor("favourites", "LRU")).toEqual([18, 13, 11, 8, 6, 6]);
    expect(readsFor("favourites", "MRU")).toEqual([18, 17, 15, 10, 8, 6]);
    // With 4 places, FIFO has one read more than with 3 places.
    expect(readsFor("favourites", "FIFO")).toEqual([18, 14, 10, 11, 7, 6]);
    expect(readsFor("favourites", "best")).toEqual([18, 11, 7, 6, 6, 6]);
  });

  test.prop([fc.integer({ min: 2, max: 9 }), fc.integer({ min: 1, max: 9 }), fc.nat({ max: 4 })])(
    "has no hit with LRU in each loop that is larger than the memory",
    (blocks, places, more) => {
      const rounds = 2 + more;
      const uses = Array.from({ length: rounds * blocks }, (_, i) => i % blocks);
      const reads = uses.filter((block, i) => {
        const last = uses.slice(0, i).lastIndexOf(block);
        return last < 0 || new Set(uses.slice(last + 1, i)).size >= places;
      });
      expect(reads).toHaveLength(places < blocks ? rounds * blocks : blocks);
    },
  );

  it("has two programs that do not share a block, and each one has a loop of 3 blocks", () => {
    const uses: readonly number[] = LISTS.programs;
    const [one, two] = [0, 1].map((k) => uses.filter((_, i) => i % 2 === k));
    expect(one).toEqual([1, 2, 3, 1, 2, 3, 1, 2, 3]);
    expect(two).toEqual([4, 5, 6, 4, 5, 6, 4, 5, 6]);
    // One program alone is happy with 3 places.
    expect([one, two].map((list) => fewest(list ?? [], 3))).toEqual([3, 3]);
  });

  it("has favourites: the blocks 1 and 4 have more uses than all others together", () => {
    const uses: readonly number[] = LISTS.favourites;
    const often = BLOCKS.map((block) => uses.filter((one) => one === block).length);
    expect(often).toEqual([6, 3, 1, 5, 2, 1]);
  });
});

/** The sides of the part of a line that is there now. `boxOf` gives the sides of the whole line. */
const partOf = (picture: Picture, key: string) =>
  boxOf({ ...picture, surfaces: picture.surfaces.map(({ whole: _, ...rest }) => rest) }, key);

/** The blocks with a bar at the middle of a use. */
function blocksAt(picture: Picture, use: number): readonly number[] {
  const cell = boxOf(picture, `cell ${use}`);
  const x = (cell.left + cell.right) / 2;
  const names = shown(picture).filter(({ key }) => key.startsWith("block"));
  const bars = picture.surfaces
    .filter(({ key, strength }) => key.startsWith("bar") && strength > 0.99)
    .map(({ key }) => partOf(picture, key))
    .filter(({ left, right }) => left < x && x < right);
  return bars
    .map(({ top, bottom }) =>
      names.findIndex((text) => {
        const [[, upper], [, lower]] = lettersOf(text);
        return top < upper && lower < bottom;
      }),
    )
    .map((i) => i + 1)
    .sort();
}
const readCells = (picture: Picture): readonly number[] =>
  picture.surfaces
    .filter(({ key, strength }) => key.startsWith("read") && strength > 0.99)
    .map(({ key }) => Number(key.replace("read ", "")));

/** What the picture of a shot must have: a setting, and how many uses are done. */
const LOOP = COUNTED.lru;
const MOMENTS: Readonly<Record<string, readonly [setting: Setting, now: number]>> = {
  uses: [LOOP, 0],
  first: [LOOP, 1],
  five: [LOOP, 5],
  full: [LOOP, 5],
  sixth: [LOOP, 5],
  oldest: [LOOP, 5],
  gone: [LOOP, 6],
  round: [LOOP, 12],
  all: [LOOP, 18],
  back: [LOOP, 5],
  longest: [LOOP, 5],
  next: [LOOP, 5],
  steps: [LOOP, 5],
  "1 place": [{ ...LOOP, places: 1 }, 18],
  "2 places": [{ ...LOOP, places: 2 }, 18],
  "3 places": [{ ...LOOP, places: 3 }, 18],
  "4 places": [{ ...LOOP, places: 4 }, 18],
  "5 places": [{ ...LOOP, places: 5 }, 18],
  "6 places": [COUNTED.fits, 18],
  whole: [COUNTED.fits, 18],
  again: [COUNTED.mru, 5],
  needed: [COUNTED.mru, 5],
  "last used": [COUNTED.mru, 5],
  "mru round": [COUNTED.mru, 12],
  mru: [COUNTED.mru, 18],
  plan: [COUNTED.mru, 18],
  clear: [COUNTED.mru, 0],
  "other list": [COUNTED.loses, 0],
  favourites: [COUNTED.loses, 0],
  "loses round": [COUNTED.loses, 12],
  "first out": [COUNTED.loses, 13],
  "second out": [COUNTED.loses, 17],
  loses: [COUNTED.loses, 18],
  keeps: [COUNTED.keeps, 18],
  neither: [COUNTED.keeps, 18],
  future: [COUNTED.keeps, 18],
  try: [COUNTED.keeps, 18],
};

/** The picture shows this setting until this use, and nothing after it. */
function expectPicture(picture: Picture, setting: Setting, now: number, name: string): void {
  const memory = memoryOf(setting);
  const reads = readsByHand(setting).filter((use) => use <= now);
  for (let use = 1; use <= USES; use++) {
    const blocks = use <= now ? [...(memory[use - 1] ?? [])].sort() : [];
    expect(blocksAt(picture, use), `${name}, use ${use}`).toEqual(blocks);
  }
  // In a quiet line, the cell of a read is there too.
  expect(readCells(picture), name).toEqual(reads);
  const unit = `${reads.length === 1 ? "read" : "reads"} from the disk`;
  const words = now === USES ? `${unit} for ${USES} uses` : unit;
  expect(countIn(picture), name).toBe(now === 0 ? "" : `${reads.length} ${words}`);
  const { places } = setting;
  expect(textOf(picture, "places")).toBe(`memory: ${places} ${places === 1 ? "place" : "places"}`);
  const full = memory[now - 1]?.length ?? 0;
  for (const place of BLOCKS) {
    expect(strengthOf(picture, `full ${place}`), `${name}, place ${place}`).toBe(
      place <= full ? 1 : 0,
    );
  }
  const list: readonly number[] = LISTS[setting.list];
  expect(wordsIn(picture, /^use/)).toEqual(list.map(String));
}

describe("the film", () => {
  it("shows the memory of its rule at each stop", () => {
    expect(Object.keys(MOMENTS)).toEqual(FILM.names);
    for (const [name, [setting, now]] of Object.entries(MOMENTS)) {
      for (const picture of formsOf(at(name))) {
        expectPicture(picture, setting, now, name);
      }
    }
  });

  it("has a box for each place of the memory, and all boxes in the last step", () => {
    for (const [name, [{ places }]] of Object.entries(MOMENTS)) {
      for (const picture of formsOf(at(name))) {
        const boxes = picture.surfaces.filter(({ key }) => key.startsWith("place"));
        expect(boxes, name).toHaveLength(name === "try" ? BLOCKS.length : places);
        expect(boxes.every(({ strength }) => strength === 1)).toBe(true);
      }
    }
  });

  it("has these notes", () => {
    const notes: Readonly<Record<string, string>> = {
      uses: "Each line is one block. Time goes to the right.",
      first: "For example, the inner table of a join.",
      full: "A database calls these places its buffer.",
      oldest: "LRU: the least recently used block goes.",
      next: "The line ends at the next use of the block.",
      steps: "For each block, bar and line together are 6 steps.",
      whole: "5 places are not better here than 1 place.",
      needed: "Its next use is farther away than all others.",
      "last used": "MRU: the most recently used block goes.",
      "mru round": "Each time, the block used just now goes.",
      mru: "Each time, the block used just now goes.",
      plan: "The database plans the loop, so it can choose MRU.",
      favourites: "Like the root of an index, which each search reads.",
      "first out": "Block 1 was used just now, at use 12.",
      "second out": "Block 4 was used just now, at use 16.",
      keeps: "LRU throws out block 3. Nobody needs it again.",
      future: "Out goes the block with the farthest next use.",
      try: "Click a place of the memory, or change the rule.",
    };
    for (const name of FILM.names) {
      const words = notes[name];
      for (const picture of formsOf(at(name))) {
        expect(wordsIn(picture, /^note/), name).toEqual(words === undefined ? [] : [words]);
      }
    }
  });

  it("has the same picture for LRU and MRU until use 6, so the film can change the rule there", () => {
    const [lru, mru] = [LOOP, COUNTED.mru].map((setting) => memoryOf(setting).slice(0, 5));
    expect(mru).toEqual(lru);
    expect(readsOf(COUNTED.mru).slice(0, 5)).toEqual(readsOf(LOOP).slice(0, 5));
  });

  it("has true notes about the bars of the film", () => {
    // From use 1, the bar of block 1 has 5 steps at use 6, and its line has 1. Together: 6 for each block.
    for (const picture of formsOf(at("steps"))) {
      const step = boxOf(picture, "cell 2").left - boxOf(picture, "cell 1").left;
      for (const [i, { points }] of picture.lines.entries()) {
        const bar = partOf(picture, `bar ${i + 1}`);
        const end = points[1]?.[0] ?? 0;
        expect(Math.abs((end - bar.left) / step - 6)).toBeLessThan(0.15);
        // The line begins where the bar ends.
        expect(Math.abs((points[0]?.[0] ?? 0) - bar.right) / step).toBeLessThan(0.1);
      }
    }
    const readsWith = (places: number) => readsByHand({ ...LOOP, places }).length;
    expect(readsWith(5)).toBe(readsWith(1));
    // At use 6, the next use of block 5 is farther away than the one of all other blocks.
    const uses: readonly number[] = LISTS.loop;
    const ways = [1, 2, 3, 4, 5].map((block) => uses.indexOf(block, 5));
    expect(Math.max(...ways)).toBe(uses.indexOf(5, 5));
    // MRU: the block that goes is the one of the use before.
    const memory = memoryOf(COUNTED.mru);
    for (const [i, blocks] of memory.entries()) {
      const gone = (memory[i - 1] ?? []).filter((block) => !blocks.includes(block));
      expect(gone.every((block) => block === uses[i - 1])).toBe(true);
    }
    // LRU throws out block 3 of the other list, only once, and nobody uses it again.
    const kept = memoryOf(COUNTED.keeps);
    const out = kept.flatMap((blocks, i) =>
      (kept[i - 1] ?? []).filter((block) => !blocks.includes(block)).map((block) => [block, i + 1]),
    );
    expect(out).toEqual([[3, 13]]);
    expect(LISTS.favourites.lastIndexOf(3 as never)).toBe(2);
  });

  it("speaks about block 1 and block 5 at use 6", () => {
    for (const [shot, block] of [
      ["oldest", 1],
      ["longest", 1],
      ["next", 1],
      ["needed", 5],
      ["last used", 5],
    ] as const) {
      for (const picture of formsOf(at(shot))) {
        const lights = [1, 2, 3, 4, 5].map(
          (use) => picture.surfaces.find(({ key }) => key === `bar ${use}`)?.light,
        );
        for (const [i, light] of lights.entries()) {
          if (i + 1 === block) {
            expect(light, shot).toBe(1);
          } else {
            expect(light, shot).toBeLessThan(0.5);
          }
          // The name of the block and its later uses are bright too.
          const k = i + 1 === block ? 1 : 0;
          for (const key of [`block ${i + 1}`, `use ${i + 7} loop`, `use ${i + 13} loop`]) {
            const text = labelsOf(picture).find((label) => label.key === key);
            expect(text?.parts[0]?.tone, `${shot} ${key}`).toEqual({
              from: "muted",
              to: "text",
              k,
            });
          }
        }
        expect(wordsIn(picture, /^now/)).toEqual(["use 6"]);
      }
    }
    // LRU takes block 1 at use 6, and MRU takes block 5.
    expect(memoryOf(LOOP)[5]).toEqual([2, 3, 4, 5, 6]);
    expect(memoryOf(COUNTED.mru)[5]).toEqual([1, 2, 3, 4, 6]);
  });

  it("speaks about the two favourites, and then about the one that goes", () => {
    for (const [shot, bright] of [
      ["favourites", [1, 4]],
      ["first out", [1]],
      ["second out", [4]],
      ["loses", []],
    ] as const) {
      for (const picture of formsOf(at(shot))) {
        const tones = BLOCKS.map(
          (block) => labelsOf(picture).find(({ key }) => key === `block ${block}`)?.parts[0]?.tone,
        );
        expect(tones, shot).toEqual(
          BLOCKS.map((block) => ({
            from: "muted",
            to: "text",
            k: bright.some((one) => one === block) ? 1 : 0,
          })),
        );
      }
    }
  });

  it("has a line from use 6 to the next use of each block in the memory", () => {
    for (const shot of ["next", "steps", "needed", "last used"]) {
      for (const picture of formsOf(at(shot))) {
        expect(picture.lines.map(({ key }) => key)).toEqual(
          [1, 2, 3, 4, 5].map((block) => `ahead ${block}`),
        );
        const six = boxOf(picture, "cell 6");
        for (const [i, { points }] of picture.lines.entries()) {
          const next = boxOf(picture, `cell ${i + 7}`);
          const [start, end] = points as [readonly [number, number], readonly [number, number]];
          expectClose(start[0], six.left);
          expect(end[0]).toBeLessThan(next.left);
          expect(end[0]).toBeGreaterThan(next.left - 1);
          expectClose(start[1], (next.top + next.bottom) / 2);
          expect(end[1]).toBe(start[1]);
        }
      }
    }
    // A line that goes does not run back.
    for (const [from, part] of [
      ["steps", 0.2],
      ["last used", 0.2],
    ] as const) {
      const [before, after] = [0, part].map(
        (k) => model({ ...START, shot: shotOf(from) + k }).drawing.lines,
      );
      const longOf = (lines = before) =>
        lines?.map(({ points }) => (points[1]?.[0] ?? 0) - (points[0]?.[0] ?? 0)) ?? [];
      for (const [i, long] of longOf(after).entries()) {
        expectClose(long, longOf()[i] ?? 0);
      }
      expect(after?.[4]?.strength).toBeLessThan(before?.[4]?.strength ?? 0);
      expect(model({ ...START, shot: shotOf(from) + 0.7 }).drawing.lines).toEqual([]);
    }
  });

  it("has the band on the use that is now, and its name below it", () => {
    const band = { first: 1, five: 5, full: 5, sixth: 6, oldest: 6, gone: 6, round: 12, back: 6 };
    for (const [shot, use] of Object.entries({
      ...band,
      again: 6,
      "loses round": 12,
      "first out": 13,
      "second out": 17,
    })) {
      for (const picture of formsOf(at(shot))) {
        const [cell, box] = [boxOf(picture, `cell ${use}`), boxOf(picture, "band")];
        expect(box.left).toBeLessThan(cell.left);
        expect(box.right).toBeGreaterThan(cell.right);
        expect(box.right - box.left).toBeLessThan(1.3 * (cell.right - cell.left));
        expect(wordsIn(picture, /^now/)).toEqual([`use ${use}`]);
        const text = labelsOf(picture).find(({ key }) => key === "now") as Label<Tone>;
        const [left, right] = edgesOf(text);
        expect(Math.abs((left + right) / 2 - (box.left + box.right) / 2)).toBeLessThan(0.2);
        expect(lettersOf(text)[0][1]).toBeGreaterThan(box.bottom);
      }
    }
    for (const shot of ["uses", "all", "1 place", "6 places", "mru", "loses", "keeps", "try"]) {
      expect(strengthOf(model(at(shot)).drawing, "band")).toBe(0);
    }
  });

  it("words what the two colors are, at the first use", () => {
    const [wide, tall] = formsOf(at("first")) as [Picture, Picture];
    expect(wordsIn(wide, /^words/)).toEqual(["from the disk"]);
    expect(wordsIn(tall, /^words/)).toEqual(["from disk"]);
    const [five, small] = formsOf(at("five")) as [Picture, Picture];
    expect(wordsIn(five, /^words/)).toEqual(["in memory"]);
    expect(wordsIn(small, /^words/)).toEqual(["stays"]);
    for (const picture of [five, small]) {
      const text = labelsOf(picture).find(({ key }) => key === "words memory") as Label<Tone>;
      const [bar, read] = [partOf(picture, "bar 1"), partOf(picture, "read 1")];
      expect(edgesOf(text)[0]).toBeGreaterThan(read.right);
      expect(edgesOf(text)[1]).toBeLessThan(bar.right);
      expect(text.parts[0]?.tone).toBe("dark");
    }
    for (const picture of [wide, tall]) {
      const text = labelsOf(picture).find(({ key }) => key === "words disk") as Label<Tone>;
      // The words are between the first use of block 1 and its next use.
      expect(edgesOf(text)[0]).toBeGreaterThan(boxOf(picture, "read 1").right);
      expect(edgesOf(text)[1]).toBeLessThan(boxOf(picture, "cell 7").left);
    }
  });

  it("never counts down while a rule goes from use to use", () => {
    for (const [from, to] of [
      ["uses", "all"],
      ["again", "mru"],
      ["other list", "loses"],
    ] as const) {
      let before = 0;
      for (let shot = shotOf(from); shot <= shotOf(to); shot += 0.02) {
        const { drawing } = model({ ...START, shot });
        const [count] = wordsIn(drawing, /count$/);
        if (count !== undefined) {
          expect(Number(count), `shot ${shot}`).toBeGreaterThanOrEqual(before);
          before = Number(count);
        }
      }
      expect(before).toBeGreaterThan(7);
    }
  });

  it("has a cream number only when all uses are done", () => {
    const toneAt = (shot: number) =>
      labelsOf(model({ ...START, shot }).drawing).find(({ key }) => key === "lru count")?.parts[0]
        ?.tone;
    expect(toneAt(shotOf("all"))).toEqual({ from: "text", to: "answer", k: 1 });
    expect(toneAt(shotOf("all") - 0.3)).toEqual({ from: "text", to: "answer", k: 0 });
    expect(toneAt(shotOf("back"))).toEqual({ from: "text", to: "answer", k: 0 });
  });

  it("moves each use up or down in its column when the list changes", () => {
    const [start, end] = [shotOf("clear"), shotOf("other list")];
    const [before, after] = [start, end].map((shot) => model({ ...START, shot }).drawing);
    for (const k of [0.2, 0.5, 0.8]) {
      const { drawing } = model({ ...START, shot: start + k * (end - start) });
      for (let use = 1; use <= USES; use++) {
        const [from, now, to] = [before, drawing, after].map((picture) =>
          boxOf(picture as Picture, `cell ${use}`),
        );
        expectClose(now?.left ?? 0, from?.left ?? 1);
        const [low, high] = [from?.top ?? 0, to?.top ?? 0].sort((a, b) => a - b);
        expect(now?.top).toBeGreaterThanOrEqual((low ?? 0) - 0.001);
        expect(now?.top).toBeLessThanOrEqual((high ?? 0) + 0.001);
      }
    }
  });

  it("has no part that comes or goes at once", () => {
    for (const form of ["drawing", "tall"] as const) {
      const pictureAt = (shot: number) => model({ ...START, shot })[form];
      expect(jumpsOf(pictureAt, shotOf("try"), "lines too"), form).toEqual([]);
    }
  });

  it("starts the last step with the picture of the film", () => {
    // The memory has all its boxes now, and there is another note.
    const partsOf = (picture: Picture) => ({
      ...picture,
      labels: picture.labels.filter(({ key }) => !key.startsWith("note")),
      surfaces: picture.surfaces.filter(({ key }) => key !== "place 6"),
      areas: [],
    });
    expect(formsOf(at("try")).map(partsOf)).toEqual(formsOf(at("keeps")).map(partsOf));
  });
});

describe("the picture of the person", () => {
  it("shows the memory for each list, each rule and each number of places", () => {
    for (const setting of SETTINGS) {
      for (const picture of formsOf(ofPerson(setting))) {
        expectPicture(picture, setting, USES, JSON.stringify(setting));
      }
      const { own } = model(ofPerson(setting));
      const best = fewest(LISTS[setting.list], setting.places);
      expect(own).toEqual({ rule: setting.rule, reads: readsByHand(setting).length, best });
    }
  });

  it("has one bar without a gap from a read to the end of the stay", () => {
    for (const setting of SETTINGS) {
      const [picture] = formsOf(ofPerson(setting)) as [Picture];
      const reads = readsOf(setting);
      const list: readonly number[] = LISTS[setting.list];
      for (let use = 1; use <= USES; use++) {
        const last = list.slice(0, use - 1).lastIndexOf(list[use - 1] ?? 0) + 1;
        if (last > 0) {
          const [before, now] = [partOf(picture, `bar ${last}`), partOf(picture, `bar ${use}`)];
          expect(before.right > now.left).toBe(!reads.includes(use));
          // The light of both bars lies on the whole line, so there is no edge between them.
          const [one, two] = [boxOf(picture, `bar ${last}`), boxOf(picture, `bar ${use}`)];
          expect(two).toEqual(one);
          expect(one.right).toBe(boxOf(picture, `cell ${USES}`).right);
        }
      }
    }
  });

  it("has a note about the rule, the two programs, or a memory that is too large", () => {
    const noteOf = (setting: Setting): string =>
      wordsIn(model(ofPerson(setting)).drawing, /^note/).join();
    const surprise = SETTINGS.filter(
      (setting) =>
        setting.places > 1 &&
        countOf({ ...setting, places: setting.places - 1 }) < countOf(setting),
    );
    expect(surprise).toEqual([{ list: "favourites", rule: "FIFO", places: 4 }]);
    for (const setting of surprise) {
      expect(noteOf(setting)).toBe("Fewer places are better here: 3 need only 10 reads.");
    }
    const together = "Each program needs 3 places. Both need 6.";
    const programs = SETTINGS.filter((setting) => noteOf(setting) === together);
    expect(programs).toEqual(
      (["LRU", "FIFO"] as const).flatMap((rule) =>
        [3, 4, 5].map((places) => ({ list: "programs", rule, places })),
      ),
    );
    const rules = {
      LRU: "LRU: the block that was used longest ago goes.",
      MRU: "MRU: the block that was used just now goes.",
      FIFO: "FIFO: the block that came first goes.",
      best: "Best: the block with the farthest next use goes.",
    };
    for (const rule of RULES) {
      expect(noteOf({ list: "loop", rule, places: 4 })).toBe(rules[rule]);
      expect(noteOf({ list: "loop", rule, places: 6 })).toBe("All 6 blocks fit, so no block goes.");
    }
  });

  it("has a click on each place of the memory, and only in the last step", () => {
    for (const shot of FILM.names) {
      for (const picture of formsOf(at(shot))) {
        expect(picture.areas, shot).toHaveLength(shot === "try" ? BLOCKS.length : 0);
      }
    }
    for (const places of BLOCKS) {
      for (const picture of formsOf({ ...at("try"), places })) {
        for (const [i, { set, label, corners }] of picture.areas.entries()) {
          expect(set).toEqual({ places: i + 1 });
          expect(label).toBe(`Give the memory ${i + 1} ${i === 0 ? "place" : "places"}`);
          const box = boxOf(picture, `place ${i + 1}`);
          const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
          expect(Math.min(...xs)).toBeLessThan(box.left);
          expect(Math.max(...xs)).toBeGreaterThan(box.right);
          expect(Math.min(...ys)).toBeLessThan(box.top);
          expect(Math.max(...ys)).toBeGreaterThan(box.bottom);
          // Two areas touch, and do not lie on each other.
          const next = picture.areas[i + 1]?.corners.map(([x]) => x);
          expect(Math.min(...(next ?? [100]))).toBeGreaterThanOrEqual(Math.max(...xs) - 1e-6);
        }
      }
    }
  });
});

describe("the picture", () => {
  it("has the name of each block beside its line, and time goes to the right", () => {
    for (const picture of formsOf(at("uses"))) {
      const names = shown(picture).filter(({ key }) => key.startsWith("block"));
      expect(names.map(wordsOf).map((name) => name.replace("block ", ""))).toEqual(
        BLOCKS.map(String),
      );
      for (const [i, block] of LISTS.loop.entries()) {
        const cell = boxOf(picture, `cell ${i + 1}`);
        const [[, top], [right, bottom]] = lettersOf(names[block - 1] as Label<Tone>);
        expect(cell.top).toBeLessThan(top);
        expect(cell.bottom).toBeGreaterThan(bottom);
        expect(right).toBeLessThan(cell.left);
        if (i > 0) {
          expect(cell.left).toBeGreaterThan(boxOf(picture, `cell ${i}`).right);
        }
      }
    }
  });

  test.prop([film])("stays inside of its edges in both forms", (p) => {
    const { drawing, tall } = model(p);
    expect(outsideOf(drawing, 88.9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
  });

  it("stays inside of its edges for each setting of the person", () => {
    for (const setting of SETTINGS) {
      const { drawing, tall } = model(ofPerson(setting));
      expect([...outsideOf(drawing, 88.9), ...outsideOf(tall, 40)]).toEqual([]);
    }
  });

  it("has no text on another text, also while the picture moves", () => {
    for (let shot = 0; shot <= shotOf("try"); shot += 0.05) {
      expect(formsOf({ ...START, shot }).flatMap(textsOnTexts), `shot ${shot}`).toEqual([]);
    }
    for (const setting of SETTINGS) {
      expect(formsOf(ofPerson(setting)).flatMap(textsOnTexts)).toEqual([]);
    }
  });

  it("has dark numbers on the bars, and quiet numbers on the uses that are not done", () => {
    for (const [name, [, now]] of Object.entries(MOMENTS)) {
      const uses = shown(model(at(name)).drawing).filter(({ key }) => key.startsWith("use"));
      expect(uses.map(({ parts }) => parts[0]?.tone === "dark")).toEqual(
        Array.from({ length: USES }, (_, i) => i < now),
      );
    }
    const six = labelsOf(model(at("sixth")).drawing).find(({ key }) => key === "use 6 loop");
    expect(six?.parts[0]?.tone).toEqual({ from: "muted", to: "text", k: 1 });
  });

  test.prop([params])("has one name for each part, and cream only for the reads", (p) => {
    for (const picture of formsOf(p)) {
      expect(doubleKeys(picture)).toEqual([]);
      const cream = labelsOf(picture).filter(({ parts }) =>
        parts.some(
          ({ tone }) =>
            tone === "answer" ||
            (typeof tone === "object" && [tone.from, tone.to].includes("answer")),
        ),
      );
      expect(cream.every(({ key }) => key.endsWith("count"))).toBe(true);
      const tones = { bar: "block", cell: "block", full: "block", read: "read" };
      for (const { key, tone } of picture.surfaces) {
        const [kind = ""] = key.split(" ");
        expect(tone).toBe(tones[kind as keyof typeof tones] ?? "empty");
      }
    }
  });

  test.prop([params, params])("depends only on the parameters", (p, other) => {
    const before = model(p);
    model(other);
    expect(model(p)).toEqual(before);
  });
});

describe("the captions", () => {
  const captions = (id: string, overrides: Record<string, number> = {}) =>
    captionsOf(scene, id, overrides);
  const countFor = (id: (typeof COUNTED_IDS)[number]): number => readsByHand(COUNTED[id]).length;

  it("say the numbers of the film", () => {
    expect(COUNTED_IDS.map(countFor)).toEqual([18, 6, 8, 8, 6]);
    expect(captions("goes")).toContain("All 18 uses read the disk.");
    expect(captions("places").slice(1, -1)).toEqual([
      "1 place: 18 reads.",
      "2 places: 18 reads.",
      "3 places: 18 reads.",
      "4 places: 18 reads.",
      "5 places: 18 reads.",
      "6 places: 6 reads.",
    ]);
    expect(captions("rule").at(-1)).toBe("8 reads, and not 18.");
    expect(captions("favourites")).toContain("So here MRU has 8 reads.");
    expect(captions("favourites")).toContain("LRU keeps them: 6 reads.");
  });

  it("speak about the picture that shows at that time", () => {
    const pairs = {
      "A loop uses 6 blocks, 3 times.": "uses",
      "Block 1 comes from the disk.": "first",
      "It stays, and four more come.": "five",
      "5 places: the memory is full.": "full",
      "Block 6 needs a place. Who goes?": "sixth",
      "LRU: the one used longest ago.": "oldest",
      "So block 1 goes.": "gone",
      "18 uses: how many read the disk?": "gone",
      "All 18 uses read the disk.": "all",
      "As if there were no memory at all.": "all",
      "Look again at use 6.": "back",
      "Block 1 was used 5 steps ago.": "longest",
      "And it comes again in 1 step.": "next",
      "5 + 1 = 6: one round of the loop.": "steps",
      "Used longest ago, needed next.": "steps",
      "Do more places help?": "1 place",
      "1 place: 18 reads.": "1 place",
      "5 places: 18 reads.": "5 places",
      "6 places: 6 reads.": "6 places",
      "With LRU, all 6 blocks must fit.": "whole",
      "Back to 5 places, and to use 6.": "again",
      "Block 5 waits longest. Let it go.": "needed",
      "It was used just now: rule MRU.": "last used",
      "8 reads, and not 18.": "plan",
      "Now another list of uses.": "other list",
      "Blocks 1 and 4 are favourites.": "favourites",
      "MRU throws out block 1.": "first out",
      "And then block 4 goes too.": "second out",
      "So here MRU has 8 reads.": "loses",
      "LRU keeps them: 6 reads.": "keeps",
      "Neither is good for all lists.": "neither",
      "The best rule knows the future.": "future",
      "Without a plan, a rule must guess.": "future",
      "Fewer places: LRU, MRU or FIFO?": "try",
    };
    expect(Object.fromEntries(restsOf(scene))).toEqual(
      Object.fromEntries(Object.entries(pairs).map(([caption, shot]) => [caption, shotOf(shot)])),
    );
    expect(captions("rule")).toContain("So most blocks can stay.");
    expect(captions("favourites")).toContain("Now MRU works on this list.");
    expect(captions("favourites")).toContain("And LRU on this list?");
  });

  it("say what is true about the loop", () => {
    const uses: readonly number[] = LISTS.loop;
    expect([new Set(uses).size, uses.length / new Set(uses).size]).toEqual([6, 3]);
    // At use 6: block 1 was used 5 steps ago, and it comes again in 1 step.
    expect([5 - uses.indexOf(1), uses.indexOf(1, 5) - 5]).toEqual([5, 1]);
    for (const [i, block] of uses.entries()) {
      const next = uses.indexOf(block, i + 1);
      expect(next < 0 ? 6 : next - i).toBe(6);
    }
    // The favourites are used more than all others. MRU throws out block 1 at use 13, and then block 4.
    const often = BLOCKS.map((block) => LISTS.favourites.filter((one) => one === block).length);
    expect(often).toEqual([6, 3, 1, 5, 2, 1]);
    const memory = memoryOf(COUNTED.loses);
    const out = memory.flatMap((blocks, i) =>
      (memory[i - 1] ?? [])
        .filter((block) => !blocks.includes(block))
        .map((block) => [block, i + 1]),
    );
    expect(out).toEqual([
      [1, 13],
      [4, 17],
      [1, 18],
    ]);
    // Both were used one step before.
    expect([LISTS.favourites[12 - 1], LISTS.favourites[16 - 1]]).toEqual([1, 4]);
    for (const [i, blocks] of memoryOf(COUNTED.keeps).entries()) {
      const seen = LISTS.favourites.slice(0, i + 1);
      expect([1, 4].every((one) => !seen.includes(one as never) || blocks.includes(one))).toBe(
        true,
      );
    }
    // Neither: LRU is worse for the loop, and MRU is worse for the other list.
    expect([countFor("lru") > countFor("mru"), countFor("keeps") < countFor("loses")]).toEqual([
      true,
      true,
    ]);
  });

  it("say the places that the memory in the picture has then", () => {
    const step = scene.steps.find(({ id }) => id === "places");
    for (let t = (step?.start ?? 0) + 2; t < (step?.end ?? 0) - 3; t += 0.1) {
      const { caption, params } = scene.frame(t, {});
      const words = textOf(model(params as BufferParams).drawing, "places");
      expect(words, `${t}`).toBe(`memory: ${caption.split(":")[0]}`);
    }
  });

  it("answer the person", () => {
    expect(captions("goes", { guess: 8 })).toContain("You said 8. It is 18.");
    expect(captions("goes", { guess: 18 })).toContain("Yes, all 18 uses read the disk.");
  });

  it("say how good the rule of the person is", () => {
    const end = (scene.steps.at(-1)?.end ?? 0) - 0.01;
    for (const setting of SETTINGS) {
      const { shot: _, guess: __, ...values } = ofPerson(setting);
      const { caption } = scene.frame(end, values);
      const [reads, best] = [
        readsByHand(setting).length,
        fewest(LISTS[setting.list], setting.places),
      ];
      const { list, rule, places } = setting;
      const isOld = list === "favourites" && rule === "LRU" && places === 5;
      expect(caption).toBe(
        isOld
          ? "Fewer places: LRU, MRU or FIFO?"
          : rule === "best"
            ? `The best rule: ${reads} reads.`
            : reads === best
              ? `${rule}: ${reads} reads. No rule has fewer.`
              : `${rule}: ${reads} reads. The best rule: ${best}.`,
      );
    }
  });

  it("shows the question of each step at its stop, and the last step has the picture of the person", () => {
    const shots = scene.steps.map(
      ({ start }) => (scene.frame(start, {}).params as BufferParams).shot,
    );
    const names = ["uses", "sixth", "back", "1 place", "again", "clear", "try"];
    expect(shots).toEqual(names.map(shotOf));
    // The controls of the person come with this picture, and not before it.
    const { start } = scene.steps.at(-1) as (typeof scene.steps)[number];
    const early = [0.25, 0.2, 0.05].map((before) => scene.frame(start - before, {}).controls);
    expect(early).toEqual([[], [], []]);
    expect(scene.frame(start, {}).controls).toHaveLength(3);
  });
});
