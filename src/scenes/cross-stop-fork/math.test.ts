import { describe, expect, it } from "vitest";
import { type Area, type Drawing, wordsOf as textIn } from "../../math/drawing";
import { captionsOf, restsOf } from "../../test/film";
import {
  type boxOf,
  doubleKeys,
  flashesIn,
  isIn,
  jumpsOf,
  labelsOf,
  lettersOf,
  notesOnPills,
  outsideOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { type MovesParams, model, type Tone } from "./math";
import { FILM, IF_CODE, NOTES, SWAP, shotOf } from "./math/film";
import {
  type Allowed,
  codeOf,
  countOf,
  functionsOf,
  MOVES,
  type Name,
  promiseOf,
  SIZES,
  SYSTEMS,
  settingOf,
  stays,
  systemOf,
} from "./math/moves";
import { scene } from "./scene";
import { tones } from "./symbols";

const SETTINGS: readonly Allowed[] = [true, false].flatMap((cross) =>
  [true, false].flatMap((stop) => [true, false].map((fork) => ({ cross, stop, fork }))),
);

/**
 * The other way to find the functions that stay: the structural rules of the books. Start with the list
 * of names, and use the allowed rules again and again. Exchange: two neighbours change their places.
 * Weakening: a name goes. Contraction: one name becomes two neighbours.
 */
function madeByRules({ cross, stop, fork }: Allowed): ReadonlySet<string> {
  const seen = new Set<string>(["ab"]);
  const todo = ["ab"];
  for (let list = todo.pop(); list !== undefined; list = todo.pop()) {
    const now = [...list];
    const next = [
      ...(cross
        ? now.slice(1).map((name, i) => [...now.slice(0, i), name, now[i], ...now.slice(i + 2)])
        : []),
      ...(stop ? now.map((_, i) => now.toSpliced(i, 1)) : []),
      ...(fork && now.length < 5 ? now.map((name, i) => now.toSpliced(i, 0, name)) : []),
    ].map((one) => one.join(""));
    for (const one of next) {
      if (!seen.has(one)) {
        seen.add(one);
        todo.push(one);
      }
    }
  }
  return seen;
}

describe("the rules", () => {
  it("let the same functions stay as the structural rules, one after the other", () => {
    for (const allowed of SETTINGS) {
      const made = madeByRules(allowed);
      for (const size of SIZES) {
        const left = functionsOf(size)
          .filter((picks) => stays(allowed, picks))
          .map((picks) => picks.join(""));
        const expected = [...made].filter((one) => one.length === size);
        expect([allowed, left.toSorted()]).toEqual([allowed, expected.toSorted()]);
        expect(countOf(allowed, size)).toBe(expected.length);
      }
    }
  });

  it("have all functions with one, two and three places, each one time", () => {
    for (const size of SIZES) {
      const codes = functionsOf(size).map(codeOf);
      expect(new Set(codes).size).toBe(2 ** size);
      expect(codes.length).toBe(2 ** size);
    }
  });

  /** How often each name is used in the functions that stay, and if the names keep their order. */
  const usesIn = (allowed: Allowed) => {
    const all = [...madeByRules(allowed)].filter((one) => one.length <= 4);
    const counts = all.flatMap((one) => ["a", "b"].map((name) => one.split(name).length - 1));
    return {
      least: Math.min(...counts),
      most: Math.max(...counts),
      inOrder: all.every((one) => /^a*b*$/.test(one)),
    };
  };

  it("promise what the functions that stay do, and not less than that", () => {
    const words: Readonly<Record<string, readonly [least: number, most: number]>> = {
      "any number of times": [0, 4],
      "at most once": [0, 1],
      "at least once": [1, 3],
      "exactly once": [1, 1],
    };
    for (const allowed of SETTINGS) {
      const { least, most, inOrder } = usesIn(allowed);
      const [uses = "", order] = promiseOf(allowed).split(", ");
      expect([allowed, words[uses], order === "in order"]).toEqual([
        allowed,
        [least, most],
        inOrder,
      ]);
    }
  });

  it("have the five names of the books, and no name for the three other settings", () => {
    const named = {
      ordinary: settingOf("cross", "stop", "fork"),
      affine: settingOf("cross", "stop"),
      relevant: settingOf("cross", "fork"),
      linear: settingOf("cross"),
      ordered: settingOf(),
    };
    expect(Object.fromEntries(SYSTEMS.map(({ name, allowed }) => [name, allowed]))).toEqual(named);
    const names = SETTINGS.map(systemOf);
    expect(names.filter((name) => name === null).length).toBe(3);
    // None of the three lets lines cross.
    expect(SETTINGS.filter((one) => systemOf(one) === null && one.cross)).toEqual([]);
  });
});

type Picture = Drawing<Tone>;
const FORMS = ["drawing", "tall"] as const;
const TRY: MovesParams = {
  shot: shotOf("try"),
  guess: 0,
  cross: 1,
  stop: 1,
  fork: 1,
  places: 2,
};
const at = (shot: string, form: (typeof FORMS)[number] = "drawing"): Picture =>
  model({ ...TRY, shot: shotOf(shot) })[form];
const atTime = (t: number): MovesParams => scene.frame(t, {}).params as unknown as MovesParams;
const EVERY = 1 / 24;
const PLAYED = Array.from({ length: Math.floor(scene.duration / EVERY) }, (_, i) => {
  const { caption, params } = scene.frame(i * EVERY, {});
  return { t: i * EVERY, caption, params: params as unknown as MovesParams };
});

type Sides = ReturnType<typeof boxOf>;
type Place = readonly [number, number];
const sidesOf = (corners: readonly Place[]): Sides => {
  const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  };
};
const middleOf = ({ left, right, top, bottom }: Sides): Place => [
  (left + right) / 2,
  (top + bottom) / 2,
];

