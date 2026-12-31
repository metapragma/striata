import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Area, type Drawing, type Label, wordsOf as textIn } from "../../math/drawing";
import { captionsOf, restsOf } from "../../test/film";
import {
  boxOf,
  doubleKeys,
  flashesIn,
  isIn,
  jumpsOf,
  labelsOf,
  lettersOf,
  notesOnPills,
  outsideOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { ANSWERS, type MovesParams, model, RIGHT, type Tone } from "./math";
import { countingIn, FILM, NOTES, shotOf } from "./math/film";
import { TALL, WIDE } from "./math/form";
import {
  ALL_PAGES,
  BLOCKS,
  type Block,
  billFor,
  blockOf,
  CASES,
  CHOICES,
  EMPTY,
  EVENTS,
  IN_BLOCK,
  isErase,
  MANY,
  manyFor,
  pagesIn,
  START,
  seenAfter,
  type Word,
} from "./math/ssd";
import { scene } from "./scene";
import { tones } from "./symbols";

/**
 * The other way: an SSD that has a state for each page and a map from each address to its page. It
 * refuses to write a full page, and it refuses to empty a block that still has a word of the map.
 * It counts its writes.
 */
function ssd(pages: number, inBlock: number) {
  const cells: ({ readonly address: string; readonly word: string } | null)[] =
    Array(pages).fill(null);
  const map = new Map<string, number>();
  let written = 0;
  const inside = (block: number) =>
    Array.from({ length: inBlock }, (_, i) => (block - 1) * inBlock + i + 1);
  return {
    cells,
    write(page: number, address: string, word: string) {
      if (cells[page - 1] !== null) {
        throw new Error(`Page ${page} is not empty.`);
      }
      cells[page - 1] = { address, word };
      map.set(address, page);
      written += 1;
    },
    empty(block: number) {
      for (const page of inside(block)) {
        const cell = cells[page - 1];
        if (cell && map.get(cell.address) === page) {
          throw new Error(`Block ${block} still has ${cell.word}.`);
        }
        cells[page - 1] = null;
      }
    },
    counts: (page: number): boolean => {
      const cell = cells[page - 1];
      return cell !== null && cell !== undefined && map.get(cell.address) === page;
    },
    inside,
    written: () => written,
    /** What a program reads at each address. */
    read: () =>
      new Map([...map].map(([address, page]) => [address, cells[page - 1]?.word] as const)),
  };
}
type Ssd = ReturnType<typeof ssd>;

/** The SSD of the story after so many events. */
function storyAt(done: number): Ssd {
  const disk = ssd(ALL_PAGES.length, IN_BLOCK);
  for (const { page, address, word } of START) {
    disk.write(page, address, word);
  }
  for (const event of EVENTS.slice(0, done)) {
    if (isErase(event)) {
      disk.empty(event.erase);
    } else {
      disk.write(event.page, event.address, event.word);
    }
  }
  return disk;
}
const DONE = Array.from({ length: EVENTS.length + 1 }, (_, i) => i);

describe("the story", () => {
  it("only writes to empty pages, and never empties a word that still counts", () => {
    for (const done of DONE) {
      const disk = storyAt(done);
      const seen = seenAfter(done).filter(({ way, there }) => way === 1 && there === 1);
      expect(seen.map(({ word }) => word.page).sort((a, b) => a - b)).toEqual(
        ALL_PAGES.filter((page) => disk.cells[page - 1] !== null),
      );
      for (const { word, counts } of seen) {
        expect(disk.cells[word.page - 1]).toEqual({ address: word.address, word: word.word });
        expect([word.word, counts === 1]).toEqual([word.word, disk.counts(word.page)]);
      }
    }
  });

  it("keeps the word of each address when it cleans", () => {
    const newest = new Map(START.map(({ address, word }) => [address, word]));
    for (const event of EVENTS) {
      if (!isErase(event)) {
        // A copy does not change what a program reads. A new word does.
        expect(newest.get(event.address) === event.word).toBe(event.from !== null);
        newest.set(event.address, event.word);
      }
    }
    expect(storyAt(EVENTS.length).read()).toEqual(newest);
  });

  it("copies each word from the block that it empties next", () => {
    for (const [i, event] of EVENTS.entries()) {
      if (!isErase(event) && event.from !== null) {
        const next = EVENTS.slice(i).find(isErase);
        expect(blockOf(event.from)).toBe(next?.erase);
        const old = storyAt(i).cells[event.from - 1];
        expect(old).toEqual({ address: event.address, word: event.word });
      }
    }
  });

  it("fills one block in each cleaning, and pays what the bill says", () => {
    const erases = EVENTS.flatMap((event) => (isErase(event) ? [event.erase] : []));
    const words = (from: number, to: number) =>
      EVENTS.slice(from, to).filter((event): event is Word => !isErase(event));
    for (const [part, copies, target] of [
      [words(0, 5), 2, 4],
      [words(5, 10), 3, 1],
    ] as const) {
      expect(new Set(part.map(({ page }) => blockOf(page)))).toEqual(new Set([target]));
      const moved = part.filter(({ from }) => from !== null).length;
      expect({ copies: moved, fresh: part.length - moved, pages: part.length }).toEqual(
        billFor(copies),
      );
    }
    expect(erases).toEqual([1, 3]);
    expect(erases.at(-1)).toBe(EMPTY);
    expect(EVENTS.length).toBe(10);
  });
});

/** An SSD that writes many new words. In each block that it empties, so many words count. */
function cleanAgain(copies: number, fresh: number): number {
  const empty = ssd(2 * IN_BLOCK, IN_BLOCK);
  const [names, written] = [Array.from({ length: IN_BLOCK }, (_, i) => `a${i}`), { fresh: 0 }];
  for (const [i, name] of names.entries()) {
    empty.write(i + 1, name, "first");
  }
  let [full, free] = [1, 2];
  const start = empty.written();
  while (written.fresh < fresh) {
    const pages = empty.inside(free);
    const kept = names.slice(0, copies);
    for (const [i, page] of pages.entries()) {
      const name = kept[i];
      if (name === undefined) {
        // A new word for one of the other addresses: so its old word does not count any more.
        empty.write(page, names[i] ?? "", `new ${page}`);
        written.fresh += 1;
      } else {
        empty.write(page, name, "first");
      }
    }
    empty.empty(full);
    [full, free] = [free, full];
  }
  return empty.written() - start;
}

describe("the price", () => {
  it("of many new words is what an SSD really writes for them", () => {
    for (const copies of CASES) {
      expect(manyFor(copies).pages).toBe(cleanAgain(copies, MANY));
      expect(manyFor(copies).blocks * billFor(copies).fresh).toBe(MANY);
    }
  });

  test.prop([fc.constantFrom(...CASES)])(
    "of one new word is 1 / (1 − u), if a part u of the block counts",
    (copies) => {
      const u = copies / IN_BLOCK;
      const { fresh, pages } = billFor(copies);
      expect(pages / fresh).toBeCloseTo(1 / (1 - u), 9);
      expect(manyFor(copies).pages / MANY).toBeCloseTo(1 / (1 - u), 9);
    },
  );

  it("falls less with each old word", () => {
    const pages = CASES.map((copies) => manyFor(copies).pages);
    expect(pages).toEqual([48, 24, 16, 12]);
    const less = pages.slice(1).map((one, i) => (pages[i] ?? 0) - one);
    expect(less).toEqual([24, 8, 4]);
  });
});

type Picture = Drawing<Tone>;
type FormName = "drawing" | "tall";
const FORMS: readonly FormName[] = ["drawing", "tall"];
const FORM_OF = { drawing: WIDE, tall: TALL } as const;
const atTime = (t: number) => scene.frame(t, {}).params as unknown as MovesParams;
const TRY = atTime(scene.duration - 0.1);
const at = (shot: string, form: FormName = "drawing"): Picture =>
  model({ ...TRY, shot: shotOf(shot) })[form];
/** The scene as it plays, in small steps. */
const EVERY = 0.05;
const PLAYED = Array.from({ length: Math.floor(scene.duration / EVERY) }, (_, i) => {
  const { params, caption } = scene.frame(i * EVERY, {});
  return { t: i * EVERY, caption, params: params as unknown as MovesParams };
});

/** What a person can set in the last step: a block, and old words in the three blocks. */
const hands = fc
  .record({
    choice: fc.constantFrom(0, 1, 2, 3),
    1: fc.subarray([1, 2, 3, 4]),
    2: fc.subarray([5, 6, 7, 8]),
    4: fc.subarray([13, 14, 15, 16]),
  })
  .map(({ choice, ...old }) => ({
    chosen: ([null, 1, 2, 4] as const)[choice] ?? null,
    old: [...old[1], ...old[2], ...old[4]],
    set: {
      chosen: choice,
      old1: maskOf(old[1]),
      old2: maskOf(old[2]),
      old4: maskOf(old[4]),
    },
  }));
/** The places in the block as the bits of a number: 1, 2, 4 and 8. */
function maskOf(pages: readonly number[]): number {
  return Number.parseInt(
    [3, 2, 1, 0].map((i) => (pages.some((page) => (page - 1) % 4 === i) ? "1" : "0")).join(""),
    2,
  );
}

const labelOf = (picture: Picture, key: string): Label<Tone> | undefined =>
  labelsOf(picture).find((text) => text.key === key);
const middleOf = (text: Label<Tone>): readonly [number, number] => {
  const [[left, top], [right, bottom]] = lettersOf(text);
  return [(left + right) / 2, (top + bottom) / 2];
};
/** The page at a place of the picture. */
const pageAt = (picture: Picture, place: readonly [number, number]): number | undefined =>
  ALL_PAGES.find((page) => isIn(place, boxOf(picture, `place ${page}`)));

const sidesOf = (corners: Area["corners"]) => {
  const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  };
};

