import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Drawing, edgesOf, type Place, wordsOf } from "../../math/drawing";
import { restsOf } from "../../test/film";
import {
  boxOf,
  doubleKeys,
  isIn,
  jumpsOf,
  labelsOf,
  outsideOf,
  strengthOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { GUESSES, type LinesParams, model, shotOf } from "./math";
import { FILM } from "./math/film";
import {
  firstOfOne,
  firstOfTwo,
  isJoined,
  LISTS,
  nameOf,
  nextOne,
  nextTwo,
  oneOf,
  SPLITS,
  STEPS,
  twoOf,
} from "./math/queue";
import { scene } from "./scene";

type Picture = Drawing<string>;

const NOBODY: LinesParams = { shot: 0, guess: 0, one: 3, two: 7, last: 0, wrong: 0 };
const LAST = FILM.names.length - 1;
const at = (shot: string, person: Partial<LinesParams> = {}) =>
  model({ ...NOBODY, ...person, shot: shotOf(shot) });
const both = ({ drawing, tall }: ReturnType<typeof model>) =>
  [
    [drawing, 800 / 9],
    [tall, 40],
  ] as const;

/*
 * The second way: the two modules as a program would have them. The back list is a stack, so its newest
 * job is at the start.
 */
type Press = "add x" | "add y" | "take" | "wrong take";
class OneList {
  jobs: string[] = [];
  press(button: Press) {
    if (!button.startsWith("add")) {
      this.jobs.shift();
    } else if (!this.jobs.includes(button.slice(4))) {
      this.jobs.push(button.slice(4));
    }
  }
  first = () => this.jobs.at(0) ?? "none";
  state = () => this.jobs.join("");
}
class FrontAndBack {
  front: string[] = [];
  back: string[] = [];
  press(button: Press) {
    if (button.startsWith("add")) {
      const job = button.slice(4);
      if (![...this.front, ...this.back].includes(job)) {
        this.back.unshift(job);
      }
      return;
    }
    if (this.front.length === 0) {
      if (button === "wrong take") {
        this.back.shift();
        return;
      }
      while (this.back.length > 0) {
        this.front.unshift(...this.back.splice(0, 1));
      }
    }
    this.front.shift();
  }
  first = () => this.front.at(0) ?? this.back.at(-1) ?? "none";
  state = () => `${this.front.join("")}|${[...this.back].reverse().join("")}`;
}
const runOf = (presses: readonly Press[]) => {
  const [one, two] = [new OneList(), new FrontAndBack()];
  for (const button of presses) {
    one.press(button);
    two.press(button);
  }
  return { one, two };
};
/** All runs with this number of presses. */
const runs = (buttons: readonly Press[], length: number): readonly (readonly Press[])[] =>
  length === 0
    ? [[]]
    : runs(buttons, length - 1).flatMap((run) => buttons.map((button) => [...run, button]));
const RIGHT: readonly Press[] = ["add x", "add y", "take"];
const WRONG: readonly Press[] = ["add x", "add y", "wrong take"];
/** A state of the second module from its name, in the second way. */
const fromName = (name: string): FrontAndBack => {
  const module = new FrontAndBack();
  const [front = "", back = ""] = name.split("|");
  module.front = [...front];
  module.back = [...back].reverse();
  return module;
};
const fromList = (list: string): OneList => {
  const module = new OneList();
  module.jobs = [...list];
  return module;
};
const NAMES = SPLITS.map(nameOf);
/** The buttons in their row. */
const ROW = ["add x", "add y", "first", "take"] as const;
const FIRST = 3;

describe("the modules", () => {
  it("have all queues with each job one time at most", () => {
    expect(LISTS).toEqual(["", "x", "y", "xy", "yx"]);
    expect(NAMES).toHaveLength(11);
    expect(new Set(NAMES).size).toBe(11);
    // Longer runs do not find another state.
    const seen = runs(RIGHT, 6).map((run) => runOf(run));
    expect(seen.filter(({ one }) => !LISTS.includes(one.state()))).toEqual([]);
    expect(seen.filter(({ two }) => !NAMES.includes(two.state()))).toEqual([]);
  });

  it("do the same steps as a program with a stack", () => {
    for (const step of STEPS) {
      for (const [i, list] of LISTS.entries()) {
        const module = fromList(list);
        module.press(step);
        expect(LISTS[nextOne(step, i)]).toBe(module.state());
      }
      for (const [i, name] of NAMES.entries()) {
        const module = fromName(name);
        module.press(step);
        expect(NAMES[nextTwo(step, i)], `${step} from ${name}`).toBe(module.state());
      }
    }
    expect(LISTS.map((list) => firstOfOne(list) ?? "none")).toEqual(
      LISTS.map((list) => fromList(list).first()),
    );
    expect(SPLITS.map((split) => firstOfTwo(split) ?? "none")).toEqual(
      NAMES.map((name) => fromName(name).first()),
    );
  });

  it("say the same after each run of up to seven presses, but not with the wrong take", () => {
    const differ = (buttons: readonly Press[], length: number) =>
      runs(buttons, length).filter((run) => {
        const { one, two } = runOf(run);
        return one.first() !== two.first();
      });
    for (const length of [0, 1, 2, 3, 4, 5, 6, 7]) {
      expect(differ(RIGHT, length)).toEqual([]);
    }
    expect(differ(WRONG, 2)).toEqual([]);
    expect(differ(WRONG, 3).map((run) => run.join(", "))).toEqual([
      "add x, add y, wrong take",
      "add y, add x, wrong take",
    ]);
  });

  /** The largest set of lines: all pairs that say the same, without those that a step takes out of the set. */
  const largest = (steps: readonly Press[]): readonly string[] => {
    let pairs = LISTS.flatMap((_, one) => NAMES.map((_, two) => [one, two] as const)).filter(
      ([one, two]) => fromList(LISTS[one] ?? "").first() === fromName(NAMES[two] ?? "|").first(),
    );
    for (;;) {
      const names = new Set(pairs.map((pair) => pair.join()));
      const stay = pairs.filter(([one, two]) =>
        steps.every((step) => names.has([nextOne(step, one), nextTwo(step, two)].join())),
      );
      if (stay.length === pairs.length) {
        return pairs.map(([one, two]) => `${LISTS[one]} ${NAMES[two]}`);
      }
      pairs = stay;
    }
  };

  it("have our lines as the largest set that all steps keep", () => {
    const ours = LISTS.flatMap((list, one) =>
      NAMES.filter((_, two) => isJoined(one, two)).map((name) => `${list} ${name}`),
    );
    expect(ours).toHaveLength(11);
    expect([...largest(RIGHT)].sort()).toEqual([...ours].sort());
    expect(ours).toContain(" |");
    // With the wrong take, no set of lines has the start of both modules.
    expect(largest(WRONG)).not.toContain(" |");
  });
});

const ENDS = 0.01;
const near = (a: Place, b: Place) => Math.hypot(a[0] - b[0], a[1] - b[1]) < ENDS;
const wordsAt = (picture: Picture, module: "one" | "two", state: number): string => {
  const words = textOf(picture, `${module} ${state} words`) ?? "?";
  return words === "empty" ? "" : words;
};
const COUNT = { one: LISTS.length, two: NAMES.length };
/** The states whose tile has this place on its border, as the words in the tile. */
const stateAt = (picture: Picture, module: "one" | "two", place: Place): string | undefined => {
  for (let state = 0; state < COUNT[module]; state++) {
    const { left, right, top, bottom } = boxOf(picture, `${module} ${state}`);
    const middle: readonly Place[] = [
      [(left + right) / 2, top],
      [(left + right) / 2, bottom],
      [left, (top + bottom) / 2],
      [right, (top + bottom) / 2],
    ];
    if (middle.some((side) => near(side, place))) {
      return wordsAt(picture, module, state);
    }
  }
  return undefined;
};
/** The bright lines with these keys: the words at both ends, and if the halves meet. */
function brightLines(picture: Picture, start: string) {
  const dots = picture.dots.filter(
    ({ key, strength }) => key.startsWith(start) && key.endsWith("one end") && strength > 0.99,
  );
  return dots.map(({ key, at: from }) => {
    const name = key.replace(" one end", "");
    const to = picture.dots.find((dot) => dot.key === `${name} two end`)?.at ?? [0, 0];
    const [first, second] = ["one", "two"].map(
      (half) => picture.lines.find((line) => line.key === `${name} ${half}`)?.points ?? [],
    );
    const meets = near(first?.at(-1) ?? [0, 0], second?.at(-1) ?? [9, 9]);
    expect(near(first?.[0] ?? [9, 9], from) && near(second?.[0] ?? [9, 9], to)).toBe(true);
    return {
      name,
      one: stateAt(picture, "one", from),
      two: stateAt(picture, "two", to),
      meets,
    };
  });
}
/** The tiles in full light. */
const litIn = (picture: Picture, module: "one" | "two"): readonly string[] =>
  Array.from({ length: COUNT[module] }, (_, state) => state)
    .filter((state) =>
      picture.surfaces.some(({ key, light }) => key === `${module} ${state}` && light > 0.99),
    )
    .map((state) => wordsAt(picture, module, state));
/** What a card says below the name of its module. */
const saysIn = (picture: Picture, module: "one" | "two"): readonly string[] => {
  const card = boxOf(picture, `card ${module}`);
  return picture.labels
    .filter(({ at: place, strength }) => strength > 0.99 && isIn(place, card))
    .map((label) => wordsOf(label))
    .filter((words) => words.includes(":"));
};
const pressedIn = (picture: Picture): readonly string[] =>
  picture.surfaces
    .filter(({ key, strength }) => key.endsWith(" pressed") && strength > 0.99)
    .map(({ key }) => key.replace("button ", "").replace(" pressed", ""));
/** The states of now: from the large tiles, or from the line between two states. */
function statesIn(picture: Picture): readonly [string, string] | undefined {
  const large = (["one", "two"] as const).map((module) =>
    picture.labels.find(
      ({ key, strength }) => key.startsWith(`inside ${module} `) && strength > 0.99,
    ),
  );
  const [one, two] = large.map((label) => (label === undefined ? undefined : wordsOf(label)));
  if (one !== undefined && two !== undefined) {
    return [one === "empty" ? "" : one, two];
  }
  const [line] = brightLines(picture, "now");
  return line?.one === undefined || line.two === undefined ? undefined : [line.one, line.two];
}

describe("the picture", () => {
  it("joins the states with the same jobs in the same order", () => {
    for (const name of FILM.names.slice(shotOf("lines"))) {
      for (const [picture] of both(at(name))) {
        const lines = picture.lines.filter(({ key }) => key.startsWith("line "));
        expect(lines).toHaveLength(11);
        for (const { key, points } of lines) {
          const one = stateAt(picture, "one", points[0] ?? [0, 0]);
          const two = stateAt(picture, "two", points.at(-1) ?? [0, 0]);
          expect(one, key).toBeDefined();
          // Without the bar, the two lists are the one list.
          expect(two?.replace("|", ""), key).toBe(one);
        }
      }
    }
  });

  it.each([
    ["all add x", "add x", []],
    ["all add y", "add y", []],
    ["all take", "take", []],
    ["all wrong", "wrong take", ["|xy", "|yx"]],
  ] as const)("takes all lines at the same time: %s", (shot, step, broken) => {
    for (const [picture] of both(at(shot))) {
      const lines = brightLines(picture, step);
      const all = NAMES.map((name) => {
        const [one, two] = [fromList(name.replace("|", "")), fromName(name)];
        one.press(step);
        two.press(step);
        const meets = one.state() === two.state().replace("|", "");
        return { name, one: one.state(), two: two.state(), meets };
      });
      expect(all.filter(({ meets }) => !meets).map(({ name }) => name)).toEqual(broken);
      // After the wrong take, only the lines that break stay bright.
      const expected = all.filter(({ meets }) => broken.length === 0 || !meets);
      expect(lines.map(({ one, two, meets }) => ({ one, two, meets }))).toEqual(
        expected.map(({ one, two, meets }) => ({ one, two, meets })),
      );
      expect(pressedIn(picture)).toContain(step === "wrong take" ? "take" : step);
    }
  });

  it("starts each copy of a line on this line", () => {
    for (const name of ["all add x", "all add y", "all take", "all wrong"]) {
      const { drawing } = model({ ...NOBODY, shot: shotOf(name) - 0.7 });
      const step = name === "all wrong" ? "wrong take" : name.replace("all ", "");
      const copies = drawing.lines.filter(({ key }) => key.startsWith(`${step} `));
      expect(copies).toHaveLength(22);
      for (const { key, points } of copies) {
        const [, two, half] = key.replace("wrong take", "wrong").replace("add ", "add").split(" ");
        const line = drawing.lines.find((other) => other.key === `line ${two}`)?.points ?? [];
        const end = half === "one" ? line[0] : line.at(-1);
        expect(near(points[0] ?? [0, 0], end ?? [9, 9]), key).toBe(true);
      }
    }
  });

  it("shows what each state says, and the same at both ends of a line", () => {
    for (const name of ["reads", "answer"]) {
      for (const [picture] of both(at(name))) {
        for (const [two, own] of NAMES.entries()) {
          const one = oneOf(own.replace("|", ""));
          const says = textOf(picture, `two ${two} first`);
          expect(says).toBe(fromName(own).first());
          expect(textOf(picture, `one ${one} first`)).toBe(says);
        }
      }
    }
  });

  it("shows that a public front list is different at both ends of each line", () => {
    for (const [picture] of both(at("public"))) {
      for (const [two, own] of NAMES.entries()) {
        const front = textOf(picture, `two ${two} front`);
        expect(front).toBe(own.split("|")[0] || "empty");
        expect(textOf(picture, `one ${oneOf(own.replace("|", ""))} front`)).toBe("error");
      }
      expect(saysIn(picture, "one")).toEqual(["front: error"]);
      expect(saysIn(picture, "two")).toEqual(["front: x"]);
    }
  });

  it("has each read nearer to its own state than to another one", () => {
    for (const name of ["reads", "public"]) {
      for (const [picture] of both(at(name))) {
        for (const module of ["one", "two"] as const) {
          for (let state = 0; state < COUNT[module]; state++) {
            const key = `${module} ${state} ${name === "reads" ? "first" : "front"}`;
            const read = picture.labels.find((label) => label.key === key);
            expect(read, key).toBeDefined();
            if (read === undefined) {
              continue;
            }
            const [left, right] = edgesOf(read);
            const middle: Place = [(left + right) / 2, read.at[1] - 0.3 * read.size];
            const far = Array.from({ length: COUNT[module] }, (_, other) => {
              const box = boxOf(picture, `${module} ${other}`);
              return Math.hypot(
                (box.left + box.right) / 2 - middle[0],
                (box.top + box.bottom) / 2 - middle[1],
              );
            });
            expect(far.indexOf(Math.min(...far)), key).toBe(state);
          }
        }
      }
    }
  });

  it("follows the buttons in each run", () => {
    const parts: readonly (readonly [Press, readonly string[]])[] = [
      ["take", ["add x", "add y", "both x", "take x", "both y"]],
      ["wrong take", ["wrong add x", "wrong add y", "breaks", "seen"]],
    ];
    for (const [take, names] of parts) {
      const presses: Press[] = [];
      for (const name of names) {
        for (const [picture] of both(at(name))) {
          const pressed = pressedIn(picture).filter((key) => !key.startsWith("choice"));
          expect(pressed, name).toHaveLength(1);
        }
        const [button] = pressedIn(at(name).drawing).filter((key) => !key.startsWith("choice"));
        if (button !== "first") {
          presses.push(button === "take" ? take : (button as Press));
        }
        const { one, two } = runOf(presses);
        const { drawing } = at(name);
        // Before the inside shows, only the answers of the modules are in the picture.
        if (names.includes("breaks")) {
          expect(statesIn(drawing), name).toEqual([one.state(), two.state()]);
        }
        const says = button === "first" ? [`first: ${one.first()}`, `first: ${two.first()}`] : [];
        expect([...saysIn(drawing, "one"), ...saysIn(drawing, "two")], name).toEqual(says);
      }
    }
    // The run in the second step goes on from the first one.
    const { one, two } = runOf(["add x", "add y", "take"]);
    for (const [name, button] of [
      ["inside", "add x"],
      ["from front", "take"],
      ["to back", "add y"],
      ["took", "take"],
    ] as const) {
      one.press(button);
      two.press(button);
      for (const [picture] of both(at(name))) {
        expect(pressedIn(picture)).toEqual([button]);
        expect(statesIn(picture), name).toEqual([one.state(), two.state()]);
      }
    }
    // On its way, the back list is the front list for a moment.
    expect(statesIn(at("turned").drawing)).toEqual(["xy", "xy|"]);
  });

  it("has each word inside its box", () => {
    for (const name of FILM.names) {
      for (const [picture] of both(at(name))) {
        const boxes = [...picture.surfaces].filter(({ strength }) => strength > 0.5);
        for (const label of labelsOf(picture)) {
          const owner =
            /^(one|two) \d+ words$|^button .* words$|^choice (right|wrong) words$/.test(
              label.key,
            ) || /^(card|read|front|inside) /.test(label.key);
          if (!owner || label.strength < 0.99) {
            continue;
          }
          const [left, right] = edgesOf(label);
          const middle: Place = [(left + right) / 2, label.at[1] - 0.2 * label.size];
          const around = boxes
            .map(({ key }) => boxOf(picture, key))
            .filter((box) => isIn(middle, box));
          expect(around.length, `${name}: ${label.key}`).toBeGreaterThan(0);
          for (const box of around) {
            expect(left - box.left, `${name}: ${label.key}`).toBeGreaterThan(0.5);
            expect(box.right - right, `${name}: ${label.key}`).toBeGreaterThan(0.5);
          }
        }
      }
    }
  });
});

/** All that a person can reach with the buttons, and some more. */
const PERSONS = LISTS.flatMap((_, one) =>
  NAMES.flatMap((_, two) =>
    [0, 1, 2, FIRST, 4].flatMap((last) => [0, 1].map((wrong) => ({ one, two, last, wrong }))),
  ),
);
type Person = (typeof PERSONS)[number];

describe("the picture of the person", () => {
  it("shows the states, the line between them, and what they say", () => {
    for (const person of PERSONS) {
      const [list, name] = [LISTS[person.one] ?? "", NAMES[person.two] ?? "|"];
      for (const [picture] of both(at("try", person))) {
        expect(litIn(picture, "one")).toEqual([list]);
        expect(litIn(picture, "two")).toEqual([name]);
        expect(brightLines(picture, "now")).toEqual([
          { name: "now", one: list, two: name, meets: list === name.replace("|", "") },
        ]);
        const says = person.last === FIRST;
        expect(saysIn(picture, "one")).toEqual(says ? [`first: ${fromList(list).first()}`] : []);
        expect(saysIn(picture, "two")).toEqual(says ? [`first: ${fromName(name).first()}`] : []);
        expect(pressedIn(picture)).toEqual([
          ...ROW.filter((_, i) => i + 1 === person.last),
          `choice ${person.wrong === 1 ? "wrong" : "right"}`,
        ]);
      }
    }
  });

  it("goes on with each click as the modules do", () => {
    for (const person of PERSONS) {
      const { areas } = at("try", person).drawing;
      expect(areas.map(({ key }) => key)).toEqual([
        "add x",
        "add y",
        "first",
        "take",
        "right",
        "wrong",
      ]);
      const goes = (key: string): Person => ({
        ...person,
        ...areas.find((area) => area.key === key)?.set,
      });
      for (const button of ["add x", "add y", "take"] as const) {
        const [one, two] = [fromList(LISTS[person.one] ?? ""), fromName(NAMES[person.two] ?? "|")];
        const step = button === "take" && person.wrong === 1 ? "wrong take" : button;
        one.press(step);
        two.press(step);
        const next = goes(button);
        expect([LISTS[next.one], NAMES[next.two], next.last, next.wrong]).toEqual([
          one.state(),
          two.state(),
          ROW.indexOf(button) + 1,
          person.wrong,
        ]);
      }
      expect(goes("first")).toEqual({ ...person, last: FIRST });
      expect(goes("right")).toEqual({ ...person, wrong: 0 });
      expect(goes("wrong")).toEqual({ ...person, wrong: 1 });
    }
  });

  it("has the areas on the buttons, and only at the end", () => {
    for (const [picture] of both(at("try"))) {
      for (const { key, corners } of picture.areas) {
        const box = boxOf(
          picture,
          key === "right" || key === "wrong" ? `choice ${key}` : `button ${key}`,
        );
        const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
        expect(Math.min(...xs)).toBeCloseTo(box.left);
        expect(Math.max(...xs)).toBeCloseTo(box.right);
        expect(Math.min(...ys)).toBeCloseTo(box.top);
        expect(Math.max(...ys)).toBeCloseTo(box.bottom);
      }
    }
    expect(FILM.names.filter((name) => at(name).drawing.areas.length > 0)).toEqual(["try"]);
  });
});

const params: fc.Arbitrary<LinesParams> = fc.record({
  // Each shot, and moments between two shots.
  shot: fc.integer({ min: 0, max: LAST * 40 }).map((n) => n / 40),
  guess: fc.nat(3),
  one: fc.nat(LISTS.length - 1),
  two: fc.nat(NAMES.length - 1),
  last: fc.nat(ROW.length),
  wrong: fc.nat(1),
});

describe("the picture in motion", () => {
  test.prop([params])("has all of its parts inside, and each part one time", (p) => {
    for (const [picture, right] of both(model(p))) {
      expect(outsideOf(picture, right), `${p.shot}`).toEqual([]);
      expect(doubleKeys(picture)).toEqual([]);
      expect(textsOnTexts(picture), `${p.shot}`).toEqual([]);
    }
  });

  it("has no part that comes or goes at once", () => {
    for (const form of ["drawing", "tall"] as const) {
      const film = (shot: number) => model({ ...NOBODY, shot })[form];
      expect(jumpsOf(film, LAST - 0.001, "lines too")).toEqual([]);
    }
  });

  it("changes nothing when the person gets the buttons", () => {
    const [before, after] = [model({ ...NOBODY, shot: LAST - 1e-7 }), at("try")];
    for (const form of ["drawing", "tall"] as const) {
      const partsOf = (picture: Picture) => [
        litIn(picture, "one"),
        litIn(picture, "two"),
        brightLines(picture, "now"),
        saysIn(picture, "one"),
        pressedIn(picture),
      ];
      expect(partsOf(before[form])).toEqual(partsOf(after[form]));
    }
  });

  it("has the answer color only for the lines that are the answer", () => {
    const isAnswer = (tone: unknown): boolean =>
      tone === "answer" ||
      (typeof tone === "object" && tone !== null && "k" in tone && "to" in tone
        ? tone.to === "answer" && tone.k !== 0
        : false);
    const shown = FILM.names.filter((name) =>
      at(name).drawing.lines.some(({ tone }) => isAnswer(tone)),
    );
    expect(shown).toEqual(["answer", "more jobs", "private"]);
  });
});

describe("the captions", () => {
  it("say where the states of the person are, and what the modules say", () => {
    for (const person of PERSONS) {
      const { caption } = scene.frame(scene.duration, person);
      const [list, name] = [LISTS[person.one] ?? "", NAMES[person.two] ?? "|"];
      const [one, two] = [fromList(list).first(), fromName(name).first()];
      const joined = list === name.replace("|", "");
      if (person.last !== FIRST) {
        expect(caption).toBe(
          joined ? "On a line: no difference to see." : "No line here. Now press “first”.",
        );
      } else if (joined) {
        expect(caption).toBe(`On a line: both say ${one}.`);
      } else {
        expect(caption).toBe(
          one === two ? `No line, but both say ${one}.` : `No line: they say ${one} and ${two}.`,
        );
      }
    }
  });

  it("answer what the person chose", () => {
    const asked = Array.from({ length: Math.ceil(scene.duration * 4) }, (_, i) => i / 4)
      .map((t) => scene.frame(t, {}).question)
      .find((question) => question?.key === "guess");
    const replyTo = (guess: number) => scene.frame(asked?.resumeAt ?? 0, { guess }).caption;
    for (const [i, name] of GUESSES.entries()) {
      const [one, two] = [fromList(name.replace("|", "")), fromName(name)];
      one.press("wrong take");
      two.press("wrong take");
      const breaks = one.state() !== two.state().replace("|", "");
      expect(replyTo(i + 1), name).toMatch(breaks ? /^Right/ : /^No/);
    }
    // The reasons in the answers: a front list with a job, and only one job.
    expect(GUESSES[0].startsWith("|")).toBe(false);
    expect(GUESSES[1]).toHaveLength(2);
    expect(replyTo(3)).toContain(GUESSES[2]);
  });

  it("tell only what the picture shows at that moment", () => {
    const seen = restsOf(scene);
    const pictureAt = (caption: string): Picture => {
      const shot = seen.get(caption);
      expect(shot, caption).toBeDefined();
      return model({ ...NOBODY, shot: shot ?? 0 }).drawing;
    };
    const says = (caption: string) => {
      const picture = pictureAt(caption);
      return [...saysIn(picture, "one"), ...saysIn(picture, "two")];
    };
    expect(says("Both say: the first job is x.")).toEqual(["first: x", "first: x"]);
    expect(says("After “take”, both say y.")).toEqual(["first: y", "first: y"]);
    expect(says("Then “first” shows it: y and x.")).toEqual(["first: y", "first: x"]);
    expect(statesIn(pictureAt("Inside, they are not equal."))).toEqual(["yx", "y|x"]);
    expect(statesIn(pictureAt("Both modules start on a line."))).toEqual(["", "|"]);
    const partners = pictureAt("One list can have three partners.");
    expect(litIn(partners, "one")).toHaveLength(1);
    expect(litIn(partners, "two")).toHaveLength(3);
    const broken = pictureAt("Two of the eleven lines break.");
    expect(brightLines(broken, "wrong take").filter(({ meets }) => !meets)).toHaveLength(2);
    expect(broken.lines.filter(({ key }) => key.startsWith("line "))).toHaveLength(11);
    expect(strengthOf(broken, "choice wrong pressed")).toBe(1);
    expect(brightLines(pictureAt("This “take” breaks the line."), "now")).toEqual([
      { name: "now", one: "y", two: "|x", meets: false },
    ]);
  });
});

it("names each state one time", () => {
  expect(NAMES.map(twoOf)).toEqual(NAMES.map((_, i) => i));
});
