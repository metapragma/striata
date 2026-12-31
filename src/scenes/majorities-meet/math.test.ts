import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing } from "../../math/drawing";
import { expectClose } from "../../test/approx";
import { boxOf, doubleKeys, jumpsOf, outsideOf, textOf } from "../../test/picture";
import { type MeetParams, model } from "./math";
import {
  afterWrite,
  COPIES,
  type Copy,
  canMiss,
  everywhere,
  majorityOf,
  NEW,
  NEXT,
  newestOf,
  OLD,
  type State,
  VALUES,
  type ValueId,
  WRITE_ORDER,
} from "./math/copies";
import { FILM, SAID, shotOf, written } from "./math/film";
import { scene } from "./scene";

/** All groups of a size among the first `count` numbers. */
const groupsOf = (count: number, size: number): readonly (readonly number[])[] =>
  Array.from({ length: 2 ** count }, (_, bits) =>
    Array.from({ length: count }, (_, i) => i).filter((i) => (bits >> i) % 2 === 1),
  ).filter((group) => group.length === size);
const meet = (a: readonly number[], b: readonly number[]): boolean => a.some((i) => b.includes(i));

const groups = fc.subarray([...COPIES]);
const majorities = fc.subarray([...COPIES], { minLength: majorityOf(COPIES.length) });

describe("two groups of copies", () => {
  it("can miss each other exactly if both of them have room in all copies", () => {
    for (let copies = 1; copies <= 6; copies++) {
      for (let write = 1; write <= copies; write++) {
        for (let read = 1; read <= copies; read++) {
          const misses = groupsOf(copies, write).some((writer) =>
            groupsOf(copies, read).some((reader) => !meet(writer, reader)),
          );
          expect(canMiss(copies, write, read), `${write} and ${read} of ${copies}`).toBe(misses);
        }
      }
    }
  });

  test.prop([fc.integer({ min: 1, max: 100 })])(
    "always meet if each is a majority, and one copy less is not enough",
    (copies) => {
      const majority = majorityOf(copies);
      expect(canMiss(copies, majority, majority)).toBe(false);
      expect(canMiss(copies, majority - 1, majority - 1)).toBe(true);
    },
  );
});

describe("a chain of writes", () => {
  test.prop([majorities, majorities, majorities])(
    "gives each reader the last finished write, and each writer a new number",
    (first, second, reader) => {
      const before = everywhere(OLD);
      expect(newestOf(before, first)).toBe(OLD);
      const one = afterWrite(before, first, NEW);
      // The second writer reads its own group first, so it finds the number before its own.
      expect(newestOf(one, second)).toBe(NEW);
      const two = afterWrite(one, second, NEXT);
      expect(newestOf(two, reader)).toBe(NEXT);
    },
  );

  test.prop([groups, groups])("changes the copies of its group and no others", (group, reader) => {
    const state = afterWrite(everywhere(OLD), group, NEW);
    for (const copy of COPIES) {
      expect(state[copy]).toBe(group.includes(copy) ? NEW : OLD);
    }
    expect(newestOf(state, reader)).toBe(reader.length === 0 ? null : meet(group, reader) ? 1 : 0);
  });

  it("has a larger number for each later value", () => {
    const versions = VALUES.map(({ version }) => version);
    expect(versions).toEqual([7, 8, 9]);
    expect(new Set(VALUES.map(({ base }) => base)).size).toBe(VALUES.length);
  });
});

const REST = {
  onlyOld: 0,
  write: 3,
  read1: 0,
  read2: 0,
  read3: 0,
  read4: 0,
  read5: 0,
};
const at = (shot: string, more: Partial<MeetParams> = {}) =>
  model({ ...REST, shot: shotOf(shot), ...more });

const moments: fc.Arbitrary<MeetParams> = fc
  .integer({ min: 0, max: (FILM.names.length - 1) * 20 })
  .map((n) => ({ ...REST, shot: n / 20 }));
const flags = fc.nat(1);
const asking: fc.Arbitrary<MeetParams> = fc.record({
  shot: fc.constant(shotOf("free")),
  onlyOld: fc.constant(0),
  write: fc.integer({ min: 1, max: COPIES.length }),
  read1: flags,
  read2: flags,
  read3: flags,
  read4: flags,
  read5: flags,
});

