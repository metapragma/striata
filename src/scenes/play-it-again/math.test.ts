import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Drawing, type Label, wordsOf as textIn } from "../../math/drawing";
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
import { model, type PlayParams, type Tone } from "./math";
import { FILM, NOTES, shotOf } from "./math/film";
import {
  FIRST,
  type Line,
  type Log,
  OF_PEOPLE,
  openIn,
  type Person,
  pricesIn,
  resultOf,
  STORY,
  type Way,
  wayOf,
  wordsOf,
} from "./math/log";
import { scene } from "./scene";

/**
 * A small database that runs: people take the page one after the other, change its price, and write
 * a line for each thing that they do. It keeps the price in the memory after each line, and the
 * price that a repair must find: the last one of a person who is done.
 */
function database() {
  const log: Line[] = [];
  const memory: number[] = [FIRST];
  const right: number[] = [FIRST];
  let page = FIRST;
  let good = FIRST;
  const write = (line: Line) => {
    page = "now" in line ? line.now : page;
    good = line.kind === "done" ? page : good;
    log.push(line);
    memory.push(page);
    right.push(good);
  };
  return {
    log,
    /** The price in the memory after 0, 1, 2 … lines. */
    memory,
    /** The right price after a crash at the same places. */
    right,
    run(who: Person, prices: readonly number[], end: "done" | "gave up") {
      const old: number[] = [];
      for (const now of prices) {
        old.push(page);
        write({ who, kind: "change", was: page, now });
      }
      while (end === "gave up" && old.length > 0) {
        write({ who, kind: "back", now: old.pop() ?? FIRST });
      }
      write({ who, kind: end });
    },
  };
}

const PEOPLE = ["Ada", "Ben", "Cem"] as const;
const price = fc.integer({ min: 1, max: 9 }).map((n) => 10 * n);
const one = fc.record({
  prices: fc.array(price, { minLength: 1, maxLength: 3 }),
  end: fc.constantFrom("done" as const, "gave up" as const),
});
/** A history of some people, and a crash in it: after a line, with a price on the disk that the page has had. */
const crashes = fc
  .record({
    people: fc.shuffledSubarray([...PEOPLE], { minLength: 1 }),
    work: fc.tuple(one, one, one),
    cut: fc.nat(),
    disk: fc.nat(),
  })
  .map(({ people, work, cut, disk }) => {
    const run = database();
    for (const [i, who] of people.entries()) {
      const { prices, end } = work[i] ?? work[0];
      run.run(who, prices, end);
    }
    const lines = cut % (run.log.length + 1);
    const prices = run.memory.slice(0, lines + 1);
    return {
      log: run.log.slice(0, lines),
      disk: prices[disk % prices.length] ?? FIRST,
      prices,
      memory: run.memory[lines] ?? FIRST,
      right: run.right[lines] ?? FIRST,
    };
  });

/** The lines that a repair writes for the open person: a step back for each change, and a last line. */
function linesOfRepair(log: Log): Line[] {
  const who = log.at(-1)?.who;
  const own = log.filter((line) => line.who === who);
  if (who === undefined || own.some(({ kind }) => kind === "done" || kind === "gave up")) {
    return [];
  }
  const back = own.flatMap((line): Line[] =>
    line.kind === "change" ? [{ who, kind: "back", now: line.was }] : [],
  );
  return [...back.reverse(), { who, kind: "gave up" }];
}

describe("the repair that repeats all", () => {
  test.prop([crashes])(
    "leaves the price of the last person who is done, for each price on the disk",
    ({ log, disk, right }) => {
      expect(resultOf(log, "all", disk)).toBe(right);
    },
  );

  test.prop([crashes])("has the price of the lost memory at its lowest place", (crash) => {
    const down = wayOf(crash.log, "all", crash.disk).filter(({ column }) => column === "down");
    expect(down.length).toBe(crash.log.length + 1);
    // Without a change in the log, nothing says what the memory had. Then the page on the disk is right.
    expect(down.at(-1)?.price).toBe(crash.memory);
  });

  test.prop([crashes, fc.array(fc.nat(), { maxLength: 4 })])(
    "is right after each crash in a repair, as often as it comes",
    ({ log, disk, right }, stops) => {
      let now: Log = log;
      for (const stop of stops) {
        const lines = linesOfRepair(now);
        now = [...now, ...lines.slice(0, stop % (lines.length + 1))];
        expect(resultOf(now, "all", disk)).toBe(right);
      }
    },
  );

  test.prop([crashes])("takes back only changes of the open person", ({ log, disk }) => {
    const back = wayOf(log, "all", disk).filter(({ column, writes }) => column === "up" && writes);
    const open = linesOfRepair(log);
    expect(back.map((stop) => stop.price)).toEqual(
      open.flatMap((line) => ("now" in line ? [line.now] : [])),
    );
    expect(openIn(log)).toEqual(open.length === 0 ? [] : [log.at(-1)?.who]);
  });
});

describe("the short way", () => {
  test.prop([crashes])("ends with the oldest price that it takes back", ({ log, disk }) => {
    const done = new Set(log.filter(({ kind }) => kind === "done").map(({ who }) => who));
    const changes = log.filter((line) => line.kind === "change");
    const lost = changes.find(({ who }) => !done.has(who));
    const last = changes.filter(({ who }) => done.has(who)).at(-1);
    expect(resultOf(log, "short", disk)).toBe(lost?.was ?? last?.now ?? disk);
  });

  it("destroys the 70 of Ben, and only after Ben is done", () => {
    const results = Array.from({ length: STORY.length + 1 }, (_, lines) =>
      resultOf(STORY.slice(0, lines), "short", 80),
    );
    // Before the first line, the page on the disk is still at 60.
    expect(resultOf([], "short", FIRST)).toBe(60);
    expect(results.slice(1)).toEqual([60, 60, 60, 60, 60, 60, 60, 60]);
    const right = Array.from({ length: STORY.length + 1 }, (_, lines) =>
      resultOf(STORY.slice(0, lines), "all", 80),
    );
    expect(right.slice(1)).toEqual([60, 60, 60, 60, 70, 70, 70, 70]);
  });
});

