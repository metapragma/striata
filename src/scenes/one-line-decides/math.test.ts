import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing } from "../../math/drawing";
import { type Disk, DONE, repaired } from "../../math/recovery/disk";
import { restsOf } from "../../test/film";
import { boxOf, doubleKeys, jumpsOf, labelsOf, outsideOf, textOf } from "../../test/picture";
import { model, type OneLineParams } from "./math";
import { film, onDisk } from "./math/film";
import {
  allowed,
  type Down,
  diskAt,
  EARLY_PAGES,
  firstPlace,
  HALF_PLACE,
  IN_ORDER,
  LATE_PAGES,
  LONG,
  linesAt,
  MANY,
  NEVER,
  NEW,
  OLD,
  PAGES,
  PLACES,
  TOO_EARLY,
  turnsAt,
} from "./math/story";
import { scene } from "./scene";

const NOBODY: OneLineParams = { shot: 0, disk: 0, place: 0, shop: NEVER, web: NEVER, early: 0 };
const at = (shot: string, person: Partial<OneLineParams> = {}) =>
  model({ ...NOBODY, ...person, shot: film.numberOf(shot) });
const both = ({ drawing, tall }: ReturnType<typeof model>) =>
  [
    [drawing, 800 / 9],
    [tall, 40],
  ] as const;

/** All ways in which the two pages can go down, each after its own line. */
const downs = (log: typeof IN_ORDER): readonly Down[] =>
  [...PLACES, NEVER].flatMap((shop) =>
    [...PLACES, NEVER]
      .map((web) => ({ shop, web }))
      .filter((down) => PAGES.every((page) => down[page] >= firstPlace(log, page))),
  );

describe("a crash at each place", () => {
  it("leaves all new prices after the last line, and all old prices before it", () => {
    // 4 places for the page of the shop, 3 for the page of the web, and 4 crash places.
    expect(downs(IN_ORDER)).toHaveLength(4 * 3);
    for (const down of downs(IN_ORDER)) {
      for (const place of PLACES) {
        const price = place > IN_ORDER.indexOf(DONE) ? NEW : OLD;
        expect(repaired(diskAt(IN_ORDER, down, place)), `${JSON.stringify(down)} ${place}`).toEqual(
          { shop: price, web: price },
        );
      }
    }
  });

  it("leaves half of the change at one place only, if the last line goes down too early", () => {
    for (const down of downs(TOO_EARLY)) {
      const half = PLACES.filter((place) => {
        const { shop, web } = repaired(diskAt(TOO_EARLY, down, place));
        return shop !== web;
      });
      expect(half).toEqual([HALF_PLACE]);
      expect(repaired(diskAt(TOO_EARLY, down, HALF_PLACE))).toEqual({ shop: NEW, web: OLD });
    }
  });

  it("turns the result of both pages at the last line, and never at two places in the right order", () => {
    expect(PAGES.map((page) => turnsAt(IN_ORDER, page))).toEqual([3, 3]);
    expect(PAGES.map((page) => turnsAt(TOO_EARLY, page))).toEqual([HALF_PLACE, 3]);
  });

  it("finds the lines that are on the disk", () => {
    expect(PLACES.map((place) => linesAt(IN_ORDER, place).filter(Boolean).length)).toEqual(PLACES);
    // The names of the lines stay in the normal order: shop, web, last line.
    expect(linesAt(TOO_EARLY, HALF_PLACE)).toEqual([true, false, true]);
  });
});

test.prop([fc.constantFrom(...PLACES, NEVER), fc.constantFrom(...PLACES, NEVER), fc.boolean()])(
  "a page never goes down before its line",
  (shop, web, early) => {
    const log = early ? TOO_EARLY : IN_ORDER;
    const down = allowed(log, { shop, web });
    for (const page of PAGES) {
      const line = log.findIndex((one) => one !== DONE && one.page === page);
      expect(down[page]).toBeGreaterThan(line);
    }
    expect(allowed(log, down)).toEqual(down);
  },
);

describe("the two disks of the question", () => {
  it("say the opposite of their result", () => {
    expect(EARLY_PAGES.pages).toEqual({ shop: NEW, web: NEW });
    expect(repaired(EARLY_PAGES)).toEqual({ shop: OLD, web: OLD });
    expect(LATE_PAGES.pages).toEqual({ shop: OLD, web: OLD });
    expect(repaired(LATE_PAGES)).toEqual({ shop: NEW, web: NEW });
  });
});

