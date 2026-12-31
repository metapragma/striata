import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { DEVICES, timeFor } from "../../math/disk/time";
import { type Drawing, type Label, wordsOf } from "../../math/drawing";
import { expectClose } from "../../test/approx";
import { between } from "../../test/arbitraries";
import {
  boxOf,
  doubleKeys,
  jumpsOf,
  labelsOf,
  lettersOf,
  outsideOf,
  textOf,
} from "../../test/picture";
import { type IndexParams, LIMITS, model, ORDERS, OWN, shotOf, type Tone } from "./math";
import { FILM, readsOf } from "./math/film";
import { blocksWith, byIndex, LARGE, LIMIT, limitOn, sortedFirst, WHOLE } from "./math/large";
import { KEYS, type Key, type Range, rangeAfter } from "./math/table";
import { scene } from "./scene";

/** The file and the indexes, written one more time. */
const BY_ID = [
  "Eli",
  "Ida",
  "Cal",
  "Kim",
  "Ada",
  "Hana",
  "Bo",
  "Lena",
  "Finn",
  "Jon",
  "Dara",
  "Gus",
];
const BY_NAME = [
  "Ada",
  "Bo",
  "Cal",
  "Dara",
  "Eli",
  "Finn",
  "Gus",
  "Hana",
  "Ida",
  "Jon",
  "Kim",
  "Lena",
];
const FILES = [BY_ID, BY_NAME, [...BY_NAME].reverse()];
const nameOf = (id: number): string => BY_ID[id - 1] ?? "";
const idOf = (name: string): number => BY_ID.indexOf(name) + 1;

interface Asked {
  readonly key: Key;
  readonly from: number;
  readonly to: number;
  readonly order: number;
  readonly sorted: boolean;
}

/** Reads the rows as a person does with one block on the table. */
function readsIn({ key, from, to, order, sorted }: Asked) {
  const file = FILES[order] ?? [];
  const index = key === "id" ? BY_ID : BY_NAME;
  let names = index.slice(Math.min(from, to) - 1, Math.max(from, to));
  if (sorted) {
    names = file.filter((name) => names.includes(name));
  }
  const reads: number[] = [];
  let onTable = 0;
  for (const name of names) {
    const block = Math.ceil((file.indexOf(name) + 1) / 3);
    if (block !== onTable) {
      reads.push(block);
      onTable = block;
    }
  }
  return { names, reads };
}

const START: IndexParams = {
  shot: 0,
  guess: 0,
  limit: 0,
  side: 0,
  from: 4,
  to: 9,
  order: 1,
  sorted: 0,
};
const at = (shot: string): IndexParams => ({ ...START, shot: shotOf(shot) });
const ofPerson = ({ key, from, to, order, sorted }: Asked): IndexParams => ({
  ...at("try"),
  side: key === "id" ? 0 : 1,
  from,
  to,
  order,
  sorted: sorted ? 1 : 0,
});

type Picture = Drawing<Tone>;
const formsOf = (p: IndexParams): readonly Picture[] => [model(p).drawing, model(p).tall];
const shown = (picture: Picture): readonly Label<Tone>[] =>
  labelsOf(picture).filter(({ strength }) => strength > 0.02);

const entry = fc.integer({ min: 1, max: 12 });
const asked: fc.Arbitrary<Asked> = fc.record({
  key: fc.constantFrom(...KEYS),
  from: entry,
  to: entry,
  order: fc.nat(2),
  sorted: fc.boolean(),
});
const film = between(0, shotOf("try")).map((shot) => ({ ...START, shot }));
const params: fc.Arbitrary<IndexParams> = fc.oneof(film, asked.map(ofPerson));

/** The numbers in the list beside an index, from the top. */
const listOf = (picture: Picture, key: Key): readonly number[] =>
  shown(picture)
    .filter((text) => text.key.startsWith(`${key} visit`))
    .sort((a, b) => a.at[1] - b.at[1])
    .map((text) => Number(wordsOf(text)));
/** The names of the rows that are bright, from the top. */
const brightRows = (picture: Picture): readonly string[] =>
  picture.surfaces
    .filter(({ key, light }) => key.startsWith("row") && light > 0.99)
    .map(({ key }) => key)
    .sort((a, b) => boxOf(picture, a).top - boxOf(picture, b).top)
    .map((key) => nameOf(Number(key.slice(4))));