describe("a way beside the log", () => {
  test.prop([crashes, fc.constantFrom<Way>("all", "short")])(
    "goes down past each line, and then up, one line after the other",
    ({ log, disk }, way) => {
      const stops = wayOf(log, way, disk);
      const down = stops.filter(({ column }) => column === "down");
      const up = stops.filter(({ column }) => column === "up");
      expect(stops).toEqual([...down, ...up]);
      expect(down.map(({ row }) => row)).toEqual(
        Array.from({ length: log.length + 1 }, (_, i) => i),
      );
      expect(up.map(({ row }) => row)).toEqual(up.map((_, i) => log.length - i));
      // The way ends where it writes for the last time.
      expect(up.at(-1)?.writes ?? true).toBe(true);
      for (const [i, stop] of stops.entries()) {
        const line = log[stop.row - 1];
        const before = stops[i - 1]?.price ?? disk;
        const value =
          line === undefined
            ? disk
            : stop.column === "down"
              ? "now" in line && line.now
              : "was" in line && line.was;
        expect(stop.price).toBe(stop.writes ? value : before);
      }
    },
  );

  test.prop([crashes])("knows each price that the page on the disk can have", (crash) => {
    expect(new Set(pricesIn(crash.log))).toEqual(new Set(crash.prices));
    expect(new Set(pricesIn(crash.log)).size).toBe(pricesIn(crash.log).length);
  });
});

describe("the story", () => {
  const run = database();
  run.run("Ada", [80], "gave up");
  run.run("Ben", [70], "done");
  run.run("Cem", [90, 50], "gave up");

  it("is what three people write, one after the other", () => {
    expect(STORY).toEqual(run.log.slice(0, 8));
    expect(OF_PEOPLE).toBe(7);
    // The people have written seven lines. The line after them is the first one of the repair.
    expect(STORY[OF_PEOPLE]).toEqual(linesOfRepair(STORY.slice(0, OF_PEOPLE))[0]);
  });

  it("says each line in words", () => {
    expect(STORY.map(wordsOf).map(({ name, words }) => `${name}|${words}`)).toEqual([
      "Ada|was 60, now 80",
      "Ada|back to 60",
      "|Ada gave up",
      "Ben|was 60, now 70",
      "|Ben is done",
      "Cem|was 70, now 90",
      "Cem|was 90, now 50",
      "Cem|back to 90",
    ]);
  });
});

type Picture = Drawing<Tone>;
type Form = "drawing" | "tall";
const FORMS: readonly Form[] = ["drawing", "tall"];
const atTime = (t: number) => scene.frame(t, {}).params as unknown as PlayParams;
/** The scene as it plays, in small steps. */
const EVERY = 0.05;
const PLAYED = Array.from({ length: Math.floor(scene.duration / EVERY) }, (_, i) => {
  const { params, caption } = scene.frame(i * EVERY, {});
  return { t: i * EVERY, caption, params: params as unknown as PlayParams };
});
const FILMED = PLAYED.map(({ params: p }) => model(p));
const TRY = atTime(scene.duration - 0.1);
const at = (shot: string, form: Form = "drawing"): Picture =>
  model({ ...TRY, shot: shotOf(shot) })[form];
/**
 * What a person can set: a crash after a line, a price that the page can have there, one of the two, or
 * nothing. `own` has the values of the person, and the other two are what the picture must then show.
 */
const hands = fc
  .integer({ min: 1, max: OF_PEOPLE })
  .chain((crash) =>
    fc.record({
      crash: fc.constantFrom(crash, 0),
      price: fc.constantFrom(...pricesIn(STORY.slice(0, crash)), 0),
    }),
  )
  .map((own) => ({ own, crash: own.crash || OF_PEOPLE, price: own.price || 80 }));

const middleOf = (picture: Picture, key: string): readonly [number, number] => {
  const { left, right, top, bottom } = boxOf(picture, key);
  return [(left + right) / 2, (top + bottom) / 2];
};
const labelOf = (picture: Picture, key: string): Label<Tone> | undefined =>
  labelsOf(picture).find((text) => text.key === key);

type Column = "down" | "up";
interface Cell {
  readonly row: number;
  readonly column: Column;
  readonly price: string;
  readonly isPage: boolean;
}

/** The numbers in a room, each one at the line that is beside it and below the name of its column. */
function cellsOf(picture: Picture, way: Way): readonly Cell[] {
  const [, first] = middleOf(picture, "disk page");
  const rows = [
    first,
    ...picture.surfaces
      .filter(({ key }) => /^line \d$/.test(key))
      .map(({ key }) => middleOf(picture, key)[1]),
  ];
  const near = (value: number, all: readonly number[]): number =>
    all.reduce(
      (best, other, i) => (Math.abs(other - value) < Math.abs((all[best] ?? 0) - value) ? i : best),
      0,
    );
  const columns = (["down", "up"] as const).map(
    (column) => labelOf(picture, `${way} ${column}`)?.at[0] ?? 0,
  );
  return labelsOf(picture)
    .filter(({ key, strength }) => /^\w+ (price \d+|page number)$/.test(key) && strength > 0.9)
    .filter(({ key }) => key.startsWith(`${way} `))
    .map((text) => ({
      row: near(text.at[1] - 0.327 * text.size, rows),
      column: near(text.at[0], columns) === 0 ? ("down" as const) : ("up" as const),
      price: textIn(text),
      isPage: text.key.endsWith("page number"),
    }))
    .sort((a, b) => (a.column === b.column ? a.row - b.row : a.column < b.column ? -1 : 1));
}