interface Tile {
  readonly letter: string;
  readonly tone: Tone;
  readonly light: number;
  readonly sides: Sides;
}
/**
 * What a person sees of the functions in a picture: for each plum box, the letters at its left side and
 * at its right side, and the lines between them. The keys of the parts are not used.
 */
function functionsIn(picture: Picture) {
  const { surfaces, lines } = picture;
  return surfaces
    .filter(({ tone, strength }) => tone === "function" && strength > 0.05)
    .map((box) => {
      const sides = sidesOf(box.outline);
      const tiles = surfaces
        .filter(({ tone, strength }) => (tone === "a" || tone === "b") && strength > 0.5)
        .map((one): Tile => {
          const place = sidesOf(one.outline);
          const letters = labelsOf(picture)
            .filter(
              (text) => text.strength > 0.5 && isIn(middleOf(sidesOf(lettersOf(text))), place),
            )
            .map(textIn);
          return { letter: letters.join("+"), tone: one.tone, light: one.light, sides: place };
        })
        .filter((tile) => isIn(middleOf(tile.sides), sides))
        .toSorted((one, other) => one.sides.top - other.sides.top);
      const [middle] = middleOf(sides);
      const isLeft = (tile: Tile) => middleOf(tile.sides)[0] < middle;
      const near = (list: readonly Tile[], [x, y]: Place) =>
        list.find(({ sides: { left, right, top, bottom } }) =>
          isIn([x, y], { left: left - 0.1, right: right + 0.1, top, bottom }),
        );
      const inside = lines.filter(
        ({ points, strength }) => strength > 0.05 && points.every((point) => isIn(point, sides)),
      );
      const [names, places] = [tiles.filter(isLeft), tiles.filter((tile) => !isLeft(tile))];
      const ways = inside.flatMap(({ points, tone }) => {
        const [from, to] = [points[0], points.at(-1)];
        const start = from && near(names, from);
        const end = to && near(places, to);
        return start === undefined
          ? []
          : [{ from: start.letter, to: end && places.indexOf(end), tone }];
      });
      // A short upright line is the end of a line that stops.
      const bars = inside.filter(
        ({ points: [a, b], points }) =>
          points.length === 2 && a !== undefined && b !== undefined && a[0] === b[0],
      );
      // The next function below has its own texts, and a button is not a text of a function.
      const next = Math.min(
        50,
        ...surfaces
          .filter(({ tone }) => tone === "function" || tone === "button" || tone === "chosen")
          .map(({ outline }) => sidesOf(outline))
          .filter(
            (one) => one.top >= sides.bottom && one.left <= sides.right && one.right >= sides.left,
          )
          .map(({ top }) => top),
      );
      const words = labelsOf(picture)
        // A note starts at the left edge of the picture. It is not a text of a function.
        .filter(({ strength, anchor }) => strength > 0.5 && anchor === "middle")
        .filter((text) => {
          const [[left, top], [right]] = lettersOf(text);
          return Math.abs((left + right) / 2 - middle) < 0.6 && top > sides.bottom && top < next;
        })
        .toSorted((one, other) => one.at[1] - other.at[1])
        .map(textIn);
      return { sides, box, names, places, ways, bars, words };
    })
    .toSorted(
      (one, other) =>
        Math.round(one.sides.top - other.sides.top) || one.sides.left - other.sides.left,
    );
}
type Seen = ReturnType<typeof functionsIn>[number];

