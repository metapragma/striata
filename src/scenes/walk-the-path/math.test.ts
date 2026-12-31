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
  notesOnPills,
  outsideOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { model, type PathParams, type Tone } from "./math";
import { missing, readsOf, THINGS, wordsOfPath } from "./math/disk";
import { ANSWERS } from "./math/draw";
import { FILM, MEMORIES, PATHS, shotOf } from "./math/film";
import { scene } from "./scene";
import { tones } from "./symbols";

/** The disk by hand: what a person reads on each thing. */
const DISK: Readonly<Record<string, string>> = {
  "file 2": "block 8",
  "file 4": "block 5",
  "file 6": "block 9",
  "file 7": "block 3",
  "file 10": "block 6",
  "block 3": "Oslo to Kyiv",
  "block 5": "visa, keys",
  "block 6": "trip 7",
  "block 8": "Ada 6 Ben 10",
  "block 9": "list 4 plan 7",
};

/**
 * A second way to calculate: a program that knows only one number at the start. It may read each
 * thing whose number it has read before. It tries all orders, first the short ones, until it has
 * the words. So its result is the smallest number of reads, and not only one way that works.
 */
const leadsTo = (thing: string): readonly string[] => {
  const words = DISK[thing] ?? "";
  if (thing.startsWith("file")) {
    return [words];
  }
  return [...words.matchAll(/(\d+)/g)].map(([number]) => `file ${number}`);
};
function smallest(goal: string, memory: readonly string[]): readonly (readonly string[])[] {
  const known = (read: readonly string[]) => new Set(["file 2", ...read.flatMap(leadsTo)]);
  // What the memory has is only of use if a number leads to it.
  let ways: readonly (readonly string[])[] = [[]];
  while (ways.length > 0) {
    const open = ways.map((way) => ({ way, have: [...memory, ...way] }));
    const done = open.filter(({ have }) => have.includes(goal));
    if (done.length > 0) {
      return done.map(({ way }) => way);
    }
    const next = open.flatMap(({ way, have }) =>
      [...known(have)].filter((thing) => !have.includes(thing)).map((thing) => [...way, thing]),
    );
    ways = [...new Map(next.map((way) => [[...way].sort().join(), way])).values()];
  }
  return [];
}

const LIST = ["file 2", "block 8", "file 6", "block 9", "file 4", "block 5"];
/** By hand: the reads of each path with an empty memory, and those after `/Ada/list`. */
const READS: Readonly<Record<string, readonly [empty: string, after: string]>> = {
  "/Ada": ["file 2, block 8, file 6, block 9", ""],
  "/Ada/list": ["file 2, block 8, file 6, block 9, file 4, block 5", ""],
  "/Ada/plan": ["file 2, block 8, file 6, block 9, file 7, block 3", "file 7, block 3"],
  "/Ben": ["file 2, block 8, file 10, block 6", "file 10, block 6"],
  "/Ben/trip": [
    "file 2, block 8, file 10, block 6, file 7, block 3",
    "file 10, block 6, file 7, block 3",
  ],
};

describe("the disk", () => {
  it("needs these reads for each path", () => {
    expect(PATHS.map(wordsOfPath)).toEqual(Object.keys(READS));
    for (const path of PATHS) {
      const [empty, after] = READS[wordsOfPath(path)] ?? [];
      expect(readsOf(path).join(", ")).toBe(empty);
      expect(missing(path, []).join(", ")).toBe(empty);
      expect(missing(path, readsOf(["Ada", "list"])).join(", ")).toBe(after);
    }
    expect(readsOf([])).toEqual(["file 2", "block 8"]);
  });

  it("has two reads for each name, and / is the first name", () => {
    for (const path of PATHS) {
      expect(readsOf(path)).toHaveLength(2 * (path.length + 1));
    }
  });

  it("cannot give the last thing of a path with fewer reads", () => {
    for (const path of PATHS) {
      const reads = readsOf(path);
      const goal = reads.at(-1) ?? "";
      const best = smallest(goal, []);
      expect(best.map((way) => way.length)).toContain(reads.length);
      expect(best.map((way) => [...way].sort())).toContainEqual([...reads].sort());
    }
    // The words of file 7 have two names, so there are two ways, and both are equally long.
    expect(smallest("block 5", [])).toEqual([LIST]);
    expect(smallest("block 3", [])).toHaveLength(2);
  });

  it("needs only the end of the next path if the memory has the start", () => {
    expect(smallest("block 3", LIST)).toEqual([["file 7", "block 3"]]);
    expect(smallest("block 6", LIST)).toEqual([["file 10", "block 6"]]);
  });

  it("has no path with a name that is not in the list", () => {
    expect(() => readsOf(["Ada", "trip"])).toThrow('Block 9 has no name "trip".');
    expect(() => readsOf(["Ada", "list", "list"])).toThrow("Block 5 has no name");
  });
});

