import { describe, expect, it } from "vitest";
import type { Drawing } from "../../math/drawing";
import { expectClose } from "../../test/approx";
import { captionsOf, restsOf } from "../../test/film";
import {
  boxOf,
  doubleKeys,
  jumpsOf,
  labelsOf,
  lettersOf,
  outsideOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { ANSWERS, model, type SplitParams } from "./math";
import { FILM, ownShot, PASTS, type Past, SIDES, type Side, shotOf } from "./math/film";
import {
  answerOf,
  CUTS,
  type Cut,
  isMajority,
  MACHINES,
  type Machine,
  NEW,
  OLD,
  RULES,
  type Rule,
  type Say,
  sideOf,
  VALUES,
  verdictOn,
  writeWith,
} from "./math/split";
import { scene } from "./scene";

const ALL_CUTS = [0, ...CUTS] as const satisfies readonly Cut[];

/** A message goes from neighbour to neighbour. It cannot cross the cut. */
function reachedBySteps(cut: Cut, start: Machine): readonly Machine[] {
  const seen = new Set<number>([start]);
  for (const _ of MACHINES) {
    for (const machine of [...seen]) {
      for (const next of [machine - 1, machine + 1]) {
        const line = Math.max(machine, next);
        if (next >= 0 && next < MACHINES.length && line !== cut) {
          seen.add(next);
        }
      }
    }
  }
  return MACHINES.filter((machine) => seen.has(machine));
}

/** One run, machine by machine. A machine with the rule "majority" counts who can hear it. */
function runOf(cut: Cut, rule: Rule) {
  const hears = (machine: Machine) => reachedBySteps(cut, machine);
  const refuses = (machine: Machine): boolean =>
    rule === "majority" && hears(machine).length < MACHINES.length - hears(machine).length;
  const disks = MACHINES.map(() => OLD as string);
  const isDone = !refuses(0);
  if (isDone) {
    for (const machine of hears(0)) {
      disks[machine] = NEW;
    }
  }
  return {
    isDone,
    disks,
    newest: isDone ? NEW : OLD,
    answers: MACHINES.map((machine) => (refuses(machine) ? null : disks[machine])),
  };
}

describe("a cut of the network", () => {
  it("divides the machines into those that a message can reach and the others", () => {
    for (const cut of ALL_CUTS) {
      for (const machine of MACHINES) {
        expect(sideOf(cut, machine), `${cut}, ${machine}`).toEqual(reachedBySteps(cut, machine));
      }
    }
  });

  it("leaves exactly one side with more than half, at each place", () => {
    for (const cut of CUTS) {
      const sides = [sideOf(cut, 0), sideOf(cut, 4)];
      expect(sides.filter(isMajority)).toHaveLength(1);
      expect(sides.flat()).toEqual([...MACHINES]);
    }
  });

  it("gives the disks and the answers of a run that goes machine by machine", () => {
    for (const cut of ALL_CUTS) {
      for (const rule of RULES) {
        const { isDone, disks, newest, answers } = runOf(cut, rule);
        const write = writeWith(cut, rule);
        expect(write.isDone).toBe(isDone);
        expect(write.newest).toBe(newest);
        expect(MACHINES.map((machine) => write.state[machine])).toEqual(disks);
        expect(MACHINES.map((machine) => answerOf(cut, rule, machine))).toEqual(answers);
      }
    }
  });

  it("lets each rule keep one promise, and both of them only without a cut", () => {
    for (const cut of ALL_CUTS) {
      const results = RULES.map((rule) => {
        const { isDone, newest, answers } = runOf(cut, rule);
        return {
          rule,
          alwaysAnswers: isDone && !answers.includes(null),
          neverOld: answers.every((answer) => answer === null || answer === newest),
        };
      });
      expect(results).toEqual([
        { rule: "each side", alwaysAnswers: true, neverOld: cut === 0 },
        { rule: "majority", alwaysAnswers: cut === 0, neverOld: true },
      ]);
    }
  });
});

describe("one answer for two pasts", () => {
  const SAY = [OLD, NEW, "no answer"] as const satisfies readonly Say[];

  it("shows that no program does better", () => {
    // The left side takes the write or refuses it. The right side cannot see which, so it has one
    // fixed answer. This is each program that is possible.
    const programs = [true, false].flatMap((takesWrite) =>
      SAY.map((say) => {
        const newest = { moved: takesWrite ? NEW : OLD, nobody: OLD };
        const verdicts = PASTS.map((past) => verdictOn(say, newest[past]));
        return {
          takesWrite,
          say,
          alwaysAnswers: takesWrite && say !== "no answer",
          neverWrong: verdicts.every((verdict) => verdict === "newest" || verdict === "no help"),
        };
      }),
    );
    expect(programs).toHaveLength(6);
    expect(programs.filter((one) => one.alwaysAnswers)).toHaveLength(2);
    expect(programs.filter((one) => one.neverWrong)).toHaveLength(3);
    expect(programs.filter((one) => one.alwaysAnswers && one.neverWrong)).toEqual([]);
  });

  it("calls an answer old only if it was right before the write", () => {
    expect(verdictOn(OLD, NEW)).toBe("old");
    expect(verdictOn(NEW, OLD)).toBe("wrong");
    for (const value of VALUES) {
      expect(verdictOn(value, value)).toBe("newest");
      expect(verdictOn("no answer", value)).toBe("no help");
    }
  });
});

const REST: SplitParams = { shot: 0, say: 0, cut: 3, rule: 0, asked: 0 };
const at = (shot: string) => model({ ...REST, shot: shotOf(shot) });
const picturesOf = (p: SplitParams): readonly Drawing<string>[] => {
  const { drawing, tall } = model(p);
  return [drawing, tall];
};

/** Each choice of the person in the last step. */
const CHOICES: readonly SplitParams[] = ALL_CUTS.flatMap((cut) =>
  RULES.flatMap((_, rule) =>
    [0, 1, 2, 3, 4, 5].map((asked) => ({ ...REST, shot: shotOf("free"), cut, rule, asked })),
  ),
);

const surface = ({ surfaces }: Drawing<string>, key: string) =>
  surfaces.find((one) => one.key === key);
/** What a machine has, in the picture. */
const baseIn = (picture: Drawing<string>, past: Past, machine: Machine): string | undefined =>
  VALUES.map((value) => textOf(picture, `${past} ${machine} ${value}`)).find(
    (word) => word !== undefined,
  );
const basesIn = (picture: Drawing<string>, past: Past) =>
  MACHINES.map((machine) => baseIn(picture, past, machine));
/** What a side says in the picture. Undefined: nobody asks it. */
const saidIn = (picture: Drawing<string>, side: Side): string | undefined => {
  const words = labelsOf(picture)
    .filter(({ key }) => key.startsWith(`says ${side} `))
    .map(({ key }) => textOf(picture, key));
  return words.length === 0 ? undefined : words.join(" ");
};
const wordIn = (picture: Drawing<string>, start: string): string | undefined => {
  const found = labelsOf(picture).filter(({ key }) => key.startsWith(start));
  expect(found.length, start).toBeLessThan(2);
  return found[0] === undefined ? undefined : textOf(picture, found[0].key);
};
/** Where a connection is broken: the numbers of the machines at its left. */
const cutsIn = (picture: Drawing<string>, past: Past): readonly number[] => {
  const pointsOf = (cut: number, name: string) =>
    picture.lines.find(({ key }) => key === `line ${past} ${cut} ${name}`)?.points ?? [];
  return CUTS.filter((cut) => {
    // A covered line has no left end in the picture. Then the machine is the end.
    const left =
      pointsOf(cut, "left").at(-1)?.[0] ?? boxOf(picture, `copy ${past} ${cut - 1}`).right;
    const right = pointsOf(cut, "right")[0]?.[0] ?? left;
    return right - left > 1;
  });
};
const hasTwoRows = (picture: Drawing<string>): boolean =>
  surface(picture, "copy nobody 0") !== undefined;

/** The words that are not completely on their copy or on their answer tile. */
const besideTheirBox = (picture: Drawing<string>): readonly string[] =>
  labelsOf(picture)
    .filter(({ strength }) => strength > 0.5)
    .flatMap((text) => {
      const [first, second] = text.key.split(" ");
      const box =
        first === "says"
          ? `says ${second}`
          : /^\d$/.test(second ?? "")
            ? `copy ${first} ${second}`
            : "";
      if (surface(picture, box) === undefined) {
        return [];
      }
      const { left, right, top, bottom } = boxOf(picture, box);
      return lettersOf(text).every(([x, y]) => x > left && x < right && y > top && y < bottom)
        ? []
        : [text.key];
    });

describe("the picture", () => {
  it("has each word of a copy and of an answer on its box", () => {
    const shots = FILM.names.map((_, shot) => ({ ...REST, shot }));
    for (const p of [...CHOICES, ...shots]) {
      expect(picturesOf(p).flatMap(besideTheirBox), JSON.stringify(p)).toEqual([]);
    }
  });

  it("names each of the two rows after what is in it", () => {
    let seen = 0;
    FILM.names.forEach((name, shot) => {
      for (const picture of picturesOf({ ...REST, shot }).filter(hasTwoRows)) {
        seen++;
        const isWritten = basesIn(picture, "moved").includes(NEW);
        expect(wordIn(picture, "head moved"), name).toBe(
          isWritten ? "Rome written" : "Rome refused",
        );
        expect(wordIn(picture, "head nobody"), name).toBe("nobody wrote");
      }
    });
    expect(seen).toBe(2 * 7);
  });

  it("joins equal copies of the two rows, and nothing else", () => {
    const withLines = FILM.names.filter((name) =>
      at(name).drawing.lines.some(({ key }) => key.startsWith("equal ")),
    );
    expect(withLines).toEqual([
      "the same",
      "say Oslo",
      "say Rome",
      "say nothing",
      "refuse the write",
      "the risk",
    ]);
    for (const name of withLines) {
      const { drawing, tall } = at(name);
      for (const picture of [drawing, tall]) {
        const joined = picture.lines
          .filter(({ key }) => key.startsWith("equal "))
          .map(({ points }) =>
            PASTS.map((past, i) => {
              const [x, y] = points[i] ?? [0, 0];
              const machine = MACHINES.find((one) => {
                const { left, right, top, bottom } = boxOf(picture, `copy ${past} ${one}`);
                return (
                  x > left && x < right && Math.min(Math.abs(y - top), Math.abs(y - bottom)) < 2
                );
              });
              expect(machine, `${name}, ${past}`).toBeDefined();
              return [machine, machine === undefined ? "" : baseIn(picture, past, machine)];
            }),
          );
        expect(joined).toEqual([
          [
            [3, OLD],
            [3, OLD],
          ],
          [
            [4, OLD],
            [4, OLD],
          ],
        ]);
      }
    }
  });

  it("makes only the machines quiet that the scene does not talk about", () => {
    const quietIn = (picture: Drawing<string>, past: Past) =>
      MACHINES.filter((machine) => surface(picture, `copy ${past} ${machine}`)?.light === 0);
    FILM.names.forEach((name, shot) => {
      for (const picture of picturesOf({ ...REST, shot })) {
        const quiet = name === "the same" ? [0, 1, 2] : name === "a majority" ? [3, 4] : [];
        expect(quietIn(picture, "moved"), name).toEqual(quiet);
        if (hasTwoRows(picture)) {
          expect(quietIn(picture, "nobody"), name).toEqual(quiet);
        }
      }
    });
    for (const p of CHOICES) {
      const refuses = runOf(p.cut as Cut, RULES[p.rule] ?? "majority").answers;
      const quiet = MACHINES.filter((machine) => refuses[machine] === null);
      for (const picture of picturesOf(p)) {
        expect(quietIn(picture, "moved")).toEqual(quiet);
      }
    }
  });

  it("is the same at the end of the film and at the start of the person", () => {
    expect(scene.frame(0, {}).params).toEqual(REST);
    const last = { ...REST, shot: shotOf("free") };
    expect(scene.frame(scene.duration, {}).params).toEqual(last);
    expect(FILM.at(last.shot)).toEqual(ownShot(3, RULES[0], undefined));
    const near = model({ ...REST, shot: last.shot - 1e-9 }).drawing;
    const there = model(last).drawing;
    expect(new Set(near.surfaces.map(({ key }) => key))).toEqual(
      new Set(there.surfaces.map(({ key }) => key)),
    );
    expect(new Set(labelsOf(near).map(({ key }) => key))).toEqual(
      new Set(labelsOf(there).map(({ key }) => key)),
    );
  });

  it("is in its frame at each moment, and each key is there once", () => {
    const all = [
      ...CHOICES,
      ...Array.from({ length: (FILM.names.length - 1) * 8 + 1 }, (_, n) => ({
        ...REST,
        shot: n / 8,
      })),
    ];
    for (const p of all) {
      const { drawing, tall } = model(p);
      expect(outsideOf(drawing, 84), `${p.shot}`).toEqual([]);
      expect(outsideOf(tall, 40), `${p.shot}`).toEqual([]);
      expect([drawing, tall].flatMap(doubleKeys)).toEqual([]);
    }
  });

  it("has no text on another text", () => {
    for (let n = 0; n <= (FILM.names.length - 1) * 20; n++) {
      const p = { ...REST, shot: n / 20 };
      expect(picturesOf(p).flatMap(textsOnTexts), `${p.shot}`).toEqual([]);
    }
  });

  it("gives all machines of a side the same value", () => {
    FILM.names.forEach((name, shot) => {
      for (const picture of picturesOf({ ...REST, shot })) {
        for (const past of hasTwoRows(picture) ? PASTS : (["moved"] as const)) {
          const cuts = cutsIn(picture, past);
          expect(cuts.length).toBeLessThan(2);
          const bases = basesIn(picture, past);
          const isCovered = surface(picture, "cover") !== undefined;
          const sides = [bases.slice(0, cuts[0] ?? 5), bases.slice(cuts[0] ?? 5)];
          // Just after the repair, the two old copies have not got the new value.
          const counts = sides.map((side) => new Set(side).size);
          expect(Math.max(...counts), name).toBe(name === "repaired" ? 2 : 1);
          expect(bases[0] === undefined, name).toBe(isCovered);
        }
      }
    });
  });

  it("shows equal right sides in both rows, and only the left sides are different", () => {
    let seen = 0;
    FILM.names.forEach((name, shot) => {
      for (const picture of picturesOf({ ...REST, shot }).filter(hasTwoRows)) {
        seen++;
        for (const machine of [3, 4] as const) {
          expect(baseIn(picture, "moved", machine)).toBe(OLD);
          expect(baseIn(picture, "nobody", machine)).toBe(OLD);
          const [above, below] = PASTS.map((past) => surface(picture, `copy ${past} ${machine}`));
          expect(above?.light).toBe(below?.light);
          expect(above?.strength).toBe(below?.strength);
          const [upper, lower] = PASTS.map((past) => boxOf(picture, `copy ${past} ${machine}`));
          expectClose(upper?.left ?? 0, lower?.left ?? 1);
        }
        const isEqual = `${basesIn(picture, "moved")}` === `${basesIn(picture, "nobody")}`;
        expect(isEqual, name).toBe(name === "refuse the write");
        expect(basesIn(picture, "nobody")).toEqual(MACHINES.map(() => OLD));
      }
    });
    expect(seen).toBe(2 * 7);
  });

  it("puts all that the right side sees on the band, and nothing else", () => {
    for (const picture of picturesOf({ ...REST, shot: shotOf("say Oslo") })) {
      const band = boxOf(picture, "band");
      const isOn = (key: string): boolean => {
        const box = boxOf(picture, key);
        return (
          box.left > band.left &&
          box.right < band.right &&
          box.top > band.top &&
          box.bottom < band.bottom
        );
      };
      for (const past of PASTS) {
        expect(MACHINES.filter((machine) => isOn(`copy ${past} ${machine}`))).toEqual([3, 4]);
      }
      expect(isOn("says right")).toBe(true);
      const words = labelsOf(picture).filter(
        ({ at: [x, y] }) => x > band.left && x < band.right && y > band.top && y < band.bottom,
      );
      expect(new Set(words.map(({ key }) => textOf(picture, key)))).toEqual(new Set([OLD]));
    }
  });

  it("judges the one answer in both rows against the newest value of the row", () => {
    const judged = FILM.names.filter(
      (name) => wordIn(at(name).drawing, "verdict moved") !== undefined,
    );
    expect(judged).toEqual(["say Oslo", "say Rome", "say nothing", "refuse the write", "the risk"]);
    for (const name of judged) {
      const { drawing, tall } = at(name);
      for (const picture of [drawing, tall]) {
        const say = saidIn(picture, "right");
        for (const past of PASTS) {
          const bases = basesIn(picture, past);
          // The newest value: a machine has it only if a write was taken.
          const truth = bases.includes(NEW) ? NEW : OLD;
          expect(wordIn(picture, `newest ${past}`)).toBe(truth);
          const verdict =
            say === "no answer"
              ? "no help"
              : say === truth
                ? "newest"
                : truth === NEW
                  ? "old"
                  : "wrong";
          // On a phone, the verdict is far from the answer, so it names the answer too.
          const isTall = picture === tall;
          const words = isTall && say !== "no answer" ? `${say} is ${verdict}` : verdict;
          expect(wordIn(picture, `verdict ${past}`), `${name}, ${past}`).toBe(words);
        }
      }
    }
  });

  it("lets no side say what it does not have, in one row", () => {
    FILM.names.forEach((name, shot) => {
      for (const picture of picturesOf({ ...REST, shot }).filter((one) => !hasTwoRows(one))) {
        const bases = basesIn(picture, "moved");
        for (const [side, base] of [
          ["left", bases[0]],
          ["right", bases[4]],
        ] as const) {
          const said = saidIn(picture, side);
          if (said !== undefined && said !== "?" && said !== "no answer") {
            expect(said, `${name}, ${side}`).toBe(base);
          }
        }
      }
    });
  });

  it("names the newest value: the last one that was written", () => {
    FILM.names.forEach((name, shot) => {
      const { drawing } = model({ ...REST, shot });
      const words = wordIn(drawing, "newest R") ?? wordIn(drawing, "newest O");
      if (words === undefined) {
        return;
      }
      const bases = basesIn(drawing, "moved");
      const written = [...new Set(bases)].filter((base) => base !== OLD);
      expect(words, name).toBe(`newest: ${written.length === 0 ? OLD : written.join(" or ")}`);
    });
  });
});

describe("the words", () => {
  const rests = restsOf(scene);
  const pictureAt = (caption: string): Drawing<string> => {
    const shot = rests.get(caption);
    expect(shot, caption).toBeDefined();
    return model({ ...REST, shot: shot ?? 0 }).drawing;
  };

  it("say what the picture shows for each answer", () => {
    const words = (caption: string) => {
      const picture = pictureAt(caption);
      return [saidIn(picture, "right"), ...PASTS.map((past) => wordIn(picture, `verdict ${past}`))];
    };
    expect(words("Oslo: old above, newest below.")).toEqual(["Oslo", "old", "newest"]);
    expect(words("Rome: newest above, wrong below.")).toEqual(["Rome", "newest", "wrong"]);
    expect(words("No answer: never wrong, no help.")).toEqual(["no answer", "no help", "no help"]);
    expect(words("Then Oslo is the newest in both.")).toEqual(["Oslo", "newest", "newest"]);
    expect(words("So: refuse, or risk an old answer.")).toEqual(["Oslo", "old", "newest"]);
  });

  it("name what is on each side of the cut", () => {
    const sidesAt = (caption: string) => {
      const bases = basesIn(pictureAt(caption), "moved");
      return [new Set(bases.slice(0, 3)), new Set(bases.slice(3))].map((side) => [...side].join());
    };
    expect(sidesAt("Pilot Ada lives in Oslo.")).toEqual([OLD, OLD]);
    expect(sidesAt("All five work. No message crosses.")).toEqual([OLD, OLD]);
    expect(sidesAt("The left side writes it.")).toEqual([NEW, OLD]);
    expect(sidesAt("Perhaps Rome was written there.")).toEqual([NEW, OLD]);
    expect(sidesAt("Some systems never refuse.")).toEqual([NEW, OLD]);
    expect(sidesAt("Now there are two new values.")).toEqual([NEW, "Kyiv"]);
    expect(sidesAt("The two old copies get Rome.")).toEqual([NEW, NEW]);
    expect(sidesAt("Once more from the start.")).toEqual([OLD, OLD]);
    expect(sidesAt("First the cut, then the write.")).toEqual([NEW, OLD]);
    expect(cutsIn(pictureAt("Five machines store this fact."), "moved")).toEqual([]);
    expect(cutsIn(pictureAt("A cut breaks the network in two."), "moved")).toEqual([3]);
  });

  it("speak about parts that are there", () => {
    const gone = pictureAt("Since the cut, it hears nothing.");
    expect(textOf(gone, "cover ?")).toBe("?");
    expect(basesIn(gone, "moved").slice(0, 3)).toEqual([undefined, undefined, undefined]);
    expect(wordIn(gone, "newest")).toBeUndefined();
    const refused = pictureAt("But now the writer gets a no.");
    expect(wordIn(refused, "head moved")).toBe("Rome refused");
    const both = pictureAt("Now there are two new values.");
    expect(new Set(basesIn(both, "moved"))).toEqual(new Set(["Rome", "Kyiv"]));
    const majority = pictureAt("Three of five go on. Two refuse.");
    expect(wordIn(majority, "count left")).toBe("3 of 5");
    expect(wordIn(majority, "count right")).toBe("2 of 5");
    expect(saidIn(majority, "right")).toBe("no answer");
    expect(wordIn(majority, "write right")).toBe("write Kyiv: refused");
    const whole = pictureAt("Now all can say the newest.");
    expect(cutsIn(whole, "moved")).toEqual([]);
    expect(new Set(basesIn(whole, "moved"))).toEqual(new Set([NEW]));
    const old = basesIn(at("repaired").drawing, "moved").filter((base) => base === OLD);
    expect(old).toHaveLength(2);
  });

  it("say who writes, who asks and who answers", () => {
    const eventsAt = (caption: string) => {
      const picture = pictureAt(caption);
      return SIDES.map((side) => [wordIn(picture, `write ${side}`), saidIn(picture, side)]);
    };
    const none = [undefined, undefined];
    expect(eventsAt("All five work. No message crosses.")).toEqual([none, none]);
    expect(eventsAt("Then Ada moves to Rome.")).toEqual([["write Rome", undefined], none]);
    expect(eventsAt("The left side writes it.")).toEqual([["write Rome: done", undefined], none]);
    expect(eventsAt("A reader asks the right side.")).toEqual([
      ["write Rome: done", undefined],
      [undefined, "?"],
    ]);
    expect(eventsAt("Some systems never refuse.")).toEqual([
      ["write Rome: done", "Rome"],
      [undefined, "Oslo"],
    ]);
    expect(eventsAt("They may also write on both sides.")).toEqual([
      ["write Rome: done", "Rome"],
      ["write Kyiv: done", "Kyiv"],
    ]);
    expect(eventsAt("Others go on only with a majority.")).toEqual([
      ["write Rome: done", "Rome"],
      ["write Kyiv: refused", "no answer"],
    ]);
    expect(eventsAt("Then the network works again.")).toEqual([none, none]);
    expect(eventsAt("First the cut, then the write.")).toEqual([
      ["write Rome: done", undefined],
      none,
    ]);
  });

  it("are the words of the buttons", () => {
    const optionsOf = (name: string): readonly string[] => {
      const control = scene.controls.find(({ key }) => key === name);
      return control !== undefined && "options" in control ? (control.options ?? []) : [];
    };
    const answers = optionsOf("say");
    expect(answers).toHaveLength(ANSWERS.length);
    answers.forEach((option, i) => {
      const reply = captionsOf(scene, "cut", { say: i + 1 }).at(-1) ?? "";
      expect(reply.toLowerCase()).toContain(option.toLowerCase());
    });
    const counts = optionsOf("rule").map((option, i) => [
      option,
      wordIn(model({ ...REST, shot: shotOf("free"), rule: i }).drawing, "count left"),
    ]);
    expect(counts).toEqual([
      ["Each side", undefined],
      ["Only a majority", "3 of 5"],
    ]);
  });

  it("reply to each answer of the person", () => {
    const replies = [0, 1, 2, 3].map((say) =>
      captionsOf(scene, "cut", say === 0 ? {} : { say }).at(-1),
    );
    expect(replies).toEqual([
      "Let us test each answer.",
      "You said Oslo. Let us test it.",
      "You said Rome. Can it know that?",
      "You said: no answer. Let us see.",
    ]);
  });
});

describe("the way between two shots", () => {
  it("has no jump: each part comes and goes slowly", () => {
    for (const form of ["drawing", "tall"] as const) {
      expect(jumpsOf((shot) => model({ ...REST, shot })[form], FILM.names.length - 1)).toEqual([]);
    }
  });
});

describe("the person who moves the cut", () => {
  it("sees the result of a run that goes machine by machine", () => {
    for (const p of CHOICES) {
      const [cut, rule] = [p.cut as Cut, RULES[p.rule] ?? "majority"];
      const run = runOf(cut, rule);
      for (const picture of picturesOf(p)) {
        expect(basesIn(picture, "moved")).toEqual(run.disks);
        expect(cutsIn(picture, "moved")).toEqual(cut === 0 ? [] : [cut]);
        expect(wordIn(picture, "write left")).toBe(
          `write Rome: ${run.isDone ? "done" : "refused"}`,
        );
        expect(wordIn(picture, "newest")).toBe(`newest: ${run.newest}`);
        const machine = MACHINES[p.asked - 1];
        const asked = MACHINES.filter(
          (one) => surface(picture, `asked moved ${one}`) !== undefined,
        );
        expect(asked).toEqual(machine === undefined ? [] : [machine]);
        for (const side of SIDES) {
          const isHere =
            machine !== undefined && (cut === 0 || machine < cut ? "left" : "right") === side;
          expect(saidIn(picture, side)).toBe(
            isHere ? (run.answers[machine] ?? "no answer") : undefined,
          );
          if (isHere) {
            const group = reachedBySteps(cut, machine);
            const tile = boxOf(picture, `says ${side}`);
            expectClose(tile.left, boxOf(picture, `copy moved ${group[0]}`).left);
            expectClose(tile.right, boxOf(picture, `copy moved ${group.at(-1)}`).right);
          }
        }
        // The counts are there only for the rule that counts.
        const counts = SIDES.map((side) => wordIn(picture, `count ${side}`));
        const sizes = cut === 0 ? [5] : [cut, 5 - cut];
        expect(counts.filter((words) => words !== undefined)).toEqual(
          rule === "majority" ? sizes.map((size) => `${size} of 5`) : [],
        );
        expect(outsideOf(picture, 84)).toEqual([]);
        expect(textsOnTexts(picture)).toEqual([]);
      }
    }
  });

  it("reads a true sentence for each choice", () => {
    for (const p of CHOICES) {
      const { caption } = scene.frame(scene.duration, { cut: p.cut, rule: p.rule, asked: p.asked });
      const [cut, rule] = [p.cut as Cut, RULES[p.rule] ?? "majority"];
      const { isDone, newest, answers, disks } = runOf(cut, rule);
      const machine = MACHINES[p.asked - 1];
      const reached = reachedBySteps(cut, 0).length;
      if (machine === undefined) {
        const isStart = cut === 3 && p.rule === 0;
        const words = isStart
          ? "Click a line to move the cut."
          : cut === 0
            ? "No cut: Rome reaches all 5."
            : isDone
              ? `Rome reaches only ${reached} of 5. Ask one.`
              : `Only ${reached} of 5: the write is refused.`;
        expect(caption).toBe(words);
        expect(disks.filter((base) => base === NEW)).toHaveLength(isDone ? reached : 0);
        continue;
      }
      const answer = answers[machine];
      const here = reachedBySteps(cut, machine).length;
      const words =
        answer === null
          ? `Only ${here} of 5 ${here > 1 ? "are" : "is"} here: no answer.`
          : !isDone
            ? "Oslo is newest: Rome was refused."
            : answer === newest
              ? `It says ${answer}. This is the newest.`
              : `It says ${answer}. This is old.`;
      expect(caption).toBe(words);
      if (caption === "Oslo is newest: Rome was refused.") {
        expect([answer, newest]).toEqual([OLD, OLD]);
      }
    }
  });

  it("clicks a line to cut it or to repair it, and a machine to ask it", () => {
    for (const p of CHOICES) {
      for (const picture of picturesOf(p)) {
        expect(picture.areas).toHaveLength(MACHINES.length + CUTS.length);
        for (const machine of MACHINES) {
          const area = picture.areas.find(({ key }) => key === `ask ${machine + 1}`);
          expect(area?.label).toBe(`Ask machine ${machine + 1}`);
          expect(area?.pressed).toBe(p.asked === machine + 1);
          expect(area?.set).toEqual({ asked: machine + 1 });
          const { left, right } = boxOf(picture, `copy moved ${machine}`);
          const xs = area?.corners.map(([x]) => x) ?? [];
          expect(Math.min(...xs)).toBeGreaterThanOrEqual(left);
          expect(Math.max(...xs)).toBeLessThanOrEqual(right);
        }
        for (const cut of CUTS) {
          const area = picture.areas.find(({ key }) => key === `cut ${cut}`);
          const isCut = p.cut === cut;
          expect(area?.label).toBe(`${isCut ? "Repair" : "Cut"} the line after machine ${cut}`);
          const next = { ...p, ...area?.set };
          expect(cutsIn(model(next).drawing, "moved")).toEqual(isCut ? [] : [cut]);
          const [before, after] = [cut - 1, cut].map((one) => boxOf(picture, `copy moved ${one}`));
          const xs = area?.corners.map(([x]) => x) ?? [];
          expect(Math.min(...xs)).toBeLessThan(before?.right ?? 0);
          expect(Math.max(...xs)).toBeGreaterThan(after?.left ?? 0);
        }
        // Two areas side by side do not lie on each other.
        const spans = picture.areas
          .map(({ corners }) => corners.map(([x]) => x))
          .map((xs) => [Math.min(...xs), Math.max(...xs)] as const)
          .toSorted(([a], [b]) => a - b);
        spans.slice(1).forEach(([start], i) => {
          expect(start).toBeGreaterThanOrEqual((spans[i]?.[1] ?? 0) - 1e-9);
        });
      }
    }
  });
});