/** The result as code, from the letters on the places. Each part of the function is compared with it. */
function readFunction({ names, places, ways, bars, words }: Seen): string {
  const code = `[${places.map(({ letter }) => letter).join(", ")}]`;
  // Each letter has the color of its tile, and each line the color of the name where it starts.
  for (const { letter, tone } of [...names, ...places]) {
    expect(tone).toBe(letter);
  }
  for (const { from, to, tone } of ways) {
    expect(tone).toBe(from);
    expect(to === undefined || places[to]?.letter === from).toBe(true);
  }
  // Each place has one line. Each name has a line, and it stops only if no place has this name.
  expect(ways.flatMap(({ to }) => (to === undefined ? [] : [to])).toSorted()).toEqual(
    places.map((_, i) => i),
  );
  const stopped = ways.filter(({ to }) => to === undefined).map(({ from }) => from);
  const left = names.map(({ letter }) => letter).filter((name) => !code.includes(name));
  expect(stopped).toEqual(left);
  expect(bars.length).toBe(left.length);
  for (const word of words.filter((one) => one.startsWith("["))) {
    expect(word).toBe(code);
  }
  return code;
}

/** The switches in a picture: the words, and if the box of each one is filled. */
function switchesIn(picture: Picture) {
  return labelsOf(picture)
    .filter((text) => text.strength > 0.5 && MOVES.some((move) => textIn(text) === move))
    .flatMap((text) => {
      const middle = middleOf(sidesOf(lettersOf(text)));
      const filled = picture.surfaces.some(
        ({ tone, outline, strength }) =>
          tone === "button" && strength > 0.5 && isIn(middle, sidesOf(outline)),
      );
      const [from, to] = lettersOf(text);
      const struck = picture.lines.some(({ points, strength }) => {
        const { left, right, top, bottom } = sidesOf(points);
        return (
          strength > 0.5 &&
          top === bottom &&
          left < from[0] &&
          right > to[0] &&
          top > from[1] &&
          top < to[1]
        );
      });
      // The names of the moves below the first three functions are not switches.
      return filled || struck ? [{ move: textIn(text), y: middle[1], filled, struck }] : [];
    });
}
const settingIn = (picture: Picture): Allowed => {
  const all = switchesIn(picture);
  expect(all.map(({ move }) => move)).toEqual([...MOVES]);
  expect(all.every(({ filled, struck }) => filled !== struck)).toBe(true);
  const isOn = (move: string) => all.some((one) => one.move === move && one.filled);
  return { cross: isOn("cross"), stop: isOn("stop"), fork: isOn("fork") };
};
/** The words below each function name its moves. */
function expectMovesBelow(picture: Picture): void {
  const seen = functionsIn(picture);
  expect(seen.length).toBeGreaterThan(0);
  for (const one of seen) {
    const code = readFunction(one).replaceAll(/[^ab]/g, "");
    const moves = [
      /b.*a/.test(code) ? "cross" : "",
      code.includes("a") && code.includes("b") ? "" : "stop",
      /a.*a|b.*b/.test(code) ? "fork" : "",
    ].filter((move) => move !== "");
    expect(one.words.at(-1)).toBe(moves.length === 0 ? "no move" : moves.join(", "));
  }
}

/** The functions that are bright. A function that needs a forbidden move is quiet: its box, its places and its lines. */
const brightIn = (picture: Picture): readonly string[] =>
  functionsIn(picture).flatMap((one) => {
    const isBright = one.box.strength === 1;
    const lines = picture.lines.filter(({ points }) =>
      points.every((point) => isIn(point, one.sides)),
    );
    expect(new Set(one.places.map(({ light }) => light))).toEqual(new Set([isBright ? 1 : 0]));
    for (const { strength } of [one.box, ...lines]) {
      expect(isBright ? strength === 1 : strength <= 0.5).toBe(true);
    }
    return isBright ? [readFunction(one)] : [];
  });

