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
import { model, type PlugParams, type Tone } from "./math";
import { ANSWERS } from "./math/draw";
import { FILM, shotOf } from "./math/film";
import { endsOf } from "./math/plugs";
import { scene } from "./scene";
import { tones } from "./symbols";

/**
 * A second way to calculate: a very small Unix. A process has a program and a list of plugs, and it
 * can only change itself. `fork` copies both, `exec` changes only the program.
 */
type Place = "screen" | "file";
class Process {
  program: string;
  private readonly plugs: Map<number, Place>;
  private readonly written: Record<Place, string[]>;
  constructor(program: string, plugs: Map<number, Place>, written: Record<Place, string[]>) {
    this.program = program;
    this.plugs = plugs;
    this.written = written;
  }
  fork(): Process {
    return new Process(this.program, new Map(this.plugs), this.written);
  }
  /** Closes the plug and opens the other place: a new plug gets the smallest free number. */
  move(plug: number): void {
    const to = this.plugs.get(plug) === "screen" ? "file" : "screen";
    this.plugs.delete(plug);
    let free = 0;
    while (this.plugs.has(free)) {
      free += 1;
    }
    this.plugs.set(free, to);
  }
  exec(program: string): void {
    this.program = program;
  }
  write(word: string): void {
    const to = this.plugs.get(1);
    if (to !== undefined) {
      this.written[to].push(word);
    }
  }
  get leads(): Place | undefined {
    return this.plugs.get(1);
  }
}
/** The shell runs hello and then bye. Each of the three can move its line. */
function run(moves: { readonly shell: boolean; readonly hello: boolean; readonly bye: boolean }) {
  const written: Record<Place, string[]> = { screen: [], file: [] };
  const shell = new Process(
    "shell",
    new Map<number, Place>([
      [0, "screen"],
      [1, "screen"],
      [2, "screen"],
    ]),
    written,
  );
  if (moves.shell) {
    shell.move(1);
  }
  const copies = (["hello", "bye"] as const).map((program) => {
    const copy = shell.fork();
    if (moves[program]) {
      copy.move(1);
    }
    copy.exec(program);
    copy.write(program === "hello" ? "Hello" : "Bye");
    return copy;
  });
  return { written, leads: [shell, ...copies].map((process) => process.leads) };
}
/** The results of a real Linux, with fork, close, open and exec: who moves, and what is where. */
const LINUX: readonly (readonly [moves: string, screen: string, file: string])[] = [
  ["", "Hello Bye", ""],
  ["bye", "Hello", "Bye"],
  ["hello", "Bye", "Hello"],
  ["hello bye", "", "Hello Bye"],
  ["shell", "", "Hello Bye"],
  ["shell bye", "Bye", "Hello"],
  ["shell hello", "Hello", "Bye"],
  ["shell hello bye", "Hello Bye", ""],
];
const movesOf = (words: string) => ({
  shell: words.includes("shell"),
  hello: words.includes("hello"),
  bye: words.includes("bye"),
});

describe("the lines", () => {
  it.each(LINUX)("lead to the same places as on a real system: %s", (words, screen, file) => {
    const moves = movesOf(words);
    const { written, leads } = run(moves);
    expect([written.screen.join(" "), written.file.join(" ")]).toEqual([screen, file]);
    const ends = endsOf(moves);
    expect([ends.shell, ends.hello, ends.bye]).toEqual(leads);
  });
});

type Picture = Drawing<Tone>;
const clicksFor = (moves: string): Partial<PlugParams> => {
  const { shell, hello, bye } = movesOf(moves);
  return { shell: Number(shell), hello: Number(hello), bye: Number(bye) };
};
/** Before the first click of the last step, only the copy for hello moves its line. */
const NOTHING: PlugParams = { shot: 0, mover: 0, shell: 0, hello: 1, bye: 0 };
const at = (shot: string, more: Partial<PlugParams> = {}): PlugParams => ({
  ...NOTHING,
  shot: shotOf(shot),
  ...more,
});
/** The two forms, with half of the width of each one. */
const formsOf = (p: PlugParams) => {
  const now = model(p);
  return [
    { form: "wide", picture: now.drawing, right: 800 / 9 },
    { form: "phone", picture: now.tall, right: 40 },
  ] as const;
};
const LAST = FILM.names.length - 1;
const click = fc.nat(1);
const params: fc.Arbitrary<PlugParams> = fc.oneof(
  // Each shot, and moments between two shots.
  fc.integer({ min: 0, max: LAST * 20 }).map((n) => ({ ...NOTHING, shot: n / 20 })),
  fc.record({
    shot: fc.constant(LAST),
    mover: fc.constant(0),
    shell: click,
    hello: click,
    bye: click,
  }),
);

