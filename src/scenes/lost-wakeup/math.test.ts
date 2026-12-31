import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing } from "../../math/drawing";
import { restsOf } from "../../test/film";
import {
  boxOf,
  doubleKeys,
  jumpsOf,
  labelsOf,
  lettersOf,
  outsideOf,
  textOf,
} from "../../test/picture";
import { model, type Tone, type WakeParams } from "./math";
import { ANSWERS, REPAIR_NAMES } from "./math/draw";
import { FILM, NOTES, QUESTIONS, type Question, shotOf } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { REPAIRS, type Repair, type Span, STARTS, statesOf, visitOf } from "./math/visit";
import { scene } from "./scene";

/** The small steps of the second way to calculate, in one minute. All times of the scene are on one of them. */
const TICKS = 20;
/** Ben can want to come at each of these moments. If Ada does something at the same moment, Ada is first. */
const MOMENTS: fc.Arbitrary<number> = fc
  .oneof(fc.integer({ min: 12, max: 148 }), fc.constantFrom(53, 60, 100))
  .map((tick) => tick / TICKS);
const REPAIR = fc.constantFrom(...REPAIRS);

/**
 * A second way to calculate: Ada and Ben are two programs that run at the same time. In each
 * small step, each one knows only what is on the table and on the bench now, and if the lock
 * is free.
 */
function byHand(wants: number, repair: Repair) {
  const looks: number[] = [];
  const [sleeps, notes, locks]: [Span[], Span[], Span[]] = [[], [], []];
  const opens = (list: Span[], tick: number): void => {
    list.push({ from: tick / TICKS, to: null });
  };
  const closes = (list: Span[], tick: number): void => {
    const last = list.pop();
    if (last !== undefined) {
      list.push({ ...last, to: tick / TICKS });
    }
  };
  let [bread, note, eats, nobody] = [false, false, false, false];
  let comes: number | null = null;
  /** The next thing that each person does, and when. */
  let ada: { readonly does: "lock" | "look" | "lie down" | "unlock"; readonly at: number } | null =
    {
      does: "lock",
      at: 53,
    };
  let ben: number | "waits" | null = Math.round(wants * TICKS);
  const isOpen = (list: readonly Span[]): boolean => list.at(-1)?.to === null;
  const unlock = (tick: number): void => {
    if (isOpen(locks)) {
      closes(locks, tick);
      if (ben === "waits") {
        ben = tick + 10;
      }
    }
  };
  for (let tick = 0; tick < 400; tick += 1) {
    if (ada?.at === tick) {
      if (ada.does === "lock") {
        if (repair === "lock") {
          opens(locks, tick);
        }
        ada = { does: "look", at: tick + 7 };
      } else if (ada.does === "look") {
        looks.push(tick / TICKS);
        eats = bread;
        ada = bread ? { does: "unlock", at: tick + 7 } : { does: "lie down", at: tick + 40 };
      } else if (ada.does === "lie down" && note) {
        note = false;
        closes(notes, tick);
        ada = { does: "lock", at: tick + 13 };
      } else {
        if (ada.does === "lie down") {
          opens(sleeps, tick);
        }
        unlock(tick);
        ada = null;
      }
    }
    if (ben === tick) {
      if (isOpen(locks)) {
        ben = "waits";
        continue;
      }
      bread = true;
      comes = tick / TICKS;
      nobody = !isOpen(sleeps);
      if (isOpen(sleeps)) {
        closes(sleeps, tick);
        ada = { does: "lock", at: tick + 13 };
      } else if (repair === "note") {
        note = true;
        opens(notes, tick);
      }
    }
  }
  return { looks, sleeps, notes, locks, eats, nobody, comes };
}
/** All moments of a visit, with the same small error in each way to calculate. */
const rounded = (value: unknown): unknown =>
  JSON.parse(JSON.stringify(value, (_, x) => (typeof x === "number" ? Number(x.toFixed(6)) : x)));

