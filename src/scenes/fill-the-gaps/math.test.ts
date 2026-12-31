import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { CAPTION, type Drawing, edgesOf, type Place, typeset, wordsOf } from "../../math/drawing";
import { areasOnAreas, boundsOf } from "../../test/area";
import { captionsOf, restsOf } from "../../test/film";
import {
  doubleKeys,
  isIn,
  jumpsOf,
  labelsOf,
  lettersOf,
  notesOnPills,
  outsideOf,
  textsOnTexts,
} from "../../test/picture";
import { type GapsParams, model, type Tone } from "./math";
import { ANSWERS } from "./math/draw";
import { FILM, shotOf } from "./math/film";
import { type Form, TALL, WIDE } from "./math/form";
import {
  type Both,
  CLOSED,
  FIRST,
  fill,
  joinedType,
  type RecordType,
  ROWS,
  type Row,
  SIDES,
  type Side,
  textOf,
} from "./math/program";
import { scene } from "./scene";
import { tones } from "./symbols";

/**
 * A second way, without a rule for types: a list of records. Each of the three names is absent, an int or a
 * text. A type is the set of the records that it takes. Two types can be equal if some record is in both sets.
 * The name `size` stands for all names that no type names.
 */
const KINDS = ["absent", "int", "text"] as const;
type Kind = (typeof KINDS)[number];
const NAMES = ["id", "size", "city"] as const;
type Name = (typeof NAMES)[number];
type Record1 = Readonly<Record<Name, Kind>>;
const RECORDS: readonly Record1[] = KINDS.flatMap((id) =>
  KINDS.flatMap((size) => KINDS.map((city) => ({ id, size, city }))),
);
/** A type from its text, for example `{ id: int, ...R }`. */
function takes(text: string): (record: Record1) => boolean {
  const parts = text
    .replace(/[{}]/g, "")
    .split(",")
    .map((part) => part.trim());
  const named = new Map(
    parts.filter((part) => part.includes(":")).map((part) => part.split(": ") as [Name, Kind]),
  );
  const isOpen = parts.some((part) => part.startsWith("..."));
  return (record) =>
    NAMES.every((name) => {
      const wanted = named.get(name);
      return wanted === undefined ? isOpen || record[name] === "absent" : record[name] === wanted;
    });
}
/** What the records of a set have at a name: one kind, or "many". */
function kindOf(records: readonly Record1[], name: Name): string {
  const kinds = new Set(records.map((record) => record[name]));
  return kinds.size === 1 ? ([...kinds][0] ?? "") : kinds.size === 0 ? "none" : "many";
}

const BOOLEANS = [false, true] as const;
const TYPES: readonly RecordType[] = BOOLEANS.flatMap((id) =>
  BOOLEANS.flatMap((city) => BOOLEANS.map((rest): RecordType => ({ id, city, rest }))),
);
const PAIRS: readonly Both<RecordType>[] = TYPES.flatMap((left) =>
  TYPES.map((right) => ({ left, right })),
);
const setsOf = ({ left, right }: Both<RecordType>) => {
  const sets = {
    left: RECORDS.filter(takes(textOf(left, "R"))),
    right: RECORDS.filter(takes(textOf(right, "S"))),
  };
  return { ...sets, both: sets.left.filter((record) => sets.right.includes(record)) };
};
const nameIn = (row: Row): Name => (row === "others" ? "size" : row);

describe("the rule for the rests", () => {
  it("finds an equal type exactly if some record is in both types", () => {
    for (const types of PAIRS) {
      const { left, right, both } = setsOf(types);
      const { clashes, isOpen, entries } = fill(types);
      const name = JSON.stringify(types);
      expect(clashes.length === 0, name).toBe(both.length > 0);
      // A row is an error if no record of the one type has there what a record of the other type has.
      const apart = ROWS.filter((row) => {
        const [one, two] = [left, right].map((set) => new Set(set.map((r) => r[nameIn(row)])));
        return ![...(one ?? [])].some((kind) => two?.has(kind));
      });
      expect(clashes, name).toEqual(apart);
      if (both.length > 0) {
        expect(isOpen, name).toBe(kindOf(both, "size") === "many");
        // The one type takes the records that are in both types, no more and no less.
        const one = RECORDS.filter(takes(textOf(joinedType(types), "T")));
        expect(one, name).toEqual(both);
        for (const side of SIDES) {
          for (const row of ROWS) {
            const kind = kindOf(both, nameIn(row));
            const isNamed = row !== "others" && types[side][row];
            const isAlone = row !== "others" && types.left[row] !== types.right[row];
            expect(entries[side][row], `${name} ${side} ${row}`).toBe(
              isNamed ? "own" : isAlone ? "given" : kind === "many" ? "shared" : "absent",
            );
          }
        }
      }
    }
  });

  it("has the counts of the research file", () => {
    const counts = (pairs: readonly Both<RecordType>[]) =>
      [2, 1, 0].map((rests) => {
        const some = pairs.filter(
          ({ left, right }) => [left, right].filter(({ rest }) => rest).length === rests,
        );
        const equal = some.filter((types) => fill(types).clashes.length === 0).length;
        return [some.length, equal, some.length - equal];
      });
    expect(counts(PAIRS)).toEqual([
      [16, 16, 0],
      [32, 18, 14],
      [16, 4, 12],
    ]);
    expect(counts(CHOICES.map(({ types }) => types))).toEqual([
      [4, 4, 0],
      [8, 4, 4],
      [4, 1, 3],
    ]);
    const { left, right, both } = setsOf(FIRST);
    expect([RECORDS, left, right, both].map(({ length }) => length)).toEqual([27, 9, 9, 3]);
  });
});