describe("the functions in the film", () => {
  const FOUR = ["[a, b]", "[b, a]", "[a, a]", "[b, b]"];
  const SEEN: Readonly<Record<string, readonly string[]>> = {
    crossed: ["[b, a]"],
    cross: ["[b, a]"],
    stop: ["[b, a]", "[a]"],
    fork: ["[b, a]", "[a]", "[a, a]"],
    "all three": ["[b, a]", "[a]", "[a, a]"],
    "one of four": ["[b, a]"],
    four: FOUR,
    "no fork": FOUR,
    ask: FOUR,
    "no stop": FOUR,
    "no move": FOUR,
    ordinary: [],
    affine: [],
    relevant: [],
    linear: [],
    ordered: [],
    if: [],
    runs: ["[a, b]", "[b, a]"],
    "one run": ["[a, b]", "[b, a]"],
    try: FOUR,
  };

  it("have the lines that their code says", () => {
    const growing = ["names", "line of a", "line of b", "ways"];
    expect([...Object.keys(SEEN), ...growing].toSorted()).toEqual([...FILM.names].toSorted());
    for (const [shot, seen] of Object.entries(SEEN)) {
      for (const form of FORMS) {
        expect([shot, functionsIn(at(shot, form)).map(readFunction)]).toEqual([shot, seen]);
      }
    }
  });

  it("get their lines one after the other in the first step", () => {
    const linesAt = (shot: string) =>
      functionsIn(at(shot)).map(({ ways }) => ways.map(({ from, to }) => `${from} to ${to}`));
    expect(linesAt("names")).toEqual([[]]);
    expect(linesAt("line of a").flat().length).toBe(1);
    expect(linesAt("line of a").flat()[0]).toMatch(/^a/);
    expect(linesAt("line of b").flat().length).toBe(2);
  });

  it("show one move in each of the first three functions, with its name", () => {
    for (const form of FORMS) {
      const seen = functionsIn(at("all three", form));
      expect(seen.map(({ words }) => words)).toEqual([
        ["cross", "[b, a]"],
        ["stop", "[a]"],
        ["fork", "[a, a]"],
      ]);
      // The function with a fork gets only one coin, so nothing stops there.
      expect(seen.map(({ names }) => names.map(({ letter }) => letter).join(""))).toEqual([
        "ab",
        "ab",
        "a",
      ]);
      expect(seen.map(({ bars }) => bars.length)).toEqual([0, 1, 0]);
    }
  });

  it("cross in the picture only if the names change their order", () => {
    const crossesIn = ({ sides }: Seen, picture: Picture): boolean => {
      const curves = picture.lines
        .filter(({ points }) => points.length > 2 && points.every((point) => isIn(point, sides)))
        .map(({ points }) => points);
      return curves.some((one, i) =>
        curves.slice(i + 1).some((other) => {
          // Both lines have their places at the same x, so a cross is a change of the order.
          const ways = one.map(([, y], k) =>
            Math.sign(Math.round(100 * (y - (other[k]?.[1] ?? y)))),
          );
          return ways.includes(1) && ways.includes(-1);
        }),
      );
    };
    for (const size of SIZES) {
      for (const form of FORMS) {
        const picture = model({ ...TRY, places: size })[form];
        for (const one of functionsIn(picture)) {
          const code = readFunction(one).replaceAll(/[^ab]/g, "");
          expect([code, crossesIn(one, picture)]).toEqual([code, /b.*a/.test(code)]);
        }
      }
    }
  });
});