const middleOf = (picture: Picture, key: string): number => {
  const { top, bottom } = boxOf(picture, key);
  return (top + bottom) / 2;
};
/** How much of the answer color a number has. */
function creamOf({ parts }: Label<Tone>): number {
  const tone = parts[0]?.tone ?? "text";
  if (typeof tone === "string") {
    return Number(tone === "answer");
  }
  return tone.to === "answer" ? tone.k : 0;
}
const numberIn = (picture: Picture, key: string): number => Number(textOf(picture, key));

describe("the question of the person", () => {
  test.prop([asked])("reads a block for each change of the block, and not for each row", (own) => {
    const { names, reads } = readsIn(own);
    const result = model(ofPerson(own));
    expect(result.own).toEqual({ rows: names.length, blocks: reads.length });
    for (const picture of formsOf(ofPerson(own))) {
      expect(listOf(picture, own.key)).toEqual(reads);
      expect(numberIn(picture, `${own.key} count`)).toBe(reads.length);
      expect(textOf(picture, `${own.key} count unit`)).toBe(
        reads.length === 1 ? "block read" : "blocks read",
      );
      const [tone] = shown(picture)
        .filter(({ key }) => key === `${own.key} count`)
        .map(({ parts }) => parts[0]?.tone);
      expect(tone).toEqual({ from: "text", to: "answer", k: 1 });
      // The other index has no question.
      const other = own.key === "id" ? "name" : "id";
      expect(listOf(picture, other)).toEqual([]);
      expect(textOf(picture, `${other} count`)).toBeUndefined();
    }
  });

  test.prop([asked])("gives the same rows in each way to read", (own) => {
    const file = FILES[own.order] ?? [];
    const { names } = readsIn(own);
    for (const picture of formsOf(ofPerson(own))) {
      expect(brightRows(picture)).toEqual(file.filter((name) => names.includes(name)));
    }
  });

  test.prop([asked])("reads no block two times if the places are sorted", (own) => {
    const { reads } = readsIn({ ...own, sorted: true });
    expect(new Set(reads).size).toBe(reads.length);
    expect(model(ofPerson({ ...own, sorted: true })).own.blocks).toBeLessThanOrEqual(
      model(ofPerson({ ...own, sorted: false })).own.blocks,
    );
  });

  test.prop([entry, entry, fc.boolean()])(
    "is cheap if the file has the order of the index, also backwards",
    (from, to, back) => {
      const rows = Math.abs(from - to) + 1;
      const { blocks } = model(
        ofPerson({ key: "name", from, to, order: back ? 2 : 1, sorted: false }),
      ).own;
      expect(blocks).toBeLessThanOrEqual(Math.floor((rows - 2) / 3) + 2);
    },
  );
});

describe("a click", () => {
  const range = fc
    .tuple(entry, entry)
    .map(([a, b]): Range => ({ from: Math.min(a, b), to: Math.max(a, b) }));

  test.prop([range, entry])("puts an end of the range on the entry", (before, click) => {
    fc.pre(before.from < before.to || click !== before.from);
    const { from, to } = rangeAfter(before, click);
    expect(from).toBeLessThanOrEqual(to);
    expect([from, to]).toContain(click);
    if (click < before.from || click > before.to) {
      // Outside of the range, the range grows.
      expect([from, to]).toEqual([Math.min(before.from, click), Math.max(before.to, click)]);
    } else {
      expect(from).toBeGreaterThanOrEqual(before.from);
      expect(to).toBeLessThanOrEqual(before.to);
    }
  });

  test.prop([range, entry])(
    "changes something, and comes to each single entry and to all of them",
    (before, click) => {
      const after = rangeAfter(before, click);
      expect(after).not.toEqual(before);
      // More clicks on the same entry leave only this entry. The next click selects all entries.
      let now = before;
      for (let clicks = 0; clicks < 3 && now.from < now.to; clicks++) {
        now = rangeAfter(now, click);
      }
      expect(now.from).toBe(now.to);
      expect(rangeAfter(now, now.from)).toEqual({ from: 1, to: 12 });
    },
  );

  test.prop([asked])("has a place on each entry of the two indexes", (own) => {
    const from = Math.min(own.from, own.to);
    const to = Math.max(own.from, own.to);
    // A link can have the two ends in any order.
    for (const picture of formsOf(ofPerson(own))) {
      expect(picture.areas).toHaveLength(24);
      for (const { key, corners, set, label } of picture.areas) {
        const [index = "", row = ""] = key.split(" ");
        const place =
          index === "id" ? Number(row) + 1 : BY_NAME.indexOf(nameOf(Number(row) + 1)) + 1;
        const own2 =
          index === own.key ? rangeAfter({ from, to }, place) : { from: place, to: place };
        expect(set).toEqual({ side: index === "id" ? 0 : 1, ...own2 });
        const words = (entryAt: number) => (index === "id" ? `${entryAt}` : BY_NAME[entryAt - 1]);
        expect(label).toBe(
          own2.from === own2.to
            ? `Ask the index by ${index} for ${words(own2.from)}`
            : `Ask the index by ${index} for ${words(own2.from)} to ${words(own2.to)}`,
        );
        // Also with sorted places, the area is on the entry that it names.
        const box = boxOf(picture, `${index} ${Number(row) + 1}`);
        const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
        expect(Math.min(...xs)).toBeLessThanOrEqual(box.left + 1e-9);
        expect(Math.max(...xs)).toBeGreaterThanOrEqual(box.right - 1e-9);
        expect(Math.min(...ys)).toBeLessThan(box.top);
        expect(Math.max(...ys)).toBeGreaterThan(box.bottom);
      }
    }
  });

  it("has a place only in the last step", () => {
    for (let shot = 0; shot <= shotOf("6, not 2"); shot += 0.25) {
      for (const { areas } of formsOf({ ...START, shot })) {
        expect(areas).toEqual([]);
      }
    }
  });
});

