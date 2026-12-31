import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Drawing, edgesOf, type Line, type Place, wordsOf } from "../../math/drawing";
import { expectClose, expectCloseVector } from "../../test/approx";
import { between } from "../../test/arbitraries";
import { outsideOf } from "../../test/picture";
import { type JoinParams, model, type Tone } from "./math";
import { NOTES } from "./math/story";
import { FLIGHTS, PILOTS } from "./math/tables";
import { scene } from "./scene";

/** The join, made in another way than the scene: each flight meets each pilot. */
const PAIRS = FLIGHTS.flatMap((flight) =>
  PILOTS.filter((pilot) => flight.id === pilot.id).map((pilot) => ({ pilot, flight })),
);
const flightsOf = (name: string): number => PAIRS.filter(({ pilot }) => pilot.name === name).length;
const saidOf = (names: readonly (string | number | undefined)[]): string => names.join(" ");
const PAIRS_IN_WORDS = PAIRS.map(({ pilot, flight }) =>
  saidOf([pilot.name, pilot.base, pilot.hours, pilot.id, flight.id, flight.code, flight.day]),
).sort();

const share = fc.oneof(fc.constantFrom(0, 1), between(0, 1));
const params: fc.Arbitrary<JoinParams> = fc
  .record({
    focus: fc.oneof(fc.constantFrom(0, 1, 2), between(0, 2)),
    large: share,
    equal: share,
    looked: fc.oneof(fc.nat(6), between(0, 6)),
    copied: share,
    note: fc.oneof(fc.nat(6), between(0, 6)),
    close: share,
    name: fc.oneof(fc.constantFrom(0, 1, 2), between(0, 2)),
    free: fc.nat(1),
    pick: fc.nat(6),
  })
  // A copy starts only when the line of its flight has come to the pilot. The steps of a
  // thousandth are for the soft end: a copy that is nearer to its end than this is at its end.
  .map((p) => ({
    ...p,
    copied: Math.round(p.copied * Math.floor(p.looked) * 1000) / 1000,
  }));

const DONE = { focus: 2, large: 0, equal: 0, looked: 6, copied: 6, free: 0, pick: 0 } as const;

const index = fc.nat(FLIGHTS.length - 1);

type Picture = Drawing<Tone>;
const formsOf = (p: JoinParams): readonly Picture[] => [model(p).drawing, model(p).tall];

const textOf = (picture: Picture, key: string): string | undefined =>
  [...picture.labels, ...(picture.moving?.labels ?? [])]
    .find((item) => item.key === key)
    ?.parts.map(({ text }) => text)
    .join("");

/** The words of a long row: the copy of a pilot, and the flight. */
const longRow = (picture: Picture, j: number): string =>
  saidOf([
    ...["name", "base", "hours", "id"].map((column) => textOf(picture, `copy-${j}-${column}`)),
    ...["id", "code", "day"].map((column) => textOf(picture, `flight-${j}-${column}`)),
  ]);

const rangeOf = (values: readonly number[]) => [Math.min(...values), Math.max(...values)] as const;

/** The sides of a surface. */
function boxOf(picture: Picture, key: string) {
  const outline = [...picture.surfaces, ...(picture.moving?.surfaces ?? [])].find(
    (surface) => surface.key === key,
  )?.outline;
  if (outline === undefined) {
    throw new Error(`The picture has no surface "${key}".`);
  }
  const [left, right] = rangeOf(outline.map(([x]) => x));
  const [top, bottom] = rangeOf(outline.map(([, y]) => y));
  return { left, right, top, bottom };
}

/** The row with this kind of key whose side is at the place, in the middle of its height. */
function rowAt(picture: Picture, kind: string, side: "left" | "right", place?: Place) {
  const [x, y] = place ?? [Number.NaN, Number.NaN];
  return picture.surfaces
    .filter(({ key }) => key.startsWith(`${kind}-`))
    .map(({ key }) => ({ key, box: boxOf(picture, key) }))
    .find(
      ({ box }) =>
        Math.abs(box[side] - x) < 1e-6 && Math.abs((box.top + box.bottom) / 2 - y) < 1e-6,
    )?.key;
}