/** What a person sees in the pages: the address, the word, the color, and if the word still counts. */
function pagesOf(picture: Picture): readonly string[] {
  // The sides of each page and the middle of each surface, one time for all pages.
  const places = ALL_PAGES.map((page) => boxOf(picture, `place ${page}`));
  const bright = picture.surfaces
    .filter(({ strength, tone }) => strength > 0.5 && tone !== "button")
    .map((surface) => {
      const { left, right, top, bottom } = sidesOf(surface.whole ?? surface.outline);
      return { surface, middle: [(left + right) / 2, (top + bottom) / 2] as const };
    });
  const seen: string[][] = ALL_PAGES.map(() => []);
  const texts = labelsOf(picture).filter(
    ({ key, strength }) => / (address|word)$/.test(key) && strength > 0.5,
  );
  for (const text of texts) {
    const middle = middleOf(text);
    seen[places.findIndex((place) => isIn(middle, place))]?.push(textIn(text));
  }
  return ALL_PAGES.map((page, i) => {
    const place = places[i];
    const on = bright.findLast(({ middle }) => place && isIn(middle, place))?.surface;
    // The last surface is on top. An empty page has its dark place on top, and no word.
    if (on?.key === `place ${page}` && seen[i]?.length === 0) {
      return on.tone === "empty" ? "" : on.tone;
    }
    if (on === undefined) {
      return "no page";
    }
    const color = on.light === 1 ? on.tone : on.light === 0 ? `old ${on.tone}` : "between";
    return `${seen[i]?.join(" ")} (${color})`;
  });
}
/** The pages of the four blocks, as a table for a person. */
const blocksOf = (picture: Picture): readonly string[] => {
  const pages = pagesOf(picture);
  return BLOCKS.map((block) =>
    pagesIn(block)
      .map((page) => pages[page - 1])
      .join(", "),
  );
};
const EMPTY_BLOCK = ", , , ";

