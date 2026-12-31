import { fc, test } from "@fast-check/vitest";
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
  strengthOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { CANDIDATES, type FinalParams, model } from "./math";
import { FILM, ownShot, shotOf } from "./math/film";
import {
  countOf,
  finalPlaces,
  LINE_IDS,
  LINES,
  type LineId,
  type List,
  type Lists,
  listsWith,
  MACHINES,
  type Machine,
  NUMBER_OF_A,
  voteOf,
  votesFor,
  WRITERS,
} from "./math/raft";
import { scene } from "./scene";

/**
 * A second program of the same rules. A list is only the numbers of its leaders here, and
 * lines with equal places and equal lists before them are the same line.
 */
type Numbers = readonly number[];
const numbersOf = (list: List): Numbers => list.map((line) => LINES[line].by);
/** The place of a list in the order of the vote rule: first the last number, then the length. */
const rankOf = (list: Numbers): number => 100 * (list.at(-1) ?? 0) + list.length;
const votersFor = (lists: readonly Numbers[], here: readonly number[], asks: number) =>
  here.filter((one) => rankOf(lists[asks] ?? []) >= rankOf(lists[one] ?? []));

/**
 * All that can come next, as deep as `rounds`: any set of machines that is there, any of them asks,
 * the winner writes a line or not, and sends its list to any others. Is there a winner
 * whose list does not start with `line`?
 */
function canGetLost(lists: readonly Numbers[], line: Numbers, number: number, rounds: number) {
  const isLostIn = (list: Numbers): boolean => line.some((by, i) => list[i] !== by);
  let states = new Map([[JSON.stringify(lists), lists]]);
  for (let round = 0; round < rounds; round++) {
    const next = new Map<string, readonly Numbers[]>();
    for (const now of states.values()) {
      for (const asks of [0, 1, 2, 3, 4]) {
        // More voters do not make a winner lose, so all five are there.
        if (votersFor(now, [0, 1, 2, 3, 4], asks).length < 3) {
          continue;
        }
        const own = now[asks] ?? [];
        if (isLostIn(own)) {
          return true;
        }
        for (const list of [own, [...own, number + 1 + round]]) {
          for (let to = 0; to < 32; to++) {
            const after = now.map((old, i) => (i === asks || (to >> i) % 2 === 1 ? list : old));
            next.set(JSON.stringify(after), after);
          }
        }
      }
    }
    states = next;
  }
  return false;
}

const asNumbers = (lists: Lists): readonly Numbers[] =>
  MACHINES.map((machine) => numbersOf(lists[machine]));

/** Each list that is possible with the lines of the scene: the numbers do not go down. */
const LISTS: readonly List[] = (() => {
  const longer = (list: List): readonly List[] => [
    list,
    ...LINE_IDS.filter(
      (id) => !list.includes(id) && LINES[id].by >= (numbersOf(list).at(-1) ?? 0),
    ).flatMap((id) => (list.length < 4 ? longer([...list, id]) : [])),
  ];
  return longer([]);
})();

describe("the vote", () => {
  it("is yes exactly if the other list is not behind", () => {
    expect(LISTS.length).toBeGreaterThan(50);
    for (const own of LISTS) {
      for (const other of LISTS) {
        const [mine, theirs] = [numbersOf(own), numbersOf(other)];
        const vote = voteOf(own, other);
        expect(vote.is === "yes").toBe(rankOf(theirs) >= rankOf(mine));
        if (vote.is === "newer") {
          expect([vote.own, vote.other]).toEqual([mine.at(-1), theirs.at(-1) ?? 0]);
          expect(vote.own).toBeGreaterThan(vote.other);
        }
        if (vote.is === "longer") {
          expect(mine.at(-1)).toBe(theirs.at(-1));
          expect(own.length).toBeGreaterThan(other.length);
        }
      }
    }
  });

  test.prop([
    fc.tuple(...MACHINES.map(() => fc.constantFrom(...LISTS))),
    fc.constantFrom(...MACHINES),
    fc.uniqueArray(fc.constantFrom(...MACHINES), { maxLength: 4 }),
  ])("is not there for a lost machine, and each machine votes for itself", (all, asks, gone) => {
    const lists = Object.fromEntries(
      MACHINES.map((machine, i) => [machine, all[i] ?? []]),
    ) as unknown as Lists;
    const lost = gone.filter((machine) => machine !== asks);
    const votes = votesFor(lists, lost, asks);
    const here = MACHINES.filter((machine) => !lost.includes(machine));
    expect(Object.keys(votes)).toEqual(here);
    expect(votes[asks]).toEqual({ is: "yes" });
    const second = votersFor(
      asNumbers(lists),
      here.map((machine) => MACHINES.indexOf(machine)),
      MACHINES.indexOf(asks),
    );
    expect(countOf(votes)).toBe(second.length);
  });
});