const copiesIn = ({ surfaces }: Picture): string[] =>
  surfaces.map(({ key }) => key).filter((key) => key.startsWith("copy-"));

describe("the rows", () => {
  test.prop([params])("are the join, when all look-ups are done", (p) => {
    expect(model(p).rows).toHaveLength(PAIRS.length);
    for (const picture of formsOf({ ...p, ...DONE })) {
      const rows = FLIGHTS.map((_, j) => longRow(picture, j));
      expect(rows.sort()).toEqual(PAIRS_IN_WORDS);
    }
  });

  test.prop([params])("come one after the other, one for each flight", (p) => {
    for (const picture of formsOf(p)) {
      const copies = copiesIn(picture);
      expect(copies).toEqual(FLIGHTS.slice(0, Math.floor(p.copied)).map((_, j) => `copy-${j}`));
      for (const key of copies) {
        expect(PAIRS_IN_WORDS).toContain(longRow(picture, Number(key.slice(5))));
      }
    }
  });

  test.prop([params])("never have the pilot without a flight", (p) => {
    const alone = PILOTS.filter(({ name }) => flightsOf(name) === 0);
    expect(alone.length).toBeGreaterThan(0);
    for (const picture of formsOf(p)) {
      for (const { name } of alone) {
        const places = [...picture.labels, ...(picture.moving?.labels ?? [])]
          .filter(({ parts }) => parts.some(({ text }) => text === name))
          .map(({ key }) => key);
        // Only his row in the pilot table has his name.
        expect(places).toEqual([`pilot-${PILOTS.findIndex((pilot) => pilot.name === name)}-name`]);
      }
    }
  });
});

describe("a copy", () => {
  test.prop([params, index])("ends exactly beside its flight", (p, j) => {
    for (const picture of formsOf({ ...p, looked: 6, copied: j + 1 })) {
      const [copy, flight] = [boxOf(picture, `copy-${j}`), boxOf(picture, `flight-${j}`)];
      expectClose(copy.right, flight.left);
      expectClose(copy.top + 100, flight.top + 100);
      expectClose(copy.bottom + 100, flight.bottom + 100);
    }
  });

  test.prop([params, index])("does not jump at the end of its way", (p, j) => {
    const all = { ...p, looked: 6 };
    const before = formsOf({ ...all, copied: j + 1 - 1e-3 });
    formsOf({ ...all, copied: j + 1 }).forEach((picture, i) => {
      const [end, last] = [picture, before[i] ?? picture].map((form) => boxOf(form, `copy-${j}`));
      for (const side of ["left", "right", "top", "bottom"] as const) {
        expect(Math.abs((end?.[side] ?? 0) - (last?.[side] ?? 1))).toBeLessThan(0.01);
      }
      // Its words change from one list to the other list at this moment.
      const words = (form: Picture | undefined) =>
        [...(form?.labels ?? []), ...(form?.moving?.labels ?? [])].filter(({ key }) =>
          key.startsWith(`copy-${j}-`),
        );
      const [now, then] = [words(picture), words(before[i])];
      expect(then.map(({ key }) => key)).toEqual(now.map(({ key }) => key));
      now.forEach(({ at: [x, y], strength }, k) => {
        const other = then[k];
        expect(Math.hypot(x - (other?.at[0] ?? 0), y - (other?.at[1] ?? 0))).toBeLessThan(0.02);
        expect(other?.strength).toBe(strength);
      });
      const [lit, wasLit] = [picture, before[i]].map(
        (form) =>
          [...(form?.surfaces ?? []), ...(form?.moving?.surfaces ?? [])].find(
            ({ key }) => key === `copy-${j}`,
          )?.light,
      );
      expect(lit).toBe(wasLit);
    });
  });

  test.prop([params, index, between(0.001, 0.999)])(
    "comes out of the row of its pilot, and a word shows only outside of that row",
    (p, j, k) => {
      for (const picture of formsOf({ ...p, looked: 6, copied: j + k })) {
        const pilot = PILOTS.findIndex(({ id }) => id === FLIGHTS[j]?.id);
        const { right } = boxOf(picture, `pilot-${pilot}`);
        for (const { key, outline } of picture.moving?.surfaces ?? []) {
          expect(outline.length, key).toBeGreaterThan(2);
        }
        const surface = picture.moving?.surfaces.find(({ key }) => key === `copy-${j}`);
        for (const [x] of surface?.outline ?? []) {
          expect(x).toBeGreaterThan(right);
        }
        for (const text of picture.moving?.labels.filter(({ key }) => key.startsWith("copy-")) ??
          []) {
          expect(edgesOf(text)[0]).toBeGreaterThan(right);
        }
      }
    },
  );
});