type Picture = Drawing<Tone>;
const middleOf = ({ column: { left, right } }: Form): number => (left + right) / 2;
const NOTHING: GapsParams = {
  shot: 0,
  guess: 0,
  leftCity: 0,
  leftRest: 0,
  rightId: 0,
  rightRest: 1,
};
const SHOTS: readonly GapsParams[] = FILM.names.map((_, shot) => ({ ...NOTHING, shot }));
interface Choice {
  readonly p: GapsParams;
  readonly types: Both<RecordType>;
}
const BITS = [0, 1] as const;
const CHOICES: readonly Choice[] = BITS.flatMap((leftCity) =>
  BITS.flatMap((leftRest) =>
    BITS.flatMap((rightId) =>
      BITS.map((rightRest): Choice => {
        const own = { leftCity, leftRest, rightId, rightRest };
        return {
          p: { ...NOTHING, shot: shotOf("try"), ...own },
          types: {
            left: { id: true, city: leftCity === 1, rest: leftRest === 1 },
            right: { id: rightId === 1, city: true, rest: rightRest === 1 },
          },
        };
      }),
    ),
  ),
);
const FORMS = [
  { form: "wide", size: WIDE, right: 88.9 },
  { form: "phone", size: TALL, right: 40 },
] as const;
const picturesOf = (p: GapsParams) => {
  const { drawing, tall } = model(p);
  return FORMS.map((form) => ({ ...form, picture: form.form === "wide" ? drawing : tall }));
};
/** The pictures at rest. Many tests look at them, so each one is drawn one time. */
const known = new Map(
  [...SHOTS, ...CHOICES.map(({ p }) => p)].map((p) => [p, picturesOf(p)] as const),
);
const formsOf = (p: GapsParams) => known.get(p) ?? picturesOf(p);
const nameOf = ({ shot }: GapsParams): string => FILM.names[shot] ?? "";
const isBetween = ({ shot }: GapsParams, from: string, to: string): boolean =>
  shot >= shotOf(from) && shot <= shotOf(to);
/** The two types that a picture shows. */
const typesAt = (p: GapsParams): Both<RecordType> =>
  CHOICES.find((choice) => choice.p === p)?.types ?? (p.shot >= shotOf("closed") ? CLOSED : FIRST);

const SEEN = 0.95;
/** The highest surface at a place that a person sees. The frame of an open tile is not one: it is weaker. */
const topAt = ({ surfaces }: Picture, place: Place) =>
  surfaces
    .filter(({ strength, outline }) => strength > SEEN && isIn(place, boundsOf(outline)))
    .at(-1);

/**
 * What a person sees in a column, from the row of `id` to the row of `city`: "" for nothing, the word of a
 * tile, and "*" at the word of a white tile. A tile over many rows or columns is in each of them.
 */
function columnAt(picture: Picture, form: Form, x: number): string {
  return form.rows
    .map((y) => {
      const top = topAt(picture, [x, y]);
      if (top === undefined) {
        return "";
      }
      const inside = picture.labels.filter(
        (label) =>
          label.strength > SEEN &&
          lettersOf(label).every((corner) => isIn(corner, boundsOf(top.outline))),
      );
      const isDark = top.tone === "clash" || (top.tone !== "empty" && top.light > 0.5);
      for (const { parts } of inside) {
        expect(parts.map(({ tone }) => tone)).toEqual([isDark ? "dark" : "text"]);
      }
      return `${inside.map(wordsOf).join(" ") || "·"}${top.tone === "clash" ? "*" : ""}`;
    })
    .join(" / ");
}
const columnsOf = (picture: Picture, form: Form): readonly [string, string] => [
  columnAt(picture, form, form.column.left),
  columnAt(picture, form, form.column.right),
];
const wordsAt = (picture: Picture, key: string): string =>
  labelsOf(picture)
    .filter((label) => label.key.startsWith(key) && label.strength > SEEN)
    .map(wordsOf)
    .join(" ");

const EMPTY = " /  / ";
/** The two columns of a shot. */
const FILMED: Readonly<Record<string, readonly [string, string]>> = {
  code: [EMPTY, EMPTY],
  left: ["int /  / ", EMPTY],
  "left rest": ["int / R / R", EMPTY],
  right: ["int / R / R", " /  / text"],
  id: ["int / R / R", "int / ? / text"],
  city: ["int / ? / text", "int / ? / text"],
  shared: ["int / T / text", "int / T / text"],
  "fact R": ["int / T / text", "int / T / text"],
  "fact S": ["int / T / text", "int / T / text"],
  answer: ["int / T / text", "int / T / text"],
  closed: ["int / absent / absent", "S / S / text"],
  "id again": ["int / absent / absent", "int / absent / text"],
};
const CLOSED_TILES: readonly [string, string] = ["int / R / R", "S / S / text"];

/** The two columns that the list of records gives. */
function calculated(types: Both<RecordType>): readonly [string, string] {
  const sets = setsOf(types);
  const cellOf = (side: Side, row: Row): string => {
    const name = nameIn(row);
    const [own, other] = [sets[side], sets[side === "left" ? "right" : "left"]];
    const shared = own.filter((one) => other.some((two) => two[name] === one[name]));
    const kind = kindOf(shared, name);
    return kind === "none" ? `${kindOf(own, name)}*` : kind === "many" ? "T" : kind;
  };
  const columnOf = (side: Side) => ROWS.map((row) => cellOf(side, row)).join(" / ");
  return [columnOf("left"), columnOf("right")];
}

