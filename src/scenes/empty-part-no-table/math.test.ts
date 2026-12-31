import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { CAPTION, type Drawing, edgesOf, type Place, typeset, wordsOf } from "../../math/drawing";
import { expectClose } from "../../test/approx";
import { between } from "../../test/arbitraries";
import { restsOf } from "../../test/film";
import {
  boxOf,
  doubleKeys,
  flashesIn,
  isIn,
  jumpsOf,
  labelsOf,
  outsideOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { ANSWERS, model, type PartsParams, shotOf, type Tone } from "./math";
import { ADDRESSES, FILM, NOTE_IDS, NOTES } from "./math/film";
import { APART, CLOCK, entriesOf, find, withPage, worldOf } from "./math/world";
import { scene } from "./scene";

const START: PartsParams = { shot: 0, guess: 0, page: 0 };
const at = (shot: string): PartsParams => ({ ...START, shot: shotOf(shot) });
const ofPerson = (page: number): PartsParams => ({ ...at("own"), page: page + 1 });
const PAGES = Array.from({ length: 100 }, (_, page) => page);

type Picture = Drawing<Tone>;
const formsOf = (params: PartsParams): readonly Picture[] => [
  model(params).drawing,
  model(params).tall,
];
const middleIn = (picture: Picture, key: string): Place => {
  const { left, right, top, bottom } = boxOf(picture, key);
  return [(left + right) / 2, (top + bottom) / 2];
};
const surfacesOf = (picture: Picture) => [...picture.surfaces, ...(picture.moving?.surfaces ?? [])];
/** The boxes of the table and of its directory. */
const entriesIn = (picture: Picture) =>
  surfacesOf(picture).filter(({ tone, strength }) => tone === "table" && strength > 0.99);
/** The number in each entry that has one, with the place of the entry. */
const framesIn = (picture: Picture): readonly string[] =>
  Array.from({ length: 100 }, (_, place) => {
    const box = boxOf(picture, `place ${place}`);
    const full = surfacesOf(picture).find(
      ({ key, tone }) =>
        tone === "table" && key.startsWith("full") && isIn(middleIn(picture, key), box),
    );
    return full === undefined ? [] : [`${place}:${textOf(picture, full.key)}`];
  }).flat();

/** A set of pages with frames. */
const pagesAndFrames = fc.map(fc.nat(99), fc.integer({ min: 0, max: 99 }), { maxKeys: 30 });

describe("the table in parts", () => {
  test.prop([pagesAndFrames, fc.nat(9999)])(
    "finds the same places as one table, and nothing for the other pages",
    (frames, address) => {
      const world = worldOf(frames);
      // One table: a list with 100 entries. The place in the list is the page.
      const flat = PAGES.map((page) => frames.get(page) ?? null);
      const digits = `${address}`.padStart(4, "0");
      const frame = flat[Number(digits.slice(0, 2))] ?? null;
      const found = find(world, address);
      expect(found.frame).toBe(frame);
      expect(found.place).toBe(frame === null ? null : Number(`${frame}${digits.slice(2)}`));
      // The way ends in the directory if the whole part has no page.
      const part = flat.slice(10 * Number(digits[0]), 10 * Number(digits[0]) + 10);
      expect(found.looks).toBe(part.every((entry) => entry === null) ? 1 : 2);
      expect(found.partFrame === null).toBe(found.looks === 1);
    },
  );

  test.prop([pagesAndFrames])("needs 10 entries, and 10 for each part with a page", (frames) => {
    const parts = new Set([...frames.keys()].map((page) => `${page}`.padStart(2, "0")[0]));
    const world = worldOf(frames);
    expect(world.parts.size).toBe(parts.size);
    expect(entriesOf(world)).toBe(10 + 10 * parts.size);
    // All parts lie in frames of their own.
    expect(new Set(world.parts.values()).size).toBe(parts.size);
  });

  it("has no frame two times in the two examples, and one more page is free", () => {
    for (const { frames, parts } of [CLOCK, APART, withPage(CLOCK, 42)]) {
      const all = [...frames.values(), ...parts.values()];
      expect(new Set(all).size).toBe(all.length);
    }
    expect(withPage(CLOCK, 98)).toEqual(CLOCK);
  });
});

const captionAt = (overrides: Partial<PartsParams>): string => {
  const start = scene.steps.find(({ id }) => id === "try")?.start ?? 0;
  return scene.frame(start + 2, overrides).caption;
};
/** The sentence about one more page, written by hand. */
function sentenceOf(name: string): string {
  if (["00", "01", "02", "03", "98", "99"].includes(name)) {
    return `The clock has page ${name} already.`;
  }
  return name.startsWith("0") || name.startsWith("9")
    ? `Part ${name[0]} is there: still 30 entries.`
    : `A new part for page ${name}: 40 entries.`;
}

describe("the page of the person", () => {
  it("shows what one more page costs", () => {
    for (const page of PAGES) {
      const name = `${page}`.padStart(2, "0");
      const caption = captionAt({ page: page + 1 });
      expect(caption).toBe(sentenceOf(name));
      const words = typeset("caption", CAPTION, caption, "text", "title", { anchor: "start" });
      expect(edgesOf(words)[1]).toBeLessThan(800 / 9);

      const { result } = model(ofPerson(page));
      const isNew = !["0", "9"].includes(name[0] ?? "");
      expect(result).toMatchObject({ page: name, entries: isNew ? 40 : 30 });
      for (const picture of formsOf(ofPerson(page))) {
        // A person can count the entries in the picture.
        expect(entriesIn(picture)).toHaveLength(result?.entries ?? 0);
        expect(textOf(picture, "count parts")).toBe(`${result?.entries}`);
        expect(textOf(picture, "count parts words")).toBe(`with ${isNew ? 3 : 2} parts`);
        const row = boxOf(picture, `full ${page}`);
        expect(isIn(middleIn(picture, `place ${page}`), row)).toBe(true);
        const bright = entriesIn(picture).filter(({ light }) => light > 0.99);
        expect(bright.map(({ key }) => key).sort()).toEqual(
          [...(isNew ? [`directory ${name[0]}`] : []), `full ${page}`].sort(),
        );
        expect(textOf(picture, `directory ${name[0]}`)).toBeDefined();
      }
    }
  });

  it("is in the picture at the stop of the last step", () => {
    const { start } = scene.steps.find(({ id }) => id === "try") ?? { start: 0 };
    for (const [page, caption] of [
      [0, "1 more page: how many entries?"],
      [43, "A new part for page 42: 40 entries."],
    ] as const) {
      const frame = scene.frame(start, { page });
      expect(frame.caption).toBe(caption);
      const still = model(frame.params as PartsParams);
      expect(still).toEqual(model({ ...at("own"), page }));
      expect(still.drawing.areas).toHaveLength(100);
    }
  });

  it("has no result before the click, and a click has no meaning before the last step", () => {
    expect(captionAt({})).toBe("1 more page: how many entries?");
    expect(model(at("own")).result).toBeNull();
    expect(model({ ...at("try"), page: 43 })).toEqual(model(at("try")));
  });
});

describe("the click areas", () => {
  it("are on each page in the last step", () => {
    for (const params of [at("own"), ofPerson(42), ofPerson(98)]) {
      for (const picture of formsOf(params)) {
        expect(picture.areas.map(({ set }) => set)).toEqual(PAGES.map((n) => ({ page: n + 1 })));
        for (const { key, set, corners, pressed, label } of picture.areas) {
          const page = Number(key.replace("page ", ""));
          expect(set).toEqual({ page: page + 1 });
          const name = key.replace("page ", "");
          expect(label).toBe(
            ["00", "01", "02", "03", "98", "99"].includes(name)
              ? `Page ${name}: the clock has it`
              : `Give the clock page ${name}`,
          );
          expect(pressed).toBe(params.page === page + 1);
          const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
          const area = {
            left: Math.min(...xs),
            right: Math.max(...xs),
            top: Math.min(...ys),
            bottom: Math.max(...ys),
          };
          expect(isIn(middleIn(picture, `place ${page}`), area)).toBe(true);
          expect(area.bottom - area.top).toBeLessThan(6.1);
        }
      }
    }
  });

  it("stop the Tab key at a free page in each part, and at one page that the clock uses", () => {
    for (const { areas } of formsOf(at("own"))) {
      const stops = areas.filter(({ tabStop }) => tabStop).map(({ key }) => key.slice(-2));
      expect(stops).toEqual([..."05 15 25 35 42 55 65 75 85 95 98".split(" ")]);
      const free = stops.filter((name) => !CLOCK.frames.has(Number(name)));
      expect(free.map((name) => name[0])).toEqual([..."0123456789"]);
    }
  });

  it("are not there before", () => {
    for (let shot = 0; shot <= shotOf("try"); shot += 0.5) {
      for (const { areas } of formsOf({ ...START, shot })) {
        expect(areas).toEqual([]);
      }
    }
  });
});

describe("the film", () => {
  const rests = restsOf(scene);
  const film = between(0, shotOf("own")).map((shot): PartsParams => ({ ...START, shot }));
  const picks = fc.nat(99).map(ofPerson);

  test.prop([fc.oneof(film, picks)])("stays in the picture, with one key for each part", (p) => {
    const { drawing, tall } = model(p);
    expect(outsideOf(drawing, 800 / 9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
    expect([...doubleKeys(drawing), ...doubleKeys(tall)]).toEqual([]);
  });

  it("has no part that comes or goes at once", () => {
    for (const form of ["drawing", "tall"] as const) {
      const pictureAt = (shot: number) => model({ ...START, shot })[form];
      expect(jumpsOf(pictureAt, shotOf("own"), "lines too")).toEqual([]);
    }
  });

  it("never lets a part flash", () => {
    const RATE = 20;
    for (const form of ["drawing", "tall"] as const) {
      const pictures = Array.from({ length: Math.floor(RATE * scene.duration) }, (_, i) => {
        const { surfaces } = model(scene.frame(i / RATE, {}).params as PartsParams)[form];
        // Only what the check needs: all pictures together need much memory.
        const lights = surfaces.map(({ key, tone, light, strength }) => ({
          key,
          tone,
          light,
          strength,
          outline: [],
        }));
        return { boxes: [], surfaces: lights, lines: [], dots: [], labels: [], areas: [] };
      });
      for (const seconds of [0.5, 0.75]) {
        expect(flashesIn(pictures, RATE * seconds)).toEqual([]);
      }
    }
  });

  it("never has a text on another text", () => {
    const all = [
      ...Array.from({ length: 10 * shotOf("own") + 1 }, (_, i) => ({ ...START, shot: i / 10 })),
      ...PAGES.map(ofPerson),
    ];
    for (const params of all) {
      for (const picture of formsOf(params)) {
        expect(textsOnTexts(picture), JSON.stringify(params)).toEqual([]);
      }
    }
  });

  const SIX = "0:41 1:17 2:63 3:28 98:90 99:35";
  const CLOSE = "0:41 1:17 2:63 3:28 4:90 5:35";
  const TEN = "5:56 14:12 23:30 37:25 42:68 58:81 61:19 76:44 80:97 95:33";
  /** For a caption: how many entries the picture has, the frames in them, and the numbers beside it. */
  const SHOWS: Readonly<
    Record<string, readonly [entries: number, frames: string, counts: string]>
  > = {
    "The clock can have 100 pages.": [0, "", ""],
    "It uses only 6 of them.": [0, "", ""],
    "How many entries are in its table?": [0, "", ""],
    "100: one entry for each page.": [100, SIX, "100"],
    "Can only the 6 full ones stay?": [6, CLOSE, ""],
    "Then the entry of 98 is at place 4.": [6, CLOSE, ""],
    "But the processor looks at place 98.": [6, CLOSE, ""],
    "So one table needs all 100 entries.": [100, SIX, "100"],
    "Now cut the table into 10 parts.": [100, SIX, "100"],
    "A directory lists all 10 parts.": [110, SIX, "100"],
    "8 parts are empty: it says none.": [110, SIX, "100"],
    "So these 8 need not be there.": [30, SIX, "100"],
    "30 entries in place of 100.": [30, SIX, "100 30"],
    "Now the clock reads 9830.": [30, SIX, "100 30"],
    "Entry 9: the part is in frame 74.": [30, SIX, "100 30"],
    "Entry 8: the page is in frame 90.": [30, SIX, "100 30"],
    "So 9830 is at 9030 in the memory.": [30, SIX, "100 30"],
    "That is 2 looks, and not only 1.": [30, SIX, "100 30"],
    "Then the clock reads 4230.": [30, SIX, "100 30"],
    "Entry 4 of the directory says none.": [30, SIX, "100 30"],
    "So the clock must stop here.": [30, SIX, "100 30"],
    "A program with 10 pages far apart.": [110, TEN, "100 30 110"],
    "Then all 10 parts must be there.": [110, TEN, "100 30 110"],
    "110 entries, and one table has 100.": [110, TEN, "100 30 110"],
    "Parts help most if pages are close.": [110, TEN, "100 30 110"],
    "1 more page: how many entries?": [30, SIX, "100 30"],
  };

  it.each(Object.entries(SHOWS))("shows this: %s", (caption, [entries, frames, counts]) => {
    const shot = rests.get(caption);
    expect(shot).toBeDefined();
    for (const picture of formsOf({ ...START, shot: shot ?? 0 })) {
      expect(entriesIn(picture)).toHaveLength(entries);
      expect(framesIn(picture).join(" ")).toBe(frames);
      const numbers = ["whole", "parts", "apart"].flatMap(
        (id) => textOf(picture, `count ${id}`) ?? [],
      );
      expect(numbers.join(" ")).toBe(counts);
    }
  });

  it("has the number of entries of the picture in cream, and no other number", () => {
    const creams = (shot: string) =>
      formsOf(at(shot)).map((picture) =>
        labelsOf(picture)
          .filter(({ parts }) =>
            parts.some(
              ({ tone }) => typeof tone === "object" && tone.to === "answer" && tone.k > 0,
            ),
          )
          .map(({ key }) => key)
          .join(" "),
      );
    const all = {
      "one for each": "count whole",
      "place 98": "",
      "keep 2": "count whole",
      thirty: "count parts",
      stopped: "count parts",
      together: "count apart",
      own: "count parts",
    };
    for (const [shot, key] of Object.entries(all)) {
      expect(creams(shot), shot).toEqual([key, key]);
    }
    for (const picture of formsOf(at("together"))) {
      const words = ["whole", "parts", "apart"].map((id) => textOf(picture, `count ${id} words`));
      expect(words).toEqual(["in one table", "with 2 parts", "with 10 parts"]);
    }
  });

  it("has the digits of a page beside its row and above its column", () => {
    for (const shot of ["start", "all stay", "cut", "thirty", "own"]) {
      for (const picture of formsOf(at(shot))) {
        for (const page of PAGES) {
          const [first, second] = `${page}`.padStart(2, "0");
          const place = boxOf(picture, `place ${page}`);
          const [x, y] = middleIn(picture, `place ${page}`);
          const labels = labelsOf(picture);
          const row = labels.find(({ key }) => key === `first ${first}`);
          const column = labels.find(({ key }) => key === `second ${second}`);
          expect([row, column].map((label) => label && wordsOf(label))).toEqual([first, second]);
          // The baseline of a digit is below the middle of its row, but in the row.
          expect(row?.at[1]).toBeGreaterThan(y);
          expect(row?.at[1]).toBeLessThan(place.bottom);
          const [left, right] = column === undefined ? [0, 0] : edgesOf(column);
          expectClose((left + right) / 2 + 100, x + 100);
        }
      }
    }
  });

  it("lets the entries go to the side before the directory comes", () => {
    for (let k = 1; k < 40; k += 1) {
      for (const picture of formsOf({ ...START, shot: shotOf("cut") + k / 20 })) {
        const { left } = boxOf(picture, "place 0");
        const box = picture.surfaces.find(({ key }) => key === "directory 0");
        const line = picture.lines.find(({ key }) => key === "to part 0");
        const tag = labelsOf(picture).find(({ key }) => key === "part 0");
        if (box !== undefined) {
          expect(boxOf(picture, "directory 0").right).toBeLessThan(left + 0.5);
        }
        if (line !== undefined) {
          expect(line.points[1]?.[0]).toBeGreaterThan(line.points[0]?.[0] ?? 0);
        }
        if (tag !== undefined) {
          expect(edgesOf(tag)[0]).toBeGreaterThan(boxOf(picture, "directory 0").right);
        }
      }
    }
  });

  it("goes from one address to the next one: the name stays, and the line does not run back", () => {
    const before = formsOf(at("two looks"));
    for (let k = 1; k < 10; k += 1) {
      formsOf({ ...START, shot: shotOf("two looks") + k / 10 }).forEach((picture, form) => {
        const name = picture.labels.find(({ key }) => key === "address");
        expect(name?.strength).toBe(1);
        const [then, now] = [before[form], picture].map((one) =>
          one?.lines.find(({ key }) => key === "to part 9 way"),
        );
        expect(now?.points).toEqual(then?.points);
        expect(now?.strength).toBeLessThan(then?.strength ?? 0);
      });
    }
  });

  it("shows the pages with their own numbers before the table comes", () => {
    for (const shot of ["start", "six pages", "ask"]) {
      for (const picture of formsOf(at(shot))) {
        const pages = picture.surfaces.filter(({ tone }) => tone === "page");
        expect(pages.map(({ key }) => textOf(picture, key))).toEqual([
          ...["00", "01", "02", "03", "98", "99"],
        ]);
        for (const { key } of pages) {
          const place = `place ${Number(textOf(picture, key))}`;
          expectClose(middleIn(picture, key)[0] + 100, middleIn(picture, place)[0] + 100);
          expectClose(middleIn(picture, key)[1] + 100, middleIn(picture, place)[1] + 100);
        }
      }
    }
  });

  it("looks for page 98 at its place, and there is no entry", () => {
    for (const picture of formsOf(at("place 98"))) {
      const [ring, ...more] = picture.lines.filter(({ tone }) => tone === "page");
      expect(more).toEqual([]);
      const { left, right, top, bottom } = boxOf(picture, "place 98");
      const [xs, ys] = [0, 1].map((n) => (ring?.points ?? []).map((point) => point[n] ?? 0));
      expectClose(Math.min(...(xs ?? [])) + 100, left + 100);
      expectClose(Math.max(...(xs ?? [])) + 100, right + 100);
      expectClose(Math.min(...(ys ?? [])) + 100, top + 100);
      expectClose(Math.max(...(ys ?? [])) + 100, bottom + 100);
      // The digits beside its row and above its column are bright, and no other digits.
      const digits = labelsOf(picture).filter(({ key }) => /^(first|second) \d$/.test(key));
      const lit = digits.filter(({ parts: [part] }) => {
        const tone = part?.tone;
        return typeof tone === "object" && tone.k > 0.99;
      });
      expect(lit.map(({ key }) => key)).toEqual(["second 8", "first 9"]);
      const bright = entriesIn(picture).filter(({ light }) => light > 0.99);
      expect(bright.map(({ key }) => textOf(picture, key))).toEqual(["90"]);
      expect(isIn(middleIn(picture, bright[0]?.key ?? ""), boxOf(picture, "place 4"))).toBe(true);
    }
  });

  it("cuts only between the parts: the columns stay, and the rows move apart", () => {
    for (const form of ["drawing", "tall"] as const) {
      const [before, after] = ["all stay", "cut"].map((shot) => model(at(shot))[form]);
      if (before === undefined || after === undefined) {
        throw new Error("The film has no such shots.");
      }
      const gap = (picture: Picture, n: number) =>
        boxOf(picture, `place ${n + 10}`).top - boxOf(picture, `place ${n}`).bottom;
      for (const n of [0, 40, 80]) {
        expect(gap(after, n)).toBeGreaterThan(gap(before, n) + 0.5);
      }
      const x = (picture: Picture) => middleIn(picture, "place 98")[0];
      expectClose(x(before) + 100, x(after) + 100);
    }
  });

  it("goes from the directory to the part, and then to the entry", () => {
    const lightsAt = (shot: string) =>
      formsOf(at(shot)).map((picture) => ({
        bright: entriesIn(picture)
          .filter(({ light }) => light > 0.99)
          .map(({ key }) => key)
          .sort(),
        ways: picture.lines.filter(({ tone }) => tone === "table").map(({ key }) => key),
        digits: labelsOf(picture)
          .filter(({ key }) => key.startsWith("address"))
          .flatMap(({ parts }) =>
            parts.filter(({ tone }) => typeof tone === "object" && tone.k > 0.99),
          )
          .map(({ text }) => text)
          .join(""),
      }));
    const way = ["to part 9 way"];
    const all = {
      address: { bright: [], ways: [], digits: "" },
      "first look": { bright: ["directory 9"], ways: [], digits: "9" },
      "to the part": { bright: ["directory 9"], ways: way, digits: "9" },
      "second look": { bright: ["directory 9", "full 98"], ways: way, digits: "98" },
      "two looks": { bright: ["directory 9", "full 98"], ways: way, digits: "98" },
      "other address": { bright: [], ways: [], digits: "" },
      none: { bright: ["directory 4"], ways: [], digits: "4" },
      stopped: { bright: ["directory 4"], ways: [], digits: "4" },
    };
    for (const [shot, expected] of Object.entries(all)) {
      expect(lightsAt(shot), shot).toEqual([expected, expected]);
    }
  });

  it("gives the same frame in the directory and beside the part, with a line between them", () => {
    for (const [shot, parts] of [
      ["joined", { 0: "52", 9: "74" }],
      ["thirty", { 0: "52", 9: "74" }],
      [
        "far apart",
        Object.fromEntries([...APART.parts].map(([part, frame]) => [part, `${frame}`])),
      ],
    ] as const) {
      for (const picture of formsOf(at(shot))) {
        for (let part = 0; part < 10; part += 1) {
          const frame = (parts as Record<string, string>)[part];
          expect(textOf(picture, `directory ${part}`)).toBe(frame);
          expect(textOf(picture, `part ${part}`)).toBe(frame);
          expect(textOf(picture, `directory ${part} none`)).toBe(
            frame === undefined && shot !== "joined" ? "none" : undefined,
          );
          const line = picture.lines.find(({ key }) => key === `to part ${part}`);
          expect(line === undefined).toBe(frame === undefined);
          if (line !== undefined) {
            const [start, end] = [line.points[0], line.points.at(-1)];
            const row = middleIn(picture, `directory ${part}`)[1];
            expectClose((start?.[1] ?? 0) + 100, row + 100);
            expectClose((end?.[1] ?? 0) + 100, row + 100);
            const tag = labelsOf(picture).find(({ key }) => key === `part ${part}`);
            const left = tag === undefined ? 0 : edgesOf(tag)[0];
            expect(end?.[0]).toBeLessThan(left);
            expect(start?.[0]).toBeLessThan(end?.[0] ?? 0);
          }
        }
      }
    }
  });

  it("shows the address and its place in the memory", () => {
    const textsAt = (shot: string) =>
      formsOf(at(shot)).map((picture) =>
        labelsOf(picture)
          .filter(({ key }) => /^(address|place|stopped)/.test(key))
          .map(wordsOf)
          .join(" "),
      );
    const all = {
      thirty: "",
      address: "address 9830 in the clock",
      place: "address 9830 in the clock 9030 in the memory",
      none: "address 4230 in the clock",
      stopped: "address 4230 in the clock stopped",
      "far apart": "",
    };
    for (const [shot, words] of Object.entries(all)) {
      expect(textsAt(shot), shot).toEqual([words, words]);
    }
  });

  it("answers the guess of the person", () => {
    expect(ANSWERS).toEqual(["6", "a few more", "100"]);
    const start = scene.steps.find(({ id }) => id === "flat")?.start ?? 0;
    const said = (guess: number) =>
      Array.from(
        { length: 40 },
        (_, i) => scene.frame(start + i / 2, guess === 0 ? {} : { guess }).caption,
      ).find((caption) => caption.endsWith("one entry for each page."));
    expect([0, 1, 2, 3].map(said)).toEqual([
      "100: one entry for each page.",
      "No, 100: one entry for each page.",
      "Far more: one entry for each page.",
      "Yes, 100: one entry for each page.",
    ]);
  });

  it("has the numbers of the picture in its notes", () => {
    const { lost, entries, parts } = model(START);
    expect(NOTES.page.join(" ")).toBe(
      `Page ${lost.page} has the addresses from ${lost.page}00 to ${lost.page}99.`,
    );
    const kept = CLOCK.parts.size;
    expect(NOTES.sum.join(" ")).toBe(
      `${parts} entries in the directory, and ${(entries - parts) / kept} in each of the ${kept} parts.`,
    );
    const page = `${ADDRESSES.none}`.slice(0, 2);
    expect(NOTES.ends[0]).toBe(`Page ${page} does not belong to the clock,`);
    expect(NOTES.try[1]).toBe(`In row ${page[0]}, box ${page[1]} is page ${page}.`);
    // 48 bits for an address, and 12 of them for the place in a page.
    const pages = 2 ** (48 - Math.log2(4096));
    expect([Math.round(pages / 1e9), Math.round((8 * pages) / 1e10) * 10]).toEqual([69, 550]);
    expect(NOTES.real[1]).toBe("would need 69 billion entries of 8 bytes: 550 GB.");
  });

  it("shows each note one time or more, and only one note at a time", () => {
    const seen = new Set<string>();
    for (const name of FILM.names) {
      const { notes } = FILM.at(shotOf(name));
      const shown = NOTE_IDS.filter((id) => notes[id] > 0);
      expect(shown.length).toBeLessThanOrEqual(1);
      for (const id of shown) {
        seen.add(id);
      }
    }
    expect(seen.size).toBe(NOTE_IDS.length);
  });
});
