import { describe, expect, it } from "vitest";
import type { Drawing, Place } from "../../math/drawing";
import { areasOnAreas, boundsOf } from "../../test/area";
import { captionsOf } from "../../test/film";
import {
  boxOf,
  doubleKeys,
  flashesIn,
  isIn,
  jumpsOf,
  labelsOf,
  lettersOf,
  outsideOf,
  strengthOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { FILE, type ModulesParams, model, shotOf } from "./math";
import { FILM } from "./math/film";
import { scene } from "./scene";
import { tones } from "./symbols";

/** What each function makes from each module, written by hand. */
type Row = readonly [module: number, value: number, type: string, result: string];
const LIST_OF: readonly Row[] = [
  [0, 0, "int[]", "[7]"],
  [0, 1, "int[]", "[9]"],
  [1, 0, "text[]", "[“hi”]"],
  [1, 1, "text[]", "[“yo”]"],
];
const AS_TEXT: readonly Row[] = [
  [0, 0, "text", "“7”"],
  [0, 1, "text", "“9”"],
  [1, 0, "text", "“hi”"],
  [1, 1, "text", "“yo”"],
];
const RESULTS = [LIST_OF, AS_TEXT] as const;
const NAMES = ["list of", "as text"] as const;
const TYPES = ["int", "text"] as const;
const VALUES = [
  ["7", "9"],
  ["“hi”", "“yo”"],
] as const;
const BITS = [0, 1] as const;
/** A sign for a thing that nobody knows. */
const OPEN = "?";

const REST: ModulesParams = { shot: 0, guess: 0, module: FILE, int: 1, text: 0, fn: 0 };
const LAST = shotOf("try");
const paramsAt = (t: number): ModulesParams => ({ ...REST, ...scene.frame(t, {}).params });
/** The film, each tenth of a second. */
const FILM_AT: readonly ModulesParams[] = Array.from(
  { length: Math.round(scene.duration * 10) + 1 },
  (_, n) => paramsAt(Math.min(n / 10, scene.duration)),
);
const SHOTS: readonly ModulesParams[] = FILM.names.map((_, shot) => ({ ...REST, shot }));
/** All choices of the person. */
const CHOICES: readonly ModulesParams[] = [0, 1, FILE].flatMap((module) =>
  BITS.flatMap((int) =>
    BITS.flatMap((text) => BITS.map((fn) => ({ ...REST, shot: LAST, module, int, text, fn }))),
  ),
);
const picturesOf = (p: ModulesParams): readonly Drawing<string>[] => {
  const { drawing, tall } = model(p);
  return [drawing, tall];
};
const nameOf = ({ shot, module, int, text, fn }: ModulesParams): string =>
  `${FILM.names[shot] ?? shot} ${module} ${int}${text} ${NAMES[fn === 1 ? 1 : 0]}`;

/** For each module, the row of its result with its value of now. */
const rowsOf = ({ int, text, fn }: ModulesParams): readonly Row[] =>
  RESULTS[fn === 1 ? 1 : 0].filter(([module, value]) => value === (module === 0 ? int : text));
/** The one word that all of these rows have, or the sign for "nobody knows it". */
const oneOf = (words: readonly string[]): string => {
  const [first = OPEN, ...others] = new Set(words);
  return others.length === 0 ? first : OPEN;
};
/** What a compiler can say: without the file one row is possible, and with the file both are. */
const possible = (p: ModulesParams): readonly Row[] =>
  rowsOf(p).filter(([module]) => p.module === FILE || p.module === module);

const isTable = ({ shot }: ModulesParams): boolean =>
  shot >= shotOf("table") && shot <= shotOf("names");

/** What a person can read in a picture at rest. A part that is almost gone does not count. */
function readIn(picture: Drawing<string>) {
  const shows = ({ strength }: { readonly strength: number }) => strength > 0.5;
  const words = labelsOf(picture)
    .filter(shows)
    .map((label) => ({
      key: label.key,
      text: textOf(picture, label.key) ?? "",
      letters: lettersOf(label),
      tone: label.parts.map(({ tone }) => tone).join(),
    }));
  const surfaces = picture.surfaces.filter(shows);
  const inside = (key: string) =>
    words.filter(({ letters }) => letters.every((at) => isIn(at, boxOf(picture, key))));
  const tiles = surfaces
    .filter(({ key }) => /^(own|other|new|size|row|column|count|file)/.test(key))
    .filter(({ key }) => !/ (place|answer)$/.test(key) || strengthOf(picture, key.slice(0, -6)) < 1)
    .map((surface) => {
      const [word] = inside(surface.key);
      const isAnswer = strengthOf(picture, `${surface.key} answer`) > 0.5;
      return {
        key: surface.key.replace(/ (place|answer)$/, ""),
        tone: surface.key.endsWith("place") ? "place" : isAnswer ? "answer" : surface.tone,
        isBright: surface.tone !== "place" && (surface.light > 0.5 || isAnswer),
        word: word?.text ?? "",
        ink: word?.tone ?? "",
        box: boxOf(picture, surface.key),
      };
    })
    .filter(({ key }, i, all) => all.findIndex((one) => one.key === key) === i);
  const halves = (["type", "value"] as const).flatMap((half) =>
    surfaces.some(({ key }) => key === `function ${half}`)
      ? [
          {
            half,
            box: boxOf(picture, `function ${half}`),
            words: inside(`function ${half}`),
            isQuiet: strengthOf(picture, `function ${half}`) < 0.8,
          },
        ]
      : [],
  );
  const [upper, lower] = halves;
  const middle = (tile: { readonly box: ReturnType<typeof boxOf> }) =>
    (tile.box.left + tile.box.right) / 2;
  const from = (side: "left" | "right", row: "type" | "value") =>
    tiles
      .filter(({ key }) => key !== "file")
      .filter((tile) =>
        side === "left"
          ? upper === undefined || middle(tile) < upper.box.left
          : upper !== undefined && middle(tile) > upper.box.right,
      )
      // A tile that is on the height of the upper half has a type.
      .filter(({ box, key }) =>
        upper === undefined || lower === undefined
          ? key.endsWith(row)
          : (box.top + box.bottom) / 2 < (upper.box.bottom + lower.box.top) / 2 ===
            (row === "type"),
      )
      .sort((a, b) => middle(a) - middle(b) || a.box.top - b.box.top);
  const text = (all: readonly { readonly word: string }[]) => all.map(({ word }) => word).join(" ");
  return {
    tiles,
    halves,
    words,
    types: text(from("left", "type")),
    values: text(from("left", "value")),
    newType: text(from("right", "type")),
    newValue: text(from("right", "value")),
    /** The words of the two halves of the function. */
    names: halves.map(({ words: all }) => all.map((one) => one.text).join(" ")),
    bright: tiles.flatMap(({ isBright, word }) => (isBright ? [word] : [])).join(" "),
    file: tiles.find(({ key }) => key === "file"),
    /** All lines, but not the edge of a pill. */
    lines: picture.lines.filter(({ key, strength }) => strength > 0.2 && !key.endsWith(" edge")),
    note: words
      .filter(({ key }) => key.startsWith("note"))
      .map((one) => one.text)
      .join(" "),
  };
}
type Seen = ReturnType<typeof readIn>;
type Sides = ReturnType<typeof boundsOf>;

/** The lines that go from the lower half of the picture to the upper half. */
const linesUp = ({ lines, halves: [upper, lower] }: Seen) => {
  if (upper === undefined || lower === undefined) {
    return [];
  }
  const cut = (upper.box.bottom + lower.box.top) / 2;
  return lines.filter(({ points }) => {
    const isUp = ([, y]: Place) => y < cut;
    return points.some(isUp) && !points.every(isUp);
  });
};

describe("the types and the values", () => {
  it("are the words of a table that we wrote by hand, for each choice of the person", () => {
    for (const p of CHOICES) {
      const rows = possible(p);
      for (const picture of picturesOf(p)) {
        const seen = readIn(picture);
        expect(seen.types, nameOf(p)).toBe("int text");
        expect(seen.values, nameOf(p)).toBe(`${VALUES[0][p.int]} ${VALUES[1][p.text]}`);
        expect(seen.newType, nameOf(p)).toBe(oneOf(rows.map(([, , type]) => type)));
        expect(seen.newValue, nameOf(p)).toBe(oneOf(rows.map(([, , , result]) => result)));
        const name = NAMES[p.fn === 1 ? 1 : 0];
        expect(seen.names, nameOf(p)).toEqual([`before the run ${name}`, `in the run ${name}`]);
      }
    }
  });

  it("obey the rule: another value never changes the type of the result", () => {
    for (const p of CHOICES) {
      const type = readIn(model(p).drawing).newType;
      for (const [int, text] of BITS.flatMap((a) => BITS.map((b) => [a, b] as const))) {
        expect(readIn(model({ ...p, int, text }).drawing).newType, nameOf(p)).toBe(type);
      }
    }
  });

  it("are the same in each shot of the film as in the table", () => {
    for (const p of SHOTS.filter(({ shot }) => shot > 0 && shot < shotOf("table"))) {
      for (const picture of picturesOf(p)) {
        const { types, values, newType, newValue } = readIn(picture);
        const where = `${FILM.names[p.shot]}: ${types} ${values} ${newType} ${newValue}`;
        // The rows of the table that agree with all that a person can read at the left.
        const rows = LIST_OF.filter(
          ([module, value]) =>
            types.split(" ").includes(TYPES[module === 0 ? 0 : 1]) &&
            (values === OPEN ||
              values.split(" ").includes(VALUES[module === 0 ? 0 : 1][value] ?? "")),
        );
        expect(rows.length, where).toBeGreaterThan(0);
        const known = [oneOf(rows.map((row) => row[2])), oneOf(rows.map((row) => row[3]))];
        // A run of the film shows one of the possible results. An empty place says nothing.
        const isRun = FILM.names[p.shot]?.endsWith("run");
        if (isRun) {
          expect(rows.map((row) => `${row[2]} ${row[3]}`)).toContain(`${newType} ${newValue}`);
        } else {
          expect(["", known[0]], where).toContain(newType);
          expect(["", known[1]], where).toContain(newValue);
        }
      }
    }
  });
});

describe("the lines", () => {
  it("stay in their half, but for the line from the file and the line of the pivot", () => {
    const up = SHOTS.map((p) => picturesOf(p).map((picture) => linesUp(readIn(picture)).length));
    FILM.names.forEach((name, i) => {
      const goesUp = i >= shotOf("module from file") && !["table", "names"].includes(name);
      expect(up[i], name).toEqual(goesUp ? [1, 1] : [0, 0]);
    });
    for (const p of CHOICES) {
      for (const picture of picturesOf(p)) {
        expect(linesUp(readIn(picture)), nameOf(p)).toHaveLength(p.module === FILE ? 1 : 0);
      }
    }
  });

  it("come from the file only if the file is read", () => {
    const fromFile = (p: ModulesParams) =>
      picturesOf(p).map((picture) =>
        readIn(picture)
          .lines.filter(({ key }) => key.startsWith("file"))
          .map(({ key }) => key)
          .join(),
      );
    for (const p of CHOICES) {
      const both = "file to value,file to type";
      expect(fromFile(p), nameOf(p)).toEqual(p.module === FILE ? [both, both] : ["", ""]);
    }
    for (const p of SHOTS) {
      const hasFile = p.shot >= shotOf("file") && !isTable(p);
      expect(readIn(model(p).drawing).file !== undefined, nameOf(p)).toBe(hasFile);
      expect(fromFile(p).every((lines) => (lines !== "") === hasFile)).toBe(true);
    }
  });

  it("join the rows of the table with the counts and with the names that a person writes", () => {
    const keys = (name: string) =>
      picturesOf({ ...REST, shot: shotOf(name) }).map((picture) =>
        readIn(picture)
          .lines.map(({ key }) => key)
          .sort()
          .join(),
      );
    expect(keys("table")).toEqual(["", ""]);
    const pivot = "all rows,in value,out value,row to column";
    expect(keys("pivot")).toEqual([pivot, pivot]);
    const names = "all rows,in value,out type,out value";
    expect(keys("names")).toEqual([names, names]);
  });

  it("go up in the color of a value, and else have the color of their half", () => {
    for (const p of [...SHOTS, ...CHOICES]) {
      for (const picture of picturesOf(p)) {
        const seen = readIn(picture);
        const [upper] = seen.halves;
        const up = linesUp(seen);
        for (const line of seen.lines) {
          const isType = upper !== undefined && line.points.every(([, y]) => y < upper.box.bottom);
          const isUp = up.includes(line);
          expect(line.tone, `${line.key} in ${nameOf(p)}`).toBe(isType && !isUp ? "type" : "value");
        }
      }
    }
  });

  it("do not jump to another start: a line moves slowly when a name changes", () => {
    const startsAt = (n: number) =>
      picturesOf(paramsAt(Math.min(n / 50, scene.duration))).map(
        ({ lines }) =>
          new Map(
            lines
              .filter(({ strength }) => strength > 0.1)
              .map(({ key, points }) => [key, points[0]?.[0] ?? 0]),
          ),
      );
    let before = startsAt(0);
    for (let n = 1; n <= scene.duration * 50; n++) {
      const now = startsAt(n);
      now.forEach((starts, form) => {
        for (const [key, x] of starts) {
          const last = before[form]?.get(key) ?? x;
          expect(Math.abs(x - last), `${key} at ${n / 50}`).toBeLessThan(0.6);
        }
      });
      before = now;
    }
  });

  it("start and end at a tile or at a name", () => {
    const near = (a: number, b: number) => Math.abs(a - b) < 0.01;
    for (const p of [...SHOTS, ...CHOICES]) {
      for (const picture of picturesOf(p)) {
        const { lines, tiles, words, halves } = readIn(picture);
        // Two modules stand on one place in each row.
        const places = ["both type", "both value"].map((key) => strengthOf(picture, key));
        const isShared = tiles.some(({ key }) => key === "other type");
        expect(places, nameOf(p)).toEqual(isShared ? [1, 1] : [0, 0]);
        for (const { key, points } of lines) {
          for (const [x, y] of [points[0], points.at(-1)] as readonly Place[]) {
            const atTile = tiles.some(
              ({ box }) =>
                (near(x, box.left) || near(x, box.right)) && y > box.top && y < box.bottom,
            );
            const atName = words.some(
              ({ letters: [[left, top], [right, bottom]] }) =>
                Math.min(Math.abs(x - left), Math.abs(x - right)) < 4 && y > top && y < bottom + 1,
            );
            // Two modules share one place. A line starts there, because each of them can go in.
            const shared = picture.surfaces.find((one) => one.key === key.replace("in", "both"));
            if (key.startsWith("in ") && (shared?.strength ?? 0) > 0.5 && x === points[0]?.[0]) {
              const place = boundsOf(shared?.outline ?? []);
              expect(x, nameOf(p)).toBeCloseTo(place.right, 6);
              expect(y > place.top && y < place.bottom).toBe(true);
              const row = key.slice(3);
              for (const { box } of tiles.filter((one) => one.key.match(`^(own|other) ${row}$`))) {
                expect(box.left > place.left && box.right < place.right, nameOf(p)).toBe(true);
              }
              continue;
            }
            // One line joins the three rows of the table, and the line to the columns starts there.
            const rows = lines.find((line) => line.key === "all rows")?.points ?? [];
            const atRows =
              key === "row to column" &&
              rows.some((at) => near(at[0], x) && at[1] < y) &&
              rows.some((at) => near(at[0], x) && at[1] > y);
            expect(atTile || atName || atRows, `${key} at ${x} ${y} in ${nameOf(p)}`).toBe(true);
          }
        }
        // A half with a result has a line to it. A line comes in if the half uses its input.
        const has = (key: string) => lines.some((line) => line.key === key);
        for (const { half } of isTable(p) ? [] : halves) {
          const works = readIn(picture)[half === "type" ? "newType" : "newValue"] !== "";
          const asks = FILM.at(p.shot).after.asks;
          expect(has(`out ${half}`), nameOf(p)).toBe(works || asks);
          expect(has(`in ${half}`), nameOf(p)).toBe(
            (works || asks) && !(half === "type" && p.fn === 1 && p.shot === LAST),
          );
        }
      }
    }
  });
});

describe("the picture", () => {
  it("has a click area on each module, on the file and on each function", () => {
    for (const p of CHOICES) {
      for (const picture of picturesOf(p)) {
        const seen = readIn(picture);
        const tile = (word: string) => seen.tiles.find((one) => one.word === word)?.box;
        const [int, text, file, list, asText, ...others] = picture.areas;
        expect(others).toEqual([]);
        // An area is as large as the thing that it changes.
        const covers = (area: (typeof picture.areas)[number] | undefined, box?: Sides) => {
          const found = boundsOf(area?.corners ?? []);
          for (const side of ["left", "right", "top", "bottom"] as const) {
            expect(found[side], area?.key).toBeCloseTo(box?.[side] ?? Number.NaN, 6);
          }
        };
        TYPES.forEach((type, i) => {
          const [upper, lower] = [
            seen.tiles.find(({ word, key }) => word === type && !key.startsWith("new"))?.box,
            tile(VALUES[i === 0 ? 0 : 1][i === 0 ? p.int : p.text] ?? ""),
          ];
          covers(i === 0 ? int : text, upper && lower && { ...upper, bottom: lower.bottom });
        });
        covers(file, seen.file?.box);
        [list, asText].forEach((area, fn) => {
          const pill =
            picture.surfaces.find(({ key }) => key === `function ${fn}`)?.outline ??
            picture.lines.find(({ key }) => key === `function ${fn} edge`)?.points;
          covers(area, boundsOf(pill ?? []));
        });
        expect(areasOnAreas(picture.areas)).toEqual([]);
        // A click picks a module. The next click gives it its other value.
        expect(int?.set).toEqual(p.module === 0 ? { int: 1 - p.int } : { module: 0 });
        expect(text?.set).toEqual(p.module === 1 ? { text: 1 - p.text } : { module: 1 });
        expect(file?.set).toEqual({ module: FILE });
        expect([list?.set, asText?.set]).toEqual([{ fn: 0 }, { fn: 1 }]);
        // A function that is selected has the color of the function. The other one has only an edge.
        const isPill = ({ key }: { readonly key: string }) => /^function \d/.test(key);
        expect(picture.surfaces.filter(isPill).map(({ key, tone }) => [key, tone])).toEqual([
          [`function ${p.fn}`, "function"],
        ]);
        expect(picture.lines.filter(isPill).map(({ key }) => key)).toEqual([
          `function ${1 - p.fn} edge`,
        ]);
        // Only a choice that the scene does not make alone is a switch.
        expect(picture.areas.filter(({ pressed }) => pressed)).toEqual(p.fn === 1 ? [asText] : []);
        // The words for a person who does not see the picture.
        TYPES.forEach((type, i) => {
          const now = i === 0 ? p.int : p.text;
          const [value, other] = [now, 1 - now].map((n) => VALUES[i === 0 ? 0 : 1][n]);
          expect((i === 0 ? int : text)?.label).toBe(
            p.module === i
              ? `The module with the type ${type} goes in. Change its value to ${other}`
              : `Take the module with the type ${type} and the value ${value}`,
          );
        });
      }
    }
    for (const p of FILM_AT.filter(({ shot }) => shot < LAST)) {
      expect(picturesOf(p).flatMap(({ areas }) => areas)).toEqual([]);
    }
    for (const { surfaces } of SHOTS.filter(({ shot }) => shot < LAST).flatMap(picturesOf)) {
      expect(surfaces.filter(({ key }) => /^function (?!type|value)/.test(key))).toEqual([]);
    }
  });

  it("makes room for the second module before it comes", () => {
    const start = shotOf("module from file") - 1;
    for (let k = 0; k <= 100; k++) {
      for (const picture of picturesOf({ ...REST, shot: start + k / 100 })) {
        for (const half of ["type", "value"]) {
          if (strengthOf(picture, `other ${half} place`) > 0.02) {
            const [other, own] = [`other ${half}`, `own ${half}`].map((key) =>
              boxOf(picture, `${key} place`),
            );
            expect(other?.right, `${half} at ${k}`).toBeLessThan(own?.left ?? 0);
          }
        }
      }
    }
  });

  it("is bright at the module that goes in, and at the file if the file picks", () => {
    for (const p of CHOICES) {
      for (const picture of picturesOf(p)) {
        const seen = readIn(picture);
        const [row] = possible(p);
        const type = seen.newType === OPEN ? [] : [seen.newType];
        const wanted =
          p.module === FILE
            ? [...type, "file"]
            : [
                TYPES[p.module === 0 ? 0 : 1],
                p.module === 0 ? VALUES[0][p.int] : VALUES[1][p.text],
                ...type,
                row?.[3] ?? "",
              ];
        expect(seen.bright.split(" ").sort(), nameOf(p)).toEqual([...wanted].sort());
      }
    }
  });

  it("has coral for a type, celadon for a value, and cream only for a type that is known", () => {
    for (const p of [...SHOTS, ...CHOICES]) {
      for (const picture of picturesOf(p)) {
        for (const { key, tone, word, ink, isBright } of readIn(picture).tiles) {
          const where = `${key} in ${nameOf(p)}`;
          if (word === OPEN || word === "") {
            expect(tone, where).toBe("place");
            expect(word === "" || ink === "muted", where).toBe(true);
            continue;
          }
          const isType = /^(int|text|size|S|L)(\[\])?$/.test(word) && !key.startsWith("row");
          expect(tone === "answer" ? "type" : tone, where).toBe(isType ? "type" : "value");
          expect(tone === "answer" && key !== "new type", where).toBe(false);
          expect(ink, where).toBe(isBright ? "dark" : "text");
        }
      }
    }
    // In the film, cream is there one time: the type is known, and the value is not.
    for (const p of [...SHOTS.filter(({ shot }) => shot !== LAST), ...CHOICES]) {
      for (const seen of picturesOf(p).map(readIn)) {
        const isKnown = p.shot === LAST ? seen.newType !== OPEN : p.shot === shotOf("known");
        const answers = seen.tiles.filter(({ tone }) => tone === "answer");
        expect(answers.length, nameOf(p)).toBe(isKnown ? 1 : 0);
      }
    }
    expect(tones).toMatchObject({ type: "sym-1", value: "sym-2", answer: "sym-3" });
  });

  it("sends a tile through each half that works: from its module, through the name, to its place", () => {
    const runs = SHOTS.filter(({ shot }) => FILM.at(shot).after.runs.length > 0);
    expect(runs).toHaveLength(7);
    for (const { shot } of runs) {
      const name = FILM.names[shot];
      for (const form of [0, 1] as const) {
        const before = readIn(picturesOf({ ...REST, shot: shot - 1 })[form] as Drawing<string>);
        const after = readIn(picturesOf({ ...REST, shot })[form] as Drawing<string>);
        const ways = new Map<string, { x: number; word: string; from: number; to: number }[]>();
        for (let k = 1; k < 100; k++) {
          const picture = picturesOf({ ...REST, shot: shot - 1 + k / 100 })[form];
          for (const { key, strength } of picture?.moving?.surfaces ?? []) {
            if (picture === undefined || !/^run \w+$/.test(key) || strength < 0.9) {
              continue;
            }
            const box = boxOf(picture, key);
            const word = (picture.moving?.labels ?? [])
              .filter((text) => text.key.startsWith(key) && text.strength > 0.5)
              .map((text) => textOf(picture, text.key) ?? "")
              .join();
            const x = (box.left + box.right) / 2;
            ways.set(key, [...(ways.get(key) ?? []), { x, word, from: box.left, to: box.right }]);
          }
        }
        const changed = (["type", "value"] as const).filter((half) => {
          const at = half === "type" ? "newType" : "newValue";
          return before[at] !== after[at];
        });
        expect([...ways.keys()], name).toEqual(changed.map((half) => `run ${half}`));
        for (const half of changed) {
          const way = ways.get(`run ${half}`) ?? [];
          const [input, result] = [
            half === "type" ? after.types : after.values,
            half === "type" ? after.newType : after.newValue,
          ];
          expect(input.split(" "), name).toContain(way[0]?.word);
          expect(way.at(-1)?.word, name).toBe(result);
          // It starts on the tile of its own word, and ends on the place of the result.
          const start = after.tiles.find(
            ({ key, word }) => key.endsWith(half) && word === way[0]?.word,
          );
          expect(Math.abs((way[0]?.from ?? 0) - (start?.box.left ?? 99)), name).toBeLessThan(3);
          const end = after.tiles.find(({ key }) => key === `new ${half}`);
          expect(way.at(-1)?.to, name).toBeCloseTo(end?.box.right ?? Number.NaN, 0);
          expect(way.every(({ x }, i) => i === 0 || x >= (way[i - 1]?.x ?? x))).toBe(true);
          // The tile is smaller in the function, so a person can read the name behind it.
          const wide = way.map((one) => one.to - one.from);
          expect(Math.min(...wide), name).toBeLessThan((wide.at(-1) ?? 0) * 0.8);
          // The word changes in the box of the function.
          const box = after.halves[0]?.box;
          for (const { x, word } of way) {
            expect(x > (box?.left ?? 0) || word === way[0]?.word, name).toBe(true);
            expect(x < (box?.right ?? 0) || word === result, name).toBe(true);
          }
        }
      }
    }
  });

  it("shows a result only when its tile is there", () => {
    for (const p of FILM_AT) {
      for (const { surfaces, moving, labels } of picturesOf(p)) {
        for (const half of ["type", "value"]) {
          const run = moving?.surfaces.find(({ key }) => key === `run ${half}`);
          const words = labels.filter(
            ({ key, strength }) => key.startsWith(`new ${half}`) && strength > 0,
          );
          const place = surfaces.find(({ key }) => key === `new ${half} place`);
          const far = Math.abs((run?.outline[0]?.[0] ?? 0) - (place?.outline[0]?.[0] ?? 0));
          if (run !== undefined && words.length > 0) {
            // The old result goes at the start, and the new one comes at the end.
            const k = p.shot % 1;
            expect(k < 0.46 || far < 1, `${half} at ${p.shot}`).toBe(true);
          }
        }
      }
    }
  });

  it("has no line without the tile where it starts or ends", () => {
    for (const p of FILM_AT) {
      for (const picture of picturesOf(p)) {
        for (const { key, strength } of picture.lines) {
          const [way = "", half = ""] = key.split(" ");
          const ends =
            way === "in"
              ? [`own ${half} place`, "row 0 place"]
              : way === "out"
                ? [`new ${half} place`, half === "type" ? "column S place" : "count S place"]
                : [];
          const there = Math.max(...ends.map((end) => strengthOf(picture, end)));
          expect(ends.length === 0 || strength <= there + 0.05, `${key} at ${p.shot}`).toBe(true);
        }
      }
    }
  });

  it("makes the columns of the pivot from the words of the rows", () => {
    const rows = ["S", "L", "S"];
    const seen = ["table", "pivot", "names"].map((name) =>
      readIn(model({ ...REST, shot: shotOf(name) }).drawing),
    );
    for (const { types, values } of seen) {
      expect(types).toBe("size");
      expect(values).toBe(rows.join(" "));
    }
    const heads = ["S", "L"];
    const counts = heads.map((head) => rows.filter((row) => row === head).length).join(" ");
    expect(seen.map(({ newType }) => newType)).toEqual([" ", "S L", "S L"]);
    expect(seen.map(({ newValue }) => newValue)).toEqual([" ", counts, counts]);
    expect(seen.map(({ names }) => names[0])).toEqual(["pivot", "pivot", "S and L"]);
    // The line that joins the rows goes from the last one to the first one.
    for (const picture of ["pivot", "names"].flatMap((name) =>
      picturesOf({ ...REST, shot: shotOf(name) }),
    )) {
      const points = picture.lines.find(({ key }) => key === "all rows")?.points ?? [];
      const [start, end] = [points[0], points.at(-1)].map((at) => at?.[1] ?? 0);
      const [first, last] = [boxOf(picture, "row 0"), boxOf(picture, `row ${rows.length - 1}`)];
      expect(start).toBeCloseTo((last.top + last.bottom) / 2, 6);
      expect(end).toBeCloseTo((first.top + first.bottom) / 2, 6);
      expect(points.every(([x]) => x > first.right - 0.01)).toBe(true);
    }
    // A head is a value at its start and a type at its end. Its column is empty until it is there.
    for (let k = 0; k <= 100; k++) {
      for (const picture of picturesOf({ ...REST, shot: shotOf("pivot") - 1 + k / 100 })) {
        const lifts = (picture.moving?.surfaces ?? []).filter(({ key }) => key === "lift S type");
        const [lift] = lifts;
        if (k > 30 && k < 40) {
          expect(lift).toBeUndefined();
        }
        if (k > 80 && k < 95) {
          expect([lift?.tone, lift?.strength]).toEqual(["type", 1]);
        }
        if (lift !== undefined && strengthOf(picture, "column S") > 0) {
          expect(boxOf(picture, "lift S").left).toBeCloseTo(boxOf(picture, "column S").left, 1);
        }
      }
    }
    // On the way, each head starts on its own row.
    for (const picture of picturesOf({ ...REST, shot: shotOf("pivot") - 0.759 })) {
      heads.forEach((head) => {
        const [lift, row] = [
          boxOf(picture, `lift ${head}`),
          boxOf(picture, `row ${rows.indexOf(head)}`),
        ];
        expect(lift.top).toBeCloseTo(row.top, 0);
        expect((lift.left + lift.right) / 2).toBeCloseTo((row.left + row.right) / 2, 0);
      });
    }
  });

  it("lets the whole table go as one thing", () => {
    for (let k = 1; k < 20; k++) {
      for (const picture of picturesOf({ ...REST, shot: shotOf("names") + k / 20 })) {
        const [size, ...others] = ["size", "row 0", "column S", "column L", "count S"].map((key) =>
          strengthOf(picture, key),
        );
        for (const other of others) {
          expect(other, `${k}`).toBeCloseTo(size ?? Number.NaN, 6);
        }
      }
    }
  });

  it("is in its frame at each moment, with each key once and no text on a text", () => {
    for (const p of [...CHOICES, ...FILM_AT]) {
      const { drawing, tall } = model(p);
      expect(outsideOf(drawing, 84), nameOf(p)).toEqual([]);
      expect(outsideOf(tall, 40), nameOf(p)).toEqual([]);
      expect([drawing, tall].flatMap(doubleKeys), nameOf(p)).toEqual([]);
      expect([drawing, tall].flatMap(textsOnTexts), nameOf(p)).toEqual([]);
    }
  });

  it("has room between the tiles, the function, the pills and the note", () => {
    for (const p of [...SHOTS, ...CHOICES]) {
      for (const picture of picturesOf(p)) {
        const { tiles, halves, words } = readIn(picture);
        const pills = [
          ...picture.surfaces.map(({ key, outline }) => ({ key, points: outline })),
          ...picture.lines,
        ]
          .filter(({ key }) => /^function \d/.test(key))
          .map(({ points }) => boundsOf(points));
        expect(pills.length).toBe(p.shot === LAST ? 2 : 0);
        const notes = words
          .filter(({ key }) => key.startsWith("note"))
          .map(({ letters: [[left, top], [right, bottom]] }) => ({ left, right, top, bottom }));
        const all = [...tiles.map(({ box }) => box), ...halves.map(({ box }) => box), ...pills];
        const apart = (a: (typeof notes)[number], b: (typeof notes)[number], room: number) =>
          a.right + room < b.left ||
          b.right + room < a.left ||
          a.bottom + room < b.top ||
          b.bottom + room < a.top;
        all.forEach((a, i) => {
          for (const b of all.slice(i + 1)) {
            expect(apart(a, b, 0.4), nameOf(p)).toBe(true);
          }
          for (const note of notes) {
            expect(apart(a, note, 1), `note in ${nameOf(p)}`).toBe(true);
          }
        });
      }
    }
  });

  it("has no jump and no flash: each part comes and goes slowly", () => {
    for (const form of ["drawing", "tall"] as const) {
      const pictureAt = (t: number) => model(paramsAt(t))[form];
      expect(jumpsOf(pictureAt, scene.duration, "lines too")).toEqual([]);
      expect(
        flashesIn(
          FILM_AT.map((p) => model(p)[form]),
          3,
        ),
      ).toEqual([]);
    }
  });

  it("is the same at the end of the film and at the start of the person", () => {
    expect(paramsAt(0)).toEqual(REST);
    expect(paramsAt(scene.duration)).toEqual({ ...REST, shot: LAST });
  });
});

/** The film: each sentence, and what must be true when it ends. */
const STORY: readonly (readonly [caption: string, isTrue: (end: Seen) => readonly boolean[]])[] = [
  [
    "A module has a type and a value.",
    (end) => [end.types === "int", end.values === "7", end.bright === "int 7"],
  ],
  [
    "A function makes a new module.",
    (end) => [end.halves.length === 2, end.newType === "", end.newValue === ""],
  ],
  [
    "From the type int, it makes int[].",
    (end) => [end.newType === "int[]", end.newValue === "", end.bright === "int int[]"],
  ],
  [
    "From the value 7, it makes [7].",
    (end) => [end.newValue === "[7]", end.values === "7", end.bright === "7 [7]"],
  ],

  ["Now the value is 9.", (end) => [end.values === "9", end.newValue === "[9]"]],
  [
    "Only the lower half changes.",
    (end) => [end.types === "int", end.newType === "int[]", end.bright === "9 [9]"],
  ],
  ["Now the module is text and “hi”.", (end) => [end.types === "text", end.values === "“hi”"]],
  [
    "Now both halves change.",
    (end) => [
      end.newType === "text[]",
      end.newValue === "[“hi”]",
      end.bright === "text “hi” text[] [“hi”]",
    ],
  ],
  [
    "Here no line goes up to a type.",
    (end) => [
      end.lines.length === 4,
      end.lines.every(({ width }) => width > 1),
      linesUp(end).length === 0,
    ],
  ],

  [
    "The value can come from a file.",
    (end) => [end.bright === "file", end.lines.some(({ key }) => key === "file to value")],
  ],
  ["Then we know it only in the run.", (end) => [end.values === OPEN, end.newValue === OPEN]],
  [
    "But we know the type now: text[].",
    (end) => [
      end.newType === "text[]",
      end.values === OPEN,
      end.bright === "text text[]",
      end.tiles.some(({ tone, word }) => tone === "answer" && word === "text[]"),
    ],
  ],
  [
    "So we can cut the function here.",
    (end) => [
      linesUp(end).length === 0,
      (end.halves[1]?.box.top ?? 0) - (end.halves[0]?.box.bottom ?? 0) > 5,
    ],
  ],
  [
    "The compiler uses the upper half.",
    (end) => [
      end.names[0] === "before the run list of",
      end.halves.map(({ isQuiet }) => isQuiet).join() === "false,true",
      end.bright === "text text[]",
      end.newValue === OPEN,
    ],
  ],
  [
    "The program runs the lower half.",
    (end) => [
      end.names[1] === "in the run list of",
      end.halves.map(({ isQuiet }) => isQuiet).join() === "true,false",
      end.bright === "“hi” [“hi”] file",
      end.newType === "text[]",
    ],
  ],

  [
    "Now the file picks the module.",
    (end) => [end.types === "int text", end.values === "9 “hi”", end.bright === "file"],
  ],
  ["What is the type before the run?", (end) => [end.newType === "", end.newValue === ""]],
  ["Only the run decides it.", (end) => [end.newType === OPEN, end.newValue === OPEN]],
  [
    "One run gives int[].",
    (end) => [
      end.newType === "int[]",
      end.bright === "int 9 int[] [9]",
      end.names.join() === "in the run list of,in the run list of",
    ],
  ],
  [
    "The next run gives text[].",
    (end) => [end.newType === "text[]", end.bright === "text “hi” text[] [“hi”]"],
  ],
  [
    "So a line goes up: value to type.",
    (end) => {
      const [up] = linesUp(end);
      return [
        linesUp(end).length === 1,
        end.newType === OPEN,
        // This line is the only one that is strong and wide.
        end.lines.every(
          (line) =>
            line === up ||
            line.key === "file to value" ||
            (line.width < (up?.width ?? 0) && line.strength < 0.5),
        ),
      ];
    },
  ],
  [
    "The compiler cannot pick one.",
    (end) => [end.newType === OPEN, end.names[0] === "before the run list of"],
  ],
  [
    "Some languages refuse this line.",
    (end) => [linesUp(end).length === 1, linesUp(end).every(({ strength }) => strength < 0.5)],
  ],
  [
    "Other languages allow it.",
    (end) => [
      linesUp(end).length === 1,
      linesUp(end).every(({ strength, width }) => strength === 1 && width > 1),
    ],
  ],

  ["A table has two halves, too.", (end) => [end.types === "size", end.values === "S L S"]],
  [
    "A pivot makes columns from rows.",
    (end) => [
      linesUp(end).length === 1,
      end.newType === "S L",
      end.names[0] === "pivot",
      end.bright === "S L S S L",
    ],
  ],
  [
    "So you write the column names.",
    (end) => [linesUp(end).length === 0, end.newType === "S L", end.names[0] === "S and L"],
  ],

  ["Now change the picture.", (end) => [end.types === "int text", end.newType === OPEN]],
  ["int[] or text[]: the run decides.", (end) => [end.newType === OPEN]],
];

/** The notes below the picture, with the sentence that they belong to. */
const NOTES: Readonly<Record<string, string>> = {
  "A module has a type and a value.":
    "A module is a package of code. This one holds one type and one value of it.",
  "One run gives int[].": "Now the type, too, is known only in the run.",
  "The next run gives text[].": "Now the type, too, is known only in the run.",
  "Here no line goes up to a type.":
    "Another function can have a line down: a value may use a type.",
  "The compiler uses the upper half.":
    "The compiler checks the code here. It cannot check the file.",
  "The program runs the lower half.":
    "TypeScript checks the types. Then it removes them, and the values run.",
  "What is the type before the run?": "The program can start again tomorrow, with another file.",
  "Only the run decides it.": "The program can start again tomorrow, with another file.",
  "Some languages refuse this line.":
    "Standard ML and Rust do. TypeScript can say: one of the two types.",
  "Other languages allow it.":
    "That is a dependent type. Then the compiler must also calculate with values.",
  "A table has two halves, too.": "Many databases must know the columns before they read the rows.",
  "A pivot makes columns from rows.":
    "Many databases must know the columns before they read the rows.",
  "So you write the column names.":
    "This is so in PostgreSQL and SQL Server. DuckDB can read the rows first.",
  "int[] or text[]: the run decides.":
    "Click the file, a module, or “as text”. Click a module again to change its value.",
};

describe("the words", () => {
  it("are the sentences of the story, and each one is true for its picture", () => {
    const ends = new Map<string, number>();
    for (let n = 0; n < scene.duration * 20; n++) {
      ends.set(scene.frame(n / 20, {}).caption, n / 20);
    }
    expect([...ends.keys()]).toEqual(STORY.map(([caption]) => caption));
    for (const [caption, isTrue] of STORY) {
      for (const picture of picturesOf(paramsAt(ends.get(caption) ?? 0))) {
        const seen = readIn(picture);
        const checks = isTrue(seen);
        const where = `${caption} | ${seen.newType} | ${seen.newValue} | ${seen.bright}`;
        expect(checks, where).toEqual(checks.map(() => true));
        expect(caption === "Now change the picture." || seen.note === (NOTES[caption] ?? "")).toBe(
          true,
        );
      }
    }
  });

  it("answer the guess of the person", () => {
    const replies = [1, 2, 3].map(
      (guess) =>
        captionsOf(scene, "file", { guess }).filter((text) => /^(Right|No):/.test(text))[0],
    );
    expect(replies).toEqual([
      "No: only the run decides it.",
      "No: only the run decides it.",
      "Right: only the run decides it.",
    ]);
  });

  it("say the type for each choice of the person", () => {
    for (const p of CHOICES) {
      const { module, int, text, fn } = p;
      const { caption } = scene.frame(scene.duration, { module, int, text, fn });
      const types = [...new Set(possible(p).map((row) => row[2]))];
      const [type, ...others] = types;
      expect(caption, nameOf(p)).toBe(
        others.length > 0
          ? `${types.join(" or ")}: the run decides.`
          : module === FILE
            ? `The type is ${type}, for each file.`
            : `The type is ${type}, for each value.`,
      );
    }
  });
});