type Picture = Drawing<Tone>;
const NOTHING: PathParams = { shot: 0, next: 0, count: 0, path: 0, memory: 0 };
const at = (shot: string, more: Partial<PathParams> = {}): PathParams => ({
  ...NOTHING,
  shot: shotOf(shot),
  ...more,
});
/** The two forms, with half of the width of each one. */
const formsOf = (p: PathParams) => {
  const now = model(p);
  return [
    { form: "wide", picture: now.drawing, right: 800 / 9 },
    { form: "phone", picture: now.tall, right: 40 },
  ] as const;
};
const LAST = FILM.names.length - 1;
const params: fc.Arbitrary<PathParams> = fc.oneof(
  // Each shot, and moments between two shots.
  fc.integer({ min: 0, max: LAST * 20 }).map((n) => ({ ...NOTHING, shot: n / 20 })),
  fc.record({
    shot: fc.constant(LAST),
    next: fc.constant(0),
    count: fc.constant(0),
    path: fc.nat(PATHS.length),
    memory: fc.nat(MEMORIES.length),
  }),
);

type Box = ReturnType<typeof boxOf>;
const inkOf = ({ parts }: Label<Tone>) => parts[0]?.tone;
/** The order of a reader: from the top to the bottom, and in a row from the left. */
const byPlace = (a: Label<Tone>, b: Label<Tone>): number =>
  Math.abs(a.at[1] - b.at[1]) < 1.5 ? a.at[0] - b.at[0] : a.at[1] - b.at[1];
/** The texts in a box. */
const textsIn = (picture: Picture, box: Box): readonly Label<Tone>[] =>
  labelsOf(picture)
    .filter((text) => lettersOf(text).every((corner) => isIn(corner, box)))
    .sort(byPlace);
const bright = (words: string, light: number) => `${words}${light === 1 ? "*" : ""}`;
/** An end of a line is outside of the box, and close to it. */
const near = ([x, y]: readonly [number, number], { left, right, top, bottom }: Box): boolean => {
  const far = Math.max(left - x, x - right, top - y, y - bottom);
  return far > 0.8 && far < 1.5;
};

/** What a person sees. A star is at each bright thing. */
interface Seen {
  /** The names of the path, from the first one to the last one. */
  readonly path: string;
  /** The copies in the memory, in the order of the disk. */
  readonly memory: string;
  /** The copies that the path does not need: they are weaker than the others. */
  readonly away: string;
  /** The names in the other copies that are weaker than the names beside them. */
  readonly aside: string;
  /** The lines, each from a number to the same number. */
  readonly lines: string;
  /** The bright places on the disk. Null: no disk. */
  readonly disk: string | null;
  readonly count: string;
}

function seenIn(picture: Picture): Seen {
  const texts = labelsOf(picture);
  const cards = picture.surfaces.filter(({ key }) => key.startsWith("card "));
  const aside: string[] = [];
  const away: string[] = [];
  const read = cards.map(({ key, light, tone, strength }) => {
    const box = boxOf(picture, key);
    const [name, ...rest] = textsIn(picture, box);
    const thing = name === undefined ? "" : (textOf(picture, name.key) ?? "");
    const says = rest.map((text) => textOf(picture, text.key)).join(" ");
    // Each thing says the same as the disk by hand, in the color of its kind.
    expect([thing, says]).toEqual([thing, DISK[thing]]);
    expect(tone).toBe(thing.split(" ")[0]);
    expect(textsIn(picture, box).map(inkOf)).toEqual(
      [name, ...rest].map(() => (light === 1 ? "dark" : "text")),
    );
    const weak = [name, ...rest].filter((text) => (text?.strength ?? 0) < 1);
    if (strength < 1) {
      expect(strength).toBeLessThan(0.7);
      expect(weak).toHaveLength(1 + rest.length);
      away.push(thing);
    } else {
      expect(weak).not.toContain(name);
      aside.push(...weak.map((text) => textOf(picture, text?.key ?? "")?.split(" ")[0] ?? ""));
    }
    return { thing, box, light };
  });
  const lines = picture.lines
    .filter(({ key }) => key.startsWith("line "))
    .map(({ points, strength }) => {
      const [start = [0, 0], end = [0, 0]] = [points[0], points.at(-1)];
      const from = read.find(({ box }) => near(start, box));
      const to = read.find(({ box }) => near(end, box));
      // It starts at the text whose number it follows: the nearest one in the card.
      const far = (text: Label<Tone>) => {
        const [[left], [right]] = lettersOf(text);
        const [x, y] = start;
        return Math.max(left - x, 0, x - right) + 3 * Math.abs(y - text.at[1]);
      };
      const [text] =
        from === undefined ? [] : [...textsIn(picture, from.box)].sort((a, b) => far(a) - far(b));
      const words = text === undefined ? "" : (textOf(picture, text.key) ?? "");
      expect(words.split(" ").at(-1), `${from?.thing}: ${words}`).toBe(to?.thing.split(" ")[1]);
      // A line is in full, or clearly weaker.
      expect(strength === 1 || strength < 0.5).toBe(true);
      return bright(`${from?.thing} > ${to?.thing}`, strength);
    });
  const places = picture.surfaces.filter(({ key }) => key.startsWith("place "));
  if (places.length > 0) {
    // First the files, then the blocks, each from the smallest number to the largest one.
    const sorted = [...places].sort(
      (a, b) => boxOf(picture, a.key).left - boxOf(picture, b.key).left,
    );
    const numbers = sorted.map(({ key, tone, light }) => {
      const [text, ...others] = textsIn(picture, boxOf(picture, key));
      expect(others).toEqual([]);
      expect(text === undefined ? null : inkOf(text)).toBe(light === 1 ? "dark" : "text");
      return `${tone} ${text === undefined ? "" : textOf(picture, text.key)}`;
    });
    expect(numbers).toEqual(Object.keys(DISK));
  }
  const heads = texts.filter(({ key }) => key.startsWith("head ")).sort(byPlace);
  const headLight = (text: Label<Tone>): number => {
    const tone = inkOf(text);
    return typeof tone === "object" ? tone.k : 0;
  };
  const count = texts.filter(({ key }) => /^count \d+ read/.test(key));
  expect(count.length).toBeLessThan(2);
  return {
    path: heads.map((text) => bright(textOf(picture, text.key) ?? "", headLight(text))).join(" "),
    memory: read.map(({ thing, light }) => bright(thing, light)).join(", "),
    away: away.join(", "),
    aside: aside.join(" "),
    lines: lines.join(", "),
    disk:
      places.length === 0
        ? null
        : places
            .filter(({ light }) => light === 1)
            .map(({ key }) => key.replace("place ", ""))
            .join(", "),
    count: count.map((text) => bright(textOf(picture, text.key) ?? "", headLight(text))).join(" "),
  };
}

