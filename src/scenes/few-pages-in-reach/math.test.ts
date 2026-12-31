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
import { ANSWERS, model, shotOf, type Tone, type WalkParams } from "./math";
import { FILM, NOTE_IDS } from "./math/film";
import { placeAt } from "./math/state";
import { frameOf, lookUpsOf, ORDERS, PLACES, type Run, readsOf, SIZES, STEPS } from "./math/walk";
import { scene } from "./scene";

const START: WalkParams = { shot: 0, guess: 0, weeks: 0, order: 0, size: 0 };
const at = (shot: string): WalkParams => ({ ...START, shot: shotOf(shot) });

/** All sums that a person can select. */
const RUNS: readonly Run[] = ORDERS.flatMap((order) =>
  SIZES.flatMap((size) => STEPS.map((_, n) => ({ weeks: n + 1, order, size }))),
);
const choiceOf = ({ weeks, order, size }: Run) => ({
  weeks,
  order: ORDERS.indexOf(order) + 1,
  size: SIZES.indexOf(size) + 1,
});
const ofPerson = (run: Run): WalkParams => ({ ...at("try"), ...choiceOf(run) });

type Picture = Drawing<Tone>;
const formsOf = (params: WalkParams): readonly Picture[] => [
  model(params).drawing,
  model(params).tall,
];
const middleIn = (picture: Picture, key: string): Place => {
  const { left, right, top, bottom } = boxOf(picture, key);
  return [(left + right) / 2, (top + bottom) / 2];
};
/** A line can start exactly at the side of a box. */
const wider = ({ left, right, top, bottom }: ReturnType<typeof boxOf>) => ({
  left: left - 0.1,
  right: right + 0.1,
  top,
  bottom,
});
/** The numbers of the days that are fully bright: the reads with a look into the table. */
const brightDays = (picture: Picture): readonly string[] =>
  picture.surfaces
    .filter(({ key, light }) => key.startsWith("day ") && light > 0.99)
    .map(({ key }) => key.replace("day ", ""));

/** The rows in the list, from the top. The place of the empty rows gives the place of a row. */
function listOf(picture: Picture): readonly string[] {
  const rows = [...picture.surfaces, ...(picture.moving?.surfaces ?? [])].filter(
    ({ key, strength }) => /^kept .* page$/.test(key) && strength > 0.99,
  );
  return Array.from({ length: PLACES }, (_, place) => {
    const box = boxOf(picture, `place ${place} page`);
    const row = rows.find(({ outline }) => {
      const [x, y] = outline.reduce(([a, b], [c, d]) => [a + c, b + d] as const, [0, 0] as const);
      return isIn([x / outline.length, y / outline.length], box);
    });
    const name = row?.key.replace(" page", "");
    return name === undefined
      ? "-"
      : `${textOf(picture, `${name} page`)}:${textOf(picture, `${name} frame`)}`;
  });
}

/**
 * The second way to count the look-ups. It has no list. A read needs the table if the page is new,
 * or if the program has read at least four other pages since the last read of this page.
 */
function looksOf({ weeks, order, size }: Run): readonly boolean[] {
  const pages: number[] = [];
  for (let n = 0; n < weeks * 7; n += 1) {
    const week = order === "weeks" ? (n - (n % 7)) / 7 : n % weeks;
    pages.push(size === 1 ? week : (week - (week % 2)) / 2);
  }
  return pages.map((page, n) => {
    const last = pages.lastIndexOf(page, n - 1);
    return n === 0 || last < 0 || new Set(pages.slice(last + 1, n)).size >= 4;
  });
}

/** The look-ups for 1 to 8 weeks, counted by hand. */
const LOOK_UPS: Readonly<Record<string, readonly number[]>> = {
  "weeks 1": [1, 2, 3, 4, 5, 6, 7, 8],
  "days 1": [1, 2, 3, 4, 35, 42, 49, 56],
  "weeks 2": [1, 1, 2, 2, 3, 3, 4, 4],
  "days 2": [1, 1, 2, 2, 3, 3, 4, 4],
};

