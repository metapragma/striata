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
  outsideOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { model, PICKS, shotOf, type Tone, type TouchParams, WORD } from "./math";
import { pickOf } from "./math/draw";
import { FILM, LIGHTS, NOTE_IDS, NOTES, TIMES } from "./math/film";
import {
  copied,
  freeIn,
  isContent,
  isInFrame,
  isOnDisk,
  othersEnd,
  PROGRAMS,
  type Program,
  START as START_WORLD,
  touch,
  type World,
} from "./math/world";
import { scene } from "./scene";

const START: TouchParams = { shot: 0, guess: 0, pick: 0 };
const at = (shot: string): TouchParams => ({ ...START, shot: shotOf(shot) });
const ofPerson = (pick: number): TouchParams => ({ ...at("try"), pick });

type Picture = Drawing<Tone>;
const formsOf = (params: TouchParams): readonly Picture[] => [
  model(params).drawing,
  model(params).tall,
];
const labelAt = (picture: Picture, key: string) => picture.labels.find((l) => l.key === key);
const middleIn = (picture: Picture, key: string): Place => {
  const { left, right, top, bottom } = boxOf(picture, key);
  return [(left + right) / 2, (top + bottom) / 2];
};
/** The surfaces that are bright. */
const bright = (picture: Picture): readonly string[] =>
  picture.surfaces
    .filter(({ light, strength }) => light > 0.99 && strength > 0.99)
    .map(({ key }) => key)
    .sort();

/**
 * The second way to calculate the memory: no frames, no tables and no disk. Each program has only
 * its words. A copy of a program is a copy of the words. This is what a program sees.
 */
type Words = Readonly<Record<Program, readonly (string | null)[]>>;
const FIRST: Words = { clock: ["alarm", "hand", null, null], second: [] };
const withWord = (words: Words, program: Program, page: number, word: string): Words => ({
  ...words,
  [program]: words[program].map((old, n) => (n === page ? word : old)),
});

/** What a program would read at each of its pages, now. */
function wordsIn(world: World, program: Program): readonly (string | null)[] {
  return world.tables[program].flatMap((row, page) => {
    if (row === "none") {
      return [];
    }
    if (row === "later") {
      return [["alarm", "hand"][page] ?? null];
    }
    const held = isInFrame(row)
      ? world.frames[row.frame]
      : world.moved.find(({ id }) => id === row.disk);
    return [isContent(held) ? held.word : "lost"];
  });
}

/** What must be true in each world. */
function expectSound(world: World): void {
  const rows = PROGRAMS.flatMap((program) => world.tables[program]);
  const contents = [...world.frames.filter(isContent), ...world.moved];
  expect(new Set(contents.map(({ id }) => id)).size).toBe(contents.length);
  // Each content has a row that needs it, and each row leads to a content.
  for (const [frame, held] of world.frames.entries()) {
    const users = rows.filter((row) => isInFrame(row) && row.frame === frame);
    expect(users.length > 0).toBe(isContent(held));
    // Two programs can read one frame, but then nobody can write there.
    if (users.length > 1) {
      expect(users.every((row) => isInFrame(row) && row.read)).toBe(true);
    }
  }
  for (const { id } of world.moved) {
    expect(rows.some((row) => isOnDisk(row) && row.disk === id)).toBe(true);
  }
  expect(world.frames[0]).toBe("system");
  expect([...world.filled].sort()).toEqual(
    world.frames.flatMap((held, frame) => (isContent(held) ? [frame] : [])),
  );
}

interface Step {
  readonly program: Program;
  readonly page: number;
  readonly word: string | null;
}
const steps = (...programs: Program[]): fc.Arbitrary<readonly Step[]> =>
  fc.array(
    fc.record({
      program: fc.constantFrom(...programs),
      page: fc.nat(4),
      word: fc.option(fc.constantFrom("one", "two", "six")),
    }),
    { maxLength: 12 },
  );

