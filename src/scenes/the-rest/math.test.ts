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
import { model, type RestParams, type Tone } from "./math";
import { ANSWERS, FIELD_PARAMS, STACKS } from "./math/draw";
import { FILM, FIRST_CALLS, NOTES, type PartId, SAYS, shotOf } from "./math/film";
import { type Form, type Pair, TALL, WIDE } from "./math/form";
import { codeOf, FIELDS, forgets, type Has, judge, NAMES, RULES, type Rule } from "./math/program";
import { scene } from "./scene";
import { tones } from "./symbols";

/**
 * A second way: the types as rows with names for what is not known, and a compiler that finds these names.
 * An entry is a type, "absent", or "any" (present with any type, or absent). `rest` is the name of all others,
 * or `null` if all others are absent.
 */
interface Row {
  readonly fields: Readonly<Record<string, string>>;
  readonly rest: string | null;
}
const FUNCTIONS: Readonly<Record<Rule | "read", { readonly from: Row; readonly to: Row }>> = {
  exact: {
    from: { fields: { city: "text" }, rest: null },
    to: { fields: { id: "int", city: "text" }, rest: null },
  },
  loose: {
    from: { fields: { id: "any" }, rest: "P" },
    to: { fields: { id: "int" }, rest: "Q" },
  },
  rest: {
    from: { fields: { id: "any" }, rest: "R" },
    to: { fields: { id: "int" }, rest: "R" },
  },
  read: {
    from: { fields: { id: "text" }, rest: "R" },
    to: { fields: { id: "text" }, rest: "R" },
  },
};
type Record1 = Readonly<Record<string, string | number>>;
const typeOfValue = (value: string | number): string =>
  typeof value === "number" ? "int" : "text";

/** The names that do not fit, and the type of the output, or what is not known about it. */
function compile(rule: Rule | "read", record: Record1) {
  const { from, to } = FUNCTIONS[rule];
  const given = new Map(Object.entries(record).map(([name, value]) => [name, typeOfValue(value)]));
  const names = new Set([...given.keys(), ...Object.keys(from.fields)]);
  const others = new Map<string, string>();
  const clashes: string[] = [];
  for (const name of names) {
    const wanted = from.fields[name] ?? (from.rest === null ? "absent" : "other");
    const type = given.get(name) ?? "absent";
    if (wanted === "other") {
      others.set(name, type);
    } else if (wanted !== "any" && wanted !== type) {
      clashes.push(name);
    }
  }
  const knows = (name: string): string =>
    to.fields[name] ??
    (to.rest === null
      ? "absent"
      : to.rest === from.rest
        ? (others.get(name) ?? "absent")
        : "not known");
  return { clashes, knows };
}

/** A second way: the functions run with real values. */
const VALUES = { id: "a7", city: "Rio", size: 3 } as const;
const recordOf = (has: Has): Record1 =>
  Object.fromEntries(FIELDS.filter((field) => has[field]).map((field) => [field, VALUES[field]]));
const setId = (x: Record1): Record1 => ({ ...x, id: 1 });
/** `null`: the program crashes, because there is no `id` to trim. */
function trimId(x: Record1): Record1 | null {
  try {
    return { ...x, id: (x.id as string).trim() };
  } catch (error) {
    expect(error).toBeInstanceOf(TypeError);
    return null;
  }
}

const BOOLEANS = [false, true] as const;
const RECORDS: readonly Has[] = BOOLEANS.flatMap((id) =>
  BOOLEANS.flatMap((city) => BOOLEANS.map((size): Has => ({ id, city, size }))),
);

describe("the three types", () => {
  it("say the same as the second way", () => {
    for (const has of RECORDS) {
      for (const rule of RULES) {
        const { clashes, knows } = compile(rule, recordOf(has));
        const { clashes: found, out, lost } = judge(rule, has);
        const name = `${rule} ${JSON.stringify(has)}`;
        expect([...found].sort(), name).toEqual([...clashes].sort());
        for (const field of FIELDS) {
          const known = lost.includes(field) ? "not known" : (out[field] ?? "absent");
          expect(known, `${name} ${field}`).toBe(knows(field));
        }
        const isLost = FIELDS.some((field) => has[field] && knows(field) === "not known");
        expect(forgets(rule, has), name).toBe(isLost);
      }
      const read = judge("rest", has, true);
      const { clashes, knows } = compile("read", recordOf(has));
      expect(read.clashes).toEqual(clashes);
      expect(FIELDS.map((field) => read.out[field] ?? "absent")).toEqual(FIELDS.map(knows));
    }
  });

  it("say what the program does, if the call fits", () => {
    for (const has of RECORDS) {
      const output = setId(recordOf(has));
      for (const rule of RULES) {
        const { clashes, out, lost } = judge(rule, has);
        for (const field of FIELDS) {
          if (clashes.length === 0 && !lost.includes(field)) {
            const value = output[field];
            expect(out[field]).toBe(value === undefined ? null : typeOfValue(value));
          }
        }
      }
    }
  });

  it("have the counts of the research file", () => {
    const counts = RULES.map((rule) => {
      const programs = RECORDS.flatMap((has) =>
        FIELDS.map((field) => {
          const { clashes, out, lost } = judge(rule, has);
          return {
            passes: clashes.length === 0 && !lost.includes(field) && out[field] !== null,
            runs: field in setId(recordOf(has)),
          };
        }),
      );
      const [pass, refused] = [
        programs.filter(({ passes }) => passes),
        programs.filter(({ passes }) => !passes),
      ];
      return [
        pass.length,
        pass.filter(({ runs }) => !runs).length,
        refused.length,
        refused.filter(({ runs }) => runs).length,
      ];
    });
    expect(counts).toEqual([
      [2, 0, 22, 14],
      [8, 0, 16, 8],
      [16, 0, 8, 0],
    ]);
    expect(RECORDS.filter((has) => judge("rest", has, true).clashes.length === 0).length).toBe(4);
  });
});