describe("the switches", () => {
  const LEFT = { four: 4, "no fork": 2, "no stop": 2, "no move": 1 } as const;
  const HELD = {
    four: settingOf(...MOVES),
    "no fork": settingOf("cross", "stop"),
    "no stop": settingOf("cross", "fork"),
    "no move": settingOf(),
  } as const;

  it("stand beside functions that say which moves they have", () => {
    for (const shot of ["no stop", "no move"]) {
      for (const form of FORMS) {
        expectMovesBelow(at(shot, form));
      }
    }
  });

  it("say which functions are quiet, and the number counts the others", () => {
    for (const shot of Object.keys(LEFT) as (keyof typeof LEFT)[]) {
      for (const form of FORMS) {
        const picture = at(shot, form);
        const setting = settingIn(picture);
        expect(setting).toEqual(HELD[shot]);
        const made = [...madeByRules(setting)].filter((one) => one.length === 2);
        const bright = brightIn(picture).map((code) => code.replaceAll(/[^ab]/g, ""));
        expect([shot, bright.toSorted()]).toEqual([shot, made.toSorted()]);
        expect(textOf(picture, "count")).toBe(`${LEFT[shot]}`);
        expect(made.length).toBe(LEFT[shot]);
        expect(textOf(picture, "count words")).toBe(
          { 4: "functions", 2: "functions stay", 1: "function stays" }[LEFT[shot]],
        );
      }
    }
  });

  it("are all on when the question comes, and no function is quiet", () => {
    for (const form of FORMS) {
      const picture = at("ask", form);
      expect(settingIn(picture)).toEqual(settingOf(...MOVES));
      expect(brightIn(picture).length).toBe(4);
    }
  });

  it("change slowly, and a wrong number never shows", () => {
    for (let shot = shotOf("four"); shot <= shotOf("no move"); shot += 0.02) {
      const picture = model({ ...TRY, shot }).drawing;
      const count = labelsOf(picture).find(({ key }) => key === "count");
      const forbidden = Object.values(FILM.at(shot).forbidden);
      const isBetween = forbidden.some((one) => one > 0.4 && one < 0.6);
      expect([shot, isBetween && (count?.strength ?? 0) > 0.2]).toEqual([shot, false]);
    }
  });

  it("are the same in each row of the table as its words say", () => {
    const uses: Readonly<Record<string, string>> = {
      ordinary: "any number of times",
      affine: "at most once",
      relevant: "at least once",
      linear: "exactly once",
      ordered: "exactly once, in order",
    };
    const names = Object.keys(uses);
    for (const [i, shot] of names.entries()) {
      for (const form of FORMS) {
        const picture = at(shot, form);
        const rows = labelsOf(picture)
          .filter((text) => names.includes(textIn(text)))
          .map((text) => {
            const y = middleOf(sidesOf(lettersOf(text)))[1];
            const beside = switchesIn(picture).filter((one) => Math.abs(one.y - y) < 4);
            const promise = labelsOf(picture).filter(
              (one) =>
                Object.values(uses).includes(textIn(one)) && Math.abs(one.at[1] - text.at[1]) < 7,
            );
            expect(beside.map(({ move }) => move)).toEqual([...MOVES]);
            expect(beside.every(({ filled, struck }) => filled !== struck)).toBe(true);
            const on = beside.filter(({ filled }) => filled).map(({ move }) => move);
            return [textIn(text), on.join(" "), promise.map(textIn).join(" ")];
          });
        expect([shot, rows]).toEqual([
          shot,
          SYSTEMS.slice(0, i + 1).map(({ name, allowed }) => [
            name,
            MOVES.filter((move) => allowed[move]).join(" "),
            uses[name],
          ]),
        ]);
      }
    }
  });
});

describe("the code with an if", () => {
  it("has two ways, and each way is the code of one function", () => {
    for (const form of FORMS) {
      const picture = at("one run", form);
      const shown = labelsOf(picture).filter((text) => textIn(text) === IF_CODE);
      expect(shown.length).toBe(1);
      const [yes, no] = /\? (.*) : (.*)$/.exec(IF_CODE)?.slice(1) ?? [];
      const seen = functionsIn(picture);
      expect(seen.map(readFunction)).toEqual([yes, no]);
      expect(seen.map(({ words }) => words)).toEqual([["if ok"], ["if not ok"]]);
      // The text has each name two times, and each way has it one time.
      expect([...IF_CODE.matchAll(/\ba\b/g)].length).toBe(2);
      expect([...IF_CODE.matchAll(/\bb\b/g)].length).toBe(2);
      for (const one of seen) {
        expect(one.places.map(({ letter }) => letter).toSorted()).toEqual(["a", "b"]);
      }
    }
  });
});

/** All that a person can set in the last step. */
const HANDS = SETTINGS.flatMap((allowed) =>
  SIZES.map((places) => ({
    cross: Number(allowed.cross),
    stop: Number(allowed.stop),
    fork: Number(allowed.fork),
    places,
  })),
);
type Hands = (typeof HANDS)[number];
const allowedBy = ({ cross, stop, fork }: Hands): Allowed => ({
  cross: cross === 1,
  stop: stop === 1,
  fork: fork === 1,
});