describe("the long transaction", () => {
  it("lets each page go down after its line, some before the last line and some after it", () => {
    expect(LONG).toHaveLength(MANY);
    expect(LONG.every(({ line, down }) => line > 0 && line < 1 && down >= line)).toBe(true);
    const before = LONG.filter(({ down }) => down < 1).length;
    expect(before).toBeGreaterThan(MANY / 5);
    expect(before).toBeLessThan((MANY * 4) / 5);
    expect(new Set(LONG.map(({ down }) => down.toFixed(6))).size).toBe(MANY);
  });

  /** What a crash in the long transaction leaves, as the repair sees it. */
  const longDiskAt = (moment: number): Disk<string> => {
    const lines = LONG.flatMap(({ line }, i) =>
      line < moment ? [{ page: `${i}`, was: OLD, now: NEW }] : [],
    );
    return {
      pages: Object.fromEntries(LONG.map(({ down }, i) => [i, down < moment ? NEW : OLD])),
      log: moment >= 1 ? [...lines, DONE] : lines,
    };
  };

  it("gives all old prices at each crash before the last line, and all new prices after it", () => {
    const pricesAt = (moment: number) => new Set(Object.values(repaired(longDiskAt(moment))));
    for (let moment = 0; moment < 1; moment += 0.01) {
      expect(pricesAt(moment), `${moment}`).toEqual(new Set([OLD]));
    }
    expect(pricesAt(1)).toEqual(new Set([NEW]));
    for (const [picture] of both(at("spread"))) {
      expect(textOf(picture, "long log words")).toBe(`${LONG.length} lines`);
      expect(textOf(picture, "long result old words")).toBe("all old");
      expect(textOf(picture, "long result new words")).toBe("all new");
      // The result changes above the last line, and below all other lines.
      const edge = picture.lines.find(({ key }) => key === "edge 0")?.points[0]?.[1] ?? 0;
      expect(edge).toBeGreaterThan(boxOf(picture, "long log").bottom);
      expect(edge).toBeLessThan(boxOf(picture, "line 2").top);
      expect(edge).toBeGreaterThan(boxOf(picture, "long result old").bottom);
      expect(edge).toBeLessThan(boxOf(picture, "long result new").top);
    }
  });

  it("shows for each page where it goes down, always below its line", () => {
    for (const [picture] of both(at("spread"))) {
      const pages = picture.surfaces.find(({ key }) => key === "long pages down")?.outline ?? [];
      const log = boxOf(picture, "long log");
      const box = boxOf(picture, "long pages");
      LONG.forEach(({ line, down }, i) => {
        const top = pages[2 * i]?.[1] ?? Number.NaN;
        expect(top).toBeGreaterThanOrEqual(log.top + line * (log.bottom - log.top) - 1e-9);
        // A page that goes down after the last line is not down in the table.
        expect(top < box.bottom - 2.1).toBe(down < 1);
      });
      for (const [x, y] of pages) {
        expect(x).toBeGreaterThanOrEqual(box.left - 1e-9);
        expect(x).toBeLessThanOrEqual(box.right + 1e-9);
        expect(y).toBeLessThanOrEqual(box.bottom + 1e-9);
      }
    }
  });

  it("grows each thin column up from the floor of its box", () => {
    const start = film.numberOf("spread") - 1;
    for (let part = 0; part <= 1; part += 0.05) {
      for (const [picture] of both(model({ ...NOBODY, shot: start + part }))) {
        const way = picture.surfaces.find(({ key }) => key === "long pages down")?.outline ?? [];
        // The way goes to the right along the tops, and back along the floor.
        const floor = way.slice(way.length / 2).toReversed();
        way.slice(0, way.length / 2).forEach(([, top], i) => {
          expect(top, `${part} ${i}`).toBeLessThanOrEqual((floor[i]?.[1] ?? 0) + 1e-9);
        });
      }
    }
  });
});

const LAST = film.names.length - 1;
const params: fc.Arbitrary<OneLineParams> = fc.record({
  // Each shot, and moments between two shots.
  shot: fc.integer({ min: 0, max: LAST * 20 }).map((n) => n / 20),
  disk: fc.nat(3),
  place: fc.nat(4),
  shop: fc.constantFrom(...PLACES, NEVER),
  web: fc.constantFrom(...PLACES, NEVER),
  early: fc.nat(1),
});

