import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing, Label } from "../../math/drawing";
import { restsOf } from "../../test/film";
import {
  boxOf,
  doubleKeys,
  isIn,
  jumpsOf,
  labelsOf,
  lettersOf,
  outsideOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { type LevelParams, model, type Tone } from "./math";
import { ANSWERS } from "./math/draw";
import { FILM, FIRST, shotOf } from "./math/film";
import {
  getsIn,
  LEVELS,
  type Level,
  openRows,
  RULES,
  type Rules,
  SHOP,
  THINGS,
} from "./math/levels";
import { scene } from "./scene";

/**
 * A second way to calculate: a small database that keeps each version of a price, with the time at
 * which it was written and the time of its commit. Ada looks at the times 1 and 9.
 */
interface Version {
  readonly price: number;
  readonly written: number;
  readonly committed: number | null;
}
const STORE: Readonly<Record<string, readonly Version[]>> = {
  Book: [{ price: 19, written: 2, committed: 3 }],
  Cap: [
    { price: 12, written: 0, committed: 0 },
    { price: 14, written: 4, committed: 5 },
  ],
  Mug: [
    { price: 17, written: 0, committed: 0 },
    { price: 21, written: 6, committed: null },
  ],
};
const [FIRST_LOOK, SECOND_LOOK] = [1, 9];
type Prices = Readonly<Record<string, number>>;
type Kept = (version: Version) => boolean;
const look = (kept: Kept): Prices =>
  Object.fromEntries(
    Object.entries(STORE).flatMap(([name, versions]) => {
      const last = versions.filter(kept).at(-1);
      return last === undefined ? [] : [[name, last.price]];
    }),
  );
const committedAt =
  (time: number): Kept =>
  ({ committed }) =>
    committed !== null && committed <= time;
const firstLook = look(committedAt(FIRST_LOOK));
/** The ways in which a second look can read. */
const snapshot = firstLook;
const latestCommit = look(committedAt(SECOND_LOOK));
const latestWrite = look(({ written }) => written <= SECOND_LOOK);
/** All that Ada has seen has a lock or a copy, and only other rows are read now. */
const sameRows = { ...latestCommit, ...firstLook };
const BY_HAND: Readonly<Record<Rules, Readonly<Record<Level, Prices>>>> = {
  "The standard": {
    Serializable: snapshot,
    "Repeatable read": sameRows,
    "Read committed": latestCommit,
    "Read uncommitted": latestWrite,
  },
  PostgreSQL: {
    Serializable: snapshot,
    "Repeatable read": snapshot,
    "Read committed": latestCommit,
    "Read uncommitted": latestCommit,
  },
};
const ALL = RULES.flatMap((rules) => LEVELS.map((level) => ({ rules, level })));

describe("the levels", () => {
  it.each(ALL)("let the second look see the right prices: $level, $rules", (choice) => {
    const seen = THINGS.flatMap((thing) => {
      const price = getsIn(thing, choice.level, choice.rules) ? SHOP[thing].now : SHOP[thing].old;
      return price === null ? [] : [[thing, price]];
    });
    expect(Object.fromEntries(seen)).toEqual(BY_HAND[choice.rules][choice.level]);
  });

  it("have the prices of the story", () => {
    expect(BY_HAND["The standard"]).toEqual({
      Serializable: { Cap: 12, Mug: 17 },
      "Repeatable read": { Book: 19, Cap: 12, Mug: 17 },
      "Read committed": { Book: 19, Cap: 14, Mug: 17 },
      "Read uncommitted": { Book: 19, Cap: 14, Mug: 21 },
    });
  });

  it("are in one line: each weaker one lets in the same and one kind more", () => {
    expect(LEVELS.map((level) => openRows(level, "The standard"))).toEqual([0, 1, 2, 3]);
    expect(LEVELS.map((level) => openRows(level, "PostgreSQL"))).toEqual([0, 0, 2, 2]);
  });
});

type Picture = Drawing<Tone>;
const NOTHING: LevelParams = { shot: 0, guess: 0, level: 0, rules: 0 };
const at = (shot: string, more: Partial<LevelParams> = {}): LevelParams => ({
  ...NOTHING,
  shot: shotOf(shot),
  ...more,
});
/** The two forms, with half of the width of each one. */
const formsOf = (p: LevelParams) => {
  const now = model(p);
  return [
    { form: "wide", picture: now.drawing, right: 800 / 9 },
    { form: "phone", picture: now.tall, right: 40 },
  ] as const;
};
const LAST = FILM.names.length - 1;
const params: fc.Arbitrary<LevelParams> = fc.oneof(
  fc.record({
    // Each shot, and moments between two shots.
    shot: fc.integer({ min: 0, max: LAST * 20 }).map((n) => n / 20),
    guess: fc.nat(ANSWERS.length),
    level: fc.constant(0),
    rules: fc.constant(0),
  }),
  fc.record({
    shot: fc.constant(LAST),
    guess: fc.constant(0),
    level: fc.nat(LEVELS.length),
    rules: fc.nat(RULES.length),
  }),
);

type Box = ReturnType<typeof boxOf>;
const middle = ({ left, right, top, bottom }: Box) =>
  [(left + right) / 2, (top + bottom) / 2] as const;
const surfaceOf = (picture: Picture, key: string) =>
  picture.surfaces.find((surface) => surface.key === key);
const textsIn = (picture: Picture, box: Box): readonly Label<Tone>[] =>
  labelsOf(picture)
    .filter((text) => lettersOf(text).every((corner) => isIn(corner, box)))
    .sort((a, b) => a.at[0] - b.at[0]);
const wordsIn = (picture: Picture, box: Box): string =>
  textsIn(picture, box)
    .map(({ key }) => textOf(picture, key))
    .join(" ");

/** What a column of the picture shows: "Cap 12", with a star if it is bright. */
type Row = string;
interface Seen {
  readonly first: readonly Row[] | null;
  readonly shop: readonly Row[];
  readonly second: readonly Row[] | null;
  /** The words below the prices of the shop. */
  readonly tags: readonly string[];
  /** The rows behind the wall. Null: no wall. */
  readonly closed: readonly string[] | null;
  readonly level: string | null;
  /** The rows with a line between two equal prices. */
  readonly joined: readonly string[];
}

const COLUMNS = { first: "First look", shop: "Shop", second: "Second look" } as const;

function seenIn(picture: Picture): Seen {
  const head = (words: string) =>
    labelsOf(picture).find((text) => textOf(picture, text.key) === words);
  /** The boxes of a column, from its first one to its last one: the empty places and the prices. */
  const column = (name: keyof typeof COLUMNS): readonly Box[] | null => {
    const start = head(COLUMNS[name]);
    const places = picture.surfaces.filter(({ key }) => key.startsWith(`place ${name} `));
    if (start === undefined) {
      expect(places).toEqual([]);
      return null;
    }
    expect(places).toHaveLength(3);
    const boxes = places.map(({ key }) => boxOf(picture, key));
    // The name of a column is above it, at its left end.
    expect(start.at[0]).toBeCloseTo(Math.min(...boxes.map(({ left }) => left)), 0);
    expect(start.at[1]).toBeLessThan(Math.min(...boxes.map(({ top }) => top)));
    return boxes.sort((a, b) => a.top - b.top || a.left - b.left);
  };
  const pricesAt = (box: Box) =>
    picture.surfaces.filter(({ key, tone }) => {
      const other = boxOf(picture, key);
      return (
        (tone === "old" || tone === "Ben") &&
        Math.abs(other.left - box.left) < 0.01 &&
        Math.abs(other.top - box.top) < 0.01
      );
    });
  const rowIn = (box: Box): Row => {
    const [price, ...others] = pricesAt(box);
    expect(others).toEqual([]);
    const words = wordsIn(picture, box);
    if (price === undefined) {
      expect(words).toBe("");
      return "";
    }
    const [name = "", number = ""] = words.split(" ");
    // The old prices have the color of the first look, and the new ones have the color of Ben.
    const isOld = firstLook[name] === Number(number);
    expect([name, price.tone]).toEqual([name, isOld ? "old" : "Ben"]);
    const inks = textsIn(picture, box).map(({ parts }) => parts[0]?.tone);
    expect(inks).toEqual(price.light === 1 ? ["dark", "dark"] : ["text", "text"]);
    return `${words}${price.light === 1 ? "*" : ""}`;
  };
  const rows = (name: keyof typeof COLUMNS) => column(name)?.map(rowIn) ?? null;
  const shop = column("shop") ?? [];
  const wall = picture.surfaces.find(({ tone }) => tone === "wall");
  const isThere = head("Isolation level") !== undefined;
  if (!isThere) {
    // Before the name of the column, there is no wall and no level.
    expect(wall).toBeUndefined();
    expect(labelsOf(picture).filter(({ key }) => key.startsWith("name "))).toEqual([]);
  }
  const walled = shop.filter((box) => {
    if (wall === undefined) {
      return false;
    }
    const y = middle(box)[1];
    const { top, bottom } = boxOf(picture, wall.key);
    // A row is behind the wall with all of its height, or not at all.
    expect(boxOf(picture, wall.key).left).toBeGreaterThan(box.right);
    const inWall = [box.top, y, box.bottom].map((one) => one > top && one < bottom);
    expect(new Set(inWall).size).toBe(1);
    return inWall[0];
  });
  const nameOf = (box: Box) => wordsIn(picture, box).split(" ")[0] ?? "";
  const levels = picture.surfaces.filter(
    ({ key, tone }) => tone === "chosen" && key.startsWith("level "),
  );
  expect(levels.length).toBeLessThanOrEqual(1);
  const second = column("second") ?? [];
  const joined = picture.lines.map(({ points, tone }) => {
    expect(tone).toBe("answer");
    const [[x, y] = [0, 0], [end, low] = [0, 0]] = points;
    expect(low).toBe(y);
    const from = shop.find((box) => y > box.top && y < box.bottom && x - box.right < 2);
    const to = second.find((box) => y > box.top && y < box.bottom && box.left - end < 2);
    const words = [from, to].map((box) => (box === undefined ? "" : wordsIn(picture, box)));
    expect(words[0]).toBe(words[1]);
    return words[0]?.split(" ")[0] ?? "";
  });
  return {
    first: rows("first"),
    shop: shop.map(rowIn),
    second: rows("second"),
    tags: shop.map((box) => {
      const tag = labelsOf(picture).find(
        ({ key, at: [x, y] }) =>
          key.startsWith("tag ") &&
          x >= box.left &&
          x < box.right &&
          y > box.bottom &&
          y < box.bottom + 5,
      );
      return tag === undefined ? "" : (textOf(picture, tag.key) ?? "");
    }),
    closed: isThere ? walled.map(nameOf) : null,
    level:
      levels[0] === undefined ? null : wordsIn(picture, boxOf(picture, levels[0].key)) || "nothing",
    joined,
  };
}

const [NEW, CAP, MUG] = ["Book 19", "Cap 14", "Mug 21"] as const;
const YES = "committed";
const NOT = "not committed";
/** The same rows in the first look: from the top to the bottom, or from the left to the right. */
const firstRows = (form: string, rows: readonly Row[] | null) =>
  rows !== null && form === "phone" ? [rows[1], rows[2], rows[0]] : rows;

describe("the picture", () => {
  const old = ["", "Cap 12", "Mug 17"] as const;
  const oldBright = ["", "Cap 12*", "Mug 17*"] as const;
  const empty = ["", "", ""] as const;
  const start: Seen = {
    first: null,
    shop: oldBright,
    second: null,
    tags: empty,
    closed: null,
    level: null,
    joined: [],
  };
  const later: Seen = {
    ...start,
    first: old,
    shop: [NEW, CAP, MUG],
    second: empty,
    tags: [YES, YES, NOT],
  };
  const all = ["Book", "Cap", "Mug"] as const;
  const highest: Seen = { ...later, closed: all, level: "Serializable", second: old };
  const lower: Seen = { ...highest, level: "Repeatable read" };
  const open: Seen = {
    ...lower,
    closed: ["Cap", "Mug"],
    joined: ["Book"],
    second: [NEW, "Cap 12", "Mug 17"],
  };
  const committed: Seen = {
    ...open,
    level: "Read committed",
    closed: ["Mug"],
    joined: ["Book", "Cap"],
    second: [NEW, CAP, "Mug 17"],
  };
  const none: Seen = {
    ...committed,
    level: "Read uncommitted",
    closed: [],
    joined: all,
    second: [NEW, CAP, MUG],
  };
  const DAY = {
    start,
    "first look": { ...start, first: oldBright },
    book: { ...start, first: old, shop: ["Book 19*", "Cap 12", "Mug 17"] },
    "book committed": {
      ...start,
      first: old,
      shop: ["Book 19*", "Cap 12", "Mug 17"],
      tags: [YES, "", ""],
    },
    cap: { ...start, first: old, shop: [NEW, "Cap 14*", "Mug 17"], tags: [YES, "", ""] },
    "cap committed": {
      ...start,
      first: old,
      shop: [NEW, "Cap 14*", "Mug 17"],
      tags: [YES, YES, ""],
    },
    mug: { ...start, first: old, shop: [NEW, CAP, "Mug 21*"], tags: [YES, YES, ""] },
    "open change": { ...later, second: null, shop: [NEW, CAP, "Mug 21*"] },
    "second look": later,
    wall: { ...later, closed: all },
    serializable: { ...highest, second: empty },
    "nothing in": { ...highest, first: oldBright, second: oldBright },
    how: { ...highest, first: oldBright, second: oldBright },
    stronger: highest,
    "repeatable read": { ...lower, closed: ["Cap", "Mug"] },
    ask: { ...lower, closed: ["Cap", "Mug"] },
    "book in": {
      ...open,
      shop: ["Book 19*", CAP, MUG],
      second: ["Book 19*", "Cap 12", "Mug 17"],
    },
    "old rows": { ...open, first: oldBright, second: [NEW, "Cap 12*", "Mug 17*"] },
    "one more": { ...open, second: ["Book 19*", "Cap 12", "Mug 17"] },
    "read committed": {
      ...committed,
      joined: ["Book"],
      second: open.second,
    },
    "cap in": {
      ...committed,
      shop: [NEW, "Cap 14*", MUG],
      second: [NEW, "Cap 14*", "Mug 17"],
    },
    usual: {
      ...committed,
      shop: ["Book 19*", "Cap 14*", MUG],
      second: ["Book 19*", "Cap 14*", "Mug 17"],
    },
    "read uncommitted": {
      ...none,
      joined: committed.joined,
      second: committed.second,
    },
    "mug in": { ...none, shop: [NEW, CAP, "Mug 21*"], second: [NEW, CAP, "Mug 21*"] },
    back: {
      ...none,
      joined: ["Book", "Cap"],
      shop: [NEW, CAP, "Mug 17*"],
      second: [NEW, CAP, "Mug 21*"],
      tags: [YES, YES, ""],
    },
    again: {
      ...open,
      shop: ["Book 19*", CAP, MUG],
      second: ["Book 19*", "Cap 12", "Mug 17"],
    },
    may: {
      ...open,
      shop: ["Book 19*", CAP, MUG],
      second: ["Book 19*", "Cap 12", "Mug 17"],
    },
    less: { ...lower, shop: ["Book 19*", CAP, MUG] },
    try: {
      ...lower,
      first: oldBright,
      shop: ["Book 19*", "Cap 14*", "Mug 21*"],
      second: oldBright,
    },
  } as const satisfies Readonly<Record<string, Seen>>;

  it("has a row in the table by hand for each shot", () => {
    expect(FILM.names).toEqual(Object.keys(DAY));
  });

  it.each(Object.entries(DAY))("shows the prices, the wall and the level: %s", (shot, seen) => {
    for (const { form, picture } of formsOf(at(shot))) {
      expect(seenIn(picture), form).toEqual({ ...seen, first: firstRows(form, seen.first) });
    }
  });

  it.each(ALL)("shows the choice in the last step: $level, $rules", ({ level, rules }) => {
    const [l, d] = [LEVELS.indexOf(level) + 1, RULES.indexOf(rules) + 1];
    const now = BY_HAND[rules][level];
    const got = Object.entries(latestWrite).filter(([name, price]) => now[name] === price);
    for (const { form, picture } of formsOf(at("try", { level: l, rules: d }))) {
      const names = got.map(([name]) => name);
      expect(seenIn(picture), form).toEqual({
        ...DAY.try,
        first: firstRows(form, oldBright),
        level,
        joined: names,
        closed: all.filter((name) => !names.includes(name)),
        second: all.map((name) => (now[name] === undefined ? "" : `${name} ${now[name]}*`)),
      });
      const pressed = picture.areas.filter((area) => area.pressed);
      expect(pressed.map(({ label, set }) => [label, set])).toEqual([
        [level, { level: l }],
        [rules, { rules: d }],
      ]);
      // The chosen pill of the database is the pressed one.
      const chosen = picture.surfaces.filter(
        ({ key, tone }) => tone === "chosen" && !key.startsWith("level "),
      );
      expect(chosen.map(({ key }) => wordsIn(picture, boxOf(picture, key)))).toEqual([rules]);
    }
  });

  it("changes only one of the two choices with a click", () => {
    const only = (more: Partial<LevelParams>) => model(at("try", more)).choice;
    expect(only({})).toBeNull();
    expect(only({ level: 4 })).toEqual({ level: "Read uncommitted", rules: "PostgreSQL" });
    expect(only({ rules: 1 })).toEqual({ level: "Repeatable read", rules: "The standard" });
    expect(FIRST).toEqual({ level: "Repeatable read", rules: "PostgreSQL" });
  });

  it("has the areas of the last step at their names, and none is pressed before a click", () => {
    for (const { picture } of formsOf(at("try"))) {
      expect(picture.areas.map(({ label, set }) => [label, set])).toEqual([
        ["Serializable", { level: 1 }],
        ["Repeatable read", { level: 2 }],
        ["Read committed", { level: 3 }],
        ["Read uncommitted", { level: 4 }],
        ["The standard", { rules: 1 }],
        ["PostgreSQL", { rules: 2 }],
      ]);
      expect(picture.areas.filter(({ pressed }) => pressed)).toEqual([]);
      const tops: number[] = [];
      for (const { corners, label } of picture.areas) {
        const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
        const box = {
          left: Math.min(...xs),
          right: Math.max(...xs),
          top: Math.min(...ys),
          bottom: Math.max(...ys),
        };
        expect(wordsIn(picture, box)).toBe(label);
        tops.push(box.top);
      }
      // A stronger level is higher.
      expect(tops.slice(0, 4)).toEqual([...tops.slice(0, 4)].sort((a, b) => a - b));
    }
  });

  it("has the level at the top of the wall, and its name is dark when it is chosen", () => {
    for (const [i, level] of LEVELS.entries()) {
      for (const { picture } of formsOf(at("try", { level: i + 1, rules: 1 }))) {
        const name = labelsOf(picture).find(({ key }) => textOf(picture, key) === level);
        expect(name?.parts[0]?.tone).toBe("dark");
        for (const other of LEVELS.filter((one) => one !== level)) {
          const text = labelsOf(picture).find(({ key }) => textOf(picture, key) === other);
          expect(text?.parts[0]?.tone).toBe("text");
        }
        const wall = picture.surfaces.find(({ tone }) => tone === "wall");
        const handle = boxOf(picture, `level ${level}`);
        if (level === "Read uncommitted") {
          expect(wall).toBeUndefined();
        } else {
          expect(boxOf(picture, wall?.key ?? "").top).toBeCloseTo(handle.top, 6);
        }
      }
    }
  });

  it("lets a price fly over the wall, with a line behind it that never touches a price", () => {
    for (const [shot, thing] of [
      ["book in", "Book"],
      ["cap in", "Cap"],
      ["mug in", "Mug"],
    ] as const) {
      let last = Number.NEGATIVE_INFINITY;
      for (let k = 1; k < 40; k += 1) {
        const here = shotOf(shot) - 1 + k / 40;
        for (const { form, picture } of formsOf({ ...NOTHING, shot: here })) {
          const price = boxOf(picture, `second ${thing}`);
          // It has the same light as the price in the shop, so it looks as if it comes out of it.
          expect(surfaceOf(picture, `second ${thing}`)?.light).toBe(
            surfaceOf(picture, `shop ${thing}`)?.light,
          );
          const line = picture.lines.find(({ key }) => key === `line ${thing}`);
          const ends = line?.points.map(([x]) => x) ?? [];
          expect(ends.every((x) => x < price.left)).toBe(true);
          expect(ends.every((x) => x > boxOf(picture, `shop ${thing}`).right)).toBe(true);
          const wall = picture.surfaces.find(({ tone }) => tone === "wall");
          if (wall !== undefined) {
            expect(price.bottom).toBeLessThanOrEqual(boxOf(picture, wall.key).top + 0.01);
          }
          if (form === "wide") {
            expect(price.left).toBeGreaterThan(last);
            last = price.left;
          }
        }
      }
    }
  });

  it("makes the wall lower or higher in small steps, and only in one direction", () => {
    const tops = (shot: string, form: "drawing" | "tall") =>
      Array.from({ length: 41 }, (_, k) => {
        const picture = model({ ...NOTHING, shot: shotOf(shot) - 1 + k / 40 })[form];
        const wall = picture.surfaces.find(({ tone }) => tone === "wall");
        return wall === undefined ? undefined : boxOf(picture, wall.key).top;
      }).filter((top) => top !== undefined);
    for (const form of ["drawing", "tall"] as const) {
      for (const [shot, way] of [
        ["repeatable read", 1],
        ["read committed", 1],
        ["read uncommitted", 1],
        ["again", -1],
        ["less", -1],
      ] as const) {
        const all = tops(shot, form);
        const steps = all.slice(1).map((top, i) => way * (top - (all[i] ?? 0)));
        expect(Math.min(...steps), shot).toBeGreaterThanOrEqual(0);
        expect(Math.max(...steps), shot).toBeLessThan(shot === "again" ? 3 : 1.5);
        expect(
          steps.reduce((a, b) => a + b, 0),
          shot,
        ).toBeGreaterThan(10);
      }
    }
  });

  it("has the wall down to the ground, below the name of the weakest level", () => {
    for (const [i] of LEVELS.slice(0, 3).entries()) {
      for (const { picture } of formsOf(at("try", { level: i + 1, rules: 1 }))) {
        const wall = boxOf(picture, "wall");
        const [name, button] = [boxOf(picture, "button Read uncommitted"), wall.bottom];
        expect(button).toBeGreaterThanOrEqual(name.bottom - 0.01);
        expect([wall.left < name.left, wall.right > name.right]).toEqual([true, true]);
        // It stands between the shop and the second look, and it touches none of them.
        expect(wall.left).toBeGreaterThan(boxOf(picture, "place shop Cap").right);
        expect(wall.right).toBeLessThan(boxOf(picture, "place second Cap").left);
      }
    }
  });

  it("has a button with the right ink for each thing that a person can click", () => {
    for (const p of [at("ask"), at("try"), at("try", { level: 1, rules: 1 })]) {
      for (const { picture } of formsOf(p)) {
        for (const { corners, label, pressed } of picture.areas) {
          const [[left, top] = [0, 0]] = [corners[0]];
          const below = picture.surfaces.filter(({ outline }) =>
            outline.some(([x, y]) => Math.abs(x - left) < 0.01 && Math.abs(y - top) < 0.01),
          );
          const tones = below.map(({ tone }) => tone);
          const isChosen = tones.at(-1) === "chosen";
          expect(isChosen || tones.at(-1) === "button", label).toBe(true);
          if (pressed) {
            expect(isChosen, label).toBe(true);
          }
          const words = labelsOf(picture).find(({ key }) => textOf(picture, key) === label);
          expect(words?.parts[0]?.tone, label).toBe(isChosen ? "dark" : "text");
        }
      }
    }
  });

  it("lets the first look come from the side of the shop, without a price on another one", () => {
    const [half, end] = [shotOf("first look") - 0.5, shotOf("first look")].map((shot) =>
      formsOf({ ...NOTHING, shot }).map(({ picture }) =>
        ["Cap", "Mug"].map((thing) => {
          const [copy, price] = [
            boxOf(picture, `first ${thing}`),
            boxOf(picture, `shop old ${thing}`),
          ];
          expect(copy.right < price.left || copy.bottom < price.top).toBe(true);
          const [[x, y], [toX, toY]] = [middle(copy), middle(price)];
          return Math.hypot(x - toX, y - toY);
        }),
      ),
    );
    half?.forEach((form, i) => {
      form.forEach((far, k) => {
        expect(far).toBeLessThan((end?.[i]?.[k] ?? 0) - 1);
      });
    });
    // No name of a column is below a price that moves.
    for (let k = 1; k <= 40; k += 1) {
      for (const { picture } of formsOf({ ...NOTHING, shot: k / 40 })) {
        const names = labelsOf(picture).filter(({ key }) => key.startsWith("head "));
        for (const thing of ["Cap", "Mug"]) {
          const box = boxOf(picture, `first ${thing}`);
          const below = names.filter((name) => {
            const [[left, top], [right, bottom]] = lettersOf(name);
            return left < box.right && right > box.left && top < box.bottom && bottom > box.top;
          });
          expect(below.map(({ key }) => key)).toEqual([]);
        }
      }
    }
  });

  it("never shows the word of a change below the old price", () => {
    for (const shot of ["back", "again"]) {
      for (let k = 0; k <= 40; k += 1) {
        for (const { picture } of formsOf({ ...NOTHING, shot: shotOf(shot) - 1 + k / 40 })) {
          const keys = labelsOf(picture).map(({ key }) => key);
          const both = ["tag Mug", "shop old Mug price"].filter((key) => keys.includes(key));
          expect(both.length, `${shot} ${k}`).toBeLessThan(2);
        }
      }
    }
  });

  it("shows nothing of the answer before the person has answered", () => {
    for (const { picture } of formsOf(at("ask"))) {
      expect(picture.areas.map(({ label, set }) => [label, set])).toEqual([
        ["Nothing", { guess: 1 }],
        ["A new row", { guess: 2 }],
        ["A new price", { guess: 3 }],
      ]);
      // The wall has the height of the level, but nothing has come over it.
      expect(seenIn(picture)).toMatchObject({ level: "Repeatable read", joined: [], second: old });
    }
  });

  it("has nothing to click in the other shots and while the picture moves", () => {
    for (let shot = 0; shot <= LAST; shot += 0.25) {
      if (shot !== shotOf("ask") && shot !== LAST) {
        expect(model({ ...NOTHING, shot }).drawing.areas, `${shot}`).toEqual([]);
        expect(model({ ...NOTHING, shot }).tall.areas, `${shot}`).toEqual([]);
      }
    }
  });

  it("has no jump: no part comes or goes at once", () => {
    for (const form of ["drawing", "tall"] as const) {
      expect(jumpsOf((shot) => model({ ...NOTHING, shot })[form], LAST, "lines too")).toEqual([]);
    }
  });

  it("rests with no part half gone, and with no text on another one", () => {
    for (const [i, shot] of FILM.names.entries()) {
      for (const { picture } of formsOf({ ...NOTHING, shot: i })) {
        const parts = [...labelsOf(picture), ...picture.lines, ...picture.surfaces];
        const half = parts.filter(({ strength }) => strength !== 1).map(({ key }) => key);
        expect(half, shot).toEqual([]);
        expect(textsOnTexts(picture), shot).toEqual([]);
      }
    }
  });

  it("has no text on another one while it moves", () => {
    for (let shot = 0; shot <= LAST; shot += 1 / 40) {
      for (const { picture } of formsOf({ ...NOTHING, shot })) {
        expect(textsOnTexts(picture), `${shot}`).toEqual([]);
      }
    }
  });

  test.prop([params])("keeps everything in the picture, without a double key", (p) => {
    for (const { picture, right } of formsOf(p)) {
      expect(outsideOf(picture, right)).toEqual([]);
      expect(doubleKeys(picture)).toEqual([]);
      expect(textsOnTexts(picture)).toEqual([]);
    }
  });

  it("says in a small line what is not in the caption", () => {
    const said: Readonly<Record<string, string>> = {
      "second look": "Both looks are in one transaction.",
      how: "The picture shows a snapshot. With locks, Ben must wait, and the shop stays the same.",
      "repeatable read": "These are the rules of the SQL standard.",
      stronger: "Serializable promises more: the result is as if people work one after the other.",
      "one more": "If Ada searches by price, a new price can also bring a new row.",
      usual: "PostgreSQL uses this level if nobody chooses one.",
      may: "The SQL standard permits the new row. It does not say that it must come.",
      less: "One name can mean different things in two databases.",
    };
    for (const [i, name] of FILM.names.entries()) {
      for (const { form, picture } of formsOf({ ...NOTHING, shot: i })) {
        const shown = labelsOf(picture)
          .filter(({ key }) => key.startsWith("note "))
          .sort((a, b) => a.at[1] - b.at[1])
          .map(({ key }) => textOf(picture, key));
        expect(shown.join(" "), `${name}, ${form}`).toBe(said[name] ?? "");
      }
    }
  });
});

describe("the captions", () => {
  /** All captions of the film, with the last shot that each one has. */
  it("stand at the shot that shows what they say", () => {
    const said: Readonly<Record<string, string>> = {
      "A shop has two rows.": "start",
      "Ada looks at both prices.": "first look",
      "Then Ben adds a row: a book.": "book",
      "Ben commits this change.": "book committed",
      "Ben changes the price of the cap.": "cap",
      "Ben commits this change, too.": "cap committed",
      "Now Ben changes the mug.": "mug",
      "This change is not committed.": "open change",
      "Ada looks again. What is there?": "second look",
      "The isolation level decides it.": "second look",
      "The level is like a wall.": "wall",
      "Serializable: the highest wall.": "serializable",
      "Ada sees the same as before.": "nothing in",
      "Ada gets old prices, or Ben waits.": "how",
      "And this level promises more.": "stronger",
      "One level weaker: repeatable read.": "repeatable read",
      "What does the standard let in?": "ask",
      "A new row can get in.": "book in",
      "The old rows stay the same.": "old rows",
      "But Ada can see one row more.": "one more",
      "Read committed: a lower wall.": "read committed",
      "Now a changed price gets in, too.": "cap in",
      "All that is committed can get in.": "usual",
      "Read uncommitted: no wall is left.": "read uncommitted",
      "Ada sees a price without a commit.": "mug in",
      "Then Ben takes this change back.": "back",
      "But Ada still has the price 21.": "back",
      "Back to repeatable read.": "again",
      "The standard only says “may”.": "may",
      "A database can let in less.": "less",
      "PostgreSQL keeps the book out.": "less",
      "Choose a level and its rules.": "try",
    };
    const seen = restsOf(scene);
    expect([...seen.keys()].sort()).toEqual(Object.keys(said).sort());
    for (const [words, shot] of Object.entries(said)) {
      expect(seen.get(words), words).toBe(shotOf(shot));
    }
    // No other caption is there while the picture moves.
    const moving = Array.from(
      { length: Math.ceil(scene.duration * 20) },
      (_, i) => scene.frame(i / 20, {}).caption,
    );
    expect(new Set(moving)).toEqual(new Set(Object.keys(said)));
  });

  it("have a reply to each answer, and one if nobody answers", () => {
    const asked = Array.from({ length: Math.ceil(scene.duration * 4) }, (_, i) => i / 4)
      .map((t) => scene.frame(t, {}).question)
      .find((question) => question?.key === "guess");
    const reply = (guess: number): string =>
      scene.frame(asked?.resumeAt ?? 0, guess === 0 ? {} : { guess }).caption;
    expect([0, 1, 2, 3].map(reply)).toEqual([
      "A new row can get in.",
      "No: a new row can get in.",
      "Right: a new row can get in.",
      "No: a new row can get in.",
    ]);
  });

  it("say what the chosen level lets in", () => {
    const said = ALL.map(({ level, rules }) => {
      const { caption, params: now } = scene.frame(scene.duration, {
        level: LEVELS.indexOf(level) + 1,
        rules: RULES.indexOf(rules) + 1,
      });
      expect(now).toMatchObject({
        level: LEVELS.indexOf(level) + 1,
        rules: RULES.indexOf(rules) + 1,
      });
      return caption;
    });
    expect(said).toEqual([
      "Nothing can get in.",
      "A new row can get in.",
      "All that is committed can get in.",
      "Every change can get in.",
      "Nothing can get in.",
      "PostgreSQL keeps the book out.",
      "All that is committed can get in.",
      "PostgreSQL keeps the price 21 out.",
    ]);
  });
});