describe("the picture of the person", () => {
  it("shows all functions with this number of places, and the ones that stay are bright", () => {
    for (const set of HANDS) {
      const m = model({ ...TRY, ...set });
      const made = [...madeByRules(allowedBy(set))].filter((one) => one.length === set.places);
      for (const form of FORMS) {
        const picture = m[form];
        expect(settingIn(picture)).toEqual(allowedBy(set));
        const all = functionsIn(picture).map(readFunction);
        expect(new Set(all).size).toBe(2 ** set.places);
        const bright = brightIn(picture).map((code) => code.replaceAll(/[^ab]/g, ""));
        expect([set, bright.toSorted()]).toEqual([set, made.toSorted()]);
        expect(textOf(picture, "count")).toBe(`${made.length}`);
      }
    }
  });

  it("says below each function which moves it has", () => {
    for (const size of SIZES) {
      for (const form of FORMS) {
        expectMovesBelow(model({ ...TRY, places: size })[form]);
      }
    }
  });

  it("says the name of the setting, what it promises, and how many functions stay", () => {
    for (const set of HANDS) {
      const allowed = allowedBy(set);
      const named = SYSTEMS.find((one) =>
        MOVES.every((move) => one.allowed[move] === allowed[move]),
      );
      for (const form of FORMS) {
        const picture = model({ ...TRY, ...set })[form];
        expect(textOf(picture, "own system")).toBe(named?.name ?? "no common name");
        const promise = [0, 1].map((i) => textOf(picture, `own promise ${i}`));
        expect(promise.filter((one) => one !== undefined).join(", ")).toBe(
          `each name ${promiseOf(allowed)}`,
        );
      }
      const { caption } = scene.frame(scene.duration - 0.1, set);
      const left = [...madeByRules(allowed)].filter((one) => one.length === set.places).length;
      const all = 2 ** set.places;
      if (left > 0) {
        expect(caption).toBe(`${left} of ${all} functions ${left === 1 ? "stays" : "stay"}.`);
      } else if (set.places === 1) {
        // Two coins and one place: without a stop, one coin has no place.
        expect(allowed.stop).toBe(false);
        expect(caption).toBe("None: one coin has no place.");
      } else {
        // Three places and two coins: without a fork, one place stays empty.
        expect([set.places, allowed.fork]).toEqual([3, false]);
        expect(caption).toBe("None: one place has no coin.");
      }
    }
  });

  /** The one area at the middle of a place. */
  const areaAt = (picture: Picture, place: Place): Area | undefined => {
    const found = picture.areas.filter(({ corners }) => isIn(place, sidesOf(corners)));
    expect(found.length).toBeLessThanOrEqual(1);
    return found[0];
  };

  it("changes with a click on a switch and on a number of places", () => {
    for (const set of HANDS) {
      for (const form of FORMS) {
        const picture = model({ ...TRY, ...set })[form];
        const labels = labelsOf(picture);
        for (const move of MOVES) {
          const word = labels.find(({ key }) => key === `own ${move}`);
          const area = word && areaAt(picture, middleOf(sidesOf(lettersOf(word))));
          expect(area?.label).toBe(`${set[move] === 1 ? "Forbid" : "Allow"} the ${move}`);
          expect(area?.set).toEqual({ [move]: 1 - set[move] });
          expect(area?.pressed).toBeUndefined();
        }
        for (const size of SIZES) {
          const words = `${size} ${size === 1 ? "place" : "places"}`;
          const word = labels.find((text) => textIn(text) === words);
          const middle = word && middleOf(sidesOf(lettersOf(word)));
          const area = middle && areaAt(picture, middle);
          expect([area?.label, area?.set]).toEqual([words, { places: size }]);
          // The step starts with 2 places, so nobody has pressed them.
          expect(area?.pressed).toBe(set.places === size && size !== 2);
          const pill = picture.surfaces.find(
            ({ tone, outline }) =>
              (tone === "button" || tone === "chosen") && middle && isIn(middle, sidesOf(outline)),
          );
          expect(pill?.tone).toBe(set.places === size ? "chosen" : "button");
        }
        expect(picture.areas.every(({ tabStop }) => tabStop)).toBe(true);
      }
    }
  });

  it("is there only in the last step, and the answers only at the question", () => {
    for (const shot of FILM.names) {
      for (const form of FORMS) {
        const expected = shot === "ask" ? 3 : shot === "try" ? 6 : 0;
        expect([shot, at(shot, form).areas.length]).toEqual([shot, expected]);
      }
    }
  });
});