describe("the visit", () => {
  test.prop([MOMENTS, REPAIR])(
    "is the one of two programs that run at one time",
    (wants, repair) => {
      const { ben, looks, sleep, note, locks, eats, nobody } = visitOf(wants, repair);
      const list = (span: Span | null) => (span === null ? [] : [span]);
      expect(
        rounded({
          looks,
          sleeps: list(sleep),
          notes: list(note),
          locks,
          eats,
          nobody,
          comes: ben.comes,
        }),
      ).toEqual(rounded(byHand(wants, repair)));
    },
  );

  test.prop([MOMENTS])(
    "has a bad end only if Ben comes between the look and the sleep",
    (wants) => {
      expect(visitOf(wants, "none").eats).toBe(!(3 <= wants && wants < 5));
      expect(visitOf(wants, "lock").eats).toBe(true);
      expect(visitOf(wants, "note").eats).toBe(true);
    },
  );

  test.prop([MOMENTS, REPAIR])(
    "has states that follow the bench and the table",
    (wants, repair) => {
      const visit = visitOf(wants, repair);
      const { looks, sleeps, eats } = byHand(wants, repair);
      const states = statesOf(visit);
      // The state at a time, from the other way to calculate.
      for (let time = 0.025; time < 12; time += 0.05) {
        const now = states.filter(([, start]) => start <= time).at(-1)?.[0] ?? null;
        const isAsleep = sleeps.some(({ from, to }) => from <= time && (to === null || time < to));
        const hasFood = eats && (looks.at(-1) ?? 0) <= time;
        expect(now, `at ${time}`).toBe(
          time < (looks[0] ?? 0) ? null : isAsleep ? "asleep" : hasFood ? "eats" : "awake",
        );
      }
      expect(states.map(([, start]) => start)).toEqual(
        states.map(([, start]) => start).sort((a, b) => a - b),
      );
    },
  );

  it("has one start before the look, one between, and one in the sleep", () => {
    expect(STARTS.map((start) => visitOf(start, "none").eats)).toEqual([true, false, true]);
    expect(STARTS.map((start) => visitOf(start, "none").nobody)).toEqual([true, true, false]);
  });
});

type Picture = Drawing<Tone>;
const NOTHING: WakeParams = { shot: 0, early: 0, between: 0, unlock: 0, start: 0, repair: 0 };
const at = (shot: string, more: Partial<WakeParams> = {}): WakeParams => ({
  ...NOTHING,
  shot: shotOf(shot),
  ...more,
});
const FORMS = [WIDE, TALL] as const;
const formsOf = (p: WakeParams) =>
  [model(p).drawing, model(p).tall].map((picture, i) => ({
    picture,
    form: FORMS[i] ?? WIDE,
    /** Half of the width of the form. */
    right: [800 / 9, 40][i] ?? 0,
  }));
const LAST = FILM.names.length - 1;
const params: fc.Arbitrary<WakeParams> = fc.oneof(
  fc.record({
    // Each shot, and moments between two shots.
    shot: fc.integer({ min: 0, max: LAST * 20 }).map((n) => n / 20),
    early: fc.nat(2),
    between: fc.nat(2),
    unlock: fc.nat(2),
    start: fc.constant(0),
    repair: fc.constant(0),
  }),
  fc.record({
    shot: fc.constant(LAST),
    early: fc.constant(0),
    between: fc.constant(0),
    unlock: fc.constant(0),
    start: fc.nat(STARTS.length),
    repair: fc.nat(REPAIRS.length),
  }),
);
const EVERY = Array.from({ length: 50 * LAST + 1 }, (_, part) => part / 50);

const lineOf = ({ lines }: Picture, key: string) => lines.find((line) => line.key === key);
const toneOf = (picture: Picture, key: string): Tone | undefined =>
  picture.surfaces.find((surface) => surface.key === key)?.tone;
/** The one word for what Ada does now, if it is there completely. */
const stateOf = (picture: Picture): string | undefined => {
  const words = labelsOf(picture).filter(({ key }) => key.startsWith("state "));
  expect(words.length).toBeLessThanOrEqual(1);
  return words[0]?.strength === 1 ? textOf(picture, words[0].key) : undefined;
};

/** Each part of the picture has its name, and no name is on a part of something else. */
function checkWords(picture: Picture, isLocked: boolean): void {
  const wordOf = (key: string) => {
    const word = labelsOf(picture).find((text) => text.key === key);
    return word === undefined ? undefined : { strength: word.strength, box: lettersOf(word) };
  };
  if (isLocked) {
    expect(wordOf("locked")?.strength).toBe(1);
  }
  if (toneOf(picture, "note") !== undefined) {
    // In the bar, or beside a short one.
    const strengths = [wordOf("note words")?.strength ?? 0, wordOf("note beside")?.strength ?? 0];
    expect([...strengths].sort()).toEqual([0, 1]);
  }
  // Text on a bright bar is dark.
  for (const [key, tone] of [
    ["no bread", "text"],
    ["bread", "dark"],
    ["sleep", "dark"],
    ["note", "dark"],
  ]) {
    const word = labelsOf(picture).find((text) => text.key === `${key} words`);
    expect([undefined, tone], key).toContain(word?.parts[0]?.tone);
  }
  for (const [key, bar] of [
    ["nobody", "sleep"],
    ["note beside", "sleep"],
    ["locked", "lock 1"],
  ] as const) {
    const box = wordOf(key)?.box;
    if (box !== undefined && toneOf(picture, bar) !== undefined) {
      const { left, right } = boxOf(picture, bar);
      expect(box[1][0] < left || right < box[0][0], `${key} on ${bar}`).toBe(true);
    }
  }
}