describe("the picture", () => {
  it("has the two types of each shot", () => {
    for (const p of SHOTS.filter((one) => !["merged", "used"].includes(nameOf(one)))) {
      const isLast = ["absent", "error", "try"].includes(nameOf(p));
      const expected = isLast ? calculated(CLOSED) : (FILMED[nameOf(p)] ?? CLOSED_TILES);
      for (const { form, picture, size } of formsOf(p)) {
        expect(columnsOf(picture, size), `${form} ${nameOf(p)}`).toEqual(expected);
      }
    }
    expect(calculated(CLOSED)).toEqual(["int / absent / absent*", "int / absent / text*"]);
    expect(calculated(FIRST)).toEqual(FILMED.shared);
  });

  it("has what the list of records gives for each choice of the person", () => {
    for (const { p, types } of CHOICES) {
      for (const { form, picture, size } of formsOf(p)) {
        const name = `${form} ${JSON.stringify(types)}`;
        expect(columnsOf(picture, size), name).toEqual(calculated(types));
        const isEqual = setsOf(types).both.length > 0;
        expect(wordsAt(picture, "says"), name).toBe(isEqual ? "equal" : "type error");
      }
    }
  });

  it("has one type at the end, and then its rest is a field of the record", () => {
    for (const [name, middle] of [
      ["merged", "int / T / text"],
      ["used", "int / int / text"],
    ] as const) {
      for (const { form, picture, size } of formsOf({ ...NOTHING, shot: shotOf(name) })) {
        expect(columnAt(picture, size, middleOf(size)), `${form} ${name}`).toBe(middle);
        // All tiles are in one column.
        for (const { key, outline, strength } of picture.surfaces) {
          const { left, right } = boundsOf(outline);
          expect((left + right) / 2, key).toBeCloseTo(middleOf(size), 6);
          expect(right - left, key).toBeCloseTo(
            strength > SEEN ? size.width : size.width + 2 * size.pad,
            6,
          );
        }
      }
    }
  });

  it("shows each new rest as one tile over both columns", () => {
    for (const p of [...SHOTS, ...CHOICES.map((choice) => choice.p)]) {
      for (const { form, picture, size } of formsOf(p)) {
        const all = picture.surfaces.filter(({ strength }) => strength > SEEN);
        const [one, two] = SIDES.map((side) => topAt(picture, [size.column[side], size.rows[1]]));
        const isShared = columnsOf(picture, size)[0].includes("T") && nameOf(p) !== "merged";
        expect(one !== undefined && one === two, `${form} ${nameOf(p)}`).toBe(isShared);
        if (isShared && one !== undefined) {
          const { left, right } = boundsOf(one.outline);
          expect(left).toBeCloseTo(size.column.left - size.width / 2, 6);
          expect(right).toBeCloseTo(size.column.right + size.width / 2, 6);
          expect(
            all.filter(({ outline }) => isIn([middleOf(size), size.rows[1]], boundsOf(outline))),
          ).toEqual([one]);
        }
      }
    }
  });

  it("has a frame around the rows of each open rest", () => {
    for (const p of [...SHOTS, ...CHOICES.map((choice) => choice.p)]) {
      const types = typesAt(p);
      for (const { form, picture, size } of formsOf(p)) {
        const name = `${form} ${nameOf(p)} ${JSON.stringify(types)}`;
        const frames = picture.surfaces
          .map((one, order) => ({ ...one, order, ...boundsOf(one.outline) }))
          .filter(({ strength }) => strength < SEEN);
        const isTry = nameOf(p) === "try";
        const opened = SIDES.filter((side) =>
          isTry || isBetween(p, "closed", "try")
            ? types[side].rest && p.shot >= shotOf("id again")
            : isBetween(p, side === "right" ? "id" : "city", "answer"),
        );
        if (nameOf(p) === "used") {
          expect(
            frames.map(({ top, bottom }) => (top + bottom) / 2),
            name,
          ).toEqual([expect.closeTo(size.rows[1], 6)]);
        } else {
          expect(frames.length, name).toBe(opened.length);
        }
        frames.forEach(({ order, left, right, top, bottom, tone, light, strength }, i) => {
          expect([tone, light], name).toEqual(["kept", 0]);
          // It is quiet, but a person sees it.
          expect(strength, name).toBeGreaterThan(0.4);
          expect(strength, name).toBeLessThan(0.7);
          const side = opened[i];
          if (side === undefined) return;
          const rows = ROWS.filter((row) => row === "others" || !types[side][row]);
          const ys = rows.map((row) => size.rows[ROWS.indexOf(row)] ?? 0);
          const around = size.height / 2 + size.pad;
          expect(top, name).toBeCloseTo(Math.min(...ys) - around, 6);
          expect(bottom, name).toBeCloseTo(Math.max(...ys) + around, 6);
          expect((left + right) / 2, name).toBeCloseTo(size.column[side], 6);
          expect(right - left, name).toBeCloseTo(size.width + 2 * size.pad, 6);
          // In each of its rows, there is a tile or an empty place over the frame.
          for (const y of ys) {
            const top = topAt(picture, [size.column[side], y]);
            expect(top === undefined ? -1 : picture.surfaces.indexOf(top), name).toBeGreaterThan(
              order,
            );
          }
        });
      }
    }
  });

  it("has the color of the type that names a field, and a line to the rest that holds it", () => {
    for (const p of [...SHOTS, ...CHOICES.map((choice) => choice.p)]) {
      if (["merged", "used"].includes(nameOf(p))) continue;
      const types = typesAt(p);
      for (const { form, picture, size } of formsOf(p)) {
        const name = `${form} ${nameOf(p)} ${JSON.stringify(types)}`;
        const [left, right] = columnsOf(picture, size).map((column) => column.split(" / "));
        const lines = picture.lines.map(({ points: [from, to], tone }) => {
          expect(tone, name).toBe("kept");
          expect([from?.[0], to?.[0]], name).toEqual([
            expect.closeTo(size.column.left + size.width / 2, 6),
            expect.closeTo(size.column.right - size.width / 2, 6),
          ]);
          expect(from?.[1], name).toBe(to?.[1]);
          return size.rows.indexOf(from?.[1] ?? Number.NaN);
        });
        const expected = ROWS.flatMap((row, i) => {
          for (const side of SIDES) {
            const top = topAt(picture, [size.column[side], size.rows[i] ?? 0]);
            const word = (side === "left" ? left : right)?.[i] ?? "";
            if (word === "" || word.endsWith("*")) continue;
            const isNamed = row !== "others" && types[side][row];
            expect(top?.tone, `${name} ${side} ${row}`).toBe(
              isNamed ? "set" : word === "absent" ? "empty" : "kept",
            );
          }
          const isEqual = left?.[i] === right?.[i] && ["int", "text"].includes(left?.[i] ?? "");
          const isAlone = row !== "others" && types.left[row] !== types.right[row];
          return isEqual && isAlone ? [i] : [];
        });
        expect([...lines].sort(), name).toEqual(expected);
      }
    }
  });

  it("has the names of the rows and of the columns", () => {
    for (const p of [...SHOTS, ...CHOICES.map((choice) => choice.p)]) {
      for (const { form, picture, size } of formsOf(p)) {
        const name = `${form} ${nameOf(p)}`;
        const isOne = ["merged", "used"].includes(nameOf(p));
        const names = picture.labels.filter(({ key }) => key.startsWith("row name"));
        const nameAt = (y: number): string =>
          names
            .filter((label) => {
              const [[, upper], [, lower]] = lettersOf(label);
              return label.strength > SEEN && Math.abs((upper + lower) / 2 - y) < 1.2;
            })
            .map(wordsOf)
            .join();
        const isAlone = nameOf(p) === "left rest";
        expect(size.rows.map(nameAt), name).toEqual([
          p.shot >= shotOf("left") ? "id" : "",
          nameOf(p) === "used" ? "size" : p.shot >= shotOf("right") ? "others" : "",
          p.shot >= shotOf("right") ? "city" : "",
        ]);
        // As long as no other name is there, the word is beside the middle of the whole rest.
        expect(nameAt((size.rows[1] + size.rows[2]) / 2), name).toBe(isAlone ? "others" : "");
        const first = isOne ? middleOf(size) : size.column.left;
        for (const label of names) {
          expect(edgesOf(label)[1], name).toBeCloseTo(first - size.width / 2 - size.beside, 6);
          expect(label.parts[0]?.tone, name).toBe(
            ["id", "city"].includes(wordsOf(label)) ? "set" : "text",
          );
        }
        const heads = picture.labels.filter(({ key }) => key.startsWith("head"));
        expect(
          heads.map((label) => {
            const [from, to] = edgesOf(label);
            expect(lettersOf(label)[1][1], name).toBeLessThan(size.rows[0] - size.height / 2);
            return [wordsOf(label), (from + to) / 2];
          }),
          name,
        ).toEqual(
          isOne
            ? [["x in pair", expect.closeTo(middleOf(size), 6)]]
            : [
                ...(p.shot >= shotOf("left")
                  ? [["x in nextId", expect.closeTo(size.column.left, 6)]]
                  : []),
                ...(p.shot >= shotOf("right")
                  ? [["x in loud", expect.closeTo(size.column.right, 6)]]
                  : []),
              ],
        );
      }
    }
  });

  it("has the program, and it runs", () => {
    const code = (p: GapsParams) =>
      formsOf(p).map(({ picture }) =>
        ["nextId", "loud", "pair", "record", "call"].map((id) => wordsAt(picture, `code ${id}`)),
      );
    const [nextId = "", loud = "", pair = "", shop = "", call = ""] =
      code({ ...NOTHING, shot: shotOf("used") })[0] ?? [];
    const run = (program: string): unknown =>
      new Function(
        `const ${nextId}; const ${loud}; const ${pair}; const ${shop}; return ${program};`,
      )();
    expect(run(call)).toEqual([8, "RIO"]);
    // The record of this call is in both types, and only its size is in the new rest.
    const kinds = Object.entries(run("shop") as object).map(([field, value]) => [
      field,
      typeof value === "number" ? "int" : "text",
    ]);
    expect(setsOf(FIRST).both).toContainEqual(Object.fromEntries(kinds));
    expect(
      kinds.map(([field]) => field).filter((field) => !["id", "city"].includes(field ?? "")),
    ).toEqual(["size"]);
    for (const p of [...SHOTS, ...CHOICES.map((choice) => choice.p)]) {
      const isProgram = p.shot < shotOf("back");
      const expected = [
        isProgram ? nextId : "",
        isProgram && p.shot >= shotOf("right") ? loud : "",
        isProgram && p.shot >= shotOf("pair") ? pair : "",
        nameOf(p) === "used" ? shop : "",
        nameOf(p) === "used" ? call : "",
      ];
      expect(code(p), nameOf(p)).toEqual([expected, expected]);
    }
  });

  it("has the two rests as text, and with them the two types are equal", () => {
    for (const p of SHOTS) {
      for (const { picture } of formsOf(p)) {
        const facts = SIDES.map((side) => wordsAt(picture, `fact ${side}`));
        if (!isBetween(p, "fact S", "answer")) {
          const isFirst = nameOf(p) === "fact R";
          expect(facts, nameOf(p)).toEqual([isFirst ? "R = { city: text, ...T }" : "", ""]);
          continue;
        }
        // What a rest holds, plus the fields that its type names, is the one type.
        const [R = "", S = ""] = facts.map((fact) => fact.replace(/^[RS] = \{ | \}$/g, ""));
        const full = [
          textOf(FIRST.left, "R").replace("...R", R),
          textOf(FIRST.right, "S").replace("...S", S),
        ];
        expect(full).toEqual(["{ id: int, city: text, ...T }", "{ city: text, id: int, ...T }"]);
        for (const text of full) {
          expect(RECORDS.filter(takes(text))).toEqual(setsOf(FIRST).both);
        }
      }
    }
  });

  it("has the types as text in the last two steps", () => {
    for (const p of [...SHOTS, ...CHOICES.map((choice) => choice.p)]) {
      const isThere = p.shot >= shotOf("back");
      const isSaid = p.shot >= shotOf("error");
      const types = typesAt(p);
      const { left, right, both } = setsOf(types);
      for (const { form, picture } of formsOf(p)) {
        const name = `${form} ${nameOf(p)} ${JSON.stringify(types)}`;
        const texts = ["left", "right", "pair"].map((id) =>
          wordsAt(picture, `type ${id}`).split(": {"),
        );
        expect(
          texts.map(([start]) => start),
          name,
        ).toEqual([
          isThere ? "x in nextId" : "",
          isThere ? "x in loud" : "",
          isSaid ? `x in pair${both.length === 0 ? ": no type" : ""}` : "",
        ]);
        const recordsOf = ([, type]: readonly string[]) =>
          type === undefined ? [] : RECORDS.filter(takes(type));
        expect(texts.map(recordsOf), name).toEqual([
          isThere ? left : [],
          isThere ? right : [],
          isSaid ? both : [],
        ]);
        // Each type has its own name for its rest.
        expect(
          texts.map(([, type = ""]) => type.match(/\.\.\.(.*) \}$/)?.[1]),
          name,
        ).toEqual([
          isThere && types.left.rest ? "R" : undefined,
          isThere && types.right.rest ? "S" : undefined,
          isSaid && kindOf(both, "size") === "many" ? "T" : undefined,
        ]);
        if (!isSaid) {
          expect(wordsAt(picture, "says"), name).toBe("");
        }
      }
    }
  });

  it("has the name of each open rest beside its frame", () => {
    for (const p of [...SHOTS, ...CHOICES.map((choice) => choice.p)]) {
      for (const { form, picture, size } of formsOf(p)) {
        const name = `${form} ${nameOf(p)} ${JSON.stringify(typesAt(p))}`;
        const frames = picture.surfaces
          .filter(({ strength }) => strength < SEEN)
          .map(({ outline }) => boundsOf(outline));
        const labels = picture.labels.filter(({ key }) => key.startsWith("beside"));
        expect(labels.length, name).toBe(frames.length);
        frames.forEach((frame, i) => {
          const label = labels[i];
          if (label === undefined) return;
          const [[x0, y0], [x1, y1]] = lettersOf(label);
          const middle = (frame.left + frame.right) / 2;
          const isLeft = middle < middleOf(size) - 1;
          expect(wordsOf(label), name).toBe(nameOf(p) === "used" ? "T" : isLeft ? "R" : "S");
          // It is near to its own frame, at the outer side, and at the middle of its height.
          const gap = isLeft ? frame.left - x1 : x0 - frame.right;
          expect(gap, name).toBeGreaterThan(0.5);
          expect(gap, name).toBeLessThan(2);
          expect(Math.abs((y0 + y1) / 2 - (frame.top + frame.bottom) / 2), name).toBeLessThan(1);
          expect(label.parts.map(({ tone }) => tone)).toEqual(["kept"]);
        });
      }
    }
  });

  it("has the notes and the answer at their shots", () => {
    const expected: Readonly<Record<string, string>> = {
      equal: "This is so in languages with such rests. TypeScript asks less: x must only fit both.",
      id: "“?” stands for all other fields. Nobody knows them yet.",
      merged: "TypeScript needs no T here. You write { id: number } & { city: string }.",
      used: "This record has no more fields.",
      closed: "A person can write such a type by hand.",
      "id again": "At the left, all others are absent. So S has no others, too.",
      error: "TypeScript gives no error here: there, x can have more fields.",
      try: "A click adds a field or a rest, or takes it away. The field that the code reads stays.",
    };
    for (const p of SHOTS) {
      for (const { picture } of formsOf(p)) {
        expect(wordsAt(picture, "note"), nameOf(p)).toBe(expected[nameOf(p)] ?? "");
        expect(wordsAt(picture, "answer "), nameOf(p)).toBe(
          nameOf(p) === "answer"
            ? "Each rest holds the field of the other side. T holds all others."
            : nameOf(p) === "ask"
              ? ANSWERS.join(" ")
              : "",
        );
      }
    }
  });

  it("has one color for what a type names, and one for what its rest holds", () => {
    const words = (picture: Picture, tone: Tone, ...keys: readonly string[]): string[] =>
      picture.labels
        .filter(({ key }) => keys.some((start) => key.startsWith(start)))
        .flatMap(({ parts }) => parts.filter((part) => part.tone === tone))
        .map(({ text }) => text);
    const lines = ["code", "fact", "type", "says", "note"];
    for (const p of [...SHOTS, ...CHOICES.map((choice) => choice.p)]) {
      for (const { form, picture } of formsOf(p)) {
        const name = `${form} ${nameOf(p)}`;
        const isProgram = p.shot < shotOf("back");
        expect(words(picture, "set", ...lines), name).toEqual([
          ...(isProgram ? ["x.id"] : []),
          ...(isProgram && p.shot >= shotOf("right") ? ["x.city"] : []),
        ]);
        expect(words(picture, "kept", ...lines), name).toEqual([
          ...(nameOf(p) === "used" ? ["size: 3"] : []),
          ...(isBetween(p, "fact R", "answer") ? ["{ city: text, ...T }"] : []),
          ...(isBetween(p, "fact S", "answer") ? ["{ id: int, ...T }"] : []),
        ]);
        // All other words of these lines are plain, and the heads are quiet.
        const tonesOf = (...keys: readonly string[]) =>
          new Set(
            picture.labels
              .filter(({ key }) => keys.some((start) => key.startsWith(start)))
              .flatMap(({ parts }) => parts.map(({ tone }) => tone)),
          );
        for (const tone of tonesOf(...lines)) {
          expect(["set", "kept", "text"], name).toContain(tone);
        }
        expect([...tonesOf("head")], name).toEqual(p.shot >= shotOf("left") ? ["muted"] : []);
      }
    }
  });

  it("has the line between two fields only when the field has come to its place", () => {
    for (const name of ["id", "city", "id again"]) {
      for (let part = 1; part < 20; part += 1) {
        for (const { form, picture, size } of formsOf({
          ...NOTHING,
          shot: shotOf(name) - 1 + part / 20,
        })) {
          const field = name === "city" ? "city" : "id";
          const [to, y] =
            field === "id" ? [size.column.right, size.rows[0]] : [size.column.left, size.rows[2]];
          const line = picture.lines.find(({ points }) => points[0]?.[1] === y);
          const tile = picture.surfaces.find(({ key }) => key.endsWith(`${field} given`));
          if (line !== undefined) {
            const { left, right } = boundsOf(tile?.outline ?? []);
            const way = Math.abs((left + right) / 2 - to);
            expect(way, `${form} ${name} ${part}`).toBeLessThan(size.width / 5);
          }
        }
      }
    }
  });

  it("keeps the names of the rows as long as the rows are there", () => {
    for (let shot = shotOf("right"); shot <= shotOf("try"); shot += 0.05) {
      for (const { form, picture } of formsOf({ ...NOTHING, shot })) {
        const names = picture.labels.filter(({ key }) => key.startsWith("row name"));
        const isUsed = shot > shotOf("merged") && shot < shotOf("back");
        for (const word of ["id", "city", ...(isUsed ? [] : ["others"])]) {
          const strength = names.find((label) => wordsOf(label) === word)?.strength;
          expect(strength, `${form} ${word} ${shot}`).toBeCloseTo(1, 6);
        }
      }
    }
  });

  it("has cream only for the answer", () => {
    expect(Object.entries(tones).filter(([, token]) => token === "sym-3")).toEqual([
      ["answer", "sym-3"],
    ]);
    for (const p of [...SHOTS, ...CHOICES.map((choice) => choice.p)]) {
      for (const { picture } of formsOf(p)) {
        const cream = labelsOf(picture).filter(({ parts }) =>
          parts.some(({ tone }) => tone === "answer"),
        );
        expect(cream.length > 0).toBe(nameOf(p) === "answer");
        expect(picture.surfaces.some(({ tone }) => tone === "answer")).toBe(false);
      }
    }
  });

  it("is bright only where the words are", () => {
    const only: Readonly<Record<string, Side>> = {
      right: "right",
      "right rest": "right",
      "one names": "left",
      "fact R": "left",
      "fact S": "right",
      closed: "left",
    };
    for (const p of [...SHOTS, ...CHOICES.map((choice) => choice.p)]) {
      for (const { form, picture, size } of formsOf(p)) {
        for (const { key, tone, light, strength, outline } of picture.surfaces) {
          if (strength < SEEN || tone === "empty") continue;
          const { left, right } = boundsOf(outline);
          const side: Side = (left + right) / 2 < middleOf(size) ? "left" : "right";
          const one = only[nameOf(p)];
          // The new rest belongs to both sides.
          const isShared = right - left > 1.5 * size.width;
          const isBright = one === undefined || one === side || isShared || tone === "button";
          expect(light, `${form} ${nameOf(p)} ${key}`).toBe(isBright ? 1 : 0);
        }
      }
    }
  });

  it("asks with three answers", () => {
    for (const { picture } of formsOf({ ...NOTHING, shot: shotOf("ask") })) {
      expect(picture.areas.map(({ label, set }) => [label, set])).toEqual([
        ["id", { guess: 1 }],
        ["city", { guess: 2 }],
        ["Nothing", { guess: 3 }],
      ]);
    }
    // The right answer is what the picture shows then: the id is in the rest S.
    const { drawing } = model({ ...NOTHING, shot: shotOf("id") });
    expect(columnsOf(drawing, WIDE)[1]).toMatch(/^int/);
  });

  it("has a click for each part of a type that a person can change", () => {
    for (const { p, types } of CHOICES) {
      const { left, right } = types;
      for (const { form, picture, size } of formsOf(p)) {
        const name = `${form} ${JSON.stringify(types)}`;
        // The label does not change. `pressed` says that the type is not as in the steps.
        expect(
          picture.areas.map(({ label, set, pressed, tabStop }) => [label, set, pressed, tabStop]),
          name,
        ).toEqual([
          [
            "Type of x in nextId: change the rest",
            { leftRest: left.rest ? 0 : 1 },
            left.rest,
            true,
          ],
          [
            "Type of x in nextId: change the city",
            { leftCity: left.city ? 0 : 1 },
            left.city,
            true,
          ],
          ["Type of x in loud: change the id", { rightId: right.id ? 0 : 1 }, right.id, true],
          [
            "Type of x in loud: change the rest",
            { rightRest: right.rest ? 0 : 1 },
            !right.rest,
            true,
          ],
        ]);
        expect(areasOnAreas(picture.areas), name).toEqual([]);
        expect(
          picture.areas.map(({ corners }) => {
            const { left: from, right: to, top, bottom } = boundsOf(corners);
            expect([to - from, bottom - top], name).toEqual([
              expect.closeTo(size.width, 6),
              expect.closeTo(size.height, 6),
            ]);
            return [
              (from + to) / 2 < middleOf(size) ? "left" : "right",
              size.rows.findIndex((y) => Math.abs(y - (top + bottom) / 2) < 1e-6),
            ];
          }),
          name,
        ).toEqual([
          ["left", 1],
          ["left", 2],
          ["right", 0],
          ["right", 1],
        ]);
      }
    }
  });

  it("has a click only while it asks, and in the last step", () => {
    for (const p of SHOTS) {
      const isOpen = ["ask", "try"].includes(nameOf(p));
      for (const shot of [p.shot, p.shot - 0.4]) {
        for (const { picture } of formsOf({ ...p, shot })) {
          expect(picture.areas.length > 0).toBe(isOpen && shot === p.shot);
        }
      }
    }
  });

  test.prop([fc.constantFrom(...SHOTS.slice(0, -1)), fc.constantFrom(...CHOICES)])(
    "changes with the choices of the person only in the last step",
    ({ shot }, { p }) => {
      const { drawing, tall } = model({ ...p, shot });
      expect({ drawing, tall }).toEqual({
        drawing: model({ ...NOTHING, shot }).drawing,
        tall: model({ ...NOTHING, shot }).tall,
      });
    },
  );

  it("stays in the frame, and no text lies on another one", () => {
    const way = Array.from({ length: (FILM.names.length - 1) * 8 }, (_, i) => ({
      ...NOTHING,
      shot: i / 8,
    }));
    for (const p of [...way, ...SHOTS, ...CHOICES.map((choice) => choice.p)]) {
      for (const { form, picture, right } of formsOf(p)) {
        const name = `${form} ${FILM.names[Math.floor(p.shot)]} ${JSON.stringify(p)}`;
        expect(outsideOf(picture, right), name).toEqual([]);
        expect(textsOnTexts(picture), name).toEqual([]);
        expect(notesOnPills(picture, ["answer"]), name).toEqual([]);
        expect(doubleKeys(picture), name).toEqual([]);
      }
    }
  });

  it("has words that do not touch a tile", () => {
    for (const p of [...SHOTS, ...CHOICES.map((choice) => choice.p)]) {
      for (const { form, picture } of formsOf(p)) {
        const texts = picture.labels.filter(({ key }) =>
          /^(code|fact|type|says|row name|head|note|answer \d)/.test(key),
        );
        expect(texts.length).toBeGreaterThan(0);
        for (const text of texts) {
          const [[x0, y0], [x1, y1]] = lettersOf(text);
          for (const { key, outline } of picture.surfaces.filter(
            (one) => !one.key.startsWith("answer"),
          )) {
            const { left, right, top, bottom } = boundsOf(outline);
            const isApart = x1 < left || x0 > right || y1 < top || y0 > bottom;
            expect(isApart, `${form} ${nameOf(p)}: ${text.key} on ${key}`).toBe(true);
          }
        }
      }
    }
  });
});

