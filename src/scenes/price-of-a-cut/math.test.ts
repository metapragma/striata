import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Drawing, edgesOf, inkOn, type Place, wordsOf } from "../../math/drawing";
import { expectCloseVector } from "../../test/approx";
import { between } from "../../test/arbitraries";
import { boxOf, doubleKeys, labelsOf, outsideOf, textOf } from "../../test/picture";
import { lightOf, model, type PriceParams, TEACHER_COUNT, type Tone } from "./math";
import { ALL_LESSONS, brokenIn, LESSONS, type Lesson, TEACHERS } from "./math/rules";
import { LIGHTS } from "./math/story";
import { scene } from "./scene";

/** The data of the scene, written one more time: base, teacher, trainee. */
const ROWS = ["Oslo Ada Finn", "Lima Bo Finn", "Lima Bo Gil", "Oslo Dara Gil"];
const ADDED = "Dara Finn";
const cellsOf = (row: string | undefined): readonly string[] => (row ?? "").split(" ");
const isUnique = (all: readonly string[]): boolean => new Set(all).size === all.length;
/** The rows of a table with only some of its columns, each of them one time. */
const only = (rows: readonly string[], ...columns: readonly number[]): readonly string[] => [
  ...new Set(rows.map((row) => columns.map((c) => cellsOf(row)[c]).join(" "))),
];

const START: PriceParams = {
  light: 0,
  link: 0,
  change: 0,
  split: 0,
  extra: 0,
  lines: 0,
  others: 0,
  compare: 0,
  pick: 0,
};
/** The two tables without the new lesson, with all look-ups. */
const TWO: PriceParams = { ...START, light: lightOf("end"), split: 3, lines: 1, others: 1 };
/** Both designs. */
const BOTH: PriceParams = {
  ...START,
  light: lightOf("both"),
  split: 3,
  extra: 1,
  lines: 1,
  compare: 1,
};

const share = fc.oneof(fc.constantFrom(0, 1), between(0, 1));
const upTo = (most: number) => fc.oneof(fc.nat(most), between(0, most));
const light = upTo(Object.keys(LIGHTS).length - 1);
/** The moments of the scene: the one table and its cut, the two tables, and both designs. */
const params: fc.Arbitrary<PriceParams> = fc.oneof(
  fc
    .record({ light, link: share, change: share, split: upTo(3) })
    .map((some) => ({ ...START, ...some, ...(some.split > 0 ? { link: 0, change: 0 } : {}) })),
  fc
    .record({ light, extra: share, lines: share, others: share, compare: share })
    .map((some) => ({ ...START, split: 3, ...some })),
  fc.nat(TEACHER_COUNT).map((pick) => ({ ...TWO, pick })),
);

type Picture = Drawing<Tone>;
const formsOf = (p: PriceParams): readonly Picture[] => [model(p).drawing, model(p).tall];
const has = (picture: Picture, key: string): boolean =>
  picture.surfaces.some((surface) => surface.key === key);
const BLOCKS = [[0], [1, 2], [3]];
/** The row of each base word in the one table. */
const LESSON_OF: Readonly<Record<string, number>> = Object.fromEntries(
  BLOCKS.flatMap((rows, i) => rows.map((j, k) => [`teacher-${i}-${k}-base`, j])),
);
/** The row of the one table with this number: its base, its teacher and its trainee. */
function rowIn(picture: Picture, j: number, start = ""): string {
  const i = BLOCKS.findIndex((rows) => rows.includes(j));
  const teacher = `${start}teacher-${i}-${BLOCKS[i]?.indexOf(j)}`;
  return [`${teacher}-base`, `${teacher}-teacher`, `${start}lesson-${j}-0-trainee`]
    .map((key) => textOf(picture, key))
    .join(" ");
}
const teachersIn = (picture: Picture): readonly string[] =>
  BLOCKS.map((_, i) =>
    ["base", "teacher"].map((column) => textOf(picture, `teacher-${i}-0-${column}`)).join(" "),
  );
const lessonsIn = (picture: Picture): readonly string[] =>
  [...ALL_LESSONS.keys()]
    .filter((j) => has(picture, `lesson-${j}-0`))
    .map((j) =>
      ["teacher", "trainee"].map((column) => textOf(picture, `lesson-${j}-0-${column}`)).join(" "),
    );