describe("the last step", () => {
  const start = scene.steps.find(({ id }) => id === "try")?.start ?? 0;

  test.prop([asked])("is about the person as soon as a person can come to it", (own) => {
    const { drawing, tall } = model({ ...ofPerson(own), shot: shotOf("6, not 2") + 0.1 });
    for (const [i, picture] of formsOf(ofPerson(own)).entries()) {
      const early = [drawing, tall][i] as Picture;
      expect(early.areas).toEqual(picture.areas);
      expect(listOf(early, own.key)).toEqual(readsIn(own).reads);
      expect(numberIn(early, `${own.key} count`)).toBe(readsIn(own).reads.length);
    }
  });

  test.prop([asked])("has only this question at the stop of the step", (own) => {
    const { shot: _, ...values } = ofPerson(own);
    const stop = scene.frame(start + 0.25, values).params as IndexParams;
    expect(stop.shot).toBe(shotOf("try"));
    for (const picture of formsOf(stop)) {
      expect(listOf(picture, own.key)).toEqual(readsIn(own).reads);
      expect(listOf(picture, own.key === "id" ? "name" : "id")).toEqual([]);
    }
  });

  test.prop([asked])("shows the index without a question in its own order", (own) => {
    const other = own.key === "id" ? "name" : "id";
    for (const picture of formsOf(ofPerson(own))) {
      const names = shown(picture)
        .filter(({ key }) => new RegExp(`^${other} \\d+$`).test(key))
        .sort((a, b) => a.at[1] - b.at[1])
        .map(wordsOf);
      expect(names).toEqual(other === "id" ? BY_ID.map((_, i) => `${i + 1}`) : BY_NAME);
      expect(listOf(picture, other)).toEqual([]);
      expect(textOf(picture, `${other} count`)).toBeUndefined();
      expect(textOf(picture, `${other} head`)).toBe(`index by ${other}`);
    }
  });
});

describe("the names of the indexes", () => {
  test.prop([asked])("say which index has the order of the file", (own) => {
    for (const picture of formsOf(ofPerson(own))) {
      const words = (key: Key) =>
        shown(picture)
          .filter((text) =>
            [`${key} head`, `${key} clustering`, `${key} secondary`].includes(text.key),
          )
          .map(wordsOf)
          .sort();
      for (const key of KEYS) {
        const kind = (own.order === 0) === (key === "id") ? "clustering" : "secondary";
        const isList = own.sorted && own.key === key;
        expect(words(key)).toEqual(isList ? [] : [kind, `index by ${key}`].sort());
        expect(shown(picture).some((text) => text.key === `${key} list`)).toBe(isList);
      }
    }
  });
});