describe("a final line", () => {
  it("is in the list of each next leader, whatever happens in three elections", () => {
    let finals = 0;
    for (const writer of WRITERS) {
      for (const copies of [1, 2, 3, 4, 5]) {
        const lists = listsWith(copies, writer);
        const number = NUMBER_OF_A[writer];
        const places = finalPlaces(lists, "A", number);
        const line = numbersOf(lists.A);
        const isLost = canGetLost(asNumbers(lists), line, number, 3);
        if (places > 0) {
          finals++;
          expect(isLost, `${copies}, ${writer}`).toBe(false);
        }
        // The rule is careful: an old line on all five cannot get lost, and it is not final yet.
        expect(isLost, `${copies}, ${writer}`).toBe(
          writer === "this leader" ? copies < 3 : copies < 5,
        );
        expect(places > 0).toBe(writer === "this leader" && copies >= 3);
      }
    }
    expect(finals).toBe(3);
  });

  it("is final with a later line of the leader, and only then", () => {
    const sent = listsWith(3, "an older leader");
    const withKim = (count: number): Lists =>
      Object.fromEntries(
        MACHINES.map((machine, i) => [
          machine,
          i < count ? [...sent[machine], "kim"] : sent[machine],
        ]),
      ) as unknown as Lists;
    for (const count of [1, 2, 3]) {
      const lists = withKim(count);
      expect(finalPlaces(lists, "A", 4)).toBe(count === 3 ? 3 : 0);
      expect(canGetLost(asNumbers(lists), numbersOf(lists.A), 4, 3)).toBe(count < 3);
      expect(canGetLost(asNumbers(lists), [1, 2], 4, 3)).toBe(count < 3);
    }
  });
});

const REST: FinalParams = { shot: 0, next: 0, copies: 3, writer: 0, asks: 0 };
const picturesOf = (p: FinalParams): readonly Drawing<string>[] => {
  const { drawing, tall } = model(p);
  return [drawing, tall];
};
const at = (shot: string): Drawing<string> => model({ ...REST, shot: shotOf(shot) }).drawing;
/** Each choice of the person in the last step. */
const CHOICES: readonly FinalParams[] = WRITERS.flatMap((_, writer) =>
  [1, 2, 3, 4].flatMap((copies) =>
    [0, 1, 2, 3, 4].map((asks) => ({ ...REST, shot: shotOf("free"), copies, writer, asks })),
  ),
);
const SHOTS: readonly FinalParams[] = FILM.names.map((_, shot) => ({ ...REST, shot }));

/** What stands in the row of a machine, from left to right. */
function rowIn(picture: Drawing<string>, machine: Machine) {
  const lines = LINE_IDS.flatMap((id) => {
    const [pilot, number] = ["pilot", "number"].map((part) =>
      textOf(picture, `${part} ${machine} ${id}`),
    );
    if (pilot === undefined || number === undefined) {
      return [];
    }
    const box = boxOf(picture, `line ${machine} ${id}`);
    const isFinal = strengthOf(picture, `final ${machine} ${id}`) > 0;
    return [{ id, words: `${pilot} ${number}`, left: box.left, right: box.right, isFinal }];
  }).toSorted((a, b) => a.left - b.left);
  const notes = labelsOf(picture).filter(({ key }) => key.startsWith(`note ${machine} `));
  expect(notes.length, machine).toBeLessThan(2);
  const note = notes[0] === undefined ? undefined : textOf(picture, notes[0].key);
  return {
    machine,
    ids: lines.map(({ id }) => id),
    words: lines.map(({ words }) => words).join(", "),
    finals: lines.filter(({ isFinal }) => isFinal).map(({ id }) => id),
    lines,
    note,
    isOn: strengthOf(picture, `leads ${machine}`) > 0,
  };
}
const rowsIn = (picture: Drawing<string>) => MACHINES.map((machine) => rowIn(picture, machine));
const numbersIn = (picture: Drawing<string>) => rowsIn(picture).map(({ ids }) => numbersOf(ids));
const notesIn = (picture: Drawing<string>) => rowsIn(picture).map(({ note }) => note);