describe("the memory", () => {
  const play = (world: World, words: Words, all: readonly Step[]): [World, Words] => {
    let [now, seen] = [world, words];
    for (const { program, page, word } of all) {
      const row = now.tables[program][page] ?? "none";
      const full = freeIn(now).length === 0;
      const { kind, frame, left, done } = touch(now, program, page, word);
      const has = page < seen[program].length;
      expect(kind === "ends").toBe(!has);
      expect(frame === null).toBe(kind === "ends");
      // In this model, a touch needs a frame if the page has none, or if it writes to a shared page.
      const comes = kind === "zeros" || kind === "file" || kind === "disk" || kind === "copy";
      expect(comes).toBe(has && (!isInFrame(row) || kind === "copy"));
      expect(left === now).toBe(!(comes && full));
      if (kind === "ends") {
        // The program has no page any more.
        seen = { ...seen, [program]: [] };
      } else if (word !== null) {
        seen = withWord(seen, program, page, word);
      }
      now = done;
      expectSound(now);
      for (const name of PROGRAMS) {
        expect(wordsIn(now, name)).toEqual(seen[name]);
      }
      // The same touch never stops a second time.
      expect(["passes", "ends"]).toContain(touch(now, program, page, word).kind);
    }
    return [now, seen];
  };

  test.prop([steps("clock"), steps("clock", "second"), fc.boolean()])(
    "gives each program its own words, although pages share frames, leave and come back",
    (alone, both, end) => {
      const [world, words] = play(START_WORLD, FIRST, alone);
      const free = end ? othersEnd(world) : world;
      play(copied(free), { clock: words.clock, second: words.clock }, both);
    },
  );
});

/** What happens at a click on each page, written by hand: first the clock, then its copy. */
const AFTER_CLICK: readonly (readonly [name: string, frame: number | null, caption: string])[] = [
  ["clock", 8, "Frame 5 was shared: a stop, a copy."],
  ["clock", 8, "Frame 3 was shared: a stop, a copy."],
  ["clock", 6, "It stops, but needs no new frame."],
  ["clock", 8, "Page 3 starts with zeros, then hi."],
  ["clock", null, "Row 4 says none: the clock ends."],
  ["clock", null, "Row 5 says none: the clock ends."],
  ["clock 2", 8, "Frame 5 was shared: a stop, a copy."],
  ["clock 2", 8, "Frame 3 was shared: a stop, a copy."],
  ["clock 2", 7, "No stop: row 2 does not say read."],
  ["clock 2", 8, "Page 3 starts with zeros, then hi."],
  ["clock 2", null, "Row 4 says none: clock 2 ends."],
  ["clock 2", null, "Row 5 says none: clock 2 ends."],
];
const captionAt = (overrides: Partial<TouchParams>): string => {
  const start = scene.steps.find(({ id }) => id === "try")?.start ?? 0;
  return scene.frame(start + 1, overrides).caption;
};