describe("a line", () => {
  test.prop([params, index])("is between two equal ids", (p, j) => {
    for (const copied of [0, 6]) {
      for (const picture of formsOf({ ...p, looked: 6, copied })) {
        const line = picture.lines.find(
          ({ key }) => key === (copied > 0 ? `line-back-${j}` : `line-${j}`),
        );
        const from = rowAt(picture, "pilot", "right", line?.points[0]);
        const to = rowAt(picture, copied > 0 ? "copy" : "flight", "left", line?.points.at(-1));
        expect(to).toBe(`${copied > 0 ? "copy" : "flight"}-${j}`);
        const id = textOf(picture, `${from}-id`);
        expect(id).toBeDefined();
        expect(id).toBe(textOf(picture, `${to}-id`));
        expect(id).toBe(`${FLIGHTS[j]?.id}`);
      }
    }
  });

  test.prop([params])("never comes to the row of the pilot without a flight", (p) => {
    for (const picture of formsOf(p)) {
      for (const { key, points } of picture.lines.filter(({ key }) => key.startsWith("line-"))) {
        const row = rowAt(picture, "pilot", "right", points[0]);
        const name = row === undefined ? undefined : textOf(picture, `${row}-name`);
        expect(name === undefined || flightsOf(name) > 0, `${key} to ${name}`).toBe(true);
      }
    }
  });
});

describe("the two large numbers", () => {
  test.prop([params])("are the ids of the first flight and of its pilot, side by side", (p) => {
    const [first] = FLIGHTS;
    const pilot = PILOTS.find(({ id }) => id === first?.id);
    // The captions speak about the same flight.
    const said = model(p).first;
    expect(said).toMatchObject({ id: first?.id, pilot: pilot?.name, code: first?.code });
    expect(said.day).toMatch(new RegExp(`^${first?.day}[a-z]*day$`));
    for (const picture of formsOf({ ...p, large: 1, equal: 1 })) {
      expect(textOf(picture, "large-flight")).toBe(`${first?.id}`);
      expect(textOf(picture, "large-pilot")).toBe(`${pilot?.id}`);
      expect(textOf(picture, "large-pilot-name")).toBe(pilot?.name);
      expect(textOf(picture, "large-flight-name")).toBe(`${first?.code} ${first?.day}`);
      const [left, right] = [boxOf(picture, "large-pilot"), boxOf(picture, "large-flight")];
      expectClose(left.right + 100, right.left + 100);
      expectClose(left.top + 100, right.top + 100);
      expectClose(left.bottom + 100, right.bottom + 100);
      expectClose(left.right - left.left, right.right - right.left);
    }
  });
});

/** The pilots that a text names. */
const namedIn = (said: string): string[] =>
  PILOTS.map(({ name }) => name).filter((name) => said.includes(name));