describe("the picture", () => {
  it("has one color for each name, and cream only for the number", () => {
    expect([tones.a, tones.b, tones.answer]).toEqual(["sym-1", "sym-2", "sym-3"]);
    for (const shot of FILM.names) {
      for (const form of FORMS) {
        const { surfaces, lines, ...rest } = at(shot, form);
        const cream = rest.labels.filter(({ parts }) =>
          parts.some(({ tone }) => tone === "answer"),
        );
        expect(cream.every(({ key }) => key === "count")).toBe(true);
        expect([...surfaces, ...lines].some(({ tone }) => tone === "answer")).toBe(false);
        // In code, each name has its color, and no other sign has one.
        for (const { parts } of rest.labels) {
          for (const { text, tone } of parts) {
            if (tone === "a" || tone === "b") {
              expect(text).toBe(tone);
            }
          }
        }
      }
    }
  });

  it("never gives the answer before the question ends", () => {
    for (const { caption, params: p } of PLAYED) {
      if (p.shot === shotOf("ask")) {
        expect(caption).toBe("And if we forbid only the stop?");
        for (const form of FORMS) {
          expect(labelsOf(model(p)[form]).some(({ key }) => /^(count|why)/.test(key))).toBe(false);
        }
      }
    }
  });

  it("stands on a finished picture when a person goes to a step", () => {
    const shots = scene.steps.map(({ still }) => atTime(still).shot);
    expect(shots.every(Number.isInteger)).toBe(true);
  });

  it("has nothing that comes or goes at once, as it plays", () => {
    const LONG = 4;
    for (const form of FORMS) {
      const pictureAt = (place: number) => model(atTime(place * LONG))[form];
      expect(jumpsOf(pictureAt, (scene.duration - 0.01) / LONG, "lines too")).toEqual([]);
    }
  });

  it("never lets a box flash", () => {
    for (const form of FORMS) {
      expect(
        flashesIn(
          PLAYED.map(({ params: p }) => model(p)[form]),
          5,
        ),
      ).toEqual([]);
    }
  });

  const expectInOrder = (p: MovesParams) => {
    const { drawing, tall } = model(p);
    expect(outsideOf(drawing, 800 / 9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
    for (const picture of [drawing, tall]) {
      expect(textsOnTexts(picture)).toEqual([]);
      expect(doubleKeys(picture)).toEqual([]);
      expect(notesOnPills(picture, ["answer", "size"])).toEqual([]);
    }
  };

  it("stays inside of its edges, and no text lies on another one", () => {
    for (const [i, { params: p }] of PLAYED.entries()) {
      if (i % 3 === 0) {
        expectInOrder(p);
      }
    }
    for (const set of HANDS) {
      expectInOrder({ ...TRY, ...set });
    }
  });

  it("has the texts below a function outside of all boxes, and the pills below the texts", () => {
    const pictures = [
      ...FILM.names.map((shot) => ({ ...TRY, shot: shotOf(shot) })),
      ...SIZES.map((places) => ({ ...TRY, places })),
    ];
    for (const p of pictures) {
      for (const form of FORMS) {
        const picture = model(p)[form];
        const boxes = picture.surfaces.filter(({ tone }) => tone === "function");
        const pills = picture.surfaces.filter(({ tone }) => tone === "button" || tone === "chosen");
        for (const text of labelsOf(picture)) {
          const [[left, top], [right, bottom]] = lettersOf(text);
          const middle: Place = [(left + right) / 2, (top + bottom) / 2];
          for (const { outline } of [...boxes, ...pills]) {
            const box = sidesOf(outline);
            const apart =
              left > box.right || right < box.left || top > box.bottom || bottom < box.top;
            const inside = isIn([left, top], box) && isIn([right, bottom], box);
            expect([p.shot, text.key, apart || (inside && isIn(middle, box))]).toEqual([
              p.shot,
              text.key,
              true,
            ]);
          }
        }
      }
    }
  });

  it("says the same words in both forms", () => {
    // On a phone, a note has two lines, and the order of the texts is the same.
    const wordsIn = (picture: Picture) =>
      labelsOf(picture)
        .filter(({ strength }) => strength > 0.99)
        .map(textIn)
        .join(" ");
    for (const shot of FILM.names) {
      expect(wordsIn(at(shot, "tall"))).toBe(wordsIn(at(shot)));
    }
  });
});

describe("the words", () => {
  const story: Readonly<Record<string, readonly (readonly [caption: string, shot: string])[]>> = {
    lines: [
      ["This function gets two coins.", "names"],
      ["A line goes from a name to its use.", "line of b"],
      ["The lines cross. No coin is lost.", "crossed"],
    ],
    moves: [
      ["This is the first move: a cross.", "cross"],
      ["Here, the line of b stops.", "stop"],
      ["Here, the line of a forks.", "fork"],
      ["Ordinary code may do all three.", "all three"],
    ],
    count: [
      ["4 functions can fill two places.", "four"],
      ["Forbid the fork, and 2 stay.", "no fork"],
      ["And if we forbid only the stop?", "ask"],
      ["Also 2. If a forks, b must stop.", "no stop"],
      ["Forbid all three, and 1 stays.", "no move"],
    ],
    systems: [
      ["A type system sets these switches.", "ordinary"],
      ["No fork: each name at most once.", "affine"],
      ["No stop: each name at least once.", "relevant"],
      ["No stop, no fork: exactly once.", "linear"],
      ["And no cross: also in order.", "ordered"],
    ],
    if: [
      ["This code has a and b two times.", "if"],
      ["Is it a fork? No: only one way runs.", "runs"],
      ["Each way uses each name once.", "one run"],
    ],
    try: [["4 of 4 functions stay.", "try"]],
  };

  it("tell the story, and each caption has its picture", () => {
    for (const { id } of scene.steps) {
      expect([id, captionsOf(scene, id)]).toEqual([id, story[id]?.map(([caption]) => caption)]);
    }
    const pairs = Object.values(story).flat();
    expect([...restsOf(scene)]).toEqual(pairs.map(([caption, shot]) => [caption, shotOf(shot)]));
  });

  it("take the answer that stands on the pill", () => {
    for (const form of FORMS) {
      const { areas } = at("ask", form);
      expect(areas.map(({ label, set }) => [label, set])).toEqual([
        ["3", { guess: 1 }],
        ["2", { guess: 2 }],
        ["1", { guess: 3 }],
      ]);
    }
  });

  it("answer the person", () => {
    const asks = PLAYED.filter(({ caption }) => caption === "And if we forbid only the stop?");
    const t = (asks.at(-1)?.t ?? 0) + 1;
    const after = [{}, { guess: 1 }, { guess: 2 }, { guess: 3 }];
    expect(after.map((set) => scene.frame(t, set).caption)).toEqual([
      "Also 2. If a forks, b must stop.",
      "No, 2. If a forks, b must stop.",
      "Right, 2. If a forks, b must stop.",
      "No, 2. If a forks, b must stop.",
    ]);
  });

  it("are true: with two places, a fork needs a stop", () => {
    const has = (code: string, name: Name) => code.split(name).length - 1;
    for (const code of madeByRules(settingOf(...MOVES))) {
      if (code.length === 2) {
        const [a, b] = [has(code, "a"), has(code, "b")];
        expect(a > 1 || b > 1).toBe(a === 0 || b === 0);
      }
    }
    // With three places, this is not so.
    expect(NOTES.three.join(" ")).toContain("[a, b, a]");
    const three = functionsOf(3).find((picks) => codeOf(picks) === "[a, b, a]") ?? [];
    expect([
      stays(settingOf("cross", "fork"), three),
      stays(settingOf("cross", "stop"), three),
    ]).toEqual([true, false]);
  });

  it("have each note at its caption", () => {
    const told = PLAYED.flatMap(({ caption, params: p }, i) => {
      const isAtRest = PLAYED[i + 1]?.params.shot === p.shot;
      const shown = Object.entries(FILM.at(p.shot).notes).flatMap(([id, k]) =>
        k === 1 ? [id] : [],
      );
      return isAtRest ? shown.map((id) => `${id}: ${caption}`) : [];
    });
    expect([...new Set(told)]).toEqual([
      "code: This function gets two coins.",
      "code: A line goes from a name to its use.",
      "place: The lines cross. No coin is lost.",
      "lost: Here, the line of b stops.",
      "copied: Here, the line of a forks.",
      "numbers: Ordinary code may do all three.",
      "safe: Forbid the fork, and 2 stay.",
      "three: Also 2. If a forks, b must stop.",
      "once: Forbid all three, and 1 stays.",
      "switches: A type system sets these switches.",
      "affine: No fork: each name at most once.",
      "relevant: No stop: each name at least once.",
      "linear: No stop, no fork: exactly once.",
      "settings: And no cross: also in order.",
      "ways: Each way uses each name once.",
    ]);
    const newest = (shot: string) => functionsIn(at(shot)).map(readFunction).at(-1);
    expect(NOTES.code[1]).toContain(newest("crossed"));
    expect(NOTES.lost[0]).toContain(`${newest("stop")}`);
    expect(NOTES.copied[1]).toContain(`${newest("fork")}`);
    expect([SWAP.length, NOTES.place[1].includes("two places")]).toEqual([2, true]);
    expect(NOTES.settings.join(" ")).toBe(
      `Three switches have ${SETTINGS.length} settings. The books give a name to these ${SYSTEMS.length}.`,
    );
  });
});