describe("the list of places", () => {
  /** For each entry of the question, from the top: its name and the number of its block. */
  const placesIn = (picture: Picture) => {
    const heightOf = (text: Label<Tone>) => Math.round(text.at[1]);
    const texts = shown(picture);
    return texts
      .filter(({ key }) => key.startsWith("name place"))
      .sort((a, b) => a.at[1] - b.at[1])
      .map((place) => {
        const id = place.key.slice("name place ".length);
        const name = texts.find(({ key }) => key === `name ${id}`);
        expect(Math.abs(heightOf(place) - heightOf(name as Label<Tone>))).toBeLessThanOrEqual(1);
        return `${wordsOf(name as Label<Tone>)} ${wordsOf(place)}`;
      });
  };

  it("has the block of each name, first in the order of the index and then in the order of the file", () => {
    for (const picture of formsOf(at("places"))) {
      expect(placesIn(picture)).toEqual(["Bo 3", "Cal 1", "Dara 4", "Eli 1", "Finn 3", "Gus 4"]);
    }
    for (const picture of formsOf(at("list"))) {
      expect(placesIn(picture)).toEqual(["Eli 1", "Cal 1", "Bo 3", "Finn 3", "Dara 4", "Gus 4"]);
    }
    for (const shot of ["Bo to Gus", "6", "3", "back", "try"]) {
      for (const picture of formsOf(at(shot))) {
        expect(placesIn(picture)).toEqual([]);
      }
    }
  });

  it("makes the rest of the index quiet, and leaves the index as it is", () => {
    for (const picture of formsOf(at("list"))) {
      const rest = picture.surfaces.filter(
        ({ key, strength }) => /^name \d+$/.test(key) && strength < 0.5,
      );
      expect(rest.map(({ key }) => nameOf(Number(key.slice(5))))).toEqual([
        "Ada",
        ...BY_NAME.slice(7),
      ]);
    }
  });
});

describe("the lines", () => {
  test.prop([asked])("go from each entry to the row with the same value", (own) => {
    const file = FILES[own.order] ?? [];
    for (const picture of formsOf(ofPerson(own))) {
      for (const key of KEYS) {
        for (let id = 1; id <= 12; id++) {
          const line = picture.lines.find((one) => one.key === `${key} ${id}`);
          const [start, end] = line?.points ?? [];
          expectClose((start?.[1] ?? 0) + 100, middleOf(picture, `${key} ${id}`) + 100);
          expectClose((end?.[1] ?? 0) + 100, middleOf(picture, `row ${id}`) + 100);
          // The row is in its block, and the line ends at the edge of this block.
          const block = boxOf(picture, `block ${Math.ceil((file.indexOf(nameOf(id)) + 1) / 3)}`);
          expect(end?.[1]).toBeGreaterThan(block.top);
          expect(end?.[1]).toBeLessThan(block.bottom);
          expectClose(end?.[0] ?? 0, key === "id" ? block.left : block.right);
        }
      }
    }
  });

  it("are bright for each row that is read", () => {
    for (const picture of formsOf(at("6"))) {
      const bright = picture.lines.filter(({ tone }) => tone === "index").map(({ key }) => key);
      expect(bright.sort()).toEqual([1, 3, 7, 9, 11, 12].map((id) => `name ${id} read`).sort());
    }
  });

  it("are not bright before the reading", () => {
    for (const shot of ["4 to 9", "Bo to Gus", "places", "list", "back", "turned"]) {
      for (const picture of formsOf(at(shot))) {
        const bright = picture.lines.filter(({ tone }) => tone === "index");
        // The ids keep their lines while the picture is about the names, but not in the light.
        expect(bright).toEqual([]);
      }
    }
  });

  test.prop([asked])("do not cross if the places are sorted", (own) => {
    const { names } = readsIn({ ...own, sorted: true });
    for (const picture of formsOf(ofPerson({ ...own, sorted: true }))) {
      const heights = names.map((name) => middleOf(picture, `${own.key} ${idOf(name)}`));
      expect(heights).toEqual([...heights].sort((a, b) => a - b));
    }
  });
});