/** The surface with this side at a place, in the middle of its height. */
function rowAt(picture: Picture, side: "left" | "right", [x, y]: Place): string | undefined {
  return picture.surfaces
    .map(({ key }) => ({ key, box: boxOf(picture, key) }))
    .find(
      ({ box }) =>
        Math.abs(box[side] - x) < 1e-6 && Math.abs((box.top + box.bottom) / 2 - y) < 1e-6,
    )?.key;
}
/** The look-ups: what each line joins, and if the line is bright. */
const linesIn = (picture: Picture) =>
  picture.lines
    .filter(({ key }) => /^line-\d/.test(key))
    .map(({ points, tone }) => {
      const teacher = rowAt(picture, "right", points[0] ?? [0, 0]);
      const lesson = rowAt(picture, "left", points.at(-1) ?? [0, 0]);
      expect(textOf(picture, `${teacher}-teacher`)).toBe(textOf(picture, `${lesson}-teacher`));
      return {
        base: textOf(picture, `${teacher}-base`),
        teacher: textOf(picture, `${teacher}-teacher`),
        trainee: textOf(picture, `${lesson}-trainee`),
        isBright: typeof tone === "object" && tone.k > 0.5,
      };
    });
const brightIn = (picture: Picture, start: string): readonly string[] =>
  picture.surfaces
    .filter(({ key, light: own }) => key.startsWith(start) && own > 0.5)
    .map(({ key }) => key);

describe("the two rules", () => {
  const bases = fc.array(fc.constantFrom("Oslo", "Lima", "Kyiv"), { minLength: 3, maxLength: 3 });
  const lessons = fc.uniqueArray(
    fc.record({
      teacher: fc.constantFrom("Ada", "Bo", "Dara"),
      trainee: fc.constantFrom("Finn", "Gil", "Hal"),
    }) as fc.Arbitrary<Lesson>,
    { selector: ({ teacher, trainee }) => `${teacher} ${trainee}`, maxLength: 9 },
  );

  test.prop([bases, lessons])("find each trainee with two teachers at one base", (some, list) => {
    const teachers = TEACHERS.map((teacher, i) => ({ ...teacher, base: some[i] ?? "" }));
    const baseOf = ({ teacher }: Lesson) => teachers.find((t) => t.teacher === teacher)?.base;
    const pairs = list.flatMap((a, i) =>
      list
        .slice(i + 1)
        .flatMap((b, k) =>
          a.trainee === b.trainee && baseOf(a) === baseOf(b)
            ? [{ key: `${a.trainee} ${baseOf(a)}`, rows: [i, i + 1 + k] }]
            : [],
        ),
    );
    const broken = brokenIn(teachers, list);
    expect(broken.map(({ trainee, base }) => `${trainee} ${base}`).sort()).toEqual(
      [...new Set(pairs.map(({ key }) => key))].sort(),
    );
    for (const { trainee, base, rows } of broken) {
      const own = pairs.filter(({ key }) => key === `${trainee} ${base}`).flatMap((p) => p.rows);
      expect([...rows]).toEqual([...new Set(own)].sort((a, b) => a - b));
    }
  });

  it("hold in the table, and only the new lesson breaks the second one", () => {
    expect(brokenIn(TEACHERS, LESSONS)).toEqual([]);
    expect(brokenIn(TEACHERS, ALL_LESSONS)).toEqual([
      { trainee: "Finn", base: "Oslo", rows: [0, LESSONS.length] },
    ]);
  });

  it("can only be cut at the teacher, so no cut keeps the three columns of the second rule", () => {
    // Each way to cut the three columns in two parts with one common column, and the join after it.
    const joinAt = (common: number) => {
      const [a = 0, b = 0] = [0, 1, 2].filter((column) => column !== common);
      const [one, two] = [only(ROWS, common, a), only(ROWS, common, b)];
      return one.flatMap((left) =>
        two
          .filter((right) => cellsOf(left)[0] === cellsOf(right)[0])
          .map((right) => {
            const row = ["", "", ""];
            row[common] = cellsOf(left)[0] ?? "";
            row[a] = cellsOf(left)[1] ?? "";
            row[b] = cellsOf(right)[1] ?? "";
            return row.join(" ");
          }),
      );
    };
    expect([0, 1, 2].map((common) => joinAt(common).length > ROWS.length)).toEqual([
      true,
      false,
      true,
    ]);
    expect(joinAt(1).sort()).toEqual([...ROWS].sort());
  });
});