/** The picture shows everything of a visit up to now, and nothing after it. */
function checkVisit(p: WakeParams, wants: number, repair: Repair, now: number): void {
  const hand = byHand(wants, repair);
  const comes = hand.comes ?? 0;
  for (const { picture, form } of formsOf(p)) {
    const minute = (form.ends[1] - form.ends[0]) / 7;
    const x = (time: number): number => form.ends[0] + (time - 0.5) * minute;
    const [table, bench] = [boxOf(picture, "table"), boxOf(picture, "bench")];
    /** The parts of a row with these keys go from and to these times. */
    const checkBars = (
      keys: RegExp,
      spans: readonly Span[],
      tone: Tone,
      row: { readonly top: number; readonly bottom: number },
    ): void => {
      const found = picture.surfaces.filter(({ key }) => keys.test(key)).map(({ key }) => key);
      const seen = spans.filter(({ from }) => from < now);
      expect(found.length, `${keys}`).toBe(seen.length);
      seen.forEach(({ from, to }, i) => {
        const box = boxOf(picture, found[i] ?? "");
        expect(box.left).toBeCloseTo(x(from), 6);
        expect(box.right).toBeCloseTo(x(Math.min(to ?? 99, now)), 6);
        expect([box.top <= row.top, box.bottom >= row.bottom]).toEqual([true, true]);
        expect(toneOf(picture, found[i] ?? "")).toBe(tone);
      });
    };
    checkBars(/^no bread$/, [{ from: 0.5, to: comes }], "start", table);
    checkBars(/^bread$/, [{ from: comes, to: null }], "Ben", table);
    checkBars(/^sleep$/, hand.sleeps, "Ada", bench);
    checkBars(/^note$/, hand.notes, "Ben", bench);
    checkBars(/^lock /, hand.locks, "Ada", { top: table.top - 1, bottom: bench.bottom + 1 });

    // Ada is at the table at each look.
    const seen = hand.looks.filter((look) => look < now);
    expect(picture.dots.map(({ at: place }) => place)).toEqual(
      seen.map((look) => [x(look), table.bottom]),
    );
    // The way from the look to the bench ends at the moment of the sleep, or at the note.
    const leaves = hand.sleeps[0]?.from ?? hand.notes.find(({ to }) => to !== null)?.to ?? null;
    const way = lineOf(picture, "Ada goes")?.points;
    if (leaves === null || now <= 3) {
      expect(way).toBeUndefined();
    } else if (now >= leaves) {
      expect(way?.[0]).toEqual([x(3), table.bottom]);
      expect(way?.[1]?.[0]).toBeCloseTo(x(5), 6);
      expect(way?.[1]?.[1]).toBeCloseTo(bench.top, 6);
    } else {
      expect(way?.[1]?.[0]).toBeCloseTo(x(now), 6);
    }
    const back = lineOf(picture, "Ada comes back")?.points;
    if (seen.length < 2) {
      expect(now < (hand.sleeps[0]?.to ?? 99) ? back : undefined).toBeUndefined();
    } else {
      expect(back?.[0]?.[0]).toBeCloseTo(x(hand.sleeps[0]?.to ?? 5), 6);
      expect(back?.[0]?.[1]).toBe(bench.top);
      expect(back?.[1]?.[0]).toBeCloseTo(x(seen[1] ?? 0), 6);
      expect(back?.[1]?.[1]).toBeCloseTo(table.bottom, 6);
    }

    // Ben goes through both rows at the moment at which the bread comes.
    const wakes = lineOf(picture, "Ben wakes")?.points;
    if (now < comes) {
      expect(wakes).toBeUndefined();
      expect(lineOf(picture, "Ben brings bread")).toBeUndefined();
    } else if (now > comes + 0.3) {
      expect(lineOf(picture, "Ben brings bread")?.points[1]).toEqual([x(comes), table.top]);
      expect(wakes?.[0]).toEqual([x(comes), table.bottom]);
      expect(wakes?.[1]?.[0]).toBe(x(comes));
      expect(wakes?.[1]?.[1]).toBeCloseTo(bench.bottom, 6);
    }
    const waits = lineOf(picture, "Ben waits")?.points;
    expect(waits !== undefined).toBe(now > wants && comes > wants);
    if (waits !== undefined) {
      expect(waits[1]?.[0]).toBeCloseTo(x(Math.min(now, comes)), 6);
      expect(waits[1]?.[1]).toBe(form.ben);
    }
    const isAlone = hand.nobody && hand.notes.length === 0 && now > comes + 0.3;
    expect(textOf(picture, "nobody")).toBe(isAlone ? "wakes nobody" : undefined);
    checkWords(picture, hand.locks.length > 0 && now > 4);
  }
}

