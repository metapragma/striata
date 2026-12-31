import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing } from "../../math/drawing";
import { captionsOf, restsOf } from "../../test/film";
import {
  boxOf,
  doubleKeys,
  flashesIn,
  isIn,
  jumpsOf,
  labelsOf,
  lettersOf,
  notesOnPills,
  outsideOf,
  strengthOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { ANSWERS, model, OWN, type PointerParams, shotOf, type Tone } from "./math";
import { FILM, NOTES } from "./math/film";
import {
  type Act,
  CALLS,
  CAT,
  COPY,
  EIGHT,
  falseIn,
  isRefused,
  memoriesOf,
  NOTHING,
  ONE,
  type Program,
  SEVEN,
  SHARED,
  TWO,
} from "./math/memory";
import { scene } from "./scene";
import { tones } from "./symbols";

/**
 * The other way to run a program: only from the words of its lines. A box is an object, and two names can
 * have the same object. Each name has its own note.
 */
interface Named {
  readonly box: { value: string };
  note: string;
}
type Names = Map<string, Named>;
const typeOf = (value: string): string =>
  value.startsWith('"') ? "text" : value === "empty" ? "empty" : "number";
function runLine(names: Names, line: string): string | null {
  const [, made] = /^\w = new\((.+)\)$/.exec(line) ?? [];
  const [, copy, old] = /^(\w) = (\w)$/.exec(line) ?? [];
  const [, writer, value] = /^\*(\w) = (.+)$/.exec(line) ?? [];
  const [, freed] = /^free\((\w)\)$/.exec(line) ?? [];
  const [, reader] = /^\*(\w) \+ 1$/.exec(line) ?? [];
  if (made !== undefined) {
    names.set(line.slice(0, 1), { box: { value: made }, note: typeOf(made) });
  } else if (copy !== undefined) {
    const from = names.get(old ?? "");
    if (from !== undefined) {
      names.set(copy, { box: from.box, note: from.note });
    }
  } else if (writer !== undefined || freed !== undefined) {
    const one = names.get(writer ?? freed ?? "");
    if (one !== undefined) {
      one.box.value = value ?? "empty";
      one.note = typeOf(one.box.value);
    }
  } else if (reader !== undefined) {
    const found = names.get(reader)?.box.value ?? "";
    return typeOf(found) === "number" ? `is ${Number(found) + 1}` : "goes wrong";
  } else {
    expect(line).toMatch(/^share\(\w\)$/);
  }
  return null;
}
const wrongIn = (names: Names): readonly string[] =>
  [...names].flatMap(([name, { box, note }]) => (typeOf(box.value) === note ? [] : [name]));
/** A copy, with new boxes. Two names with one box have one box in the copy, too. */
const copyOf = (names: Names): Names => structuredClone(names);

describe("the rules", () => {
  it("say the same as the words of the lines", () => {
    for (const program of [TWO, ONE, SHARED]) {
      const names: Names = new Map();
      const memories = memoriesOf(program);
      program.lines.forEach(({ code }, i) => {
        const after = copyOf(names);
        runLine(after, code);
        // The rule stops a line exactly if a note becomes false.
        if (!program.hasRule || wrongIn(after).length === 0) {
          runLine(names, code);
        }
        const now = memories[i + 1] ?? NOTHING;
        expect(
          now.pointers.map(({ name, to, note }) => [name, now.boxes[to]?.shows, note]),
        ).toEqual([...names].map(([name, { box, note }]) => [name, box.value, note]));
        expect(falseIn(now)).toBe(wrongIn(names).length);
      });
    }
  });

  /** One box and at most two pointers. A second pointer can come at any line. */
  const lines: readonly Act[] = [
    { does: "copies" },
    ...[0, 1].flatMap((by): readonly Act[] => [
      { does: "writes", by, value: EIGHT },
      { does: "writes", by, value: CAT },
      { does: "reads", by },
    ]),
  ];
  const START: Program = {
    ...TWO,
    start: { boxes: [SEVEN], pointers: [{ name: "p", to: 0, note: "number" }], shared: false },
  };
  /** Null: the program uses a pointer that is not there, or it makes too many. */
  function judge(acts: readonly Act[]) {
    let hasTwo = false;
    for (const act of acts) {
      if (act.does === "copies" ? hasTwo : "by" in act && act.by === 1 && !hasTwo) {
        return null;
      }
      hasTwo ||= act.does === "copies";
    }
    const program: Program = { ...START, lines: acts.map((act) => ({ code: "", act })) };
    const memories = memoriesOf(program);
    // To copy a pointer, a program must share it first. So here, two pointers are shared.
    const allowed = acts.every((act, i) => {
      const now = memories[i] ?? NOTHING;
      return act.does === "copies" || !isRefused({ ...now, shared: now.pointers.length > 1 }, act);
    });
    const safe = acts.every((act, i) => {
      const { boxes, pointers } = memories[i] ?? NOTHING;
      const one = act.does === "reads" ? pointers[act.by] : undefined;
      return one === undefined || boxes[one.to]?.type === one.note;
    });
    return { allowed, safe, isEverFalse: memories.some((now) => falseIn(now) > 0) };
  }

  it("give the numbers of the research file", () => {
    let all: readonly (readonly Act[])[] = [[]];
    for (let i = 0; i < 4; i += 1) {
      all = all.flatMap((acts) => lines.map((act) => [...acts, act]));
    }
    const judged = all.map(judge).filter((one) => one !== null);
    const count = (is: (one: (typeof judged)[number]) => boolean) => judged.filter(is).length;
    expect(judged.length).toBe(486);
    expect(count(({ allowed }) => allowed)).toBe(256);
    expect(count(({ safe }) => safe)).toBe(454);
    expect(count(({ allowed, safe }) => safe && !allowed)).toBe(198);
    expect(count(({ allowed, safe }) => allowed && !safe)).toBe(0);
  });

  test.prop([fc.array(fc.constantFrom(...lines), { maxLength: 9 })])(
    "allow a program exactly if no note is false at any moment",
    (acts) => {
      const one = judge(acts);
      fc.pre(one !== null);
      expect(one?.allowed).toBe(!one?.isEverFalse);
    },
  );

  it("refuse a second pointer before `share`, and a line that changes the type after it", () => {
    const memories = memoriesOf(SHARED);
    expect(isRefused(memories[1] ?? NOTHING, COPY.act)).toBe(true);
    expect(isRefused(memories[2] ?? NOTHING, COPY.act)).toBe(false);
    expect(isRefused(memories[2] ?? NOTHING, { does: "frees" })).toBe(true);
    expect(isRefused(memories[1] ?? NOTHING, { does: "frees" })).toBe(false);
    // The rule refuses the function in both calls, but only one call goes wrong.
    const write = CALLS.apart.lines[0]?.act ?? { does: "frees" };
    expect(Object.values(CALLS).map(({ start }) => isRefused(start, write))).toEqual([true, true]);
    expect(Object.values(CALLS).map((call) => falseIn(memoriesOf(call)[1] ?? NOTHING))).toEqual([
      0, 1,
    ]);
  });
});

type Picture = Drawing<Tone>;
type Place = readonly [number, number];
const FORMS = ["drawing", "tall"] as const;
const TRY: PointerParams = { shot: shotOf("try"), guess: 0, ...OWN };
const at = (shot: string, form: (typeof FORMS)[number] = "drawing"): Picture =>
  model({ ...TRY, shot: shotOf(shot) })[form];
const atTime = (t: number): PointerParams => scene.frame(t, {}).params as unknown as PointerParams;
const EVERY = 1 / 24;
const PLAYED = Array.from({ length: Math.floor(scene.duration / EVERY) }, (_, i) => {
  const { caption, params } = scene.frame(i * EVERY, {});
  return { t: i * EVERY, caption, params: params as unknown as PointerParams };
});

const textIn = ({ parts }: { readonly parts: readonly { readonly text: string }[] }): string =>
  parts.map(({ text }) => text).join("");
const sidesOf = (corners: readonly Place[]) => {
  const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  };
};
type Sides = ReturnType<typeof sidesOf>;
const middleOf = ({ left, right, top, bottom }: Sides): Place => [
  (left + right) / 2,
  (top + bottom) / 2,
];