describe("the write of the person", () => {
  it.each(AFTER_CLICK.map((expected, i) => [i + 1, ...expected] as const))(
    "%i: %s, frame %s: %s",
    (pick, name, frame, caption) => {
      const [program, page] = [name === "clock" ? "clock" : "second", (pick - 1) % 6] as const;
      expect(captionAt({ pick })).toBe(caption);
      const words = typeset("caption", CAPTION, caption, "text", "title", { anchor: "start" });
      expect(edgesOf(words)[1]).toBeLessThan(800 / 9);

      const { result } = model(ofPerson(pick));
      expect(result).toMatchObject({ program, page, frame });
      for (const picture of formsOf(ofPerson(pick))) {
        expect(textOf(picture, "own address")).toBe(`${page}30`);
        expect(textOf(picture, "own address note")).toBe(`writes ${WORD}`);
        if (frame === null) {
          expect(textOf(picture, "own stopped")).toBe("ended");
          expect(bright(picture)).toEqual([`${program} asks ${page}`]);
          // Its table is empty, and the frame that only this program had is free again.
          const own = program === "clock" ? 6 : 7;
          for (const n of [3, 5, 6, 7]) {
            expect(labelAt(picture, `free ${n}`) !== undefined).toBe(n === own);
          }
          for (const n of [0, 1, 2, 3, 4, 5]) {
            expect(textOf(picture, `${program} none ${n}`)).toBe("none");
          }
          continue;
        }
        expect(labelAt(picture, "own stopped")).toBeUndefined();
        expect(textOf(picture, "own place")).toBe(`${frame}30`);
        expect(textOf(picture, `${program} row ${page}`)).toBe(`${frame}`);
        // The word is in this frame, and in no other one.
        const hi = picture.labels.filter(({ parts }) => parts.some(({ text }) => text === WORD));
        expect(hi).toHaveLength(1);
        expectClose((hi[0]?.at[1] ?? 0) + 100, wordHeightIn(picture, frame) + 100);
        // The page has the color of the program that writes.
        const inFrame = picture.surfaces.find(({ key }) => `${key} word` === hi[0]?.key);
        expect(inFrame?.tone).toBe(program);
      }
    },
  );

  /** The height of the words in a frame. All words have one size. */
  function wordHeightIn(picture: Picture, frame: number): number {
    const system = labelAt(picture, "system 0")?.at[1] ?? 0;
    const [first, own] = [0, frame].map((n) => middleIn(picture, `frame ${n}`)[1]);
    return system + (own ?? 0) - (first ?? 0);
  }

  it("has no result before the click, and a click has no meaning before the last step", () => {
    expect(PICKS).toBe(AFTER_CLICK.length);
    expect(captionAt({})).toBe("Which writes need a new frame?");
    expect(model(at("try")).result).toBeNull();
    // The click has no meaning before the last step.
    expect(model({ ...at("ready"), pick: 3 })).toEqual({
      ...model(at("ready")),
    });
  });
});