type Picture = Drawing<Tone>;
const paramsOf = (calls: readonly [Has, Has]) =>
  Object.fromEntries(
    calls.flatMap((has, i) =>
      FIELDS.map((field) => [FIELD_PARAMS[i as 0 | 1][field], has[field] ? 1 : 0] as const),
    ),
  ) as Omit<RestParams, "shot" | "guess" | "rule">;
const NOTHING: RestParams = { shot: 0, guess: 0, rule: 2, ...paramsOf(FIRST_CALLS) };
const SHOTS: readonly RestParams[] = FILM.names.map((_, shot) => ({ ...NOTHING, shot }));
const TRY: RestParams = { ...NOTHING, shot: shotOf("try") };
interface Choice {
  readonly p: RestParams;
  readonly rule: Rule;
  readonly calls: readonly [Has, Has];
}
const CHOICES: readonly Choice[] = RULES.flatMap((rule, i) =>
  RECORDS.flatMap((first) =>
    RECORDS.map((second): Choice => {
      const calls = [first, second] as const;
      return { p: { ...TRY, rule: i, ...paramsOf(calls) }, rule, calls };
    }),
  ),
);
const FORMS = [
  { form: "wide", size: WIDE, right: 88.9 },
  { form: "phone", size: TALL, right: 40 },
] as const;
const picturesOf = (p: RestParams) => {
  const { drawing, tall } = model(p);
  return FORMS.map((form) => ({ ...form, picture: form.form === "wide" ? drawing : tall }));
};
/** The pictures at rest. Many tests look at them, so each one is drawn one time. */
const known = new Map(
  [...SHOTS, ...CHOICES.map(({ p }) => p)].map((p) => [p, picturesOf(p)] as const),
);
const formsOf = (p: RestParams) => known.get(p) ?? picturesOf(p);
const nameOf = ({ shot }: RestParams): string => FILM.names[shot] ?? "";
const isBetween = ({ shot }: RestParams, from: string, to: string): boolean =>
  shot >= shotOf(from) && shot <= shotOf(to);

type Sides = ReturnType<typeof boundsOf>;
const heightOf = ({ top, bottom }: Sides): number => bottom - top;
const SEEN = 0.95;

/**
 * What a person sees in one column, from the row of `id` to the row of all others: "" for nothing, "·" for an
 * empty place, the word of a tile, and "*" at the word of a white tile. A high tile is in each of its rows.
 * The frame of an open tile is not a tile: it is weaker.
 */
function column(picture: Picture, form: Form, pair: Pair, x: number): readonly string[] {
  const words = picture.labels.filter(
    (label) =>
      label.strength > SEEN &&
      Math.abs((edgesOf(label)[0] + edgesOf(label)[1]) / 2 - x) < 0.01 &&
      !/^(in|out)$/.test(wordsOf(label)),
  );
  const surfaces = picture.surfaces
    .filter(({ strength, outline }) => {
      const { left, right } = boundsOf(outline);
      return strength > SEEN && Math.abs((left + right) / 2 - x) < 0.01;
    })
    .map((one) => ({ ...one, sides: boundsOf(one.outline) }));
  return pair.rows.map((y) => {
    const top = surfaces.filter(({ sides }) => isIn([x, y], sides)).at(-1);
    if (top === undefined) {
      return words
        .filter((label) => {
          const [[, from], [, to]] = lettersOf(label);
          return Math.abs((from + to) / 2 - y) < form.height / 2;
        })
        .map(wordsOf)
        .join(" ");
    }
    const inside = words.filter((label) =>
      lettersOf(label).every((corner) => isIn(corner, top.sides)),
    );
    const word = inside.map(wordsOf).join(" ");
    const isDark = top.tone === "clash" || (top.tone !== "empty" && top.light > 0.5);
    for (const { parts } of top.tone === "empty" ? [] : inside) {
      expect(parts.map(({ tone }) => tone)).toEqual([isDark ? "dark" : "text"]);
    }
    return top.tone === "empty" ? word || "·" : `${word}${top.tone === "clash" ? "*" : ""}`;
  });
}
const columnsOf = (picture: Picture, form: Form, pair: Pair): readonly [string, string] => [
  column(picture, form, pair, pair.in).join(" / "),
  column(picture, form, pair, pair.out).join(" / "),
];
const wordsAt = (picture: Picture, key: string): string =>
  labelsOf(picture)
    .filter((label) => label.key.startsWith(key) && label.strength > SEEN)
    .map(wordsOf)
    .join(" ");

const isRead = (p: RestParams): boolean => isBetween(p, "read", "needs id");
const isStack = (p: RestParams): boolean => isBetween(p, "stack", "below");
/** All other fields of this call are below the tile R. */
const isClosedAt = (p: RestParams, call: number): boolean =>
  isBetween(p, "rest", "row") || (nameOf(p) === "open first" && call === 1);
