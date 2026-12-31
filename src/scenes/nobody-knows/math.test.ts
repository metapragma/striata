import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing, Place } from "../../math/drawing";
import { expectClose } from "../../test/approx";
import {
  boxOf,
  doubleKeys,
  jumpsOf,
  outsideOf,
  strengthOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { model, type NobodyParams } from "./math";
import {
  agrees,
  allHave,
  ENDS,
  type End,
  EVENTS,
  endOf,
  type Line,
  type Lines,
  linesAfter,
  MACHINES,
  type Machine,
  MUST_WAIT,
  PASTS,
  type Past,
  safeEnd,
} from "./math/commit";
import { ACTIONS, DESKS, FILM, LAST_MOMENT, shotOf } from "./math/film";
import { scene } from "./scene";

/**
 * The protocol, step by step: a second way to find what the desk can have written.
 * A message that is sent can arrive at any later moment, or never.
 */
interface World {
  readonly asked: boolean;
  readonly desk: Past;
  readonly lines: Lines;
}
const write = (world: World, machine: Machine, line: Line): World => ({
  ...world,
  lines: { ...world.lines, [machine]: line },
});
function nextOf(world: World): readonly World[] {
  const { asked, desk, lines } = world;
  const isOpen = desk === "nothing";
  const canCommit = asked && MACHINES.every((one) => lines[one] === "promised");
  return [
    // The desk asks. It can say abort alone. It says commit only if each machine has promised.
    ...(isOpen
      ? [
          { ...world, asked: true },
          { ...world, desk: "abort" as const },
        ]
      : []),
    ...(isOpen && canCommit ? [{ ...world, desk: "commit" as const }] : []),
    ...MACHINES.flatMap((machine) => {
      const isFree = lines[machine] === "nothing";
      return [
        // Without a promise, a machine can abort alone. With one, only the desk can end it.
        ...(isFree ? [write(world, machine, "abort")] : []),
        ...(isFree && asked ? [write(world, machine, "promised")] : []),
        ...((isFree || lines[machine] === "promised") && !isOpen
          ? [write(world, machine, desk)]
          : []),
      ];
    }),
  ];
}
const START: World = { asked: false, desk: "nothing", lines: allHave("nothing") };
/** All worlds that the protocol can reach. */
const WORLDS: readonly World[] = (() => {
  const found = new Map([[JSON.stringify(START), START]]);
  for (const world of found.values()) {
    for (const one of nextOf(world)) {
      found.set(JSON.stringify(one), one);
    }
  }
  return [...found.values()];
})();
const sameLines = (a: Lines, b: Lines): boolean => MACHINES.every((one) => a[one] === b[one]);
/** The desk comes back and reads what it has written. Then all machines get its end. */
const endsOf = (lines: Lines): readonly End[] =>
  ENDS.filter((end) =>
    WORLDS.some((world) => sameLines(world.lines, lines) && endOf(world.desk) === end),
  );

const LINES: readonly Line[] = ["nothing", "promised", "commit", "abort"];
const ALL_LINES: readonly Lines[] = LINES.flatMap((flight) =>
  LINES.flatMap((hotel) => LINES.map((car) => ({ flight, hotel, car }))),
);

describe("the desk and its machines", () => {
  it("never end in two ways", () => {
    expect(WORLDS.length).toBeGreaterThan(20);
    for (const { desk, lines } of WORLDS) {
      const ends = MACHINES.map((one) => lines[one]).filter(
        (line) => line === "commit" || line === "abort",
      );
      expect(new Set([...ends, ...(desk === "nothing" ? [] : [desk])]).size).toBeLessThan(2);
    }
  });

  it("have the pasts that the protocol can reach, and no others", () => {
    for (const lines of ALL_LINES) {
      for (const past of PASTS) {
        const reached = WORLDS.some(
          (world) => world.desk === past && sameLines(world.lines, lines),
        );
        expect(agrees(past, lines), `${past}: ${JSON.stringify(lines)}`).toBe(reached);
      }
    }
  });

  it("have a safe action exactly if all of these pasts have the same end", () => {
    for (const lines of ALL_LINES) {
      const ends = endsOf(lines);
      expect(safeEnd(lines), JSON.stringify(lines)).toBe(ends.length === 1 ? ends[0] : null);
    }
    expect(endsOf(allHave("promised"))).toEqual(ENDS);
  });

  it("go through worlds of the protocol, one event after the other", () => {
    let world = START;
    for (const [i, { who, says }] of EVENTS.entries()) {
      const lines = linesAfter(i + 1);
      const next: World =
        who !== "desk"
          ? { ...world, lines }
          : says === "asks"
            ? { ...world, asked: true }
            : { ...world, desk: "commit" };
      expect(next.lines, `${who} ${says}`).toEqual(lines);
      expect(nextOf(world).map((one) => JSON.stringify(one))).toContain(JSON.stringify(next));
      world = next;
    }
    expect(linesAfter(EVENTS.length)).toEqual(allHave("commit"));
    // From the last promise to the moment when the first machine has the result.
    expect(MUST_WAIT).toEqual([4, 5]);
  });
});

const REST = { act: 0, moment: 0 };
const at = (shot: string, more: Partial<NobodyParams> = {}) =>
  model({ ...REST, shot: shotOf(shot), ...more });
const picturesOf = (p: NobodyParams): readonly Drawing<string>[] => {
  const { drawing, tall } = model(p);
  return [drawing, tall];
};
const moments: fc.Arbitrary<NobodyParams> = fc
  .integer({ min: 0, max: (FILM.names.length - 1) * 20 })
  .map((n) => ({ ...REST, shot: n / 20 }));
const clicks: fc.Arbitrary<NobodyParams> = fc
  .integer({ min: 0, max: LAST_MOMENT })
  .map((moment) => ({ ...REST, moment, shot: shotOf("click") }));

const has = ({ surfaces }: Drawing<string>, key: string): boolean =>
  surfaces.some((one) => one.key === key);
/** What each machine says. */
const wordsIn = (picture: Drawing<string>): readonly (string | undefined)[] =>
  MACHINES.map((one) =>
    ["promised", "none", "commit", "abort"]
      .map((word) => textOf(picture, `${one} ${word}`))
      .find((word) => word !== undefined),
  );
const pagesIn = (picture: Drawing<string>): readonly Past[] =>
  PASTS.filter((past) => has(picture, `page ${past}`));
/** What the picture shows on a page. */
const onPage = (picture: Drawing<string>, past: Past): string | undefined =>
  textOf(picture, `cover ${past} ?`) ?? textOf(picture, `word ${past} 0`);
const marksIn = (picture: Drawing<string>): readonly (string | undefined)[] =>
  PASTS.map((past) => textOf(picture, `safe ${past}`) ?? textOf(picture, `not safe ${past}`));
const answerIn = (picture: Drawing<string>): string | undefined =>
  ACTIONS.map((action) => textOf(picture, `answer ${action}`)).find((one) => one !== undefined);
const lineIn = ({ lines }: Drawing<string>, key: string) => lines.find((one) => one.key === key);

describe("the picture", () => {
  test.prop([fc.oneof(moments, clicks)])("is in its frame, and each key is there once", (p) => {
    const { drawing, tall } = model(p);
    expect(outsideOf(drawing, 88.9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
    expect([drawing, tall].flatMap(doubleKeys)).toEqual([]);
  });

  it("has one name for the desk in each moment of rest, and one for each page", () => {
    FILM.names.forEach((name, shot) => {
      for (const picture of picturesOf({ ...REST, shot })) {
        const names = picture.labels.filter(({ key }) => key.startsWith("name desk"));
        const pages = pagesIn(picture).length;
        const isTime = lineIn(picture, "lane 0") !== undefined;
        expect(names, name).toHaveLength(name === "start" ? 0 : isTime ? 1 : pages);
      }
    });
  });

  it("does not show what a lost desk has written", () => {
    for (const shot of ["lost", "still there", "pages"]) {
      for (const picture of picturesOf({ ...REST, shot: shotOf(shot) })) {
        const pages = pagesIn(picture);
        expect(pages.length).toBe(shot === "pages" ? 3 : 1);
        expect(pages.map((past) => onPage(picture, past))).toEqual(pages.map(() => "?"));
        // Below the "?" there is nothing to see: no word and no bright row.
        expect(PASTS.map((past) => textOf(picture, `word ${past} 0`))).toEqual(
          PASTS.map(() => undefined),
        );
        expect(PASTS.filter((past) => has(picture, `line ${past} 0`))).toEqual([]);
        expect(wordsIn(picture)).toEqual(["promised", "promised", "promised"]);
      }
    }
  });

  it("has messages that start at the one who sends them", () => {
    const sent: Readonly<Record<string, "desk" | "machine">> = {
      "it asks": "desk",
      "all say yes": "machine",
      "it tells": "desk",
      "it tells again": "desk",
      "the group tells": "desk",
    };
    FILM.names.forEach((name, shot) => {
      for (const picture of picturesOf({ ...REST, shot })) {
        for (const machine of MACHINES) {
          const [out, back] = [
            lineIn(picture, `desk to ${machine}`),
            lineIn(picture, `${machine} to desk`),
          ];
          expect(out !== undefined, name).toBe(sent[name] === "desk");
          expect(back !== undefined, name).toBe(sent[name] === "machine");
          const isIn = (key: string, place: Place | undefined): boolean => {
            const { left, right, top, bottom } = boxOf(picture, key);
            const [x = Number.NaN, y = Number.NaN] = place ?? [];
            return x >= left && x <= right && y >= top && y <= bottom;
          };
          for (const [line, from, to] of [
            [out, "desk", `machine ${machine}`],
            [back, `machine ${machine}`, "desk"],
          ] as const) {
            if (line !== undefined) {
              expect(isIn(from, line.points[0]), `${name}: ${line.key}`).toBe(true);
              expect(isIn(to, line.points.at(-1)), `${name}: ${line.key}`).toBe(true);
            }
          }
        }
      }
    });
  });

  it("locks the data until the machines get the result", () => {
    FILM.names.forEach((name, shot) => {
      for (const picture of picturesOf({ ...REST, shot })) {
        const locked = MACHINES.filter((one) => textOf(picture, `lock ${one}`) === "locked");
        const isWaiting = ["locks", "the desk is back", "it tells again"].includes(name);
        expect(locked, name).toEqual(isWaiting ? MACHINES : []);
      }
    });
  });

  it("ends each story with one result for all", () => {
    for (const shot of ["all commit", "all know", "the end"]) {
      for (const picture of picturesOf({ ...REST, shot: shotOf(shot) })) {
        expect(wordsIn(picture), shot).toEqual(["commit", "commit", "commit"]);
      }
    }
    // The desk comes back with the line that it has written before it was lost.
    for (const shot of ["it decides", "the desk is back", "one desk again"]) {
      for (const picture of picturesOf({ ...REST, shot: shotOf(shot) })) {
        expect(pagesIn(picture), shot).toEqual(["commit"]);
        expect(onPage(picture, "commit"), shot).toBe("commit");
      }
    }
  });

  it("shows each past that agrees with the machines, and a line to it", () => {
    const linesOf = (picture: Drawing<string>): Lines => {
      const [flight = "nothing", hotel = "nothing", car = "nothing"] = wordsIn(picture).map(
        (word): Line => LINES.find((line) => line === word) ?? "nothing",
      );
      return { flight, hotel, car };
    };
    for (const shot of [
      "perhaps abort",
      "wait",
      "locks",
      "no commit",
      "abort is safe",
      "one past",
      "commit is safe",
    ]) {
      for (const picture of picturesOf({ ...REST, shot: shotOf(shot) })) {
        const lines = linesOf(picture);
        const pages = pagesIn(picture);
        expect(pages, shot).toEqual(PASTS.filter((past) => agrees(past, lines)));
        for (const past of PASTS) {
          expect(lineIn(picture, `view ${past}`) !== undefined).toBe(pages.includes(past));
        }
        const answer = answerIn(picture);
        if (answer !== undefined) {
          expect(answer).toBe(safeEnd(lines) ?? "wait");
        }
      }
    }
  });

  it("has one machine that is not like the others, when the sentence says so", () => {
    for (const [shot, word] of [
      // "What if one has not promised?" and "Or what if one has the result?"
      ["one without", "no promise"],
      ["one with", "commit"],
    ] as const) {
      for (const picture of picturesOf({ ...REST, shot: shotOf(shot) })) {
        const words = wordsIn(picture);
        expect(words.filter((one) => one === word)).toHaveLength(1);
        expect(words.filter((one) => one === "promised")).toHaveLength(MACHINES.length - 1);
        expect(pagesIn(picture)).toEqual(PASTS);
      }
    }
  });

  it("tests each action against each past", () => {
    for (const [shot, action, wrong] of [
      ["abort, tested", "abort", 1],
      ["commit, tested", "commit", 2],
    ] as const) {
      for (const picture of picturesOf({ ...REST, shot: shotOf(shot) })) {
        expect(wordsIn(picture)).toEqual([action, action, action]);
        const marks = PASTS.map((past) =>
          // A desk with an empty page can still say abort when it comes back.
          (onPage(picture, past) ?? "abort") === action ? "safe" : "not safe",
        );
        expect(marksIn(picture)).toEqual(marks);
        // "If it wrote commit, that is wrong." and "Unsafe if it wrote abort or nothing."
        expect(marks.filter((mark) => mark === "not safe")).toHaveLength(wrong);
      }
    }
    for (const shot of ["abort is safe", "commit is safe"]) {
      expect(marksIn(at(shot).drawing)).not.toContain("not safe");
      expect(marksIn(at(shot).drawing)).toContain("safe");
    }
  });

  it("has the result on a majority of the five desks, and on one of them after the loss", () => {
    const majority = Math.floor(DESKS.length / 2) + 1;
    const rowsOf = (shot: string) =>
      picturesOf({ ...REST, shot: shotOf(shot) }).map((picture) => ({
        picture,
        words: DESKS.map((desk) => textOf(picture, `word commit ${desk}`)),
      }));
    for (const { words } of rowsOf("three write")) {
      expect(words.filter((word) => word === "commit")).toHaveLength(majority);
      expect(words.filter((word) => word === undefined)).toHaveLength(DESKS.length - majority);
    }
    for (const { picture, words } of rowsOf("two are lost")) {
      // "Two are lost. One still knows." The three that are left are a majority, too.
      expect(words.filter((word) => word === "?")).toHaveLength(DESKS.length - majority);
      expect(words.filter((word) => word === "commit")).toHaveLength(1);
      // "The living desks write it again." The two others that are left had an empty line before.
      const again = rowsOf("three again").map((one) => one.words);
      for (const now of again) {
        expect(now.filter((word) => word === "commit")).toHaveLength(majority);
        expect(now.map((word) => word === "?")).toEqual(words.map((word) => word === "?"));
      }
      const page = boxOf(picture, "page commit");
      DESKS.forEach((desk, i) => {
        const kind = words[i] === undefined ? "hole" : words[i] === "?" ? "lost" : "line";
        const row = boxOf(picture, `${kind} commit ${desk}`);
        expect(row.top).toBeGreaterThan(page.top);
        expect(row.bottom).toBeLessThan(page.bottom);
        expect(has(picture, `line commit ${desk}`)).toBe(kind === "line");
      });
    }
  });
});

describe("the way between two shots", () => {
  const forms = ["drawing", "tall"] as const;
  const LAST = FILM.names.length - 1;

  it("has no jump: only the end of a line comes at once, when the line arrives", () => {
    for (const form of forms) {
      const jumps = jumpsOf((shot) => model({ ...REST, shot })[form], LAST);
      expect(jumps.filter((jump) => !/^dot .* end at \d+\.000$/.test(jump))).toEqual([]);
    }
  });

  test.prop([fc.integer({ min: 0, max: 200 })])(
    "keeps the desk in the picture while its page changes",
    (n) => {
      const [first, last] = [shotOf("the desk"), shotOf("still there")];
      for (const picture of picturesOf({ ...REST, shot: first + ((last - first) * n) / 200 })) {
        expectClose(strengthOf(picture, "desk"), 1);
        expectClose(strengthOf(picture, "row"), 1);
        const name = picture.labels.find(({ key }) => key === "name desk");
        expectClose(name?.strength ?? 0, 1);
      }
    },
  );

  it("has no card in the picture when the lines in time come", () => {
    const start = shotOf("the end");
    let withLines = 0;
    for (let n = 0; n <= 40; n++) {
      for (const picture of picturesOf({ ...REST, shot: start + n / 40 })) {
        if (lineIn(picture, "lane 1") !== undefined) {
          withLines++;
          expect(picture.surfaces.map(({ key }) => key)).toEqual([]);
        }
      }
    }
    expect(withLines).toBeGreaterThan(20);
  });

  it("keeps the page of the desk over the pages that come out from behind it", () => {
    for (let shot = 0; shot <= LAST; shot += 1 / 8) {
      for (const { surfaces } of picturesOf({ ...REST, shot })) {
        const pages = surfaces.map(({ key }) => key).filter((key) => key.startsWith("page "));
        if (pages.includes("page commit")) {
          expect(pages.at(-1), `${shot}`).toBe("page commit");
        }
      }
    }
  });

  it("moves the names to their lines in time without a jump, and they stay visible", () => {
    const STEPS = 80;
    const start = shotOf("the end");
    const namesAt = (n: number) =>
      picturesOf({ ...REST, shot: start + n / STEPS }).map(
        ({ labels }) => new Map(labels.map((label) => [label.key, label])),
      );
    for (let n = 1; n <= STEPS; n++) {
      const before = namesAt(n - 1);
      namesAt(n).forEach((now, form) => {
        for (const name of ["name desk", ...MACHINES.map((one) => `name ${one}`)]) {
          const [a, b] = [before[form]?.get(name), now.get(name)];
          // Only the tall form hides a name, while it goes over the others.
          const isHidden = form === 1 && name === "name desk";
          const seen = Math.min(a?.strength ?? 0, b?.strength ?? 0);
          expect(seen, `${name} at ${n}`).toBeGreaterThan(isHidden ? -1 : 0.9);
          if (a !== undefined && b !== undefined && seen > 0.05) {
            expect(Math.hypot(b.at[0] - a.at[0], b.at[1] - a.at[1])).toBeLessThan(5);
            const [from, to] = [a.parts[0]?.tone, b.parts[0]?.tone].map((tone) =>
              typeof tone === "object" ? tone.k : tone,
            );
            if (typeof from === "number" && typeof to === "number") {
              expect(Math.abs(to - from), `${name} at ${n}`).toBeLessThan(0.2);
            } else {
              expect(to).toBe(from);
            }
          }
        }
      });
    }
  });

  it("puts no text on another one", () => {
    for (let shot = 0; shot <= LAST; shot += 1 / 20) {
      for (const picture of picturesOf({ ...REST, shot })) {
        expect(textsOnTexts(picture), `${shot}`).toEqual([]);
      }
    }
  });
});

describe("the time line", () => {
  const xOf = ({ dots }: Drawing<string>, event: number): number =>
    dots.find(({ key }) => key === `event ${event}`)?.at[0] ?? Number.NaN;

  test.prop([fc.integer({ min: 1, max: LAST_MOMENT })])(
    "gives the action for the moment of the loss",
    (moment) => {
      const p = { ...REST, moment, shot: shotOf("click") };
      const lines = linesAfter(moment);
      const { own } = model(p);
      expect(own).toBe(safeEnd(lines) ?? "wait");
      for (const picture of picturesOf(p)) {
        expect(answerIn(picture)).toBe(own);
        // The moment is after its last event and before the next one.
        const x = lineIn(picture, "now 0")?.points[0]?.[0] ?? Number.NaN;
        expect(x).toBeGreaterThan(xOf(picture, moment - 1));
        if (moment < EVENTS.length) {
          expect(x).toBeLessThan(xOf(picture, moment));
        }
        const band = boxOf(picture, "band");
        expect(x > band.left && x < band.right).toBe(own === "wait");
        // What has happened is bright.
        const bright = picture.dots.filter(
          ({ key, tone }) => key.startsWith("event") && typeof tone === "object" && tone.k === 1,
        );
        expect(bright).toHaveLength(moment);
      }
    },
  );

  test.prop([clicks])("has one area for each moment, and a click sets it", (p) => {
    picturesOf(p).forEach((picture, form) => {
      expect(picture.areas).toHaveLength(LAST_MOMENT);
      picture.areas.forEach(({ corners, label, pressed, set }, i) => {
        expect(label).toBe(`The desk is lost after event ${i + 1} of ${LAST_MOMENT}`);
        expect(pressed).toBe(p.moment === i + 1);
        const after = picturesOf({ ...p, ...set })[form] ?? picture;
        const x = lineIn(after, "now 0")?.points[0]?.[0] ?? Number.NaN;
        // The line of the moment comes where the person clicked, after its last event.
        const xs = corners.map(([left]) => left);
        expect(x).toBeGreaterThan(Math.min(...xs));
        expect(x).toBeLessThan(Math.max(...xs));
        expectClose(Math.min(...xs), xOf(picture, i));
      });
    });
  });

  it("has areas only in the last step", () => {
    FILM.names.forEach((name, shot) => {
      const { areas } = model({ ...REST, shot }).drawing;
      expect(areas, name).toHaveLength(name === "click" ? LAST_MOMENT : 0);
    });
  });

  it("shows the three kinds of moments before the person clicks", () => {
    expect(["before", "after", "between"].map((shot) => answerIn(at(shot).drawing))).toEqual([
      "abort",
      "commit",
      "wait",
    ]);
  });
});

describe("the captions", () => {
  it("say what the machines can do at the moment of the click", () => {
    const captions = Array.from(
      { length: LAST_MOMENT + 1 },
      (_, moment) => scene.frame(scene.duration, { moment }).caption,
    );
    expect(captions).toEqual([
      "Click a moment to lose the desk.",
      ...[1, 2, 3].map(() => "Not all have promised: abort."),
      ...[4, 5].map(() => "All promised, no result: wait."),
      ...[6, 7, 8].map(() => "Somebody has the result: commit."),
    ]);
  });

  it("answer what the person said", () => {
    const question = Array.from({ length: Math.ceil(scene.duration) }, (_, t) =>
      scene.frame(t, {}),
    ).find((frame) => frame.question !== null)?.question;
    expect(question?.key).toBe("act");
    const replies = [{}, { act: 1 }, { act: 2 }, { act: 3 }].map(
      (said) => scene.frame(question?.resumeAt ?? 0, said).caption,
    );
    expect(replies).toEqual([
      "Let us test each action.",
      "You said abort. Let us test it.",
      "You said commit. Let us test it.",
      "Yes, they must wait. See why.",
    ]);
  });
});