describe("the pages", () => {
  const first = {
    fresh: "A pen (word), B cup (word), C hat (word), D key (word)",
    aged: "A pen (old word), B cup (word), C hat (old word), D key (word)",
  };
  const second = {
    fresh: "E pot (word), F net (word), G bag (word), C cap (word)",
    aged: "E pot (old word), F net (word), G bag (word), C cap (word)",
    two: "E pot (old word), F net (old word), G bag (word), C cap (word)",
    three: "E pot (old word), F net (old word), G bag (old word), C cap (word)",
  };
  const third = {
    fresh: "A ink (word), E jar (word), H fan (word), I rug (word)",
    aged: "A ink (word), E jar (word), H fan (old word), I rug (word)",
  };
  const fourth = {
    copied: "B cup (copy), D key (copy), , ",
    full: "B cup (copy), D key (copy), H saw (word), F pan (word)",
    settled: "B cup (word), D key (word), H saw (word), F pan (word)",
  };
  const next = {
    copied: "A ink (copy), E jar (copy), I rug (copy), G pin (word)",
    settled: "A ink (word), E jar (word), I rug (word), G pin (word)",
  };
  const before = [first.aged, second.aged, third.fresh, EMPTY_BLOCK];
  const after = [EMPTY_BLOCK, second.two, third.aged, fourth.settled];
  const end = [next.copied, second.three, EMPTY_BLOCK, fourth.settled];
  const last = [next.settled, second.three, EMPTY_BLOCK, fourth.settled];
  const emptied = [EMPTY_BLOCK, second.aged, third.fresh, fourth.copied];
  const written = [EMPTY_BLOCK, second.two, third.aged, fourth.full];
  const SEEN: Readonly<Record<string, readonly string[]>> = {
    full: [first.fresh, second.fresh, third.fresh, EMPTY_BLOCK],
    old: before,
    "one empty": before,
    "two new": before,
    count: before,
    copied: [
      "A pen (old word), B cup (old word), C hat (old word), D key (old word)",
      second.aged,
      third.fresh,
      fourth.copied,
    ],
    emptied,
    "new words": written,
    price: written,
    three: after,
    ask: after,
    moved: end,
    four: end,
    doubles: end,
    waited: last,
    cheaper: last,
    never: last,
    turns: last,
    own: last,
  };
  const ROWS = ["twelve", "48", "24", "16", "12", "saves", "name", "part"];

  it("have the words of the story in each shot, in both forms", () => {
    expect([...Object.keys(SEEN), ...ROWS].sort()).toEqual([...FILM.names].sort());
    for (const [shot, blocks] of Object.entries(SEEN)) {
      for (const form of FORMS) {
        expect([shot, blocksOf(at(shot, form))]).toEqual([shot, blocks]);
      }
    }
  });

  it('have the word "copy" or "new" as long as the scene talks about them', () => {
    const said = (shot: string, form: FormName) => {
      const picture = at(shot, form);
      return labelsOf(picture)
        .filter(({ key }) => key.startsWith("says"))
        .map((text) => {
          // In the wide form, the word is below its page.
          const [x, y] = middleOf(text);
          const page = pageAt(picture, [x, form === "drawing" ? y - 6 : y]);
          expect([text.key, text.parts[0]?.tone]).toEqual([
            text.key,
            form === "drawing" ? "text" : "dark",
          ]);
          return `${page} ${textIn(text)}`;
        });
    };
    const firstOnes = ["13 copy", "14 copy", "15 new", "16 new"];
    const secondOnes = ["1 copy", "2 copy", "3 copy", "4 new"];
    const expected: Readonly<Record<string, readonly string[]>> = {
      copied: firstOnes.slice(0, 2),
      emptied: firstOnes.slice(0, 2),
      "new words": firstOnes,
      price: firstOnes,
      moved: secondOnes,
      four: secondOnes,
      doubles: secondOnes,
    };
    for (const shot of FILM.names) {
      for (const form of FORMS) {
        expect([shot, said(shot, form)]).toEqual([shot, expected[shot] ?? []]);
      }
    }
  });

  it("have a line around the block that the scene talks about", () => {
    const framed = (picture: Picture) =>
      picture.lines.map(({ points, strength }) => {
        expect(strength).toBe(1);
        const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
        const sides = {
          left: Math.min(...xs),
          right: Math.max(...xs),
          top: Math.min(...ys),
          bottom: Math.max(...ys),
        };
        const inside = ALL_PAGES.filter((page) => {
          const { left, right, top, bottom } = boxOf(picture, `place ${page}`);
          return isIn([left, top], sides) && isIn([right, bottom], sides);
        });
        return inside.join(" ");
      });
    const blocks: Readonly<Record<string, Block>> = {
      "one empty": 4,
      count: 1,
      copied: 1,
      emptied: 1,
      three: 3,
      ask: 3,
      waited: 2,
      cheaper: 2,
      never: 4,
      turns: 4,
    };
    for (const shot of FILM.names) {
      const block = blocks[shot];
      for (const form of FORMS) {
        const expected = block === undefined ? [] : [pagesIn(block).join(" ")];
        expect([shot, framed(at(shot, form))]).toEqual([shot, expected]);
      }
    }
    for (const [choice, block] of CHOICES.entries()) {
      for (const form of FORMS) {
        const picture = model({ ...TRY, chosen: choice + 1 })[form];
        expect(framed(picture)).toEqual([pagesIn(block).join(" ")]);
      }
    }
  });

  it("have their names, and a person can see which pages are one block", () => {
    for (const form of FORMS) {
      const picture = at("full", form);
      for (const block of BLOCKS) {
        const boxes = pagesIn(block).map((page) => boxOf(picture, `place ${page}`));
        const sides = {
          left: Math.min(...boxes.map(({ left }) => left)),
          right: Math.max(...boxes.map(({ right }) => right)),
          top: Math.min(...boxes.map(({ top }) => top)),
          bottom: Math.max(...boxes.map(({ bottom }) => bottom)),
        };
        const name = labelOf(picture, `block ${block}`);
        expect(name && textIn(name)).toBe(`block ${block}`);
        const [x, y] = name === undefined ? [0, 0] : middleOf(name);
        expect(x > sides.left && x < sides.right).toBe(true);
        // Below its block in the wide form, and above it on a phone.
        const far = form === "drawing" ? y - sides.bottom : sides.top - y;
        expect(far > 0 && far < 10).toBe(true);
        // The pages of one block are nearer to each other than two blocks.
        const other = boxOf(picture, `place ${block === 4 ? 9 : block * IN_BLOCK + 1}`);
        const [one, two] = boxes;
        const inside = Math.max(
          (two?.left ?? 0) - (one?.right ?? 0),
          (two?.top ?? 0) - (one?.bottom ?? 0),
        );
        const outside = Math.max(
          other.left - sides.right,
          sides.left - other.right,
          other.top - sides.bottom,
          sides.top - other.bottom,
        );
        expect(inside).toBeGreaterThan(0.2);
        expect(outside).toBeGreaterThan(5 * inside);
      }
    }
  });
});

describe("the new words", () => {
  it("wait in front of the SSD with their address, and then they go to their pages", () => {
    const waiting = (shot: string, form: FormName) => {
      const picture = at(shot, form);
      return {
        name: textOf(picture, "waiting"),
        words: labelsOf(picture)
          .filter(
            ({ key, strength }) => /^(saw|pan|pin) .* (address|word)$/.test(key) && strength > 0.5,
          )
          .filter((text) => pageAt(picture, middleOf(text)) === undefined)
          .map(textIn)
          .join(" "),
      };
    };
    const none = { name: undefined, words: "" };
    for (const form of FORMS) {
      for (const shot of ["two new", "count", "copied", "emptied"]) {
        expect([shot, waiting(shot, form)]).toEqual([
          shot,
          { name: "new words", words: "H saw F pan" },
        ]);
      }
      expect(waiting("ask", form)).toEqual({ name: "new word", words: "G pin" });
      for (const shot of ["full", "old", "one empty", "new words", "price", "three", "moved"]) {
        expect([shot, waiting(shot, form)]).toEqual([shot, none]);
      }
    }
  });

  it("and the copies end in their page, and one at a time is on its way", () => {
    for (const [from, to] of [
      ["count", "new words"],
      ["ask", "moved"],
    ] as const) {
      for (let shot = shotOf(from); shot <= shotOf(to); shot += 0.02) {
        for (const form of FORMS) {
          const { moving } = model({ ...TRY, shot })[form];
          const words = (moving?.labels ?? []).filter(({ key }) => key.endsWith(" word"));
          expect(words.length).toBeLessThanOrEqual(1);
        }
      }
    }
  });
});

