import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Drawing, wordsOf } from "../../math/drawing";
import { expectClose } from "../../test/approx";
import {
  boxOf,
  doubleKeys,
  isIn,
  jumpsOf,
  labelsOf,
  outsideOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { model, type Tone, type WalkModel, type WalkParams } from "./math";
import { SHOT_NAMES, shotOf } from "./math/film";
import { turnsOfSort } from "./math/steps/sort";
import { FIRST_ORDER, FLIES, IDS, KEYS, SPEAKS } from "./math/tables";
import { RULE_IDS, readsOf, SET_IDS, walk } from "./math/walk";
import { scene } from "./scene";

const base: WalkParams = { shot: 0, guess: 0, rule: 0, set: 0 };
type Picture = Drawing<Tone>;
const formsAt = (shot: string | number, more: Partial<WalkParams> = {}): readonly Picture[] => {
  const number = typeof shot === "string" ? shotOf(shot) : shot;
  const { drawing, tall } = model({ ...base, ...more, shot: number });
  return [drawing, tall];
};

const [LEFT, RIGHT] = [SPEAKS.map(({ id }) => id), FLIES.map(({ id }) => id)];
/** All pairs of rows with equal ids, by their keys: each row with each row. */
const ALL = LEFT.flatMap((a, i) =>
  RIGHT.flatMap((b, j) => (a === b ? [`${KEYS.left[i]}, ${KEYS.right[j]}`] : [])),
);
const times = (list: readonly number[], id: number): number =>
  list.filter((own) => own === id).length;
const linesOf = ({ lines }: Picture): string[] => lines.map(({ key }) => key).toSorted();

/** The rows of the picture that are on the memory. The other rows must not touch it. */
function inMemory(picture: Picture): readonly string[] {
  const surfaces = picture.surfaces
    .filter(({ key }) => key.startsWith("memory"))
    .map(({ key }) => boxOf(picture, key));
  return [...KEYS.left, ...KEYS.right].filter((key) => {
    const { left, right, top, bottom } = boxOf(picture, key);
    const isOn = surfaces.some(
      (surface) => isIn([left, top], surface) && isIn([right, bottom], surface),
    );
    const touches = surfaces.some(
      (surface) =>
        top < surface.bottom &&
        surface.top < bottom &&
        left < surface.right &&
        surface.left < right,
    );
    expect(touches, key).toBe(isOn);
    return isOn;
  });
}
const idOf = (key: string): number =>
  IDS.left[KEYS.left.indexOf(key)] ?? IDS.right[KEYS.right.indexOf(key)] ?? 0;
const brightLines = ({ lines }: Picture): string[] =>
  lines.filter(({ tone }) => typeof tone === "object" && tone.k === 1).map(({ key }) => key);
const isLit = (picture: Picture, key: string): boolean =>
  (picture.surfaces.find((surface) => surface.key === key)?.light ?? 0) === 1;

/** All words of the picture whose key starts like this. */
const wordsAt = (picture: Picture, key: string): readonly string[] =>
  labelsOf(picture)
    .filter((text) => text.key.startsWith(key))
    .map(wordsOf);

/**
 * A merge join that reads its tables as streams, with a count of the readings. It has
 * nothing in common with the walk of the scene: it holds one row of the left table and
 * the last group of the right one.
 */
function joinStreams(left: readonly number[], right: readonly number[]) {
  const reads = { left: left.map(() => 0), right: right.map(() => 0) };
  const pairs: string[] = [];
  let next = 0;
  let group: number[] = [];
  const read = (j: number): void => {
    reads.right[j] = (reads.right[j] ?? 0) + 1;
  };
  if (right.length > 0) {
    read(0);
  }
  for (const [i, id] of left.entries()) {
    if (group.length === 0 && next >= right.length) {
      break;
    }
    reads.left[i] = (reads.left[i] ?? 0) + 1;
    if (right[group[0] ?? -1] !== id) {
      group = [];
      while (next < right.length && (right[next] ?? 0) <= id) {
        if (right[next] === id) {
          group.push(next);
        }
        next += 1;
        if (next < right.length) {
          read(next);
        }
      }
    }
    pairs.push(...group.map((j) => `${i} ${j}`));
  }
  return { reads: [...reads.left, ...reads.right], pairs };
}

const sorted = fc
  .array(fc.integer({ min: 1, max: 7 }), { maxLength: 9 })
  .map((list) => list.toSorted((a, b) => a - b));

describe("one walk", () => {
  test.prop([sorted, sorted])("finds all pairs and reads each row at most once", (left, right) => {
    const { reads, pairs } = joinStreams(left, right);
    expect(Math.max(0, ...reads)).toBeLessThanOrEqual(1);
    const whole = walk(left, right, "keep").pairs.map(([i, j]) => `${i} ${j}`);
    expect(pairs.toSorted()).toEqual(whole.toSorted());
    const own = readsOf(left, right);
    expect(Math.max(0, ...own.left, ...own.right)).toBeLessThanOrEqual(1);
    // Each row with a partner was in the memory.
    for (const [i, j] of walk(left, right, "keep").pairs) {
      expect([own.left[i], own.right[j]]).toEqual([1, 1]);
    }
  });

  it("reads each row of the two tables exactly once, and the picture says so", () => {
    const { reads, pairs } = joinStreams(LEFT, RIGHT);
    expect(reads).toEqual([...LEFT, ...RIGHT].map(() => 1));
    expect(pairs).toHaveLength(ALL.length);
    for (const name of ["one read", "price", "limits"]) {
      for (const picture of formsAt(name)) {
        expect(wordsAt(picture, "reads number"), name).toEqual([`${Math.max(...reads)}`]);
      }
    }
  });
});

describe("the sort", () => {
  it("takes one row of a table at a time and puts it at its place", () => {
    let before: { left: readonly number[]; right: readonly number[] } = FIRST_ORDER;
    for (const { order, moved } of turnsOfSort()) {
      for (const side of ["left", "right"] as const) {
        const own = moved.filter((key) => KEYS[side].includes(key));
        expect(own.length).toBeLessThanOrEqual(1);
        const rest = (rows: readonly number[]) =>
          rows.filter((row) => !own.includes(KEYS[side][row] ?? ""));
        expect(rest(order[side])).toEqual(rest(before[side]));
      }
      before = order;
    }
    expect(before.left.map((row) => LEFT[row])).toEqual(LEFT);
    expect(before.right.map((row) => RIGHT[row])).toEqual(RIGHT);
    expect(LEFT).toEqual(LEFT.toSorted((a, b) => a - b));
    expect(RIGHT).toEqual(RIGHT.toSorted((a, b) => a - b));
  });

  it("starts with the ids in another order", () => {
    for (const picture of formsAt("start")) {
      const heights = (side: "left" | "right"): readonly number[] =>
        KEYS[side]
          .map((key, i) => ({ id: IDS[side][i] ?? 0, top: boxOf(picture, key).top }))
          .toSorted((a, b) => a.top - b.top)
          .map(({ id }) => id);
      expect(heights("left")).not.toEqual(LEFT);
      expect(heights("right")).not.toEqual(RIGHT);
    }
  });
});

describe("the picture", () => {
  it("compares the two rows that are in the memory, and shows the right sign", () => {
    const stops = SHOT_NAMES.filter((name) => name.startsWith("stop "));
    expect(stops.length).toBeGreaterThan(5);
    for (const name of stops) {
      for (const picture of formsAt(name)) {
        const rows = inMemory(picture);
        expect(rows, name).toHaveLength(2);
        const [a, b] = rows.map((key) => Number(textOf(picture, `${key}-id`)));
        const sign = (a ?? 0) < (b ?? 0) ? ["<"] : (a ?? 0) > (b ?? 0) ? [">"] : [];
        expect(wordsAt(picture, "sign"), name).toEqual(sign);
        expect(rows.every((key) => isLit(picture, key))).toBe(true);
      }
    }
  });

  it("draws a bright line between the two rows in the memory when it says that they are a pair", () => {
    const pairs = SHOT_NAMES.filter((name) => name.startsWith("pair "));
    expect(pairs.length).toBeGreaterThan(3);
    for (const name of pairs) {
      const before = formsAt(shotOf(name) - 1);
      for (const [form, picture] of formsAt(name).entries()) {
        const own = inMemory(picture).join(", ");
        expect(brightLines(picture), name).toEqual([own]);
        expect(
          before[form]?.lines.map(({ key }) => key),
          name,
        ).not.toContain(own);
      }
    }
  });

  it("shows all later flights when it says why the smaller id can go", () => {
    for (const picture of formsAt("later")) {
      const [left = "", right = ""] = inMemory(picture);
      const from = KEYS.right.indexOf(right);
      const found = linesOf(picture).flatMap((key) => key.split(", "));
      const bright = [...KEYS.left, ...KEYS.right].filter((key) => isLit(picture, key));
      expect(bright.toSorted()).toEqual(
        [...new Set([left, ...KEYS.right.slice(from), ...found])].toSorted(),
      );
      expect(Math.min(...RIGHT.slice(from))).toBeGreaterThan(idOf(left));
    }
  });

  it("never loses a line on the way through the lists", () => {
    for (const [from, to] of [
      ["stop 1", "too late"],
      ["again", "rule"],
    ] as const) {
      for (let shot = shotOf(from) + 1; shot <= shotOf(to); shot++) {
        const [before, now] = [formsAt(shot - 1), formsAt(shot)];
        for (const [form, picture] of now.entries()) {
          const old = before[form] === undefined ? [] : linesOf(before[form]);
          expect(linesOf(picture), SHOT_NAMES[shot]).toEqual(expect.arrayContaining(old));
        }
      }
    }
  });

  it("keeps the whole group in the memory, and each row at the left meets it", () => {
    const [id] = LEFT.filter((own) => times(LEFT, own) > 1 && times(RIGHT, own) > 1);
    const rowsOf = (side: "left" | "right"): readonly string[] =>
      KEYS[side].filter((_, i) => IDS[side][i] === id);
    for (const [n, row] of rowsOf("left").entries()) {
      for (const picture of formsAt(`group ${n + 1}, lines`)) {
        expect(inMemory(picture)).toEqual([row, ...rowsOf("right")]);
        const own = linesOf(picture).filter((key) => key.startsWith(`${row},`));
        expect(own).toEqual(rowsOf("right").map((flight) => `${row}, ${flight}`));
      }
    }
    for (const picture of formsAt("block")) {
      const count = times(LEFT, id ?? 0) * times(RIGHT, id ?? 0);
      expect(wordsAt(picture, "group number")).toEqual([`${count}`]);
      expect(linesOf(picture)).toEqual(ALL.toSorted());
    }
  });

  it("goes back only one time: when the walk starts again to keep the group", () => {
    const names = SHOT_NAMES.slice(shotOf("stop 1"), shotOf("all pairs"));
    const tops = names.map((name) => {
      const [picture] = formsAt(name);
      return (["left", "right"] as const).map((side) =>
        picture === undefined ? 0 : boxOf(picture, KEYS[side][0] ?? "").top,
      );
    });
    const back = names.filter((_, n) =>
      tops[n]?.some((top, side) => top > (tops[n - 1]?.[side] ?? top) + 1e-9),
    );
    expect(back).toEqual(["again"]);
  });

  it("counts the pairs that it shows", () => {
    for (const [name, count] of [
      ["too late", ALL.length - 2],
      ["all pairs", ALL.length],
    ] as const) {
      for (const picture of formsAt(name)) {
        expect(picture.lines, name).toHaveLength(count);
        expect(wordsAt(picture, "pairs number"), name).toEqual([`${count}`]);
        expect(wordsAt(picture, "pairs word"), name).toEqual([`of ${ALL.length} pairs`]);
      }
    }
    // The second row at the left with the group's id is in the memory, and it has no line.
    for (const picture of formsAt("too late")) {
      const [late = ""] = inMemory(picture);
      expect(linesOf(picture).some((key) => key.startsWith(`${late},`))).toBe(false);
      expect(ALL.filter((key) => key.startsWith(`${late},`))).toHaveLength(2);
    }
  });

  it("draws only lines between equal ids", () => {
    for (const name of SHOT_NAMES) {
      for (const picture of formsAt(name)) {
        for (const key of linesOf(picture)) {
          expect(ALL, name).toContain(key);
        }
      }
    }
  });

  it("has all rows in each shot, and rows with one id lie on each other at the end", () => {
    for (const [n, name] of SHOT_NAMES.entries()) {
      for (const picture of formsAt(name)) {
        const rows = picture.surfaces
          .map(({ key }) => key)
          .filter((key) => /^(language|flight) /.test(key));
        expect(rows.toSorted(), name).toEqual([...KEYS.left, ...KEYS.right].toSorted());
        const places = rows.map((key) => {
          const { left, top } = boxOf(picture, key);
          return `${left.toFixed(3)} ${top.toFixed(3)}`;
        });
        const ids = new Set(LEFT).size + new Set(RIGHT).size;
        expect(new Set(places).size, name).toBe(n < shotOf("only ids") ? rows.length : ids);
      }
    }
  });

  it("shows each id one time in each table when it takes each id only one time", () => {
    for (const name of SHOT_NAMES.slice(shotOf("only ids"))) {
      for (const picture of formsAt(name)) {
        for (const side of ["left", "right"] as const) {
          const words = labelsOf(picture)
            .filter(({ key }) => KEYS[side].some((row) => key.startsWith(`${row}-`)))
            .map(wordsOf);
          expect(words, name).toEqual([...new Set(IDS[side])].map(String));
        }
      }
    }
  });

  it("shows the pairs that each rule loses", () => {
    /** The pairs that a walk finds for one id, from the count of its rows on both sides. */
    const found = {
      right: (_: number, n: number) => n,
      left: (m: number, _: number) => m,
      both: (m: number, n: number) => Math.min(m, n),
      keep: (m: number, n: number) => m * n,
    };
    const both = [...new Set(LEFT)].filter((id) => RIGHT.includes(id));
    for (const [i, rule] of RULE_IDS.entries()) {
      const all = both.map((id) => found[rule](times(LEFT, id), times(RIGHT, id)));
      const lost = ALL.length - all.reduce((sum, own) => sum + own, 0);
      for (const picture of formsAt("rule", { rule: i + 1 })) {
        expect(linesOf(picture)).toEqual(ALL.toSorted());
        // A bright line is a pair that the walk finds, and a row without such a line is quiet.
        const bright = brightLines(picture);
        expect(bright, rule).toHaveLength(ALL.length - lost);
        const ends = new Set(bright.flatMap((line) => line.split(", ")));
        const lit = [...KEYS.left, ...KEYS.right].filter((key) => isLit(picture, key));
        expect(lit.toSorted(), rule).toEqual([...ends].toSorted());
        expect(wordsAt(picture, "lost number"), rule).toEqual([`${lost}`]);
        const pressed = picture.areas.filter((area) => area.pressed).map(({ set }) => set);
        expect(pressed).toEqual([{ rule: i + 1 }]);
      }
    }
  });

  it("writes the ids of each operator, at the height of their rows", () => {
    const [a, b] = [new Set(LEFT), new Set(RIGHT)];
    const sets = {
      union: [...new Set([...a, ...b])],
      intersection: [...a].filter((id) => b.has(id)),
      difference: [...a].filter((id) => !b.has(id)),
    };
    for (const [i, set] of SET_IDS.entries()) {
      for (const picture of formsAt("set", { set: i + 1 })) {
        const ids = sets[set].toSorted((one, other) => one - other);
        expect(wordsAt(picture, "writes"), set).toEqual(ids.map(String));
        expect(wordsAt(picture, "ids number"), set).toEqual([`${ids.length}`]);
        for (const key of [...KEYS.left, ...KEYS.right]) {
          const id = idOf(key);
          const { top, bottom } = boxOf(picture, key);
          expect(isLit(picture, key), key).toBe(ids.includes(id));
          const text = picture.labels.find((label) => label.key === `writes ${id}`);
          if (text !== undefined) {
            expect(text.at[1]).toBeGreaterThan(top);
            expect(text.at[1]).toBeLessThan(bottom);
          }
        }
      }
    }
  });

  it("writes the ids of the union one after the other, up to the end of both lists", () => {
    const all = [...new Set([...LEFT, ...RIGHT])].toSorted((a, b) => a - b);
    const names = [...all.slice(1).map((_, n) => `union ${n + 1}`), "union"];
    expect(SHOT_NAMES.filter((name) => name.startsWith("union"))).toEqual(names);
    for (const [n, name] of names.entries()) {
      for (const picture of formsAt(name)) {
        const written = all.slice(0, n + 1);
        expect(wordsAt(picture, "writes"), name).toEqual(written.map(String));
        const bright = [...KEYS.left, ...KEYS.right].filter((key) => isLit(picture, key));
        expect(new Set(bright.map(idOf)), name).toEqual(new Set(written));
      }
    }
  });

  it("starts the choice with a rule that loses pairs, and one choice loses none", () => {
    const { rule } = model({ ...base, shot: shotOf("rule") });
    expect(rule.lost).toBeGreaterThan(0);
    const lost = RULE_IDS.map(
      (_, i) => model({ ...base, shot: shotOf("rule"), rule: i + 1 }).rule.lost,
    );
    expect(lost.filter((count) => count === 0)).toHaveLength(1);
  });

  it("lets each part come and go softly", () => {
    for (const form of ["drawing", "tall"] as const) {
      const jumps = jumpsOf((shot) => model({ ...base, shot })[form], SHOT_NAMES.length - 1);
      // A row that starts its way over the others gets its dark edge at once.
      expect(
        jumps.filter((jump) => !jump.startsWith("surface rim")),
        form,
      ).toEqual([]);
    }
  });

  it("offers a choice only when it shows it", () => {
    for (const name of SHOT_NAMES) {
      for (const { areas } of formsAt(name)) {
        const count = name === "rule" ? RULE_IDS.length : name === "set" ? SET_IDS.length : 0;
        expect(areas, name).toHaveLength(count);
      }
    }
  });

  it("stays in the picture, has no key two times, and has no text on another text", () => {
    const steps = (SHOT_NAMES.length - 1) * 8;
    for (let i = 0; i <= steps; i++) {
      const name = `${SHOT_NAMES[Math.floor(i / 8)]} + ${(i % 8) / 8}`;
      const [wide, tall] = formsAt(i / 8);
      for (const [picture, right] of [
        [wide, 88.9],
        [tall, 40],
      ] as const) {
        if (picture !== undefined) {
          expect(outsideOf(picture, right), name).toEqual([]);
          expect(doubleKeys(picture), name).toEqual([]);
          expect(textsOnTexts(picture), name).toEqual([]);
        }
      }
    }
  });
});

describe("the captions", () => {
  const moments = Array.from({ length: Math.ceil(scene.duration * 5) }, (_, i) => i / 5);

  /** For each sentence: the pictures from its first moment to its last one. */
  const said = new Map<string, WalkModel[]>();
  for (const t of moments) {
    const { caption, params } = scene.frame(t, {});
    said.set(caption, [...(said.get(caption) ?? []), model(params as WalkParams)]);
  }
  const at = (caption: string, when: "first" | "last"): readonly Picture[] => {
    const shown = said.get(caption)?.at(when === "first" ? 0 : -1);
    expect(shown, caption).toBeDefined();
    return shown === undefined ? [] : [shown.drawing, shown.tall];
  };
  const signIn = (picture: Picture): string => wordsAt(picture, "sign").join();

  it("compare the two ids that are in the memory at that moment", () => {
    const compares = [...said.keys()].filter((caption) => caption.includes("smaller than"));
    expect(compares).toEqual(["Now 10 is smaller than 20.", "Now 30 is smaller than 40."]);
    for (const caption of compares) {
      for (const picture of at(caption, "last")) {
        const ids = inMemory(picture).map(idOf);
        expect([caption.match(/\d+/g), signIn(picture)]).toEqual([ids.map(String), "<"]);
      }
    }
    for (const picture of at("Now the right side is smaller.", "first")) {
      expect(signIn(picture)).toBe(">");
    }
  });

  it("speak about the rule of the smaller id only while a smaller id moves on", () => {
    const shown = (said.get("The smaller id always moves on.") ?? []).map(({ drawing }) => drawing);
    const [first, last] = [shown[0], shown.at(-1)];
    expect(first === undefined ? "" : signIn(first)).toBe("<");
    const tops = [first, last].map((picture) =>
      (["left", "right"] as const).map((side) =>
        picture === undefined ? 0 : boxOf(picture, KEYS[side][0] ?? "").top,
      ),
    );
    // The left list goes up, and the right list stays.
    expect(tops[1]?.[0]).toBeLessThan((tops[0]?.[0] ?? 0) - 1);
    expectClose(tops[1]?.[1] ?? 0, tops[0]?.[1] ?? 1);
  });

  it("call two rows a pair when there is a line between them", () => {
    for (const caption of [
      "Equal ids: this is a pair.",
      "The next flight is a pair too.",
      "50 and 50 are a pair.",
      "50 is there 2 times on each side.",
    ]) {
      for (const picture of at(caption, "last")) {
        expect(brightLines(picture), caption).toEqual([inMemory(picture).join(", ")]);
      }
    }
    // After "20 and 20 are a pair.", the right side has moved on. The line stays with its rows.
    for (const picture of at("20 and 20 are a pair.", "last")) {
      const ids = linesOf(picture).map((key) => key.split(", ").map(idOf));
      expect(ids).toContainEqual([20, 20]);
    }
    expect([times(LEFT, 50), times(RIGHT, 50)]).toEqual([2, 2]);
  });

  it("say that a row has no partner when it has gone by without a line", () => {
    for (const [caption, id] of [
      ["30 leaves without a partner.", 30],
      ["So 40 has no partner either.", 40],
    ] as const) {
      const key = [...KEYS.left, ...KEYS.right].find((row) => idOf(row) === id) ?? "";
      for (const picture of at(caption, "last")) {
        expect(inMemory(picture)).not.toContain(key);
        expect(boxOf(picture, key).bottom).toBeLessThan(boxOf(picture, "memory").top);
        expect(ALL.some((line) => line.split(", ").includes(key))).toBe(false);
      }
    }
  });

  it("count what the picture shows", () => {
    for (const picture of at("The next 50 comes too late.", "last")) {
      expect(inMemory(picture).map(idOf)).toEqual([50]);
      expect(KEYS.left).toContain(inMemory(picture)[0]);
    }
    for (const picture of at("The walk loses 2 pairs.", "last")) {
      expect(ALL.length - picture.lines.length).toBe(2);
    }
    for (const picture of at("Keep them: another 50 may come.", "last")) {
      expect(inMemory(picture).map(idOf)).toEqual([50, 50, 50]);
    }
    for (const picture of at("Each 50 at the left meets them all.", "last")) {
      const ids = linesOf(picture).filter((key) => key.split(", ").map(idOf).includes(50));
      expect(ids).toHaveLength(4);
    }
    for (const picture of at("2 times 2 rows give 4 pairs.", "last")) {
      expect(wordsAt(picture, "group number")).toEqual(["4"]);
    }
    for (const picture of at(`One walk found all ${ALL.length} pairs.`, "last")) {
      expect(picture.lines).toHaveLength(ALL.length);
    }
    for (const picture of at("Then all flights with 50 are gone.", "last")) {
      const top = boxOf(picture, "memory").top;
      for (const key of KEYS.right.filter((one) => idOf(one) === 50)) {
        expect(boxOf(picture, key).bottom).toBeLessThan(top);
      }
    }
    for (const picture of at("Then the walk loses 3 pairs.", "last")) {
      expect(linesOf(picture)).toHaveLength(ALL.length);
      expect(brightLines(picture)).toHaveLength(ALL.length - 3);
    }
  });

  it("keep the rule of the person until its picture is away", () => {
    const end = scene.steps.find((one) => one.id === "rules")?.end ?? 0;
    const numbers = [-0.01, 0.01].map((t) => {
      const { params } = scene.frame(end + t, { rule: 1 });
      return wordsAt(model(params as WalkParams).drawing, "lost number");
    });
    expect(numbers).toEqual([["2"], ["2"]]);
  });

  it("answer what the person said", () => {
    const asked = moments
      .map((t) => scene.frame(t, {}).question)
      .find((question) => question?.key === "guess");
    const replies = [0, 1, 2, 3].map(
      (guess) => scene.frame(asked?.resumeAt ?? 0, guess === 0 ? {} : { guess }).caption,
    );
    expect(replies).toEqual([
      "The left side moves on.",
      "Yes, the left side moves on.",
      "No, the left side moves on.",
      "No, the left side moves on.",
    ]);
  });

  it("name what each choice of the person does", () => {
    const step = (id: string): number => (scene.steps.find((one) => one.id === id)?.end ?? 0) - 0.1;
    const say = (id: string, overrides: Record<string, number>): string =>
      scene.frame(step(id), overrides).caption;
    expect([0, 1, 2, 3, 4].map((rule) => say("rules", rule === 0 ? {} : { rule }))).toEqual([
      "Which rule loses no pair?",
      "Right moves on: 2 pairs lost.",
      "Left moves on: 3 pairs lost.",
      "Both move on: 3 pairs lost.",
      "Keep the group: 0 pairs lost.",
    ]);
    expect([0, 1, 2, 3].map((set) => say("sets", set === 0 ? {} : { set }))).toEqual([
      "Choose what the walk writes.",
      "Union: all 6 ids.",
      "On both sides: 3 ids.",
      "Only at the left: 2 ids.",
    ]);
  });
});