describe("the one table", () => {
  test.prop([light, share])("has the rows of the data at the start", (number, link) => {
    for (const picture of formsOf({ ...START, light: number, link })) {
      expect(ROWS.map((_, j) => rowIn(picture, j))).toEqual(ROWS);
    }
  });

  it("can have a teacher with two bases, and no key stands there twice", () => {
    for (const [picture, start] of [
      ...formsOf({ ...START, change: 1 }).map((all) => [all, ""] as const),
      ...formsOf(BOTH).map((all) => [all, "beside-"] as const),
    ]) {
      const rows = ROWS.map((_, j) => rowIn(picture, j, start));
      const changed = rows.filter((row, j) => row !== ROWS[j]);
      expect(changed).toEqual(["Kyiv Bo Gil"]);
      // The first rule is broken.
      expect(isUnique(only(rows, 0, 1).map((row) => cellsOf(row)[1] ?? ""))).toBe(false);
      // The keys of this table: a trainee and a base, or a trainee and a teacher.
      expect(isUnique(rows.map((row) => `${cellsOf(row)[2]} ${cellsOf(row)[0]}`))).toBe(true);
      expect(isUnique(rows.map((row) => `${cellsOf(row)[2]} ${cellsOf(row)[1]}`))).toBe(true);
    }
  });

  it("has a line between the two rows of the same teacher", () => {
    for (const picture of formsOf({ ...START, link: 1 })) {
      const points = picture.lines.find(({ key }) => key === "link")?.points ?? [];
      const ends = [points[0], points.at(-1)].map((at) => rowAt(picture, "right", at ?? [0, 0]));
      expect(ends).toEqual(["teacher-1-0", "teacher-1-1"]);
    }
  });
});

describe("the two tables", () => {
  test.prop([light, upTo(3)])("come from the rows, and both keep the teacher", (number, split) => {
    for (const picture of formsOf({ ...START, light: number, split })) {
      expect(teachersIn(picture)).toEqual(only(ROWS, 0, 1));
      for (const [j, row] of ROWS.entries()) {
        // The copy of the teacher is on its way, or it stands in the row. It is never at both places.
        const words = [`key-${j}-teacher`, `lesson-${j}-0-teacher`]
          .map((key) => textOf(picture, key))
          .filter((word) => word !== undefined);
        expect(words.length).toBeLessThanOrEqual(1);
        expect(split >= 3 ? words.length : 1).toBe(1);
        expect(words.every((word) => word === cellsOf(row)[1])).toBe(true);
      }
    }
  });

  it("take the new lesson, because no key stands there twice", () => {
    for (const picture of formsOf({ ...TWO, extra: 1 })) {
      const lessons = lessonsIn(picture);
      expect(lessons).toEqual([...only(ROWS, 1, 2), ADDED]);
      expect(isUnique(lessons)).toBe(true);
      expect(isUnique(teachersIn(picture).map((row) => cellsOf(row)[1] ?? ""))).toBe(true);
      // The join has the new lesson with its base, and the second rule is broken there.
      const lines = linesIn(picture);
      const join = lines.map(({ base, teacher, trainee }) => `${base} ${teacher} ${trainee}`);
      expect(join.sort()).toEqual([...ROWS, "Oslo Dara Finn"].sort());
      expect(isUnique(lines.map(({ trainee, base }) => `${trainee} ${base}`))).toBe(false);
    }
  });

  it("show the two teachers at one base, when the error is bright", () => {
    for (const picture of [
      ...formsOf({ ...TWO, light: lightOf("error"), extra: 1, others: 0 }),
      ...formsOf(BOTH),
    ]) {
      const bright = linesIn(picture).filter(({ isBright }) => isBright);
      expect(bright.map(({ base, trainee }) => `${base} ${trainee}`)).toEqual([
        "Oslo Finn",
        "Oslo Finn",
      ]);
      expect(brightIn(picture, "teacher-")).toEqual(["teacher-0-0", "teacher-2-0"]);
      expect(brightIn(picture, "lesson-")).toEqual(["lesson-0-0", "lesson-4-0"]);
    }
  });
});