/** The value that the picture shows on a tile, or null. */
const shown = (picture: Drawing<string>, tile: string): ValueId | null => {
  const found = VALUES.findIndex(({ base }) => textOf(picture, `${tile} ${base}`) === base);
  return found < 0 ? null : (found as ValueId);
};
const surface = ({ surfaces }: Drawing<string>, key: string) =>
  surfaces.find((one) => one.key === key);
const picturesOf = (p: MeetParams) => {
  const { drawing, tall } = model(p);
  return [drawing, tall];
};
const readIn = (picture: Drawing<string>): readonly Copy[] =>
  COPIES.filter((copy) => surface(picture, `answer ${copy}`) !== undefined);
const newIn = (picture: Drawing<string>): readonly Copy[] =>
  COPIES.filter((copy) => surface(picture, `copy ${copy}`)?.light === 1);
/** The value that the reader takes. An old one has its own quiet label. */
const answerIn = (picture: Drawing<string>, name = "answer"): string | undefined =>
  VALUES.map(({ base }) => textOf(picture, `the ${name} ${base}`)).find((one) => one !== undefined);
/** The answer must be bright exactly if no machine has a newer value. */
const expectAnswer = (picture: Drawing<string>, taken: ValueId | null, state: State): void => {
  const word = taken === null ? undefined : VALUES[taken].base;
  const isNewest = taken === newestOf(state, COPIES);
  expect(answerIn(picture)).toBe(isNewest ? word : undefined);
  expect(answerIn(picture, "old answer")).toBe(isNewest ? undefined : word);
};
/** The machines from the left to the right. */
const fromLeft = (picture: Drawing<string>): readonly Copy[] =>
  COPIES.toSorted(
    (a, b) => boxOf(picture, `machine ${a}`).left - boxOf(picture, `machine ${b}`).left,
  );