/** Both forms of the picture for each of these notes, when all look-ups are done. */
const notesOf = (...notes: readonly number[]) =>
  notes.flatMap((note) =>
    formsOf({ ...DONE, note, close: 0, name: 0 }).map((picture) => [note, picture] as const),
  );

describe("the light", () => {
  /** The rows that are bright. Their words are dark, and the words of the other rows are light. */
  function brightIn(picture: Picture): string[] {
    for (const { key, light } of picture.surfaces) {
      const words = picture.labels.filter((text) => text.key.startsWith(`${key}-`));
      const tones = new Set(words.flatMap(({ parts }) => parts.map(({ tone }) => tone)));
      expect([...tones]).toEqual([light > 0.5 ? "dark" : "text"]);
    }
    return picture.surfaces.filter(({ light }) => light > 0.5).map(({ key }) => key);
  }

  test.prop([params, index])(
    "is only on the look-up of the flight that the person picked",
    (p, j) => {
      const { picked } = model({ ...p, ...DONE, pick: j + 1 });
      const flight = FLIGHTS[j];
      const pilot = PILOTS.findIndex(({ id }) => id === flight?.id);
      expect(picked).toMatchObject({
        code: flight?.code,
        id: flight?.id,
        pilot: PILOTS[pilot]?.name,
      });
      for (const picture of formsOf({ ...p, ...DONE, pick: j + 1 })) {
        expect(brightIn(picture).sort()).toEqual([`copy-${j}`, `flight-${j}`, `pilot-${pilot}`]);
        const bright = ({ key, tone }: Line<Tone>) =>
          key.startsWith("line-") && typeof tone === "object" && tone.k === 0;
        expect(picture.lines.filter(bright).map(({ key }) => key)).toEqual([`line-back-${j}`]);
      }
    },
  );

  test.prop([params, index])("goes with a click on a flight, and with a second click", (p, j) => {
    const area = model(p).drawing.areas[j];
    expect(area?.label).toContain(FLIGHTS[j]?.code);
    const next = { ...p, ...area?.set };
    expect(model(next).picked === null).toBe(area?.pressed);
    for (const picture of formsOf({ ...next, ...area?.set, pick: j + 1 })) {
      expect(picture.areas.filter(({ pressed }) => pressed).map(({ key }) => key)).toEqual([
        `row-${j}`,
      ]);
      expect(picture.areas[j]?.set).toEqual({ pick: 0 });
    }
  });

  test.prop([params, index])("comes to a pilot only with the line of a flight", (p, j) => {
    const pilot = PILOTS.findIndex(({ id }) => id === FLIGHTS[j]?.id);
    const isFirst = FLIGHTS.findIndex(({ id }) => id === FLIGHTS[j]?.id) === j;
    fc.pre(isFirst && j > 0);
    const at = { ...p, focus: 2, note: 0, pick: 0 };
    const lightAt = (looked: number, key: string) =>
      formsOf({ ...at, looked, copied: Math.min(p.copied, j) }).map(
        ({ surfaces }) => surfaces.find((surface) => surface.key === key)?.light,
      );
    // The flight is bright when its line starts, and the row of its pilot when the line comes to it.
    expect(lightAt(j, `flight-${j}`)).toEqual([0, 0]);
    expect(lightAt(j + 0.5, `flight-${j}`)).toEqual([1, 1]);
    expect(lightAt(j + 0.5, `pilot-${pilot}`)).toEqual([0, 0]);
    expect(lightAt(j + 1, `pilot-${pilot}`)).toEqual([1, 1]);
  });

  it("is on the pilots that a note names", () => {
    for (const [note, picture] of notesOf(NOTES.twoRows, NOTES.noRow)) {
      const bright = brightIn(picture).filter((key) => key.startsWith("pilot-"));
      expect(bright.map((key) => textOf(picture, `${key}-name`))).toEqual(
        namedIn(textOf(picture, `note-${note}`) ?? ""),
      );
    }
  });
});