describe("a pilot that the person moves", () => {
  const index = fc.integer({ min: 1, max: TEACHER_COUNT });

  test.prop([index])("has one new base, and the picture shows what this breaks", (pick) => {
    const { moved } = model({ ...TWO, pick });
    const { caption } = scene.frame(scene.duration - 1, { pick });
    for (const picture of formsOf({ ...TWO, pick })) {
      const before = only(ROWS, 0, 1);
      const after = teachersIn(picture);
      expect(after.filter((row, i) => row !== before[i])).toEqual([
        `${moved?.base} ${moved?.teacher}`,
      ]);
      expect(before[pick - 1]).not.toBe(after[pick - 1]);
      // The rows of the join in which a trainee has two teachers at one base.
      const lines = linesIn(picture);
      const isTwice = lines.map(
        ({ base, trainee }) =>
          lines.filter((other) => other.base === base && other.trainee === trainee).length > 1,
      );
      const names = [...new Set(lines.filter((_, i) => isTwice[i]).map(({ trainee }) => trainee))];
      expect(moved?.broken.map(({ trainee }) => trainee)).toEqual(names);
      lines.forEach(({ isBright, teacher }, i) => {
        expect(isBright).toBe(names.length > 0 ? isTwice[i] : teacher === moved?.teacher);
      });
      for (const name of ["Finn", "Gil"]) {
        expect(caption.includes(name), caption).toBe(names.includes(name));
      }
      expect(caption.includes(moved?.base ?? "?"), caption).toBe(true);
      expect(caption.includes("hold")).toBe(names.length === 0);
    }
  });

  it("can break the rule for no trainee, for one, and for both", () => {
    const counts = [1, 2, 3].map((pick) => model({ ...TWO, pick }).moved?.broken.length);
    expect(counts.sort()).toEqual([0, 1, 2]);
  });

  test.prop([params, index])("stands in the two tables, at each moment", (p, pick) => {
    expect(JSON.stringify(model({ ...p, pick }))).toBe(JSON.stringify(model({ ...TWO, pick })));
  });

  test.prop([params])("waits for a click only when the two tables are there alone", (p) => {
    const isFree = p.pick > 0 || (p.split === 3 && p.compare === 0 && p.extra === 0);
    for (const picture of formsOf(p)) {
      expect(picture.areas).toHaveLength(isFree ? TEACHER_COUNT : 0);
    }
  });

  test.prop([index])("has a click area on the row, and a second click gives it back", (pick) => {
    for (const picture of formsOf({ ...TWO, pick })) {
      expect(picture.areas).toHaveLength(TEACHER_COUNT);
      picture.areas.forEach(({ label, corners, pressed, set }, i) => {
        expect(label).toContain(cellsOf(only(ROWS, 1)[i])[0]);
        expect(pressed).toBe(i === pick - 1);
        expect(set).toEqual({ pick: i === pick - 1 ? 0 : i + 1 });
        const { left, right, top, bottom } = boxOf(picture, `teacher-${i}-0`);
        const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
        expectCloseVector(
          [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)],
          [left, right, top, bottom],
        );
      });
    }
  });
});