describe("the picture", () => {
  it.each([
    ["start", 6, "none", 1.4, undefined],
    ["Ada looks", 6, "none", 3.4, "awake"],
    ["Ada sleeps", 6, "none", 5.7, "asleep"],
    ["Ben comes", 6, "none", 6.4, "awake"],
    ["Ada eats", 6, "none", 7.5, "eats"],
    ["next day, empty", 2, "none", 1.4, undefined],
    ["Ben is early", 2, "none", 2.55, undefined],
    ["bread is there", 2, "none", 4, "eats"],
    ["no bread yet", 4, "none", 3.4, "awake"],
    ["Ben is between", 4, "none", 4.55, "awake"],
    ["asleep", 4, "none", 7.5, "asleep"],
    ["Ada locks", 4, "lock", 3.4, "awake"],
    ["Ben waits", 4, "lock", 4.75, "awake"],
    ["one step", 4, "lock", 5.45, "asleep"],
    ["Ben finds Ada", 4, "lock", 5.9, "awake"],
    ["Ada eats again", 4, "lock", 7.5, "eats"],
    ["try", 4, "none", 7.5, "asleep"],
  ] as const)("shows the visit in the shot %s", (shot, wants, repair, now, state) => {
    checkVisit(at(shot), wants, repair, now);
    for (const { picture } of formsOf(at(shot))) {
      expect(stateOf(picture)).toBe(state);
    }
  });

  test.prop([fc.nat(STARTS.length - 1), fc.nat(REPAIRS.length - 1)])(
    "shows the visit of the person in the last step",
    (i, k) => {
      const [wants, repair] = [STARTS[i] ?? 0, REPAIRS[k] ?? "none"];
      const p = at("try", { start: i + 1, repair: k + 1 });
      checkVisit(p, wants, repair, 7.5);
      const { eats } = byHand(wants, repair);
      for (const { picture } of formsOf(p)) {
        expect(stateOf(picture)).toBe(eats ? "eats" : "asleep");
        // Only the good end is cream.
        const word = labelsOf(picture).find(({ key }) => key.startsWith("state "));
        expect(word?.parts[0]?.tone).toBe(eats ? "answer" : "Ada");
        // The choices of the person are the pressed ones, and only these.
        const pressed = picture.areas.filter((area) => area.pressed).map(({ set }) => set);
        expect(pressed).toEqual([{ start: i + 1 }, { repair: k + 1 }]);
        // They look chosen, and no other one does. A repair is for both people.
        const buttons = picture.surfaces.filter(({ key }) => /^(time|repair) /.test(key));
        expect(buttons.map(({ tone }) => tone)).toEqual([
          ...STARTS.map((_, one) => (one === i ? "Ben" : "button")),
          ...REPAIRS.map((_, one) => (one === k ? "chosen" : "button")),
        ]);
        expect(picture.areas.map(({ label }) => label)).toEqual([
          "Ben comes at 9:02",
          "Ben comes at 9:04",
          "Ben comes at 9:06",
          ...REPAIRS.map((one) => REPAIR_NAMES[one]),
        ]);
      }
    },
  );

  it("has the same areas before and after a click, and none is pressed before", () => {
    const areas = (p: WakeParams) => model(p).drawing.areas.map(({ key }) => key);
    expect(areas(at("try"))).toEqual(areas(at("try", { start: 3, repair: 2 })));
    expect(model(at("try")).drawing.areas.filter(({ pressed }) => pressed)).toEqual([]);
    const one = model(at("try", { start: 2 })).drawing.areas.filter(({ pressed }) => pressed);
    expect(one.map(({ set }) => set)).toEqual([{ start: 2 }]);
  });

  it("shows no answer before the person has answered", () => {
    for (const { picture } of formsOf(at("ask early"))) {
      expect([picture.dots, stateOf(picture)]).toEqual([[], undefined]);
    }
    for (const { picture } of formsOf(at("ask between"))) {
      expect([toneOf(picture, "sleep"), stateOf(picture)]).toEqual([undefined, "awake"]);
    }
    for (const { picture } of formsOf(at("ask unlock"))) {
      expect(boxOf(picture, "lock 0").right).toBe(boxOf(picture, "no bread").right);
      expect(toneOf(picture, "sleep")).toBeUndefined();
    }
  });

  it("has no jump: no part comes or goes at once", () => {
    for (const form of ["drawing", "tall"] as const) {
      expect(jumpsOf((shot) => model({ ...NOTHING, shot })[form], LAST, "lines too")).toEqual([]);
    }
  });

  it("always has a table without a gap, up to the time now", () => {
    for (const shot of EVERY) {
      const { drawing } = model({ ...NOTHING, shot });
      const { now } = FILM.at(shot);
      const end = WIDE.ends[0] + ((now - 0.5) / 7) * (WIDE.ends[1] - WIDE.ends[0]);
      const empty = boxOf(drawing, "no bread");
      const last = toneOf(drawing, "bread") === undefined ? empty : boxOf(drawing, "bread");
      expect(empty.left).toBe(WIDE.ends[0]);
      expect(last.right, `at ${shot}`).toBeCloseTo(end, 6);
      expect(last === empty || last.left === empty.right, `at ${shot}`).toBe(true);
    }
  });

  it("has names that end before the line of Ben, and rests with no part half gone", () => {
    for (const [i, shot] of FILM.names.entries()) {
      for (const { picture } of formsOf({ ...NOTHING, shot: i })) {
        const names = labelsOf(picture).filter(({ key }) =>
          ["Table", "Ada", "Bench"].includes(key),
        );
        const ends = names.map((name) => lettersOf(name)[1][0]);
        const ben = (lineOf(picture, "Ben wakes")?.points ?? []).map(([x]) => x);
        expect(Math.max(...ends) + 1, shot).toBeLessThan(
          Math.min(...ben, boxOf(picture, "table").right),
        );
        const parts = [
          ...labelsOf(picture),
          ...picture.lines,
          ...picture.dots,
          ...picture.surfaces,
        ];
        expect(
          parts.filter(({ strength }) => strength !== 1).map(({ key }) => key),
          shot,
        ).toEqual([]);
      }
    }
  });

  it("changes the day only while nothing of the day shows", () => {
    const days = [
      ["next day", "next day, empty"],
      ["third day", "third day, empty"],
      ["same day", "same day, lock"],
      ["last day", "last day, empty"],
    ] as const;
    for (const [from, to] of days) {
      expect(model(at(to)).drawing).toEqual(model(at(from)).drawing);
      for (let part = 0; part <= 20; part += 1) {
        const { drawing } = model({ ...NOTHING, shot: shotOf(from) + part / 20 });
        expect([drawing.lines, drawing.dots], from).toEqual([[], []]);
      }
    }
  });

  test.prop([params])("keeps everything in the picture, without a double key", (p) => {
    for (const { picture, right } of formsOf(p)) {
      expect(outsideOf(picture, right)).toEqual([]);
      expect(doubleKeys(picture)).toEqual([]);
    }
  });

  it("says in a small line what is not in the caption", () => {
    const said: Readonly<Record<string, string>> = {
      "not kept": NOTES.kept,
      lost: NOTES.name,
      "one step": NOTES.wait,
      "Ben finds Ada": NOTES.wait,
    };
    for (const [i, name] of FILM.names.entries()) {
      for (const { picture } of formsOf({ ...NOTHING, shot: i })) {
        const shown = labelsOf(picture).filter(({ key }) => key.startsWith("note "));
        expect(shown.map(({ key }) => textOf(picture, key))).toEqual(
          said[name] === undefined ? [] : [said[name]],
        );
      }
    }
  });
});