/** The same, from the lines of the log: each line that a way repeats, and each change that it takes back. */
function cellsFrom(log: Log, way: Way, start: number): readonly Cell[] {
  const ended = (who: Person, kind: Line["kind"]) =>
    log.some((line) => line.who === who && line.kind === kind);
  const cells: Cell[] = [{ row: 0, column: "down", price: `${start}`, isPage: false }];
  let last = `${start}`;
  for (const [i, line] of log.entries()) {
    const repeats = way === "all" || (line.kind === "change" && ended(line.who, "done"));
    if (repeats && "now" in line) {
      last = `${line.now}`;
      cells.push({ row: i + 1, column: "down", price: last, isPage: false });
    }
  }
  const back = log
    .flatMap((line, i): Cell[] => {
      const goes = !ended(line.who, "done") && (way === "short" || !ended(line.who, "gave up"));
      return line.kind === "change" && goes
        ? [{ row: i + 1, column: "up", price: `${line.was}`, isPage: false }]
        : [];
    })
    .map((cell, i) => ({ ...cell, isPage: i === 0 }));
  // The page itself ends at the oldest change that goes back, or beside the last line.
  if (back.length > 0) {
    return [...cells, ...back];
  }
  const end: Cell = { row: log.length, column: "down", price: last, isPage: true };
  return [...cells.filter(({ row }) => row !== log.length), end];
}