describe("the list of the processor", () => {
  it.each(RUNS.map((run) => [`${run.weeks} ${run.order} ${run.size}`, run] as const))(
    "%s: needs the table for the right reads",
    (_, run) => {
      const reads = readsOf(run);
      expect(reads.map(({ looks }) => looks)).toEqual(looksOf(run));
      expect(lookUpsOf(reads)).toBe(LOOK_UPS[`${run.order} ${run.size}`]?.[run.weeks - 1]);
      // Each number of these weeks is read one time.
      const days = reads.map(({ week, day }) => `${week} ${day}`);
      expect(new Set(days).size).toBe(run.weeks * 7);
      expect(days).toHaveLength(run.weeks * 7);

      for (const [n, { page, looks, gone, before, after }] of reads.entries()) {
        const pages = after.map((kept) => kept.page);
        expect(pages).toContain(page);
        expect(new Set(pages).size).toBe(pages.length);
        expect(pages.length).toBeLessThanOrEqual(PLACES);
        expect(before).toEqual(n === 0 ? [] : reads[n - 1]?.after);
        // Only a full list loses a row, and it is the row at the bottom.
        expect(gone === null).toBe(!looks || before.length < PLACES);
        if (gone !== null) {
          expect(gone).toBe(before.at(-1));
        }
      }
    },
  );

  test.prop([fc.constantFrom(...RUNS), between(0, 1), between(0, 1), between(0, 1)])(
    "goes through a sum from read to read, and never back",
    (run, one, other, k) => {
      const reads = readsOf(run);
      const [from, to] = [one, other].map((part) => part * reads.length).sort((a, b) => a - b);
      const place = (part: number) => placeAt(reads, from ?? 0, to ?? 0, part);
      expectClose(place(0) + 1, (from ?? 0) + 1, 1e-6);
      expectClose(place(1) + 1, (to ?? 0) + 1, 1e-6);
      expect(place(k)).toBeGreaterThanOrEqual((from ?? 0) - 1e-6);
      expect(place(k)).toBeLessThanOrEqual((to ?? 0) + 1e-6);
      expect(place(k)).toBeLessThanOrEqual(place(k + (1 - k) / 2) + 1e-6);
    },
  );
});

const captionAt = (overrides: Partial<WalkParams>): string => {
  const start = scene.steps.find(({ id }) => id === "try")?.start ?? 0;
  return scene.frame(start + 1, overrides).caption;
};

/** The sentence about a sum, written by hand. */
function sentenceOf({ weeks, order, size }: Run): string {
  const lookUps = LOOK_UPS[`${order} ${size}`]?.[weeks - 1] ?? 0;
  const needs = lookUps === 1 ? "1 look-up" : `${lookUps} look-ups`;
  const pages = size === 1 ? weeks : [1, 1, 2, 2, 3, 3, 4, 4][weeks - 1];
  if (order === "weeks") {
    return `Week by week: ${needs}.`;
  }
  if (pages === 1) {
    return `1 page fits: ${needs}.`;
  }
  return (pages ?? 0) > 4 ? `${pages} pages, 4 places: ${needs}.` : `${pages} pages fit: ${needs}.`;
}