describe("a word on its way", () => {
  const moments = [
    ["count", "new words"],
    ["ask", "moved"],
  ].flatMap(([from = "", to = ""]) => {
    const [first, last] = [shotOf(from), shotOf(to)];
    return Array.from({ length: Math.round((last - first) / 0.01) }, (_, i) => first + i * 0.01);
  });

  it("starts at the word that it copies, or at its waiting place, and never jumps", () => {
    const STEP = 0.002;
    for (const form of FORMS) {
      for (const [from, to] of [
        ["count", "new words"],
        ["ask", "moved"],
      ] as const) {
        const [first, last] = [shotOf(from), shotOf(to)];
        const pictures = Array.from({ length: Math.round((last - first) / STEP) + 1 }, (_, i) => {
          const { surfaces, moving, ...rest } = model({ ...TRY, shot: first + i * STEP })[form];
          return { ...rest, surfaces: [...surfaces, ...(moving?.surfaces ?? [])] };
        });
        const events = from === "count" ? EVENTS.slice(0, 5) : EVENTS.slice(5);
        for (const event of events) {
          if (isErase(event)) {
            continue;
          }
          const key = `${event.word} ${event.page}`;
          const path = pictures
            .filter(({ surfaces }) => surfaces.some((one) => one.key === key))
            .map((picture) => boxOf(picture, key));
          const start = path[0];
          const [target, source] = [event.page, event.from].map((page) =>
            page === null ? undefined : boxOf(pictures[0] ?? at(from, form), `place ${page}`),
          );
          expect([key, path.at(-1)?.left, path.at(-1)?.top]).toEqual([
            key,
            target?.left,
            target?.top,
          ]);
          if (source === undefined) {
            // A new word waits above all blocks.
            expect((start?.bottom ?? 0) < boxOf(at(from, form), "place 1").top).toBe(true);
          } else {
            expect(start?.left).toBeCloseTo(source.left, 0);
            expect(start?.top).toBeCloseTo(source.top, 0);
          }
          const steps = path
            .slice(1)
            .map(({ left, top }, i) =>
              Math.hypot(left - (path[i]?.left ?? 0), top - (path[i]?.top ?? 0)),
            );
          expect([key, Math.max(...steps) < 4]).toEqual([key, true]);
          // The way has a soft end: the last steps are short.
          const stops = steps.findLastIndex((step) => step > 0);
          expect([key, (steps[stops] ?? 0) < 0.3]).toEqual([key, true]);
        }
      }
    }
  });

  it("has the color of a copy on its whole way, if it is one", () => {
    for (const shot of moments) {
      const { surfaces = [] } = model({ ...TRY, shot }).drawing.moving ?? {};
      const [word] = surfaces;
      const event = EVENTS.find((one) => !isErase(one) && `${one.word} ${one.page}` === word?.key);
      if (word !== undefined && word.strength === 1 && event !== undefined && !isErase(event)) {
        const over = surfaces.find(
          ({ key, tone }) => key === `${word.key} over` && tone === "copy",
        );
        expect([shot, (over?.strength ?? 0) > 0.8]).toEqual([shot, event.from !== null]);
      }
    }
  });

  it("has a dark ground, so a person sees its edge over the other words", () => {
    for (const shot of moments) {
      for (const form of FORMS) {
        const picture = model({ ...TRY, shot })[form];
        const { surfaces = [], plates = [] } = picture.moving ?? {};
        const words = surfaces.filter(
          ({ key, strength }) => strength === 1 && !key.endsWith("over"),
        );
        const larger = words.map(({ key }) => {
          const { left, right, top, bottom } = boxOf({ ...picture, surfaces: [...surfaces] }, key);
          return plates.some(({ corners }) => {
            const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
            return (
              Math.min(...xs) < left - 0.2 &&
              Math.max(...xs) > right + 0.2 &&
              Math.min(...ys) < top - 0.2 &&
              Math.max(...ys) > bottom + 0.2
            );
          });
        });
        expect([shot, larger]).toEqual([shot, words.map(() => true)]);
      }
    }
  });

  it("makes the older word old only when it is almost in its page", () => {
    for (const shot of moments) {
      const picture = model({ ...TRY, shot }).drawing;
      const [word] = (picture.moving?.labels ?? []).filter(({ key }) => key.endsWith(" word"));
      const [address] = (picture.moving?.labels ?? []).filter(({ key }) =>
        key.endsWith(" address"),
      );
      if (word === undefined || address === undefined) {
        continue;
      }
      const { done } = FILM.at(shot);
      const next = EVENTS[Math.floor(done)];
      const page = next !== undefined && !isErase(next) ? next.page : 0;
      const place = boxOf(picture, `place ${page}`);
      const [x, y] = middleOf(word);
      const isNear = x > place.left && x < place.right && y > place.top && y < place.bottom;
      const old = seenAfter(Math.floor(done)).find(
        (one) => one.word.address === textIn(address) && one.counts === 1 && one.way === 1,
      );
      const key = `${old?.word.word} ${old?.word.page}`;
      const { light } = picture.surfaces.find((one) => one.key === key) ?? { light: -1 };
      expect([shot, key, isNear || light === 1]).toEqual([shot, key, true]);
    }
  });
});

describe("the sentence about the price", () => {
  it("has the pages that were written, and a ? before the answer", () => {
    const expected: Readonly<Record<string, string>> = {
      price: "4 pages written for 2 new words",
      ask: "? pages written for 1 new word",
      four: "4 pages written for 1 new word",
      doubles: "4 pages written for 1 new word",
    };
    for (const shot of FILM.names) {
      for (const form of FORMS) {
        const bills = labelsOf(at(shot, form)).filter(({ key }) => key.startsWith("bill"));
        expect([shot, bills.map(textIn)]).toEqual([
          shot,
          expected[shot] === undefined ? [] : [expected[shot]],
        ]);
        // Only the number has the color of the answer.
        expect(bills.flatMap(({ parts }) => parts.map(({ tone }) => tone))).toEqual(
          bills.length === 0 ? [] : ["answer", "text"],
        );
      }
    }
  });

  it("never gives the answer before the person has answered", () => {
    for (const { params: p } of PLAYED.filter(({ caption }) =>
      caption.startsWith("Empty block 3"),
    )) {
      const words = labelsOf(model(p).drawing).map(textIn).join(" ");
      expect(words).not.toMatch(/4 pages/);
    }
  });
});