describe("the film", () => {
  const last = FILM.names.length - 1;
  const pictureAt =
    (form: 0 | 1) =>
    (shot: number): Picture => {
      const { drawing, tall } = model({ ...NOTHING, shot });
      return form === 0 ? drawing : tall;
    };

  it("has no part that comes or goes at once", () => {
    for (const form of BITS) {
      expect(jumpsOf(pictureAt(form), last, "lines too")).toEqual([]);
    }
  });

  it("takes a field along its row from the type that names it into the other rest", () => {
    for (const form of BITS) {
      const { column, rows } = form === 0 ? WIDE : TALL;
      for (const [key, name, from, to, row] of [
        ["right id given", "id", column.left, column.right, 0],
        ["left city given", "city", column.right, column.left, 2],
        ["right id given", "id again", column.left, column.right, 0],
      ] as const) {
        const start = shotOf(name) - 1;
        const ways = Array.from({ length: 101 }, (_, i) =>
          pictureAt(form)(start + i / 100).surfaces.find((one) => one.key === key),
        )
          .filter((one) => one !== undefined)
          .map(({ outline, strength }) => ({ ...boundsOf(outline), strength }));
        const xs = ways.map(({ left, right }) => (left + right) / 2);
        expect(Math.abs((xs[0] ?? 0) - from), key).toBeLessThan(0.5);
        expect(xs.at(-1), key).toBeCloseTo(to, 6);
        const way = Math.sign(to - from);
        xs.slice(1).forEach((x, i) => {
          expect(way * (x - (xs[i] ?? x)), key).toBeGreaterThanOrEqual(0);
          expect(Math.abs(x - (xs[i] ?? x)), key).toBeLessThan(1.2);
        });
        for (const { left, right, top, bottom, strength } of ways) {
          expect((top + bottom) / 2, key).toBeCloseTo(rows[row], 6);
          // As soon as a person can see it beside the other tile, it is fully there.
          if (Math.abs((left + right) / 2 - from) > 3) {
            expect(strength, key).toBeGreaterThan(0.95);
          }
        }
      }
    }
  });

  it("moves tiles only for one of the operations", () => {
    for (const form of BITS) {
      const moves = new Map<string, Set<string>>();
      let before = new Map<string, Place>();
      for (let shot = 0; shot <= last; shot += 1 / 50) {
        const now = new Map(
          pictureAt(form)(shot)
            .surfaces.filter(({ strength }) => strength > 0.02)
            .map(({ key, outline }) => {
              const { left, right, top, bottom } = boundsOf(outline);
              return [key, [(left + right) / 2, (top + bottom) / 2]] as const;
            }),
        );
        for (const [key, [x, y]] of now) {
          const [oldX, oldY] = before.get(key) ?? [x, y];
          if (Math.hypot(x - oldX, y - oldY) > 0.05) {
            const name = FILM.names[Math.ceil(shot - 1e-9)] ?? "";
            moves.set(name, (moves.get(name) ?? new Set()).add(key));
          }
        }
        before = now;
      }
      const moved = Object.fromEntries([...moves].map(([name, keys]) => [name, [...keys].sort()]));
      expect(moved).toMatchObject({
        id: ["right id given"],
        city: ["left city given"],
        shared: ["left shared"],
        "id again": ["right id given"],
      });
      expect(Object.keys(moved).sort()).toEqual([
        "back",
        "city",
        "id",
        "id again",
        "merged",
        "shared",
      ]);
    }
  });

  it("shows no word through another tile while the picture moves", () => {
    for (const form of BITS) {
      for (let shot = 0; shot <= last; shot += 1 / 50) {
        const { surfaces, labels } = pictureAt(form)(shot);
        const name = `${form} ${FILM.names[Math.floor(shot)]} ${shot}`;
        for (const label of labels.filter(({ strength }) => strength > 0.3)) {
          const [[x0, y0], [x1, y1]] = lettersOf(label);
          const on = surfaces.filter(({ outline, strength }) => {
            const { left, right, top, bottom } = boundsOf(outline);
            const isApart = x1 < left || x0 > right || y1 < top || y0 > bottom;
            return !isApart && strength > 0.1;
          });
          const isOn = ({ outline }: (typeof on)[number]) =>
            [x0, x1].every((x) => [y0, y1].every((y) => isIn([x, y], boundsOf(outline))));
          const ground = on.findLastIndex((one) => one.strength > 0.95 && isOn(one));
          for (const one of on.filter((above, i) => i > ground && above.strength > 0.5)) {
            expect(isOn(one), `${name}: ${label.key} on ${one.key}`).toBe(true);
          }
        }
      }
    }
  });
});