describe("the sum of the person", () => {
  it.each(RUNS.map((run) => [`${run.weeks} ${run.order} ${run.size}`, run] as const))(
    "%s: shows its look-ups",
    (_, run) => {
      const caption = captionAt(choiceOf(run));
      expect(caption).toBe(sentenceOf(run));
      const words = typeset("caption", CAPTION, caption, "text", "title", { anchor: "start" });
      expect(edgesOf(words)[1]).toBeLessThan(800 / 9);

      const looks = looksOf(run);
      const lookUps = looks.filter(Boolean).length;
      const pages = run.size === 1 ? run.weeks : Math.ceil(run.weeks / 2);
      for (const picture of formsOf(ofPerson(run))) {
        expect(textOf(picture, "own count")).toBe(`${lookUps}`);
        expect(textOf(picture, "own words")).toBe(`for ${run.weeks * 7} numbers`);
        // The bright numbers are the reads with a look into the table.
        expect(brightDays(picture)).toHaveLength(lookUps);
        const numbers = picture.labels.filter(({ key }) => key.startsWith("day "));
        expect(numbers).toHaveLength(run.weeks * 7);
        const rows = picture.labels.filter(({ key }) => /^table \d \d page$/.test(key));
        expect(rows).toHaveLength(pages);
        const tiles = picture.labels.filter(({ key }) => /^(large )?page \d$/.test(key));
        expect(tiles.map(wordsOf)).toEqual(rows.map(wordsOf));
        // The list has the last pages, the newest one at the top.
        const kept = Array.from({ length: Math.min(4, pages) }, (_n, n) => pages - 1 - n);
        const expected = kept.map((page) => `${page}:${frameOf(page, run.size)}`);
        expect(listOf(picture)).toEqual([...expected, "-", "-", "-", "-"].slice(0, 4));
      }
    },
  );

  it("has no result before the click, and a click has no meaning before the last step", () => {
    expect(captionAt({})).toBe("Day by day, how many weeks fit?");
    expect(model(at("try")).result).toBeNull();
    const own = choiceOf({ weeks: 3, order: "weeks", size: 2 });
    expect(model({ ...at("ready"), ...own })).toEqual(model(at("ready")));
  });

  it("keeps the sum of the film in all that the person has not selected", () => {
    const film = { weeks: 8, order: "days", size: 1 } as const;
    for (const { weeks, order, size } of RUNS) {
      const choice = choiceOf({ weeks, order, size });
      const only = (part: Partial<WalkParams>) => model({ ...at("try"), ...part }).result?.run;
      expect(only({ weeks: choice.weeks })).toEqual({ ...film, weeks });
      expect(only({ order: choice.order })).toEqual({ ...film, order });
      expect(only({ size: choice.size })).toEqual({ ...film, size });
    }
  });

  it("says when the order is not important", () => {
    for (const run of RUNS) {
      const counts = ORDERS.map((order) => lookUpsOf(readsOf({ ...run, order })));
      const { labels } = model(ofPerson(run)).drawing;
      const says = labels.some(({ key }) => key.startsWith("note fits"));
      if (says) {
        expect(new Set(counts).size).toBe(1);
      }
      expect(says).toBe(run.order === "days" && new Set(counts).size === 1);
    }
  });
});

describe("the click areas", () => {
  const all = [at("try"), { ...at("try"), weeks: 5 }, ...RUNS.map(ofPerson)];

  it("are on each week and on each button in the last step", () => {
    for (const params of all) {
      for (const picture of formsOf(params)) {
        expect(picture.areas).toHaveLength(8 + 2 + 2);
        for (const { key, set, corners, pressed } of picture.areas) {
          const [kind = "", number = ""] = key.split(" ");
          const n = Number(number);
          // An area sets one value. It is pressed only if the person has selected this value.
          const name = kind === "week" ? "weeks" : kind;
          expect(set).toEqual({ [name]: n + 1 });
          expect(pressed).toBe(params[name as "weeks" | "order" | "size"] === n + 1);
          const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
          const area = {
            left: Math.min(...xs),
            right: Math.max(...xs),
            top: Math.min(...ys),
            bottom: Math.max(...ys),
          };
          const parts = kind === "week" ? [0, 6].map((day) => `day ${n} ${day}`) : [key];
          for (const part of parts) {
            expect(isIn(middleIn(picture, part), area)).toBe(true);
          }
          expect(area.bottom - area.top).toBeLessThan(7);
        }
      }
    }
  });

  it("has buttons that lie on no other part", () => {
    for (const picture of formsOf(at("try"))) {
      const isPill = (key: string) => key.startsWith("order ") || key.startsWith("size ");
      const parts = picture.surfaces.filter(({ strength }) => strength > 0);
      const pills = parts.filter(({ key }) => isPill(key));
      expect(pills).toHaveLength(4);
      for (const pill of pills) {
        const own = boxOf(picture, pill.key);
        for (const { key } of parts.filter((part) => part !== pill)) {
          const other = boxOf(picture, key);
          const apart =
            other.left >= own.right ||
            other.right <= own.left ||
            other.top >= own.bottom ||
            other.bottom <= own.top;
          expect(apart, `${pill.key} and ${key}`).toBe(true);
        }
      }
    }
  });

  it("are not there before", () => {
    for (let shot = 0; shot <= shotOf("ready"); shot += 0.5) {
      for (const { areas } of formsOf({ ...START, shot })) {
        expect(areas).toEqual([]);
      }
    }
  });
});