describe("the picture", () => {
  test.prop([params])("has all of its parts inside, and each part one time", (p) => {
    for (const [picture, right] of both(model(p))) {
      expect(outsideOf(picture, right), `${p.shot}`).toEqual([]);
      expect(doubleKeys(picture)).toEqual([]);
    }
  });

  it("changes without a jump, also after an answer", () => {
    for (const answers of [
      {},
      { disk: 1, place: 1 },
      { disk: 2, place: 3 },
      { disk: 3, place: 4 },
    ]) {
      for (const tall of [false, true]) {
        const pictureAt = (shot: number) => {
          const seen = model({ ...NOBODY, ...answers, shot });
          return tall ? seen.tall : seen.drawing;
        };
        expect(jumpsOf(pictureAt, LAST)).toEqual([]);
      }
    }
  });

  it("shows the disks of the question, and the results that the repair makes", () => {
    const pagesOf = (picture: Drawing<string>, key: string) =>
      PAGES.map((page) => textOf(picture, `${key} ${page} number`));
    for (const [picture] of both(at("which disk"))) {
      expect(pagesOf(picture, "early")).toEqual([`${NEW}`, `${NEW}`]);
      expect(pagesOf(picture, "late")).toEqual([`${OLD}`, `${OLD}`]);
      expect(textOf(picture, "early no line 2 words")).toBe("no line");
      expect(textOf(picture, "late no line 2 words")).toBeUndefined();
    }
    for (const [picture] of both(at("decides"))) {
      expect(textOf(picture, "early result")).toBe(`${OLD} and ${OLD}`);
      expect(textOf(picture, "late result")).toBe(`${NEW} and ${NEW}`);
      // The pages in the picture are the pages before the repair.
      expect(pagesOf(picture, "early")).toEqual([`${NEW}`, `${NEW}`]);
      expect(pagesOf(picture, "late")).toEqual([`${OLD}`, `${OLD}`]);
    }
  });

  it("makes the disk bright that the person selected", () => {
    const lightOf = (picture: Drawing<string>, key: string) =>
      picture.surfaces.find((one) => one.key === `${key} shop`)?.light;
    for (const [disk, bright, quiet] of [
      [0, "late", "early"],
      [1, "early", "late"],
      [2, "late", "early"],
    ] as const) {
      for (const [picture] of both(at("your disk", { disk }))) {
        expect([lightOf(picture, bright), lightOf(picture, quiet)], `${disk}`).toEqual([1, 0]);
      }
    }
    // The answer "both" talks about both disks.
    for (const [picture] of both(at("your disk", { disk: 3 }))) {
      expect([lightOf(picture, "late"), lightOf(picture, "early")]).toEqual([1, 1]);
    }
  });

  /** The prices of a column at each crash place, as a person reads them from the picture. */
  const readColumn = (picture: Drawing<string>, key: string) =>
    PLACES.map((place) => textOf(picture, `${key} ${place} number`));

  it("has only true rows, at each rest of the film", () => {
    const first = film.numberOf("rows");
    for (const name of film.names.slice(first)) {
      const { lines, swap, torn, down, many } = film.at(film.numberOf(name));
      if (many > 0 || name === "your place") {
        continue;
      }
      const log = (swap === 1 ? TOO_EARLY : IN_ORDER).filter(
        (line) => lines[IN_ORDER.indexOf(line)] === 1 && !(line === DONE && torn === 1),
      );
      for (const page of PAGES) {
        // A page never goes down before its line.
        expect(down[page], `${name}, ${page}`).toBeGreaterThanOrEqual(
          firstPlace(swap === 1 ? TOO_EARLY : IN_ORDER, page),
        );
      }
      for (const [picture] of both(at(name))) {
        for (const page of PAGES) {
          const results = readColumn(picture, `${page} result`);
          for (const place of PLACES) {
            const disk = diskAt(log, down, place);
            const where = `${name}, ${page}, ${place}`;
            expect(readColumn(picture, `${page} page`)[place], where).toBe(`${disk.pages[page]}`);
            // The rows after the end of the log have no crash of their own.
            if (place <= log.length || torn === 1) {
              expect([undefined, `${repaired(disk)[page]}`], where).toContain(results[place]);
            } else {
              expect(results[place], where).toBeUndefined();
            }
          }
        }
      }
    }
  });

  it("keeps a part bright and in its place if two shots have it", () => {
    for (let shot = 1; shot <= LAST; shot++) {
      for (const answers of [
        {},
        { disk: 2, place: 1 },
        { disk: 2, place: 3 },
        { disk: 3, place: 4 },
      ]) {
        const stateOf = (now: number) => {
          const { surfaces, moving } = model({ ...NOBODY, ...answers, shot: now }).drawing;
          const all = [...surfaces, ...(moving?.surfaces ?? [])];
          return new Map(all.map(({ key, light, strength }) => [key, { light, strength }]));
        };
        const [before, middle, after] = [shot - 1, shot - 0.5, shot].map(stateOf);
        for (const [key, one] of before ?? []) {
          const [now, next] = [middle?.get(key), after?.get(key)];
          // While the last line goes over it, the line of the web is quiet.
          const passes = key === "line 1" && film.at(shot).swap !== film.at(shot - 1).swap;
          if (next !== undefined && !passes) {
            const where = `${key} before ${film.names[shot]}`;
            expect(now, where).toBeDefined();
            expect(now?.light, where).toBeGreaterThanOrEqual(
              Math.min(one.light, next.light) - 1e-9,
            );
            expect(now?.light, where).toBeLessThanOrEqual(Math.max(one.light, next.light) + 1e-9);
            expect(now?.strength, where).toBeGreaterThanOrEqual(
              Math.min(one.strength, next.strength) - 1e-9,
            );
          }
        }
      }
    }
  });

  it("takes the words of a line away before other words come to its place", () => {
    for (const name of ["missing", "line comes"]) {
      for (let part = 0; part <= 1; part += 0.05) {
        const shot = film.numberOf(name) - 1 + part;
        for (const [picture] of both(model({ ...NOBODY, shot }))) {
          const shows = (key: string) =>
            labelsOf(picture).find((label) => label.key === key)?.strength ?? 0;
          expect(Math.min(shows("line 1 words"), shows("no line 3")), `${name} ${part}`).toBe(0);
        }
      }
    }
  });

  it("shows for each press what the repair makes of each crash", () => {
    for (const early of [0, 1]) {
      const log = early === 1 ? TOO_EARLY : IN_ORDER;
      for (const down of downs(log)) {
        for (const [picture] of both(at("try", { ...down, early }))) {
          for (const page of PAGES) {
            const disks = PLACES.map((place) => diskAt(log, down, place));
            const where = `${page} ${JSON.stringify(down)} ${early}`;
            expect(readColumn(picture, `${page} page`), where).toEqual(
              disks.map(({ pages }) => `${pages[page]}`),
            );
            expect(readColumn(picture, `${page} result`), where).toEqual(
              disks.map((disk) => `${repaired(disk)[page]}`),
            );
            // A page with the new price is bright.
            const cells = PLACES.map((place) =>
              picture.surfaces.find(({ key }) => key === `${page} page ${place}`),
            );
            expect(
              cells.map((cell) => cell?.light),
              where,
            ).toEqual(disks.map(({ pages }) => (pages[page] === NEW ? 1 : 0)));
          }
        }
      }
    }
  });

  it("has the line in cream between the last old result and the first new one", () => {
    for (const early of [0, 1]) {
      for (const [picture] of both(at("try", { early }))) {
        const edges = picture.lines.filter(({ tone }) => tone === "answer");
        // One edge for both pages. With the last line too early, there are two.
        expect(edges).toHaveLength(1 + early);
        for (const page of PAGES) {
          const turns = turnsAt(early === 1 ? TOO_EARLY : IN_ORDER, page);
          const [old, first] = [turns - 1, turns].map((i) => boxOf(picture, `${page} result ${i}`));
          const middle = ((old?.left ?? 0) + (old?.right ?? 0)) / 2;
          const edge = edges.find(
            ({ points: [from, to] }) => (from?.[0] ?? 0) <= middle && middle <= (to?.[0] ?? 0),
          );
          const y = edge?.points[0]?.[1] ?? Number.NaN;
          // The two cells give some space to the line.
          const half = (edge?.width ?? Number.NaN) / 2 + 0.5;
          expect(y - half).toBeGreaterThan(old?.bottom ?? Number.NaN);
          expect(y + half).toBeLessThan(first?.top ?? Number.NaN);
        }
      }
    }
  });

  it("gives no new price if only half of the last line is on the disk", () => {
    for (const [picture] of both(at("half"))) {
      for (const page of PAGES) {
        expect(readColumn(picture, `${page} result`)).toEqual(PLACES.map(() => `${OLD}`));
      }
      expect(textOf(picture, "line 2 words")).toBeUndefined();
      expect(textOf(picture, "line 2 words half")).toBe("Ada is");
      expect(picture.lines.filter(({ tone }) => tone === "answer")).toEqual([]);
    }
  });

  /** The crash place that the picture talks about, and the lines that are bright. */
  const readCrash = (picture: Drawing<string>) => ({
    places: PLACES.filter((place) => {
      const word = picture.labels.find(({ key }) => key === `crash ${place}`);
      return word?.parts[0]?.tone === "text";
    }),
    lines: IN_ORDER.map(
      (_, i) => picture.surfaces.find(({ key }) => key === `line ${i}`)?.light ?? 0,
    ),
  });

  it("makes at each crash place only the lines bright that are on the disk", () => {
    const shots = ["earliest", "earlier", "before", "after"];
    for (const [place, shot] of shots.entries()) {
      for (const [picture] of both(at(shot))) {
        expect(readCrash(picture)).toEqual({ places: [place], lines: onDisk(IN_ORDER, place) });
      }
    }
    // After the question, the picture shows the place that the person selected, and only its result.
    for (const place of PLACES) {
      for (const [picture] of both(at("your place", { place: place + 1 }))) {
        expect(readCrash(picture)).toEqual({ places: [place], lines: onDisk(TOO_EARLY, place) });
        const results = readColumn(picture, "shop result");
        expect(results.map((price) => price !== undefined)).toEqual(
          PLACES.map((one) => one === place),
        );
      }
    }
    for (const [picture] of both(at("half place", { place: 1 }))) {
      expect(readCrash(picture).places).toEqual([HALF_PLACE]);
    }
  });

  it("starts each row with the last line before the crash", () => {
    for (const early of [0, 1]) {
      const log = early === 1 ? TOO_EARLY : IN_ORDER;
      for (const [picture] of both(at("try", { early }))) {
        // Only the wrong order has a crash that the picture talks about.
        expect(readCrash(picture).places).toEqual(early === 1 ? [HALF_PLACE] : []);
        for (const [i, line] of log.entries()) {
          const pill = boxOf(picture, `line ${IN_ORDER.indexOf(line)}`);
          const row = boxOf(picture, `shop page ${i + 1}`);
          expect(pill.top).toBeGreaterThanOrEqual(row.top - 0.5);
          expect(pill.bottom).toBeLessThanOrEqual(row.bottom);
        }
      }
    }
  });

  it("says that a line is missing, in the place of the line", () => {
    for (const [picture] of both(at("missing"))) {
      expect(textOf(picture, "line 1 words")).toBeUndefined();
      expect(textOf(picture, "no line 3")).toBe("no line");
    }
    for (const [picture] of both(at("try"))) {
      expect(labelsOf(picture).filter(({ key }) => key.startsWith("no line"))).toHaveLength(1);
    }
  });
});

