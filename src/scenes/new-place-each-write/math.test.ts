import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Drawing, type Label, wordsOf } from "../../math/drawing";
import {
  boxOf,
  doubleKeys,
  flashesIn,
  jumpsOf,
  labelsOf,
  notesOnPills,
  outsideOf,
  strengthOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { type FlashParams, model, type Tone } from "./math";
import { FILM, NOTES, shotOf } from "./math/film";
import {
  ADDRESSES,
  type Address,
  costsOf,
  entryOf,
  newestAt,
  OWN_PAGES,
  ownLog,
  PAGES,
  START,
  STORY,
  wordOf,
} from "./math/log";
import { scene } from "./scene";

/**
 * The other way: a flash with a state for each page. It refuses to write a full page, and it can only
 * empty a whole block. It counts its work. Each page keeps its address and the number of its write.
 */
function flash(pages: number, inBlock: number) {
  const cells: ({ address: Address; write: number } | null)[] = Array(pages).fill(null);
  const work = { read: 0, written: 0, emptied: 0 };
  let writes = 0;
  const put = (page: number, address: Address, write: number) => {
    if (cells[page - 1] !== null) {
      throw new Error(`Page ${page} is not empty.`);
    }
    cells[page - 1] = { address, write };
    work.written += 1;
  };
  return {
    cells,
    work,
    /** To the first empty page. */
    append(address: Address): number {
      const page = cells.indexOf(null) + 1;
      writes += 1;
      put(page, address, writes);
      return page;
    },
    /** In the page that has this address already. */
    change(address: Address): void {
      const page = cells.findIndex((cell) => cell?.address === address) + 1;
      const first = page - ((page - 1) % inBlock);
      const block = Array.from({ length: inBlock }, (_, i) => first + i);
      const saved = block.map((one) => {
        work.read += 1;
        return cells[one - 1] ?? null;
      });
      for (const one of block) {
        cells[one - 1] = null;
      }
      work.emptied += 1;
      writes += 1;
      for (const [i, one] of block.entries()) {
        const old = saved[i];
        if (old) {
          put(one, old.address, one === page ? writes : old.write);
        }
      }
    },
    /** The page with the newest write of an address, from a look at every page. */
    newest(address: Address): number | null {
      let found: number | null = null;
      let last = 0;
      for (const [i, cell] of cells.entries()) {
        if (cell?.address === address && cell.write > last) {
          [found, last] = [i + 1, cell.write];
        }
      }
      return found;
    },
  };
}
/** The flash after these writes, each one in a new page. */
function flashAfter(log: readonly Address[]) {
  const device = flash(12, 4);
  for (const address of log) {
    device.append(address);
  }
  return device;
}

const address = fc.constantFrom(...ADDRESSES);
const more = fc.array(address, { maxLength: 8 });
const logs = more.map((own) => [...START, ...own]);

describe("a new place for each write", () => {
  test.prop([logs])("has the newest page of each address in the map", (log) => {
    const device = flashAfter(log);
    for (const one of ADDRESSES) {
      const { to, k, there } = entryOf(log, one, log.length);
      expect([to, k, there]).toEqual([device.newest(one), 1, 1]);
    }
  });

  test.prop([logs])("has one page for each address that is not old", (log) => {
    const device = flashAfter(log);
    const newest = log.map((_, i) => newestAt(log, i + 1, log.length));
    expect(newest).toEqual(log.map((one, i) => (device.newest(one) === i + 1 ? 1 : 0)));
    expect(newest.reduce((sum, one) => sum + one, 0)).toBe(4);
  });

  test.prop([logs])("makes the same map from the pages alone, with the last one", (log) => {
    const { cells } = flashAfter(log);
    const again = new Map<string, number>();
    for (const [i, cell] of cells.entries()) {
      if (cell !== null) {
        again.set(cell.address, i + 1);
      }
    }
    for (const one of ADDRESSES) {
      expect(entryOf(log, one, log.length).to).toBe(again.get(one));
    }
  });

  test.prop([logs, fc.nat({ max: 12 })])("knows after some writes only these writes", (log, n) => {
    const known = log.slice(0, n);
    for (const one of ADDRESSES) {
      const { to, there } = entryOf(log, one, Math.min(n, log.length));
      expect(there === 0 ? null : to).toBe(flashAfter(known).newest(one));
    }
  });

  test.prop([more])("costs what the flash counts, in both ways", (own) => {
    const [place, fresh] = [flashAfter(START), flashAfter(START)];
    const before = place.work.written;
    for (const one of own) {
      place.change(one);
      fresh.append(one);
    }
    const costs = costsOf(own.length);
    expect(costs.place).toEqual({
      pages: place.work.written - before,
      blocks: place.work.emptied,
    });
    expect(costs.new).toEqual({ pages: fresh.work.written - before, blocks: fresh.work.emptied });
    // In its place, each address keeps its page.
    expect(ADDRESSES.map((one) => place.newest(one))).toEqual([1, 2, 3, 4]);
  });

  test.prop([fc.array(fc.integer({ min: 0, max: 4 }), { minLength: 8, maxLength: 8 })])(
    "takes the choices of a person up to the first page without a choice",
    (choices) => {
      const log = ownLog(choices);
      const own: Address[] = [];
      for (const choice of choices) {
        if (choice === 0) {
          break;
        }
        own.push(["A", "B", "C", "D"][choice - 1] as Address);
      }
      expect(log).toEqual(["A", "B", "C", "D", ...own]);
    },
  );
});

type Picture = Drawing<Tone>;
type Form = "drawing" | "tall";
const FORMS: readonly Form[] = ["drawing", "tall"];
const atTime = (t: number) => scene.frame(t, {}).params as unknown as FlashParams;
/** The scene as it plays, in small steps. */
const EVERY = 0.05;
const PLAYED = Array.from({ length: Math.floor(scene.duration / EVERY) }, (_, i) => {
  const { params, caption } = scene.frame(i * EVERY, {});
  return { t: i * EVERY, caption, params: params as unknown as FlashParams };
});
const FILMED = PLAYED.map(({ params: p }) => model(p));
const TRY = atTime(scene.duration - 0.1);
const ownParams = (own: readonly number[]): FlashParams => ({
  ...TRY,
  ...Object.fromEntries(OWN_PAGES.map((key, i) => [key, own[i] ?? 0])),
});
/** The writes of a person in the last step. */
const tried = fc.array(fc.integer({ min: 1, max: 4 }), { maxLength: 8 });
const labelOf = (picture: Picture, key: string): Label<Tone> | undefined =>
  labelsOf(picture).find((text) => text.key === key);

/** The words in the pages of a picture: the address, the word, and if it is bright. */
const pagesIn = (picture: Picture) =>
  Array.from({ length: 12 }, (_, i) => {
    const key = `page ${i + 1}`;
    const tile = picture.surfaces.find((one) => one.key === key);
    return tile === undefined
      ? null
      : {
          address: textOf(picture, `${key} address`),
          word: textOf(picture, `${key} word`),
          light: tile.light,
        };
  });
/** The page at which the line of an address ends, by its place. */
function endOf(picture: Picture, one: Address): number | null {
  const at = picture.lines.find(({ key }) => key === `line ${one}`)?.points.at(-1);
  if (at === undefined) {
    return null;
  }
  const page = Array.from({ length: 12 }, (_, i) => i + 1).find((n) => {
    const { left, right, top, bottom } = boxOf(picture, `place ${n}`);
    const [x, y] = at;
    return left - 0.1 <= x && x <= right + 0.1 && top - 0.1 <= y && y <= bottom + 0.1;
  });
  return page ?? null;
}
const WORDS = "sun sea cat ice dog fox owl fog sky bay elk ant".split(" ");

/** The picture at rest agrees with the other flash. */
function expectSame(picture: Picture, log: readonly Address[], map: boolean) {
  const device = flashAfter(log);
  expect(pagesIn(picture)).toEqual(
    device.cells.map((cell, i) =>
      cell === null
        ? null
        : {
            address: cell.address,
            word: WORDS[i],
            light: device.newest(cell.address) === i + 1 ? 1 : 0,
          },
    ),
  );
  if (map) {
    for (const one of ADDRESSES) {
      const page = device.newest(one);
      expect([textOf(picture, `entry ${one} page`), endOf(picture, one)]).toEqual([
        `${page}`,
        page,
      ]);
    }
  }
}

describe("the picture", () => {
  test.prop([tried])("agrees with the flash for the writes of a person", (own) => {
    const log = [...START, ...own.map((one) => ADDRESSES[one - 1] ?? "A")];
    for (const form of FORMS) {
      expectSame(model(ownParams(own))[form], log, true);
    }
  });

  it("agrees with the flash after the writes of the story", () => {
    const at = (shot: string, form: Form) => model({ ...TRY, shot: shotOf(shot) })[form];
    for (const form of FORMS) {
      expectSame(at("pages", form), ["A", "B", "C"], false);
      expectSame(at("empty takes", form), ["A", "B", "C", "D"], false);
      expectSame(at("map moves", form), ["A", "B", "C", "D", "C"], true);
      expectSame(at("two more", form), ["A", "B", "C", "D", "C", "C", "C"], true);
      expectSame(at("any order", form), [...START, "C", "C", "C", "D", "A", "B"], true);
      expectSame(at("there again", form), STORY, true);
    }
  });

  it("changes the word in its place, and no other one", () => {
    for (const form of FORMS) {
      const picture = model({ ...TRY, shot: shotOf("price") })[form];
      expect(pagesIn(picture).map((page) => page?.word)).toEqual([
        ...["sun", "sea", "dog", "ice"],
        ...Array(8).fill(undefined),
      ]);
      expect(pagesIn(model({ ...TRY, shot: shotOf("emptied") })[form])).toEqual(
        Array(12).fill(null),
      );
    }
  });

  it("has the pages in order, and more space between two blocks than between two pages", () => {
    for (const [form, from, to] of [
      ["drawing", "left", "right"],
      ["tall", "top", "bottom"],
    ] as const) {
      const picture = model(TRY)[form];
      const boxes = Array.from({ length: PAGES }, (_, i) => boxOf(picture, `place ${i + 1}`));
      const spaces = boxes.slice(1).map((box, i) => box[from] - (boxes[i]?.[to] ?? 0));
      const [inside, between] = [spaces[0] ?? 0, spaces[3] ?? 0];
      expect(inside).toBeGreaterThan(0);
      expect(between).toBeGreaterThan(3 * inside);
      for (const [i, space] of spaces.entries()) {
        expect(space).toBeCloseTo((i + 1) % 4 === 0 ? between : inside, 6);
      }
      // The number of a page is at its page.
      for (const [i, box] of boxes.entries()) {
        const [x, y] = labelOf(picture, `number ${i + 1}`)?.at ?? [0, 0];
        const [place, low, high] =
          form === "drawing" ? [x, box.left, box.right] : [y, box.top, box.bottom];
        expect(low < place && place < high).toBe(true);
      }
    }
  });

  it("makes the lost map again page by page, always with the last page that was read", () => {
    const [from, to] = [shotOf("order"), shotOf("scan")];
    for (let read = 1; read <= STORY.length; read++) {
      const shot = from + ((to - from) * read) / STORY.length;
      const picture = model({ ...TRY, shot: shot - 1e-9 }).drawing;
      const known = flashAfter(STORY.slice(0, read));
      for (const one of ADDRESSES) {
        const page = known.newest(one);
        expect(textOf(picture, `entry ${one} page`) ?? null).toBe(page === null ? null : `${page}`);
      }
      const lights = pagesIn(picture).map((page) => Math.round(page?.light ?? 0));
      expect(lights).toEqual(
        Array.from({ length: 12 }, (_, i) => {
          const cell = known.cells[i];
          return cell && known.newest(cell.address) === i + 1 ? 1 : 0;
        }),
      );
    }
  });

  it("has no map and no bright page after the loss of power", () => {
    for (const form of FORMS) {
      for (const shot of ["off", "letters", "order"]) {
        const picture = model({ ...TRY, shot: shotOf(shot) })[form];
        expect([picture.lines, textOf(picture, "name map")]).toEqual([[], undefined]);
        expect(picture.surfaces.filter(({ key }) => key.startsWith("entry"))).toEqual([]);
        expect(pagesIn(picture).map((page) => page?.light ?? 0)).toEqual(Array(12).fill(0));
      }
    }
  });

  it("has the color of the answer only for the word that the program gets", () => {
    for (const [i, { params: p }] of PLAYED.entries()) {
      const picture = FILMED[i]?.drawing;
      const bright = [...(picture?.surfaces ?? []), ...(picture?.moving?.surfaces ?? [])].filter(
        ({ tone }) => tone === "answer",
      );
      expect(bright.map(({ key }) => key)).toEqual(
        FILM.at(p.shot).read * FILM.at(p.shot).asks > 0 ? ["read"] : [],
      );
    }
    const { drawing } = model({ ...TRY, shot: shotOf("read") });
    expect([textOf(drawing, "read address"), textOf(drawing, "read word")]).toEqual(["C", "owl"]);
    const [word, program] = [boxOf(drawing, "read"), labelOf(drawing, "name program")?.at[1] ?? 0];
    expect(word.top < program && program < word.bottom).toBe(true);
  });

  /** All words that a person can see: in a page, in the memory, or on their way. */
  const tilesOf = (picture: Picture) =>
    [...picture.surfaces, ...(picture.moving?.surfaces ?? [])]
      .filter(({ key }) => /^(page|copy|next|read)/.test(key))
      .map(({ key, strength }) => {
        const { left, top } = boxOf(picture, key);
        return { key, address: textOf(picture, `${key} address`), at: [left, top], strength };
      });

  it("never lets a word come from nowhere, jump, or go away at once", () => {
    const [CLEAR, NEAR] = [0.4, 14];
    for (const form of FORMS) {
      const all = FILMED.map((m) => tilesOf(m[form]));
      const lost = all.slice(1).flatMap((now, i) => {
        const before = all[i] ?? [];
        const has = (others: typeof now, tile: (typeof now)[number]) =>
          others.some(
            (other) =>
              other.address === tile.address &&
              Math.hypot(
                (other.at[0] ?? 0) - (tile.at[0] ?? 0),
                (other.at[1] ?? 0) - (tile.at[1] ?? 0),
              ) < NEAR,
          );
        return [
          ...now.filter((tile) => tile.strength > CLEAR && !has(before, tile)),
          ...before.filter((tile) => tile.strength > CLEAR && !has(now, tile)),
        ].map(({ key }) => `${key} at ${(i * EVERY).toFixed(2)}`);
      });
      expect(lost).toEqual([]);
    }
  });

  it("never loses one of the four words while the block is empty", () => {
    const step = scene.steps[1] ?? { start: 0, end: 0 };
    for (const [i, { t }] of PLAYED.entries()) {
      if (step.start < t && t < step.end) {
        for (const form of FORMS) {
          const clear = tilesOf(FILMED[i]?.[form] ?? model(TRY).drawing).filter(
            ({ key, strength }) => key !== "next" && strength > 0.99,
          );
          expect(new Set(clear.map((tile) => tile.address))).toEqual(new Set(ADDRESSES));
        }
      }
    }
  });

  it("brings the word that is in the page after that", () => {
    for (const [i, { t }] of PLAYED.entries()) {
      const picture = FILMED[i]?.drawing ?? model(TRY).drawing;
      const word = textOf(picture, "next word");
      const { written, joined, back } = FILM.at(PLAYED[i]?.params.shot ?? 0);
      if (word !== undefined && joined === 0 && back === 0) {
        const page = Math.floor(written) + 1;
        expect([t, word]).toEqual([t, WORDS[page - 1]]);
        expect(textOf(picture, "next address")).toBe(STORY[page - 1]);
      }
    }
  });

  it("changes only the copy of the word that the program changes", () => {
    const copiesAt = (shot: string) => {
      const picture = model({ ...TRY, shot: shotOf(shot) }).drawing;
      return [1, 2, 3, 4].map((page) => textOf(picture, `copy ${page} word`));
    };
    expect(copiesAt("copies")).toEqual(["sun", "sea", "cat", "ice"]);
    expect(copiesAt("joined")).toEqual(["sun", "sea", "dog", "ice"]);
    expect(copiesAt("emptied")).toEqual(["sun", "sea", "dog", "ice"]);
  });

  it("moves a line of the map softly, and only after the word is in its page", () => {
    /** Where the lines end that a person can see. */
    const endsIn = ({ lines }: Picture) =>
      new Map(
        lines.flatMap(({ key, points, strength }) =>
          strength > 0.1 ? [[key, points.at(-1)?.[0] ?? 0] as const] : [],
        ),
      );
    type Ends = ReturnType<typeof endsIn>;
    const wayOf = (key: string, from: Ends, to: Ends) => {
      const [before, after] = [from.get(key), to.get(key)];
      return before === undefined || after === undefined ? 0 : Math.abs(after - before);
    };
    const LIMIT = 3;
    for (const [i, { t }] of PLAYED.slice(1).entries()) {
      const now = endsIn(FILMED[i + 1]?.drawing ?? model(TRY).drawing);
      for (const key of now.keys()) {
        let low = { at: t - EVERY, ends: endsIn(FILMED[i]?.drawing ?? model(TRY).drawing) };
        let high = { at: t, ends: now };
        for (let k = 0; k < 6 && wayOf(key, low.ends, high.ends) > LIMIT; k++) {
          const at = (low.at + high.at) / 2;
          const middle = { at, ends: endsIn(model(atTime(at)).drawing) };
          [low, high] =
            wayOf(key, low.ends, middle.ends) > wayOf(key, middle.ends, high.ends)
              ? [low, middle]
              : [middle, high];
        }
        expect([key, t, wayOf(key, low.ends, high.ends) > LIMIT]).toEqual([key, t, false]);
      }
    }
    // While a word is on its way, each line rests at a page with a word.
    for (const [i, { t }] of PLAYED.entries()) {
      const picture = FILMED[i]?.drawing ?? model(TRY).drawing;
      if (strengthOf({ ...picture, ...picture.moving }, "next") > 0) {
        for (const one of ADDRESSES) {
          const page = textOf(picture, `entry ${one} page`);
          expect([one, t, `${endOf(picture, one)}`]).toEqual([one, t, page ?? "null"]);
        }
      }
    }
  });

  it("makes a page bright or quiet softly", () => {
    const lightsOf = (picture: Picture) => pagesIn(picture).map((page) => page?.light);
    const fast = FILMED.slice(1).flatMap(({ drawing }, i) => {
      const before = lightsOf(FILMED[i]?.drawing ?? drawing);
      return lightsOf(drawing).flatMap((light, n) => {
        const change = Math.abs((light ?? 0) - (before[n] ?? 0));
        const isWeak = strengthOf(drawing, `page ${n + 1}`) < 0.1;
        return light === undefined || before[n] === undefined || change < 0.5 || isWeak
          ? []
          : [`page ${n + 1} at ${((i + 1) * EVERY).toFixed(2)}`];
      });
    });
    expect(fast).toEqual([]);
  });

  it("shows the costs of a person from the first moment", () => {
    const { start } = scene.steps.at(-1) ?? { start: 0 };
    for (let t = start - 0.3; t < start + 0.5; t += 0.01) {
      const { drawing } = model(atTime(t));
      expect(textOf(drawing, "cost place pages") ?? "0").toBe("0");
    }
  });

  it("writes only a page that is empty", () => {
    for (const [i, { params: p }] of PLAYED.entries()) {
      const { written, tries, joined } = FILM.at(p.shot);
      const picture = FILMED[i]?.drawing;
      const next = Math.floor(written) + 1;
      if (picture && written % 1 > 0 && tries === 0 && joined === 0 && p.shot < shotOf("away")) {
        expect(strengthOf(picture, `page ${next}`)).toBe(0);
        const before = Array.from({ length: next - 1 }, (_, n) => `page ${n + 1}`);
        expect(before.filter((key) => strengthOf(picture, key) === 0)).toEqual([]);
      }
    }
  });

  it("has a dark edge below each word that is on its way, and below no other one", () => {
    for (const [i, { t }] of PLAYED.entries()) {
      for (const form of FORMS) {
        const { surfaces = [], plates = [] } = FILMED[i]?.[form].moving ?? {};
        // A word that is still coming softly has none: the ground would hide the page below it.
        const clear = surfaces.filter(({ strength }) => strength === 1);
        expect([t, plates.map(({ key }) => key)]).toEqual([
          t,
          clear.map(({ key }) => `plate ${key}`),
        ]);
        for (const [n, { corners }] of plates.entries()) {
          const { left, top } = boxOf(FILMED[i]?.[form] ?? model(TRY)[form], clear[n]?.key ?? "");
          expect(corners[0]?.[0]).toBeLessThan(left);
          expect(corners[0]?.[1]).toBeLessThan(top);
        }
      }
    }
  });

  it("stands on a finished picture when a person goes to a step", () => {
    const shots = scene.steps.map(({ still }) => atTime(still).shot);
    expect(shots).toEqual(
      ["pages", "change", "once more", "ask", "others", "power", "own"].map((shot) => shotOf(shot)),
    );
  });

  it("keeps the new word in front of the full page", () => {
    const picture = model({ ...TRY, shot: shotOf("full") });
    const [wide, tall] = FORMS.map((form) => ({
      next: boxOf(picture[form], "next"),
      page: boxOf(picture[form], "page 3"),
    }));
    expect(wide?.next.left).toBeCloseTo(wide?.page.left ?? 0, 6);
    expect(wide?.next.bottom).toBeLessThan(wide?.page.top ?? 0);
    expect(tall?.next.top).toBeCloseTo(tall?.page.top ?? 0, 6);
    expect(tall?.next.right).toBeLessThan(tall?.page.left ?? 0);
  });

  it("has nothing else that comes or goes at once, as it plays", () => {
    const LONG = 4;
    const isTile = ({ key }: { readonly key: string }) => /^(page \d|copy|next|read)/.test(key);
    const rest = (picture: Picture): Picture => ({
      ...picture,
      surfaces: picture.surfaces.filter((one) => !isTile(one)),
      labels: picture.labels.filter((one) => !isTile(one)),
      moving: { plates: [], surfaces: [], lines: [], labels: [] },
    });
    for (const form of FORMS) {
      const pictureAt = (place: number) => rest(model(atTime(place * LONG))[form]);
      expect(jumpsOf(pictureAt, (scene.duration - 0.01) / LONG, "lines too")).toEqual([]);
    }
  });

  it("never lets a page flash", () => {
    expect(
      flashesIn(
        FILMED.map(({ drawing }) => drawing),
        5,
      ),
    ).toEqual([]);
  });

  const expectInOrder = (p: FlashParams) => {
    const { drawing, tall } = model(p);
    expect(outsideOf(drawing, 800 / 9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
    for (const picture of [drawing, tall]) {
      expect(textsOnTexts(picture)).toEqual([]);
      expect(doubleKeys(picture)).toEqual([]);
      expect(notesOnPills(picture, ["again"])).toEqual([]);
    }
  };

  it("stays inside of its edges, and no text lies on another one, as it plays", () => {
    for (const [i, { params: p }] of PLAYED.entries()) {
      if (i % 3 === 0) {
        expectInOrder(p);
      }
    }
  });

  test.prop([tried])("stays inside of its edges for each choice of the person", (own) => {
    expectInOrder(ownParams(own));
  });

  test.prop([fc.constantFrom(...PLAYED)])("says the same words in both forms", ({ params: p }) => {
    // A note has two lines on a phone.
    const wordsIn = (picture: Picture) =>
      labelsOf(picture)
        .filter(({ strength }) => strength > 0.99)
        .map(wordsOf)
        .join(" ");
    expect(wordsIn(model(p).tall)).toBe(wordsIn(model(p).drawing));
  });
});

describe("the words", () => {
  /** The last moment of each caption. */
  const last = new Map(PLAYED.map(({ caption, t }) => [caption, t] as const));
  const at = (words: string): Picture => {
    const t = last.get(words);
    if (t === undefined) {
      throw new Error(`No caption "${words}".`);
    }
    return model(atTime(t)).drawing;
  };

  it("have each note at its caption", () => {
    const told = PLAYED.flatMap(({ caption, params: p }, i) => {
      const isAtRest = PLAYED[i + 1]?.params.shot === p.shot;
      const shown = Object.entries(FILM.at(p.shot).notes).flatMap(([id, k]) =>
        k === 1 ? [id] : [],
      );
      return isAtRest ? shown.map((id) => `${caption} ${id}`) : [];
    });
    expect([...new Set(told)]).toEqual([
      "An SSD keeps its data in pages. ssd",
      "It can write an empty page. address",
      "It can only empty a whole block. block",
      "In its place? First copy the block. where",
      "Then empty the whole block. erase",
      "One new word, four pages written. read",
      "One new word, four pages written. real",
      "The old word stays in page 3. stays",
      "Now the map says: C is in page 5. layer",
      "Write C twice more. Which page? click",
      "Three new words: 3 pages, not 12. three",
      "The pages still fill in order. order",
      "The map is in memory. Power off! gone",
      "But each word keeps its address. small",
      "Power on! Now read all pages. last",
      "The map is there again. saved",
      "Click an address in the map. own",
    ]);
  });

  it("show each note one time only", () => {
    const shown = FILMED.map(
      ({ drawing }) =>
        new Set(
          drawing.labels.flatMap(({ key }) => (key.startsWith("note") ? [key.split(" ")[1]] : [])),
        ),
    );
    const comes = shown.flatMap((now, i) => [...now].filter((id) => !shown[i - 1]?.has(id)));
    expect(comes).toEqual(Object.keys(NOTES).filter((id) => id !== "full"));
  });

  it("do not ask for a click any more after the answer", () => {
    const asked = PLAYED.filter(({ params: p }) => FILM.at(p.shot).ask === 1).at(-1)?.t ?? 0;
    const { drawing } = model(atTime(asked + 0.4));
    expect(drawing.labels.filter(({ key }) => key.startsWith("note"))).toEqual([]);
  });

  it("say what the flash counts", () => {
    const costs = (picture: Picture, way: string) =>
      ["pages", "pages words", "blocks", "blocks words"]
        .map((part) => textOf(picture, `cost ${way} ${part}`))
        .join(" ");
    const [place, fresh] = [flashAfter(START), flashAfter(START)];
    place.change("C");
    fresh.append("C");
    expect([place.work, fresh.work]).toEqual([
      { read: 4, written: 4 + 4, emptied: 1 },
      { read: 0, written: 4 + 1, emptied: 0 },
    ]);
    expect(costs(at("One new word, four pages written."), "place")).toBe(
      "4 pages written 1 block emptied",
    );
    expect(NOTES.read.join(" ")).toBe("The SSD must also read the four pages first.");
    expect(costs(at("One new word, one page written."), "new")).toBe(
      "1 page written 0 blocks emptied",
    );
    for (const one of ["C", "C"] as const) {
      place.change(one);
      fresh.append(one);
    }
    expect([place.work.written - 4, fresh.work.written - 4]).toEqual([12, 3]);
    const three = at("Three new words: 3 pages, not 12.");
    expect(NOTES.three[1]).toBe(`${WORDS[4]}, ${WORDS[5]} and ${WORDS[6]}.`);
    expect(costs(three, "place")).toBe("12 pages written 3 blocks emptied");
    expect(costs(three, "new")).toBe("3 pages written 0 blocks emptied");
  });

  it("say how many pages a block has", () => {
    // As many as the flash loses when it empties the block of one page.
    const device = flash(12, 4);
    device.append("C");
    device.change("C");
    expect(NOTES.block[0]).toBe(`Here, a block has ${device.work.read} pages.`);
  });

  it("say how much one word costs in a large block", () => {
    const device = flash(512, 256);
    for (let page = 1; page <= 256; page++) {
      device.append(page === 9 ? "C" : "A");
    }
    device.change("C");
    expect(device.work.written - 256).toBe(256);
    expect(NOTES.real).toEqual(["With 256 pages in a block,", "one word needs 256 writes."]);
  });

  it("say the place of C", () => {
    const device = flashAfter([...START, "C"]);
    expect(device.newest("C")).toBe(5);
    expect(textOf(at("Now the map says: C is in page 5."), "entry C page")).toBe("5");
    expect(pagesIn(at("The old word stays in page 3."))[2]).toEqual({
      address: "C",
      word: "cat",
      light: 0,
    });
    const third = flashAfter([...START, "C", "C", "C"]);
    expect(third.newest("C")).toBe(7);
    expect(endOf(at("A read of C asks the map: page 7."), "C")).toBe(7);
  });

  it("answer the person", () => {
    const { end } = scene.steps[3] ?? { end: 0 };
    const said = (page: number) =>
      new Set(PLAYED.filter(({ t }) => t < end).map(({ t }) => scene.frame(t, { page }).caption));
    for (let page = 1; page <= 12; page++) {
      expect(said(page)).toContain(
        page === 7 ? "Yes, page 7: first 6, then 7." : `Not ${page}, but 7: first 6, then 7.`,
      );
    }
    expect(last.has("Page 7: first 6, then 7.")).toBe(true);
    // The two writes go to these pages, one after the other.
    const device = flashAfter([...START, "C"]);
    expect([device.append("C"), device.append("C")]).toEqual([6, 7]);
  });

  test.prop([tried])("say in the last step what is true", (own) => {
    const { caption } = scene.frame(scene.duration - 0.1, {
      ...Object.fromEntries(own.map((one, i) => [OWN_PAGES[i], one])),
    });
    const log = [...START, ...own.map((one) => ADDRESSES[one - 1] ?? "A")];
    const written = log.at(-1) ?? "A";
    const [now, before] = [flashAfter(log), flashAfter(log.slice(0, -1))];
    expect(caption).toBe(
      own.length === 0
        ? "Click an address in the map."
        : own.length === 8
          ? "No empty page is left."
          : `${written} is now in page ${now.newest(written)}, not in ${before.newest(written)}.`,
    );
    const { drawing } = model(ownParams(own));
    const notes = labelsOf(drawing).filter(({ key }) => key.startsWith("note"));
    const old = now.cells.filter((cell, i) => cell && now.newest(cell.address) !== i + 1).length;
    expect(notes.map(wordsOf)).toEqual(
      own.length === 0
        ? ["It gets a new word. This is a new start: 8 empty pages."]
        : own.length === 8
          ? ["To make room, it must empty a block. The newest words in it must move first."]
          : [],
    );
    expect(old).toBe(own.length);
    expect(textOf(drawing, "cost place pages")).toBe(`${4 * own.length}`);
    expect(textOf(drawing, "cost new pages")).toBe(`${own.length}`);
  });

  it("have another word for each page", () => {
    const words = Array.from({ length: PAGES }, (_, i) => wordOf(i + 1));
    expect(words).toEqual(WORDS);
    expect(new Set(words).size).toBe(PAGES);
  });
});

describe("a click", () => {
  test.prop([tried])("writes an address to the next empty page", (own) => {
    for (const form of FORMS) {
      const { areas } = model(ownParams(own))[form];
      const writes = own.length === 8 ? [] : ADDRESSES;
      expect(areas.map(({ label, set, startsAgain }) => ({ label, set, startsAgain }))).toEqual([
        ...writes.map((one, i) => ({
          label: `Write ${one} again`,
          set: { [`page${own.length + 5}`]: i + 1 },
          startsAgain: undefined,
        })),
        ...(own.length === 0
          ? []
          : [
              {
                label: "Start again",
                set: Object.fromEntries(OWN_PAGES.map((key) => [key, 0])),
                startsAgain: true,
              },
            ]),
      ]);
    }
  });

  test.prop([fc.array(fc.integer({ min: 1, max: 4 }), { minLength: 1, maxLength: 8 }), address])(
    "starts again with four words, and the next write is the only one",
    (own, one) => {
      const { areas } = model(ownParams(own)).drawing;
      const again = areas.find(({ startsAgain }) => startsAgain)?.set ?? {};
      // The page gives back each value that the area names. The others stay with the person.
      const kept = own.map((choice, i) => (`page${i + 5}` in again ? 0 : choice));
      const empty = model(ownParams(kept)).drawing;
      expect(pagesIn(empty).filter((page) => page !== null).length).toBe(4);
      const next = empty.areas.find(({ label }) => label === `Write ${one} again`)?.set ?? {};
      const picture = model({ ...ownParams(kept), ...next }).drawing;
      expectSame(picture, [...START, one], true);
    },
  );

  it("is on the entry of the address, and at the question on a page", () => {
    for (const form of FORMS) {
      const picture = model(TRY)[form];
      for (const one of ADDRESSES) {
        const corners = picture.areas.find(({ key }) => key === `write ${one}`)?.corners ?? [];
        const { left, right, top, bottom } = boxOf(picture, `entry ${one}`);
        expect(Math.min(...corners.map(([x]) => x))).toBeCloseTo(left, 6);
        expect(Math.max(...corners.map(([x]) => x))).toBeCloseTo(right, 6);
        expect(Math.min(...corners.map(([, y]) => y))).toBeCloseTo(top, 6);
        expect(Math.max(...corners.map(([, y]) => y))).toBeCloseTo(bottom, 6);
      }
      const asked = model({ ...TRY, shot: shotOf("ask") })[form];
      expect(asked.areas.map(({ set }) => set)).toEqual(
        Array.from({ length: 12 }, (_, i) => ({ page: i + 1 })),
      );
      for (const [i, { corners }] of asked.areas.entries()) {
        const { left, top } = boxOf(asked, `place ${i + 1}`);
        expect(corners[0]?.[0]).toBeCloseTo(left, 6);
        expect(corners[0]?.[1]).toBeCloseTo(top, 6);
      }
    }
  });

  it("has a place only at the question and in the last step", () => {
    for (let shot = 0; shot < shotOf("own"); shot += 0.25) {
      const { areas } = model({ ...TRY, shot }).drawing;
      expect(areas.length).toBe(shot === shotOf("ask") ? 12 : 0);
    }
    const { start } = scene.steps.at(-1) ?? { start: 0 };
    expect(model(atTime(start)).drawing.areas.length).toBe(4);
  });
});