describe("a note", () => {
  it("has the true numbers of flights and of rows", () => {
    const words = ["no", "one", "two", "three"];
    for (const [note, picture] of notesOf(...Object.values(NOTES))) {
      const said = textOf(picture, `note-${note}`) ?? "";
      const [name = "nobody"] = namedIn(said);
      const count = flightsOf(name);
      const plural = count < 2 ? "" : "s";
      expect(said).toContain(`${words[count]} flight${plural}: ${words[count]} row${plural}`);
    }
  });

  it("names the first pilot, all pilots with two rows, and all pilots without a row", () => {
    const named = notesOf(...Object.values(NOTES)).map(([note, picture]) => [
      note,
      namedIn(textOf(picture, `note-${note}`) ?? ""),
    ]);
    const pilotsWith = (count: number) =>
      PILOTS.filter(({ name }) => flightsOf(name) === count).map(({ name }) => name);
    const right: Record<number, readonly (string | undefined)[]> = {
      [NOTES.firstPilot]: [PAIRS[0]?.pilot.name],
      [NOTES.twoRows]: pilotsWith(2),
      [NOTES.noRow]: pilotsWith(0),
    };
    expect(named).toHaveLength(6);
    for (const [note, names] of named) {
      expect(names).toEqual(right[Number(note)]);
    }
  });
});

describe("the formula", () => {
  test.prop([params])("is the word and the condition of a join of the two tables", (p) => {
    for (const picture of formsOf({ ...p, ...DONE, close: 1, name: 1 })) {
      const { labels } = picture;
      const left = (key: string): number => {
        const label = labels.find((item) => item.key === key);
        return label === undefined ? Number.NaN : edgesOf(label)[0];
      };
      for (const line of [
        ["formula-pilot", "join", "flies"],
        ["condition-pilot", "condition-equal", "condition-flight"],
      ]) {
        const places = line.map(left);
        expect(places).toEqual([...places].sort((a, b) => a - b));
      }
      expect(["formula-pilot", "join", "flies"].map((key) => textOf(picture, key))).toEqual([
        "pilot",
        "join",
        "flies",
      ]);
      expect(textOf(picture, "condition-pilot")).toBe("pilot.id");
      expect(textOf(picture, "condition-equal")).toBe("=");
      expect(textOf(picture, "condition-flight")).toBe("flies.id");
    }
  });
});