describe("the rows for twelve new words", () => {
  const ROWS_AT = ["twelve", "48", "24", "16", "12"];
  const cellsOf = (picture: Picture, row: number) =>
    picture.surfaces
      .filter(({ key }) => key.startsWith(`page ${row} `))
      .map(({ key, tone, strength, light }) => ({ tone, strength, light, ...boxOf(picture, key) }));
  /** The first block of the first row is the block of the last cleaning. */
  const morphOf = (picture: Picture) =>
    ["ink 1", "jar 2", "rug 3", "pin 4"].map((key) => {
      const tones = picture.surfaces.filter((one) => one.key === key || one.key === `${key} over`);
      const top = tones.findLast(({ strength }) => strength === 1);
      return { tone: top?.tone, strength: 1, light: top?.light, ...boxOf(picture, key) };
    });

  it("have one page for each page that is written, and the copies of a block come first", () => {
    for (const form of FORMS) {
      const picture = at("saves", form);
      const starts: number[] = [];
      for (const [row, copies] of CASES.entries()) {
        const cells = [...(row === 0 ? morphOf(picture) : []), ...cellsOf(picture, row)];
        const { pages, blocks } = manyFor(copies);
        expect(cells.length).toBe(pages);
        expect(cells.every(({ strength, light }) => strength === 1 && light === 1)).toBe(true);
        const tones = cells.map(({ tone }) =>
          tone === "copy" ? "c" : tone === "word" ? "n" : "?",
        );
        const block = "c".repeat(copies) + "n".repeat(IN_BLOCK - copies);
        expect(tones.join("")).toBe(block.repeat(blocks));
        expect(tones.filter((tone) => tone === "n").length).toBe(MANY);
        // All pages have the same size and the same way between them, with more space between blocks.
        const steps = cells.slice(1).map(({ left }, i) => left - (cells[i]?.left ?? 0));
        const [inside, outside] = [steps[0] ?? 0, steps[IN_BLOCK - 1] ?? 0];
        const width = (cells[0]?.right ?? 0) - (cells[0]?.left ?? 0);
        expect(inside > width && outside > inside + 0.3).toBe(true);
        for (const [i, step] of steps.entries()) {
          expect(step).toBeCloseTo((i + 1) % IN_BLOCK === 0 ? outside : inside, 6);
        }
        for (const cell of cells) {
          expect(cell.right - cell.left).toBeCloseTo(width, 6);
          expect(cell.top).toBeCloseTo(cells[0]?.top ?? 0, 6);
        }
        starts.push(cells[0]?.left ?? 0);
      }
      for (const start of starts) {
        expect(start).toBeCloseTo(starts[0] ?? 0, 6);
      }
    }
  });

  it("have their names and their number", () => {
    for (const form of FORMS) {
      const picture = at("saves", form);
      const texts = CASES.map((_, row) =>
        ["case", "parts", "pages", "saved"].map((key) => textOf(picture, `${key} ${row}`)),
      );
      expect(texts).toEqual([
        ["3 of 4 count", "36 copies, 12 new", "48", undefined],
        ["2 of 4 count", "12 copies, 12 new", "24", "saves 24"],
        ["1 of 4 counts", "4 copies, 12 new", "16", "saves 8"],
        ["0 of 4 count", "12 new", "12", "saves 4"],
      ]);
      for (const [row, copies] of CASES.entries()) {
        const { top, bottom, right } = boxOf(picture, `page ${row} ${manyFor(copies).pages}`);
        const [number, less] = [labelOf(picture, `pages ${row}`), labelOf(picture, `saved ${row}`)];
        const [x, y] = number === undefined ? [0, 0] : middleOf(number);
        expect(top < y && y < bottom).toBe(true);
        expect(x > right && x < right + 12).toBe(true);
        expect(less === undefined || middleOf(less)[0] > x).toBe(true);
        for (const key of ["case", "parts"]) {
          const name = labelOf(picture, `${key} ${row}`);
          const [[, up], [end]] =
            name === undefined
              ? [
                  [0, 0],
                  [0, 0],
                ]
              : lettersOf(name);
          const start = boxOf(picture, `page ${row} ${IN_BLOCK + 1}`);
          // Left of its row in the wide form, and above it on a phone.
          const beside = end < start.left - (start.right - start.left) * IN_BLOCK;
          expect([key, row, form === "drawing" ? beside : up < top]).toEqual([key, row, true]);
        }
      }
    }
  });

  it("come one after the other", () => {
    for (const [there, shot] of ROWS_AT.entries()) {
      for (const form of FORMS) {
        const picture = at(shot, form);
        const shown = CASES.filter((_, row) => textOf(picture, `pages ${row}`) !== undefined);
        expect([shot, shown]).toEqual([shot, CASES.slice(0, there)]);
        const cells = CASES.map((_, row) => cellsOf(picture, row).length > 0);
        expect([shot, cells]).toEqual([shot, CASES.map((_, row) => row < there)]);
        expect(labelsOf(picture).some(({ key }) => key.startsWith("saved"))).toBe(false);
      }
    }
  });

  it("start with the block of the last cleaning: it gets small and goes there", () => {
    const [from, to] = [shotOf("doubles"), shotOf("twelve")];
    for (const form of FORMS) {
      const [before, after] = [from + 0.001, to].map((shot) =>
        morphOf(model({ ...TRY, shot })[form]),
      );
      const start = at("doubles", form);
      for (const page of pagesIn(1)) {
        const place = boxOf(start, `place ${page}`);
        const small = before?.[page - 1];
        expect(small?.left).toBeCloseTo(place.left, 1);
        expect(small?.top).toBeCloseTo(place.top, 1);
        expect(small?.right).toBeCloseTo(place.right, 1);
        const next = boxOf(at("48", form), `page 0 ${page + IN_BLOCK}`);
        expect(after?.[page - 1]?.top).toBeCloseTo(next.top, 6);
      }
      // On the way back, the copies keep their color as long as the rows are there.
      for (let shot = shotOf("part"); shot < shotOf("waited") - 0.6; shot += 0.05) {
        const { surfaces } = model({ ...TRY, shot })[form];
        const over = surfaces.filter(({ key }) => key.endsWith(" over"));
        expect(over.length).toBe(3);
        expect(over.every(({ strength }) => strength > 0.55)).toBe(true);
      }
      // Nothing else of the SSD is there then.
      expect(at("twelve", form).surfaces.map(({ key }) => key.replace(" over", ""))).toEqual([
        "ink 1",
        "ink 1",
        "jar 2",
        "jar 2",
        "rug 3",
        "rug 3",
        "pin 4",
      ]);
    }
  });
});