const EMPTY = " /  /  / ";
const UNKNOWN = " / not known / ";
/** The two sides of the type. */
const typeAt = (p: RestParams, rule: Rule): readonly [string, string] => {
  if (isStack(p)) return ["int / int / S / S", " / int / S / S"];
  if (isRead(p)) return ["text / R / R / R", "text / R / R / R"];
  const shown = isBetween(p, "exact", "runs")
    ? "exact"
    : isBetween(p, "loose", "ask")
      ? "loose"
      : isBetween(p, "rest", "any id")
        ? "rest"
        : p.shot === TRY.shot
          ? rule
          : null;
  if (shown === null) return [EMPTY, EMPTY];
  const [from, to] = {
    exact: ["· / text / · / ·", "int / text / · / ·"],
    loose: [`any type, or absent / ${UNKNOWN}`, `int / ${UNKNOWN}`],
    rest: ["any type, or absent / R / R / R", "int / R / R / R"],
  }[shown];
  return [from ?? "", to ?? ""];
};

describe("the picture", () => {
  it("has the type of the function at the left", () => {
    for (const { p, rule } of [...SHOTS.map((p) => ({ p, rule: "rest" as const })), ...CHOICES]) {
      for (const { form, picture, size } of formsOf(p)) {
        const name = `${form} ${nameOf(p)} ${JSON.stringify(p)}`;
        expect(columnsOf(picture, size, size.type), name).toEqual(typeAt(p, rule));
      }
    }
  });

  it("has what the program and the compiler give for each call", () => {
    for (const { p, rule, calls } of [
      ...SHOTS.map((p) => ({ p, rule: null, calls: FIRST_CALLS })),
      ...CHOICES,
    ]) {
      const isTry = rule !== null;
      calls.forEach((has, i) => {
        const record = recordOf(has);
        const from = i === 0 ? "first" : "second";
        const isThere = p.shot >= shotOf(from);
        const isOut = p.shot >= shotOf(`${from} out`);
        const [inside, outside] = ((): readonly [readonly string[], readonly string[]] => {
          if (!isThere)
            return [
              ["", "", "", ""],
              ["", "", "", ""],
            ];
          if (isStack(p)) {
            const below = i === 0 ? ["text", "int"] : ["int", "text"];
            return [
              ["int", "int", ...below],
              ["", "int", ...below],
            ];
          }
          const isValue = p.shot < shotOf("types");
          const show = (value: string | number | undefined): string =>
            value === undefined
              ? p.shot < shotOf("absent")
                ? ""
                : isBetween(p, "absent", "others")
                  ? "absent"
                  : "·"
              : isValue
                ? JSON.stringify(value)
                : typeOfValue(value);
          const rowOf = (name: string, value: string | number | undefined): string =>
            name === "others" && p.shot < shotOf("others") ? "" : show(value);
          const input = NAMES.map((name) => rowOf(name, record[name]));
          const result = isRead(p) ? trimId(record) : setId(record);
          const output = NAMES.map((name) => rowOf(name, result?.[name]));
          // The type that checks this call now, and if the picture shows its errors.
          const type = isTry
            ? rule
            : isRead(p)
              ? "read"
              : isBetween(p, "exact", "runs")
                ? "exact"
                : "rest";
          const shows = isTry || isBetween(p, "refused", "runs") || nameOf(p) === "needs id";
          const { clashes } = compile(type, record);
          const marked = input.map((word, k) =>
            shows && clashes.includes(NAMES[k] ?? "") ? `${word === "·" ? "absent" : word}*` : word,
          );
          const isRefused =
            result === null || (shows && clashes.length > 0 && nameOf(p) !== "runs");
          const isLost = rule === "loose" || isBetween(p, "lost", "ask");
          const isClosed = isClosedAt(p, i);
          const covered = (words: readonly string[]) => [words[0] ?? "", "R", "R", "R"];
          return [
            isClosed ? covered(marked) : marked,
            !isOut || isRefused
              ? ["", "", "", ""]
              : isLost
                ? [output[0] ?? "", "", "not known", ""]
                : isClosed
                  ? covered(output)
                  : output,
          ];
        })();
        for (const { form, picture, size } of formsOf(p)) {
          const name = `${form} call ${i + 1} ${nameOf(p)} ${JSON.stringify(p)}`;
          expect(columnsOf(picture, size, size.calls[i as 0 | 1]), name).toEqual([
            inside.join(" / "),
            outside.join(" / "),
          ]);
        }
      });
    }
  });

  it("has a line between two equal things, and only where the type or the program keeps them", () => {
    for (const { p } of [...SHOTS.map((p) => ({ p })), ...CHOICES]) {
      for (const { form, picture, size } of formsOf(p)) {
        const name = `${form} ${nameOf(p)} ${JSON.stringify(p)}`;
        const lines = picture.lines.filter(({ strength }) => strength > SEEN);
        const expected: string[] = [];
        for (const [key, pair] of [
          ["type", size.type],
          ["first", size.calls[0]],
          ["second", size.calls[1]],
        ] as const) {
          const [from, to] = [pair.in, pair.out].map((x) => column(picture, size, pair, x));
          const isKept = key === "type" || p.shot >= shotOf("keep");
          const rows = pair.rows
            .map((y, row) => ({ y, row, word: from?.[row] ?? "", other: to?.[row] ?? "" }))
            .filter(({ row, word, other }) => {
              const isTile =
                !["", "·", "absent", "absent*", "not known"].includes(word) &&
                !["", "not known"].includes(other);
              const isNamed = word === "R" || word === "S";
              return (
                isKept &&
                isTile &&
                row > 0 &&
                (key !== "type" || isNamed) &&
                !(isStack(p) && row === 1)
              );
            });
          // A high tile has one line in its middle.
          const isHigh = rows.some(({ word }) => word === "R" || word === "S");
          expected.push(
            ...(isHigh
              ? [`${key} ${((rows[0]?.y ?? 0) + (rows.at(-1)?.y ?? 0)) / 2}`]
              : rows.map(({ y }) => `${key} ${y}`)),
          );
          for (const { word, other } of rows) {
            expect(other, name).toBe(word.replace("*", ""));
          }
        }
        const found = lines.map(({ points: [from, to], tone }) => {
          const pair = [size.type, ...size.calls].findIndex(
            (one) =>
              from !== undefined &&
              to !== undefined &&
              Math.abs(from[0] - one.in - one.width / 2) < 0.01 &&
              Math.abs(to[0] - one.out + one.width / 2) < 0.01 &&
              from[1] === to[1],
          );
          expect(tone, name).toBe("kept");
          return `${["type", "first", "second"][pair]} ${from?.[1]}`;
        });
        const rounded = (words: readonly string[]) =>
          words.map((word) => word.replace(/-?[\d.]+$/, (y) => Number(y).toFixed(2))).sort();
        expect(rounded(found), name).toEqual(rounded(expected));
      }
    }
  });

  it("has a frame around the open tile, and all its places are in the frame", () => {
    for (const { p, rule } of [...SHOTS.map((p) => ({ p, rule: null })), ...CHOICES]) {
      const opened = [
        rule === "rest" || (rule === null && p.shot >= shotOf("open first")),
        rule === "rest" || (rule === null && p.shot >= shotOf("open second")),
      ];
      for (const { form, picture, size } of formsOf(p)) {
        const name = `${form} ${nameOf(p)} ${JSON.stringify(p)}`;
        const all = picture.surfaces.map((one, order) => ({
          ...one,
          order,
          sides: boundsOf(one.outline),
        }));
        const frames = all.filter(
          ({ tone, light, strength, sides }) =>
            tone === "kept" &&
            light === 0 &&
            strength > 0.5 &&
            strength < SEEN &&
            heightOf(sides) > size.height + 1,
        );
        const isRefused = isRead(p);
        expect(frames.length, name).toBe(
          (opened[0] ? (isRefused ? 1 : 2) : 0) + (opened[1] ? 2 : 0),
        );
        for (const { sides, order } of frames) {
          const inside = all.filter(
            (one) =>
              one.order !== order &&
              one.strength > SEEN &&
              one.sides.left > sides.left &&
              one.sides.right < sides.right &&
              one.sides.bottom > sides.top,
          );
          expect(inside.length, name).toBe(isStack(p) ? 2 : 3);
          for (const one of inside) {
            expect(one.sides.top, name).toBeGreaterThan(sides.top);
            expect(one.sides.bottom, name).toBeLessThan(sides.bottom);
            expect(one.order, name).toBeGreaterThan(order);
          }
        }
      }
    }
  });

  it("has the names of the rows beside the places", () => {
    for (const { p, rule, calls } of [
      ...SHOTS.map((p) => ({ p, rule: null, calls: FIRST_CALLS })),
      ...CHOICES,
    ]) {
      for (const { form, picture, size } of formsOf(p)) {
        const name = `${form} ${nameOf(p)} ${JSON.stringify(p)}`;
        const namesAt = (key: string, pair: Pair) =>
          pair.rows
            .map((y) => {
              const label = picture.labels.find(
                (one) =>
                  one.key.startsWith(`${key} name `) &&
                  one.strength > SEEN &&
                  Math.abs(one.at[1] - y) < 1.2,
              );
              if (label !== undefined) {
                expect(edgesOf(label)[1], name).toBeCloseTo(pair.names ?? 99, 6);
                expect(label.parts[0]?.tone, name).toBe(wordsOf(label) === "id" ? "set" : "text");
              }
              return label === undefined ? "" : wordsOf(label);
            })
            .join(" ");
        const isExact = rule === "exact" || (rule === null && isBetween(p, "exact", "runs"));
        expect(namesAt("type", size.type), name).toBe(
          isStack(p)
            ? "top   "
            : isExact
              ? "id city size …"
              : p.shot >= shotOf("exact")
                ? "id  others "
                : "   ",
        );
        const rowsOf = calls.map((has, i) => {
          const from = i === 0 ? "first" : "second";
          return NAMES.map((one) => {
            if (p.shot < shotOf(from) || (isClosedAt(p, i) && one !== "id")) return "";
            if (one === "others") return p.shot >= shotOf("others") ? "…" : "";
            const isThere = has[one] || (one === "id" && p.shot >= shotOf(`${from} out`));
            return isThere || p.shot >= shotOf("absent") ? one : "";
          });
        });
        const [first = [], second = []] = rowsOf;
        // On a phone, the names at the left are for the two calls.
        const shown =
          form === "phone" ? [first.map((one, row) => one || (second[row] ?? "")), []] : rowsOf;
        size.calls.forEach((pair, i) => {
          const isHere = form === "wide" || i === 0;
          expect(namesAt(`call ${i + 1}`, pair), name).toBe(
            isStack(p) && isHere ? "top   " : isHere ? (shown[i] ?? []).join(" ") : "   ",
          );
        });
      }
    }
  });

  it("says in words what the compiler says", () => {
    const expected: Readonly<Record<string, readonly [string, string]>> = {
      fits: [SAYS.fits, ""],
      refused: [SAYS.fits, SAYS.error],
      runs: [SAYS.fits, SAYS.error],
      "both fit": [SAYS.fits, SAYS.fits],
      lost: [SAYS.fits, SAYS.fits],
      "no read": [SAYS.noCity, SAYS.noSize],
      kept: [SAYS.city, SAYS.size],
      "needs id": [SAYS.error, SAYS.fits],
      try: [SAYS.fits, SAYS.fits],
    };
    for (const p of SHOTS) {
      for (const { picture, size } of formsOf(p)) {
        const found = [1, 2].map((call) => wordsAt(picture, `call ${call} says`));
        expect(found, nameOf(p)).toEqual(expected[nameOf(p)] ?? ["", ""]);
        // The words are below their own call.
        size.calls.forEach((pair, i) => {
          for (const label of picture.labels.filter(({ key }) =>
            key.startsWith(`call ${i + 1} says`),
          )) {
            expect(edgesOf(label)[0], label.key).toBeCloseTo(pair.in - pair.width / 2, 6);
            expect(lettersOf(label)[0][1]).toBeGreaterThan(pair.rows[3] + size.height / 2);
          }
        });
      }
    }
    for (const { p, rule, calls } of CHOICES) {
      for (const { picture } of formsOf(p)) {
        calls.forEach((has, i) => {
          const { clashes, knows } = compile(rule, recordOf(has));
          const isLost = FIELDS.some((field) => has[field] && knows(field) === "not known");
          expect(wordsAt(picture, `call ${i + 1} says`), JSON.stringify(p)).toBe(
            clashes.length > 0 ? "type error" : isLost ? "fits, but it forgets" : "fits",
          );
        });
      }
    }
  });

  it("has the code of the step, the record as code, and the names of the sides", () => {
    for (const { p, calls } of [...SHOTS.map((p) => ({ p, calls: FIRST_CALLS })), ...CHOICES]) {
      const seen = [p.shot >= shotOf("first"), p.shot >= shotOf("second")];
      for (const { form, picture, size } of formsOf(p)) {
        const name = `${form} ${JSON.stringify(p)}`;
        expect(wordsAt(picture, "code "), name).toBe(
          isStack(p)
            ? "add = () => push(pop() + pop())"
            : isRead(p)
              ? "trimId = (x) => ({ ...x, id: x.id.trim() })"
              : "setId = (x) => ({ ...x, id: 1 })",
        );
        const sidesOf = (key: string, pair: Pair) => {
          const words = picture.labels.filter(
            (one) => [`${key} in`, `${key} out`].includes(one.key) && one.strength > SEEN,
          );
          words.forEach((word, side) => {
            const middle = (edgesOf(word)[0] + edgesOf(word)[1]) / 2;
            expect(middle, name).toBeCloseTo(side === 0 ? pair.in : pair.out, 6);
          });
          return words.map(wordsOf).join(" ");
        };
        size.calls.forEach((pair, i) => {
          expect(wordsAt(picture, `call ${i + 1} record`), name).toBe(
            seen[i] && !isStack(p) ? codeOf(calls[i as 0 | 1]) : "",
          );
          expect(wordsAt(picture, `call ${i + 1} stack`), name).toBe(
            isStack(p) ? `stack: ${STACKS[i as 0 | 1].values.join(", ")}` : "",
          );
          // The record is above its own call.
          for (const label of picture.labels.filter(({ key }) =>
            [`call ${i + 1} record`, `call ${i + 1} stack`].includes(key),
          )) {
            expect(Math.abs(edgesOf(label)[1] - pair.out - pair.width / 2), name).toBeLessThan(4);
            expect(lettersOf(label)[1][1], name).toBeLessThan(pair.head);
          }
          expect(sidesOf(`call ${i + 1}`, pair), name).toBe(seen[i] ? "in out" : "");
        });
        expect(sidesOf("type", size.type), name).toBe(p.shot >= shotOf("exact") ? "in out" : "");
        expect(wordsAt(picture, "type of "), name).toBe(
          p.shot < shotOf("exact")
            ? ""
            : `type of ${isStack(p) ? "add" : isRead(p) ? "trimId" : "setId"}`,
        );
      }
    }
    expect(FIRST_CALLS.map(codeOf)).toEqual(['{ city: "Rio" }', '{ id: "a7", size: 3 }']);
    expect(codeOf({ id: false, city: false, size: false })).toBe("{ }");
    for (const has of RECORDS) {
      // The code of a record is JavaScript.
      expect(new Function(`return (${codeOf(has)})`)()).toEqual(recordOf(has));
    }
  });

  it("has stacks whose types are the types in the picture", () => {
    const [p] = SHOTS.filter((one) => nameOf(one) === "below");
    for (const { picture, size } of formsOf(p ?? NOTHING)) {
      STACKS.forEach(({ values }, i) => {
        const stack = values.map((value): string | number => JSON.parse(value));
        const [first, second, ...others] = stack;
        expect([typeof first, typeof second]).toEqual(["number", "number"]);
        const output = [Number(first) + Number(second), ...others];
        const words = (all: readonly (string | number)[]) => all.map(typeOfValue).join(" / ");
        expect(columnsOf(picture, size, size.calls[i as 0 | 1])).toEqual([
          words(stack),
          ` / ${words(output)}`,
        ]);
      });
    }
  });

  it("has the notes and the answer at their shots", () => {
    const expected: Readonly<Record<string, keyof typeof NOTES>> = {
      row: "row",
      code: "spread",
      refused: "needs",
      loose: "maybe",
      keep: "unseen",
      others: "order",
      runs: "extra",
      lost: "running",
      rest: "typescript",
      kept: "memory",
      "needs id": "check",
      below: "stack",
    };
    expect(Object.values(expected).sort()).toEqual(Object.keys(NOTES).sort());
    for (const p of SHOTS) {
      const id = expected[nameOf(p)];
      for (const { picture } of formsOf(p)) {
        expect(wordsAt(picture, "note"), nameOf(p)).toBe(
          id === undefined ? "" : NOTES[id].join(" "),
        );
        expect(wordsAt(picture, "answer "), nameOf(p)).toBe(
          nameOf(p) === "answer"
            ? "Name one field. Give all the others one name, in and out."
            : nameOf(p) === "ask"
              ? ANSWERS.join(" ")
              : "",
        );
      }
    }
  });

  it("has notes that are true for the program", () => {
    // The code of the function does not have the names of the other fields.
    const code = wordsAt(model({ ...NOTHING, shot: shotOf("keep") }).drawing, "code ");
    expect(/city|size/.test(code)).toBe(false);
    // Without the check, the program crashes if there is no id.
    for (const has of RECORDS) {
      const { clashes } = judge("rest", has, true);
      expect(trimId(recordOf(has)) === null).toBe(clashes.length > 0);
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
    const partsAt = (p: RestParams): readonly PartId[] => {
      const name = nameOf(p);
      if (isBetween(p, "code", "first out")) return ["first"];
      if (isBetween(p, "second", "second out") || ["runs", "open second"].includes(name)) {
        return ["second"];
      }
      if (["exact", "loose", "ask", "rest", "any id", "read", "stack"].includes(name)) {
        return ["type"];
      }
      if (["fits", "needs id"].includes(name)) return ["type", "first"];
      if (name === "refused") return ["type", "second"];
      if (name === "open first") return ["first"];
      if (isBetween(p, "keep", "others") || ["lost", "no read", "kept"].includes(name)) {
        return ["first", "second"];
      }
      return ["type", "first", "second"];
    };
    for (const p of [...SHOTS, ...CHOICES.map((choice) => choice.p)]) {
      const parts = partsAt(p);
      for (const { form, picture, size } of formsOf(p)) {
        const tiles = picture.surfaces.filter(
          ({ tone, strength }) => (tone === "set" || tone === "kept") && strength > SEEN,
        );
        for (const { key, light, tone, outline } of tiles) {
          const { rows } = key.startsWith("type") ? size.type : size.calls[0];
          const { top, bottom } = boundsOf(outline);
          const isNamed = (top + bottom) / 2 < (isStack(p) ? rows[1] + 1 : rows[0] + 1);
          expect(tone, `${form} ${nameOf(p)} ${key}`).toBe(isNamed ? "set" : "kept");
          const part = key.startsWith("type")
            ? "type"
            : key.startsWith("call 1")
              ? "first"
              : "second";
          // The old id goes away, so it is quiet.
          const isOld = /call \d in id/.test(key) && !isStack(p);
          expect(light, `${form} ${nameOf(p)} ${key}`).toBe(parts.includes(part) && !isOld ? 1 : 0);
        }
        for (const { light } of picture.surfaces.filter(({ tone }) => tone === "clash")) {
          expect(light).toBe(1);
        }
        const place = column(picture, size, size.type, size.type.in)[0];
        const words = picture.labels.filter(({ key }) => key.startsWith("type in id says"));
        expect(words.length, nameOf(p)).toBe(place === "any type, or absent" ? 2 : 0);
        for (const { parts: letters } of words) {
          expect(letters[0]?.tone, nameOf(p)).toEqual({
            from: "muted",
            to: "text",
            k: nameOf(p) === "any id" ? 1 : 0,
          });
        }
      }
    }
  });

  it("asks with two answers", () => {
    for (const { picture } of formsOf({ ...NOTHING, shot: shotOf("ask") })) {
      expect(picture.areas.map(({ label, set }) => [label, set])).toEqual([
        ["Others exist", { guess: 1 }],
        ["Others stay", { guess: 2 }],
      ]);
    }
  });

  it("has a click for each field and each type", () => {
    for (const { p, calls } of CHOICES) {
      for (const { form, picture, size } of formsOf(p)) {
        const name = `${form} ${JSON.stringify(p)}`;
        const fieldAreas = (i: 0 | 1) =>
          FIELDS.map((field) => {
            const isThere = calls[i][field];
            return [
              `${i === 0 ? "First" : "Second"} record, field ${field}: ${isThere ? "take it away" : "put it in"}`,
              {
                [`${i === 0 ? "first" : "second"}${field[0]?.toUpperCase()}${field.slice(1)}`]:
                  isThere ? 0 : 1,
              },
              isThere !== FIRST_CALLS[i][field],
            ];
          });
        expect(
          picture.areas.map(({ label, set, pressed }) => [label, set, pressed]),
          name,
        ).toEqual([
          ...fieldAreas(0),
          ["id and city", { rule: 0 }, p.rule === 0],
          ["Only the id", { rule: 1 }, p.rule === 1],
          // It is there already, so a click would do nothing.
          ...(p.rule === 2 ? [] : [["R for the others", { rule: 2 }, false]]),
          ...fieldAreas(1),
        ]);
        expect(areasOnAreas(picture.areas), name).toEqual([]);
        for (const [i, areas] of [picture.areas.slice(0, 3), picture.areas.slice(-3)].entries()) {
          areas.forEach(({ corners }, row) => {
            const pair = size.calls[i as 0 | 1];
            const { left, right, top, bottom } = boundsOf(corners);
            expect([(left + right) / 2, right - left], name).toEqual([
              expect.closeTo(pair.in, 6),
              expect.closeTo(pair.width, 6),
            ]);
            expect([(top + bottom) / 2, bottom - top], name).toEqual([
              expect.closeTo(pair.rows[row] ?? 0, 6),
              expect.closeTo(size.height, 6),
            ]);
          });
        }
        expect(
          [0, 1, 2].map((i) => picture.surfaces.find(({ key }) => key === `rule ${i}`)?.tone),
          name,
        ).toEqual([0, 1, 2].map((i) => (i === p.rule ? "text" : "button")));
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
        expect(notesOnPills(picture, ["answer", "rule"]), name).toEqual([]);
        expect(doubleKeys(picture), name).toEqual([]);
      }
    }
  });

  it("has words that do not touch a place", () => {
    for (const p of [...SHOTS, ...CHOICES.map((choice) => choice.p)]) {
      for (const { form, picture } of formsOf(p)) {
        const texts = picture.labels.filter(({ key }) =>
          /^(code|type (name|of|in$|out$)|call \d (name|record|stack|says|in$|out$)|note|answer \d)/.test(
            key,
          ),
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
  const BOTH = [0, 1] as const;
  const pictureAt =
    (form: 0 | 1) =>
    (shot: number): Picture => {
      const { drawing, tall } = model({ ...NOTHING, shot });
      return form === 0 ? drawing : tall;
    };

  it("has no part that comes or goes at once", () => {
    for (const form of BOTH) {
      expect(jumpsOf(pictureAt(form), last, "lines too")).toEqual([]);
    }
  });

  it("takes each other field from the input to the output, and does not make it again", () => {
    for (const form of BOTH) {
      const { calls } = form === 0 ? WIDE : TALL;
      for (const [call, field] of [
        [0, "city"],
        [1, "size"],
      ] as const) {
        const key = `call ${call + 1} out ${field}`;
        const start = shotOf(call === 0 ? "first out" : "second out") - 1;
        const ways = Array.from({ length: 101 }, (_, i) => {
          const one = pictureAt(form)(start + i / 100).surfaces.find(
            (surface) => surface.key === key,
          );
          return one === undefined
            ? undefined
            : { ...boundsOf(one.outline), strength: one.strength };
        }).filter((one) => one !== undefined);
        const xs = ways.map(({ left, right }) => (left + right) / 2);
        expect(xs[0], key).toBeCloseTo(calls[call].in, 0);
        expect(xs.at(-1), key).toBeCloseTo(calls[call].out, 6);
        xs.slice(1).forEach((x, i) => {
          expect(x, key).toBeGreaterThanOrEqual(xs[i] ?? x);
          expect(x - (xs[i] ?? x), key).toBeLessThan(1);
        });
        // As soon as a person can see it beside the input, it is fully there.
        for (const { left, right, strength } of ways) {
          if ((left + right) / 2 > calls[call].in + 3) {
            expect(strength, key).toBeGreaterThan(0.95);
          }
        }
      }
    }
  });

  it("moves tiles only from an input to an output, and in the step about the stack", () => {
    for (const form of BOTH) {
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
          expect(Math.hypot(x - oldX, y - oldY), `${key} at ${shot}`).toBeLessThan(3);
          if (Math.hypot(x - oldX, y - oldY) > 0.05) {
            const name = FILM.names[Math.ceil(shot)] ?? "";
            moves.set(name, (moves.get(name) ?? new Set()).add(key));
          }
        }
        before = now;
      }
      expect([...moves.keys()].sort()).toEqual(["first out", "second out", "stack", "try"]);
      expect(
        [...(moves.get("stack") ?? [])].filter((key) => !key.endsWith(" place")).sort(),
      ).toEqual([
        "call 1 in city",
        "call 1 in rest",
        "call 1 out city",
        "call 1 out id",
        "call 1 out rest",
        "call 2 in rest",
        "call 2 out id",
        "call 2 out rest",
        "type in rest",
        "type out id",
        "type out rest",
      ]);
    }
  });

  it("shows no word through another tile while the picture moves", () => {
    for (const form of BOTH) {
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
          // A word is on a tile, and no tile above this one touches it. A tile below it can be anywhere.
          const isOn = ({ outline }: (typeof on)[number]) =>
            [x0, x1].every((x) => [y0, y1].every((y) => isIn([x, y], boundsOf(outline))));
          const ground = on.findLastIndex((one) => one.strength > 0.95 && isOn(one));
          const own = on.findLastIndex((one) => one.tone !== "empty" && isOn(one));
          // An empty place can only be below the tile of the word.
          const above = on.filter((one, i) =>
            one.tone === "empty" ? i > own : i > ground && one.strength > 0.5,
          );
          for (const one of above) {
            expect(isOn(one), `${name}: ${label.key} on ${one.key}`).toBe(true);
          }
        }
      }
    }
  });
});

describe("the words", () => {
  const lastStep = scene.steps.at(-1);
  const captionAt = (own: Partial<RestParams>) =>
    scene.frame((lastStep?.end ?? 0) - 1, own as Record<string, number>).caption;
  const ownOf = ({ shot: _, guess: __, ...own }: RestParams) => own;

  it("fit into the picture", () => {
    const all = [0, 1, 2].flatMap((guess) =>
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
    const replies = [{}, { guess: 1 }, { guess: 2 }].map((guess) =>
      captionsOf(scene, "missing", guess).find((words) => /(one|a) name(:|,) R/.test(words)),
    );
    expect(replies).toEqual([
      "In and out share one name: R.",
      "Not enough: they share a name, R.",
      "Right. They share one name: R.",
    ]);
  });

  it("tell only what the picture shows at that moment", () => {
    const rests = restsOf(scene);
    const at = (caption: string) => {
      const shot = rests.get(caption);
      expect(shot, caption).toBeDefined();
      const { drawing } = model({ ...NOTHING, shot: shot ?? 0 });
      return {
        type: columnsOf(drawing, WIDE, WIDE.type),
        calls: WIDE.calls.map((pair) => columnsOf(drawing, WIDE, pair)),
        says: [1, 2].map((call) => wordsAt(drawing, `call ${call} says`)),
      };
    };
    expect(at("This record has no id. It gets one.").calls[0]).toEqual([
      ' / "Rio" /  / ',
      '1 / "Rio" /  / ',
    ]);
    expect(at("This one gets a new id.").calls[1]?.map((words) => words.split(" / ")[0])).toEqual([
      '"a7"',
      "1",
    ]);
    expect(at("“Absent”: there is no such field.").calls[0]?.[0]).toBe("absent / text / absent / ");
    expect(at("And there are no other fields.").calls[1]?.[1]).toBe("int / absent / int / absent");
    expect(at("First try: name id and city.").type[1]).toBe("int / text / · / ·");
    const exact = at("It fits the first call.");
    expect(exact.type).toEqual(exact.calls[0]);
    expect(at("The second call is a type error.").says).toEqual(["fits", "type error"]);
    expect(at("But when we run it, it works.").calls[1]?.[1]).toBe("int / · / int / ·");
    expect(at("Second try: name only the id.").type[1]).toBe(`int / ${UNKNOWN}`);
    expect(at("So both calls fit.").says).toEqual(["fits", "fits"]);
    for (const [, out] of at("But the output forgets the others.").calls) {
      expect(out).toBe(`int / ${UNKNOWN}`);
    }
    expect(at("So “setId(x).city” is an error.").says[0]).toBe("“.city” is an error");
    expect(at("In and out share one name: R.").type).toEqual([
      "any type, or absent / R / R / R",
      "int / R / R / R",
    ]);
    const kept = (caption: string, call: 0 | 1) =>
      at(caption).calls[call]?.map((words) => words.split(" / ").slice(1).join(" / "));
    expect(kept("At each call, the compiler finds R.", 0)).toEqual(["R / R / R", "R / R / R"]);
    expect(kept("In call 1, R is “city: text”.", 0)).toEqual(["text / · / ·", "text / · / ·"]);
    expect(kept("In call 2, R is “size: int”.", 1)).toEqual(["· / int / ·", "· / int / ·"]);
    expect(kept("Now “setId(x).city” is a text.", 0)?.[1]).toMatch(/^text/);
    expect(at("setId takes any id, or no id.").type[0]).toMatch(/^any type, or absent/);
    expect(at("But trimId reads the old id.").type[0]).toMatch(/^text/);
    expect(at("But trimId reads the old id.").calls[0]?.[1]).toBe(EMPTY);
    expect(at("So the first call is an error.").says).toEqual(["type error", "fits"]);
    expect(at("add takes two ints, and gives one.").type).toEqual([
      "int / int / S / S",
      " / int / S / S",
    ]);
  });

  it("say what the type does with the records of the person", () => {
    expect(captionAt({})).toBe("Click a field, or choose a type.");
    for (const { p, rule, calls } of CHOICES) {
      if (rule === "rest" && JSON.stringify(calls) === JSON.stringify(FIRST_CALLS)) {
        continue;
      }
      const found = calls.map((has) => compile(rule, recordOf(has)));
      const words = captionAt(ownOf(p));
      const isError = found.some(({ clashes }) => clashes.length > 0);
      // What the compiler knows about each other field, present or absent.
      const isKept = found.every(({ knows }) =>
        ["city", "size"].every((field) => knows(field) !== "not known"),
      );
      expect(words, JSON.stringify(p)).toBe(
        isError
          ? "An error: not the same fields."
          : isKept
            ? "Both fit, and it keeps the others."
            : "Both fit, but it knows only the id.",
      );
    }
  });
});