describe("the picture", () => {
  const way = {
    1: "file 2 > block 8*",
    2: "file 6 > block 9*",
    3: "block 8 > file 6*",
    list: "file 4 > block 5*, file 6 > block 9*, block 8 > file 6*, block 9 > file 4*",
  };
  const start: Seen = {
    path: "/* Ada* list*",
    memory: "",
    away: "",
    aside: "",
    lines: "",
    disk: null,
    count: "",
  };
  const allLines = `${way[1]}, ${way.list}`;
  const six: Seen = {
    path: "/* Ada* list*",
    memory: "file 2*, file 4*, file 6*, block 5*, block 8*, block 9*",
    away: "",
    aside: "Ben plan",
    lines: allLines,
    disk: "",
    count: "6 reads*",
  };
  const memory: Seen = { ...six, path: "/ Ada list", aside: "", count: "" };
  /** The way to the list is not the way of this path any more, but its first part is. */
  const planLines =
    "file 2 > block 8*, file 4 > block 5, file 6 > block 9*, block 8 > file 6*, block 9 > file 4";
  const plan: Seen = {
    path: "/* Ada* plan*",
    memory: "file 2, file 4, file 6, block 5, block 8, block 9",
    away: "file 4, block 5",
    aside: "",
    lines: planLines,
    disk: "",
    count: "",
  };
  const planEnd =
    "file 2 > block 8*, file 4 > block 5, file 6 > block 9*, file 7 > block 3*, block 8 > file 6*, block 9 > file 4, block 9 > file 7*";
  const DAY = {
    start,
    disk: { ...start, disk: THINGS.join(", ") },
    numbers: { ...start, disk: THINGS.join(", ") },
    apart: { ...start, disk: "" },
    "file 2": {
      ...start,
      path: "/* Ada list",
      memory: "file 2*",
      disk: "file 2",
      count: "1 read",
    },
    "block 8": {
      ...start,
      path: "/* Ada list",
      memory: "file 2, block 8*",
      lines: way[1],
      disk: "block 8",
      count: "2 reads",
    },
    "Ada is 6": {
      ...start,
      path: "/ Ada* list",
      memory: "file 2, block 8*",
      aside: "Ben",
      lines: way[1],
      disk: "",
      count: "2 reads",
    },
    "ask next": {
      ...start,
      path: "/ Ada* list",
      memory: "file 2, block 8",
      aside: "Ben",
      lines: way[1],
      disk: "",
      count: "2 reads",
    },
    "file 6": {
      ...start,
      path: "/ Ada* list",
      memory: "file 2, file 6*, block 8",
      aside: "Ben",
      lines: `${way[1]}, ${way[3]}`,
      disk: "file 6",
      count: "3 reads",
    },
    "other number": {
      ...start,
      path: "/ Ada* list",
      memory: "file 2, file 6*, block 8",
      aside: "Ben",
      lines: `${way[1]}, ${way[3]}`,
      disk: "file 6",
      count: "3 reads",
    },
    "block 9": {
      ...start,
      path: "/ Ada* list",
      memory: "file 2, file 6, block 8, block 9*",
      aside: "Ben",
      lines: `${way[1]}, ${way[2]}, ${way[3]}`,
      disk: "block 9",
      count: "4 reads",
    },
    "list is 4": {
      ...start,
      path: "/ Ada list*",
      memory: "file 2, file 6, block 8, block 9*",
      aside: "Ben plan",
      lines: `${way[1]}, ${way[2]}, ${way[3]}`,
      disk: "",
      count: "4 reads",
    },
    "file 4": {
      ...start,
      path: "/ Ada list*",
      memory: "file 2, file 4*, file 6, block 8, block 9",
      aside: "Ben plan",
      lines: `${way[1]}, ${way[2]}, ${way[3]}, block 9 > file 4*`,
      disk: "file 4",
      count: "5 reads",
    },
    "block 5": {
      ...start,
      path: "/ Ada list*",
      memory: "file 2, file 4, file 6, block 5*, block 8, block 9",
      aside: "Ben plan",
      lines: allLines,
      disk: "block 5",
      count: "6 reads",
    },
    six: { ...six, disk: "file 2, file 4, file 6, block 5, block 8, block 9" },
    "two for each": six,
    "file, then block": six,
    "no shorter way": six,
    memory,
    plan,
    "ask count": plan,
    "file 7": {
      path: "/ Ada plan*",
      memory: "file 2, file 4, file 6, file 7*, block 5, block 8, block 9",
      away: "file 4, block 5",
      aside: "Ben list",
      lines: `${planLines}, block 9 > file 7*`,
      disk: "file 7",
      count: "1 read",
    },
    "block 3": {
      path: "/ Ada plan*",
      memory: "file 2, file 4, file 6, file 7*, block 3*, block 5, block 8, block 9",
      away: "file 4, block 5",
      aside: "Ben list",
      lines: planEnd,
      disk: "file 7, block 3",
      count: "2 reads*",
    },
    "same start": {
      path: "/* Ada* plan",
      memory: "file 2*, file 4, file 6*, file 7, block 3, block 5, block 8*, block 9*",
      away: "file 4, block 5",
      aside: "Ben list",
      lines: planEnd,
      disk: "",
      count: "2 reads*",
    },
    try: {
      path: "/* Ada* plan*",
      memory: "file 2, file 4, file 6, file 7*, block 3*, block 5, block 8, block 9",
      away: "file 4, block 5",
      aside: "",
      lines: planEnd,
      disk: "file 7, block 3",
      count: "2 reads*",
    },
  } satisfies Readonly<Record<string, Seen>>;
  /** The order of the lines says nothing. */
  const inOrder = (seen: Seen): Seen => ({
    ...seen,
    lines: seen.lines.split(", ").sort().join(", "),
  });

  it("has a row in the table by hand for each shot", () => {
    expect(FILM.names).toEqual(Object.keys(DAY));
  });

  it.each(Object.entries(DAY))("shows the path, the memory and the disk: %s", (shot, seen) => {
    for (const { form, picture } of formsOf(at(shot))) {
      expect(inOrder(seenIn(picture)), form).toEqual(inOrder(seen));
    }
  });

  /** By hand: what the picture shows for each choice. The memory has all that it had, and the reads. */
  const CHOICES = PATHS.flatMap((path) =>
    MEMORIES.map((memory) => ({ path: wordsOfPath(path), memory: memory.words })),
  );
  it.each(CHOICES)("shows the choice in the last step: $path, $memory", ({ path, memory }) => {
    const isEmpty = memory === "With empty memory";
    const [empty = "", after = ""] = READS[path] ?? [];
    const listOf = (words: string) => (words === "" ? [] : words.split(", "));
    const reads = listOf(isEmpty ? empty : after);
    const has = isEmpty ? [] : LIST;
    const choice = {
      path: PATHS.findIndex((one) => wordsOfPath(one) === path) + 1,
      memory: isEmpty ? 2 : 1,
    };
    const way = listOf(empty);
    for (const { form, picture } of formsOf(at("try", choice))) {
      const now = seenIn(picture);
      expect(now, form).toMatchObject({
        path: ["/", ...path.split("/").slice(1)].map((name) => `${name}*`).join(" "),
        memory: THINGS.filter((thing) => has.includes(thing) || reads.includes(thing))
          .map((thing) => (reads.includes(thing) ? `${thing}*` : thing))
          .join(", "),
        disk: THINGS.filter((thing) => reads.includes(thing)).join(", "),
        count: `${reads.length} reads*`,
        away: THINGS.filter((thing) => has.includes(thing) && !way.includes(thing)).join(", "),
        aside: "",
      });
      // The bright lines are the way of the path, from its first thing to its last one.
      const steps = way.slice(1).map((thing, i) => `${way[i]} > ${thing}*`);
      const lit = listOf(now.lines).filter((line) => line.endsWith("*"));
      expect([...lit].sort(), form).toEqual([...steps].sort());
      const pressed = picture.areas.filter((area) => area.pressed);
      expect(pressed.map(({ label, set }) => [label, set])).toEqual([
        [path, { path: choice.path }],
        [memory, { memory: choice.memory }],
      ]);
    }
  });

  it("changes only one of the two choices with a click", () => {
    const only = (more: Partial<PathParams>) => {
      const { path, count } = seenIn(model(at("try", more)).drawing);
      return `${path}, ${count}`;
    };
    expect(only({})).toBe("/* Ada* plan*, 2 reads*");
    expect(only({ memory: 1 })).toBe("/* Ada* plan*, 2 reads*");
    expect(only({ memory: 2 })).toBe("/* Ada* plan*, 6 reads*");
    expect(only({ path: 4 })).toBe("/* Ben*, 2 reads*");
  });

  const cornersIn = (corners: readonly (readonly [number, number])[]): Box => {
    const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
    return {
      left: Math.min(...xs),
      right: Math.max(...xs),
      top: Math.min(...ys),
      bottom: Math.max(...ys),
    };
  };
  it("has an area on each name in the memory, with a line below it that shows on its card", () => {
    const names = (more: Partial<PathParams>) =>
      formsOf(at("try", more)).map(({ picture }) => {
        const areas = picture.areas.filter(({ set }) => "path" in set);
        const marks = picture.lines.filter(({ key }) => key.startsWith("mark "));
        expect(marks).toHaveLength(areas.length);
        return areas.map(({ label, corners }) => {
          const [text, ...others] = textsIn(picture, cornersIn(corners));
          expect(others).toEqual([]);
          const [name = ""] = (text === undefined ? "" : (textOf(picture, text.key) ?? "")).split(
            " ",
          );
          expect(label.endsWith(`/${name}`)).toBe(true);
          const mark = marks.find(({ key }) => key === `mark ${text?.key}`);
          expect(mark?.tone).toBe(text !== undefined && inkOf(text) === "dark" ? "dark" : "muted");
          return label;
        });
      });
    const all = ["/Ada", "/Ada/list", "/Ada/plan", "/Ben", "/Ben/trip"];
    const sorted = (more: Partial<PathParams>) => names(more).map((one) => [...one].sort());
    expect(sorted({})).toEqual([all.slice(0, 4), all.slice(0, 4)]);
    expect(sorted({ path: 4 })).toEqual([all, all]);
    expect(sorted({ path: 4, memory: 2 })).toEqual([
      ["/Ada", "/Ben", "/Ben/trip"],
      ["/Ada", "/Ben", "/Ben/trip"],
    ]);
  });

  it("has a button with the right ink for each answer and each memory", () => {
    const buttons = (p: PathParams) =>
      formsOf(p).map(({ picture }) =>
        picture.areas
          .filter(({ set }) => !("path" in set))
          .map(({ corners, label, set }) => {
            const box = cornersIn(corners);
            const [text] = textsIn(picture, box);
            expect(text === undefined ? null : textOf(picture, text.key)).toBe(label);
            const below = picture.surfaces.find(({ key }) => {
              const { left, top } = boxOf(picture, key);
              return Math.abs(left - box.left) < 0.01 && Math.abs(top - box.top) < 0.01;
            });
            const ink = text === undefined ? null : inkOf(text);
            expect(ink).toBe(below?.tone === "chosen" ? "dark" : "text");
            return [label, set, below?.tone];
          }),
      );
    const both = <One>(one: One) => [one, one];
    expect(buttons(at("ask next"))).toEqual(
      both([
        ["Block 6", { next: 1 }, "button"],
        ["File 6", { next: 2 }, "button"],
        ["File 7", { next: 3 }, "button"],
      ]),
    );
    expect(buttons(at("ask count"))).toEqual(
      both([
        ["None", { count: 1 }, "button"],
        ["Two", { count: 2 }, "button"],
        ["Six", { count: 3 }, "button"],
      ]),
    );
    const [has, empty] = ["After /Ada/list", "With empty memory"];
    for (const [memory, tones] of [
      [0, ["chosen", "button"]],
      [1, ["chosen", "button"]],
      [2, ["button", "chosen"]],
    ] as const) {
      expect(buttons(at("try", { memory }))).toEqual(
        both([
          [has, { memory: 1 }, tones[0]],
          [empty, { memory: 2 }, tones[1]],
        ]),
      );
    }
    for (const { picture } of formsOf(at("try"))) {
      expect(picture.areas.filter(({ pressed }) => pressed)).toEqual([]);
    }
  });

  it("has nothing to click in the other shots and while the picture moves", () => {
    const asks = ["ask next", "ask count", "try"].map(shotOf);
    for (let shot = 0; shot <= LAST; shot += 0.25) {
      if (!asks.includes(shot)) {
        expect(model({ ...NOTHING, shot }).drawing.areas, `${shot}`).toEqual([]);
        expect(model({ ...NOTHING, shot }).tall.areas, `${shot}`).toEqual([]);
      }
    }
  });

  it("goes to the side in the wide form, and down on a phone", () => {
    for (const path of PATHS) {
      const reads = readsOf(path);
      const [wide, phone] = formsOf(at("try", { path: PATHS.indexOf(path) + 1 })).map(
        ({ picture }) => reads.map((thing) => boxOf(picture, `card ${thing}`)),
      );
      wide?.slice(1).forEach(({ left }, i) => {
        expect(left).toBeGreaterThan((wide[i]?.right ?? 0) + 3);
      });
      if (wide?.length === 6) {
        // The longest way fills the memory from side to side.
        const memory = boxOf(model(at("try", { path: 2 })).drawing, "memory");
        const [first, last] = [wide[0]?.left ?? 0, wide[5]?.right ?? 0];
        expect(first - memory.left).toBeGreaterThan(1);
        expect(memory.right - last).toBeCloseTo(first - memory.left, 1);
      }
      phone?.slice(1).forEach(({ top }, i) => {
        expect(top).toBeGreaterThan((phone[i]?.bottom ?? 0) + 3);
      });
    }
  });

  it("has each name of the path at the file that it leads to", () => {
    const choices = [at("apart"), ...PATHS.map((_, i) => at("try", { path: i + 1 }))];
    for (const p of choices) {
      const path = PATHS[p.path - 1] ?? ["Ada", "list"];
      const files = readsOf(path).filter((thing) => thing.startsWith("file"));
      const all = formsOf(at("try", { path: PATHS.indexOf(path) + 1 }));
      formsOf(p).forEach(({ form, picture }, i) => {
        const heads = labelsOf(picture)
          .filter(({ key }) => key.startsWith("head "))
          .sort(byPlace);
        expect(heads.map(({ key }) => textOf(picture, key))).toEqual(["/", ...path]);
        heads.forEach((head, k) => {
          const last = all[i]?.picture;
          const card = last === undefined ? undefined : boxOf(last, `card ${files[k]}`);
          const [[left, top], [right, bottom]] = lettersOf(head);
          if (form === "wide") {
            expect(Math.abs(left - (card?.left ?? 0))).toBeLessThan(0.5);
            expect(bottom).toBeLessThan(card?.top ?? 0);
          } else {
            expect(right).toBeLessThan(card?.left ?? 0);
            expect(top).toBeGreaterThan((card?.top ?? 0) - 0.5);
            expect(bottom).toBeLessThan((card?.bottom ?? 0) + 1);
          }
        });
      });
    }
  });

  it("pulls the path apart: at the start, it is one word", () => {
    for (const { form, picture } of formsOf(at("start"))) {
      const texts = [...labelsOf(picture)].sort(byPlace);
      const words = texts.map(({ key }) => textOf(picture, key));
      expect(words, form).toEqual(["/", "Ada", "/", "list"]);
      const boxes = texts.map(lettersOf);
      boxes.slice(1).forEach(([[left]], i) => {
        const space = left - (boxes[i]?.[1][0] ?? 0);
        expect(space, form).toBeGreaterThan(-0.1);
        expect(space, form).toBeLessThan(1.6);
      });
    }
  });

  it("brings each copy from its place on the disk", () => {
    for (const [shot, thing] of [
      ["file 2", "file 2"],
      ["block 8", "block 8"],
      ["file 6", "file 6"],
      ["block 9", "block 9"],
      ["file 4", "file 4"],
      ["block 5", "block 5"],
      ["file 7", "file 7"],
      ["block 3", "block 3"],
    ] as const) {
      const heights: number[][] = [[], []];
      for (let k = 1; k < 40; k += 1) {
        const here = shotOf(shot) - 1 + k / 40;
        formsOf({ ...NOTHING, shot: here }).forEach(({ picture }, i) => {
          const key = `card ${thing}`;
          // While it moves, it lies over the other parts, and it has no words of its own at first.
          expect(picture.moving?.surfaces.map((one) => one.key)).toEqual([key]);
          expect(picture.moving?.surfaces[0]?.light).toBe(1);
          const box = boxOf(picture, key);
          heights[i]?.push(box.top);
          if (k === 1) {
            const place = boxOf(picture, `place ${thing}`);
            expect(Math.abs(box.left - place.left)).toBeLessThan(0.1);
            expect(Math.abs(box.top - place.top)).toBeLessThan(0.1);
            expect(picture.moving?.labels).toEqual([]);
          }
          for (const text of picture.moving?.labels ?? []) {
            expect(lettersOf(text).every((corner) => isIn(corner, box))).toBe(true);
          }
        });
      }
      for (const tops of heights) {
        expect(tops).toEqual([...tops].sort((a, b) => b - a));
        expect((tops[0] ?? 0) - (tops.at(-1) ?? 0)).toBeGreaterThan(5);
      }
    }
  });

  it("has the memory from the moment on when the path is apart", () => {
    for (const [i, name] of FILM.names.entries()) {
      for (const { form, picture } of formsOf({ ...NOTHING, shot: i })) {
        const seen = picture.surfaces.find(({ key }) => key === "memory")?.strength ?? 0;
        expect(seen, `${name}, ${form}`).toBe(["start", "disk", "numbers"].includes(name) ? 0 : 1);
      }
    }
  });

  it("counts a read and draws the line to it only when the copy is there", () => {
    for (const [i, name] of FILM.names.entries()) {
      if (!THINGS.some((thing) => thing === name)) {
        continue;
      }
      const ends = formsOf(at(name));
      for (let k = 0; k < 1; k += 1 / 50) {
        formsOf({ ...NOTHING, shot: i - 1 + k }).forEach(({ picture }, form) => {
          const end = ends[form]?.picture ?? picture;
          const isAt = (some: Picture, key: string) =>
            boxOf(some, key).top - boxOf(end, key).top < 0.01;
          const key = `card ${name}`;
          const isThere = picture.surfaces
            .concat(picture.moving?.surfaces ?? [])
            .some((one) => one.key === key);
          const [count = ""] = labelsOf(end)
            .filter((text) => /^count \d+ read/.test(text.key))
            .map((text) => text.key);
          const shows =
            labelsOf(picture).some((text) => text.key === count) ||
            picture.lines.filter((one) => one.key.startsWith("line ")).length ===
              end.lines.filter((one) => one.key.startsWith("line ")).length;
          if (name !== "file 2" && shows) {
            expect(isThere && isAt(picture, key), `${name} at ${k}`).toBe(true);
          }
        });
      }
    }
  });

  it("draws a new line on its way, from the number to the copy", () => {
    for (const name of ["block 8", "file 6", "block 9", "file 4", "block 5", "file 7", "block 3"]) {
      const shot = shotOf(name);
      formsOf({ ...NOTHING, shot }).forEach(({ picture: end }, form) => {
        const last = end.lines.filter(({ key }) => key.startsWith("line "));
        const ways = [0.78, 0.85, 0.92].map((k) => {
          const now = formsOf({ ...NOTHING, shot: shot - 1 + k })[form]?.picture;
          const moves = (now?.lines ?? []).flatMap(({ key, points }) => {
            const [x = 0, y = 0] = points.at(-1) ?? [];
            const [endX = 0, endY = 0] = last.find((line) => line.key === key)?.points.at(-1) ?? [];
            const way = Math.hypot(x - endX, y - endY);
            return way > 0.1 ? [way] : [];
          });
          expect(moves, `${name} at ${k}`).toHaveLength(1);
          return moves[0] ?? 0;
        });
        expect(ways).toEqual([...ways].sort((a, b) => b - a));
      });
    }
  });

  it("has cream only for the answer", () => {
    expect(Object.entries(tones).filter(([, token]) => token === "sym-3")).toEqual([
      ["answer", "sym-3"],
    ]);
    expect([tones.file, tones.block]).toEqual(["sym-2", "sym-1"]);
    for (const [i, name] of FILM.names.entries()) {
      for (const { picture } of formsOf({ ...NOTHING, shot: i })) {
        const cream = labelsOf(picture).filter((text) => {
          const tone = inkOf(text);
          return typeof tone === "object"
            ? (tone.k < 1 ? tone.from : tone.to) === "answer"
            : tone === "answer";
        });
        const isEnd = ["six", "two for each", "file, then block", "no shorter way"].includes(name);
        const isPlan = ["block 3", "same start", "try"].includes(name);
        expect(
          cream.map(({ key }) => textOf(picture, key)),
          name,
        ).toEqual(isEnd ? ["6 reads"] : isPlan ? ["2 reads"] : []);
      }
    }
  });

  it("has all copies in the memory, and the disk below it", () => {
    for (const { picture } of formsOf(at("try", { path: 5 }))) {
      const memory = boxOf(picture, "memory");
      for (const { key } of picture.surfaces) {
        const { left, right, top, bottom } = boxOf(picture, key);
        if (key.startsWith("card ")) {
          expect(isIn([left, top], memory) && isIn([right, bottom], memory), key).toBe(true);
        }
        if (key.startsWith("place ")) {
          expect(top, key).toBeGreaterThan(memory.bottom);
        }
      }
      const names = ["Memory", "Files on the disk", "Blocks on the disk"].map((words) => {
        const text = labelsOf(picture).find(({ key }) => textOf(picture, key) === words);
        return text === undefined ? null : lettersOf(text);
      });
      expect(names[0]?.every((corner) => isIn(corner, memory))).toBe(true);
      const first = ["file 2", "block 3"].map((thing) => boxOf(picture, `place ${thing}`));
      first.forEach(({ left, top }, i) => {
        expect(Math.abs((names[i + 1]?.[0][0] ?? 0) - left)).toBeLessThan(0.5);
        expect(names[i + 1]?.[1][1] ?? 0).toBeLessThan(top);
      });
    }
  });

  it("has no jump: no part comes or goes at once", () => {
    for (const form of ["drawing", "tall"] as const) {
      const jumps = jumpsOf((shot) => model({ ...NOTHING, shot })[form], LAST, "lines too");
      // The small dot at the end of a line comes when the line gets there.
      expect(jumps.filter((jump) => !/^dot .* end at/.test(jump))).toEqual([]);
    }
  });

  it("has no text on another one while it moves", () => {
    for (let shot = 0; shot <= LAST; shot += 1 / 40) {
      for (const { picture } of formsOf({ ...NOTHING, shot })) {
        expect(textsOnTexts(picture), `${shot}`).toEqual([]);
        expect(notesOnPills(picture, ["next", "count", "memory"]), `${shot}`).toEqual([]);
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
      disk: "A file is an entry in a table. It says in which block its content is.",
      "file 2": "Many Unix file systems use this number for the folder /.",
      "other number": "File 6 and block 6 are two different things.",
      six: "A real read brings many file entries, so it can be fewer reads.",
      "two for each": "The folder / is a name of the path, too.",
      "file, then block": "A folder with many names can cost more reads.",
      memory: "It keeps them as long as it has room.",
    };
    for (const [i, name] of FILM.names.entries()) {
      for (const { form, picture } of formsOf({ ...NOTHING, shot: i })) {
        const shown = labelsOf(picture)
          .filter(({ key }) => key.startsWith("note "))
          .sort(byPlace)
          .map(({ key }) => textOf(picture, key));
        expect(shown.join(" "), `${name}, ${form}`).toBe(said[name] ?? "");
      }
    }
  });
});

describe("the captions", () => {
  it("leave time to read each small line", () => {
    const seen = new Map<string, number>();
    const step = 0.05;
    for (let t = 0; t < scene.duration; t += step) {
      const { drawing } = model({ ...NOTHING, ...scene.frame(t, {}).params });
      for (const text of labelsOf(drawing)) {
        if (text.key.startsWith("note ") && text.strength > 0.9) {
          const words = textOf(drawing, text.key) ?? "";
          seen.set(words, (seen.get(words) ?? 0) + step);
        }
      }
    }
    expect(seen.size).toBe(7);
    for (const [words, time] of seen) {
      expect(words.length / time, words).toBeLessThan(21);
    }
  });

  it("stand at the shot that shows what they say", () => {
    const said: Readonly<Record<string, string>> = {
      "A program wants to read /Ada/list.": "start",
      "The disk has files and blocks.": "disk",
      "The disk finds things by number.": "numbers",
      "The path has only names.": "apart",
      "The start is known: / is file 2.": "file 2",
      "File 2 says: go to block 8.": "block 8",
      "These names are in the folder /.": "block 8",
      "The folder Ada has the number 6.": "Ada is 6",
      "What must the disk read next?": "ask next",
      "File 6. A folder is a file, too.": "other number",
      "File 6 says: go to block 9.": "block 9",
      "The name list has the number 4.": "list is 4",
      "So the disk reads file 4.": "file 4",
      "And block 5 has the words.": "block 5",
      "Six reads for one small file.": "six",
      "Each name costs two reads.": "two for each",
      "First its file, then its block.": "file, then block",
      "Each read needs the one before it.": "no shorter way",
      "The memory keeps the six copies.": "memory",
      "The next path is /Ada/plan.": "plan",
      "How many reads does this need?": "ask count",
      "Two: only file 7 and block 3.": "block 3",
      "The same start needs no new read.": "same start",
      "Click a name in a block.": "try",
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
    const times = Array.from({ length: Math.ceil(scene.duration * 4) }, (_, i) => i / 4);
    const replies = (key: keyof typeof ANSWERS) => {
      const asked = times
        .map((t) => scene.frame(t, {}).question)
        .find((question) => question?.key === key);
      return ["", ...ANSWERS[key]].map((answer, i) => {
        const { caption } = scene.frame(asked?.resumeAt ?? 0, i === 0 ? {} : { [key]: i });
        return `${answer}: ${caption}`;
      });
    };
    expect(replies("next")).toEqual([
      ": File 6. A folder is a file, too.",
      "Block 6: No: this 6 is a file number.",
      "File 6: Right. A folder is a file, too.",
      "File 7: No: nothing says 7 yet.",
    ]);
    expect(replies("count")).toEqual([
      ": Two: only file 7 and block 3.",
      "None: No: file 7 was not in the memory.",
      "Two: Right: only file 7 and block 3.",
      "Six: No: four of the six were there.",
    ]);
  });

  it("say how many reads the chosen path needs", () => {
    const said = MEMORIES.map((_, m) =>
      PATHS.map((_path, i) => {
        const now = scene.frame(scene.duration, { path: i + 1, memory: m + 1 });
        expect(now.params).toMatchObject({ path: i + 1, memory: m + 1 });
        return now.caption;
      }),
    );
    const none = "None. The memory has it all.";
    const rest = "Two. The memory has the rest.";
    expect(said).toEqual([
      [none, none, rest, rest, "Four. The memory has the start."],
      [
        "Four: two for each name.",
        "Six: two for each name.",
        "Six: two for each name.",
        "Four: two for each name.",
        "Six: two for each name.",
      ],
    ]);
  });
});