describe("the questions", () => {
  /** The caption after an answer to a question. */
  const replyTo = (key: Question, answer: number): string => {
    const asked = Array.from({ length: Math.ceil(scene.duration * 4) }, (_, i) => i / 4)
      .map((t) => scene.frame(t, {}).question)
      .find((question) => question?.key === key);
    return scene.frame(asked?.resumeAt ?? 0, answer === 0 ? {} : { [key]: answer }).caption;
  };

  it("have a reply to each answer, and one if nobody answers", () => {
    expect([1, 2, 0].map((answer) => replyTo("early", answer))).toEqual([
      "Right, the bread is still there.",
      "Yes, the bread is still there.",
      "Yes: the bread is still there.",
    ]);
    expect(byHand(2, "none").eats).toBe(true);
    expect([2, 1, 0].map((answer) => replyTo("between", answer))).toEqual([
      "Right: Ada sleeps for ever.",
      "No: Ada sleeps for ever.",
      "No: Ada sleeps for ever.",
    ]);
    expect(byHand(4, "none").eats).toBe(false);
    expect([2, 1, 0].map((answer) => replyTo("unlock", answer))).toEqual([
      "Right, in one step with the sleep.",
      "Too early: then the gap is back.",
      "Unlock in one step with the sleep.",
    ]);
  });

  it("say why Ada must unlock in one step, or say it again after a wrong answer", () => {
    const lastWords = (answer: number) =>
      Array.from({ length: Math.ceil(scene.duration * 4) }, (_, i) =>
        scene.frame(i / 4, answer === 0 ? {} : { unlock: answer }),
      )
        .filter(({ params: { shot } }) => shot === shotOf("one step"))
        .at(-1)?.caption;
    expect(lastWords(1)).toBe("Unlock in one step with the sleep.");
    expect([lastWords(2), lastWords(0)]).toEqual([
      "If not, Ben can come in the gap.",
      "If not, Ben can come in the gap.",
    ]);
  });

  it("can be answered with a click on a pill", () => {
    for (const key of QUESTIONS) {
      for (const { picture } of formsOf(at(`ask ${key}`))) {
        expect(picture.areas.map(({ label, set }) => [label, set])).toEqual(
          ANSWERS[key].map((label, i) => [label, { [key]: i + 1 }]),
        );
      }
    }
  });
});