describe("the areas for a click", () => {
  const areasAt = (shot: string, person: Partial<OneLineParams> = {}) =>
    both(at(shot, person)).map(([picture]) => picture.areas);

  it("set the answer that they stand for", () => {
    for (const areas of areasAt("which disk")) {
      expect(areas.map(({ set }) => set)).toEqual([{ disk: 1 }, { disk: 2 }]);
    }
    for (const areas of areasAt("which place")) {
      expect(areas.map(({ set }) => set)).toEqual(PLACES.map((place) => ({ place: place + 1 })));
    }
    expect(at("which disk", { disk: 2 }).foundDisk).toBe(true);
    expect(at("which place", { place: HALF_PLACE + 1 }).foundPlace).toBe(true);
    expect(at("which place", { place: HALF_PLACE }).foundPlace).toBe(false);
  });

  it("lie on the parts that they stand for", () => {
    const sidesOf = (corners: readonly (readonly [number, number])[]) => {
      const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
      return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    };
    for (const early of [0, 1]) {
      for (const [picture] of both(at("try", { early }))) {
        for (const { key, corners } of picture.areas) {
          const part = boxOf(picture, key === "early" ? "line 2" : key.replace(" ", " page "));
          const [left, right, top, bottom] = sidesOf(corners);
          expect(left, key).toBeCloseTo(part.left);
          expect(right, key).toBeCloseTo(part.right);
          expect(top, key).toBeCloseTo(part.top);
          expect(bottom, key).toBeCloseTo(part.bottom);
        }
      }
    }
    for (const [picture] of both(at("which place"))) {
      picture.areas.forEach(({ corners }, place) => {
        const [, , top, bottom] = sidesOf(corners);
        const cell = boxOf(picture, `shop page ${place}`);
        expect([top, bottom]).toEqual([expect.closeTo(cell.top), expect.closeTo(cell.bottom)]);
      });
    }
    for (const [picture] of both(at("which disk"))) {
      for (const { key, corners } of picture.areas) {
        const { left, right, top, bottom } = boxOf(picture, key.replace("pick ", ""));
        for (const [i, side] of [left, right, top, bottom].entries()) {
          expect(sidesOf(corners)[i], key).toBeCloseTo(side);
        }
      }
    }
  });

  it("offer for a page only the places after its line", () => {
    const keys = (early: number) =>
      areasAt("try", { early })[0]?.flatMap(({ key }) => (key === "early" ? [] : [key]));
    expect(keys(0)).toEqual(["shop 1", "shop 2", "shop 3", "web 2", "web 3"]);
    expect(keys(1)).toEqual(["shop 1", "shop 2", "shop 3", "web 3"]);
  });
});