describe("the picture", () => {
  test.prop([hands])(
    "has each price at its line, for a crash of a person",
    ({ own, crash, price: start }) => {
      const log = STORY.slice(0, crash);
      for (const form of FORMS) {
        const picture = model({ ...TRY, ...own })[form];
        for (const way of ["all", "short"] as const) {
          expect(cellsOf(picture, way)).toEqual(cellsFrom(log, way, start));
          expect(textOf(picture, `${way} result`)).toBe(`${resultOf(log, way, start)}`);
          // The price is below its room.
          const [x, y] = labelOf(picture, `${way} result`)?.at ?? [0, 0];
          const { left, right, bottom } = boxOf(picture, `${way} room`);
          expect([left < x && x < right, bottom < y]).toEqual([true, true]);
        }
        expect(textOf(picture, "disk page number")).toBe(`${start}`);
        const names = ["all name", "short name", "all down", "all up", "short down", "short up"];
        expect(names.map((key) => textOf(picture, key))).toEqual([
          ...["repeat all", "short way"],
          ...(form === "drawing"
            ? ["repeat", "take back", "repeat", "take back"]
            : ["again", "back", "again", "back"]),
        ]);
      }
    },
  );

  it("has each price at its line at the end of each repair of the story", () => {
    const five = STORY.slice(0, 5);
    for (const form of FORMS) {
      expect(cellsOf(at("lost", form), "short")).toEqual(cellsFrom(five, "short", 80));
      expect(cellsOf(at("right", form), "short")).toEqual(cellsFrom(five, "short", 80));
      expect(cellsOf(at("right", form), "all")).toEqual(cellsFrom(five, "all", 80));
      expect(cellsOf(at("seventy", form), "all")).toEqual(
        cellsFrom(STORY.slice(0, OF_PEOPLE), "all", 80),
      );
      expect(cellsOf(at("seventy again", form), "all")).toEqual(cellsFrom(STORY, "all", 80));
    }
  });

  it("has the same prices in the memory as the way down of the repair that repeats all", () => {
    const run = database();
    run.run("Ada", [80], "gave up");
    run.run("Ben", [70], "done");
    run.run("Cem", [90, 50], "done");
    for (const form of FORMS) {
      for (const [shot, lines] of [
        ["ada writes", 1],
        ["ada gives up", 3],
        ["ben", 5],
        ["cem", 7],
      ] as const) {
        const picture = at(shot, form);
        expect(textOf(picture, "memory page number")).toBe(`${run.memory[lines]}`);
        expect(middleOf(picture, "memory page")[1]).toBeCloseTo(
          middleOf(picture, `line ${lines}`)[1],
          6,
        );
        const shown = labelsOf(picture).filter(({ key }) => key.startsWith("memory price"));
        const kept = STORY.slice(0, lines - 1).flatMap((line) =>
          "now" in line ? [`${line.now}`] : [],
        );
        expect(shown.map(textIn)).toEqual([`${FIRST}`, ...kept]);
      }
    }
  });

  it("changes the price in the memory only after the line is on the disk", () => {
    for (const [i, { t }] of PLAYED.entries()) {
      const picture = FILMED[i]?.drawing;
      if (picture === undefined || textOf(picture, "memory name") === undefined) {
        continue;
      }
      const line = STORY.findIndex((_, n) => strengthOf(picture, `line ${n + 1}`) < 1);
      const known = STORY.slice(0, line < 0 ? STORY.length : line);
      const page = labelsOf(picture).filter(({ key }) => key === "memory page number");
      expect([t, page.every((text) => pricesIn(known).includes(Number(textIn(text))))]).toEqual([
        t,
        true,
      ]);
    }
  });

  it("moves the page in the memory to the next line when this line is on the disk", () => {
    for (const { drawing } of FILMED) {
      const lines = STORY.map((_, i) => strengthOf(drawing, `line ${i + 1}`));
      const comes = lines.findIndex((strength) => strength > 0 && strength < 1);
      if (comes > 0 && textOf(drawing, "memory name") !== undefined) {
        const [, y] = middleOf(drawing, "memory page");
        expect(y).toBeCloseTo(middleOf(drawing, `line ${comes}`)[1], 6);
      }
    }
  });

  it("leaves each price at its line as soon as the page goes on", () => {
    const people = STORY.slice(0, OF_PEOPLE);
    for (const form of FORMS) {
      // Stop 1 is beside the page on the disk, and stop n + 1 is beside line n.
      for (let row = 1; row <= OF_PEOPLE; row++) {
        const shot = shotOf("all again") + (row + 1) / (OF_PEOPLE + 1);
        const cells = cellsOf(model({ ...TRY, shot })[form], "all");
        const passed = people
          .slice(0, row - 1)
          .flatMap((line, i) => ("now" in line ? [[i + 1, `${line.now}`]] : []));
        const now = people.slice(0, row).flatMap((line) => ("now" in line ? [`${line.now}`] : []));
        expect(cells.map((cell) => [cell.row, cell.price])).toEqual([
          [0, "80"],
          ...passed,
          [row, now.at(-1)],
        ]);
        // Also while the page is still near.
        const later = model({ ...TRY, shot: shot + 0.4 / (OF_PEOPLE + 1) })[form];
        const line = people[row - 1];
        const kept = line && "now" in line ? `${line.now}` : undefined;
        expect(textOf(later, `all price ${row + 1}`)).toBe(kept);
      }
    }
  });

  it("has the page beside the change that went back, when the repair writes the line about it", () => {
    for (const form of FORMS) {
      for (const shot of ["one step", "its line"]) {
        const page = cellsOf(at(shot, form), "all").find(({ isPage }) => isPage);
        expect(page).toEqual({ row: 7, column: "up", price: "90", isPage: true });
      }
      expect(textOf(at("its line", form), "line 8 words")).toBe("back to 90");
    }
  });

  it("never changes a number while a person can read it", () => {
    const numbersIn = (picture: Picture) =>
      new Map(
        labelsOf(picture)
          .filter(({ key }) => /(page|copy) number$/.test(key))
          .map((text) => [text.key, { words: textIn(text), strength: text.strength }] as const),
      );
    for (const form of FORMS) {
      const all = FILMED.map((m) => numbersIn(m[form]));
      const sudden = all.slice(1).flatMap((now, i) =>
        [...now].flatMap(([key, { words, strength }]) => {
          const before = all[i]?.get(key);
          const isSudden = before && before.words !== words && before.strength + strength > 1.6;
          return isSudden ? [`${key} at ${((i + 1) * EVERY).toFixed(2)}`] : [];
        }),
      );
      // The page on the disk changes below the copy that covers it.
      expect(sudden.map((text) => text.split(" at ")[0])).toEqual(["disk page number"]);
    }
  });

  it("never lets a line of the log leave the disk", () => {
    for (const [i, { t }] of PLAYED.entries()) {
      for (const form of FORMS) {
        const picture = FILMED[i]?.[form] ?? at("own");
        const { top, bottom } = boxOf(picture, "disk room");
        const outside = picture.surfaces.filter(({ key }) => {
          const line = /^line \d$/.test(key) ? boxOf(picture, key) : null;
          return line !== null && (line.top < top || line.bottom > bottom);
        });
        expect([t, outside.map(({ key }) => key)]).toEqual([t, []]);
      }
    }
  });

  it("has space between two rooms", () => {
    for (const shot of FILM.names) {
      for (const form of FORMS) {
        const picture = at(shot, form);
        const rooms = picture.surfaces
          .filter(({ tone }) => tone === "room")
          .map(({ key }) => boxOf(picture, key))
          .sort((a, b) => a.left - b.left);
        for (const [i, { left }] of rooms.slice(1).entries()) {
          expect(left - (rooms[i]?.right ?? 0)).toBeGreaterThan(1);
        }
      }
    }
  });

  it("changes the page on the disk only one time, and the line is there before", () => {
    const seen = FILMED.map(({ drawing }) => textOf(drawing, "disk page number"));
    const free = PLAYED.findIndex(({ params: p }) => p.shot >= shotOf("own"));
    const changes = seen
      .slice(0, free)
      .flatMap((now, i) => (i > 0 && now !== seen[i - 1] ? [i] : []));
    expect(changes.length).toBe(1);
    expect([seen[0], seen.at(-1)]).toEqual(["60", "80"]);
    const picture = FILMED[changes[0] ?? 0]?.drawing ?? at("page");
    expect(strengthOf(picture, "line 1")).toBe(1);
    // The copy starts at the page in the memory, and it lies on the page of the disk just before.
    const first = FILMED.find(({ drawing }) => textOf(drawing, "copy number") !== undefined);
    const start = first?.drawing ?? at("page");
    const [from, copy] = [middleOf(start, "memory page"), middleOf(start, "copy")];
    expect(Math.hypot(from[0] - copy[0], from[1] - copy[1])).toBeLessThan(2);
    const before = FILMED[(changes[0] ?? 0) - 1]?.drawing ?? at("page");
    const [[x, y], [left, top]] = [middleOf(before, "copy"), middleOf(before, "disk page")];
    expect(Math.hypot(x - left, y - top)).toBeLessThan(2);
  });

  it("has no memory after a crash, and no repair while the people work", () => {
    for (const form of FORMS) {
      for (const shot of FILM.names) {
        const picture = at(shot, form);
        const rooms = ["memory", "all", "short"].filter((key) =>
          labelsOf(picture).some((text) => text.key === `${key} name`),
        );
        expect(rooms.includes("memory") && rooms.length > 1).toBe(false);
      }
      for (const shot of ["crash", "must", "second crash", "third crash"]) {
        const names = labelsOf(at(shot, form)).filter(({ key }) => key.endsWith(" name"));
        expect(names.map(textIn).filter((name) => !PEOPLE.some((who) => who === name))).toEqual([
          "disk",
          "page",
        ]);
      }
    }
  });

  test.prop([hands])("has an empty place for each line after the crash", ({ own, crash }) => {
    for (const form of FORMS) {
      const picture = model({ ...TRY, ...own })[form];
      const tones = Array.from(
        { length: OF_PEOPLE },
        (_, i) => picture.surfaces.find(({ key }) => key === `line ${i + 1}`)?.tone,
      );
      expect(tones).toEqual(
        Array.from({ length: OF_PEOPLE }, (_, i) => (i < crash ? "log" : "hole")),
      );
      const bright = picture.surfaces.filter(({ tone, light }) => tone === "log" && light === 1);
      expect(bright.length).toBe(crash);
      expect(picture.surfaces.some(({ key }) => key === "line 8")).toBe(false);
    }
  });

  it("has the color of the answer only for the price after a repair", () => {
    for (const { drawing, tall } of FILMED) {
      for (const picture of [drawing, tall]) {
        const answers = labelsOf(picture).filter(({ parts }) =>
          parts.some((part) => part.tone === "answer"),
        );
        const results = labelsOf(picture).filter(({ key }) => /^(all|short) result$/.test(key));
        expect(answers).toEqual(results);
        const others = [...picture.surfaces, ...(picture.moving?.surfaces ?? [])];
        expect(others.filter(({ tone }) => tone === "answer")).toEqual([]);
      }
    }
  });

  it("makes the line bright that the repair reads", () => {
    const litIn = (picture: Picture) =>
      picture.surfaces.flatMap(({ key, light }) =>
        key.startsWith("line") && light > 0.9 ? [Number(key.slice(5))] : [],
      );
    const between = (from: string, stop: number, stops: number) =>
      model({ ...TRY, shot: shotOf(from) + stop / stops }).drawing;
    // From the page to the last line: stop 1 is the page, and stop n + 1 is line n.
    for (let line = 1; line <= OF_PEOPLE; line++) {
      const [lit, quiet] = [
        litIn(between("all again", line + 1, 8)),
        "now" in (STORY[line - 1] ?? {}),
      ];
      expect(lit).toEqual(quiet ? [line] : []);
    }
    // The short way repeats only line 4.
    for (let stop = 2; stop <= 6; stop++) {
      expect(litIn(between("short", stop, 6))).toEqual([4]);
    }
  });

  it("has a dark edge below each page that is on its way", () => {
    for (const [i, { t }] of PLAYED.entries()) {
      for (const form of FORMS) {
        const { surfaces = [], plates = [] } = FILMED[i]?.[form].moving ?? {};
        expect([t, plates.length]).toEqual([t, surfaces.length]);
        for (const [n, { key }] of surfaces.entries()) {
          const { left, top } = boxOf(FILMED[i]?.[form] ?? at("own"), key);
          expect(plates[n]?.corners.some(([x]) => x < left)).toBe(true);
          expect(plates[n]?.corners.some(([, y]) => y < top)).toBe(true);
        }
      }
    }
  });

  it("moves a page softly, and never lets it come from another place", () => {
    const LIMIT = 6;
    const pagesIn = (picture: Picture) =>
      new Map(
        [...picture.surfaces, ...(picture.moving?.surfaces ?? [])]
          .filter(({ key, strength }) => /page$/.test(key) && strength > 0.3)
          .map(({ key }) => [key, middleOf(picture, key)] as const),
      );
    for (const form of FORMS) {
      const all = FILMED.map((m) => pagesIn(m[form]));
      const fast = all.slice(1).flatMap((now, i) =>
        [...now].flatMap(([key, [x, y]]) => {
          const before = all[i]?.get(key);
          return before !== undefined && Math.hypot(x - before[0], y - before[1]) > LIMIT
            ? [`${key} at ${((i + 1) * EVERY).toFixed(2)}`]
            : [];
        }),
      );
      expect(fast).toEqual([]);
    }
  });

  it("stands on a finished picture when a person goes to a step", () => {
    const shots = scene.steps.map(({ still }) => atTime(still).shot);
    expect(shots).toEqual(
      ["page", "ben first", "all comes", "cem", "its line", "own"].map((shot) => shotOf(shot)),
    );
  });

  it("has nothing that comes or goes at once, as it plays", () => {
    const LONG = 4;
    // The page changes its layer while it moves. The test about the way of a page looks at it.
    const isPage = ({ key }: { readonly key: string }) =>
      /(page|page number|copy|copy number)$/.test(key) || / price \d+$/.test(key);
    const rest = (picture: Picture): Picture => ({
      ...picture,
      surfaces: picture.surfaces.filter((part) => !isPage(part)),
      labels: picture.labels.filter((part) => !isPage(part)),
      moving: { plates: [], surfaces: [], lines: [], labels: [] },
    });
    for (const form of FORMS) {
      const pictureAt = (place: number) => rest(model(atTime(place * LONG))[form]);
      expect(jumpsOf(pictureAt, (scene.duration - 0.01) / LONG)).toEqual([]);
    }
  });

  it("never lets a line flash, but for the lines that a repair reads", () => {
    const [drawings, span] = [FILMED.map(({ drawing }) => drawing), 5];
    const placeOf = (i: number) => {
      const { short, all } = FILM.at(PLAYED[i]?.params.shot ?? 0).ways;
      return short.at + all.at;
    };
    // A page that stands still reads nothing.
    const flashes = flashesIn(drawings, span).filter((flash) => {
      const i = Number(flash.split(" ").at(-1));
      return placeOf(i - 1) === placeOf(i + 1);
    });
    expect(flashes).toEqual([]);
  });

  const expectInOrder = (p: PlayParams) => {
    const { drawing, tall } = model(p);
    expect(outsideOf(drawing, 800 / 9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
    for (const picture of [drawing, tall]) {
      expect(textsOnTexts(picture)).toEqual([]);
      expect(doubleKeys(picture)).toEqual([]);
      expect(notesOnPills(picture, ["line"])).toEqual([]);
    }
  };

  it("stays inside of its edges, and no text lies on another one, as it plays", () => {
    for (const [i, { params: p }] of PLAYED.entries()) {
      if (i % 3 === 0) {
        expectInOrder(p);
      }
    }
  });

  test.prop([hands])("stays inside of its edges for each choice of the person", ({ own }) => {
    expectInOrder({ ...TRY, ...own });
  });

  test.prop([fc.constantFrom(...PLAYED)])("says the same words in both forms", ({ params: p }) => {
    // On a phone, the names of the columns are shorter, and a note has two lines. The price after
    // the repair moves only in the wide form, and the next test looks at it.
    const wordsIn = (picture: Picture) =>
      labelsOf(picture)
        .filter(({ key, strength }) => strength > 0.99 && !/ (down|up)$|result( words)?$/.test(key))
        .map(textIn)
        .join(" ");
    expect(wordsIn(model(p).tall)).toBe(wordsIn(model(p).drawing));
  });

  it("has the same prices after the repair in both forms, and says one time what they are", () => {
    for (const shot of FILM.names) {
      const [wide, tall] = FORMS.map((form) => {
        const texts = labelsOf(at(shot, form)).filter(({ strength }) => strength > 0.99);
        const prices = texts.filter(({ key }) => key.endsWith("result")).map(textIn);
        const words = texts.map(textIn).filter((text) => text === "after the repair");
        expect([shot, words.length]).toEqual([shot, Math.min(prices.length, 1)]);
        return prices;
      });
      expect([shot, tall]).toEqual([shot, wide]);
    }
  });
});

describe("the words", () => {
  const five = STORY.slice(0, 5);
  const people = STORY.slice(0, OF_PEOPLE);
  /** The last moment of each caption. */
  const last = new Map(PLAYED.map(({ caption, t }) => [caption, t] as const));
  const seenAt = (words: string): Picture => {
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
      "The page says: a shirt costs 60. disk",
      "Ada's 80 goes to the disk early. early",
      "But Ada gives up. 60 comes back. back",
      "Then Ben writes 70 and is done. waits",
      "Ben is done. The page must say 70. must",
      "A short way: repeat Ben's change. short",
      "Then take back Ada's. What is left? ask",
      "Ada's 60 is older than Ben's 70. older",
      "Now repeat all, in the old order. checkpoint",
      "Ada's 80 comes, and it goes away. checkpoint",
      "Both have ended, so 70 stays. later",
      "Ada's step back stays at its place. late",
      "This is called repeating history. history",
      "Cem writes 90, and then 50. first",
      "The power fails. Cem is not done. open",
      "The newest first: 90, then 70. oldest",
      "Each step back writes a line, too. middle",
      "Then take back Cem's changes. twice",
      "70 again. The rule stays the same. end",
      "Now move the crash. own",
    ]);
  });

  // The people and the prices of the story, from the log.
  const change = (n: number) => {
    const line = STORY[n - 1];
    if (line?.kind !== "change") {
      throw new Error(`Line ${n} is not a change.`);
    }
    return line;
  };
  const [ada, ben, cem, cemAgain] = [change(1), change(4), change(6), change(7)];
  const right = resultOf(five, "all", 80);

  it("tell the story of the log, sentence after sentence", () => {
    const run = database();
    run.run(ada.who, [ada.now], "gave up");
    run.run(ben.who, [ben.now], "done");
    run.run(cem.who, [cem.now, cemAgain.now], "gave up");
    expect(right).toBe(run.right[5]);
    expect(resultOf(STORY, "all", 80)).toBe(right);
    const short = resultOf(five, "short", 80);
    expect([...last.keys()]).toEqual([
      `The page says: a shirt costs ${FIRST}.`,
      `${ada.who} writes ${ada.now}. The log says it.`,
      `${ada.who}'s ${ada.now} goes to the disk early.`,
      `But ${ada.who} gives up. ${run.memory[2]} comes back.`,
      `Then ${ben.who} writes ${ben.now} and is done.`,
      "The power fails. This is left.",
      `${ben.who} is done. The page must say ${run.right[5]}.`,
      `A short way: repeat ${ben.who}'s change.`,
      `Then take back ${ada.who}'s. What is left?`,
      `${ada.who}'s change goes back.`,
      `${short}! ${ben.who}'s ${ben.now} is lost.`,
      `${ada.who}'s ${ada.was} is older than ${ben.who}'s ${ben.now}.`,
      "Now repeat all, in the old order.",
      `${ada.who}'s ${ada.now} comes, and it goes away.`,
      `${ben.who}'s ${ben.now} comes after it, and stays.`,
      `Both have ended, so ${right} stays.`,
      `${ada.who}'s step back stays at its place.`,
      "This is called repeating history.",
      `${cem.who} writes ${cem.now}, and then ${cemAgain.now}.`,
      `The power fails. ${cem.who} is not done.`,
      "Repeat all, up to the last line.",
      `It says ${run.memory[7]}, as at the crash.`,
      `Then only ${openIn(people).join()}'s changes go back.`,
      `The newest first: ${cemAgain.was}, then ${cem.was}.`,
      "Each step back writes a line, too.",
      "What if the power fails right now?",
      "The same rule again: repeat all.",
      `Then take back ${openIn(STORY).join()}'s changes.`,
      `${right} again. The rule stays the same.`,
      "Now move the crash.",
    ]);
  });

  it("have the prices of the captions in the picture", () => {
    const seen = (words: string, key: string) => textOf(seenAt(words), key);
    expect(seen("The page says: a shirt costs 60.", "disk page number")).toBe("60");
    expect(seen("Ada writes 80. The log says it.", "memory page number")).toBe("80");
    expect(seen("Ada's 80 goes to the disk early.", "disk page number")).toBe("80");
    expect(seen("But Ada gives up. 60 comes back.", "memory page number")).toBe("60");
    expect(seen("Then Ben writes 70 and is done.", "memory page number")).toBe("70");
    expect(seen("Ben's 70 comes after it, and stays.", "all page number")).toBe("70");
    expect(seen("Both have ended, so 70 stays.", "all result")).toBe("70");
    expect(seen("Cem writes 90, and then 50.", "memory page number")).toBe("50");
    expect(seen("It says 50, as at the crash.", "all page number")).toBe("50");
    expect(seen("The newest first: 90, then 70.", "all result")).toBe("70");
    expect(seen("70 again. The rule stays the same.", "all result")).toBe("70");
  });

  it("say a result only when the picture has it", () => {
    for (const [i, { caption }] of PLAYED.entries()) {
      if (/is lost|so 70 stays|says 50|again\. The rule/.test(caption)) {
        const picture = FILMED[i]?.drawing ?? at("page");
        const way = caption.includes("lost") ? "short" : "all";
        const price = caption.includes("lost") ? "60" : caption.includes("50") ? "50" : "70";
        expect([caption, textOf(picture, `${way} page number`)]).toEqual([caption, price]);
      }
    }
  });

  it("have the bright lines that they speak about", () => {
    const ends = STORY.flatMap(({ kind }, i) =>
      kind === "done" || kind === "gave up" ? [i + 1] : [],
    );
    const linesOf = (who: Person, log: Log) =>
      log.flatMap((line, i) => (line.who === who ? [i + 1] : []));
    const story = STORY.map((_, i) => i + 1);
    const expected: Readonly<Record<string, readonly number[]>> = {
      "Ada writes 80. The log says it.": [1],
      "Ada's 80 goes to the disk early.": [1],
      "But Ada gives up. 60 comes back.": [2, 3],
      "Then Ben writes 70 and is done.": linesOf("Ben", five),
      "The power fails. This is left.": story.slice(0, 5),
      "Ben is done. The page must say 70.": [5],
      "A short way: repeat Ben's change.": [4],
      "Then take back Ada's. What is left?": [1],
      "Ada's change goes back.": [1],
      "60! Ben's 70 is lost.": [1],
      "Ada's 60 is older than Ben's 70.": [2, 4],
      "Both have ended, so 70 stays.": ends,
      "Ada's step back stays at its place.": [2],
      "Cem writes 90, and then 50.": linesOf("Cem", people),
      "The power fails. Cem is not done.": linesOf("Cem", people),
      // The repair is beside this line, and it has just read it.
      "Repeat all, up to the last line.": [OF_PEOPLE],
      "It says 50, as at the crash.": [OF_PEOPLE],
      "Then only Cem's changes go back.": [STORY.indexOf(cem) + 1],
      "The same rule again: repeat all.": [8],
      "Then take back Cem's changes.": [STORY.indexOf(cem) + 1],
      "Each step back writes a line, too.": [OF_PEOPLE, 8],
      "What if the power fails right now?": [8],
      "Now move the crash.": story.slice(0, OF_PEOPLE),
    };
    for (const form of FORMS) {
      for (const [caption, t] of last) {
        const bright = model(atTime(t))[form].surfaces.flatMap(({ key, light }) =>
          key.startsWith("line") && light > 0.5 ? [Number(key.slice(5))] : [],
        );
        expect([caption, bright]).toEqual([caption, expected[caption] ?? []]);
      }
    }
  });

  it("have notes that agree with the log", () => {
    const said = (id: keyof typeof NOTES) => NOTES[id].join(" ");
    // Without the step back, the price of Ada could stay: in this log, the page on the disk can have it.
    expect(pricesIn(STORY.slice(0, 3))).toContain(ada.now);
    expect(said("waits")).toBe(`The database made ${ben.who} wait until ${ada.who}'s last line.`);
    // Nothing of Ada is in the short way on the way down.
    const down = wayOf(five, "short", 80).filter(
      ({ column, writes }) => column === "down" && writes,
    );
    expect(down.map(({ row }) => STORY[row - 1]?.who)).toEqual([undefined, ben.who]);
    expect(said("short")).toBe(
      `${ada.who} gave up. So the short way does not repeat ${ada.who}'s lines.`,
    );
    expect(said("older")).toBe(
      `${ada.who} was back at ${ada.was} already, before ${ben.who} wrote ${ben.now}.`,
    );
    expect(said("late")).toBe(`The short way does this step last, after ${ben.who}'s ${ben.now}.`);
    expect(said("ask")).toBe(
      `${ada.who}'s ${ada.now} can be on the disk. So take it back: write the old price.`,
    );
    expect(resultOf(five, "short", 80)).toBe(ada.was);
    expect(said("open")).toBe(`${cem.who} has no last line. So ${cem.who} is still open.`);
    expect(said("first")).toBe(`Now without the first crash: ${cem.who} comes after ${ben.who}.`);
    // At this place, the page has the price that the memory had.
    expect(textOf(at("name"), "all page number")).toBe(textOf(at("ben"), "memory page number"));
    expect(said("history")).toBe(
      "Repeat all gives the price that was in the memory just before the crash.",
    );
    expect(cellsOf(at("its line"), "all").filter(({ column }) => column === "up").length).toBe(1);
    expect(said("middle")).toBe(
      "Back to the middle of this repair: only one change is taken back.",
    );
    const [step, end] = [linesOfRepair(people)[0], linesOfRepair(people).at(-1)];
    const twice = wayOf(STORY, "all", 80).filter(
      ({ row, column, writes, price: now }) =>
        writes && now === cemAgain.was && (row === 8 || column === "up"),
    );
    expect([step && wordsOf(step).words, twice.length]).toEqual([`back to ${cemAgain.was}`, 2]);
    expect(said("twice")).toBe(
      `The step back to ${cemAgain.was} comes two times. No harm: it only writes ${cemAgain.was} again.`,
    );
    expect(said("end")).toBe(
      `This repair writes lines, too, and at the end: ${end && wordsOf(end).words}.`,
    );
  });

  it("say in which order the changes of Cem go back", () => {
    const back = wayOf(people, "all", 80).filter(({ column, writes }) => column === "up" && writes);
    expect(back.map((stop) => stop.price)).toEqual([90, 70]);
    expect(last.has("The newest first: 90, then 70.")).toBe(true);
    // The other order: the old price of the first change, and then of the second one.
    const old = people.flatMap((line) => (line.who === "Cem" && "was" in line ? [line.was] : []));
    expect(NOTES.oldest.join(" ")).toBe(
      `The oldest first, ${old[0]} and then ${old[1]}, would leave ${old.at(-1)}.`,
    );
  });

  it("answer the person", () => {
    const { end } = scene.steps[1] ?? { end: 0 };
    const said = (answer: number) =>
      new Set(PLAYED.filter(({ t }) => t < end).map(({ t }) => scene.frame(t, { answer }).caption));
    expect(last.has("60! Ben's 70 is lost.")).toBe(true);
    expect(said(1)).toContain("Yes, 60. Ben's 70 is lost.");
    expect(said(2)).toContain("Not 70, but 60. Ben's 70 is lost.");
    expect(said(3)).toContain("Not 80, but 60. Ben's 70 is lost.");
    expect(resultOf(five, "short", 80)).toBe(60);
  });

  test.prop([hands])("say in the last step what is true", ({ own, crash, price: start }) => {
    // The page gives only the values that the person has set.
    const set = Object.fromEntries(Object.entries(own).filter(([, value]) => value > 0));
    const { caption } = scene.frame(scene.duration - 0.1, set);
    const log = STORY.slice(0, crash);
    const [short, all] = [resultOf(log, "short", start), resultOf(log, "all", start)];
    expect([short, all]).toEqual([60, crash >= 5 ? 70 : 60]);
    const isNew = own.crash === 0 && own.price === 0;
    expect(caption).toBe(
      isNew
        ? "Now move the crash."
        : crash >= 5
          ? "The short way gives 60, not 70."
          : "Here, both ways give 60.",
    );
    const notes = labelsOf(model({ ...TRY, ...own }).drawing).filter(({ key }) =>
      key.startsWith("note"),
    );
    const open = linesOfRepair(log).length > 0 ? log.at(-1)?.who : undefined;
    expect(notes.map(textIn)).toEqual([
      isNew
        ? "Click a line: the power fails after it. Click the page for another price."
        : open === undefined
          ? "In this log, nobody is open. Only the short way takes something back."
          : crash >= 5
            ? `Both ways take back ${open}'s changes. The short way takes back Ada's, too.`
            : `${open} has no last line. So both ways take back ${open}'s changes.`,
    ]);
    const back = (way: Way) =>
      wayOf(log, way, start).flatMap(({ row, column, writes }) =>
        column === "up" && writes ? [log[row - 1]?.who] : [],
      );
    expect(new Set(back("all"))).toEqual(new Set(open === undefined ? [] : [open]));
    // The short way takes back the change of Ada after each crash.
    expect(back("short")).toContain("Ada");
    expect(open === undefined || back("short").includes(open)).toBe(true);
  });
});