describe("the film", () => {
  const rests = restsOf(scene);
  const film = between(0, shotOf("try")).map((shot): WalkParams => ({ ...START, shot }));
  const picks = fc.constantFrom(...RUNS).map(ofPerson);

  test.prop([fc.oneof(film, picks)])("stays in the picture, with one key for each part", (p) => {
    const { drawing, tall } = model(p);
    expect(outsideOf(drawing, 800 / 9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
    expect([...doubleKeys(drawing), ...doubleKeys(tall)]).toEqual([]);
  });

  it("has no part that comes or goes at once", () => {
    for (const form of ["drawing", "tall"] as const) {
      const pictureAt = (shot: number) => model({ ...START, shot })[form];
      expect(jumpsOf(pictureAt, shotOf("try"), "lines too")).toEqual([]);
    }
  });

  it("never lets a part flash", () => {
    const RATE = 20;
    for (const form of ["drawing", "tall"] as const) {
      const pictures = Array.from({ length: Math.floor(RATE * scene.duration) }, (_, i) => {
        const { surfaces } = model(scene.frame(i / RATE, {}).params as WalkParams)[form];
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
      ...Array.from({ length: 10 * shotOf("try") + 1 }, (_, i) => ({ ...START, shot: i / 10 })),
      ...RUNS.map(ofPerson),
    ];
    for (const params of all) {
      for (const picture of formsOf(params)) {
        expect(textsOnTexts(picture), JSON.stringify(params)).toEqual([]);
      }
    }
  });

  /** For a caption: the rows in the list, the counts, and how many numbers are bright. */
  const SHOWS: Readonly<Record<string, readonly [list: string, counts: string, bright: number]>> = {
    "Here are the steps of 8 weeks.": ["", "", 0],
    "You can add them week by week.": ["", "", 7],
    "Or day by day, first all Mondays.": ["", "", 8],
    "Both ways, the sum is 332.": ["", "", 0],
    "Each week lies on its own page.": ["", "", 0],
    "The table says where each page is.": ["", "", 0],
    "The processor keeps only 4 rows.": ["- - - -", "", 0],
    "The program reads one number.": ["- - - -", "", 1],
    "Page 0 is not in the list yet.": ["- - - -", "", 1],
    "So the processor needs a look-up.": ["- - - -", "1", 1],
    "And it keeps the row in the list.": ["0:41 - - -", "1", 1],
    "The next one needs no look-up.": ["0:41 - - -", "1", 1],
    "Nor does the rest of the week.": ["0:41 - - -", "1", 1],
    "Page 0 leaves, but its week is done.": ["4:90 3:28 2:63 1:17", "5", 5],
    "8 look-ups for 56 numbers.": ["7:84 6:72 5:35 4:90", "8", 8],
    "Start again, with an empty list.": ["- - - -", "8 0", 0],
    "4 Mondays, and the list is full.": ["3:28 2:63 1:17 0:41", "8 4", 4],
    "There is no free row for page 4.": ["3:28 2:63 1:17 0:41", "8 4", 5],
    "So the row of page 0 must leave.": ["4:90 3:28 2:63 1:17", "8 5", 5],
    "Then pages 1, 2 and 3 leave, too.": ["7:84 6:72 5:35 4:90", "8 8", 8],
    "Tuesday starts at page 0 again.": ["7:84 6:72 5:35 4:90", "8 8", 9],
    "But its row is not there any more.": ["7:84 6:72 5:35 4:90", "8 8", 9],
    "So a second look-up for page 0.": ["0:41 7:84 6:72 5:35", "8 9", 9],
    "Each row leaves before its next use.": ["7:84 6:72 5:35 4:90", "8 16", 16],
    "56: one for each number.": ["7:84 6:72 5:35 4:90", "8 56", 56],
    "A real processor loses time here.": ["7:84 6:72 5:35 4:90", "8 56", 56],
    "Now put two weeks on each page.": ["- - - -", "8 56", 0],
    "Day by day again: all 4 pages fit.": ["3:38 2:25 1:30 0:12", "8 56 4", 4],
    "4 look-ups, and not 56.": ["3:38 2:25 1:30 0:12", "8 56 4", 4],
    "Day by day, how many weeks fit?": ["7:84 6:72 5:35 4:90", "", 56],
  };

  it.each(Object.entries(SHOWS))("shows this: %s", (caption, [list, counts, bright]) => {
    const shot = rests.get(caption);
    expect(shot).toBeDefined();
    for (const picture of formsOf({ ...START, shot: shot ?? 0 })) {
      const shown = list === "" ? "" : listOf(picture).join(" ");
      expect(shown).toBe(list);
      const numbers = ["weeks", "days", "large"].flatMap(
        (id) => textOf(picture, `${id} count`) ?? [],
      );
      expect(numbers.join(" ")).toBe(counts);
      expect(brightDays(picture)).toHaveLength(bright);
    }
  });

  it("keeps a number bright if its read needed a look-up, and no other number", () => {
    for (const [shot, run] of [
      ["eight", { weeks: 8, order: "weeks", size: 1 }],
      ["four", { weeks: 8, order: "days", size: 2 }],
    ] as const) {
      const looks = looksOf(run);
      const days = readsOf(run).flatMap(({ week, day }, n) => (looks[n] ? [`${week} ${day}`] : []));
      for (const picture of formsOf(at(shot))) {
        expect([...brightDays(picture)].sort()).toEqual([...days].sort());
      }
    }
  });

  it("keeps the end of a line at the row of its page while the rows move", () => {
    let seen = 0;
    for (let shot = 0; shot < shotOf("all days done"); shot += 0.02) {
      for (const picture of formsOf({ ...START, shot })) {
        const rows = [...picture.surfaces, ...(picture.moving?.surfaces ?? [])];
        // While the look into the table shows, the new row is still on its way.
        if (picture.lines.some((line) => line.key.startsWith("look"))) {
          continue;
        }
        for (const { points } of picture.lines) {
          const [start = [0, 0], end = [0, 0]] = [points[0], points.at(-1)];
          const page = picture.surfaces.find(
            (one) => /^page \d$/.test(one.key) && isIn(start, wider(boxOf(picture, one.key))),
          );
          const row = rows.find(
            (one) =>
              /^kept .* page$/.test(one.key) &&
              one.strength > 0.1 &&
              textOf(picture, one.key) === textOf(picture, page?.key ?? ""),
          );
          if (row !== undefined && Math.abs(end[0] - boxOf(picture, row.key).left) < 0.01) {
            expectClose(end[1] + 100, middleIn(picture, row.key)[1] + 100, 1e-3);
            seen += 1;
          }
        }
      }
    }
    expect(seen).toBeGreaterThan(100);
  });

  it("counts a look-up when the line has come to the table, and never counts back", () => {
    for (const [id, from, to] of [
      ["weeks", "list", "eight"],
      ["days", "again", "time"],
      ["large", "two weeks", "four"],
    ] as const) {
      let last = 0;
      for (let shot = shotOf(from); shot <= shotOf(to); shot += 0.02) {
        const { drawing, tall } = model({ ...START, shot });
        const count = Number(textOf(drawing, `${id} count`) ?? last);
        expect(Number(textOf(tall, `${id} count`) ?? last)).toBe(count);
        expect(count).toBeGreaterThanOrEqual(last);
        // A number becomes bright a moment before its look-up counts.
        const bright = brightDays(drawing).length;
        expect(count).toBeLessThanOrEqual(bright);
        expect(count).toBeGreaterThanOrEqual(bright - 2);
        last = count;
      }
    }
  });

  it("leads the lines from the page to its row in the list, and to its row in the table", () => {
    for (const [shot, page, place] of [
      ["row comes", 0, 0],
      ["next number", 0, 0],
      ["page 0 goes", 4, 0],
      ["page 0 again", 0, 0],
    ] as const) {
      for (const picture of formsOf(at(shot))) {
        expect(picture.lines).toHaveLength(1);
        const [start, end] = picture.lines[0]?.points ?? [];
        expectClose((start?.[1] ?? 0) + 100, middleIn(picture, `page ${page}`)[1] + 100);
        expectClose((end?.[1] ?? 0) + 100, middleIn(picture, `place ${place} page`)[1] + 100);
        expect(picture.lines[0]?.tone).toBe("steps");
      }
    }
    for (const picture of formsOf(at("in the table"))) {
      expect(picture.lines.map(({ tone }) => tone)).toEqual(["steps", "table"]);
      const end = picture.lines[1]?.points.at(-1);
      expectClose((end?.[1] ?? 0) + 100, middleIn(picture, "table 1 0 page")[1] + 100);
      // On a phone, the line comes from the right side: the table is below the list.
      const [left, right] = [
        boxOf(picture, "table 1 0 page").left,
        boxOf(picture, "table 1 0 frame").right,
      ];
      const lines = picture.lines[1]?.points.length;
      expectClose((end?.[0] ?? 0) + 100, (lines === 2 ? left : right) + 100);
    }
    // If the page is not in the list, only the line from the page is there.
    for (const shot of ["not in the list", "page 4", "page 0 is gone"]) {
      for (const picture of formsOf(at(shot))) {
        expect(picture.lines.map(({ tone }) => tone)).toEqual(["steps"]);
      }
    }
  });

  it("keeps the list full in the fast part, without numbers that no one can read", () => {
    for (let k = 0.07; k < 0.95; k += 0.04) {
      const shot = shotOf("all days done") - 1 + k;
      for (const picture of formsOf({ ...START, shot })) {
        const rows = picture.surfaces.filter(({ key }) => /^kept .* page$/.test(key));
        expect(rows.filter(({ strength }) => strength === 1).length).toBeGreaterThanOrEqual(4);
        expect(labelsOf(picture).filter(({ key }) => key.startsWith("kept "))).toEqual([]);
      }
    }
  });

  it("answers the guess of the person", () => {
    const { lookUps, sum } = model(START);
    expect(lookUps).toEqual({ weeks: 8, days: 56, large: 4 });
    expect(sum).toBe(332);
    expect(ANSWERS).toEqual(["8 again", "a few more", "56"]);
    const start = scene.steps.find(({ id }) => id === "days")?.start ?? 0;
    const said = (guess: number) =>
      Array.from(
        { length: 80 },
        (_, i) => scene.frame(start + i / 2, guess === 0 ? {} : { guess }).caption,
      ).find((caption) => caption.endsWith("one for each number."));
    expect([0, 1, 2, 3].map(said)).toEqual([
      "56: one for each number.",
      "No, 56: one for each number.",
      "Far more: one for each number.",
      "Yes, 56: one for each number.",
    ]);
  });

  it("shows each note one time or more, and only one note at a time", () => {
    const seen = new Set<string>();
    for (const name of FILM.names) {
      const { notes } = FILM.at(shotOf(name)).look;
      const shown = NOTE_IDS.filter((id) => notes[id] > 0);
      expect(shown.length).toBeLessThanOrEqual(1);
      for (const id of shown) {
        seen.add(id);
      }
    }
    // The note about a sum that fits comes only after a click.
    expect(NOTE_IDS.filter((id) => !seen.has(id))).toEqual(["fits"]);
  });
});