type Box = ReturnType<typeof boxOf>;
const inkOf = ({ parts }: Label<Tone>) => parts[0]?.tone;
/** The order of a reader: from the top to the bottom, and in a row from the left. */
const byPlace = (a: Label<Tone>, b: Label<Tone>): number =>
  Math.abs(a.at[1] - b.at[1]) < 1.5 ? a.at[0] - b.at[0] : a.at[1] - b.at[1];
const textsIn = (picture: Picture, box: Box): readonly Label<Tone>[] =>
  labelsOf(picture)
    .filter((text) => lettersOf(text).every((corner) => isIn(corner, box)))
    .sort(byPlace);
const wordsIn = (picture: Picture, texts: readonly Label<Tone>[]) =>
  texts.map(({ key }) => textOf(picture, key) ?? "");
const bright = (words: string, light: number) => `${words}${light === 1 ? "*" : ""}`;
/** The text that stands over a box, at its left end. */
const headingOf = (picture: Picture, { left, top }: Box): string => {
  const above = labelsOf(picture).filter((text) => {
    const [[start], [, bottom]] = lettersOf(text);
    return Math.abs(start - left) < 0.5 && bottom <= top && top - bottom < 3;
  });
  expect(above).toHaveLength(1);
  expect(above.map(inkOf)).toEqual(["muted"]);
  return wordsIn(picture, above).join();
};

/** What a person sees: for each box, its heading, its words, and where its line leads. A star: it is bright. */
interface Seen {
  readonly boxes: readonly string[];
  readonly screen: string;
  /** Null: the file is not there. */
  readonly file: string | null;
}
function seenIn(picture: Picture): Seen {
  const ends = picture.surfaces.filter(({ tone }) => tone === "end");
  const things = ends.map(({ key }) => {
    const box = boxOf(picture, key);
    return { box, name: headingOf(picture, box) };
  });
  const surfaces = picture.surfaces.filter(({ tone }) => tone === "shell" || tone === "program");
  const boxes = surfaces.map(({ key, tone, light }) => {
    const box = boxOf(picture, key);
    const texts = textsIn(picture, box);
    const plug = texts.find((text) => textOf(picture, text.key) === "1");
    expect(plug).toBeDefined();
    const others = texts.filter((text) => text !== plug);
    expect(new Set(others.map(inkOf))).toEqual(new Set([light === 1 ? "dark" : "text"]));
    const words = wordsIn(picture, others).join(" ");
    // The color of the box is its program.
    expect(tone).toBe(words.startsWith("shell") ? "shell" : "program");
    // The plug has a line that starts at its right side and ends at the left side of a thing.
    const [px, py] = plug?.at ?? [0, 0];
    const lines = picture.lines.filter(({ points: [start = [0, 0]] }) => {
      const [x, y] = start;
      return x > px && x - px < 7 && Math.abs(y - py) < 3 && isIn(start, box);
    });
    expect(lines).toHaveLength(1);
    const [line] = lines;
    const [x, y] = line?.points.at(-1) ?? [0, 0];
    const thing = things.find(
      (one) => Math.abs(x - one.box.left) < 0.1 && y > one.box.top && y < one.box.bottom,
    );
    const lead = bright(thing?.name === "Screen" ? "screen" : "file", line?.strength ?? 0);
    return `${headingOf(picture, box)}: ${bright(words, light)} > ${thing === undefined ? "?" : lead}`;
  });
  const wordsOf = (name: string): string | null => {
    const thing = things.find((one) => one.name === name);
    if (thing === undefined) {
      return null;
    }
    const texts = textsIn(picture, thing.box);
    return texts
      .map((text) => {
        const tone = inkOf(text);
        const isAnswer =
          typeof tone === "object" && (tone.k < 1 ? tone.from : tone.to) === "answer";
        return bright(textOf(picture, text.key) ?? "", isAnswer ? 1 : 0);
      })
      .join(" ");
  };
  return { boxes, screen: wordsOf("Screen") ?? "?", file: wordsOf("File note.txt") };
}