describe("the film", () => {
  it("reads 2 blocks for six ids, 6 for six names, and 3 with sorted places", () => {
    const { id, name, sorted, turned, blocks } = model(START);
    expect({ id, name, sorted, turned, blocks }).toEqual({
      id: 2,
      name: 6,
      sorted: 3,
      turned: { id: 6, name: 3 },
      blocks: 4,
    });
    for (const form of [0, 1]) {
      const listAt = (shot: string, key: Key) => listOf(formsOf(at(shot))[form] as Picture, key);
      expect(listAt("2", "id")).toEqual([2, 3]);
      expect(listAt("6", "name")).toEqual([3, 1, 4, 1, 3, 4]);
      expect(listAt("3", "name")).toEqual([1, 3, 4]);
      expect(listAt("turned names", "name")).toEqual([1, 2, 3]);
      expect(listAt("all ids", "id")).toEqual([4, 1, 3, 1, 4, 2]);
    }
  });

  it("reads one row after the other, and marks the block in the memory", () => {
    const names = readsOf("name");
    for (const [i, shot] of names.entries()) {
      for (const picture of formsOf(at(shot))) {
        const reads = [3, 1, 4, 1, 3, 4].slice(0, i + 1);
        expect(listOf(picture, "name")).toEqual(reads);
        expect(numberIn(picture, "name count")).toBe(i + 1);
        expect([...brightRows(picture)].sort()).toEqual(BY_NAME.slice(1, i + 2));
        const memory = picture.surfaces.filter(({ key }) => key.startsWith("memory"));
        expect(memory.map(({ key }) => key)).toEqual([`memory ${reads.at(-1)}`]);
      }
    }
    for (const [i, shot] of readsOf("id").entries()) {
      for (const picture of formsOf(at(shot))) {
        const memory = picture.surfaces.filter(({ key }) => key.startsWith("memory"));
        expect(memory.map(({ key }) => key)).toEqual([i < 3 ? "memory 2" : "memory 3"]);
      }
    }
    for (const picture of formsOf(at("6"))) {
      expect(picture.surfaces.filter(({ key }) => key.startsWith("memory"))).toEqual([]);
    }
  });

  test.prop([between(shotOf("names away"), shotOf("places"))])(
    "does not run the first reading backwards before the second one",
    (shot) => {
      for (const { surfaces, lines } of formsOf({ ...START, shot })) {
        const rows = surfaces.filter(({ key }) => key.startsWith("row"));
        expect(rows).toHaveLength(12);
        expect(rows.every(({ light }) => light < 1e-6)).toBe(true);
        expect(lines.filter(({ tone }) => tone === "index")).toEqual([]);
      }
    },
  );

  test.prop([
    fc.oneof(
      between(shotOf("places"), shotOf("list")),
      between(shotOf("back"), shotOf("turned")),
      between(shotOf("list"), shotOf("3")),
    ),
  ])("hides a text while its row moves over another one", (shot) => {
    for (const picture of formsOf({ ...START, shot })) {
      const texts = shown(picture).filter(({ strength }) => strength > 0.2);
      for (const [i, one] of texts.entries()) {
        const [[left, top], [right, bottom]] = lettersOf(one);
        for (const other of texts.slice(i + 1)) {
          const [[l, t], [r, b]] = lettersOf(other);
          // The boxes of two texts can touch, but they do not lie on each other.
          const apart = r < left + 0.1 || l > right - 0.1 || b < top + 0.3 || t > bottom - 0.3;
          expect(apart ? [] : [one.key, other.key]).toEqual([]);
        }
      }
    }
  });

  it("has only the rows of block 1 bright when it says that block 1 comes two times", () => {
    for (const picture of formsOf(at("again"))) {
      expect(brightRows(picture)).toEqual(["Eli", "Cal"]);
      const tiles = picture.surfaces.filter(({ key }) => key.startsWith("name visit"));
      expect(tiles.map(({ light }) => light)).toEqual([0, 1, 0, 1, 0, 0]);
    }
  });

  it("does not show the answer before the person has answered", () => {
    for (const picture of formsOf(at("Bo to Gus"))) {
      expect(textOf(picture, "name count")).toBeUndefined();
      expect(textOf(picture, "file count")).toBeUndefined();
      expect(listOf(picture, "name")).toEqual([]);
    }
    for (const picture of formsOf(at("one"))) {
      expect(textOf(picture, "index name")).toBe("1 name by the index");
    }
  });

  test.prop([between(shotOf("back"), shotOf("turned"))])(
    "moves each row to its new place, and hides no row",
    (shot) => {
      const forms = formsOf({ ...START, shot });
      for (const [i, picture] of forms.entries()) {
        const [before, after] = [formsOf(at("back"))[i], formsOf(at("turned"))[i]] as Picture[];
        const part = FILM.at(shot).turned;
        for (let id = 1; id <= 12; id++) {
          const row = picture.surfaces.find(({ key }) => key === `row ${id}`);
          expect(row?.strength).toBe(1);
          const [old, now, next] = [before, picture, after].map((one) =>
            middleOf(one as Picture, `row ${id}`),
          ) as [number, number, number];
          expectClose(now + 100, old + (next - old) * part + 100);
        }
      }
    },
  );

  it("has no part that comes or goes at once", () => {
    // How well a part shows does not depend on the form.
    const jumps = jumpsOf((shot) => model({ ...START, shot }).drawing, shotOf("try"));
    // A bill has whole rows, so its bar grows from one row to the next one.
    expect(jumps.filter((jump) => !jump.startsWith("surface index jumps"))).toEqual([]);
  });

  it("counts only up while a number is there, never shows 0 blocks, and is cream only at the end", () => {
    const before: Record<string, number> = {};
    const cream: Record<string, boolean> = {};
    for (let shot = 0; shot <= shotOf("try"); shot += 0.04) {
      if (FILM.at(shot).there === 0) {
        continue;
      }
      const { drawing } = model({ ...START, shot });
      for (const key of ["id count", "name count"]) {
        const text = shown(drawing).find((one) => one.key === key);
        const now = text === undefined ? 0 : Number(wordsOf(text));
        if (text !== undefined) {
          expect(now).toBeGreaterThan(0);
          expect(now).toBeGreaterThanOrEqual(before[key] ?? 0);
          expect(cream[key] === true ? now : before[key]).toBe(before[key]);
        }
        before[key] = now;
        cream[key] = text !== undefined && creamOf(text) > 0.02;
      }
    }
  });

  it("shows the file in both orders", () => {
    const heads = (shot: string) =>
      formsOf(at(shot)).map((picture) =>
        shown(picture)
          .filter(({ key }) => key.startsWith("file "))
          .map(wordsOf)
          .join(" "),
      );
    expect(heads("file")).toEqual(["file by id", "file by id"]);
    expect(heads("turned")).toEqual([
      "file by name 4 blocks in the whole file",
      "file by name 4 in the file",
    ]);
    const words = formsOf(at("turned")).map((picture) =>
      shown(picture)
        .filter(({ key }) => /^row \d+ name$/.test(key))
        .sort((a, b) => a.at[1] - b.at[1])
        .map(wordsOf),
    );
    expect(words).toEqual([BY_NAME, BY_NAME]);
  });
});