describe("the captions", () => {
  const replyTo = (key: string, overrides: Record<string, number>): string => {
    const asked = Array.from({ length: Math.ceil(scene.duration * 4) }, (_, i) => i / 4)
      .map((t) => scene.frame(t, {}).question)
      .find((question) => question?.key === key);
    return scene.frame(asked?.resumeAt ?? 0, overrides).caption;
  };

  it("answer what the person chose", () => {
    expect(replyTo("disk", {})).toBe("This one: the last line is there.");
    expect(replyTo("place", {})).toBe("This one: one new price, one old.");
    expect([1, 2, 3].map((disk) => replyTo("disk", { disk }))).toEqual([
      "There, the last line is missing.",
      "Right: the last line is there.",
      "Not both: one has no last line.",
    ]);
    // At a wrong place, both prices are the same. The caption says which prices the repair gives.
    for (const place of PLACES) {
      const { shop, web } = repaired(diskAt(TOO_EARLY, { shop: 1, web: 3 }, place));
      const words =
        shop === web ? `There, it gives ${shop} and ${web}.` : "Right: one new price, one old.";
      expect(replyTo("place", { place: place + 1 })).toBe(words);
    }
  });

  it("stand with the picture that they talk about", () => {
    const said = {
      "The pages go down at any time.": "any time",
      "The power fails. This is left.": "left",
      "Another crash can leave this disk.": "other disk",
      "So the repair writes all new prices.": "all counts",
      "Here it is missing. All goes back.": "all back",
      "After the last line, both count.": "after",
      "Before it, nothing counts.": "before",
      "Earlier, it is the same.": "earliest",
      "The result changes at the last line.": "edge",
      "Half a line does not count.": "half",
      "A whole line counts again.": "whole",
      "Now a page goes down early.": "shop early",
      "The result does not move.": "web early",
      "Each page goes at its own time.": "spread",
      "But the result changes only once.": "spread",
      "Ada is done, but a line is missing.": "missing",
      "So all other lines must go first.": "at the end",
      "This last line is the commit.": "name",
    };
    const seen = restsOf(scene);
    for (const [words, shot] of Object.entries(said)) {
      expect(seen.get(words), words).toBe(film.numberOf(shot));
    }
    // The sentences about the rows, against the rows.
    const resultAt = (shot: string, place: number) =>
      PAGES.map((page) => textOf(at(shot).drawing, `${page} result ${place} number`));
    expect(resultAt("after", 3)).toEqual([`${NEW}`, `${NEW}`]);
    expect(resultAt("before", 2)).toEqual([`${OLD}`, `${OLD}`]);
    expect(film.at(film.numberOf("shop early")).down.shop).toBeLessThan(3);
    expect(film.at(film.numberOf("web early")).down.web).toBeLessThan(3);
  });

  it("say at the end what the last press did", () => {
    const said = (overrides: Record<string, number>) =>
      scene.frame(scene.duration, overrides).caption;
    expect(said({})).toBe("Try to change the result.");
    expect(said({ shop: 1 })).toBe("The page moved. The result stays.");
    expect(said({ early: 1 })).toBe(`Too early: this gives ${NEW} and ${OLD}.`);
    expect(said({ early: 1, shop: 2 })).toBe(`Too early: this gives ${NEW} and ${OLD}.`);
  });

  it("ask for the results that the two orders of the log can give", () => {
    const asked = Array.from({ length: Math.ceil(scene.duration * 4) }, (_, i) => i / 4)
      .map((t) => scene.frame(t, {}))
      .filter(({ question }) => question !== null && question !== undefined)
      .map(({ caption }) => caption);
    expect([...new Set(asked)]).toEqual([
      `Which disk ends with ${NEW} and ${NEW}?`,
      `Which crash ends with ${NEW} and ${OLD}?`,
    ]);
  });
});