/** The height of a line at the place `x`. Null: the line is not there. */
function heightAt(points: readonly Point[], x: number): number | null {
  const n = points.findIndex(([start], i) => start <= x && x <= (points[i + 1]?.[0] ?? start));
  const [[ax, ay], [bx, by]] = [points[n] ?? [0, 0], points[n + 1] ?? points[n] ?? [0, 0]];
  return n < 0 ? null : bx === ax ? ay : ay + ((by - ay) * (x - ax)) / (bx - ax);
}
type Point = readonly [x: number, y: number];

describe("the picture", () => {
  const reads = "shell reads";
  const DAY = {
    start: { boxes: [`The shell: ${reads} your commands* > screen`], screen: "", file: null },
    plug: { boxes: [`The shell: ${reads} your commands* > screen*`], screen: "", file: null },
    type: { boxes: [`The shell: ${reads} hello* > screen`], screen: "", file: null },
    copy: {
      boxes: [`The shell: ${reads} hello > screen`, `Its copy: ${reads} hello* > screen`],
      screen: "",
      file: null,
    },
    "same line": {
      boxes: [`The shell: ${reads} hello > screen*`, `Its copy: ${reads} hello* > screen*`],
      screen: "",
      file: null,
    },
    change: {
      boxes: [
        `The shell: ${reads} hello > screen`,
        "Its copy: hello writes Hello to plug 1* > screen",
      ],
      screen: "",
      file: null,
    },
    "line stays": {
      boxes: [
        `The shell: ${reads} hello > screen`,
        "Its copy: hello writes Hello to plug 1* > screen*",
      ],
      screen: "",
      file: null,
    },
    write: {
      boxes: [
        `The shell: ${reads} hello > screen`,
        "Its copy: hello writes Hello to plug 1* > screen*",
      ],
      screen: "Hello",
      file: null,
    },
    end: { boxes: [`The shell: ${reads} your commands* > screen`], screen: "Hello", file: null },

    file: { boxes: [`The shell: ${reads} hello > note.txt* > screen`], screen: "", file: "" },
    "file copy": {
      boxes: [
        `The shell: ${reads} hello > note.txt > screen`,
        `Its copy: ${reads} hello > note.txt* > screen`,
      ],
      screen: "",
      file: "",
    },
    ask: {
      boxes: [
        `The shell: ${reads} hello > note.txt > screen`,
        `Its copy: ${reads} hello > note.txt > screen`,
      ],
      screen: "",
      file: "",
    },
    move: {
      boxes: [
        `The shell: ${reads} hello > note.txt > screen`,
        `Its copy: ${reads} hello > note.txt* > file*`,
      ],
      screen: "",
      file: "",
    },
    "file change": {
      boxes: [
        `The shell: ${reads} hello > note.txt > screen`,
        "Its copy: hello writes Hello to plug 1* > file",
      ],
      screen: "",
      file: "",
    },
    "file line stays": {
      boxes: [
        `The shell: ${reads} hello > note.txt > screen`,
        "Its copy: hello writes Hello to plug 1* > file*",
      ],
      screen: "",
      file: "",
    },
    "file write": {
      boxes: [
        `The shell: ${reads} hello > note.txt > screen`,
        "Its copy: hello writes Hello to plug 1* > file*",
      ],
      screen: "",
      file: "Hello*",
    },

    early: { boxes: [`The shell: ${reads} hello > note.txt* > screen`], screen: "", file: "" },
    "early move": {
      boxes: [`The shell: ${reads} hello > note.txt* > file*`],
      screen: "",
      file: "",
    },
    "early copy": {
      boxes: [
        `The shell: ${reads} hello > note.txt > file`,
        `Its copy: ${reads} hello > note.txt* > file*`,
      ],
      screen: "",
      file: "",
    },
    "early write": {
      boxes: [
        `The shell: ${reads} hello > note.txt > file`,
        "Its copy: hello writes Hello to plug 1* > file",
      ],
      screen: "",
      file: "Hello",
    },
    bye: { boxes: [`The shell: ${reads} bye* > file`], screen: "", file: "Hello" },
    "bye copy": {
      boxes: [`The shell: ${reads} bye > file`, `Its copy: ${reads} bye* > file*`],
      screen: "",
      file: "Hello",
    },
    "bye write": {
      boxes: [`The shell: ${reads} bye > file`, "Its copy: bye writes Bye to plug 1* > file"],
      screen: "",
      file: "Hello Bye",
    },

    back: { boxes: [`The shell: ${reads} hello > note.txt* > screen*`], screen: "", file: "" },
    "only the copy": {
      boxes: [
        `The shell: ${reads} hello > note.txt > screen`,
        `Its copy: ${reads} hello > note.txt* > file*`,
      ],
      screen: "",
      file: "",
    },
    right: {
      boxes: [
        `The shell: ${reads} hello > note.txt > screen`,
        "Its copy: hello writes Hello to plug 1* > file*",
      ],
      screen: "",
      file: "Hello",
    },
    two: {
      boxes: [
        `The shell: ${reads} bye > screen`,
        "Its first copy: hello writes Hello to plug 1 > file",
        "Its second copy: bye writes Bye to plug 1* > screen*",
      ],
      screen: "Bye",
      file: "Hello",
    },
    try: {
      boxes: [
        `The shell: ${reads} your commands* > screen*`,
        "Its first copy: hello writes Hello to plug 1* > file*",
        "Its second copy: bye writes Bye to plug 1* > screen*",
      ],
      screen: "Bye*",
      file: "Hello*",
    },
  } satisfies Readonly<Record<string, Seen>>;

  it("has a row in the table by hand for each shot", () => {
    expect(FILM.names).toEqual(Object.keys(DAY));
  });

  it.each(Object.entries(DAY))("shows the boxes, the lines and the words: %s", (shot, seen) => {
    for (const { form, picture } of formsOf(at(shot))) {
      expect(seenIn(picture), form).toEqual(seen);
    }
  });

  it.each(LINUX)("shows the choice in the last step: %s", (moves, screen, file) => {
    const { leads } = run(movesOf(moves));
    const starOf = (words: string) => words.replace(/(\w+)/g, "$1*");
    for (const { form, picture } of formsOf(at("try", clicksFor(moves)))) {
      expect(seenIn(picture), form).toEqual({
        boxes: [
          `The shell: ${reads} your commands* > ${leads[0]}*`,
          `Its first copy: hello writes Hello to plug 1* > ${leads[1]}*`,
          `Its second copy: bye writes Bye to plug 1* > ${leads[2]}*`,
        ],
        screen: starOf(screen),
        file: starOf(file),
      });
    }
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
  /** A small line for each choice: what a click on the plug of the shell, of hello and of bye gives. */
  const CLICKS: Readonly<Record<string, readonly [shell: string, hello: string, bye: string]>> = {
    "": ["shell", "hello", "bye"],
    bye: ["shell", "hello bye", ""],
    hello: ["shell", "", "hello bye"],
    "hello bye": ["shell", "bye", "hello"],
    shell: ["", "shell hello", "shell bye"],
    "shell bye": ["", "shell hello bye", "shell"],
    "shell hello": ["", "shell", "shell hello bye"],
    "shell hello bye": ["", "shell bye", "shell hello"],
  };
  it.each(Object.entries(CLICKS))(
    "has a button on each plug in the last step: %s",
    (moves, next) => {
      const p = at("try", clicksFor(moves));
      const { leads } = run(movesOf(moves));
      for (const { picture } of formsOf(p)) {
        const { areas } = picture;
        expect(areas.map(({ label, set }) => [label, { ...p, ...set }])).toEqual(
          ["shell", "hello", "bye"].map((box, i) => [
            `Move the line of ${box} to the ${leads[i] === "file" ? "screen" : "file"}`,
            { ...p, ...clicksFor(next[i] ?? "") },
          ]),
        );
        const programs = picture.surfaces.filter(
          ({ tone }) => tone === "shell" || tone === "program",
        );
        areas.forEach(({ corners }, i) => {
          const box = cornersIn(corners);
          expect(wordsIn(picture, textsIn(picture, box))).toEqual(["1"]);
          const own = boxOf(picture, programs[i]?.key ?? "");
          expect(isIn([(box.left + box.right) / 2, (box.top + box.bottom) / 2], own)).toBe(true);
          const [button] = picture.surfaces.filter((one) => {
            const { left, top } = boxOf(picture, one.key);
            return one.tone === "button" && isIn([left, top], box);
          });
          expect(button?.strength).toBe(1);
        });
      }
    },
  );

  /** The word that stands at the end of a line: near its height, and at its right side. */
  const wordAt = (picture: Picture, [x, y]: Point): string =>
    wordsIn(
      picture,
      labelsOf(picture).filter((text) => {
        const [[left, top], [, bottom]] = lettersOf(text);
        return left > x && left - x < 6 && top < y && bottom > y;
      }),
    ).join();
  it("brings the line of each copy to its own word, and the line of the shell to no word", () => {
    const shown = (["write", "file write", "early write", "bye write", "right", "two"] as const)
      .map((shot) => at(shot))
      .concat(LINUX.map(([moves]) => at("try", clicksFor(moves))));
    for (const p of shown) {
      for (const { picture } of formsOf(p)) {
        for (const { key, points } of picture.lines) {
          const word = wordAt(picture, points.at(-1) ?? [0, 0]);
          expect(`${key}: ${word}`).toBe(
            { "line shell": "line shell: ", "line hello": "line hello: Hello" }[key] ??
              "line bye: Bye",
          );
        }
      }
    }
  });

  it("asks with the three answers, and does not show the answer", () => {
    for (const { picture } of formsOf(at("ask"))) {
      expect(picture.areas.map(({ label, set }) => [label, set])).toEqual([
        ["The shell", { mover: 1 }],
        ["The copy", { mover: 2 }],
        ["hello", { mover: 3 }],
      ]);
      expect(picture.surfaces.filter(({ light, tone }) => light > 0 && tone !== "button")).toEqual(
        picture.surfaces.filter(({ tone }) => tone === "plug"),
      );
      expect(new Set(picture.lines.map(({ strength }) => strength)).size).toBe(1);
    }
  });

  it("has nothing to click in the other shots and while the picture moves", () => {
    const asks = ["ask", "try"].map(shotOf);
    for (let shot = 0; shot <= LAST; shot += 0.25) {
      if (!asks.includes(shot)) {
        for (const { picture } of formsOf({ ...NOTHING, shot })) {
          expect(picture.areas, `${shot}`).toEqual([]);
        }
      }
    }
  });

  const surfaceOf = (picture: Picture, key: string) =>
    [...picture.surfaces, ...(picture.moving?.surfaces ?? [])].find((one) => one.key === key);
  it("takes each copy out of the shell, with the line of the shell", () => {
    for (const [name, box] of [
      ["copy", "hello"],
      ["file copy", "hello"],
      ["early copy", "hello"],
      ["bye copy", "bye"],
      ["only the copy", "hello"],
    ] as const) {
      const tops: number[][] = [[], []];
      for (let k = 1; k < 40; k += 1) {
        formsOf({ ...NOTHING, shot: shotOf(name) - 1 + k / 40 }).forEach(({ picture }, i) => {
          const copy = boxOf(picture, `box ${box}`);
          const shell = boxOf(picture, "box shell");
          const { tone, light } = surfaceOf(picture, `box ${box}`) ?? {};
          expect([tone, light]).toEqual(["shell", 1]);
          expect(picture.moving?.surfaces.map(({ key }) => key)).toEqual([
            `box ${box}`,
            `plug ${box}`,
          ]);
          tops[i]?.push(copy.top - shell.top);
          const ends = [picture.lines, picture.moving?.lines ?? []].map(
            (lines) => lines[0]?.points.at(-1) ?? [0, 0],
          );
          if (k === 1) {
            expect(copy.top - shell.top).toBeLessThan(0.1);
            expect(ends[0]).toEqual([
              expect.closeTo(ends[1]?.[0] ?? 0, 1),
              expect.closeTo(ends[1]?.[1] ?? 0, 1),
            ]);
          }
        });
      }
      for (const way of tops) {
        expect(way).toEqual([...way].sort((a, b) => a - b));
        expect(way.at(-1)).toBeGreaterThan(15);
      }
    }
  });

  it("has no such flight on the way to the last step, where the copies are only there", () => {
    for (let k = 1; k < 20; k += 1) {
      for (const { picture } of formsOf({ ...NOTHING, shot: shotOf("two") - 1 + k / 20 })) {
        expect(picture.moving?.surfaces).toEqual([]);
        expect(picture.moving?.labels).toEqual([]);
        const [bye] = picture.surfaces.filter(({ key }) => key === "program bye");
        expect(bye === undefined || boxOf(picture, bye.key).top > 0).toBe(true);
      }
    }
  });

  it("leaves the line of a copy in its place while the copy goes away", () => {
    for (const name of ["end", "early", "bye", "back"]) {
      const shot = shotOf(name);
      const ways = [0, 0.1, 0.2, 0.3].map((k) =>
        formsOf({ ...NOTHING, shot: shot - 1 + k }).map(
          ({ picture }) => picture.lines.find(({ key }) => key !== "line shell")?.points,
        ),
      );
      expect(ways[0]?.every((points) => points !== undefined)).toBe(true);
      for (const way of ways) {
        expect(way, name).toEqual(ways[0]);
      }
    }
  });

  it("writes the first word of each end in the same row", () => {
    for (const form of ["drawing", "tall"] as const) {
      const rows = LINUX.flatMap(([moves]) => {
        const picture = model(at("try", clicksFor(moves)))[form];
        return ["end screen", "end file"].flatMap((key) => {
          const box = boxOf(picture, key);
          return textsIn(picture, box).map(
            (text, i) => `${i}: ${(text.at[1] - box.top).toFixed(1)}`,
          );
        });
      });
      expect(new Set(rows).size).toBe(2);
    }
  });

  it("shows what a person can click after the rest of a move", () => {
    for (const name of ["ask", "try"]) {
      const shot = shotOf(name);
      for (const [k, shown] of [
        [0.45, false],
        [0.9, true],
      ] as const) {
        for (const { picture } of formsOf({ ...NOTHING, shot: shot - 1 + k })) {
          expect(picture.surfaces.some(({ tone }) => tone === "button")).toBe(shown);
        }
      }
    }
  });

  it("changes the program over the old one, and nothing else of the box moves", () => {
    for (const [name, box] of [
      ["change", "hello"],
      ["file change", "hello"],
      ["early write", "hello"],
      ["bye write", "bye"],
      ["right", "hello"],
    ] as const) {
      const shot = shotOf(name);
      const widths: number[][] = [[], []];
      const starts = formsOf({ ...NOTHING, shot: shot - 1 });
      for (let k = 1; k < 40; k += 1) {
        formsOf({ ...NOTHING, shot: shot - 1 + k / 40 }).forEach(({ picture }, i) => {
          const before = starts[i]?.picture ?? picture;
          const whole = boxOf(before, `box ${box}`);
          const start = surfaceOf(before, `box ${box}`);
          const old = surfaceOf(picture, `box ${box}`);
          const next = surfaceOf(picture, `program ${box}`);
          // The light lies on the whole box, so it does not move.
          expect(start?.whole).toBeDefined();
          for (const one of [old, next].filter((some) => some !== undefined)) {
            expect(one.whole).toEqual(start?.whole);
          }
          const [oldBox, nextBox] = [old, next].map((one) =>
            one === undefined ? null : cornersIn(one.outline),
          );
          // The two parts fill the box, and they do not overlap.
          expect(nextBox?.left ?? oldBox?.left).toBeCloseTo(whole.left, 1);
          expect(oldBox?.right ?? nextBox?.right).toBeCloseTo(whole.right, 1);
          if (oldBox && nextBox) {
            expect(oldBox.left).toBeCloseTo(nextBox.right, 1);
          }
          widths[i]?.push(nextBox ? nextBox.right - nextBox.left : 0);
          expect(boxOf(picture, `plug ${box}`)).toEqual(boxOf(before, `plug ${box}`));
          const lineIn = (some: Picture) => some.lines.find(({ key }) => key === `line ${box}`);
          expect(lineIn(picture)?.points).toEqual(lineIn(before)?.points);
        });
      }
      for (const way of widths) {
        expect(way).toEqual([...way].sort((a, b) => a - b));
      }
    }
  });

  it("sends each word over the line of its box, after the box has changed", () => {
    for (const [name, box] of [
      ["write", "hello"],
      ["file write", "hello"],
      ["early write", "hello"],
      ["bye write", "bye"],
      ["right", "hello"],
    ] as const) {
      const xs: number[][] = [[], []];
      const onLine = [0, 0];
      for (let k = 1; k < 60; k += 1) {
        formsOf({ ...NOTHING, shot: shotOf(name) - 1 + k / 60 }).forEach(({ picture }, i) => {
          const word = picture.moving?.labels.find(({ key }) => key === `word ${box}`);
          if (word === undefined) {
            return;
          }
          // The box is already the program, with its words.
          expect(surfaceOf(picture, `box ${box}`)).toBeUndefined();
          expect(labelsOf(picture).some(({ key }) => key === `${box} runs program`)).toBe(true);
          xs[i]?.push(word.at[0]);
          const [[left, top], [right]] = lettersOf(word);
          // The foot of the letters, without the tail of a "y".
          const flat = word.parts.map((one) => ({ ...one, text: "H" }));
          const [, [, bottom]] = lettersOf({ ...word, parts: flat });
          for (const { key, points, strength } of picture.lines) {
            const heights = Array.from({ length: 41 }, (_, n) =>
              heightAt(points, left + ((right - left) * n) / 40),
            ).filter((height) => height !== null);
            // The line of the box is just below the letters. Only the weak line of the shell can
            // cross them, because it ends just above the word.
            const isWeak = key === "line shell" && strength < 0.6;
            const through = heights.filter((height) => height > top && height < bottom);
            expect(isWeak ? [] : through, `${name} at ${k}, ${key}`).toEqual([]);
            if (key === `line ${box}` && heights.length > 0) {
              onLine[i] = (onLine[i] ?? 0) + 1;
              const gap = Math.min(...heights) - bottom;
              expect(gap, `${name} at ${k}`).toBeGreaterThan(0);
              expect(gap, `${name} at ${k}`).toBeLessThan(3);
            }
          }
        });
      }
      for (const way of xs) {
        expect(way.length).toBeGreaterThan(15);
        expect((onLine[xs.indexOf(way)] ?? 0) / way.length).toBeGreaterThan(0.5);
        expect(way).toEqual([...way].sort((a, b) => a - b));
      }
    }
  });

  it("moves only one end of one line when a box moves its line", () => {
    for (const [name, box, up] of [
      ["move", "hello", false],
      ["early move", "shell", false],
      ["back", "shell", true],
    ] as const) {
      const starts = formsOf({ ...NOTHING, shot: shotOf(name) - 1 });
      const ys: number[][] = [[], []];
      for (let k = 0; k <= 20; k += 1) {
        formsOf({ ...NOTHING, shot: shotOf(name) - 1 + k / 20 }).forEach(({ picture }, i) => {
          const isOwn = ({ key }: { readonly key: string }) => key === `line ${box}`;
          const line = picture.lines.find(isOwn);
          for (const other of picture.lines.filter((one) => !isOwn(one))) {
            const before = starts[i]?.picture.lines.find(({ key }) => key === other.key);
            expect(other.points).toEqual(before?.points);
          }
          const start = line?.points[0] ?? [0, 0];
          const end = line?.points.at(-1) ?? [0, 0];
          expect(isIn(start, boxOf(picture, `box ${box}`))).toBe(true);
          ys[i]?.push(end[1]);
        });
      }
      for (const way of ys) {
        expect(way).toEqual([...way].sort((a, b) => (up ? b - a : a - b)));
        expect(Math.abs((way.at(-1) ?? 0) - (way[0] ?? 0))).toBeGreaterThan(20);
      }
    }
  });

  it("has cream only for the answer, and one color for each kind of program", () => {
    expect(Object.entries(tones).filter(([, token]) => token === "sym-3")).toEqual([
      ["answer", "sym-3"],
    ]);
    expect([tones.shell, tones.program]).toEqual(["sym-1", "sym-2"]);
    const word = labelsOf(model(at("write")).drawing).find(({ key }) => key === "word hello");
    expect(word === undefined ? null : inkOf(word)).toEqual({ from: "text", to: "answer", k: 0 });
  });

  it("has no jump: no part comes or goes at once", () => {
    for (const form of ["drawing", "tall"] as const) {
      expect(jumpsOf((shot) => model({ ...NOTHING, shot })[form], LAST, "lines too")).toEqual([]);
    }
  });

  it("has no text on another one while it moves", () => {
    for (let shot = 0; shot <= LAST; shot += 1 / 40) {
      for (const { form, picture } of formsOf({ ...NOTHING, shot })) {
        expect(textsOnTexts(picture), `${shot}, ${form}`).toEqual([]);
        expect(notesOnPills(picture, ["mover"]), `${shot}, ${form}`).toEqual([]);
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

  const noteIn = (picture: Picture) =>
    wordsIn(
      picture,
      labelsOf(picture)
        .filter(({ key }) => key.startsWith("note "))
        .sort(byPlace),
    ).join(" ");
  it("says in a small line what is not in the caption", () => {
    const said: Readonly<Record<string, string>> = {
      plug: "Plug 0 is for input, and plug 2 is for errors.",
      copy: "Unix calls this step fork.",
      change: "Unix calls this step exec.",
      try: "Both commands then run from the start. Each copy starts with the line of the shell.",
    };
    for (const name of FILM.names) {
      for (const { form, picture } of formsOf(at(name))) {
        expect(noteIn(picture), `${name}, ${form}`).toBe(said[name] ?? "");
      }
    }
    for (const [moves] of LINUX) {
      for (const { picture } of formsOf(at("try", clicksFor(moves)))) {
        // If two copies open the file, the second one must not write over the first word.
        expect(noteIn(picture)).toBe(
          moves === "hello"
            ? said.try
            : moves === "hello bye"
              ? "Here each copy adds at the end, as with >>. With >, only Bye stays in the file."
              : "Both commands ran from the start. Each copy started with the line of the shell.",
        );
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
    expect(seen.size).toBe(4);
    for (const [words, time] of seen) {
      expect(words.length / time, words).toBeLessThan(21);
    }
  });

  it("stand at the shot that shows what they say", () => {
    const said: readonly (readonly [caption: string, ...shots: string[]])[] = [
      ["A shell starts programs for you.", "start"],
      ["Its words go out at plug 1.", "start"],
      ["Its words go out at plug 1.", "plug"],
      ["Its line goes to the screen.", "plug"],
      ["You type: hello.", "type"],
      ["First the shell makes a copy.", "copy"],
      ["The copy gets its own line, too.", "same line"],
      ["Then the copy becomes hello.", "change"],
      ["But the line stays as it was.", "line stays"],
      ["So the word is on the screen.", "write"],
      ["When hello ends, the shell goes on.", "end"],
      ["You type: hello > note.txt.", "file"],
      ["With >, the word must go to a file.", "file"],
      ["Again the shell makes a copy.", "file copy"],
      ["Who moves its line to the file?", "ask"],
      ["The copy does, while it is a shell.", "move"],
      ["Then the copy becomes hello.", "file change"],
      ["And the line stays at the file.", "file line stays"],
      ["So the word is in the file.", "file write"],
      ["hello did the same as before.", "file write"],
      ["It does not know about the file.", "file write"],
      ["What if the shell moves its line?", "early"],
      ["What if the shell moves its line?", "early move"],
      ["Then the copy starts with this line.", "early copy"],
      ["Hello goes to the file, as it must.", "early write"],
      ["Next, you type only: bye.", "bye"],
      ["The new copy has this line, too.", "bye copy"],
      ["Bye goes to the file, too.", "bye write"],
      ["But you wanted it on the screen.", "bye write"],
      ["Again from the start.", "back"],
      ["Now the shell keeps its line.", "back"],
      ["Only the copy moves its line.", "only the copy"],
      ["So Hello goes to the file.", "right"],
      ["Then bye writes to the screen.", "two"],
      ["Who moves its line? Click its plug.", "try"],
    ];
    const seen: [string, string][] = [];
    for (let t = 0; t <= scene.duration; t += 0.05) {
      const { caption, params: now } = scene.frame(t, {});
      const { shot = 0 } = now;
      const [last] = seen.slice(-1);
      if (Number.isInteger(shot)) {
        const name = FILM.names[shot] ?? "";
        if (last?.[0] !== caption || last[1] !== name) {
          seen.push([caption, name]);
        }
      }
    }
    // A move can end with the words of its start: "hello writes a word to plug 1."
    const rests = new Set(restsOf(scene).keys());
    expect(seen.filter(([caption]) => rests.has(caption))).toEqual(said);
    const all = Array.from(
      { length: Math.ceil(scene.duration * 20) },
      (_, i) => scene.frame(i / 20, {}).caption,
    );
    expect(new Set(all)).toEqual(
      new Set([...said.map(([caption]) => caption), "hello writes a word to plug 1."]),
    );
  });

  it("have a reply to each answer, and one if nobody answers", () => {
    const times = Array.from({ length: Math.ceil(scene.duration * 4) }, (_, i) => i / 4);
    const asked = times
      .map((t) => scene.frame(t, {}).question)
      .find((question) => question?.key === "mover");
    const replies = ["", ...ANSWERS].map((answer, i) => {
      const { caption } = scene.frame(asked?.resumeAt ?? 0, i === 0 ? {} : { mover: i });
      return `${answer}: ${caption}`;
    });
    expect(replies).toEqual([
      ": The copy does, while it is a shell.",
      "The shell: No: it needs its own line later.",
      "The copy: Right, while it is still a shell.",
      "hello: No: hello knows no file name.",
    ]);
  });

  it("say where the two words are after a click", () => {
    const captionFor = (over: Partial<PlugParams>) => scene.frame(scene.duration, over).caption;
    expect(captionFor({})).toBe("Who moves its line? Click its plug.");
    for (const [moves, , file] of LINUX) {
      if (moves === "hello") {
        continue;
      }
      const [hello, bye] = ["Hello", "Bye"].map((word) => file.includes(word));
      expect(captionFor(clicksFor(moves)), moves).toBe(
        hello && bye
          ? "Both words are in the file."
          : hello
            ? "Only Hello is in the file."
            : bye
              ? "Only Bye is in the file."
              : "Both words are on the screen.",
      );
    }
  });
});