describe("the click areas", () => {
  it("are on each page of both clocks in the last step", () => {
    for (const pick of Array.from({ length: PICKS + 1 }, (_, n) => n)) {
      for (const picture of formsOf(ofPerson(pick))) {
        expect(picture.areas).toHaveLength(PICKS);
        for (const { key, set, corners, pressed } of picture.areas) {
          const [program = "clock", number = ""] = key.split(" ");
          const own = pickOf(program as Program, Number(number));
          expect(set).toEqual({ pick: own });
          expect(pressed).toBe(pick === own);
          const page = middleIn(picture, `${program} page ${number}`);
          const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
          const area = {
            left: Math.min(...xs),
            right: Math.max(...xs),
            top: Math.min(...ys),
            bottom: Math.max(...ys),
          };
          expect(isIn(page, area)).toBe(true);
          expect(isIn(middleIn(picture, `${program} empty row ${number}`), area)).toBe(true);
          expect(area.bottom - area.top).toBeLessThan(6);
        }
        const all = picture.areas.map(({ set }) => (set as { pick: number }).pick);
        expect([...all].sort((a, b) => a - b)).toEqual(AFTER_CLICK.map((_, i) => i + 1));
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
  const film = between(0, shotOf("try")).map((shot): TouchParams => ({ ...START, shot }));
  const picks = fc.integer({ min: 0, max: PICKS }).map(ofPerson);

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
    const models = Array.from({ length: Math.floor(RATE * scene.duration) }, (_, i) =>
      model(scene.frame(i / RATE, {}).params as TouchParams),
    );
    for (const form of ["drawing", "tall"] as const) {
      const pictures = models.map((moment) => moment[form]);
      for (const seconds of [0.5, 0.75]) {
        expect(flashesIn(pictures, RATE * seconds)).toEqual([]);
      }
    }
  });

  it("changes the word in a frame only when the write comes there", () => {
    for (const [shot, old, word, row] of [
      ["noon again", "zeros", "noon", "clock 2"],
      ["tea passes", "noon", "tea", "clock 2"],
      ["party again", "tea", "party", "second 2"],
    ] as const) {
      const id = row.replace(" ", " in ");
      for (let step = 0; step <= 20; step += 1) {
        const { drawing } = model({ ...START, shot: shotOf(shot) - 1 + step / 20 });
        const pointsOf = (key: string) => drawing.lines.find((line) => line.key === key)?.points;
        const [start, end] = pointsOf(row) ?? [];
        const now = pointsOf(`${row} way`)?.[1] ?? start;
        const done = ((now?.[0] ?? 0) - (start?.[0] ?? 0)) / ((end?.[0] ?? 0) - (start?.[0] ?? 0));
        const shown = drawing.labels.filter(({ key }) => key === `${id} word`).map(wordsOf);
        if (done < 0.8 || step === 20) {
          expect(shown, `${shot} ${step}`).toEqual([step === 20 ? word : old]);
        }
      }
    }
  });

  it("never has a text on another text", () => {
    const all = [
      ...Array.from({ length: 10 * shotOf("try") }, (_, i) => ({ ...START, shot: i / 10 })),
      ...AFTER_CLICK.map((_, i) => ofPerson(i + 1)),
    ];
    for (const params of all) {
      for (const picture of formsOf(params)) {
        // A page that comes in a frame has the same number as the frame below it.
        const wrong = textsOnTexts(picture).filter((pair) => {
          const [one = "", other = ""] = pair.split(" on ");
          return textOf(picture, one) !== textOf(picture, other);
        });
        expect(wrong, JSON.stringify(params)).toEqual([]);
      }
    }
  });

  /** For a caption: the words in the frames that are not free, and the rows of the two tables. */
  const SHOWS: Readonly<Record<string, readonly [frames: string, clock: string, second?: string]>> =
    {
      "Page 2 belongs to the clock.": ["", "later later later later none none"],
      "So the system takes a free frame.": ["", "later later later later none none"],
      "It fills the frame with zeros.": ["3 zeros", "later later later later none none"],
      "And it writes frame 3 in the row.": ["3 zeros", "later later 3 later none none"],
      "Then the same write runs again.": ["3 noon", "later later 3 later none none"],
      "The stop made the first write slow.": ["3 tea", "later later 3 later none none"],
      "So the system copies it to a frame.": ["3 tea 5 alarm", "later later 3 later none none"],
      "The disk makes a stop far longer.": ["3 tea 5 alarm", "5 later 3 later none none"],
      "So another page must leave first.": ["5 alarm", "5 later disk later none none"],
      "Then page 1 gets this frame.": ["3 hand 5 alarm", "5 3 disk later none none"],
      "Now a read of page 2 stops again.": ["3 hand 5 alarm", "5 3 disk later none none"],
      "Page 2 comes back to a free frame.": ["3 hand 5 alarm 6 tea", "5 3 disk later none none"],
      "Then the same read runs again.": ["3 hand 5 alarm 6 tea", "5 3 6 later none none"],
      "A new table, but the same frames.": [
        "3 hand 5 alarm 6 tea",
        "5 3 6 later none none",
        "5 3 6 later none none",
      ],
      "Now both can only read them.": [
        "3 hand 5 alarm 6 tea",
        "5r 3r 6r later none none",
        "5r 3r 6r later none none",
      ],
      "The system copies only this page.": [
        "3 hand 5 alarm 6 tea 7 tea",
        "5r 3r 6r later none none",
        "5r 3r 6r later none none",
      ],
      "The first clock still reads tea.": [
        "3 hand 5 alarm 6 tea 7 party",
        "5r 3r 6r later none none",
        "5r 3r 7 later none none",
      ],
    };

  it.each(Object.entries(SHOWS))("shows this: %s", (caption, [frames, clock, second]) => {
    // The caption of the write is there two times. The first one is the one of the first step.
    const shot = caption.startsWith("Then the same write")
      ? shotOf("noon again")
      : (rests.get(caption) ?? -1);
    for (const picture of formsOf({ ...START, shot })) {
      const table = (program: Program) =>
        [0, 1, 2, 3, 4, 5]
          .map((page) => {
            const row = labelAt(picture, `${program} row ${page}`);
            const read = labelAt(picture, `${program} read ${page}`) === undefined ? "" : "r";
            const word = ["later", "none", "disk"].find(
              (name) => labelAt(picture, `${program} ${name} ${page}`) !== undefined,
            );
            return row === undefined ? word : `${row.parts[0]?.text}${read}`;
          })
          .join(" ");
      expect(table("clock")).toBe(clock);
      expect(table("second").trim()).toBe(second ?? "");
      const contents = picture.surfaces.filter(({ key }) => /^(clock|second) in/.test(key));
      const inFrames = Array.from({ length: 10 }, (_, n) => {
        const frame = boxOf(picture, `frame ${n}`);
        const page = contents.find(({ key }) => isIn(middleIn(picture, key), frame));
        // The number of the frame is there one time: a page in the frame has it.
        expect(labelAt(picture, `frame ${n}`) === undefined).toBe(page !== undefined);
        return page === undefined ? [] : [`${n} ${textOf(picture, `${page.key} word`)}`];
      }).flat();
      expect(inFrames.join(" ")).toBe(frames);
    }
  });

  it("keeps the numbers of the clock while its copy comes", () => {
    for (let shot = shotOf("tea again"); shot <= shotOf("party again"); shot += 0.1) {
      for (const picture of formsOf({ ...START, shot })) {
        for (const page of [0, 1, 2]) {
          expect(labelAt(picture, `clock row ${page}`)?.strength).toBe(1);
        }
      }
    }
  });

  it("gives a page on its way the number of its page or of its frame, and no other one", () => {
    const ways = {
      "alarm comes": "0 5",
      "tea leaves": "3 2",
      "hand comes": "1 3",
      "tea comes": "2 6",
      "one copy": "6 7",
    };
    for (const [shot, numbers] of Object.entries(ways)) {
      for (const [before, form] of [0, 1].flatMap((n) => [
        [n, "drawing"] as const,
        [n, "tall"] as const,
      ])) {
        const now = { ...START, shot: shotOf(shot) - 0.93 + 0.92 * before };
        const picture = model(now)[form];
        const { surfaces = [], labels = [] } = picture.moving ?? {};
        expect(surfaces).toHaveLength(1);
        const strong = labels.filter(({ style, strength }) => style === "count" && strength > 0.9);
        expect(strong.map(wordsOf)).toEqual([numbers.split(" ")[before]]);
        if (before === 0 && shot !== "tea leaves") {
          // A frame keeps its number until the page is there. A page from the file starts bright.
          const frame = labelAt(picture, `frame ${numbers.split(" ")[1]}`);
          expect(frame?.strength).toBe(1);
        }
        if (before === 0 && shot === "alarm comes") {
          expect(surfaces[0]?.light).toBeGreaterThan(0.9);
        }
      }
    }
  });

  it("writes the row before the instruction runs again", () => {
    const stops = [
      ["zeros", "in the row", "noon again", "clock row 2", "3"],
      ["alarm comes", "alarm in the row", "alarm again", "clock row 0", "5"],
      ["hand comes", "hand in the row", "hand again", "clock row 1", "3"],
      ["tea comes", "tea in the row", "tea again", "clock row 2", "6"],
      ["one copy", "copy in the row", "party again", "second row 2", "7"],
    ] as const;
    for (const [filled, row, again, key, frame] of stops) {
      expect(textOf(model(at(filled)).drawing, key)).not.toBe(frame);
      for (const [shot, stopped] of [[row, 1] as const, [again, 0] as const]) {
        const { labels } = model(at(shot)).drawing;
        expect(textOf(model(at(shot)).drawing, key)).toBe(frame);
        expect(labels.filter((text) => wordsOf(text) === "stopped")).toHaveLength(stopped);
      }
    }
  });

  it("lights the page, its row and its frame when the instruction has run", () => {
    const all: readonly (readonly [string, readonly string[]])[] = [
      ["noon again", ["clock in 2", "clock page 2", "clock row 2"]],
      ["tea passes", ["clock in 2", "clock page 2", "clock row 2"]],
      ["alarm again", ["clock in 0", "clock page 0", "clock row 0"]],
      ["hand again", ["clock in 1", "clock page 1", "clock row 1"]],
      ["tea again", ["clock in 2", "clock page 2", "clock row 2"]],
      ["party again", ["second in 2", "second page 2", "second row 2"]],
      ["still tea", ["clock in 2", "clock page 2", "clock row 2"]],
    ];
    for (const [shot, keys] of all) {
      for (const picture of formsOf(at(shot))) {
        expect(bright(picture)).toEqual(keys);
      }
    }
  });

  it("has a page for each light", () => {
    for (const id of LIGHTS) {
      const shown = FILM.names.filter((_, i) => FILM.at(i).look.lights[id] === 1);
      const lit = shown.map((name) => bright(model(at(name)).drawing));
      expect(lit.length, id).toBeGreaterThan(0);
      for (const keys of lit) {
        expect(keys).toContain(id);
      }
    }
  });

  it("says how many frames are free", () => {
    for (const [shot, said] of [
      ["two free", "But only 2 frames are free."],
      ["others end", "Other programs end: 4 free frames."],
    ] as const) {
      expect(rests.has(said)).toBe(true);
      for (const { labels } of formsOf(at(shot))) {
        const free = labels.filter((text) => wordsOf(text) === "free");
        expect(said).toContain(` ${free.length} `);
      }
    }
  });

  it("shows the place for a page that leaves only from the moment when no frame is free", () => {
    const shown = FILM.names.filter((name) =>
      formsOf(at(name)).some((picture) => labelAt(picture, "disk room") !== undefined),
    );
    expect([shown[0], shown.at(-1)]).toEqual(["hand stops", "tea again"]);
  });

  it("shows the times one after the other", () => {
    const timesAt = (shot: string) =>
      model(at(shot)).drawing.labels.flatMap(({ key, parts }) =>
        /^time \w+$/.test(key) ? parts.map(({ text }) => text) : [],
      );
    expect(timesAt("tea passes")).toEqual([]);
    expect(timesAt("two times")).toEqual(["1,100 ns", "25 ns"]);
    expect(timesAt("disk time")).toEqual(["1,100 ns", "25 ns", "53,000 ns"]);
    expect(timesAt("hand")).toEqual([]);
    // "The disk makes a stop far longer."
    expect(TIMES.disk.ns).toBeGreaterThan(10 * TIMES.first.ns);
  });

  it("answers the guess of the person", () => {
    const end = scene.steps.find(({ id }) => id === "start")?.end ?? 0;
    const said = [{}, { guess: 1 }, { guess: 2 }, { guess: 3 }].map(
      (answer) => scene.frame(end - 0.5, answer).caption,
    );
    expect(said).toEqual([
      "With no frame: each row says later.",
      "It can: each row just says later.",
      "Not even 2: each row says later.",
      "With no frame: each row says later.",
    ]);
  });

  it("shows each note, and the one about the own frame only after the click that needs it", () => {
    for (const id of NOTE_IDS) {
      const shown = FILM.names.filter((_, i) => FILM.at(i).look.notes[id] === 1);
      expect(shown.length > 0, id).toBe(id !== "alone");
    }
    for (const [i, [, , caption]] of AFTER_CLICK.entries()) {
      const id = caption.startsWith("It stops") ? "alone" : "try";
      for (const picture of formsOf(ofPerson(i + 1))) {
        const notes = picture.labels.filter(({ key }) => key.startsWith("note "));
        expect(notes.map(wordsOf).join(" ")).toBe(NOTES[id].join(" "));
      }
    }
  });
});