describe("the picture", () => {
  test.prop([params])("stays inside of its edges in both forms", (p) => {
    const { drawing, tall } = model(p);
    expect(outsideOf(drawing, 800 / 9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
  });

  // The copy of a teacher shows when it is out of its word. This is not the same moment in the two forms.
  test.prop([params])("shows the same in both forms", (p) => {
    const [wide, tall] = formsOf(p).map(({ surfaces, labels, areas }) => ({
      surfaces: surfaces.map(({ key, light: own, strength }) => [key, own, strength]),
      labels: labels.map(({ key, parts, strength }) => [key, parts, strength]),
      areas: areas.map(({ label, pressed, set }) => [label, pressed, set]),
    }));
    expect(tall).toEqual(wide);
  });

  test.prop([params])("has one name for each part, and never the color of an answer", (p) => {
    for (const picture of formsOf(p)) {
      expect(doubleKeys(picture)).toEqual([]);
      expect(JSON.stringify(picture)).not.toContain('"answer"');
    }
  });

  test.prop([params])("has dark words on a bright row, and light words on a quiet row", (p) => {
    for (const picture of formsOf(p)) {
      for (const { key, light: own } of picture.surfaces) {
        for (const { parts, key: word } of picture.labels.filter((text) =>
          text.key.startsWith(`${key}-`),
        )) {
          // The base can have a light of its own.
          const j = LESSON_OF[word.replace("beside-", "")];
          const cell = picture.surfaces.find((surface) => surface.key === `base-${j}`);
          expect(parts.map(({ tone }) => tone)).toEqual([inkOn(cell?.light ?? own)]);
        }
      }
    }
  });

  test.prop([between(0, 2)])("can have a bright base beside a quiet teacher", (way) => {
    // The light comes to the cells of the key, and goes from them.
    const number = lightOf("oneKey") - 1 + way;
    for (const picture of formsOf({ ...START, light: number })) {
      for (const j of ROWS.keys()) {
        const cell = picture.surfaces.find(({ key }) => key === `base-${j}`);
        const [base, teacher] = ["base", "teacher"].map((column) => {
          const key = Object.keys(LESSON_OF).find((word) => LESSON_OF[word] === j);
          const text = picture.labels.find((word) => word.key === key?.replace(/base$/, column));
          return text === undefined ? null : { tone: text.parts[0]?.tone, edges: edgesOf(text) };
        });
        if (cell === undefined) {
          // Without a cell of its own, the base has the light of its row.
          expect(base?.tone).toBe(teacher?.tone);
        } else {
          expect(base?.tone).toBe(inkOn(cell.light));
          const across = cell.outline.map(([x]) => x);
          const [left, right] = [Math.min(...across), Math.max(...across)];
          expect(base?.edges[0]).toBeGreaterThan(left);
          expect(base?.edges[1]).toBeLessThan(right);
          expect(teacher?.edges[0]).toBeGreaterThan(right);
        }
      }
    }
    if (Math.abs(way - 1) < 0.2) {
      expect(
        formsOf({ ...START, light: number }).map((all) => brightIn(all, "base-").length),
      ).toEqual([4, 4]);
    }
  });

  it("has a space between the two designs", () => {
    for (const picture of formsOf(BOTH)) {
      const sides = (is: (key: string) => boolean) => {
        const boxes = picture.surfaces
          .filter(({ key }) => is(key))
          .map(({ key }) => boxOf(picture, key));
        return {
          right: Math.max(...boxes.map(({ right }) => right)),
          bottom: Math.max(...boxes.map(({ bottom }) => bottom)),
          left: Math.min(...boxes.map(({ left }) => left)),
          top: Math.min(...boxes.map(({ top }) => top)),
        };
      };
      const one = sides((key) => key.startsWith("beside-"));
      const two = sides((key) => !key.startsWith("beside-"));
      expect(two.left - one.right > 10 || two.top - one.bottom > 10).toBe(true);
    }
  });

  test.prop([params, params])("depends only on the parameters", (p, other) => {
    const before = JSON.stringify(model(p));
    model(other);
    expect(JSON.stringify(model({ ...p }))).toBe(before);
  });
});

describe("the steps", () => {
  // The scene for a person who changes nothing, twenty times in each second.
  const RATE = 20;
  const moments = Array.from({ length: Math.floor(scene.duration * RATE) }, (_, i) => {
    const { params: values, caption } = scene.frame(i / RATE, {});
    const p = values as PriceParams;
    return { t: i / RATE, caption, p, forms: formsOf(p) };
  });
  const lastWith = (words: string) => {
    const found = moments.filter(({ caption }) => caption.includes(words)).at(-1);
    if (found === undefined) {
      throw new Error(`No caption has the words "${words}".`);
    }
    return { ...found, picture: found.forms[0] as Picture };
  };

  it("say what the picture shows", () => {
    // The two rules hold for the rows that are bright.
    const finn = lastWith("never both at one base").picture;
    expect(brightIn(finn, "lesson-").map((key) => textOf(finn, `${key}-trainee`))).toEqual([
      "Finn",
      "Finn",
    ]);
    expect(isUnique([0, 1].map((j) => cellsOf(rowIn(finn, j))[0] ?? ""))).toBe(true);
    expect(rowIn(lastWith("Now Bo has two bases").picture, 2)).toBe("Kyiv Bo Gil");
    // The change goes back before the cut.
    const last = moments.filter(({ p }) => p.split === 0 && p.link === 0 && p.light > 0).at(-1);
    const uncut = last?.forms[0] as Picture;
    expect(ROWS.map((_, j) => rowIn(uncut, j))).toEqual(ROWS);
    expect(teachersIn(lastWith("both parts keep").picture)).toEqual(only(ROWS, 0, 1));
    const comes = lastWith("Finn also learns from Dara").picture;
    expect(lessonsIn(comes).at(-1)).toBe(ADDED);
    expect(linesIn(lastWith("Each table alone").picture)).toEqual([]);
  });

  it("make the names of the columns bright that a rule or a key has", () => {
    const headsAt = (words: string) =>
      lastWith(words)
        .picture.labels.filter(
          ({ key, parts }) =>
            key.startsWith("head-") && typeof parts[0]?.tone === "object" && parts[0].tone.k > 0.5,
        )
        .map((name) => `${name.key.split("-")[1]} ${wordsOf(name)}`);
    expect(headsAt("a teacher has one base")).toEqual(["teacher base", "teacher teacher"]);
    expect(headsAt("Trainee and base are a key")).toEqual(["teacher base", "lesson trainee"]);
    expect(headsAt("no key checks rule one")).toEqual(["teacher base", "teacher teacher"]);
    // The cells of a key are bright, too. No two rows are equal in them.
    const { picture } = lastWith("Trainee and base are a key");
    expect(brightIn(picture, "teacher-")).toEqual([]);
    const cells = ROWS.map((_, j) => rowIn(picture, j));
    expect(brightIn(picture, "base-")).toEqual(cells.map((_, j) => `base-${j}`));
    expect(brightIn(picture, "lesson-")).toEqual(cells.map((_, j) => `lesson-${j}-0`));
    expect(isUnique(cells.map((row) => `${cellsOf(row)[2]} ${cellsOf(row)[0]}`))).toBe(true);
    // The teacher is a key only in the part with the bases.
    expect(headsAt("the teacher is a key")).toEqual(["teacher teacher"]);
    expect(headsAt("It needs all three columns")).toEqual([
      "teacher base",
      "teacher teacher",
      "lesson trainee",
    ]);
  });

  it("show each error in its design", () => {
    const isOne = (picture: Picture) => brightIn(picture, "beside-");
    const isTwo = (picture: Picture) => [
      ...brightIn(picture, "teacher-"),
      ...brightIn(picture, "lesson-"),
    ];
    const [one, two, both] = [
      "One table: Bo can have two bases",
      "Two tables: two teachers in Oslo",
      "Each design misses one error",
    ].map((words) => lastWith(words).picture) as [Picture, Picture, Picture];
    expect([isOne(one).length, isTwo(one).length]).toEqual([2, 0]);
    expect([isOne(two).length, isTwo(two).length]).toEqual([0, 4]);
    expect([isOne(both).length, isTwo(both).length]).toEqual([2, 4]);
    // The line between the two rows of the one table is bright together with them.
    const lineIn = (picture: Picture) => {
      const tone = picture.lines.find(({ key }) => key === "beside-link")?.tone;
      return typeof tone === "object" ? tone.k : Number.NaN;
    };
    expect([one, two, both].map(lineIn)).toEqual([1, 0, 1]);
    // The base of one teacher: two rows of the one table, and one row of the two tables.
    const once = lastWith("Bo's base stands once").picture;
    expect(isOne(once)).toHaveLength(2);
    expect(new Set(isTwo(once).map((key) => key.replace(/-\d$/, "")))).toEqual(
      new Set(["teacher-1"]),
    );
  });

  it("end with the two tables, without the wrong lesson", () => {
    const { picture } = lastWith("Click a pilot");
    expect(lessonsIn(picture)).toEqual(only(ROWS, 1, 2));
    expect(linesIn(picture)).toHaveLength(ROWS.length);
    expect(picture.surfaces.some(({ key }) => key.startsWith("beside-"))).toBe(false);
    expect(picture.areas).toHaveLength(TEACHER_COUNT);
  });

  it("never let a word jump, or change while a person sees it", () => {
    // The way of a word between two moments, in hundredths of the picture height.
    const far = 5;
    const jumps = moments.slice(1).flatMap(({ t, forms }, i) =>
      forms.flatMap((picture, form) => {
        const old = new Map(
          labelsOf(moments[i]?.forms[form] ?? picture)
            .filter(({ strength }) => strength > 0.2)
            .map((text) => [text.key, text]),
        );
        return labelsOf(picture)
          .filter(({ strength }) => strength > 0.2)
          .filter((text) => {
            const from = old.get(text.key);
            return (
              from !== undefined &&
              (wordsOf(from) !== wordsOf(text) ||
                Math.hypot(text.at[0] - from.at[0], text.at[1] - from.at[1]) > far)
            );
          })
          .map(({ key }) => `${key} at ${t}`);
      }),
    );
    expect(jumps).toEqual([]);
  });

  it("change only the light that comes next, so no other light shows on the way", () => {
    const numbers = moments.map(({ p }) => p.light);
    const stops = numbers.filter((n, i) => Number.isInteger(n) && n !== numbers[i - 1]);
    for (const [i, n] of stops.entries()) {
      expect(i === 0 || n - (stops[i - 1] ?? 0) === 1 || n === stops[i - 1]).toBe(true);
    }
  });
});