describe("the words", () => {
  const lastStep = scene.steps.at(-1);
  const captionAt = (own: Partial<GapsParams>) =>
    scene.frame((lastStep?.end ?? 0) - 1, own as Record<string, number>).caption;
  const ownOf = ({ shot: _, guess: __, ...own }: GapsParams) => own;

  it("fit into the picture", () => {
    const all = [0, 1, 2, 3].flatMap((guess) =>
      scene.steps.flatMap(({ id }) => captionsOf(scene, id, { guess })),
    );
    const own = CHOICES.map(({ p }) => captionAt(ownOf(p)));
    for (const words of new Set([...all, ...own])) {
      const [, right] = edgesOf(
        typeset("caption", CAPTION, words, "text", "title", { anchor: "start" }),
      );
      expect(right, words).toBeLessThan(88.8);
    }
  });

  it("answer the question", () => {
    const replies = [{}, { guess: 1 }, { guess: 2 }, { guess: 3 }].map((guess) =>
      captionsOf(scene, "gaps", guess).find((words) => words.includes("S must hold")),
    );
    expect(replies).toEqual([
      "S must hold the id.",
      "Right: S must hold the id.",
      "No: S must hold the id.",
      "No: S must hold the id.",
    ]);
  });

  it("tell only what the picture shows at that moment", () => {
    const rests = restsOf(scene);
    const at = (caption: string) => {
      const shot = rests.get(caption);
      expect(shot, caption).toBeDefined();
      const { drawing } = model({ ...NOTHING, shot: shot ?? 0 });
      const cells = columnsOf(drawing, WIDE).map((column) => column.split(" / "));
      return { left: cells[0] ?? [], right: cells[1] ?? [], drawing };
    };
    expect(at("nextId reads the id of x.").left).toEqual(["int", "", ""]);
    expect(at("All other fields of x: the rest R.").left).toEqual(["int", "R", "R"]);
    expect(at("loud reads the city of x.").right).toEqual(["", "", "text"]);
    expect(at("Again, all others are a rest: S.").right).toEqual(["S", "S", "text"]);
    const { drawing: pair } = at("pair gives one x to both functions.");
    expect(wordsAt(pair, "code pair")).toBe("pair = (x) => [nextId(x), loud(x)]");
    const alone = at("Only the left type names the id.");
    expect([alone.left[0], alone.right[0]]).toEqual(["int", "S"]);
    expect(at("S must hold the id.").right[0]).toBe("int");
    expect(at("And R must hold the city.").left[2]).toBe("text");
    const others = at("Neither type names the others.");
    expect([others.left[1], others.right[1]]).toEqual(["?", "?"]);
    const shared = at("R and S share one new rest: T.");
    expect([shared.left[1], shared.right[1]]).toEqual(["T", "T"]);
    expect(wordsAt(at("So this is what R and S are.").drawing, "fact")).toBe(
      "R = { city: text, ...T } S = { id: int, ...T }",
    );
    const one = at("Now the two types are one.");
    expect(columnAt(one.drawing, WIDE, middleOf(WIDE))).toBe("int / T / text");
    const { drawing: used } = at("In this call, T is “size: int”.");
    expect(columnAt(used, WIDE, middleOf(WIDE))).toBe("int / int / text");
    expect(wordsAt(used, "row name size")).toBe("size");
    expect(at("What if nextId has no rest?").left).toEqual(["int", "R", "R"]);
    expect(at("Then it allows no other fields.").left).toEqual(["int", "absent", "absent"]);
    expect(at("S holds the id, and no other field.").right).toEqual(["int", "absent", "text"]);
    const apart = at("But at the left, the city is absent.");
    expect([apart.left[2], apart.right[2]]).toEqual(["absent*", "text*"]);
    const error = at("No type equals both: a type error.");
    expect(wordsAt(error.drawing, "type pair")).toBe("x in pair: no type");
    expect(wordsAt(error.drawing, "says")).toBe("type error");
  });

  it("say what the types of the person are together", () => {
    expect(captionAt({})).toBe("Repair it: click “absent” at the left.");
    for (const { p, types } of CHOICES) {
      if (JSON.stringify(types) === JSON.stringify(CLOSED)) {
        continue;
      }
      const { left, right, both } = setsOf(types);
      // A field is missing if one type always has it, and the other one never.
      const missing = (["id", "city"] as const).filter((name) =>
        [left, right].some((set) => set.every((record) => record[name] === "absent")),
      );
      expect(captionAt(ownOf(p)), JSON.stringify(types)).toBe(
        both.length === 0
          ? `Type error: ${missing.length === 1 ? "one field is" : "two fields are"} missing.`
          : kindOf(both, "size") === "many"
            ? "Equal, with one new rest: T."
            : "Equal, but no more fields fit.",
      );
    }
  });
});