describe("a click area", () => {
  test.prop([params])("lies exactly on the copy and the flight that it names", (p) => {
    for (const picture of formsOf({ ...p, ...DONE })) {
      expect(picture.areas).toHaveLength(FLIGHTS.length);
      picture.areas.forEach(({ label, corners }, j) => {
        expect(label).toContain(FLIGHTS[j]?.code);
        const [copy, flight] = [boxOf(picture, `copy-${j}`), boxOf(picture, `flight-${j}`)];
        const [left, right] = rangeOf(corners.map(([x]) => x));
        const [top, bottom] = rangeOf(corners.map(([, y]) => y));
        expectCloseVector(
          [left, right, top, bottom],
          [copy.left, flight.right, flight.top, flight.bottom],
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

  test.prop([params])("shows the same in both forms", (p) => {
    // The ways have other lengths in the tall form, so a part comes out of its row a little earlier
    // or later. At the start, in the middle and at the end of a way, both forms have the same parts.
    const half = (value: number): number => Math.round(value * 2) / 2;
    const at = { large: half(p.large), equal: half(p.equal), copied: half(p.copied) };
    const [wide, tall] = formsOf({ ...p, ...at }).map(({ surfaces, labels, areas, moving }) => ({
      surfaces: surfaces.map(({ key, light }) => [key, light]),
      moving: moving?.surfaces.map(({ key }) => key),
      // The names of the columns above the pilot table go away only in the wide form.
      labels: labels
        .filter(({ key }) => !/^pilot-[a-z]+$/.test(key))
        .map(({ key, parts, strength }) => [key, parts, strength]),
      areas: areas.map(({ label, pressed, set }) => [label, pressed, set]),
    }));
    expect(tall).toEqual(wide);
  });

  test.prop([params, params])("depends only on the parameters", (p, other) => {
    const [before] = [JSON.stringify(model(p))];
    model(other);
    expect(JSON.stringify(model({ ...p }))).toBe(before);
  });

  test.prop([params])("has one name for each part", (p) => {
    for (const { surfaces, lines, dots, labels, moving } of formsOf(p)) {
      const lists = [
        surfaces,
        lines,
        dots,
        labels,
        moving?.surfaces,
        moving?.lines,
        moving?.labels,
      ];
      for (const list of lists) {
        const keys = (list ?? []).map(({ key }) => key);
        expect(new Set(keys).size).toBe(keys.length);
      }
    }
  });

  test.prop([params])("has the color of the answer only on the number of rows", (p) => {
    for (const picture of formsOf({ ...p, close: 1 })) {
      const parts = {
        ...picture,
        areas: [],
        labels: picture.labels.filter(({ key }) => key !== "answer"),
      };
      expect(JSON.stringify(parts)).not.toContain('"answer"');
      expect(textOf(picture, "answer")).toBe(`${PAIRS.length}`);
    }
  });
});

describe("the steps", () => {
  // The scene for a person who changes nothing, ten times in each second.
  const moments = Array.from({ length: Math.floor(scene.duration * 10) }, (_, i) => {
    const { params: values, caption } = scene.frame(i / 10, {});
    return { t: i / 10, caption, picture: model(values as JoinParams).drawing };
  });

  it("copy a row only when the line of its flight is at the pilot", () => {
    for (const { t, picture } of moments) {
      const copies = [...picture.surfaces, ...(picture.moving?.surfaces ?? [])]
        .map(({ key }) => key)
        .filter((key) => key.startsWith("copy-"));
      for (const key of copies) {
        const { left } = boxOf(picture, key);
        const start = picture.lines.find((line) => line.key === key.replace("copy", "line-back"));
        const edge = boxOf(picture, "pilot-0").right;
        // At first, the end of the copy is still in the row of its pilot, and there is no line behind it.
        expect(Math.abs((start?.points[0]?.[0] ?? edge) - edge), `${key} at ${t} s`).toBeLessThan(
          1e-9,
        );
        expect(start !== undefined || left - edge < 1, `${key} at ${t} s`).toBe(true);
      }
    }
  });

  it("give one row more after each look-up, and the caption counts them", () => {
    const counts = moments.map(({ picture }) => copiesIn(picture).length);
    expect(counts.filter((count, i) => count !== counts[i - 1])).toEqual(
      Array.from({ length: PAIRS.length + 1 }, (_, i) => i),
    );
    for (const { caption, picture } of moments.filter((moment) => /\d rows/.test(moment.caption))) {
      expect(caption).toBe(`${FLIGHTS.length} flights give ${copiesIn(picture).length} rows.`);
    }
  });

  it("show the names of both tables when the person can pick a flight", () => {
    const step = scene.steps.find(({ id }) => id === "try");
    const { params: values, controls } = scene.frame(step?.still ?? 0, {});
    expect(controls).toEqual(["pick"]);
    for (const { labels } of formsOf(values as JoinParams)) {
      const names = labels.filter(({ style }) => style === "name");
      expect(names.map(wordsOf)).toEqual(["pilot", "flies"]);
      expect(names.map(({ strength }) => strength)).toEqual([1, 1]);
    }
  });

  it("have no formula at the place of the long caption, from the first moment of that caption on", () => {
    const start = scene.steps.find(({ id }) => id === "join")?.end ?? 0;
    const hasFormula = (t: number): boolean =>
      formsOf(scene.frame(t, {}).params as JoinParams).some(({ labels }) =>
        labels.some(({ key }) => key === "join"),
      );
    expect([start - 0.01, start, start + 0.01].map(hasFormula)).toEqual([true, false, false]);
  });
});
