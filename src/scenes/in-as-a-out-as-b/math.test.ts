import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing } from "../../math/drawing";
import { captionsOf } from "../../test/film";
import {
  boxOf,
  doubleKeys,
  jumpsOf,
  labelsOf,
  lettersOf,
  outsideOf,
  strengthOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { model, type SwitchParams, type Tone } from "./math";
import { FILM, shotOf } from "./math/film";
import {
  calls,
  goesTo,
  type Machine,
  type Move,
  makes,
  returns,
  steps,
  stopped,
  stops,
  writes,
} from "./math/machine";
import type { Picked } from "./math/turns";
import { scene } from "./scene";

/** The programs once more, by hand. */
const NAMES = ["Music", "Game", "Mail"] as const;
type Name = (typeof NAMES)[number];

const NO_TURN: Picked = { from: 0, to: 0, music: 0, game: 0, mail: 0 };
const NOTHING: SwitchParams = { shot: 0, next: 0, ...NO_TURN };
const at = (shot: string, more: Partial<SwitchParams> = {}): SwitchParams => ({
  ...NOTHING,
  shot: shotOf(shot),
  ...more,
});
const LAST = FILM.names.length - 1;
const formsOf = (p: SwitchParams) => {
  const { drawing, tall } = model(p);
  return [
    { picture: drawing, right: 88.9 },
    { picture: tall, right: 40 },
  ];
};

/**
 * A second way to calculate, without a pile: each program is a generator, and each generator has its
 * own place to go on. `yield` is the switch.
 */
function* threadOf(name: Name, first: number, log: string[]): Generator<undefined, never> {
  for (let step = first; ; step++) {
    log.push(`${name} ${step}`);
    yield;
  }
}

const START: Machine = {
  at: "Game",
  does: { program: "Game", step: 13 },
  piles: { Music: stopped("Music", 7), Game: [], Mail: stopped("Mail", 1) },
};
/** All of a turn: the program stops, the kernel switches to a program, and this one goes on. */
const turnOf =
  (program: Name): Move =>
  (now) =>
    [stops, calls, goesTo(program), returns, returns].reduce((state, move) => move(state), now);
const turnsArbitrary = fc.array(fc.constantFrom(...NAMES), { maxLength: 12 });

describe("the machine", () => {
  test.prop([turnsArbitrary])("goes on like programs that have their own place", (turns) => {
    const log: string[] = [];
    const threads = {
      Music: threadOf("Music", 7, log),
      Game: threadOf("Game", 13, log),
      Mail: threadOf("Mail", 1, log),
    };
    threads.Game.next();
    let now = START;
    const seen = ["Game 13"];
    for (const to of turns) {
      threads[to].next();
      now = turnOf(to)(now);
      const { does } = now;
      seen.push(does === "kernel" ? "kernel" : `${does.program} ${does.step}`);
      // Each program that does not run has two notes, and the upper one is the same for all.
      for (const name of NAMES) {
        const kinds = now.piles[name]?.map((note) => (note === "after switch" ? note : "place"));
        expect(kinds).toEqual(name === to ? [] : ["place", "after switch"]);
      }
    }
    expect(seen).toEqual(log);
  });

  it("goes back to the caller if the CPU stays on its pile", () => {
    const now = returns(returns(calls(stops(START))));
    expect(now).toEqual({ ...START, does: { program: "Game", step: 14 } });
  });

  it("moves no note when the CPU goes to another pile", () => {
    const called = calls(stops(START));
    expect(goesTo("Music")(called)).toEqual({ ...called, at: "Music" });
  });

  it("stops with an error if a move is not possible", () => {
    const kernel = stops(START);
    expect(() => returns(START)).toThrow("Only the kernel");
    expect(() => calls(START)).toThrow("Only the kernel");
    expect(() => goesTo("Music")(START)).toThrow("Only the kernel");
    expect(() => makes("Mail")(START)).toThrow("Only the kernel");
    expect(() => writes("Mail")(START)).toThrow("Only the kernel");
    expect(() => steps(kernel)).toThrow("The kernel runs");
    expect(() => stops(kernel)).toThrow("The kernel runs");
    expect(() => goesTo("Mail")({ ...kernel, piles: { ...kernel.piles, Mail: null } })).toThrow(
      "There is no pile of Mail.",
    );
    // A new program with an empty pile: the return finds nothing.
    const moved = goesTo("Mail")(calls(makes("Mail")(kernel)));
    expect(() => returns(moved)).toThrow("The pile has no note.");
    const written = goesTo("Mail")(calls(writes("Mail")(kernel)));
    expect(returns(returns(written)).does).toEqual({ program: "Mail", step: 1 });
  });
});

const middleOf = (picture: Drawing<Tone>, key: string): readonly [number, number] => {
  const { left, right, top, bottom } = boxOf(picture, key);
  return [(left + right) / 2, (top + bottom) / 2];
};
const surfaceOf = ({ surfaces }: Drawing<Tone>, key: string) =>
  surfaces.find((surface) => surface.key === key);
/** The pills: the programs, the kernel, and the notes of the calls. */
const PILLS = [...NAMES, "Kernel", ...NAMES.map((name) => `call ${name}`)];
const pillsIn = (picture: Drawing<Tone>) => PILLS.filter((key) => surfaceOf(picture, key));
/** The words in a pill, from left to right. */
const wordsIn = (picture: Drawing<Tone>, key: string): string => {
  const { left, right, top, bottom } = boxOf(picture, key);
  return labelsOf(picture)
    .map((text) => ({ words: textOf(picture, text.key) ?? "", box: lettersOf(text) }))
    .filter(
      ({ box: [[x, y], [toX, toY]] }) => x >= left && toX <= right && y >= top && toY <= bottom,
    )
    .sort((a, b) => a.box[0][0] - b.box[0][0])
    .map(({ words }) => words)
    .join(" ");
};
const isInside = (picture: Drawing<Tone>, inner: string, outer: string): boolean => {
  const [a, b] = [boxOf(picture, inner), boxOf(picture, outer)];
  return a.left > b.left && a.right < b.right && a.top > b.top && a.bottom < b.bottom;
};

/**
 * Where everything is, read from the picture: the pile below the CPU and what is on the CPU, and then
 * the notes of each pile, from below.
 */
function seenIn(picture: Drawing<Tone>): string {
  const x = middleOf(picture, "cpu")[0];
  const piles = NAMES.filter((name) => surfaceOf(picture, `pile ${name}`));
  const below = piles.filter((name) => Math.abs(middleOf(picture, `pile ${name}`)[0] - x) < 0.01);
  const pills = pillsIn(picture);
  const onCpu = pills.filter((key) => isInside(picture, key, "cpu"));
  const inPiles = piles.map((name) =>
    pills
      .filter((key) => isInside(picture, key, `pile ${name}`))
      .sort((a, b) => middleOf(picture, b)[1] - middleOf(picture, a)[1])
      .map((key) => wordsIn(picture, key))
      .join(", "),
  );
  const all = [
    ...onCpu,
    ...piles.flatMap((n) => pills.filter((key) => isInside(picture, key, `pile ${n}`))),
  ];
  expect(all.length).toBe(pills.length);
  return [`${below.join()}: ${onCpu.map((key) => wordsIn(picture, key)).join()}`, ...inPiles].join(
    " | ",
  );
}

/** The words of the texts whose key starts so, in the order of the picture. */
const wordsOf = (picture: Drawing<Tone>, start: string): string[] =>
  labelsOf(picture)
    .filter(({ key }) => key.startsWith(start))
    .map(({ key }) => textOf(picture, key) ?? "");
/** The piles whose notes are bright. */
const brightIn = (picture: Drawing<Tone>): string[] =>
  NAMES.filter((name) => {
    const notes = pillsIn(picture).filter(
      (key) => surfaceOf(picture, `pile ${name}`) && isInside(picture, key, `pile ${name}`),
    );
    const lights = new Set(notes.map((key) => surfaceOf(picture, key)?.light));
    expect(lights.size).toBeLessThanOrEqual(1);
    return lights.has(1);
  });

const params = fc.record({
  shot: fc.double({ min: 0, max: LAST, noNaN: true }),
  next: fc.integer({ min: 0, max: 2 }),
  from: fc.integer({ min: 0, max: 3 }),
  to: fc.integer({ min: 0, max: 3 }),
  music: fc.integer({ min: 0, max: 20 }),
  game: fc.integer({ min: 0, max: 20 }),
  mail: fc.integer({ min: 0, max: 20 }),
});

describe("the picture", () => {
  const S = "After switch";
  it.each<[shot: string, seen: string, bright: Name[], arrow: string]>([
    ["start", `Game: Game 7 | Music 5, ${S} | `, [], ""],
    ["step 8", `Game: Game 8 | Music 5, ${S} | `, [], ""],
    ["it rings", `Game: Kernel | Music 5, ${S} | Game 9`, ["Game"], ""],
    ["words", `Game: Kernel | Music 5, ${S} | Game 9`, ["Game"], ""],
    ["it works", `Game: Kernel | Music 5, ${S} | Game 9`, ["Game"], ""],
    ["back", `Game: Game 9 | Music 5, ${S} | `, [], ""],
    ["step 10", `Game: Game 10 | Music 5, ${S} | `, [], ""],
    ["it rings again", `Game: Kernel | Music 5, ${S} | Game 11`, ["Game"], ""],
    ["it picks", `Game: Kernel | Music 5, ${S} | Game 11`, ["Music", "Game"], ""],
    ["it calls", `Game: Kernel | Music 5, ${S} | Game 11, ${S}`, ["Music", "Game"], ""],
    ["it moves", `Music: Kernel | Music 5, ${S} | Game 11, ${S}`, ["Music"], ""],
    ["map", `Music: Kernel | Music 5, ${S} | Game 11, ${S}`, ["Music"], ""],
    ["ask", `Music: Kernel | Music 5, ${S} | Game 11, ${S}`, ["Music"], ""],
    ["answer", `Music: Kernel | Music 5, ${S} | Game 11, ${S}`, ["Music"], "Game to Music"],
    ["first return", `Music: Kernel | Music 5 | Game 11, ${S}`, ["Music"], "Game to Music"],
    ["music", `Music: Music 5 |  | Game 11, ${S}`, [], "Game to Music"],
    ["step 6", `Music: Music 6 |  | Game 11, ${S}`, [], "Game to Music"],
    ["still open", `Music: Music 6 |  | Game 11, ${S}`, ["Game"], ""],
    ["music stops", `Music: Kernel | Music 7 | Game 11, ${S}`, ["Music"], ""],
    ["music calls", `Music: Kernel | Music 7, ${S} | Game 11, ${S}`, ["Music", "Game"], ""],
    ["it moves back", `Game: Kernel | Music 7, ${S} | Game 11, ${S}`, ["Game"], "Music to Game"],
    ["old call", `Game: Kernel | Music 7, ${S} | Game 11`, ["Game"], "Music to Game"],
    ["game", `Game: Game 11 | Music 7, ${S} | `, [], "Music to Game"],
    ["step 12", `Game: Game 12 | Music 7, ${S} | `, [], "Music to Game"],
    ["key", `Game: Kernel | Music 7, ${S} | Game 13`, ["Game"], ""],
    ["mail comes", `Game: Kernel | Music 7, ${S} | Game 13 | `, [], ""],
    ["by hand", `Game: Kernel | Music 7, ${S} | Game 13 | Mail 1, ${S}`, ["Mail"], ""],
    ["game calls", `Game: Kernel | Music 7, ${S} | Game 13, ${S} | Mail 1, ${S}`, ["Mail"], ""],
    [
      "it moves on",
      `Mail: Kernel | Music 7, ${S} | Game 13, ${S} | Mail 1, ${S}`,
      ["Mail"],
      "Game to Mail",
    ],
    [
      "mail returns",
      `Mail: Kernel | Music 7, ${S} | Game 13, ${S} | Mail 1`,
      ["Mail"],
      "Game to Mail",
    ],
    ["mail", `Mail: Mail 1 | Music 7, ${S} | Game 13, ${S} | `, [], "Game to Mail"],
    ["step 2", `Mail: Mail 2 | Music 7, ${S} | Game 13, ${S} | `, [], "Game to Mail"],
    ["mail stops", `Mail: Kernel | Music 7, ${S} | Game 13, ${S} | Mail 3`, ["Mail"], ""],
    ["mail calls", `Mail: Kernel | Music 7, ${S} | Game 13, ${S} | Mail 3, ${S}`, ["Mail"], ""],
    ["alike", `Mail: Kernel | Music 7, ${S} | Game 13, ${S} | Mail 3, ${S}`, [...NAMES], ""],
    ["try", `Mail: Kernel | Music 7, ${S} | Game 13, ${S} | Mail 3, ${S}`, [...NAMES], ""],
  ])("shows at the shot %s where the CPU is, and all notes", (shot, seen, bright, arrow) => {
    for (const { picture } of formsOf(at(shot))) {
      expect(seenIn(picture)).toBe(seen);
      expect(brightIn(picture)).toEqual(bright);
      expect(arrowIn(picture)).toBe(arrow);
      const names = seen.split(" | ").length === 4 ? [...NAMES] : ["Music", "Game"];
      expect(wordsOf(picture, "name ")).toEqual(names);
      expect(textOf(picture, "cpu name")).toBe("CPU");
      const cpuName = labelsOf(picture).find(({ key }) => key === "cpu name");
      const [[x], [, y]] = lettersOf(cpuName ?? expect.fail("The CPU has no name."));
      expect(x).toBeCloseTo(boxOf(picture, "cpu").left, 0);
      expect(y).toBeLessThan(boxOf(picture, "cpu").top);
    }
  });
  it("has no other shot", () => {
    expect(FILM.names.length).toBe(36);
  });

  /** The arrow in the row of the CPU: from which pile it comes, and to which one the CPU went. */
  function arrowIn(picture: Drawing<Tone>): string {
    const arrow = surfaceOf(picture, "arrow");
    if (arrow === undefined) {
      return "";
    }
    const [box, cpu] = [boxOf(picture, "arrow"), boxOf(picture, "cpu")];
    // The pictures at rest: the head is at the CPU and does not touch it, and the arrow is in its row.
    const isLeft = box.right < cpu.left;
    const [near, far] = isLeft
      ? [cpu.left - box.right, box.left]
      : [box.left - cpu.right, box.right];
    expect(near).toBeGreaterThan(1);
    expect(near).toBeLessThan(4);
    expect((box.top + box.bottom) / 2).toBeCloseTo(middleOf(picture, "cpu")[1]);
    // The end with the head has more places than the other one.
    const xs = arrow.outline.map(([x]) => x);
    const count = (x: number) => xs.filter((one) => Math.abs(one - x) < 0.01).length;
    expect(count(isLeft ? box.right : box.left)).toBe(1);
    expect(count(isLeft ? box.left : box.right)).toBe(2);
    expect(arrow.tone).toBe("answer");
    const pileAt = (x: number) =>
      NAMES.find((name) => {
        const { left, right } = boxOf(picture, `pile ${name}`);
        return left < x && x < right;
      });
    return `${pileAt(far)} to ${pileAt(middleOf(picture, "cpu")[0])}`;
  }

  test.prop([params])("shows each part one time, and in the picture", (p) => {
    for (const { picture, right } of formsOf(p)) {
      expect(doubleKeys(picture)).toEqual([]);
      expect(outsideOf(picture, right)).toEqual([]);
    }
  });

  test.prop([params])(
    "has one color for the programs, one for the kernel, and cream only for the arrow",
    (p) => {
      for (const { picture } of formsOf(p)) {
        for (const { key, tone } of picture.surfaces) {
          const isProgram = NAMES.some((name) => name === key);
          expect(tone === "program").toBe(isProgram);
          expect(tone === "kernel").toBe(key === "Kernel" || key.startsWith("call "));
          expect(tone === "answer").toBe(key === "arrow");
        }
        expect(
          picture.labels.every(({ parts }) => parts.every(({ tone }) => tone !== "answer")),
        ).toBe(true);
      }
    },
  );

  it("has dark words on a bright surface, and light words on a quiet one", () => {
    for (const name of FILM.names) {
      for (const { picture } of formsOf(at(name))) {
        for (const key of pillsIn(picture)) {
          const light = surfaceOf(picture, key)?.light ?? Number.NaN;
          const inks = labelsOf(picture)
            .filter((label) => label.key.startsWith(`${key} `))
            .flatMap(({ parts }) => parts.map(({ tone }) => tone));
          expect(new Set(inks)).toEqual(new Set([light === 1 ? "dark" : "text"]));
        }
      }
    }
  });

  it("rests with no part half gone", () => {
    for (const name of FILM.names) {
      for (const { picture } of formsOf(at(name))) {
        const parts = [...labelsOf(picture), ...picture.surfaces];
        expect(parts.filter(({ strength }) => strength !== 1)).toEqual([]);
      }
    }
  });

  /** The film in small steps, in one of the forms. */
  const STEPS = 40;
  const filmIn = (form: "drawing" | "tall") =>
    Array.from({ length: LAST * STEPS + 1 }, (_, n) => {
      const shot = n / STEPS;
      return { shot, picture: model({ ...NOTHING, shot })[form] };
    });

  describe.each(["drawing", "tall"] as const)("in motion: %s", (form) => {
    const film = filmIn(form);

    it("lets nothing come or go at once", () => {
      expect(jumpsOf((shot) => model({ ...NOTHING, shot })[form], LAST, "lines too")).toEqual([]);
    });

    it("has no text on another text", () => {
      const found = film.flatMap(({ shot, picture }) =>
        textsOnTexts(picture).map((texts) => `${texts} before ${FILM.names[Math.ceil(shot)]}`),
      );
      expect([...new Set(found)]).toEqual([]);
    });

    it("lets no pill go over another one, except a note that comes out of the kernel", () => {
      const touching = new Set<string>();
      for (const { shot, picture } of film) {
        const seen = pillsIn(picture).filter((key) => strengthOf(picture, key) > 0.15);
        seen.forEach((key, i) => {
          for (const other of seen.slice(i + 1)) {
            const [a, b] = [boxOf(picture, key), boxOf(picture, other)];
            const isApart =
              a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
            if (!isApart && !(key === "Kernel" && other.startsWith("call "))) {
              touching.add(`${key} on ${other} before ${FILM.names[Math.ceil(shot)]}`);
            }
          }
        });
      }
      expect([...touching]).toEqual([]);
    });

    it("lets nothing jump to a place", () => {
      const jumps = new Set<string>();
      film.slice(1).forEach(({ shot, picture }, n) => {
        const before = film[n]?.picture ?? picture;
        const keys = [...PILLS, "cpu"].filter((key) =>
          [picture, before].every((d) => surfaceOf(d, key)),
        );
        for (const key of keys) {
          const [[ax, ay], [bx, by]] = [middleOf(before, key), middleOf(picture, key)];
          if (Math.hypot(ax - bx, ay - by) > 130 / STEPS) {
            jumps.add(`${key} before ${FILM.names[Math.ceil(shot)]}`);
          }
        }
      });
      expect([...jumps]).toEqual([]);
    });

    it("moves the CPU only to the side, and only in a switch", () => {
      const moving = film.slice(1).filter(({ picture }, n) => {
        const before = film[n]?.picture ?? picture;
        const [[x, y], [toX, toY]] = [middleOf(before, "cpu"), middleOf(picture, "cpu")];
        expect(toY).toBe(y);
        return Math.abs(x - toX) > 0.001;
      });
      expect([...new Set(moving.map(({ shot }) => FILM.names[Math.ceil(shot)]))]).toEqual([
        "it moves",
        "it moves back",
        "it moves on",
      ]);
    });

    it("lets no arrow touch the CPU", () => {
      const ways = film.filter(({ picture }) => surfaceOf(picture, "arrow"));
      expect(ways.length).toBeGreaterThan(STEPS);
      for (const { picture } of ways) {
        const [arrow, cpu] = [boxOf(picture, "arrow"), boxOf(picture, "cpu")];
        expect(Math.max(arrow.left - cpu.right, cpu.left - arrow.right)).toBeGreaterThan(1);
      }
    });

    it("writes the notes of the mail in its pile, and not on the way", () => {
      const writing = film.filter(
        ({ shot }) => shot > shotOf("mail comes") && shot <= shotOf("by hand"),
      );
      for (const { picture } of writing) {
        expect(isInside(picture, "Mail", "pile Mail")).toBe(true);
        expect(isInside(picture, "call Mail", "pile Mail")).toBe(true);
      }
    });
  });

  // The words are here once more, because a wrong note is a wrong lesson.
  it.each<[string, string[]]>([
    ["words", ["Pile: kernel stack.", "Note: saved registers."]],
    ["map", ["The kernel also changes", "to the memory map of the music."]],
    ["step 6", ["Some kernels switch to a scheduler first."]],
    ["still open", ["A program that waits for a disk", "stops in the same call."]],
    ["by hand", ["In real kernels, the upper note", "names a small start function."]],
  ])("has at the shot %s this note", (shot, note) => {
    const [wide, tall] = formsOf(at(shot)).map(({ picture }) => picture);
    expect(wide && wordsOf(wide, "note ").join(" ")).toBe(note.join(" "));
    expect(tall && wordsOf(tall, "note ")).toEqual(note);
  });
  it("has no other note", () => {
    const shots = FILM.names.filter((name) =>
      formsOf(at(name)).some(({ picture }) => wordsOf(picture, "note ").length > 0),
    );
    expect(shots).toEqual(["words", "map", "step 6", "still open", "by hand"]);
  });
});

describe("the question and the choice", () => {
  const areasIn = (picture: Drawing<Tone>) =>
    picture.areas.map(({ label, set, pressed }) => [label, set, pressed]);

  it("asks with the names of the two programs", () => {
    for (const { picture } of formsOf(at("ask"))) {
      expect(areasIn(picture)).toEqual([
        ["Music", { next: 1 }, undefined],
        ["Game", { next: 2 }, undefined],
      ]);
    }
    expect([0, 1, 2].map((next) => model(at("ask", { next })).said)).toEqual([
      null,
      "Music",
      "Game",
    ]);
  });

  it("has areas only at the question and in the last step", () => {
    const shots = FILM.names.filter((name) =>
      formsOf(at(name)).some(({ picture }) => picture.areas.length > 0),
    );
    expect(shots).toEqual(["ask", "try"]);
    // A button that is still on its way takes no click.
    for (const shot of shots.map(shotOf)) {
      for (const { picture } of formsOf({ ...NOTHING, shot: shot - 0.1 })) {
        expect(picture.areas).toEqual([]);
      }
    }
  });

  /** The areas of the last step after these turns, the same in both forms. */
  const turnsAt = (picked: Picked) => {
    const [wide, tall] = formsOf(at("try", picked)).map(({ picture }) => picture.areas);
    const plain = (areas = wide) => areas?.map(({ corners: _, ...rest }) => rest);
    expect(plain(wide)).toEqual(plain(tall));
    return wide ?? [];
  };

  // The person clicks again and again. The machine does each turn, one move after the other.
  test.prop([fc.array(fc.constantFrom(...NAMES), { minLength: 1, maxLength: 20 })])(
    "shows after each click what the machine does",
    (clicks) => {
      let now: Machine = {
        at: "Mail",
        does: "kernel",
        piles: { Music: stopped("Music", 7), Game: stopped("Game", 13), Mail: stopped("Mail", 3) },
      };
      let picked = NO_TURN;
      for (const to of clicks) {
        const areas = turnsAt(picked);
        expect(areas.map(({ label }) => label)).toEqual([...NAMES]);
        // Each click is a turn, also a click on the program that is on the CPU.
        expect(areas.filter(({ pressed, startsAgain }) => pressed || startsAgain)).toEqual([]);
        picked = { ...NO_TURN, ...areas.find(({ label }) => label === to)?.set };
        const before = now.at;
        now = now.does === "kernel" ? returns(returns(goesTo(to)(now))) : turnOf(to)(now);
        const { does } = now;
        if (does === "kernel") {
          throw new Error("The kernel still runs.");
        }
        expect(model(at("try", picked)).turn).toMatchObject({ from: before, to, step: does.step });
        const notes = NAMES.map((name) =>
          (now.piles[name] ?? [])
            .map((one) => (one === "after switch" ? "After switch" : `${one.program} ${one.step}`))
            .join(", "),
        );
        for (const { picture } of formsOf(at("try", picked))) {
          expect(seenIn(picture)).toBe([`${to}: ${to} ${does.step}`, ...notes].join(" | "));
          expect(brightIn(picture)).toEqual(NAMES.filter((name) => name !== to));
          expect(surfaceOf(picture, "arrow") === undefined).toBe(before === to);
          expect(wordsOf(picture, "note ").join(" ")).toBe(
            before === to
              ? "If the program stays, many kernels do not call switch."
              : "Each new click: the timer rings, and the kernel calls switch.",
          );
          for (const { key, corners } of picture.areas) {
            expect(surfaceOf(picture, key)?.outline).toEqual(corners);
          }
        }
        const words = scene.frame(scene.duration - 0.1, picked).caption;
        const name = to.toLowerCase();
        expect(words).toBe(
          before === to
            ? `It stays: the ${name} goes on at ${does.step}.`
            : `The ${name} goes on at step ${does.step}.`,
        );
      }
    },
  );

  it("starts again after many turns, and does not end with no way to go on", () => {
    // A program goes on after the first click, and then it has 20 more turns.
    for (const label of NAMES) {
      let picked = NO_TURN;
      const again = Array.from({ length: 22 }, () => {
        const area = turnsAt(picked).find((one) => one.label === label);
        picked = { ...NO_TURN, ...area?.set };
        // The controls let each of these values through.
        expect(scene.frame(scene.duration - 0.1, picked).params).toMatchObject(picked);
        return area?.startsAgain === true;
      });
      expect(again).toEqual(again.map((_, i) => i === 21));
      expect(picked).toEqual({ ...NO_TURN, from: 3, to: NAMES.indexOf(label) + 1 });
    }
  });
});

describe("the words", () => {
  /** All shots at which the film rests with a caption, and all captions on the way to a shot. */
  const rests = new Map<string, Set<string>>();
  const ways = new Map<string, Set<string>>();
  const add = (to: Map<string, Set<string>>, key: string, value: string) =>
    to.set(key, (to.get(key) ?? new Set()).add(value));
  const STEP = 0.05;
  const frames = Array.from({ length: Math.floor(scene.duration / STEP) }, (_, i) => {
    const { caption, params: now } = scene.frame(i * STEP, {});
    return { caption, shot: now.shot ?? Number.NaN };
  });
  frames.forEach(({ caption, shot }, i) => {
    const name = FILM.names[Math.ceil(shot)] ?? "";
    if (!Number.isInteger(shot)) {
      add(ways, name, caption);
    } else if (frames[i - 1]?.shot === shot && frames[i + 1]?.shot === shot) {
      add(rests, caption, name);
    }
  });

  // A caption must be true at each of its shots, not only at the last one.
  it.each<[string, string[]]>([
    ["The game runs, step after step.", ["start", "step 8"]],
    ["The timer rings: the game stops.", ["it rings"]],
    ["A note says: go on with step 9.", ["words"]],
    ["The kernel uses the game's pile.", ["it works"]],
    ["A return takes the top note.", ["back"]],
    ["So the game goes on at step 9.", ["back"]],
    ["Step 10. The timer rings again.", ["step 10", "it rings again"]],
    ["Now the kernel picks the music.", ["it picks"]],
    ["The music waits: it has two notes.", ["it picks"]],
    ["So it calls a function: switch.", ["it picks"]],
    ["The call leaves a note, as always.", ["it calls"]],
    ["In switch, the CPU changes piles.", ["map"]],
    ["The call returns. Who goes on?", ["ask"]],
    ["The music: the CPU is on its pile.", ["answer"]],
    ["The return takes the top note.", ["first return"]],
    ["Then the kernel returns to step 5.", ["music"]],
    ["In as the game, out as the music.", ["step 6"]],
    ["The game's call did not return yet.", ["still open"]],
    ["The timer rings: the music stops.", ["music stops"]],
    ["The same call, the same move.", ["it moves back"]],
    ["Now the game's call returns.", ["old call"]],
    ["The game goes on at step 11.", ["game"]],
    ["The game sees no gap: 10, then 11.", ["game", "step 12"]],
    ["A key press stops the game, too.", ["key"]],
    ["The kernel makes a program: mail.", ["mail comes"]],
    ["Its pile is new, and empty.", ["mail comes"]],
    ["A return would find no note here.", ["mail comes"]],
    ["So the kernel writes two notes.", ["by hand"]],
    ["As if it had stopped before step 1.", ["by hand"]],
    ["The mail starts with a return.", ["mail"]],
    ["After that, it is like the others.", ["step 2"]],
    ["The timer rings: the mail stops.", ["mail stops"]],
    ["The kernel calls switch for it.", ["mail calls"]],
    ["Now all three piles are alike.", ["alike"]],
    ["Choose where the CPU goes.", ["try"]],
  ])("rests with the words: %s", (caption, shots) => {
    expect([...(rests.get(caption) ?? [])]).toEqual(shots);
  });

  it("has no other caption", () => {
    const all = new Set(frames.map(({ caption }) => caption));
    // Only this one shows on the way, and never at rest.
    expect([...all].filter((caption) => !rests.has(caption))).toEqual([
      "Now switch can go to the mail.",
    ]);
    expect(rests.size).toBe(35);
  });

  it.each([
    ["it rings", "The timer rings: the game stops."],
    ["back", "A return takes the top note."],
    ["it rings again", "Step 10. The timer rings again."],
    ["it calls", "The call leaves a note, as always."],
    ["it moves", "In switch, the CPU changes piles."],
    ["first return", "The return takes the top note."],
    ["music", "Then the kernel returns to step 5."],
    ["music stops", "The timer rings: the music stops."],
    ["music calls", "The same call, the same move."],
    ["it moves back", "The same call, the same move."],
    ["old call", "Now the game's call returns."],
    ["game", "The game goes on at step 11."],
    ["key", "A key press stops the game, too."],
    ["by hand", "So the kernel writes two notes."],
    ["game calls", "Now switch can go to the mail."],
    ["it moves on", "Now switch can go to the mail."],
    ["mail returns", "The mail starts with a return."],
    ["mail", "The mail starts with a return."],
    ["mail stops", "The timer rings: the mail stops."],
    ["mail calls", "The kernel calls switch for it."],
  ])("says on the way to %s: %s", (shot, caption) => {
    expect([...(ways.get(shot) ?? [])]).toEqual([caption]);
  });

  it("answers the answer of the person", () => {
    expect(captionsOf(scene, "call", { next: 1 })).toContain(
      "Yes, the CPU is on the music's pile.",
    );
    expect(captionsOf(scene, "call", { next: 2 })).toContain("No, the CPU is on the music's pile.");
  });
});