describe("the large table", () => {
  const { disk, ssd } = DEVICES;
  const rows = fc.integer({ min: 0, max: LARGE.blocks });

  test.prop([rows])("is read faster as a whole from the limit on", (n) => {
    for (const device of [disk, ssd]) {
      const [index, whole] = [timeFor(byIndex(n), device), timeFor(WHOLE, device)];
      expect(index > whole).toBe(n >= limitOn(device));
    }
  });

  it("has the numbers of the captions", () => {
    const { whole, one, percent, less, limit } = model(START);
    expect({ whole, one, percent, less, limit }).toEqual({
      whole: "1 s",
      one: "4.1 ms",
      percent: "41 s",
      less: "1 s",
      limit: 245,
    });
    expect(LIMITS).toHaveLength(4);
    expect(limitOn(ssd)).toBe(1001);
    expect(blocksWith(10_000)).toBe(6340);
    expect(sortedFirst(10_000, disk)).toEqual([9999]);
  });

  it("has as many blocks and jumps with sorted places as a table with random places", () => {
    // A small generator of numbers, so that the test has the same result each time.
    let state = 1;
    const next = (): number => {
      state = (state * 48271) % 2147483647;
      return state / 2147483647;
    };
    const TABLES = 5;
    for (const n of [300, 1000, 3000, 10_000]) {
      let [jumps, blocks, wantedIn] = [0, 0, 0];
      for (let table = 0; table < TABLES; table++) {
        const wanted = new Set<number>();
        for (let i = 0; i < n; i++) {
          wanted.add(Math.floor((next() * LARGE.rows) / LARGE.inBlock));
        }
        wantedIn += wanted.size / TABLES;
        // The disk goes to the next block with a row on the faster way: a jump, or the blocks between.
        let last = Number.NEGATIVE_INFINITY;
        for (let block = 0; block < LARGE.blocks; block++) {
          if (wanted.has(block)) {
            const gap = block - last - 1;
            const over = gap * disk.block <= disk.jump + 1e-9;
            jumps += (over ? 0 : 1) / TABLES;
            blocks += (over ? gap + 1 : 1) / TABLES;
            last = block;
          }
        }
      }
      const sorted = sortedFirst(n, disk);
      const sum = sorted.reduce((all, one) => all + one, 0);
      expect(Math.abs(blocksWith(n) / wantedIn - 1)).toBeLessThan(0.02);
      // With few rows, the gaps change more from table to table.
      expect(Math.abs(sum / blocks - 1)).toBeLessThan(2 / Math.sqrt(n));
      // The number of the jumps changes from table to table, about as much as its square root.
      expect(Math.abs(sorted.length - jumps)).toBeLessThanOrEqual(3 * Math.sqrt(jumps / TABLES));
      expect(Math.min(...sorted)).toBeGreaterThan(0);
    }
  });

  test.prop([rows])("is never read much slower with sorted places than as a whole", (n) => {
    for (const device of [disk, ssd]) {
      const [sorted, whole] = [timeFor(sortedFirst(n, device), device), timeFor(WHOLE, device)];
      expect(sorted).toBeLessThan(whole * 1.002);
    }
  });

  it("shows bars that are true to scale", () => {
    for (const shot of ["one", "limit", "percent", "less"]) {
      for (const picture of formsOf(at(shot))) {
        const n = Math.round(10 ** FILM.at(shotOf(shot)).rows);
        const width = (key: string) => {
          const { left, right } = boxOf(picture, `${key} jumps`);
          return right - left;
        };
        expect(textOf(picture, "index name")).toBe(
          `${n.toLocaleString("en-US")} ${n === 1 ? "name" : "names"} by the index`,
        );
        expectClose(
          width("index") / width("whole"),
          timeFor(byIndex(n), disk) / timeFor(WHOLE, disk),
          1e-6,
        );
        if (shot === "less") {
          expectClose(
            width("sorted") / width("whole"),
            timeFor(sortedFirst(n, disk), disk) / timeFor(WHOLE, disk),
            1e-6,
          );
        }
      }
    }
  });

  it("has a cream number of rows only when the number is near the limit", () => {
    for (let shot = shotOf("one"); shot <= shotOf("percent"); shot += 0.01) {
      const { drawing } = model({ ...START, shot });
      const tone = drawing.labels.find(({ key }) => key === "index name")?.parts[0]?.tone;
      const cream = typeof tone === "object" ? tone.k : 0;
      const away = Math.abs(Math.log2(10 ** FILM.at(shot).rows / LIMIT));
      expect(cream > 0.5 && away > 1).toBe(false);
    }
    const { labels } = model(at("limit")).drawing;
    expect(labels.find(({ key }) => key === "index name")?.parts[0]?.tone).toMatchObject({ k: 1 });
  });

  it("is never in the picture together with the small file", () => {
    for (let shot = 0; shot <= shotOf("try"); shot += 0.05) {
      for (const { surfaces } of formsOf({ ...START, shot })) {
        const small = surfaces.some(({ key }) => key.startsWith("block"));
        const bills = surfaces.some(({ key }) => key.startsWith("whole"));
        expect(small && bills).toBe(false);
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
        // On a phone, there is less room for these words.
        .filter(({ key }) => key !== "file count unit")
        .map(wordsOf)
        .join(" "),
    );
    expect(tall).toBe(wide);
  });

  test.prop([params])("has one name for each part, and cream only for the answer", (p) => {
    for (const picture of formsOf(p)) {
      expect(doubleKeys(picture)).toEqual([]);
      const { labels, ...others } = picture;
      const cream = labels.filter(({ parts }) =>
        parts.some(({ tone }) => typeof tone !== "string" && tone.k > 0),
      );
      for (const { key } of cream) {
        expect(["id count", "name count", "index name"]).toContain(key);
      }
      expect(JSON.stringify(others)).not.toContain('"answer"');
    }
  });

  test.prop([params, params])("depends only on the parameters", (p, other) => {
    const before = JSON.stringify(model(p));
    model(other);
    expect(JSON.stringify(model({ ...p }))).toBe(before);
  });

  it("has a quiet number for a question that is over", () => {
    const toneAt = (shot: string, key: string) =>
      formsOf(at(shot)).map(
        ({ labels }) => labels.find((text) => text.key === `${key} count`)?.parts[0]?.tone,
      );
    const cream = { from: "text", to: "answer", k: 1 };
    expect(toneAt("2", "id")).toEqual([cream, cream]);
    expect(toneAt("Bo to Gus", "id")).toEqual(
      [0, 0].map((k) => ({ from: "muted", to: "answer", k })),
    );
    expect(toneAt("6", "name")).toEqual([cream, cream]);
  });

  it("does not change when the last step starts", () => {
    const [last, own] = [formsOf(at("6, not 2")), formsOf(at("try"))];
    for (const [i, picture] of own.entries()) {
      expect(listOf(picture, "id")).toEqual(listOf(last[i] as Picture, "id"));
      expect(brightRows(picture)).toEqual(brightRows(last[i] as Picture));
    }
  });
});

describe("the captions", () => {
  const endOf = (id: string): number =>
    (scene.steps.find((step) => step.id === id)?.end ?? 0) - 0.01;
  const captions = (id: string, overrides: Record<string, number> = {}): readonly string[] => {
    const step = scene.steps.find((one) => one.id === id);
    const all: string[] = [];
    for (let t = (step?.start ?? 0) + 0.05; t < (step?.end ?? 0); t += 0.1) {
      const { caption } = scene.frame(t, overrides);
      if (all.at(-1) !== caption) {
        all.push(caption);
      }
    }
    return all;
  };

  it("say the numbers of the film", () => {
    const numbers = (id: string) => captions(id).filter((text) => /blocks\.$/.test(text));
    expect(numbers("side")).toEqual([
      "A file has 12 rows in 4 blocks.",
      "So the ids need only 2 blocks.",
    ]);
    expect(numbers("cross")).toEqual(["It reads 6 blocks."]);
    expect(captions("cross").at(-1)).toBe("The whole file has only 4.");
    expect(numbers("again")).toEqual(["Six ids needed only 2 blocks."]);
    expect(numbers("list")).toEqual(["So it reads 3 blocks."]);
    const sorted = BY_NAME.slice(1, 7).map((name) => Math.ceil(idOf(name) / 3));
    expect(captions("list")).toContain(`Sort them: ${sorted.sort().join(", ")}.`);
    expect(captions("turn").filter((text) => /\d/.test(text))).toEqual([
      "Now it reads 3 blocks, not 6.",
      "It reads 6 blocks, not 2.",
    ]);
  });

  it("say which block the memory keeps", () => {
    const step = scene.steps.find(({ id }) => id === "side");
    for (let t = step?.start ?? 0; t < (step?.end ?? 0); t += 0.1) {
      const { caption, params: now } = scene.frame(t, {});
      const kept = /block (\d)/.exec(caption)?.[1];
      if (kept !== undefined && caption.includes("keeps")) {
        const memory = model(now as IndexParams).drawing.surfaces.filter(({ key }) =>
          key.startsWith("memory"),
        );
        for (const { key } of memory) {
          // Softly from one block to the next one.
          expect(["memory 2", "memory 3"].slice(0, Number(kept) - 1)).toContain(key);
        }
      }
    }
  });

  it("answer the person", () => {
    expect(captions("cross", { guess: 3 })).toContain("You said 3. It reads 6 blocks.");
    expect(captions("large")).toContain("At 245 names, both take 1 s.");
    expect(captions("large", { limit: 2 })).toContain("You said 10,000. It is 245.");
  });

  test.prop([asked])("say how many rows and blocks the question of the person has", (own) => {
    const { shot: _, ...values } = ofPerson(own);
    const { caption } = scene.frame(endOf("try"), values);
    const { names, reads } = readsIn(own);
    const blocks = reads.length === 1 ? "1 block" : `${reads.length} blocks`;
    fc.pre(Object.entries(OWN).some(([key, value]) => values[key as keyof typeof OWN] !== value));
    const backwards = own.order === 2 && own.key === "name" && !own.sorted && names.length > 1;
    expect(caption).toBe(
      backwards
        ? `Backwards works too: ${blocks}.`
        : `${names.length === 1 ? "1 row" : `${names.length} rows`}: it reads ${blocks}.`,
    );
  });

  it("say what the question of the person costs", () => {
    const end = endOf("try");
    expect(readsIn({ key: "id", from: 4, to: 9, order: 1, sorted: false }).reads).toHaveLength(6);
    expect(scene.frame(end, {}).caption).toBe("Click. Can 6 blocks become 12?");
    // It can: the file has another order than the index, and the question wants all rows.
    expect(readsIn({ key: "id", from: 1, to: 12, order: 1, sorted: false }).reads).toHaveLength(12);
    expect(scene.frame(end, { from: 1, to: 12 }).caption).toBe("12 rows: it reads 12 blocks.");
    expect(scene.frame(end, { ...OWN, order: 0 }).caption).toBe("6 rows: it reads 2 blocks.");
    expect(scene.frame(end, { from: 7, to: 7 }).caption).toBe("1 row: it reads 1 block.");
    expect(scene.frame(end, { side: 1, from: 2, to: 7, order: 2 }).caption).toBe(
      "Backwards works too: 3 blocks.",
    );
    // The ids do not follow the names, also not backwards.
    expect(scene.frame(end, { order: 2 }).caption).toBe("6 rows: it reads 6 blocks.");
    expect(ORDERS).toEqual(["id", "name", "name, backwards"]);
    expect(LIMIT).toBe(245);
  });
});
