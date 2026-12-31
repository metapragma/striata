import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing, Place } from "../../math/drawing";
import { restsOf } from "../../test/film";
import {
  boxOf,
  doubleKeys,
  isIn,
  jumpsOf,
  labelsOf,
  lettersOf,
  outsideOf,
  strengthOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { model, shotOf, type WeldParams } from "./math";
import { FILM } from "./math/film";
import {
  ARROW,
  type Block,
  CHOICES,
  type Choice,
  graphOf,
  join,
  type NodeId,
  type Right,
  resultOf,
  TOPS,
} from "./math/types";
import { scene } from "./scene";

type Picture = Drawing<string>;

const NOBODY: WeldParams = { shot: 0, guess: 0, a: 0, b: 0, c: 0 };
const LAST = FILM.names.length - 1;
const at = (shot: string, person: Partial<WeldParams> = {}) =>
  model({ ...NOBODY, ...person, shot: shotOf(shot) });
const both = ({ drawing, tall }: ReturnType<typeof model>) =>
  [
    [drawing, 800 / 9],
    [tall, 40],
  ] as const;

/** All right types that a person can make. */
const PERSONS = CHOICES.a.flatMap((_, a) =>
  CHOICES.b.flatMap((_, b) => CHOICES.c.map((_, c) => ({ a, b, c }))),
);
const rightOf = ({ a, b, c }: (typeof PERSONS)[number]): Right => ({
  a: CHOICES.a[a] ?? "Z",
  b: CHOICES.b[b] ?? "Z",
  c: CHOICES.c[c] ?? "Z",
});

/*
 * The second way: the types are trees with a copy of each letter. An equation for a letter puts its
 * type at each place of this letter.
 */
type Tree = string | readonly [Tree, Tree];
const isLetter = (tree: Tree): boolean => tree === "X" || tree === "Y" || tree === "Z";
const treeOf = (choice: Choice): Tree => (choice === "function" ? ["Z", "Z"] : choice);
const LEFT: Tree = [["X", "Y"], "Y"];
const rightTree = ({ a, b, c }: Right): Tree => [[treeOf(a), treeOf(b)], treeOf(c)];
const put = (tree: Tree, letter: Tree, type: Tree): Tree =>
  tree === letter
    ? type
    : typeof tree === "string"
      ? tree
      : [put(tree[0], letter, type), put(tree[1], letter, type)];
const has = (tree: Tree, letter: Tree): boolean =>
  tree === letter || (typeof tree !== "string" && tree.some((part) => has(part, letter)));
const write = (tree: Tree): string =>
  typeof tree === "string" ? tree : `(${tree.map(write).join(" → ")})`;

function solve(left: Tree, right: Tree): "conflict" | "ring" | readonly [Tree, Tree] {
  let open: (readonly [Tree, Tree])[] = [[left, right]];
  let ends: readonly [Tree, Tree] = [left, right];
  for (let next = open.shift(); next !== undefined; next = open.shift()) {
    const [one, other] = isLetter(next[0]) ? next : [next[1], next[0]];
    if (write(one) === write(other)) {
      continue;
    }
    if (isLetter(one)) {
      if (has(other, one)) {
        return "ring";
      }
      const change = ([a, b]: readonly [Tree, Tree]) =>
        [put(a, one, other), put(b, one, other)] as const;
      open = open.map(change);
      ends = change(ends);
    } else if (typeof one === "string" || typeof other === "string") {
      return "conflict";
    } else {
      open.push([one[0], other[0]], [one[1], other[1]]);
    }
  }
  return ends;
}
/** The same type with one name for each letter that is still unknown. */
const plain = (type: string): string => type.replace(/[XYZ]/g, "?");

const sorted = (blocks: readonly Block[]): readonly string[] =>
  blocks.map((block) => [...block].sort().join(" ")).sort();

describe("what one equation says", () => {
  it.each(PERSONS)("is the same as with trees and copies: %o", (person) => {
    const right = rightOf(person);
    const graph = graphOf(right);
    const { stages, equations } = join(graph);
    const result = resultOf(graph, stages.at(-1) ?? []);
    const trees = solve(LEFT, rightTree(right));
    expect(equations).toHaveLength(5);
    if (typeof trees === "string") {
      expect(result.kind).toBe(trees);
    } else {
      expect(result.kind).toBe("fits");
      const types = result.kind === "fits" ? result.types : { X: "", Y: "" };
      expect(write([[types.X ?? "?", types.Y ?? "?"], types.Y ?? "?"])).toBe(
        plain(write(trees[0])),
      );
      expect(write(trees[0])).toBe(write(trees[1]));
    }
  });

  test.prop([fc.constantFrom(...PERSONS), fc.array(fc.nat(100), { minLength: 5, maxLength: 5 })])(
    "does not depend on the order of the steps",
    (person, order) => {
      const graph = graphOf(rightOf(person));
      const choices = [...order];
      const other = join(graph, TOPS, (count) => (choices.shift() ?? 0) % count);
      expect(sorted(other.stages.at(-1) ?? [])).toEqual(sorted(join(graph).stages.at(-1) ?? []));
    },
  );

  it("comes from the input before the result, and each step makes at most one block less", () => {
    for (const person of PERSONS) {
      const { equations, stages } = join(graphOf(rightOf(person)));
      expect(equations.map(([left]) => left)).toEqual(["left top", "left input", "X", "Y", "Y"]);
      stages.slice(1).forEach((blocks, i) => {
        const before = stages[i]?.length ?? 0;
        expect([before, before - 1]).toContain(blocks.length);
      });
    }
  });

  it("has all four ends", () => {
    const ends = PERSONS.map((person) => {
      const { result } = at("try", person);
      return result.kind !== "fits"
        ? result.kind
        : result.types.X === null || result.types.Y === null
          ? "open"
          : "known";
    });
    const count = (kind: string) => ends.filter((end) => end === kind).length;
    expect([count("known"), count("open"), count("conflict"), count("ring")]).toEqual([
      16, 5, 12, 3,
    ]);
  });
});

/** The names of the tiles, without the name of the right type that they belong to. */
const TILES: readonly NodeId[] = [
  "left top",
  "right top",
  "left input",
  "right input",
  "X",
  "a",
  "Z",
  "Y",
  "b",
  "c",
];
const tilesIn = (picture: Picture): ReadonlyMap<NodeId, string> =>
  new Map(
    picture.surfaces
      .filter(({ tone, strength }) => (tone === "left" || tone === "right") && strength > 0.5)
      .map(({ key }) => [TILES.find((id) => key === id || key.endsWith(` ${id}`)) ?? "X", key]),
  );
const middleOf = (picture: Picture, key: string): Place => {
  const { left, right, top, bottom } = boxOf(picture, key);
  return [(left + right) / 2, (top + bottom) / 2];
};
/** The tiles that lie in one block of the picture. A tile without a block is alone. */
const blocksIn = (picture: Picture): readonly string[] => {
  const tiles = [...tilesIn(picture)];
  const blocks = picture.surfaces.filter(({ tone }) => tone === "block");
  const inside = blocks.map(({ key }) =>
    tiles
      .filter(([, tile]) => isIn(middleOf(picture, tile), boxOf(picture, key)))
      .map(([id]) => id),
  );
  const alone = tiles.map(([id]) => id).filter((id) => !inside.some((ids) => ids.includes(id)));
  return sorted([...inside, ...alone.map((id) => [id])]);
};
/** The words of a type in the picture. The arrows are lines, and their keys have the word "arrow". */
const typeIn = (picture: Picture, key: string): string => {
  const parts = [
    ...labelsOf(picture)
      .filter((label) => label.key.startsWith(`${key} `))
      .map((label) => ({ x: label.at[0], words: textOf(picture, label.key) ?? "" })),
    ...picture.lines
      .filter((line) => line.key.startsWith(`${key} `))
      .map(({ points }) => ({ x: points[0]?.[0] ?? 0, words: ` ${ARROW} ` })),
  ];
  return parts
    .sort((one, other) => one.x - other.x)
    .map(({ words }) => words)
    .join("");
};
const inOneLine = (tree: Tree): string => write(tree).slice(1, -1);

const finals = PERSONS.map((person) => [JSON.stringify(rightOf(person)), person] as const);

describe("the picture of a right type", () => {
  it.each(finals)("has one block for the tiles that are equal: %s", (_, person) => {
    const graph = graphOf(rightOf(person));
    const blocks = join(graph).stages.at(-1) ?? [];
    for (const [picture] of both(at("try", person))) {
      expect(blocksIn(picture)).toEqual(sorted(blocks));
    }
  });

  it.each(finals)("writes the types, and what they are at the end: %s", (_, person) => {
    const right = rightOf(person);
    const trees = solve(LEFT, rightTree(right));
    for (const [picture] of both(at("try", person))) {
      expect(typeIn(picture, "left type")).toBe("(X → Y) → Y");
      expect(typeIn(picture, "right type")).toBe(inOneLine(rightTree(right)));
      const fail = typeIn(picture, "fail");
      if (typeof trees === "string") {
        expect(typeIn(picture, "left end")).toBe("");
        expect(typeIn(picture, "right end")).toBe("");
        expect(fail).toMatch(trees === "ring" ? /^Z=Z → Z$/ : /^(int|bool)≠(int|bool|Z → Z)$/);
      } else {
        const end = inOneLine(trees[0]).replace(/[XYZ]/g, "Z");
        expect(typeIn(picture, "left end")).toBe(end);
        expect(typeIn(picture, "right end")).toBe(end);
        expect(fail).toBe("");
      }
    }
  });

  it.each(finals)("has lines from each function to its input and its result: %s", (_, person) => {
    const graph = graphOf(rightOf(person));
    for (const [picture] of both(at("try", person))) {
      const tiles = tilesIn(picture);
      expect([...tiles.keys()].sort()).toEqual([...graph.keys()].sort());
      const blocks = blocksIn(picture);
      const blockAt = (ids: string): readonly NodeId[] =>
        TILES.filter((id) => ` ${ids} `.includes(` ${id} `));
      const bounds = (id: NodeId) => boxOf(picture, tiles.get(id) ?? "");
      for (const [id, { parts }] of graph) {
        const starts = ["input", "result"].map((name) => {
          const key = `${tiles.get(id)} ${name}`;
          return picture.lines.find((one) => one.key === key || one.key === `${key} back`);
        });
        const [first, second] = starts.map((line) => line?.points[0]?.[0] ?? 0);
        expect(first).toBe(parts === null ? 0 : Math.min(first ?? 0, (second ?? 0) - 1));
        parts?.forEach((part, i) => {
          const name = `${tiles.get(id)} ${i === 0 ? "input" : "result"}`;
          const line = picture.lines.find(({ key }) => key === name || key === `${name} back`);
          const [from, to] = [line?.points[0], line?.points.at(-1)];
          if (from === undefined || to === undefined) {
            throw new Error(`There is no line "${name}".`);
          }
          // The input is at the left of the result, and both start below the function.
          const own = bounds(id);
          expect(from[1]).toBeGreaterThanOrEqual(own.bottom - 1e-9);
          expect(from[1] - own.bottom).toBeLessThan(2);
          // The end is at the tile of the part, or between two tiles of its block.
          const block = blockAt(blocks.find((ids) => ` ${ids} `.includes(` ${part} `)) ?? part);
          const sides = block.map(bounds);
          expect(to[0]).toBeGreaterThan(Math.min(...sides.map(({ left }) => left)));
          expect(to[0]).toBeLessThan(Math.max(...sides.map(({ right }) => right)));
          const { top, bottom } = bounds(part);
          expect(Math.min(Math.abs(to[1] - top), Math.abs(to[1] - bottom))).toBeLessThan(2);
        });
      }
    }
  });
});

const params: fc.Arbitrary<WeldParams> = fc.record({
  // Each shot, and moments between two shots.
  shot: fc.integer({ min: 0, max: LAST * 40 }).map((n) => n / 40),
  guess: fc.nat(3),
  a: fc.nat(CHOICES.a.length - 1),
  b: fc.nat(CHOICES.b.length - 1),
  c: fc.nat(CHOICES.c.length - 1),
});

/** Two tiles that lie on each other. Right types that change places can do this: one of them goes. */
function tilesOnTiles(picture: Picture): readonly string[] {
  const tiles = [...tilesIn(picture).values()].map((key) => ({ key, ...boxOf(picture, key) }));
  return tiles.flatMap((one, i) =>
    tiles
      .slice(i + 1)
      .filter(
        (other) =>
          Math.min(one.right, other.right) - Math.max(one.left, other.left) > 0.01 &&
          Math.min(one.bottom, other.bottom) - Math.max(one.top, other.top) > 0.01,
      )
      .map((other) => `${one.key} on ${other.key}`),
  );
}

/** The words that are not on a tile, but lie on a tile or on a block. */
function typesOnTiles(picture: Picture): readonly string[] {
  const boxes = picture.surfaces.filter(({ tone }) => tone !== "place");
  return labelsOf(picture)
    .filter(({ key }) => /^(fail|(left|right) (type|end)) /.test(key))
    .filter((label) => {
      const [upper, lower] = lettersOf(label);
      return boxes.some(({ key }) => {
        const { left, right, top, bottom } = boxOf(picture, key);
        return upper[0] < right + 1 && lower[0] > left - 1 && upper[1] < bottom && lower[1] > top;
      });
    })
    .map(({ key }) => key);
}

describe("the picture in motion", () => {
  test.prop([params])("has all of its parts inside, and each part one time", (p) => {
    for (const [picture, right] of both(model(p))) {
      expect(outsideOf(picture, right), `${p.shot}`).toEqual([]);
      expect(doubleKeys(picture)).toEqual([]);
      expect(textsOnTexts(picture), `${p.shot}`).toEqual([]);
    }
  });

  it("has all of its parts inside for each right type of the person", () => {
    for (const person of PERSONS) {
      for (const [picture, right] of both(at("try", person))) {
        expect(outsideOf(picture, right), JSON.stringify(person)).toEqual([]);
        expect(textsOnTexts(picture), JSON.stringify(person)).toEqual([]);
        expect(doubleKeys(picture)).toEqual([]);
        expect(typesOnTiles(picture), JSON.stringify(person)).toEqual([]);
      }
    }
  });

  it("never has a tile on another tile", () => {
    for (let shot = 0; shot <= LAST; shot += 0.02) {
      for (const [picture] of both(model({ ...NOBODY, shot }))) {
        expect(tilesOnTiles(picture), `${shot}`).toEqual([]);
      }
    }
    for (const person of PERSONS) {
      for (const [picture] of both(at("try", person))) {
        expect(tilesOnTiles(picture)).toEqual([]);
      }
    }
  });

  it("has no part that comes or goes at once", () => {
    for (const form of ["drawing", "tall"] as const) {
      const film = (shot: number) => model({ ...NOBODY, shot })[form];
      // In the last shot, the right type is the one of the person. It is not a part of the film.
      expect(jumpsOf(film, LAST - 0.001, "lines too")).toEqual([]);
    }
  });

  it("changes nothing when the person gets the right type", () => {
    const [before, after] = [model({ ...NOBODY, shot: LAST - 1e-7 }), at("try")];
    for (const form of ["drawing", "tall"] as const) {
      const placesIn = (picture: Picture) =>
        [...tilesIn(picture)].map(([id, key]) => [
          id,
          ...middleOf(picture, key).map((x) => Math.round(x * 100) / 100),
        ]);
      expect(placesIn(before[form])).toEqual(placesIn(after[form]));
      const wordsIn = (picture: Picture) => labelsOf(picture).map(({ parts }) => parts[0]?.text);
      expect(wordsIn(before[form])).toEqual(wordsIn(after[form]));
    }
  });
});

describe("the areas for a click", () => {
  it("go through all choices of a place, and come back", () => {
    for (const slot of ["a", "b", "c"] as const) {
      const seen: string[] = [];
      let person = { a: 0, b: 0, c: 0 };
      for (const _ of CHOICES[slot]) {
        const { drawing } = at("try", person);
        seen.push(typeIn(drawing, "right type"));
        const area = drawing.areas.find(({ key }) => key === `change ${slot}`);
        person = { ...person, ...area?.set };
      }
      expect(new Set(seen).size).toBe(CHOICES[slot].length);
      expect(person).toEqual({ a: 0, b: 0, c: 0 });
    }
  });

  it("lie on the words that they change, and say what a click does", () => {
    for (const person of PERSONS) {
      for (const [picture] of both(at("try", person))) {
        expect(picture.areas).toHaveLength(3);
        for (const { corners, label, set } of picture.areas) {
          const [slot = ""] = Object.keys(set);
          const [now, next] = [person, { ...person, ...set }].map(
            (choices) => rightOf(choices)[slot as "a" | "b" | "c"],
          );
          const words = (choice: Choice | undefined): string =>
            ({ Z: "type Z", int: "int", bool: "bool", function: "function from Z to Z" })[
              choice ?? "Z"
            ];
          expect(label).toMatch(new RegExp(`${words(now)}\\. Change it to .*${words(next)}$`));
          const [left, right] = [corners[0]?.[0] ?? 0, corners[1]?.[0] ?? 0];
          const inside = labelsOf(picture).filter(
            ({ key, at: [x] }) => key.startsWith("right type ") && x >= left && x < right - 0.5,
          );
          expect(inside.map(({ key }) => textOf(picture, key))).toEqual(
            now === "function" ? ["(", "Z", "Z", ")"] : [now],
          );
        }
      }
    }
  });

  it("are there only at the end", () => {
    const withAreas = FILM.names.filter((name) => at(name).drawing.areas.length > 0);
    expect(withAreas).toEqual(["try"]);
  });
});

describe("the captions", () => {
  const captionOf = (own: Partial<WeldParams>) => scene.frame(scene.duration, { ...own }).caption;

  it("say what follows for the right type of the person", () => {
    for (const person of PERSONS) {
      const caption = captionOf(person);
      const trees = solve(LEFT, rightTree(rightOf(person)));
      if (trees === "ring") {
        expect(caption).toBe("Z is a part of itself: an error.");
      } else if (trees === "conflict") {
        const { b, c } = rightOf(person);
        expect(caption).toBe(
          c === "function"
            ? `Y must be ${b} and a function.`
            : `Y must be ${b} and ${c}: an error.`,
        );
      } else {
        const [first] = trees;
        const [inner = "", last = ""] = typeof first === "string" ? [] : first;
        const x = typeof inner === "string" ? "" : write(inner[0]);
        const y = write(last);
        const say = (name: string, type: string): string =>
          isLetter(type) ? `${name} is still unknown` : `${name} is ${type}`;
        expect(caption).toBe(
          isLetter(x) && isLetter(y)
            ? "X is Y. Both are still unknown."
            : `${say("X", x)}, and ${say("Y", y)}.`,
        );
        // If both are open, they are one type.
        expect(isLetter(x) && isLetter(y) ? x : "").toBe(isLetter(x) && isLetter(y) ? y : "");
      }
    }
  });

  it("answer what the person chose", () => {
    const asked = Array.from({ length: Math.ceil(scene.duration * 4) }, (_, i) => i / 4)
      .map((t) => scene.frame(t, {}).question)
      .find((question) => question?.key === "guess");
    const replyTo = (guess: number) => scene.frame(asked?.resumeAt ?? 0, { guess }).caption;
    expect([1, 2, 3].map(replyTo)).toEqual([
      expect.stringMatching(/^Right/),
      expect.stringMatching(/^No/),
      expect.stringMatching(/^No/),
    ]);
  });

  it("tell only what the picture shows at that moment", () => {
    const seen = restsOf(scene);
    const pictureAt = (caption: string): Picture => {
      const shot = seen.get(caption);
      expect(shot, caption).toBeDefined();
      return model({ ...NOBODY, shot: shot ?? 0 }).drawing;
    };
    const blocks = (caption: string) => blocksIn(pictureAt(caption));
    const brightIn = (caption: string) => {
      const picture = pictureAt(caption);
      return [...tilesIn(picture)]
        .filter(([, key]) => (picture.surfaces.find((one) => one.key === key)?.light ?? 0) > 0.99)
        .map(([id]) => id);
    };
    expect(typeIn(pictureAt("We do not know these types yet."), "left type")).toBe("X → Y");
    const above = "Another function takes this one.";
    expect(typeIn(pictureAt(above), "left type")).toBe("(X → Y) → Y");
    expect(brightIn("That one gives Y, too: the same Y.")).toEqual(["Y"]);
    expect(textOf(pictureAt("So the two types must be equal."), "sign 0")).toBe("=");
    expect(blocks("Both are functions, so they join.")).toContain("left top right top");
    expect(textOf(pictureAt("Then their inputs must be equal."), "sign 1")).toBe("=");
    expect(textOf(pictureAt("And their results must be equal."), "sign 4")).toBe("=");
    expect(blocks("The inputs are functions: they join.")).toContain("left input right input");
    expect(blocks("X is Z, Z is Y, and Y is int.")).toContain("X Y Z c");
    const same = pictureAt("Now the two types are the same.");
    expect(typeIn(same, "left end")).toBe("(int → int) → int");
    expect(typeIn(same, "right end")).toBe(typeIn(same, "left end"));
    expect(typeIn(pictureAt("Now there is a bool in it."), "right type bool")).toMatch(/bool/);
    expect(blocks("The parts join, and Y is bool.")).toEqual(expect.arrayContaining(["Y b", "c"]));
    expect(blocks("But Y must be int, too.")).toContain("Y b c");
    expect(typeIn(pictureAt("No type is both: a type error."), "fail")).toBe("bool≠int");
    expect(typeIn(pictureAt("Now its result is a function."), "right type function")).toBe(
      "(Z → Z) → (Z → Z)",
    );
    expect(blocks("The parts join, and Y is Z.")).toEqual(expect.arrayContaining(["X Y Z", "c"]));
    expect(blocks("But Y is a function from Z to Z.")).toContain("X Y Z c");
    expect(typeIn(pictureAt("So Z is a part of itself: a ring."), "fail")).toBe("Z=Z → Z");
  });

  it("has each sign between two blocks, and on no tile", () => {
    for (const name of FILM.names) {
      for (const [picture] of both(at(name))) {
        for (const label of labelsOf(picture).filter(({ key }) => key.startsWith("sign "))) {
          for (const key of tilesIn(picture).values()) {
            expect(isIn(label.at, boxOf(picture, key)), `${name}: ${label.key}`).toBe(false);
          }
        }
      }
    }
  });

  it("ask before the picture shows the answer", () => {
    const { drawing } = at("inputs");
    expect(blocksIn(drawing)).toEqual(
      ["left input right input", "left top right top", "X", "Y", "Z", "c"].sort(),
    );
    expect(textOf(drawing, "sign 2")).toBeUndefined();
    expect(textOf(drawing, "sign 3")).toBeUndefined();
    expect(strengthOf(drawing, "X")).toBe(1);
  });
});