describe("a click", () => {
  test.prop([hands])("moves the crash, or changes the price on the disk", ({ own }) => {
    for (const form of FORMS) {
      const picture = model({ ...TRY, ...own })[form];
      const lines = picture.areas.filter(({ key }) => key.startsWith("crash"));
      expect(lines.map(({ label, set, pressed }) => ({ label, set, pressed }))).toEqual(
        Array.from({ length: OF_PEOPLE }, (_, i) => ({
          label: `The power fails after line ${i + 1}`,
          set: { crash: i + 1 },
          pressed: own.crash === i + 1,
        })),
      );
      const [page, ...others] = picture.areas.filter(({ key }) => !key.startsWith("crash"));
      expect(others).toEqual([]);
      const next = page?.set.price ?? 0;
      expect(page?.label).toBe(`The page on the disk says ${next}`);
      // The next click shows what the area says.
      expect(textOf(model({ ...TRY, ...own, ...page?.set })[form], "disk page number")).toBe(
        `${next}`,
      );
    }
  });

  test.prop([hands])(
    "on the page goes through all prices, and comes back",
    ({ own, price: from }) => {
      const seen: number[] = [];
      let now = from;
      do {
        seen.push(now);
        const { areas } = model({ ...TRY, crash: own.crash, price: now }).drawing;
        now = areas.find(({ key }) => key === "price")?.set.price ?? from;
      } while (now !== from && seen.length < 20);
      expect(new Set(seen)).toEqual(new Set(pricesIn(STORY.slice(0, own.crash || OF_PEOPLE))));
    },
  );

  test.prop([hands, fc.integer({ min: 1, max: OF_PEOPLE })])(
    "on a line gives a price that the page can have there",
    ({ own }, crash) => {
      const picture = model({ ...TRY, ...own, crash }).drawing;
      const seen = Number(textOf(picture, "disk page number"));
      const possible = pricesIn(STORY.slice(0, crash));
      expect(seen).toBe(possible.includes(own.price) ? own.price : 80);
      expect(possible).toContain(seen);
    },
  );

  it("shows no line as chosen before the person has chosen one", () => {
    for (const now of [0, 60]) {
      const { areas } = model({ ...TRY, price: now }).drawing;
      expect(areas.filter(({ pressed }) => pressed)).toEqual([]);
    }
  });

  it("is on its line, or on the page", () => {
    for (const form of FORMS) {
      const picture = at("own", form);
      for (const { key, corners } of picture.areas) {
        const { left, right, top, bottom } = boxOf(
          picture,
          key === "price" ? "disk page" : key.replace("crash", "line"),
        );
        const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
        expect(Math.min(...xs)).toBeCloseTo(left, 6);
        expect(Math.max(...xs)).toBeCloseTo(right, 6);
        expect(Math.min(...ys)).toBeCloseTo(top, 6);
        expect(Math.max(...ys)).toBeCloseTo(bottom, 6);
      }
    }
  });

  it("has a place only in the last step", () => {
    for (const [i, { params: p }] of PLAYED.entries()) {
      const count = FILMED[i]?.drawing.areas.length;
      expect(count).toBe(p.shot === shotOf("own") ? OF_PEOPLE + 1 : 0);
    }
  });
});