describe("the picture of the person", () => {
  /** The SSD at the end, after newer words came for these pages. They are on another disk here. */
  const afterClicks = (old: readonly number[]) => {
    const disk = storyAt(EVENTS.length);
    // A click on a word that is old already does nothing.
    const gone = new Set(old.filter(disk.counts).map((page) => disk.cells[page - 1]?.address));
    return (page: number): boolean =>
      disk.counts(page) && !gone.has(disk.cells[page - 1]?.address ?? "");
  };
  const wordAt = (page: number): string => {
    const cell = storyAt(EVENTS.length).cells[page - 1];
    return `${cell?.address} ${cell?.word}`;
  };

  test.prop([hands])("has the words that the person made old", ({ old, set }) => {
    const counts = afterClicks(old);
    for (const form of FORMS) {
      const pages = pagesOf(model({ ...TRY, ...set })[form]);
      for (const page of CHOICES.flatMap(pagesIn)) {
        const color = counts(page) ? "word" : "old word";
        expect(pages[page - 1]).toBe(`${wordAt(page)} (${color})`);
      }
    }
  });

  test.prop([hands])(
    "has the copies in the empty block, and then the new words",
    ({ chosen, old, set }) => {
      const counts = afterClicks(old);
      const m = model({ ...TRY, ...set });
      const copies = chosen === null ? [] : pagesIn(chosen).filter(counts);
      expect(m.chosen).toBe(chosen);
      for (const form of FORMS) {
        const plan = pagesOf(m[form]).slice(8, 12);
        const expected = [
          ...copies.map((page) => `${wordAt(page)} (copy)`),
          ...Array(IN_BLOCK - copies.length).fill("new (word)"),
        ];
        expect(plan).toEqual(chosen === null ? ["", "", "", ""] : expected);
        const said = labelsOf(m[form]).filter(({ key }) => key.startsWith("says"));
        expect(said.map(textIn)).toEqual(copies.map(() => "copy"));
        const fresh = IN_BLOCK - copies.length;
        expect(textOf(m[form], "bill own")).toBe(
          chosen === null
            ? undefined
            : `${IN_BLOCK} pages written for ${fresh} new ${fresh === 1 ? "word" : "words"}`,
        );
      }
      expect(countingIn(chosen ?? 1, old).length).toBe(pagesIn(chosen ?? 1).filter(counts).length);
    },
  );

  test.prop([hands])("says what the choice costs", ({ chosen, old, set }) => {
    const { caption } = scene.frame(scene.duration - 0.1, set);
    const counts = afterClicks(old);
    const copies = chosen === null ? null : pagesIn(chosen).filter(counts).length;
    const captions = [
      "No copy, so 4 new words.",
      "1 copy, so 3 new words.",
      "2 copies, so 2 new words.",
      "3 copies, so 1 new word.",
      "4 copies: no page for a new word.",
    ];
    expect(caption).toBe(copies === null ? "Which block would you empty?" : captions[copies]);
    for (const form of FORMS) {
      const note = labelsOf(model({ ...TRY, ...set })[form])
        .filter(({ key }) => key.startsWith("note"))
        .map(textIn)
        .join(" ");
      expect(note).toBe(
        copies === null
          ? "Choose a block. Or click a word: it gets old, as if a newer word came."
          : copies === 0
            ? "No word of it counts any more. It is the best block to empty."
            : copies === IN_BLOCK
              ? "All its words count, so it gives no room. Click one of them: then it is old."
              : "Block 3 has what the SSD would write. Click a word in the frame: it gets old.",
      );
    }
  });

  /** The one area at the middle of a surface, and what a click there does. */
  const clickOn = (picture: Picture, key: string): Area | undefined => {
    const { left, right, top, bottom } = boxOf(picture, key);
    const middle = [(left + right) / 2, (top + bottom) / 2] as const;
    const found = picture.areas.filter(({ corners }) => isIn(middle, sidesOf(corners)));
    expect(found.length).toBeLessThanOrEqual(1);
    return found[0];
  };

  test.prop([hands])("changes with a click on a word, and a second click takes it back", (own) => {
    const counts = afterClicks(own.old);
    const atEnd = storyAt(EVENTS.length);
    for (const form of FORMS) {
      const params = { ...TRY, ...own.set };
      const picture = model(params)[form];
      const before = pagesOf(picture);
      for (const page of ALL_PAGES) {
        const area = clickOn(picture, `place ${page}`);
        // Nobody can bring a word back that was old before the person came.
        if (blockOf(page) === EMPTY || !atEnd.counts(page)) {
          expect(area).toBe(undefined);
          continue;
        }
        const word = wordAt(page).split(" ")[1];
        expect(area?.label).toBe(
          counts(page)
            ? `A newer word came for ${word}: it is old`
            : `Take the newer word back: ${word} counts again`,
        );
        const next = pagesOf(model({ ...params, ...area?.set })[form]);
        const now = `${wordAt(page)} (${counts(page) ? "old word" : "word"})`;
        // All other pages look as before. The empty block can have other copies.
        const seen = (pages: readonly string[]) =>
          CHOICES.flatMap(pagesIn).map((i) => pages[i - 1]);
        expect([page, seen(next)]).toEqual([page, seen(before.with(page - 1, now))]);
      }
    }
  });

  test.prop([hands])("changes with a click on a button", ({ chosen, old, set }) => {
    for (const form of FORMS) {
      const params = { ...TRY, ...set };
      const picture = model(params)[form];
      const buttons = picture.surfaces.filter(({ tone }) => tone === "button");
      const isStart = chosen === null && old.length === 0;
      const words = buttons.map(({ key }) => textOf(picture, key));
      expect(words).toEqual([
        ...CHOICES.map(() => "Empty it"),
        ...(isStart ? [] : ["Start again"]),
      ]);
      for (const [i, block] of CHOICES.entries()) {
        const button = buttons[i]?.key ?? "";
        const area = clickOn(picture, button);
        expect([area?.label, area?.pressed]).toEqual([
          `Empty it: block ${block}`,
          chosen === block,
        ]);
        const next = model({ ...params, ...area?.set });
        expect(next.chosen).toBe(block);
        expect(pagesOf(next[form]).slice(0, 8)).toEqual(pagesOf(picture).slice(0, 8));
        // The button is at its block.
        const [one, first, last] = [
          button,
          `place ${pagesIn(block)[0]}`,
          `place ${pagesIn(block)[3]}`,
        ].map((key) => boxOf(picture, key));
        const far =
          form === "drawing"
            ? (one?.top ?? 0) - (last?.bottom ?? 0)
            : (first?.top ?? 0) - (one?.bottom ?? 0);
        // There is room for the line around the block, and for the line around the block above.
        const { line } = FORM_OF[form];
        expect(far > line.out + line.width / 2 && far < 10).toBe(true);
        if (form === "tall" && block === 4) {
          const above = boxOf(picture, "place 8");
          expect((one?.top ?? 0) - above.bottom).toBeGreaterThan(line.out + line.width / 2);
        }
        expect((one?.left ?? 0) >= (first?.left ?? 0) - 0.01).toBe(true);
        expect((one?.right ?? 0) <= (last?.right ?? 0) + 0.01).toBe(true);
      }
      if (!isStart) {
        const again = clickOn(picture, buttons.at(-1)?.key ?? "");
        expect(again?.startsAgain).toBe(true);
        expect(blocksOf(model({ ...params, ...again?.set })[form])).toEqual(
          blocksOf(model(TRY)[form]),
        );
      }
      const labels = picture.areas.map(({ label }) => label);
      expect(new Set(labels).size).toBe(labels.length);
      expect(picture.areas.every(({ tabStop }) => tabStop)).toBe(true);
    }
  });

  it("is there only in the last step", () => {
    for (const shot of FILM.names) {
      for (const form of FORMS) {
        expect(at(shot, form).areas.length > 0).toBe(shot === "own");
      }
    }
  });
});

