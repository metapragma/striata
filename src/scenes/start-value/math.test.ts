import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing, Label } from "../../math/drawing";
import { captionsOf } from "../../test/film";
import {
  boxOf,
  doubleKeys,
  isIn,
  jumpsOf,
  labelsOf,
  lettersOf,
  outsideOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { model, type StartParams, type Tone } from "./math";
import { type Calls, CELLS, endOf, FIRST, LOAVES, MOST_PLACES, waitingAt } from "./math/counts";
import { ANSWERS } from "./math/draw";
import { FILM, NOTES, shotOf } from "./math/film";
import { scene } from "./scene";
import { tones } from "./symbols";

/**
 * A second way to calculate: real semaphores. A semaphore is one number. A post adds 1, and a wait
 * takes 1, but only if the number is not 0. Wait, work and post are three steps, and all orders of
 * the steps of the two people are tried.
 */
interface State {
  readonly baked: number;
  readonly taken: number;
  readonly loaves: number;
  readonly places: number;
  /** 0: before the wait. 1: the wait has passed. 2: the work is done, and the post comes next. */
  readonly adaIs: number;
  readonly benIs: number;
}
function runs({ ada, ben, places }: Calls) {
  const ends: State[] = [];
  const seen = new Map<string, State>();
  const go = (now: State): void => {
    const key = JSON.stringify(now);
    if (seen.has(key)) {
      return;
    }
    seen.set(key, now);
    const next: State[] = [];
    if (now.adaIs === 0 && now.baked < ada && now.places > 0) {
      next.push({ ...now, adaIs: 1, places: now.places - 1 });
    } else if (now.adaIs === 1) {
      next.push({ ...now, adaIs: 2, baked: now.baked + 1 });
    } else if (now.adaIs === 2) {
      next.push({ ...now, adaIs: 0, loaves: now.loaves + 1 });
    }
    if (now.benIs === 0 && now.taken < ben && now.loaves > 0) {
      next.push({ ...now, benIs: 1, loaves: now.loaves - 1 });
    } else if (now.benIs === 1) {
      next.push({ ...now, benIs: 2, taken: now.taken + 1 });
    } else if (now.benIs === 2) {
      next.push({ ...now, benIs: 0, places: now.places + 1 });
    }
    if (next.length === 0) {
      ends.push(now);
    }
    next.forEach(go);
  };
  go({ baked: 0, taken: 0, loaves: 0, places, adaIs: 0, benIs: 0 });
  return { ends, states: [...seen.values()] };
}
/** All choices of the last step, with the end of the run. */
const CHOICES = Array.from({ length: (MOST_PLACES + 1) * 49 }, (_, n) => {
  const calls: Calls = { ada: n % 7, ben: Math.floor(n / 7) % 7, places: Math.floor(n / 49) };
  const { ends, states } = runs(calls);
  return { name: JSON.stringify(calls), calls, ends, states };
});

describe("two semaphores", () => {
  it("come to the same end in each order of the steps", () => {
    expect([LOAVES, MOST_PLACES, CELLS]).toEqual([6, 3, 9]);
    for (const { name, calls, ends, states } of CHOICES) {
      const { baked, taken } = endOf(calls);
      expect(ends, name).toEqual([
        {
          baked,
          taken,
          loaves: baked - taken,
          places: calls.places + taken - baked,
          adaIs: 0,
          benIs: 0,
        },
      ]);
      expect(waitingAt(calls), name).toEqual({ ada: baked < calls.ada, ben: taken < calls.ben });
      // The rule of the scene: nobody is further ahead than the start value.
      for (const state of states) {
        expect(state.baked - state.taken).toBeLessThanOrEqual(calls.places);
        expect(state.taken - state.baked).toBeLessThanOrEqual(0);
      }
    }
  });

  // The table of the research file.
  it.each([
    [0, "0 0", "0 0", "0 0"],
    [1, "3 2", "2 2", "1 0"],
    [2, "4 2", "2 2", "2 0"],
    [3, "5 2", "2 2", "3 0"],
  ])("have the ends of the table with %i places", (places, ...ends) => {
    const clicks = [
      { ada: 6, ben: 2 },
      { ada: 2, ben: 6 },
      { ada: 6, ben: 0 },
    ];
    const all = clicks.map((calls) => {
      const { baked, taken } = endOf({ ...calls, places });
      return `${baked} ${taken}`;
    });
    expect(all).toEqual(ends);
  });

  it("let at most as many people into a room as the start value, and one more after a post too many", () => {
    const most = (start: number, more: number): number => {
      let inside = 0;
      const seen = new Set<string>();
      const go = (went: number, came: number, posts: number): void => {
        if (seen.has(`${went} ${came} ${posts}`)) {
          return;
        }
        seen.add(`${went} ${came} ${posts}`);
        inside = Math.max(inside, went - came);
        if (went < 9 && went < start + came + posts) go(went + 1, came, posts);
        if (came < went) go(went, came + 1, posts);
        if (posts < more) go(went, came, posts + 1);
      };
      go(0, 0, 0);
      return inside;
    };
    expect([most(0, 0), most(1, 0), most(3, 0), most(1, 1)]).toEqual([0, 1, 3, 2]);
    // The room of the scene is as full as it can be.
    for (const name of ["zero", "one in", "next in", "three"]) {
      const { start, ahead, behind, room } = FILM.at(shotOf(name));
      expect([room, ahead - behind], name).toEqual([1, most(start, 0)]);
    }
    expect(NOTES.owner.join(" ")).toContain("lets two people in");
  });
});

type Picture = Drawing<Tone>;
const NOTHING: StartParams = { shot: 0, value: 0, ...FIRST };
const LAST: StartParams = { ...NOTHING, shot: shotOf("try") };
/** The two forms, with half of the width of each one. */
const formsOf = (p: StartParams) => {
  const now = model(p);
  return [
    { form: "wide", picture: now.drawing, right: 800 / 9 },
    { form: "phone", picture: now.tall, right: 40 },
  ] as const;
};
const ALL = Array.from({ length: CELLS }, (_, i) => i + 1);

/** What a person sees in the row: "t" is taken or out, "s" is on the shelf or inside, "f" is free, "-" is closed. */
function rowIn(picture: Picture): string {
  return ALL.map((k) => {
    const box = boxOf(picture, `cell ${k} closed`);
    const own = picture.surfaces.filter(({ key }) => key.startsWith(`cell ${k} `));
    const texts = picture.labels.filter((text) =>
      lettersOf(text).every((corner) => isIn(corner, box)),
    );
    expect(texts.map(({ key }) => textOf(picture, key))).toEqual([`${k}`]);
    const top = own.at(-1);
    // The number is dark on a bright cell, and quiet on a closed one.
    const tone = picture.labels.find(({ key }) => key === `cell ${k}`)?.parts[0]?.tone;
    const ink = typeof tone === "object" ? (tone.k === 1 ? tone.to : tone.from) : tone;
    expect(ink).toBe(top?.light === 1 ? "dark" : top?.tone === "closed" ? "muted" : "text");
    return top?.tone === "behind"
      ? "t"
      : top?.tone === "closed"
        ? "-"
        : top?.light === 1
          ? "s"
          : "f";
  }).join("");
}
/** The cells that lie on the shelf, or in the room. */
function shelfIn(picture: Picture): readonly number[] {
  const shelf = picture.surfaces.find(({ key }) => key === "places");
  if (shelf === undefined) {
    return [];
  }
  expect(shelf.tone).toBe("room");
  const around = boxOf(picture, "places");
  const cells = ALL.map((k) => ({ k, box: boxOf(picture, `cell ${k} closed`) }));
  const on = cells.filter(({ box }) => box.left < around.right && box.right > around.left);
  for (const { box } of on) {
    expect(isIn([box.left, box.top], around) && isIn([box.right, box.bottom], around)).toBe(true);
  }
  return on.map(({ k }) => k);
}
/** Who stands at which cell, above or below the row. */
function peopleIn(picture: Picture): string {
  const [first, second] = [boxOf(picture, "cell 1 closed"), boxOf(picture, "cell 2 closed")];
  const shown = picture.labels.filter(
    ({ key, strength }) => /^(ahead|behind) (Ada|Ben|Next) /.test(key) && strength > 0.95,
  );
  const names = shown.filter(({ key }) => /(Ada|Ben|Next)$/.test(key));
  return names
    .map((name) => {
      const [[x, top], [, bottom]] = lettersOf(name);
      const above = bottom < first.top;
      expect(above || top > first.bottom).toBe(true);
      expect(name.parts[0]?.tone).toBe(above ? "ahead" : "behind");
      const cell = 1 + (x - first.left) / (second.left - first.left);
      expect(Math.abs(cell - Math.round(cell))).toBeLessThan(0.03);
      // The keys are "ahead Ada Ada" and "ahead Ada waits".
      const person = name.key.replace(/ \w+$/, " ");
      const after = shown.filter(({ key }) => key !== name.key && key.startsWith(person));
      expect(after.length).toBeLessThanOrEqual(1);
      const words = [name, ...after].map(({ key }) => textOf(picture, key)).join(" ");
      return `${words} ${above ? "above" : "below"} ${Math.round(cell)}`;
    })
    .join(", ");
}
/** The numbers of the two semaphores and their words, from left to right. */
function countsIn({ labels }: Picture): string {
  const shown = labels.filter(
    ({ key, strength }) => /^(ahead|behind) (count|words)/.test(key) && strength > 0.95,
  );
  return [...shown]
    .sort((a, b) => a.at[0] - b.at[0])
    .map(({ parts }) => parts.map(({ text }) => text).join(""))
    .join(" ");
}
/** The words of the note. */
const noteIn = ({ labels }: Picture): string =>
  labels
    .filter(({ key, strength }) => key.startsWith("note ") && strength > 0.95)
    .map(({ parts }) => parts.map(({ text }) => text).join(""))
    .join(" ");
/** The same from a state of the run. */
const rowOf = ({ taken, loaves, places }: State): string =>
  `${"t".repeat(taken)}${"s".repeat(loaves)}${"f".repeat(places)}`.padEnd(CELLS, "-");

describe("the picture", () => {
  it("shows the end of the run for each choice of the last step", () => {
    for (const { name, calls, ends } of CHOICES) {
      const [end] = ends;
      if (end === undefined) {
        throw new Error("The run has no end.");
      }
      const { baked, taken, loaves, places } = end;
      const waits = (late: boolean) => (late ? " waits" : "");
      for (const { form, picture } of formsOf({ ...LAST, ...calls })) {
        expect(rowIn(picture), `${form} ${name}`).toBe(rowOf(end));
        // The shelf always has all its places: the loaves on it, and the free places.
        expect(shelfIn(picture), `${form} ${name}`).toEqual(ALL.slice(taken, taken + calls.places));
        expect(loaves + places).toBe(calls.places);
        // Without places, there is no shelf, not even a thin one.
        expect(
          picture.surfaces.some(({ key }) => key === "places"),
          name,
        ).toBe(calls.places > 0);
        expect(peopleIn(picture), `${form} ${name}`).toBe(
          `Ada${waits(baked < calls.ada)} above ${baked + 1}, Ben${waits(taken < calls.ben)} below ${taken + 1}`,
        );
        expect(countsIn(picture), `${form} ${name}`).toBe(
          `${loaves} ${loaves === 1 ? "loaf" : "loaves"} ${places} ${places === 1 ? "free place" : "free places"}`,
        );
      }
    }
  });

  const isAnswer = ({ parts }: Label<Tone>): boolean => {
    const tone = parts[0]?.tone;
    return tone === "answer" || (typeof tone === "object" && tone.to === "answer" && tone.k === 1);
  };
  it("has cream only for a start value", () => {
    expect(tones).toEqual({
      ahead: "sym-1",
      behind: "sym-2",
      closed: "ghost",
      room: "border",
      text: "fg",
      dark: "dark",
      muted: "muted",
      answer: "sym-3",
      button: "region",
    });
    for (const i of [0, 1]) {
      const cream = FILM.names.flatMap((name) => {
        const picture = formsOf({ ...NOTHING, shot: shotOf(name) })[i]?.picture;
        const found = picture === undefined ? [] : labelsOf(picture).filter(isAnswer);
        return found.map(
          ({ key }) => `${name}: ${key} ${picture === undefined ? "" : textOf(picture, key)}`,
        );
      });
      expect(cream).toEqual([
        "the start: behind count 0",
        "the start: ahead count 3",
        "rule: behind count 0",
        "rule: ahead count 3",
        "answer: ahead count 1",
        "lock: ahead count 1",
        "bakers: ahead count 1",
      ]);
    }
  });

  it("never shows another number in cream, not even on the way", () => {
    for (let n = 0; n < FILM.names.length - 1; n += 0.02) {
      const right = [Math.floor(n), Math.ceil(n)].flatMap((shot) => {
        const { start, aheadStart } = FILM.at(shot);
        return aheadStart === 1 ? [`${start}`] : [];
      });
      for (const { form, picture } of formsOf({ ...NOTHING, shot: n })) {
        for (const { key, parts, strength } of picture.labels) {
          const tone = parts[0]?.tone;
          if (typeof tone === "object" && tone.to === "answer" && tone.k > 0 && strength > 0) {
            const values = key === "behind count" ? ["0"] : ["?", ...right];
            expect(values, `${form} ${key} ${n}`).toContain(textOf(picture, key));
          }
        }
      }
    }
  });

  it("asks with three start values, and does not show the answer", () => {
    for (const { picture } of formsOf(paramsAt(askAt()))) {
      expect(picture.areas.map(({ label, set }) => [label, set])).toEqual([
        ["0", { value: 1 }],
        ["1", { value: 2 }],
        ["3", { value: 3 }],
      ]);
      expect(countsIn(picture)).toBe("? start value");
      expect(rowIn(picture)).toBe("---------");
    }
  });

  it("has a click for each number of places and for each person in the last step", () => {
    for (const { name, calls, ends } of CHOICES) {
      const { baked = 0, taken = 0 } = ends[0] ?? {};
      for (const { picture } of formsOf({ ...LAST, ...calls })) {
        const places = picture.areas.slice(0, 4);
        expect(places.map(({ label, set, pressed }) => [label, set, pressed])).toEqual(
          [0, 1, 2, 3].map((n) => [
            n === 1 ? "1 place" : `${n} places`,
            { places: n },
            n === calls.places && n !== 3,
          ]),
        );
        // A click is one more call. If all loaves are taken, a new day begins with this call.
        const isOver = taken === 6;
        expect(
          picture.areas.slice(4).map(({ label, set }) => [label, set]),
          name,
        ).toEqual([
          [
            "Ada bakes",
            isOver ? { ada: 1, ben: 0 } : { ada: Math.min(6, Math.max(calls.ada, baked + 1)) },
          ],
          ["Ben takes", isOver ? { ada: 0, ben: 1 } : { ben: Math.max(calls.ben, taken + 1) }],
        ]);
        for (const { set } of picture.areas) {
          const { ada, ben } = { ...calls, ...set };
          expect(Math.max(ada, ben)).toBeLessThanOrEqual(6);
        }
      }
    }
  });

  it("changes with each click on a person, or says why it does not", () => {
    const { start, end } = stepOf("try");
    for (const { name, calls } of CHOICES) {
      const [{ picture }] = formsOf({ ...LAST, ...calls });
      for (const { label, set } of picture.areas.slice(4)) {
        const [{ picture: after }] = formsOf({ ...LAST, ...calls, ...set });
        const look = (one: Picture) => `${rowIn(one)} ${peopleIn(one)}`;
        if (look(after) === look(picture)) {
          const { caption } = scene.frame((start + end) / 2, { ...calls, ...set });
          expect(caption, name).toMatch(
            label === "Ada bakes"
              ? /Ada waits|both wait|Ada is done|and waits for Ben/
              : /Ben waits|both wait|and waits for Ada/,
          );
        }
      }
    }
  });

  it("has nothing to click in the other shots and while the picture moves", () => {
    const clicks = ["ask", "try"].map(shotOf);
    for (let shot = 0; shot <= FILM.names.length - 1; shot += 0.25) {
      if (!clicks.includes(shot)) {
        for (const { picture } of formsOf({ ...NOTHING, shot })) {
          expect(picture.areas, `${shot}`).toEqual([]);
        }
      }
    }
  });

  const params: fc.Arbitrary<StartParams> = fc.record({
    shot: fc.integer({ min: 0, max: (FILM.names.length - 1) * 20 }).map((n) => n / 20),
    value: fc.nat(ANSWERS.length),
    ada: fc.nat(LOAVES),
    ben: fc.nat(LOAVES),
    places: fc.nat(MOST_PLACES),
  });
  test.prop([params])("is in the frame, and no text lies on another text or on a pill", (p) => {
    // The last step comes more often, because it has the most choices.
    for (const some of [p, { ...p, shot: LAST.shot }]) {
      for (const { form, picture, right } of formsOf(some)) {
        expect(outsideOf(picture, right), form).toEqual([]);
        expect(textsOnTexts(picture), form).toEqual([]);
        expect(doubleKeys(picture), form).toEqual([]);
        // Each pill has its own words only, and no other text lies on it.
        const pills = picture.surfaces.filter(({ tone }) => tone === "button" || tone === "text");
        for (const { key } of pills) {
          const box = boxOf(picture, key);
          const over = picture.labels.filter((text) => {
            const [[x0, y0], [x1, y1]] = lettersOf(text);
            return x0 < box.right && x1 > box.left && y0 < box.bottom && y1 > box.top;
          });
          expect(
            over.map((text) => text.key),
            form,
          ).toEqual([key]);
          const beside = pills.filter((pill) => {
            const { left, right: end, top, bottom } = boxOf(picture, pill.key);
            return left < box.right && end > box.left && top < box.bottom && bottom > box.top;
          });
          expect(
            beside.map((pill) => pill.key),
            form,
          ).toEqual([key]);
        }
      }
    }
  });
});

const paramsAt = (t: number) => scene.frame(t, {}).params as unknown as StartParams;
const stepOf = (id: string) => {
  const step = scene.steps.find((one) => one.id === id);
  if (step === undefined) {
    throw new Error(`There is no step ${id}.`);
  }
  return step;
};
/** A moment at which the scene waits for the answer. */
function askAt(): number {
  for (let t = stepOf("room").start; t < stepOf("room").end; t += 0.05) {
    if (paramsAt(t).shot === shotOf("ask")) {
      return t + 0.2;
    }
  }
  throw new Error("The scene has no question.");
}

describe("the film", () => {
  it("has no jump: no part comes or goes at once", () => {
    for (const form of ["drawing", "tall"] as const) {
      // 40 pictures for each part of 4 seconds are enough, because the search goes on in a large change.
      const at = (part: number) => model(paramsAt(part * 4))[form];
      expect(jumpsOf(at, scene.duration / 4)).toEqual([]);
    }
  });

  it("shows what the caption says, at each moment of rest", () => {
    const seen: Record<string, string[]> = {};
    for (let t = 0.05; t < scene.duration; t += 0.1) {
      const p = paramsAt(t);
      const { caption } = scene.frame(t, {});
      seen[caption] ??= [];
      if (Number.isInteger(p.shot)) {
        const { picture } = formsOf(p)[0];
        const state = [rowIn(picture), peopleIn(picture), countsIn(picture), noteIn(picture)]
          .filter((part) => part !== "")
          .join(" | ");
        if (seen[caption].at(-1) !== state) {
          seen[caption].push(state);
        }
      }
    }
    expect(seen).toEqual({
      "Ada bakes loaves. Ben takes them.": ["fffffffff | Ada above 1, Ben below 1"],
      "Ben comes first, and must wait.": ["fffffffff | Ada above 1, Ben waits below 1 | 0 loaves"],
      "Ada bakes one: the number is 1.": ["sffffffff | Ada above 2, Ben below 1 | 1 loaf"],
      "Ben takes it: the number is 0.": ["tffffffff | Ada above 2, Ben below 2 | 0 loaves"],
      "Ada bakes one more. Ben is away.": ["tsfffffff | Ada above 3 | 1 loaf"],
      "Ben comes later, and need not wait.": ["ttfffffff | Ada above 3, Ben below 3 | 0 loaves"],
      "Such a number is a semaphore.": [
        "ttfffffff | Ada above 3, Ben below 3 | 0 loaves | In POSIX, sem_post adds 1. sem_wait takes 1, or waits until it can.",
        "ttfffffff | Ada above 3, Ben below 3 | 0 loaves | In some versions, the number can go below 0. Then it says how many wait.",
      ],

      "But the shelf has only 3 places.": ["ttfff---- | Ada above 3, Ben below 3 | 0 loaves"],
      "A second one counts free places.": [
        "ttfff---- | Ada above 3, Ben below 3 | 0 loaves 3 free places | Ada: wait for a place, post a loaf. Ben: wait for a loaf, post a place.",
      ],
      "Ada bakes three, and must wait.": [
        "ttsss---- | Ada waits above 6, Ben below 3 | 3 loaves 0 free places",
      ],
      "Ben takes one: a place is free.": [
        "tttssf--- | Ada above 6, Ben below 4 | 2 loaves 1 free place",
      ],
      "So Ada can bake one more.": [
        "tttsss--- | Ada above 7, Ben below 4 | 3 loaves 0 free places",
      ],

      "Ada can be 3 ahead, and not more.": [
        "tttsss--- | Ada above 7, Ben below 4 | 3 loaves 0 free places",
      ],
      "Ada rests, and Ben goes on.": [
        "ttttttfff | Ada above 7, Ben below 7 | 0 loaves 3 free places",
      ],
      "Ben can be 0 ahead, and not more.": [
        "ttttttfff | Ada above 7, Ben waits below 7 | 0 loaves 3 free places | So 0 makes an order: Ada first, and then Ben.",
      ],
      "The start values were 0 and 3.": [
        "ttttttfff | Ada above 7, Ben waits below 7 | 0 loaves 3 free places | So many waits can pass before the first post.",
      ],
      "This is how far one can be ahead.": [
        "ttttttfff | Ada above 7, Ben waits below 7 | 0 loaves 3 free places | Here, the number is the start value, plus the posts, minus the waits that passed.",
      ],

      "Now nine people need one room.": ["---------"],
      "Only one of them may be inside.": ["---------"],
      "To go in, wait. To go out, post.": ["--------- | Next in above 1, Next out below 1"],
      "What is the right start value?": [
        "--------- | Next in above 1, Next out below 1 | ? start value",
      ],
      "1: one is in, and the next waits.": [
        "f-------- | Next in above 1 | 1 start value",
        "s-------- | Next waits above 2, Next out below 1 | 0 may go in",
      ],
      "One comes out, and one goes in.": [
        "tf------- | Next in above 2 | 1 may go in",
        "ts------- | Next waits above 3, Next out below 2 | 0 may go in",
      ],
      "With 0, nobody can ever go in.": ["--------- | Next waits above 1 | 0 may go in"],
      "With 3, three people are inside.": [
        "sss------ | Next waits above 4, Next out below 1 | 0 may go in | This limits work at the same time, for example to 3 downloads.",
      ],
      "So a lock has the start value 1.": [
        "f-------- | Next in above 1 | 1 start value | But a semaphore does not know who posts: one post too many lets two people in.",
        "f-------- | Next in above 1 | 1 start value | With two bakers, the shelf needs both: its two numbers, and a lock.",
      ],

      "Let Ada bake, or let Ben take one.": [
        "ttssf---- | Ada above 5, Ben below 3 | 2 loaves 1 free place",
      ],
    });
  });

  it("shows the shelf from the moment that it is small, and the room with its places", () => {
    const shelves = FILM.names.map((name) => {
      const [wide = [], phone = []] = formsOf({ ...NOTHING, shot: shotOf(name) }).map((one) =>
        shelfIn(one.picture),
      );
      expect(phone).toEqual(wide);
      return `${name}: ${wide.join("")}`;
    });
    const from = FILM.names.indexOf("shelf");
    expect(shelves.slice(0, from).every((words) => words.endsWith(": "))).toBe(true);
    expect(shelves.slice(from)).toEqual([
      "shelf: 345",
      "second: 345",
      "full: 345",
      "one place: 456",
      "full again: 456",
      "three ahead: 456",
      "Ben goes on: 789",
      "zero ahead: 789",
      "the start: 789",
      "rule: 789",
      "room: ",
      "only one: ",
      "calls: ",
      "ask: ",
      "answer: 1",
      "one in: 1",
      "one out: 2",
      "next in: 2",
      "zero: ",
      "three: 123",
      "lock: 1",
      "bakers: 1",
      "try: 345",
    ]);
  });

  it("obeys the two semaphores in each shot, and nobody goes back but at a new start", () => {
    let [ahead, behind] = [0, 0];
    const back: string[] = [];
    for (const name of FILM.names) {
      const shot = FILM.at(shotOf(name));
      expect(shot.behind).toBeLessThanOrEqual(shot.ahead);
      expect(shot.ahead - shot.behind).toBeLessThanOrEqual(shot.start);
      // Who waits, has no cell to go to.
      expect(shot.aheadWaits === 1 && shot.ahead - shot.behind < shot.start, name).toBe(false);
      expect(shot.behindWaits === 1 && shot.behind < shot.ahead, name).toBe(false);
      if (shot.ahead < ahead || shot.behind < behind) {
        back.push(name);
      }
      [ahead, behind] = [shot.ahead, shot.behind];
    }
    // A wait passes with the next post, before anything else happens.
    const shots = FILM.names.map((name) => FILM.at(shotOf(name)));
    const waited = shots.flatMap((before, i) => {
      const [post, after] = [shots[i + 1], shots[i + 2]];
      if (post === undefined || after === undefined) {
        return [];
      }
      return [
        before.aheadWaits === 1 && post.behind > before.behind ? after.ahead - before.ahead : [],
        before.behindWaits === 1 && post.ahead > before.ahead ? after.behind - before.behind : [],
      ].flat();
    });
    expect(waited).toEqual([1, 1, 1]);
    expect(back).toEqual(["room", "zero", "lock"]);
    // Also on the way, each loaf has a place on the shelf.
    for (let n = 0; n < FILM.names.length - 1; n += 0.05) {
      const shot = FILM.at(n);
      expect(shot.ahead - shot.behind, `${n}`).toBeLessThanOrEqual(shot.start + 1e-9);
      expect(shot.behind, `${n}`).toBeLessThanOrEqual(shot.ahead + 1e-9);
      // The people and the places never move at the same time.
      expect([shot.start, shot.ahead].some(Number.isInteger), `${n}`).toBe(true);
    }
  });

  it("says the right words also on the way from shot to shot", () => {
    for (let n = 0; n < FILM.names.length - 1; n += 0.02) {
      const { start, ahead, behind } = FILM.at(n);
      const from = FILM.names[Math.floor(n)];
      for (const { form, picture } of formsOf({ ...NOTHING, shot: n })) {
        const shows = (words: RegExp) =>
          picture.labels.filter(({ key, strength }) => words.test(key) && strength > 0.05);
        const place = `${form} ${n}`;
        // Nobody waits in front of a free place or a loaf.
        if (shows(/^ahead \w+ waits/).length > 0) {
          expect(start + behind - ahead, place).toBeLessThan(0.5);
        }
        if (shows(/^behind \w+ waits/).length > 0) {
          expect(ahead - behind, place).toBeLessThan(0.5);
        }
        // The question and the answer have the same words, and these stay.
        if (from === "ask") {
          expect(countsIn(picture), place).toMatch(/^[?1] start value$/);
        }
      }
    }
  });

  it("replies to each answer", () => {
    const reply = (value: number) => captionsOf(scene, "room", { value })[4];
    expect([1, 2, 3].map(reply)).toEqual([
      "No, 1: with 0, nobody can go in.",
      "Right: one is in, and the next waits.",
      "No, 1: with 3, three can be inside.",
    ]);
  });

  it("says what each choice of the last step gives", () => {
    const { start, end } = stepOf("try");
    for (const { name, calls, ends } of CHOICES) {
      const { baked = 0, taken = 0 } = ends[0] ?? {};
      const [late, early] = [baked < calls.ada, taken < calls.ben];
      const words = (): string => {
        if (late && early) return "No place and no loaf: both wait.";
        if (late && calls.places === 0) return "No place on the shelf: Ada waits.";
        if (early && calls.places === 0) return "No loaf on the shelf: Ben waits.";
        if (late) return `Ada is ${calls.places} ahead, and waits for Ben.`;
        if (early) return "Ben is 0 ahead, and waits for Ada.";
        if (taken === 6) return "All 6 are taken. The day is over.";
        if (baked === 6) return "All 6 are baked. Ada is done.";
        return `Ada is ${baked - taken} ahead of Ben.`;
      };
      const isFirst = calls.ada === 4 && calls.ben === 2 && calls.places === 3;
      const { caption } = scene.frame((start + end) / 2, { ...calls });
      expect(caption, name).toBe(isFirst ? "Let Ada bake, or let Ben take one." : words());
    }
  });
});