/** The labels that a person can see, each with its place. */
const wordsIn = (picture: Picture) =>
  labelsOf(picture)
    .filter(({ strength }) => strength > 0.5)
    .map((label) => ({ label, text: textIn(label), sides: sidesOf(lettersOf(label)) }));
/** The surfaces of the types: the notes and the boxes, each with the words in it. */
function typedIn(picture: Picture) {
  const words = wordsIn(picture);
  return picture.surfaces
    .filter(({ tone, strength }) => /^(number|text|empty)$/.test(tone) && strength > 0.5)
    .map(({ tone, outline }) => {
      const sides = sidesOf(outline);
      const inside = words.filter((one) => isIn(middleOf(one.sides), sides));
      expect(inside.length).toBe(1);
      return { tone, sides, text: inside[0]?.text ?? "" };
    });
}

/**
 * The pointers of a picture, only from what a person sees. From a name, a line goes to a note, and from the
 * note a line goes to a box. A ring and the word "false" can be around the note.
 */
function pointersIn(picture: Picture) {
  const words = wordsIn(picture);
  const typed = typedIn(picture);
  const lines = picture.lines.filter(
    ({ strength, points }) => strength > 0.5 && points.length === 2,
  );
  const touches = ([x, y]: Place, { left, right, top, bottom }: Sides, side: "left" | "right") =>
    Math.abs(x - (side === "left" ? left : right)) < 0.3 && y > top && y < bottom;
  const rings = picture.lines
    .filter(({ strength, points }) => strength > 0.5 && points.length > 4)
    .map(({ points }) => sidesOf(points));
  return words
    .filter(({ text }) => /^[pqr]$/.test(text))
    .map(({ text: name, sides: named }) => {
      const [, y] = middleOf(named);
      const first = lines.filter(
        ({ points: [start] }) =>
          start !== undefined &&
          start[0] > named.right &&
          start[0] < named.right + 6 &&
          Math.abs(start[1] - y) < 2,
      );
      expect([name, first.length]).toEqual([name, 1]);
      const end: Place = first[0]?.points.at(-1) ?? [0, 0];
      const note = typed.find(({ sides }) => touches(end, sides, "left"));
      const second = lines.find(
        ({ points: [start] }) =>
          start !== undefined && note !== undefined && touches(start, note.sides, "right"),
      );
      const last: Place = second?.points.at(-1) ?? [0, 0];
      const box = typed.find(({ sides }) => touches(last, sides, "left"));
      if (note === undefined || box === undefined) {
        throw new Error(`The line of ${name} has no end.`);
      }
      expect(
        picture.dots.some(({ at: [x, down] }) => Math.hypot(x - last[0], down - last[1]) < 0.1),
      ).toBe(true);
      const above = words.filter(({ sides }) => {
        const [x, down] = middleOf(sides);
        return (
          x > note.sides.left &&
          x < note.sides.right &&
          down < note.sides.top &&
          down > note.sides.top - 6
        );
      });
      // The color says the same as the word.
      expect([name, note.tone]).toEqual([name, note.text]);
      expect([name, box.tone]).toEqual([name, typeOf(box.text)]);
      return {
        name,
        note: note.text,
        value: box.text,
        box: middleOf(box.sides).join(),
        above: above.map(({ text }) => text),
        ring: rings.some((ring) => isIn(middleOf(note.sides), ring) && ring.left < note.sides.left),
      };
    });
}
/** The lines of code. `ran`: the line is bright. `says`: the words behind it. */
function codeIn(picture: Picture) {
  const words = wordsIn(picture);
  return words
    .filter(({ text }) => /^(\*?[pq] [=+] |share\(|free\()/.test(text) && !text.endsWith("."))
    .filter(({ sides }) => sides.right < 10)
    .toSorted((one, other) => one.sides.top - other.sides.top)
    .map(({ label, text, sides }) => ({
      text,
      ran: label.parts.every(({ tone }) => typeof tone === "string" || tone.k === 1),
      quiet: label.parts.every(({ tone }) => typeof tone !== "string" && tone.k === 0),
      parts: label.parts.map((part) => ({
        text: part.text,
        tone: typeof part.tone === "string" ? part.tone : part.tone.to,
      })),
      says:
        words.find(
          (one) =>
            one.sides.left > sides.right &&
            one.sides.left < sides.right + 8 &&
            Math.abs(one.label.at[1] - label.at[1]) < 0.1,
        )?.text ?? null,
    }));
}

/** Compares a picture with the names after a run. */
function expectNames(picture: Picture, names: Names): void {
  const seen = pointersIn(picture);
  const wrong = wrongIn(names);
  expect(seen.map(({ name, note, value }) => [name, note, value])).toEqual(
    [...names].map(([name, { box, note }]) => [name, note, box.value]),
  );
  for (const one of seen) {
    expect([one.name, one.ring, one.above.includes("false")]).toEqual([
      one.name,
      wrong.includes(one.name),
      wrong.includes(one.name),
    ]);
    // Two names lead to one place exactly if they have one box.
    for (const other of seen) {
      const isOne = names.get(one.name)?.box === names.get(other.name)?.box;
      expect([one.name, other.name, one.box === other.box]).toEqual([one.name, other.name, isOne]);
    }
  }
}

/** The shots with one program that has run for some lines. `hasRule`: the program has the rule, so a line can be refused. */
const RUNS: readonly (readonly [shot: string, lines: number, hasRule: boolean])[] = [
  ["new", 1, false],
  ["read", 2, false],
  ["copy", 3, false],
  ["write", 4, false],
  ["false", 4, false],
  ["read again", 5, false],
  ["alone", 1, true],
  ["to text", 2, true],
  ["back", 3, true],
  ["freed", 4, true],
  ["share", 1, true],
  ["is shared", 2, true],
  ["second", 3, true],
  ["same type", 4, true],
  ["refused", 5, true],
  ["lists", 5, true],
];

describe("the programs in the film", () => {
  it("have the memory that their bright lines make", () => {
    for (const [shot, count, hasRule] of RUNS) {
      for (const form of FORMS) {
        const picture = at(shot, form);
        const code = codeIn(picture);
        const names: Names = new Map();
        expect([shot, code.filter(({ ran }) => ran).length]).toEqual([shot, count]);
        expect(code.slice(count).every(({ quiet }) => quiet)).toBe(true);
        let isShared = false;
        for (const { text, says } of code.slice(0, count)) {
          const next = copyOf(names);
          const result = runLine(next, text);
          const isStopped = hasRule && wrongIn(next).length > 0;
          expect([shot, text, says]).toEqual([shot, text, isStopped ? "refused" : result]);
          if (!isStopped) {
            runLine(names, text);
          }
          isShared ||= text.startsWith("share");
        }
        expectNames(picture, names);
        const words = hasRule ? [isShared ? "shared" : "only pointer"] : [];
        for (const { above } of pointersIn(picture)) {
          expect([shot, above.filter((word) => word !== "false")]).toEqual([shot, words]);
        }
      }
    }
  });

  it("have the same line two times, first right and then wrong", () => {
    const code = codeIn(at("read again"));
    expect([code[1]?.text, code[1]?.says]).toEqual(["*p + 1", "is 8"]);
    expect([code[4]?.text, code[4]?.says]).toEqual(["*p + 1", "goes wrong"]);
    // No line between them writes to `p`.
    expect(code.slice(2, 4).map(({ text }) => text)).toEqual(["q = p", '*q = "cat"']);
  });

  it("show the write at the question, but not its result", () => {
    for (const form of FORMS) {
      const picture = at("ask", form);
      expect(codeIn(picture).map(({ ran }) => ran)).toEqual([true, true, true, true, false]);
      expect(pointersIn(picture).map(({ value, note }) => [value, note])).toEqual([
        ["7", "number"],
        ["7", "number"],
      ]);
    }
  });

  it("say in a bright color that a line is refused or goes wrong", () => {
    const toneOf = (shot: string, key: string) =>
      at(shot)
        .labels.find((label) => label.key === key)
        ?.parts.map(({ tone }) => tone);
    expect(toneOf("read again", "two says 4")).toEqual(["ink"]);
    expect(toneOf("refused", "shared says 4")).toEqual(["ink"]);
    expect(toneOf("read again", "two says 1")).toEqual(["muted"]);
  });

  it("give each value in the code the color of its type", () => {
    for (const shot of [...RUNS.map(([name]) => name), "function"]) {
      for (const { parts } of codeIn(at(shot))) {
        for (const { text, tone } of parts) {
          const expected = /^[78]$/.test(text) ? "number" : text === '"cat"' ? "text" : "ink";
          expect([text, tone]).toEqual([text, expected]);
        }
      }
    }
  });

  it("run one function with two boxes and with one box", () => {
    for (const form of FORMS) {
      for (const shot of ["function", "written", "apart", "same"]) {
        const picture = at(shot, form);
        const words = wordsIn(picture);
        expect(words.filter(({ text }) => text === "f(p, q):").length).toBe(1);
        // The name of a call stands at its two pointers.
        const names = words.filter(({ text }) => /^[pq]$/.test(text));
        const nearest = [1, 2].map((i) => {
          const [, y = 0] = words.find(({ text }) => text === `call ${i}`)?.label.at ?? [];
          return names
            .map(({ label }, row) => ({ call: row < 2 ? 1 : 2, far: Math.abs(label.at[1] - y) }))
            .toSorted((one, other) => one.far - other.far)[0]?.call;
        });
        expect(nearest).toEqual([1, 2]);
        const code = codeIn(picture);
        expect(code.map(({ text }) => text)).toEqual(['*q = "cat"', "*p + 1"]);
        const seen = pointersIn(picture);
        expect(seen.map(({ name }) => name)).toEqual(["p", "q", "p", "q"]);
        const [apart, same] = [{ value: "7" }, { value: "7" }];
        const calls: readonly Names[] = [
          new Map([
            ["p", { box: apart, note: "number" }],
            ["q", { box: { value: "5" }, note: "number" }],
          ]),
          new Map([
            ["p", { box: same, note: "number" }],
            ["q", { box: same, note: "number" }],
          ]),
        ];
        const wrong = calls.map((names) => {
          if (shot !== "function") {
            runLine(names, code[0]?.text ?? "");
          }
          return wrongIn(names);
        });
        expect(wrong).toEqual([[], shot === "function" ? [] : ["p"]]);
        const rows = calls.flatMap((names) =>
          [...names].map(([name, { box, note }]) => ({
            name,
            note,
            value: box.value,
            isWrong: wrongIn(names).includes(name),
          })),
        );
        expect(
          seen.map(({ name, note, value, ring, above }) => ({
            name,
            note,
            value,
            isWrong: ring && above.includes("false"),
          })),
        ).toEqual(rows);
        const [p1, q1, p2, q2] = seen.map(({ box }) => box);
        expect([p1 === q1, p2 === q2, p1 === p2]).toEqual([false, true, false]);
      }
    }
  });

  it("count the rings around the notes", () => {
    for (const [shot, key, count] of [
      ["false", "counted", 1],
      ["read again", "counted", 1],
      ["back", "none", 0],
      ["freed", "none", 0],
    ] as const) {
      for (const form of FORMS) {
        const picture = at(shot, form);
        expect(pointersIn(picture).filter(({ ring }) => ring).length).toBe(count);
        expect(textOf(picture, key)).toBe(`${count}`);
        expect(textOf(picture, `${key} words`)).toBe(count === 1 ? "false note" : "false notes");
      }
    }
  });

  it("send a value from the note to the box, and back only for a read", () => {
    const way = (from: string, form: (typeof FORMS)[number]) =>
      Array.from(
        { length: 60 },
        (_, i) =>
          model({ ...TRY, shot: shotOf(from) + (i + 0.5) / 60 })[form].moving?.surfaces ?? [],
      ).flatMap((cards) => {
        expect(cards.length).toBeLessThan(2);
        return cards.map(({ outline, tone }) => ({ x: middleOf(sidesOf(outline))[0], tone }));
      });
    for (const form of FORMS) {
      for (const [before, isRead, tone] of [
        ["ask", false, "text"],
        ["false", true, "text"],
        ["new", true, "number"],
        ["to text", false, "number"],
        ["second", false, "number"],
      ] as const) {
        const cards = way(before, form);
        expect(cards.length).toBeGreaterThan(10);
        const [first, last] = [cards[0]?.x ?? 0, cards.at(-1)?.x ?? 0];
        expect([before, last < first]).toEqual([before, isRead]);
        expect(new Set(cards.map((one) => one.tone))).toEqual(new Set([tone]));
      }
      // The rule stops the line before the program runs, so no value goes to the box.
      expect(way("same type", form)).toEqual([]);
      expect(way("copy", form)).toEqual([]);
    }
  });
});

const SETTINGS = [1, 2, 3].flatMap((pointers) =>
  [1, 2, 3].flatMap((writer) => [0, 1].map((value) => ({ pointers, writer, value }))),
);

describe("the pointers of the person", () => {
  it("have the notes that the write leaves", () => {
    for (const set of SETTINGS) {
      const writer = ["p", "q", "r"][Math.min(set.writer, set.pointers) - 1] ?? "";
      const line = `*${writer} = ${set.value === 0 ? "8" : '"cat"'}`;
      const box = { value: "7" };
      const names: Names = new Map(
        ["p", "q", "r"].slice(0, set.pointers).map((name) => [name, { box, note: "number" }]),
      );
      runLine(names, line);
      const wrong = wrongIn(names).length;
      expect(wrong).toBe(set.value === 0 ? 0 : set.pointers - 1);
      for (const form of FORMS) {
        const picture = model({ ...TRY, ...set })[form];
        expectNames(picture, names);
        expect(textOf(picture, "own count")).toBe(`${wrong}`);
        expect(textOf(picture, "own count words")).toBe(wrong === 1 ? "false note" : "false notes");
        expect(textOf(picture, "own verdict")).toBe(
          `So the rule ${wrong === 0 ? "allows" : "refuses"} ${line}.`,
        );
        // The choices that are filled are the choices of the person.
        const filled = picture.surfaces.filter(({ tone }) => tone === "button");
        const chosen = filled.map(({ outline }) => {
          const inside = wordsIn(picture).find(({ sides }) =>
            isIn(middleOf(sides), sidesOf(outline)),
          );
          return inside?.text;
        });
        expect(chosen).toEqual([`${set.pointers}`, set.value === 0 ? "8" : '"cat"', writer]);
      }
    }
  });

  it("have a caption that counts the false notes", () => {
    const said = SETTINGS.map((set) => {
      const { caption } = scene.frame(scene.duration - 0.1, set);
      return `${set.pointers} ${set.value}: ${caption}`;
    });
    expect(new Set(said)).toEqual(
      new Set([
        "1 0: Still a number: all notes are true.",
        "2 0: Still a number: all notes are true.",
        "3 0: Still a number: all notes are true.",
        "1 1: One pointer: its note changes, too.",
        "2 1: Then the other note is false.",
        "3 1: Then the other 2 notes are false.",
      ]),
    );
  });

  it("change with a click", () => {
    for (const set of SETTINGS) {
      for (const form of FORMS) {
        const { areas } = model({ ...TRY, ...set })[form];
        const isSet = (key: keyof typeof OWN, value: number) =>
          set[key] === value && value !== OWN[key];
        expect(areas.map(({ label, set: values, pressed }) => [label, values, pressed])).toEqual([
          ["1 pointer", { pointers: 1 }, isSet("pointers", 1)],
          ["2 pointers", { pointers: 2 }, isSet("pointers", 2)],
          ["3 pointers", { pointers: 3 }, isSet("pointers", 3)],
          ["Write 8", { value: 0 }, isSet("value", 0)],
          ['Write "cat"', { value: 1 }, isSet("value", 1)],
          ...["p", "q", "r"]
            .slice(0, set.pointers)
            .map((name, i) => [`Write through ${name}`, { writer: i + 1 }, isSet("writer", i + 1)]),
        ]);
        expect(areas.every(({ tabStop }) => tabStop)).toBe(true);
      }
    }
  });

  it("have each click area around its words", () => {
    for (const form of FORMS) {
      const picture = model({ ...TRY, pointers: 3 })[form];
      const words = picture.areas.map(({ corners }) =>
        wordsIn(picture)
          .filter(({ sides }) => isIn(middleOf(sides), sidesOf(corners)))
          .map(({ text }) => text)
          .join(" "),
      );
      expect(words).toEqual(["1", "2", "3", "8", '"cat"', "p", "q", "r"]);
    }
  });

  it("are there only in the last step, and the answers only at the question", () => {
    for (const shot of FILM.names) {
      for (const form of FORMS) {
        const { areas } = at(shot, form);
        const expected = shot === "ask" ? ANSWERS.length : shot === "try" ? 5 + OWN.pointers : 0;
        expect([shot, areas.length]).toEqual([shot, expected]);
        if (shot === "ask") {
          expect(areas.map(({ label, set }) => [label, set])).toEqual([
            ["7", { guess: 1 }],
            ['"cat"', { guess: 2 }],
            ["nothing", { guess: 3 }],
          ]);
        }
      }
    }
  });
});

describe("the way from one shot to the next one", () => {
  /** The pictures between a shot and the next one. */
  const between = (from: string, form: (typeof FORMS)[number]): readonly Picture[] =>
    Array.from(
      { length: 99 },
      (_, i) => model({ ...TRY, shot: shotOf(from) + (i + 1) / 100 })[form],
    );

  /** The writes of a value, each with its shot, the writer and the other pointer. */
  const WRITES = [
    { from: "ask", program: "two", writer: 1, other: 0 },
    { from: "function", program: "call 2", writer: 1, other: 0 },
    { from: "alone", program: "one", writer: 0, other: null },
    { from: "to text", program: "one", writer: 0, other: null },
    { from: "back", program: "one", writer: 0, other: null },
  ] as const;
  const TYPES = ["number", "text", "empty"] as const;
  /** Which types a box or a note has now, with their strengths. */
  const lookOf = (picture: Picture, thing: string) =>
    TYPES.map((type) => strengthOf(picture, `${thing} ${type}`));
  const hasLabel = (picture: Picture, key: string): boolean =>
    labelsOf(picture).some((label) => label.key === key);

  it("changes the box and the note of the writer together, and only then another note is false", () => {
    for (const form of FORMS) {
      for (const { from, program, writer, other } of WRITES) {
        const pictures = between(from, form);
        for (const picture of pictures) {
          const box = lookOf(picture, `${program} box 0`);
          expect(lookOf(picture, `${program} note ${writer}`)).toEqual(box);
          expect(hasLabel(picture, `${program} false ${writer}`)).toBe(false);
          // The other note is called false only when the box has its new look.
          if (other !== null && hasLabel(picture, `${program} false ${other}`)) {
            expect(Math.max(...box.slice(1))).toBe(1);
            expect(box[0]).toBeLessThan(0.05);
          }
        }
        // One of the pictures has the new color, but the value on its way comes first.
        const old = lookOf(pictures[0] ?? at(from), `${program} box 0`);
        const turns = pictures.findIndex(
          (picture) => `${lookOf(picture, `${program} box 0`)}` !== `${old}`,
        );
        expect(turns).toBeGreaterThan(0);
        if (from !== "back") {
          const box = boxOf(pictures[0] ?? at(from), `${program} box 0 ${TYPES[old.indexOf(1)]}`);
          const card = pictures[turns]?.moving?.surfaces.find(({ key }) => key.startsWith(program));
          // The value is at the box when the box begins to change.
          expect(box.left - sidesOf(card?.outline ?? []).right).toBeLessThan(3);
        }
      }
    }
  });

  it("shows the result of a read only after the value has come", () => {
    for (const form of FORMS) {
      for (const [from, line] of [
        ["new", 1],
        ["false", 4],
      ] as const) {
        const pictures = between(from, form);
        const says = pictures.findIndex((picture) => hasLabel(picture, `two says ${line}`));
        const cards = pictures.slice(0, says + 1).map(({ moving }) => moving?.surfaces.at(0));
        const lefts = cards.flatMap((card) =>
          card === undefined ? [] : [sidesOf(card.outline).left],
        );
        expect(says).toBeGreaterThan(10);
        // The value came to its last place some time before.
        expect(Math.min(...lefts)).toBeCloseTo(lefts.at(-5) ?? 0, 5);
        expect(lefts.length).toBeGreaterThan(10);
      }
    }
  });

  it("lets a second pointer start at the place of the first one", () => {
    const heightOf = ({ surfaces }: Picture, key: string): number => {
      const [, y] = middleOf(sidesOf(surfaces.find((one) => one.key === key)?.outline ?? []));
      return y;
    };
    for (const form of FORMS) {
      for (const [program, from, to] of [
        ["two", "read", "copy"],
        ["shared", "is shared", "second"],
      ] as const) {
        const key = `${program} note 1 number`;
        const [first] = between(from, form).filter((picture) => strengthOf(picture, key) > 0);
        const start = heightOf(at(from, form), `${program} note 0 number`);
        const end = heightOf(at(to, form), key);
        const way = (heightOf(first ?? at(from, form), key) - start) / (end - start);
        expect([program, way < 0.1]).toEqual([program, true]);
      }
    }
  });

  it("has no click areas", () => {
    for (const shot of FILM.names.slice(0, -1)) {
      expect([shot, between(shot, "drawing").flatMap(({ areas }) => areas).length]).toEqual([
        shot,
        0,
      ]);
    }
  });
});

describe("the picture", () => {
  it("has the pointers around the middle of their box", () => {
    for (const [shot] of RUNS.filter(([, count]) => count > 0)) {
      for (const form of FORMS) {
        const picture = at(shot, form);
        // The box is at the right of all notes.
        const typed = typedIn(picture).toSorted((one, other) => one.sides.left - other.sides.left);
        const heights = typed.map(({ sides }) => middleOf(sides)[1]);
        const [ys, middle] = [heights.slice(0, -1), heights.at(-1) ?? 0];
        const mean = ys.reduce((sum, y) => sum + y, 0) / ys.length;
        // One pointer of two stands at the upper place, before the second one comes.
        const waits = ys.length === 1 && (shot.includes("share") || ["new", "read"].includes(shot));
        expect([shot, waits ? mean < middle : Math.abs(mean - middle) < 0.1]).toEqual([shot, true]);
      }
    }
  });

  it("has room beside each word in a box and in a note, and light words only on a dark box", () => {
    for (const shot of FILM.names) {
      for (const form of FORMS) {
        const picture = at(shot, form);
        for (const { text, tone, sides } of typedIn(picture)) {
          const [word] = wordsIn(picture).filter(({ sides: inner }) =>
            isIn(middleOf(inner), sides),
          );
          const { left = 0, right = 0 } = word?.sides ?? {};
          const room = Math.min(left - sides.left, sides.right - right);
          expect([shot, text, room > 0.05 * (sides.right - sides.left)]).toEqual([
            shot,
            text,
            true,
          ]);
          expect([text, word?.label.parts.map((part) => part.tone)]).toEqual([
            text,
            [tone === "empty" ? "ink" : "dark"],
          ]);
        }
      }
    }
  });

  it("has cream only for the number of the false notes", () => {
    expect([tones.number, tones.text, tones.answer]).toEqual(["sym-1", "sym-2", "sym-3"]);
    for (const shot of FILM.names) {
      for (const form of FORMS) {
        const { surfaces, lines, dots, labels } = at(shot, form);
        const cream = labels.filter(({ parts }) => parts.some(({ tone }) => tone === "answer"));
        const hasCount = ["false", "read again", "back", "freed", "try"].includes(shot);
        expect([shot, cream.map(textIn).join()]).toEqual([
          shot,
          expect.stringMatching(hasCount ? /^\d$/ : /^$/),
        ]);
        expect([...surfaces, ...lines, ...dots].some(({ tone }) => tone === "answer")).toBe(false);
      }
    }
  });

  it("keeps a line in the code bright from the question on", () => {
    for (const { params: p } of PLAYED) {
      if (p.shot >= shotOf("ask") && p.shot <= shotOf("write")) {
        const line = model(p).drawing.labels.find(({ key }) => key === "two line 3");
        const light = line?.parts.map(({ tone }) => (typeof tone === "string" ? 1 : tone.k)) ?? [];
        expect(Math.min(...light)).toBeGreaterThan(0.6);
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
      const pictures = PLAYED.map(({ params: p }) => model(p)[form]);
      expect(flashesIn(pictures, 5)).toEqual([]);
    }
  });

  it("shows no box and no note through another one while its type changes", () => {
    for (const { params: p } of PLAYED) {
      const picture = model(p).drawing;
      for (const thing of ["two box 0", "two note 0", "two note 1", "one box 0", "one note 0"]) {
        const parts = ["number", "text", "empty"].map((type) =>
          strengthOf(picture, `${thing} ${type}`),
        );
        const both = parts.filter((strength) => strength > 0);
        expect(
          both.length === 2 ? Math.max(...both) > 0.99 * strengthNow(picture, thing) : true,
        ).toBe(true);
      }
    }
  });

  const expectInOrder = (p: PointerParams) => {
    const { drawing, tall } = model(p);
    expect(outsideOf(drawing, 800 / 9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
    for (const picture of [drawing, tall]) {
      expect(textsOnTexts(picture)).toEqual([]);
      expect(doubleKeys(picture)).toEqual([]);
      expect(notesOnPills(picture, ["answer", "pointers", "value"])).toEqual([]);
    }
  };

  it("stays inside of its edges, and no text lies on another one", () => {
    for (const [i, { params: p }] of PLAYED.entries()) {
      if (i % 3 === 0) {
        expectInOrder(p);
      }
    }
    for (const set of SETTINGS) {
      expectInOrder({ ...TRY, ...set });
    }
  });

  it("has each text in a box or outside of it, but not on its edge", () => {
    const pictures = [
      ...FILM.names.map((shot) => ({ ...TRY, shot: shotOf(shot) })),
      ...SETTINGS.map((set) => ({ ...TRY, ...set })),
    ];
    for (const p of pictures) {
      for (const form of FORMS) {
        const picture = model(p)[form];
        for (const text of labelsOf(picture)) {
          const [[left, top], [right, bottom]] = lettersOf(text);
          for (const { key, outline } of picture.surfaces) {
            const box = sidesOf(outline);
            const apart =
              left > box.right || right < box.left || top > box.bottom || bottom < box.top;
            const inside = isIn([left, top], box) && isIn([right, bottom], box);
            expect([p.shot, form, text.key, key, apart || inside]).toEqual([
              p.shot,
              form,
              text.key,
              key,
              true,
            ]);
          }
        }
      }
    }
  });

  it("says the same words in both forms", () => {
    const allIn = (picture: Picture) =>
      labelsOf(picture)
        .filter(({ strength }) => strength > 0.99)
        .map(textIn)
        .join(" ");
    for (const shot of FILM.names) {
      expect(allIn(at(shot, "tall"))).toBe(allIn(at(shot)));
    }
  });
});
/** How strong the words above or in a program are: the program itself can be on its way in or out. */
function strengthNow(picture: Picture, thing: string): number {
  const [program] = thing.split(" ");
  return Math.max(
    ...picture.labels
      .filter(({ key }) => key === `${program} line 0`)
      .map(({ strength }) => strength),
    0,
  );
}

describe("the words", () => {
  const story: Readonly<Record<string, readonly (readonly [caption: string, shot: string])[]>> = {
    note: [
      ["p points to a box with a number.", "new"],
      ["So the program can read it.", "read"],
    ],
    two: [
      ["q = p makes a second pointer.", "copy"],
      ["q writes a text. What does p find?", "ask"],
      ["The text: there is only one box.", "write"],
      ["But now the note of p is false.", "false"],
      ["So *p + 1 adds 1 to a text.", "read again"],
    ],
    function: [
      ["Can a check change both notes?", "function"],
      ["The write is the same in both calls.", "written"],
      ["Two boxes: both notes are true.", "apart"],
      ["One box: the note of p is false.", "same"],
    ],
    alone: [
      ["Alone, p may change the type.", "alone"],
      ["Its note changes with the box.", "to text"],
      ["It can change again and again.", "back"],
      ["free(p) changes the type, too.", "freed"],
    ],
    share: [
      ["share(p) allows a second pointer.", "is shared"],
      ["After share(p), the type is fixed.", "second"],
      ["A new number is fine.", "same type"],
      ["But a text is refused.", "lists"],
    ],
    try: [["Then the other note is false.", "try"]],
  };

  it("tell the story, and each caption has its picture", () => {
    for (const { id } of scene.steps) {
      expect([id, captionsOf(scene, id)]).toEqual([id, story[id]?.map(([caption]) => caption)]);
    }
    const pairs = Object.values(story).flat();
    expect([...restsOf(scene)]).toEqual(pairs.map(([caption, shot]) => [caption, shotOf(shot)]));
  });

  it("answer the person", () => {
    const asks = PLAYED.filter(({ caption }) => caption === "q writes a text. What does p find?");
    const t = (asks.at(-1)?.t ?? 0) + 1;
    const after = [{}, { guess: 1 }, { guess: 2 }, { guess: 3 }];
    expect(ANSWERS).toEqual(["7", '"cat"', "nothing"]);
    expect(after.map((set) => scene.frame(t, set).caption)).toEqual([
      "The text: there is only one box.",
      "No, the text: there is one box.",
      "Right: there is only one box.",
      "No, the text: there is one box.",
    ]);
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
      "type: p points to a box with a number.",
      "read: So the program can read it.",
      "copy: q = p makes a second pointer.",
      "wrong: But now the note of p is false.",
      "again: So *p + 1 adds 1 to a text.",
      "outside: Can a check change both notes?",
      "apart: Two boxes: both notes are true.",
      "same: One box: the note of p is false.",
      "alone: Its note changes with the box.",
      "alone: It can change again and again.",
      "empty: free(p) changes the type, too.",
      "shared: share(p) allows a second pointer.",
      "fixed: A new number is fine.",
      "price: But a text is refused.",
      "lists: But a text is refused.",
    ]);
  });

  it("have the values of the programs", () => {
    const [read] = pointersIn(at("read"));
    expect(NOTES.read[1]).toContain(`Here it is ${read?.value}`);
    expect(NOTES.fixed[0]).toContain(`${pointersIn(at("same type"))[0]?.value} is a number`);
  });
});