describe("the picture", () => {
  it("is in its frame at each moment, and each key is there once", () => {
    const moments = Array.from({ length: (FILM.names.length - 1) * 8 + 1 }, (_, n) => n / 8);
    for (const p of [...CHOICES, ...moments.map((shot) => ({ ...REST, shot }))]) {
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
    expect(CHOICES.flatMap(picturesOf).flatMap(textsOnTexts)).toEqual([]);
  });

  it("has the words of a line on its box, and each note at its own row", () => {
    for (const p of [...CHOICES, ...SHOTS]) {
      for (const picture of picturesOf(p)) {
        for (const text of labelsOf(picture)) {
          const [kind, machine, id] = text.key.split(" ");
          const [[left, top], [right, bottom]] = lettersOf(text);
          if (kind === "note") {
            const row = boxOf(picture, `name ${machine}`);
            const isBelow = top > row.bottom - 0.5 && top - row.bottom < 3;
            const isBeside = top > row.top && bottom < row.bottom + 0.5;
            expect(isBelow || isBeside, text.key).toBe(true);
            const ends = rowIn(picture, machine as Machine).lines.map((line) => line.right);
            expect(isBelow || left > Math.max(...ends), text.key).toBe(true);
            continue;
          }
          const box = boxOf(picture, kind === "word" ? `name ${machine}` : `line ${machine} ${id}`);
          const isOn = left > box.left && right < box.right && top > box.top && bottom < box.bottom;
          expect(isOn, `${text.key} at ${p.shot}`).toBe(true);
        }
      }
    }
  });

  it("shows lists that a leader can make: equal places with equal numbers have equal starts", () => {
    for (const p of [...CHOICES, ...SHOTS]) {
      for (const picture of picturesOf(p)) {
        const rows = rowsIn(picture);
        for (const { machine, ids, lines } of rows) {
          // The lines are side by side with no hole, and the first one is beside the name.
          lines.forEach(({ left }, place) => {
            const before = lines[place - 1]?.right ?? boxOf(picture, `name ${machine}`).right;
            expect(left - before).toBeGreaterThan(0);
            expect(left - before).toBeLessThan(2);
          });
          const numbers = ids.map((id) => LINES[id].by);
          expect(numbers).toEqual(numbers.toSorted((a, b) => a - b));
          for (const other of rows) {
            ids.forEach((id, i) => {
              const same = other.ids[i];
              if (same !== undefined && LINES[same].by === LINES[id].by) {
                expect(other.ids.slice(0, i + 1)).toEqual(ids.slice(0, i + 1));
              }
            });
          }
        }
      }
    }
  });

  it("gives each vote that the second program gives, with its reason", () => {
    let seen = 0;
    for (const p of [...CHOICES, ...SHOTS]) {
      for (const picture of picturesOf(p)) {
        const rows = rowsIn(picture);
        const asks = rows.findIndex(({ note }) => note?.endsWith("of 5"));
        if (asks < 0) {
          continue;
        }
        seen++;
        const lists = rows.map(({ ids }) => numbersOf(ids));
        const here = [0, 1, 2, 3, 4].filter((i) => !rows[i]?.note?.includes("lost"));
        const yes = votersFor(lists, here, asks);
        expect(rows[asks]?.note).toBe(`${yes.length} of 5`);
        rows.forEach(({ note, isOn }, i) => {
          expect(isOn).toBe(i === asks);
          if (i === asks || !here.includes(i)) {
            return;
          }
          const [own, other] = [lists[i]?.at(-1) ?? 0, lists[asks]?.at(-1) ?? 0];
          expect(note).toBe(
            yes.includes(i)
              ? "yes"
              : own > other
                ? `no: ${own} is newer than ${other}`
                : "no: longer list",
          );
        });
      }
    }
    expect(seen).toBe(2 * (CHOICES.length - 8) + 2 * 6);
  });

  it("shows a line as final only if no next leader can be without it", () => {
    let finals = 0;
    for (const p of [...CHOICES, ...SHOTS]) {
      for (const picture of picturesOf(p)) {
        const rows = rowsIn(picture);
        const lists = rows.map(({ ids }) => numbersOf(ids));
        const longest = rows.reduce<readonly LineId[]>(
          (best, { finals: own }) => (own.length > best.length ? own : best),
          [],
        );
        for (const { ids, finals: own } of rows) {
          expect(own).toEqual(longest.filter((id) => ids.includes(id)));
        }
        // Leader 3 is lost before more than half have Sam, and later leaders do not count it.
        expect(longest).not.toContain("sam");
        if (longest.length > 0) {
          finals++;
          const highest = Math.max(...lists.flat());
          expect(canGetLost(lists, numbersOf(longest), highest, 2), `${p.shot}`).toBe(false);
        }
      }
    }
    expect(finals).toBeGreaterThan(2 * CHOICES.length);
  });

  it("has a color for each kind of note", () => {
    for (const p of [...CHOICES, ...SHOTS]) {
      for (const picture of picturesOf(p)) {
        for (const { key, parts } of labelsOf(picture).filter((one) =>
          one.key.startsWith("note "),
        )) {
          const words = textOf(picture, key) ?? "";
          const isAgainst = words.startsWith("no");
          expect(parts[0]?.tone, words).toBe(
            isAgainst ? "text" : words.includes("lost") ? "muted" : "leader",
          );
        }
      }
    }
  });

  it("is the same at the end of the film and at the start of the person", () => {
    expect(scene.frame(0, {}).params).toEqual(REST);
    const last = { ...REST, shot: shotOf("free") };
    expect(scene.frame(scene.duration, {}).params).toEqual(last);
    expect(FILM.at(last.shot)).toEqual(ownShot(3, WRITERS[0], undefined));
  });
});

describe("the way between two shots", () => {
  it("has no jump: each part comes and goes slowly", () => {
    for (const form of ["drawing", "tall"] as const) {
      expect(jumpsOf((shot) => model({ ...REST, shot })[form], FILM.names.length - 1)).toEqual([]);
    }
  });

  it("has no final surface without its line", () => {
    for (let n = 0; n <= (FILM.names.length - 1) * 20; n++) {
      const { drawing } = model({ ...REST, shot: n / 20 });
      for (const { key, strength } of drawing.surfaces.filter((one) =>
        one.key.startsWith("final"),
      )) {
        expect(strength, `${key} at ${n / 20}`).toBeLessThanOrEqual(
          strengthOf(drawing, key.replace("final", "line")),
        );
      }
    }
  });

  it("brings a sent line from the row of the leader, and a line that goes stays in its row", () => {
    const senders = {
      "A sends": "A",
      "C sends": "C",
      "it is on three": "A",
      "Bo is replaced": "E",
      "on three": "A",
    };
    let [sent, gone] = [0, 0];
    FILM.names.slice(1).forEach((name, i) => {
      const [before, after] = [rowsIn(at(FILM.names[i] ?? "")), rowsIn(at(name))];
      const middle = (k: number) => model({ ...REST, shot: i + k }).drawing;
      MACHINES.forEach((machine, m) => {
        const row = boxOf(middle(0.5), `name ${machine}`).top;
        const rowOf = (id: LineId, k: number) =>
          boxOf(middle(k), `line ${machine} ${id}`).top - row;
        const [old, now] = [before[m]?.ids ?? [], after[m]?.ids ?? []];
        for (const id of old.filter((one) => !now.includes(one))) {
          gone++;
          expect(rowOf(id, 0.3), `${name}, ${machine}, ${id}`).toBe(0);
        }
        const sender = Object.entries(senders).find(([shot]) => shot === name)?.[1];
        for (const id of now.filter((one) => !old.includes(one))) {
          if (sender === undefined || sender === machine) {
            expect(rowOf(id, 0.6), `${name}, ${machine}, ${id}`).toBe(0);
            continue;
          }
          sent++;
          const start = boxOf(middle(0.5), `name ${sender}`).top - row;
          expect(rowOf(id, 0.1) / start, `${name}, ${machine}, ${id}`).toBeGreaterThan(0.97);
          // It comes out from behind the line of the leader, and it has its color on the way.
          const { surfaces } = middle(0.2);
          const placeOf = (key: string) => surfaces.findIndex((one) => one.key === key);
          expect(placeOf(`line ${machine} ${id}`)).toBeLessThan(placeOf(`line ${sender} ${id}`));
          const isFinal = after[m]?.finals.includes(id) ?? false;
          const [line, final] = ["line", "final"].map((kind) =>
            strengthOf(middle(0.2), `${kind} ${machine} ${id}`),
          );
          expect(final).toBe(isFinal ? line : 0);
        }
      });
    });
    // Bo to B and C, Bo to D and E, Bo to C, Sam to B, C and D, Kim to B and C.
    expect(sent).toBe(2 + 2 + 1 + 3 + 2);
    expect(gone).toBeGreaterThan(5);
  });
});

describe("the words", () => {
  const rests = restsOf(scene);
  const pictureAt = (caption: string): Drawing<string> => {
    const shot = rests.get(caption);
    expect(shot, caption).toBeDefined();
    return model({ ...REST, shot: shot ?? 0 }).drawing;
  };
  /** The words of the lists, from A to E. */
  const listsAt = (caption: string) => rowsIn(pictureAt(caption)).map(({ words }) => words);
  const notesAt = (caption: string) => notesIn(pictureAt(caption));
  /** The machines that lead or ask. */
  const onAt = (caption: string) => {
    const rows = rowsIn(pictureAt(caption));
    return MACHINES.filter((_, i) => rows[i]?.isOn);
  };
  /** The lines that are bright, and not final. */
  const litAt = (caption: string) =>
    pictureAt(caption)
      .surfaces.filter(({ key, light }) => key.startsWith("line ") && light === 1)
      .map(({ key }) => key);
  const finalsAt = (caption: string) => rowsIn(pictureAt(caption)).map(({ finals }) => finals);
  const none = undefined;
  const ofE = "Ada 1, Eli 1, Lea 1, Max 1";

  it("tell the story of the first list", () => {
    const [ada, bo] = ["Ada 1", "Ada 1, Bo 2"];
    expect(listsAt("Five machines should keep one list.")).toEqual([ada, ada, ada, ada, ada]);
    expect(notesAt("E leads. It writes each new line.")).toEqual([
      none,
      none,
      none,
      none,
      "leader 1",
    ]);
    expect(listsAt("It writes three new lines.")).toEqual([ada, ada, ada, ada, ofE]);
    expect(listsAt("Then E is lost, before it sends.")).toEqual([ada, ada, ada, ada, ofE]);
    expect(notesAt("Then E is lost, before it sends.")).toEqual([none, none, none, none, "lost"]);
    expect(notesAt("The others choose A as leader 2.")[0]).toBe("leader 2");
    const others = numbersIn(pictureAt("The others choose A as leader 2."));
    expect(votersFor(others, [0, 1, 2, 3], 0)).toHaveLength(4);
    expect(listsAt("A writes Bo. Two others get it.")).toEqual([bo, bo, bo, ada, ofE]);
    expect(notesAt("Now A is lost, and E is back.")).toEqual(["lost", none, none, none, none]);
  });

  it("give each leader of a story a higher number, and each line the number of its leader", () => {
    const stories = [
      FILM.names.slice(0, shotOf("another story")),
      FILM.names.slice(shotOf("another story"), shotOf("once more")),
      FILM.names.slice(shotOf("once more"), shotOf("free")),
    ];
    for (const story of stories) {
      const leaders = story.flatMap((name) => {
        const rows = rowsIn(at(name));
        const found = rows.flatMap(({ note }, i) => {
          const number = /^leader (\d)$/.exec(note ?? "")?.[1];
          return number === undefined ? [] : [{ number: Number(number), machine: MACHINES[i] }];
        });
        // No line has a number that no leader has had yet.
        const lines = rows.flatMap(({ ids }) => ids.map((id) => LINES[id].by));
        const highest = Math.max(...found.map(({ number }) => number));
        if (found.length > 0) {
          expect(Math.max(...lines), name).toBeLessThanOrEqual(highest);
        }
        return found.toSorted((a, b) => a.number - b.number).slice(-1);
      });
      leaders.slice(1).forEach(({ number, machine }, i) => {
        const before = leaders[i];
        const isSame = machine === before?.machine && number === before?.number;
        expect(isSame || number > (before?.number ?? 0)).toBe(true);
      });
    }
    // Later leaders send the line again, and it keeps its number.
    for (const p of [...SHOTS, ...CHOICES]) {
      for (const { words } of rowsIn(model(p).drawing)) {
        expect(words.includes("Bo")).toBe(words.includes("Bo 2"));
      }
    }
    expect(rests.has("Each leader gets a higher number.")).toBe(true);
    expect(rests.has("A line keeps its leader's number.")).toBe(true);
  });

  it("tell who asks, who says yes and why not", () => {
    const [newer, longer] = ["no: 2 is newer than 1", "no: longer list"];
    expect(notesAt("E has the longest list. It asks.")).toEqual(["lost", none, none, none, "asks"]);
    const others = listsAt("E has the longest list. It asks.");
    expect(others.filter((words) => words.length >= ofE.length)).toEqual([ofE]);
    expect(listsAt("But its last number is only 1.")[4]).toMatch(/ 1$/);
    expect(onAt("But its last number is only 1.")).toEqual(["E"]);
    expect(notesAt("Nobody votes for an older list.")).toEqual([
      "lost",
      newer,
      newer,
      "yes",
      "2 of 5",
    ]);
    expect(notesAt("E gets two votes. Not enough.")[4]).toBe("2 of 5");
    expect(notesAt("D gets only its own vote.")).toEqual(["lost", newer, newer, "1 of 5", longer]);
    const equal = "E and D end with 1: length counts.";
    expect(notesAt(equal)[4]).toBe(longer);
    expect([3, 4].map((i) => numbersIn(pictureAt(equal))[i]?.at(-1))).toEqual([1, 1]);
    expect(notesAt("C gets four votes. B would, too.")).toEqual([
      "lost",
      "yes",
      "4 of 5",
      "yes",
      "yes",
    ]);
    expect(model({ ...REST, shot: shotOf("free"), asks: 1 }).own?.votes).toBe(4);
  });

  it("tell why Bo is final", () => {
    const canWin = CANDIDATES.filter(
      (_, i) => model({ ...REST, shot: shotOf("free"), asks: i + 1 }).own?.canLead,
    );
    expect(canWin).toEqual(["B", "C"]);
    const [two, three] = [
      ["line B bo", "line C bo"],
      ["line A bo", "line B bo", "line C bo"],
    ];
    expect(litAt("B and C can win. Both have Bo.")).toEqual(two);
    // The lost machine counts too.
    expect(litAt("Three have Bo. Only two do not.")).toEqual(three);
    expect(litAt("Nobody wins without one of these.")).toEqual(three);
    // In each three of the five there is one that has Bo, and it refuses each list without Bo.
    const lists = listsWith(3, "this leader");
    const threes = Array.from({ length: 32 }, (_, set) =>
      MACHINES.filter((_, i) => (set >> i) % 2 === 1),
    ).filter((group) => group.length === 3);
    expect(threes).toHaveLength(10);
    for (const group of threes) {
      expect(group.some((machine) => lists[machine].includes("bo"))).toBe(true);
    }
    for (const machine of MACHINES.filter((one) => lists[one].includes("bo"))) {
      for (const other of MACHINES.filter((one) => !lists[one].includes("bo"))) {
        expect(voteOf(lists[machine], lists[other])).toEqual({ is: "newer", own: 2, other: 1 });
      }
    }
    const sayNo = "They say no: 2 is newer than 1.";
    expect(onAt(sayNo)).toEqual(["E"]);
    expect(notesAt(sayNo).slice(1, 3)).toEqual(["no: 2 is newer than 1", "no: 2 is newer than 1"]);
    const last = "Bo is final once three have it.";
    expect(finalsAt(last)).toEqual([["ada", "bo"], ["ada", "bo"], ["ada", "bo"], ["ada"], ["ada"]]);
    // The color of the answer is not there before the answer.
    for (const name of FILM.names.slice(0, shotOf("Bo is final"))) {
      expect(
        rowsIn(at(name)).flatMap(({ finals }) => finals),
        name,
      ).toEqual([]);
    }
  });

  it("tell what the new leader does", () => {
    const [bo, newer] = ["Ada 1, Bo 2", "no: leader 3 is newer"];
    const wins = "Say C wins. It is leader 3.";
    const leads = ["lost", none, "leader 3", none, none];
    expect(notesAt(wins)).toEqual(leads);
    expect(listsAt(wins)[4]).toBe(ofE);
    expect(notesAt("Its list replaces the others.")).toEqual(leads);
    expect(listsAt("Its list replaces the others.")).toEqual([bo, bo, bo, bo, bo]);
    expect(listsAt("Eli, Lea and Max were not final.").join()).not.toMatch(/Eli|Lea|Max/);
    const before = rowsIn(pictureAt(wins)).at(-1);
    expect(before?.ids.filter((id) => !before.finals.includes(id))).toEqual(["eli", "lea", "max"]);
    expect(notesAt("A is back, but 3 is newer than 2.")).toEqual([
      "leader 2",
      newer,
      "leader 3",
      newer,
      newer,
    ]);
  });

  it("tell how an old line on three machines gets lost", () => {
    const [ada, bo, sam] = ["Ada 1", "Ada 1, Bo 2", "Ada 1, Sam 3"];
    const onlyAda = [["ada"], ["ada"], ["ada"], ["ada"], ["ada"]];
    const start = "Another story: only two have Bo.";
    expect(listsAt(start)).toEqual([bo, bo, ada, ada, ada]);
    expect(notesAt(start)).toEqual(["leader 2", none, none, none, none]);
    const third = "A is lost. E is leader 3.";
    expect(listsAt(third)).toEqual(listsAt(start));
    expect(notesAt(third)).toEqual(["lost", none, none, none, "leader 3"]);
    // Each leader of this story can win: E with C and D, and A with B, C and D.
    expect(votersFor(numbersIn(pictureAt(third)), [1, 2, 3, 4], 4)).toEqual([2, 3, 4]);
    expect(rowsIn(at("E writes Sam"))[4]).toMatchObject({ words: sam, note: "leader 3" });
    const writes = "E writes Sam. Then E is lost, too.";
    expect(listsAt(writes)).toEqual([bo, bo, ada, ada, sam]);
    expect(notesAt(writes)).toEqual(["lost", none, none, none, "lost"]);
    expect(litAt(writes)).toEqual(["line E sam"]);
    const four = "A is back, and is leader 4 now.";
    expect(listsAt(four)).toEqual(listsAt(writes));
    expect(notesAt(four)).toEqual(["leader 4", none, none, none, "lost"]);
    expect(votersFor(numbersIn(pictureAt(four)), [0, 1, 2, 3], 0)).toEqual([0, 1, 2, 3]);
    for (const three of ["It sends Bo. Now three have it.", "Is Bo final now?"]) {
      expect(listsAt(three)).toEqual([bo, bo, bo, ada, sam]);
      expect(notesAt(three)).toEqual(notesAt(four));
      expect(finalsAt(three)).toEqual(onlyAda);
    }
    expect(notesAt("A is lost again, and E is back.")).toEqual(["lost", none, none, none, none]);
    expect(notesAt("Sam 3 is newer than Bo 2. E wins.")).toEqual([
      "lost",
      "yes",
      "yes",
      "yes",
      "4 of 5",
    ]);
    const goes = "E replaces Bo. It was not final.";
    expect(listsAt(goes)).toEqual([bo, sam, sam, sam, sam]);
    expect(notesAt(goes)).toEqual(["lost", none, none, none, "leader 5"]);
    expect(finalsAt(goes)).toEqual(onlyAda);
  });

  it("tell when an old line is final", () => {
    const [ada, bo, sam] = ["Ada 1", "Ada 1, Bo 2", "Ada 1, Sam 3"];
    const kim = "Ada 1, Bo 2, Kim 4";
    expect(rowsIn(at("once more"))).toEqual(rowsIn(at("it is on three")));
    const adds = "Again. Leader 4 adds its own line.";
    expect(listsAt(adds)).toEqual([kim, bo, bo, ada, sam]);
    expect(notesAt(adds)[0]).toBe("leader 4");
    expect(listsAt("Three have Kim, with number 4.")).toEqual([kim, kim, kim, ada, sam]);
    expect(notesAt("Three have Kim, with number 4.")[0]).toBe("leader 4");
    const cannot = "If A is lost now, E cannot win.";
    const newer = "no: 4 is newer than 3";
    expect(notesAt(cannot)).toEqual(["lost", newer, newer, "yes", "2 of 5"]);
    // Three have Kim, and this counts for both lines.
    expect(finalsAt(cannot)).toEqual([["ada"], ["ada"], ["ada"], ["ada"], ["ada"]]);
    for (const caption of [
      "Kim is final, and Bo with it.",
      "Leader 4 needs a 4 on three lists.",
      "Until then, older lines must wait.",
    ]) {
      expect(notesAt(caption)).toEqual(["leader 4", none, none, none, "lost"]);
      const all = ["ada", "bo", "kim"];
      expect(finalsAt(caption)).toEqual([all, all, all, ["ada"], ["ada"]]);
    }
    expect(listsAt("Now back to the first story.")).toEqual(
      listsAt("Now A is lost, and E is back."),
    );
  });

  it("say each sentence one time", () => {
    const all = scene.steps.flatMap(({ id }) => captionsOf(scene, id));
    expect(all.length).toBeGreaterThan(40);
    expect(all.filter((caption, i) => all.indexOf(caption) !== i)).toEqual([]);
  });

  it("reply to each answer of the person", () => {
    const replies = [0, 1, 2, 3, 4].map((next) =>
      captionsOf(scene, "vote", next === 0 ? {} : { next }).at(2),
    );
    expect(replies).toEqual([
      "Let us try each one.",
      "Yes, B can. See why.",
      "Yes, C can. See why.",
      "You chose D. Let us try.",
      "You chose E. Let us try.",
    ]);
    const optionsOf = (name: string): readonly string[] => {
      const control = scene.controls.find(({ key }) => key === name);
      return control !== undefined && "options" in control ? (control.options ?? []) : [];
    };
    optionsOf("next").forEach((option, i) => {
      expect(replies[i + 1]).toContain(` ${option}`);
    });
    const leaders = optionsOf("writer").map((option, writer) => [
      option,
      notesIn(model({ ...REST, shot: shotOf("free"), writer }).drawing)[0],
    ]);
    expect(leaders).toEqual([
      ["Leader 2: it wrote Bo", "leader 2, lost"],
      ["Leader 4: Bo is older", "leader 4, lost"],
    ]);
  });
});

describe("the person who looks for a winner", () => {
  it("sees the lists that belong to the controls", () => {
    for (const p of CHOICES) {
      for (const picture of picturesOf(p)) {
        const rows = rowsIn(picture);
        expect(rows.filter(({ ids }) => ids.includes("bo"))).toHaveLength(p.copies);
        expect(rows[0]?.note).toBe(p.writer === 0 ? "leader 2, lost" : "leader 4, lost");
        const asks = MACHINES[p.asks];
        expect(MACHINES.filter((_, i) => rows[i]?.isOn)).toEqual(p.asks === 0 ? [] : [asks]);
      }
    }
  });

  it("reads a true sentence for each choice", () => {
    let withoutBo = 0;
    for (const p of CHOICES) {
      const { caption } = scene.frame(scene.duration, {
        copies: p.copies,
        writer: p.writer,
        asks: p.asks,
      });
      const rows = rowsIn(model(p).drawing);
      if (p.asks === 0) {
        expect(caption).toBe("Click a machine. Can it win?");
        continue;
      }
      const lists = rows.map(({ ids }) => numbersOf(ids));
      const votes = votersFor(lists, [1, 2, 3, 4], p.asks).length;
      const gets = `${MACHINES[p.asks]} gets ${votes} ${votes === 1 ? "vote" : "votes"}`;
      const hasBo = rows[p.asks]?.words.includes("Bo") ?? false;
      expect(caption).toBe(
        votes < 3
          ? `${gets}. This is not enough.`
          : hasBo
            ? `${gets}. It wins with Bo.`
            : `${gets}. It can replace Bo.`,
      );
      // A winner without Bo is there only if Bo is not final. Its next line stands at the place of Bo.
      if (votes >= 3 && !hasBo) {
        withoutBo++;
        expect(rows.flatMap(({ finals }) => finals)).not.toContain("bo");
        const number = Math.max(...lists.flat());
        expect(canGetLost(lists, [1, 2], number, 2)).toBe(true);
      }
    }
    expect(withoutBo).toBeGreaterThan(5);
  });

  it("clicks a row to let this machine ask, or to answer the question", () => {
    for (const p of [...CHOICES, { ...REST, shot: shotOf("the question") }]) {
      const isFree = p.shot === shotOf("free");
      for (const picture of picturesOf(p)) {
        expect(picture.areas.map(({ label }) => label)).toEqual(
          CANDIDATES.map((one) => (isFree ? `Let ${one} ask for votes` : `${one} can lead next`)),
        );
        picture.areas.forEach((area, i) => {
          expect(area.set).toEqual(isFree ? { asks: i + 1 } : { next: i + 1 });
          expect(area.pressed).toBe(isFree ? p.asks === i + 1 : undefined);
          const row = boxOf(picture, `name ${CANDIDATES[i]}`);
          const ys = area.corners.map(([, y]) => y);
          expectClose(Math.min(...ys), row.top);
          expectClose(Math.max(...ys), row.bottom);
        });
      }
    }
    expect(at("answered").areas).toEqual([]);
  });
});