describe("the captions", () => {
  it("stand at the shot that shows what they say", () => {
    const said: Readonly<Record<string, string>> = {
      "Ada wants bread.": "start",
      "Ada looks: no bread on the table.": "Ada looks",
      "So Ada lies down on the bench.": "Ada sleeps",
      "Ben brings bread and wakes Ada.": "Ben comes",
      "Ada looks again, and now eats.": "Ada eats",
      "The next day, Ben comes first.": "Ben is early",
      "Nobody is on the bench to wake.": "Ben is early",
      "Yes: the bread is still there.": "not kept",
      "A third day. Ada looks: no bread.": "no bread yet",
      "Ada goes to the bench. Ben comes.": "Ben is between",
      "No: Ada sleeps for ever.": "asleep",
      "The look was before the bread.": "asleep",
      "The sleep was after the wake-up.": "lost",
      "The same day. The table has a lock.": "same day, lock",
      "Ada locks first, and then looks.": "Ada locks",
      "Ben needs this lock, and waits.": "Ben waits",
      "Unlock in one step with the sleep.": "one step",
      "If not, Ben can come in the gap.": "one step",
      "So Ben finds Ada on the bench.": "Ben finds Ada",
      "Ada wakes, locks, looks, and eats.": "Ada eats again",
    };
    const seen = restsOf(scene);
    for (const [words, shot] of Object.entries(said)) {
      expect(seen.get(words), words).toBe(shotOf(shot));
    }
  });

  it("say what the choice of the person does", () => {
    const words = (start: number, repair: number) =>
      scene.frame(scene.duration, {
        ...(start > 0 ? { start } : {}),
        ...(repair > 0 ? { repair } : {}),
      }).caption;
    expect(words(0, 0)).toBe("Choose when Ben comes.");
    for (const repair of [0, 1, 2, 3]) {
      expect(words(3, repair)).toBe("Ben finds Ada on the bench.");
    }
    for (const repair of [0, 1, 2]) {
      expect(words(1, repair)).toBe("The bread is there before the look.");
    }
    expect(words(1, 3)).toBe("Ada eats. The note of Ben stays.");
    for (const start of [0, 2]) {
      expect(words(start, 1)).toBe("Ben finds nobody. Ada sleeps on.");
      expect(words(start, 2)).toBe("Ben waits, and finds Ada asleep.");
      expect(words(start, 3)).toBe("Ben leaves a note. Ada finds it.");
    }
    expect(words(2, 0)).toBe(words(2, 1));
  });
});