describe("the picture", () => {
  test.prop([fc.oneof(moments, asking)])("is in its frame, and each key is there once", (p) => {
    const { drawing, tall } = model(p);
    expect(outsideOf(drawing, 88.9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
    expect([drawing, tall].flatMap(doubleKeys)).toEqual([]);
  });

  it("gives the reader what the machine above has, and the newest of these values", () => {
    FILM.names.forEach((_, shot) => {
      for (const picture of picturesOf({ ...REST, shot })) {
        for (const copy of readIn(picture)) {
          const [above, below] = [`copy ${copy}`, `answer ${copy}`];
          expect(shown(picture, below), `${shot}, ${copy}`).toBe(shown(picture, above));
          const [top, bottom] = [boxOf(picture, above), boxOf(picture, below)];
          expectClose(bottom.left, top.left);
          expect(bottom.top).toBeGreaterThan(top.bottom);
        }
        if (answerIn(picture) !== undefined || answerIn(picture, "old answer") !== undefined) {
          const state = Object.fromEntries(
            COPIES.map((copy) => [copy, shown(picture, `copy ${copy}`)]),
          ) as State;
          expectAnswer(picture, newestOf(state, readIn(picture)), state);
        }
      }
    });
  });

  it("says that a write is finished only if the rule of its step is met", () => {
    const need = { one: 1, all: COPIES.length, majority: majorityOf(COPIES.length) };
    const rules = [
      ["write one", need.one],
      ["write one, read", need.one],
      ["write all", need.all],
      ["write all, read", need.all],
      ["all but one", need.all],
      ["on one", need.majority],
      ["on two", need.majority],
      ["on two, read", need.majority],
      ["on two, again", need.majority],
      ["on three", need.majority],
      ["next, writes", need.majority],
    ] as const;
    const saysIt = ({ drawing }: { readonly drawing: Drawing<string> }): boolean =>
      ["said finished", "said open"].some((key) => textOf(drawing, key) !== undefined);
    expect(FILM.names.filter((name) => saysIt(at(name)))).toEqual(rules.map(([shot]) => shot));
    for (const [shot, rule] of rules) {
      const { drawing } = at(shot);
      const finished = newIn(drawing).length >= rule;
      expect(textOf(drawing, "said finished") !== undefined, shot).toBe(finished);
      expect(textOf(drawing, "said open") !== undefined, shot).toBe(!finished);
    }
  });

  it("writes the number of each value beside it, when the numbers are there", () => {
    FILM.names.forEach((name, shot) => {
      for (const picture of picturesOf({ ...REST, shot })) {
        for (const copy of COPIES) {
          for (const tile of [`copy ${copy}`, `answer ${copy}`]) {
            const value = shown(picture, tile);
            const numbers = VALUES.map(({ version }) => textOf(picture, `${tile} ${version}`));
            const isThere = shot >= shotOf("numbers") && value !== null;
            expect(numbers, `${name}, ${tile}`).toEqual(
              VALUES.map(({ version }, id) => (isThere && id === value ? `${version}` : undefined)),
            );
          }
        }
      }
    });
  });

  it("takes both old copies first, and the third one is new", () => {
    for (const picture of picturesOf({ ...REST, shot: shotOf("try two") })) {
      // "Only two are old. Take them."
      const old = COPIES.filter((copy) => shown(picture, `copy ${copy}`) === OLD);
      expect(readIn(picture)).toEqual(old);
      expect(old).toHaveLength(2);
    }
    const { drawing } = at("try three");
    const [third = 0, ...others] = readIn(drawing).filter(
      (copy) => !readIn(at("try two").drawing).includes(copy),
    );
    expect(others).toEqual([]);
    // "The third one must have Rome."
    expect(shown(drawing, `answer ${third}`)).toBe(NEW);
  });

  it("does not read a machine that is off, and all wait without a majority", () => {
    FILM.names.forEach((_, shot) => {
      const { drawing } = model({ ...REST, shot });
      const off = COPIES.filter((copy) => surface(drawing, `hole ${copy}`) !== undefined);
      expect(meet(off, readIn(drawing))).toBe(false);
      const majority = COPIES.length - off.length >= majorityOf(COPIES.length);
      expect(textOf(drawing, "said waits") !== undefined).toBe(!majority);
    });
  });

  it("has sums that agree with the picture and with the rule", () => {
    FILM.names.forEach((_, shot) => {
      const { drawing } = model({ ...REST, shot });
      const copies = COPIES.filter((copy) => surface(drawing, `machine ${copy}`) !== undefined);
      for (const [id, said] of Object.entries(SAID)) {
        const words = textOf(drawing, `said ${id}`);
        if (typeof said === "string" || words === undefined) {
          continue;
        }
        expect(said).toEqual({
          written: newIn(drawing).length,
          read: readIn(drawing).length,
          copies: copies.length,
        });
        const miss = canMiss(said.copies, said.written, said.read);
        expect(words).toBe(
          `${said.written} + ${said.read} is ${miss ? "not " : ""}more than ${said.copies}`,
        );
        expect(meet(newIn(drawing), readIn(drawing)), id).toBe(!miss);
      }
    });
  });

  it("locks the machines that a write asks, until it has written on them", () => {
    const lockedIn = (picture: Drawing<string>) =>
      COPIES.filter((copy) => textOf(picture, `lock ${copy}`) === "locked");
    const { drawing } = at("next, locks");
    expect(lockedIn(drawing)).toEqual(readIn(drawing));
    expect(lockedIn(drawing).length).toBeGreaterThanOrEqual(majorityOf(COPIES.length));
    expect(lockedIn(drawing)).toEqual(newIn(at("next, writes").drawing));
    FILM.names.forEach((name) => {
      const count = lockedIn(at(name).drawing).length;
      expect(count > 0, name).toBe(name === "next, locks");
    });
  });

  it("puts the two groups on two strips that meet in one place", () => {
    for (const picture of picturesOf({ ...REST, shot: shotOf("they meet") })) {
      const [write, read, both] = [
        boxOf(picture, "write"),
        boxOf(picture, "read"),
        boxOf(picture, "both"),
      ];
      const inside = (outer: typeof write, key: string): boolean => {
        const box = boxOf(picture, key);
        return (
          box.left > outer.left &&
          box.right < outer.right &&
          box.top > outer.top &&
          box.bottom < outer.bottom
        );
      };
      expect(COPIES.filter((copy) => inside(write, `copy ${copy}`))).toEqual(newIn(picture));
      expect(readIn(picture).filter((copy) => inside(read, `answer ${copy}`))).toEqual(
        readIn(picture),
      );
      const common = COPIES.filter((copy) => inside(both, `copy ${copy}`));
      expect(common).toEqual(newIn(picture).filter((copy) => readIn(picture).includes(copy)));
      expect(common).toHaveLength(1);
    }
  });
});

describe("the way between two shots", () => {
  it("has no jump: each part comes and goes slowly", () => {
    for (const form of ["drawing", "tall"] as const) {
      expect(jumpsOf((shot) => model({ ...REST, shot })[form], FILM.names.length - 1)).toEqual([]);
    }
  });

  it("never shows an answer through the copy above it", () => {
    for (let shot = 0; shot <= FILM.names.length - 1; shot += 1 / 16) {
      for (const { surfaces } of picturesOf({ ...REST, shot })) {
        const strength = (key: string) => surfaces.find((one) => one.key === key)?.strength ?? 0;
        for (const copy of COPIES.filter((one) => strength(`answer ${one}`) > 0)) {
          const seen = (1 - strength(`hole ${copy}`)) * (1 - strength(`copy ${copy}`));
          expect(seen, `${shot}, ${copy}`).toBeLessThan(0.05);
        }
      }
    }
  });

  test.prop([fc.integer({ min: 1, max: 39 })])(
    "puts the machines that go to the right over the others",
    (n) => {
      const [before, after] = [shotOf("why"), shotOf("apart")];
      expect(after - before).toBe(1);
      for (const form of ["drawing", "tall"] as const) {
        const start = model({ ...REST, shot: before })[form];
        const end = model({ ...REST, shot: after })[form];
        const { moving } = model({ ...REST, shot: before + n / 40 })[form];
        const right = COPIES.filter(
          (copy) => boxOf(end, `machine ${copy}`).left > boxOf(start, `machine ${copy}`).left,
        );
        expect(right.length).toBeGreaterThan(0);
        for (const copy of COPIES) {
          const isOver = moving?.surfaces.some(({ key }) => key === `copy ${copy}`);
          expect(isOver, `${copy}`).toBe(right.includes(copy));
        }
      }
    },
  );

  test.prop([fc.integer({ min: 1, max: 19 })])(
    "keeps the strips around the same copies when they go",
    (n) => {
      const params = { ...REST, shot: shotOf("they meet") };
      const [rest, going] = [model(params), model({ ...params, shot: params.shot + n / 20 })];
      for (const key of ["write", "read", "both"]) {
        const strip = surface(going.drawing, key);
        expect(strip?.strength ?? 0).toBeLessThan(1);
        if (strip !== undefined) {
          expect(boxOf(going.drawing, key)).toEqual(boxOf(rest.drawing, key));
        }
      }
    },
  );
});

describe("the person who reads", () => {
  const groupOf = (p: MeetParams): readonly Copy[] => {
    const picks = [p.read1, p.read2, p.read3, p.read4, p.read5];
    return COPIES.filter((copy) => picks[WRITE_ORDER.indexOf(copy)] === 1);
  };

  test.prop([asking])("gets the values of the machines that they click", (p) => {
    const group = groupOf(p);
    const state = written(p.write);
    for (const picture of picturesOf(p)) {
      expect(newIn(picture)).toHaveLength(p.write);
      expect(readIn(picture)).toEqual(group);
      for (const copy of COPIES) {
        expect(shown(picture, `copy ${copy}`)).toBe(state[copy]);
      }
      for (const copy of group) {
        expect(shown(picture, `answer ${copy}`)).toBe(state[copy]);
      }
      expectAnswer(picture, newestOf(state, group), state);
      // The sum has the two numbers that the person can count in the picture.
      const [write, read] = [newIn(picture).length, readIn(picture).length];
      const isMore = write + read > COPIES.length;
      expect(textOf(picture, "own sum")).toBe(
        read === 0
          ? undefined
          : `${write} + ${read} is ${isMore ? "" : "not "}more than ${COPIES.length}`,
      );
    }
  });

  test.prop([asking])(
    "can read only old copies exactly if the caption says that it can miss",
    (p) => {
      const count = groupOf(p).length;
      fc.pre(count > 0);
      const { caption } = scene.frame(scene.duration, { ...p, shot: 0 });
      const state = written(p.write);
      const misses = groupsOf(COPIES.length, count).some((group) =>
        COPIES.every((copy) => !group.includes(copy) || state[copy] === OLD),
      );
      expect(caption).toBe(
        `Write ${p.write}, read ${count}: ${misses ? "this can miss." : "it cannot miss."}`,
      );
    },
  );

  test.prop([asking])("clicks a machine to read it, and the first one is at the left", (p) => {
    const { drawing } = model(p);
    const machines = fromLeft(drawing);
    expect(drawing.areas.map(({ key }) => key)).toEqual(machines.map((_, i) => `read${i + 1}`));
    machines.forEach((copy, i) => {
      const area = drawing.areas[i];
      expect(area?.label).toBe(`Read copy ${i + 1}`);
      expect(area?.pressed).toBe(groupOf(p).includes(copy));
      expect(readIn(model({ ...p, ...area?.set }).drawing)).toContain(copy);
      const { left, right } = boxOf(drawing, `copy ${copy}`);
      const xs = area?.corners.map(([x]) => x) ?? [];
      expect(Math.min(...xs)).toBeLessThan(left);
      expect(Math.max(...xs)).toBeGreaterThan(right);
      expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(1.2 * (right - left));
    });
  });

  it("has areas only in the last step", () => {
    FILM.names.forEach((name, shot) => {
      const { areas } = model({ ...REST, shot }).drawing;
      expect(areas, name).toHaveLength(name === "free" ? COPIES.length : 0);
    });
  });
});

describe("the captions", () => {
  it("have the numbers of the picture", () => {
    const { copies, majority, old, new: now, next } = at("free");
    expect([copies, majority, old, now, next]).toEqual([5, 3, "Oslo", "Rome", "Kyiv"]);
    // "On 2 of 5, it is not finished."
    expect(at("on two").tooFew).toBe(newIn(at("on two").drawing).length);
    // "The largest is 8. So it writes 9." The write asks its group before it writes.
    const asked = at("next, locks");
    const found = readIn(asked.drawing).map(
      (copy) => VALUES[shown(asked.drawing, `copy ${copy}`) ?? 0],
    );
    expect(asked.largest).toBe(Math.max(...found.map(({ version }) => version)));
    const { drawing } = at("next, writes");
    const written = newIn(drawing).map((copy) =>
      textOf(drawing, `copy ${copy} ${asked.following}`),
    );
    expect(written).toEqual(newIn(drawing).map(() => `${asked.largest + 1}`));
  });

  it("say that a write is finished only when the third copy comes", () => {
    const shots = Array.from({ length: Math.ceil(scene.duration / 0.1) }, (_, i) =>
      scene.frame(i * 0.1, {}),
    )
      .filter(({ caption }) => caption === "On 3 of 5, it is finished.")
      .map(({ params }) => ("shot" in params ? Number(params.shot) : Number.NaN));
    expect(shots.length).toBeGreaterThan(10);
    expect(Math.min(...shots)).toBeGreaterThanOrEqual(shotOf("on two, again"));
    expect(Math.max(...shots)).toBe(shotOf("on three"));
  });

  it("say what the two machines have that are left when three are off", () => {
    const { drawing } = at("three are off");
    const left = COPIES.filter((copy) => surface(drawing, `copy ${copy}`) !== undefined);
    expect(left).toHaveLength(2);
    // "The two left do not know of Kyiv."
    expect(left.map((copy) => shown(drawing, `copy ${copy}`))).not.toContain(NEXT);
    // With one more machine, the reader has Kyiv. "Three are left, and that is enough."
    expect(answerIn(at("two are off, read").drawing)).toBe(VALUES[NEXT].base);
  });

  it("give the person a task before the first click", () => {
    const captionWith = (write: number) => scene.frame(scene.duration, { write }).caption;
    for (const write of [1, 2, 3, 4]) {
      expect(captionWith(write)).toBe("Click three old copies, if you can.");
      expect(newIn(at("free", { write }).drawing).length).toBeLessThan(COPIES.length);
    }
    expect(captionWith(5)).toBe("Now each copy has Rome.");
    expect(newIn(at("free", { write: 5 }).drawing)).toEqual(COPIES);
  });

  it("answer what the person said", () => {
    const question = Array.from({ length: Math.ceil(scene.duration) }, (_, t) =>
      scene.frame(t, {}),
    ).find((frame) => frame.question !== null)?.question;
    expect(question?.key).toBe("onlyOld");
    const replies = [{}, { onlyOld: 1 }, { onlyOld: 2 }].map(
      (said) => scene.frame(question?.resumeAt ?? 0, said).caption,
    );
    expect(replies).toEqual([
      "It cannot. See why.",
      "No, it cannot. See why.",
      "Right, it cannot. See why.",
    ]);
  });
});