describe("the picture", () => {
  it("has the two colors of the words, and cream only for the price", () => {
    expect([tones.word, tones.copy, tones.answer]).toEqual(["sym-1", "sym-2", "sym-3"]);
    const others = Object.entries(tones).filter(([tone]) => tone !== "answer");
    expect(others.some(([, token]) => token === "sym-3")).toBe(false);
    for (const shot of FILM.names) {
      for (const form of FORMS) {
        const { surfaces, lines, ...picture } = at(shot, form);
        const cream = labelsOf({ ...picture, surfaces, lines }).filter(({ parts }) =>
          parts.some(({ tone }) => tone === "answer"),
        );
        expect(cream.every(({ key }) => key.startsWith("bill"))).toBe(true);
        expect([...surfaces, ...lines].some(({ tone }) => tone === "answer")).toBe(false);
      }
    }
  });

  it("has dark words on bright pages, and light words on old ones", () => {
    for (const shot of FILM.names) {
      for (const form of FORMS) {
        const picture = at(shot, form);
        for (const text of labelsOf(picture)) {
          const [, name] = /^(.*) (address|word)$/.exec(text.key) ?? [];
          if (name !== undefined) {
            const { light } = picture.surfaces.find(({ key }) => key === name) ?? { light: -1 };
            const ink = light === 1 ? "dark" : "text";
            expect([shot, text.key, text.parts[0]?.tone]).toEqual([shot, text.key, ink]);
          }
        }
      }
    }
  });

  it("stands on a finished picture when a person goes to a step", () => {
    const shots = scene.steps.map(({ still }) => atTime(still).shot);
    expect(shots.every(Number.isInteger)).toBe(true);
  });

  it("has nothing that comes or goes at once, as it plays", () => {
    const LONG = 4;
    for (const form of FORMS) {
      const pictureAt = (place: number) => model(atTime(place * LONG))[form];
      expect(jumpsOf(pictureAt, (scene.duration - 0.01) / LONG, "lines too")).toEqual([]);
    }
  });

  it("never lets a page flash", () => {
    for (const form of FORMS) {
      expect(
        flashesIn(
          PLAYED.map(({ params: p }) => model(p)[form]),
          5,
        ),
      ).toEqual([]);
    }
  });

  const expectInOrder = (p: MovesParams) => {
    const { drawing, tall } = model(p);
    expect(outsideOf(drawing, 800 / 9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
    for (const picture of [drawing, tall]) {
      expect(textsOnTexts(picture)).toEqual([]);
      expect(doubleKeys(picture)).toEqual([]);
      expect(notesOnPills(picture, ["place", "empty", "again"])).toEqual([]);
    }
  };

  it("stays inside of its edges, and no text lies on another one, as it plays", () => {
    for (const [i, { params: p }] of PLAYED.entries()) {
      if (i % 3 === 0) {
        expectInOrder(p);
      }
    }
  });

  test.prop([hands])("stays inside of its edges for each choice of the person", ({ set }) => {
    expectInOrder({ ...TRY, ...set });
  });

  it("has each word inside of its page", () => {
    for (const shot of FILM.names) {
      for (const form of FORMS) {
        const picture = at(shot, form);
        for (const text of labelsOf(picture)) {
          const [, name] = /^(.*) (address|word)$/.exec(text.key) ?? [];
          if (name !== undefined) {
            const { left, right, top, bottom } = boxOf(picture, name);
            const [[a, b], [c, d]] = lettersOf(text);
            const free = Math.min(a - left, right - c, b - top, bottom - d);
            expect([shot, text.key, free > 0.25]).toEqual([shot, text.key, true]);
          }
        }
      }
    }
  });

  test.prop([fc.constantFrom(...PLAYED)])("says the same words in both forms", ({ params: p }) => {
    // On a phone, a note has two lines, and the order of the texts is the same.
    const wordsIn = (picture: Picture) =>
      labelsOf(picture)
        .filter(({ strength }) => strength > 0.99)
        .map(textIn)
        .join(" ");
    expect(wordsIn(model(p).tall)).toBe(wordsIn(model(p).drawing));
  });
});

describe("the words", () => {
  const story: Readonly<Record<string, readonly (readonly [caption: string, shot: string])[]>> = {
    full: [
      ["This SSD is almost full.", "full"],
      ["Three of its words are old.", "old"],
      ["Only block 4 is empty.", "one empty"],
    ],
    room: [
      ["Two new words need pages.", "two new"],
      ["Empty block 1? Two words count.", "count"],
      ["So first copy them to block 4.", "copied"],
      ["Now empty block 1.", "emptied"],
      ["In block 4, two pages are left.", "new words"],
      ["So each new word costs 2 writes.", "price"],
    ],
    three: [
      ["In block 3, three words count.", "three"],
      ["Empty block 3: how many writes?", "ask"],
      ["4 writes: 3 copies and pin.", "four"],
      ["If 3 count, not 2, it costs double.", "doubles"],
    ],
    twelve: [
      ["What do 12 new words cost?", "twelve"],
      ["If 3 of 4 count: 48 pages.", "48"],
      ["If 2 of 4 count: 24 pages.", "24"],
      ["If 1 of 4 counts: 16 pages.", "16"],
      ["If none counts: 12 pages.", "12"],
      ["Each next old word saves less.", "saves"],
      ["48 for 12: write amplification 4.", "name"],
      ["If a part u counts: 1 / (1 − u).", "part"],
    ],
    waits: [
      ["Block 2 waited: only cap counts.", "waited"],
      ["So waiting makes it cheaper.", "cheaper"],
      ["But if these words never change?", "never"],
      ["So an SSD must move them, too.", "turns"],
    ],
    try: [["Which block would you empty?", "own"]],
  };

  it("tell the story, and each caption has its picture", () => {
    for (const { id } of scene.steps) {
      expect([id, captionsOf(scene, id)]).toEqual([id, story[id]?.map(([caption]) => caption)]);
    }
    const pairs = Object.values(story).flat();
    expect([...restsOf(scene)]).toEqual(pairs.map(([caption, shot]) => [caption, shotOf(shot)]));
    // "moved" is on the way from the question to the answer.
    const inside = ["moved"];
    expect(pairs.map(([, shot]) => shot)).toEqual(
      FILM.names.filter((name) => !inside.includes(name)),
    );
  });

  it("come with the start of the motion to their picture", () => {
    const captionAt = new Map(
      Object.values(story)
        .flat()
        .map(([caption, shot]) => [shot, caption]),
    );
    captionAt.set("moved", captionAt.get("four") ?? "");
    for (const { t, caption, params: p } of PLAYED) {
      // The first moment of a beat still has the shot before.
      const name = FILM.names[Math.ceil(p.shot)] ?? "";
      if (!Number.isInteger(p.shot)) {
        expect([t, caption]).toEqual([t, captionAt.get(name)]);
      }
    }
  });

  it("answer the person", () => {
    const { still } = scene.steps.find(({ id }) => id === "three") ?? { still: 0 };
    const asks = PLAYED.filter(({ caption }) => caption.startsWith("Empty block 3"));
    const t = (asks.at(-1)?.t ?? still) + 1;
    expect(ANSWERS[ANSWERS.length - 1]).toBe(`${RIGHT}`);
    expect(
      [{}, { says: 1 }, { says: 2 }, { says: 3 }].map((set) => scene.frame(t, set).caption),
    ).toEqual([
      "4 writes: 3 copies and pin.",
      "Not 2, but 4: 3 copies and pin.",
      "Not 3, but 4: 3 copies and pin.",
      "Yes, 4 writes: 3 copies and pin.",
    ]);
  });

  it("have each note at its caption", () => {
    const told = PLAYED.flatMap(({ caption, params: p }, i) => {
      const isAtRest = PLAYED[i + 1]?.params.shot === p.shot;
      const shown = Object.entries(FILM.at(p.shot).notes).flatMap(([id, k]) =>
        k === 1 ? [id] : [],
      );
      return isAtRest ? shown.map((id) => `${id}: ${caption}`) : [];
    });
    expect([...new Set(told)]).toEqual([
      "address: This SSD is almost full.",
      "newer: Three of its words are old.",
      "erase: Only block 4 is empty.",
      "keep: Two new words need pages.",
      "newest: Empty block 1? Two words count.",
      "replaced: In block 4, two pages are left.",
      "both: So each new word costs 2 writes.",
      "dearer: In block 3, three words count.",
      "takes: Empty block 3: how many writes?",
      "doubles: If 3 count, not 2, it costs double.",
      "many: What do 12 new words cost?",
      "many: If 3 of 4 count: 48 pages.",
      "saves: Each next old word saves less.",
      "name: 48 for 12: write amplification 4.",
      "part: If a part u counts: 1 / (1 − u).",
      "waited: Block 2 waited: only cap counts.",
      "spare: So waiting makes it cheaper.",
      "wear: But if these words never change?",
      "often: So an SSD must move them, too.",
      "own: Which block would you empty?",
    ]);
  });

  it("name the words that the pages have", () => {
    const pagesAt = (done: number) => {
      const disk = storyAt(done);
      return ALL_PAGES.map((page) => ({
        page,
        cell: disk.cells[page - 1],
        counts: disk.counts(page),
      }));
    };
    const counting = (done: number, block: number) =>
      pagesAt(done).flatMap(({ page, cell, counts }) =>
        cell && counts && blockOf(page) === block ? [cell] : [],
      );
    /** The old words, with the word that is now at their address. */
    const replaced = (done: number) =>
      pagesAt(done).flatMap(({ cell, counts }) =>
        cell && !counts ? [`${storyAt(done).read().get(cell.address)} for ${cell.word}`] : [],
      );
    expect(replaced(0)).toEqual(["ink for pen", "cap for hat", "jar for pot"]);
    expect(NOTES.newer.join(" ")).toContain(`${replaced(0).join(", ")}.`);
    const [b, d] = counting(0, 1);
    expect(NOTES.newest.join(" ")).toBe(
      `${b?.word} and ${d?.word} are still the newest words at ${b?.address} and ${d?.address}.`,
    );
    const now = replaced(5).filter((one) => !replaced(0).includes(one));
    expect(now.sort()).toEqual(["pan for net", "saw for fan"]);
    expect(NOTES.replaced.join(" ")).toBe(
      "saw goes to H, and pan goes to F. So fan and net are old now.",
    );
    expect(counting(5, 3).length).toBe(3);
    expect(counting(EVENTS.length, 2).map(({ word }) => word)).toEqual(["cap"]);
    const second = pagesAt(EVENTS.length).filter(
      ({ page, counts }) => blockOf(page) === 2 && !counts,
    );
    expect(second.map(({ cell }) => `${cell?.address} ${cell?.word}`)).toEqual([
      "E pot",
      "F net",
      "G bag",
    ]);
    expect(NOTES.waited.join(" ")).toBe("pan and pin came to F and G. So net and bag are old.");
  });

  it("have notes that agree with the numbers", () => {
    const [two, three] = [billFor(2), billFor(3)];
    expect([two.pages / two.fresh, three.pages / three.fresh]).toEqual([2, 4]);
    const [most, half, less, least] = CASES.map((copies) => manyFor(copies).pages);
    // The caption with the name, and the example of its formula.
    expect((most ?? 0) / MANY).toBe(4);
    expect(1 / (1 - 3 / 4)).toBe((most ?? 0) / MANY);
    expect(NOTES.part.join(" ")).toContain("¾ of the emptied block counts.");
    expect(NOTES.part.join(" ")).toContain("1 / (1 − ¾) = 4.");
    // Block 2 has fewer words that count than block 3 then.
    const { counts, inside } = storyAt(5);
    expect(inside(2).filter(counts).length).toBeLessThan(inside(3).filter(counts).length);
    expect(NOTES.dearer.join(" ")).toContain("Block 2 would be cheaper to empty.");
    // The empty block takes the copies: block 4 in the first cleaning, and block 1 in the second one.
    const isFree = (done: number, block: number) =>
      storyAt(done)
        .inside(block)
        .every((page) => storyAt(done).cells[page - 1] === null);
    expect([0, 5, EVENTS.length].map((done) => BLOCKS.filter((one) => isFree(done, one)))).toEqual([
      [4],
      [1],
      [EMPTY],
    ]);
    expect(NOTES.keep.join(" ")).toContain("must not use up block 4:");
    expect(NOTES.takes.join(" ")).toBe("Block 1 is the empty one now. So the copies go there.");
    // Block 3 is the empty one when a note calls it spare.
    expect(NOTES.spare.join(" ")).toContain(`like block ${EMPTY}.`);
    // All words of the block in the frame count, so nobody would choose it.
    const last = storyAt(EVENTS.length);
    expect(last.inside(4).every(last.counts)).toBe(true);
    expect(NOTES.doubles.join(" ")).toBe(
      "2 of 4 still count: 2 writes for a new word. 3 of 4 still count: 4 writes.",
    );
    expect(NOTES.both.join(" ")).toContain(`asked for ${two.fresh} pages.`);
    expect(NOTES.both.join(" ")).toContain(`the ${two.copies} copies.`);
    expect(NOTES.many.join(" ")).toBe(
      `Each new block is filled like this one: ${three.copies} copies and ${three.fresh} new word.`,
    );
    expect(NOTES.name.join(" ")).toBe(
      "Write amplification: the pages written for each page the program asked for.",
    );
    expect([(half ?? 0) / (most ?? 1), 1 - (least ?? 0) / (less ?? 1)]).toEqual([1 / 2, 1 / 4]);
    expect(NOTES.saves.join(" ")).toBe(
      "From 3 to 2 that count: half the writes. From 1 to 0: only a quarter less.",
    );
  });
});
