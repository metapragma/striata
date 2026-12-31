import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { CAPTION, type Drawing, edgesOf, type Place, typeset, wordsOf } from "../../math/drawing";
import { expectClose } from "../../test/approx";
import { between } from "../../test/arbitraries";
import { restsOf } from "../../test/film";
import { doubleKeys, jumpsOf, labelsOf, outsideOf, textOf, textsOnTexts } from "../../test/picture";
import { type AddressParams, model, shotOf, type Tone } from "./math";
import { FILM, NOTES } from "./math/film";
import { scene } from "./scene";

/** The two tables and the words again, written by hand. `mapOf` makes a pair of each address and its place. */
const TABLE_OF = {
  clock: { 0: 4, 1: 5, 2: 6, 3: 7 },
  mail: { 0: 2, 1: 9, 2: 3, 3: 8 },
} as const;
const WORD_AT: Readonly<Record<number, string>> = {
  230: "Kim",
  330: "cake",
  430: "alarm",
  530: "noon",
  630: "hand",
  730: "bell",
  830: "bye",
  930: "hello",
};
const NAMES = ["clock", "mail"] as const;
type Name = (typeof NAMES)[number];

/** For each address of a program: its place in the memory. */
function mapOf(name: Name, change?: { page: number; frame: number }): ReadonlyMap<number, number> {
  const rows = new Map<number, number>(
    Object.entries(TABLE_OF[name]).map(([page, frame]) => [Number(page), frame]),
  );
  if (change !== undefined && change.frame > 0) {
    rows.set(change.page, change.frame);
  }
  const map = new Map<number, number>();
  for (const [page, frame] of rows) {
    for (let place = 0; place < 100; place++) {
      map.set(page * 100 + place, frame * 100 + place);
    }
  }
  return map;
}

const START: AddressParams = { shot: 0, guess: 0, picked: 0, program: 1, page: 1, frame: 0 };
const at = (shot: string): AddressParams => ({ ...START, shot: shotOf(shot) });
interface Own {
  readonly program: number;
  readonly page: number;
  readonly frame: number;
}
const own: fc.Arbitrary<Own> = fc.record({
  program: fc.nat(1),
  page: fc.nat(5),
  frame: fc.nat(9),
});
const ALL_OWN: readonly Own[] = [0, 1].flatMap((program) =>
  [0, 1, 2, 3, 4, 5].flatMap((page) =>
    Array.from({ length: 10 }, (_, frame) => ({ program, page, frame })),
  ),
);
const ofPerson = (choice: Own): AddressParams => ({ ...at("try"), picked: 1, ...choice });

type Picture = Drawing<Tone>;
const formsOf = (params: AddressParams): readonly Picture[] => [
  model(params).drawing,
  model(params).tall,
];
const surfaceOf = (picture: Picture, key: string) => picture.surfaces.find((s) => s.key === key);
const middleOf = (outline: readonly Place[] = []) => {
  const ys = outline.map(([, y]) => y);
  return (Math.min(...ys) + Math.max(...ys)) / 2;
};
/** The surfaces that are bright, without the memory below them. */
const bright = (picture: Picture): readonly string[] =>
  picture.surfaces
    .filter(({ light, strength }) => light > 0.99 && strength > 0.99)
    .map(({ key }) => key)
    .sort();
const captionAt = (choice: Own): string => {
  const start = scene.steps.find(({ id }) => id === "try")?.start ?? 0;
  return scene.frame(start + 1, { picked: 1, ...choice }).caption;
};

describe("the numbers of the film", () => {
  const { found, address, wrong, needs, free, largest, shift } = model(START);

  it("come from the two tables", () => {
    for (const name of NAMES) {
      const place = mapOf(name).get(address) ?? Number.NaN;
      expect(found[name]).toEqual({
        word: WORD_AT[place],
        frame: Math.floor(place / 100),
        place,
      });
    }
    expect(found.clock.place).not.toBe(found.mail.place);
  });

  it("move the clock as one piece: each address goes up by the same number", () => {
    const steps = [...mapOf("clock")].map(([from, to]) => to - from);
    expect(new Set(steps)).toEqual(new Set([shift]));
    // The mail has no such number.
    expect(new Set([...mapOf("mail")].map(([from, to]) => to - from)).size).toBeGreaterThan(1);
  });

  it("have enough free places for the mail, but not in one piece", () => {
    const used = new Set([
      ...mapOf("clock").values(),
      // The system has the first frame.
      ...Array.from({ length: 100 }, (_, place) => place),
    ]);
    let longest = 0;
    let run = 0;
    let all = 0;
    for (let place = 0; place < 1000; place++) {
      run = used.has(place) ? 0 : run + 1;
      all += used.has(place) ? 0 : 1;
      longest = Math.max(longest, run);
    }
    expect({ needs, free, largest }).toEqual({
      needs: mapOf("mail").size,
      free: all,
      largest: longest,
    });
    expect(largest).toBeLessThan(needs);
    expect(free).toBeGreaterThanOrEqual(needs);
  });

  it("let the mail read the place of the word of the clock as an address without a row", () => {
    expect(wrong).toBe(mapOf("clock").get(address));
    expect(mapOf("mail").has(wrong)).toBe(false);
    // "No row of the mail leads to noon."
    const frames = [...mapOf("mail").values()].map((place) => Math.floor(place / 100));
    expect(frames).not.toContain(found.clock.frame);
  });

  it("give no frame to two pages, and none to the system", () => {
    for (const picture of formsOf(at("mail table"))) {
      const frames = NAMES.flatMap((name) =>
        [0, 1, 2, 3].map((page) => textOf(picture, `${name} row ${page}`)),
      );
      expect(new Set(frames).size).toBe(8);
      expect(frames).not.toContain("0");
    }
  });
});

describe("the picture of the person", () => {
  test.prop([own])("shows the row, the frame, the place and the word", (choice) => {
    const name = NAMES[choice.program] ?? "clock";
    const address = choice.page * 100 + 30;
    const place = mapOf(name, choice).get(address);
    for (const picture of formsOf(ofPerson(choice))) {
      expect(textOf(picture, "own address")).toBe(`${address}`.padStart(3, "0"));
      const row = textOf(picture, `${name} row ${choice.page}`);
      if (place === undefined) {
        expect(row).toBeUndefined();
        expect(textOf(picture, `${name} no row ${choice.page}`)).toBe("none");
        expect(textOf(picture, "own stopped")).toBe("stopped");
        expect(textOf(picture, "own place")).toBeUndefined();
        expect(bright(picture)).toEqual([`${name} asks ${choice.page}`]);
        continue;
      }
      const frame = Math.floor(place / 100);
      expect(row).toBe(`${frame}`);
      // Frame 1 is free until a row has it.
      expect(textOf(picture, "free 1")).toBe(frame === 1 ? "empty" : "free");
      expect(textOf(picture, "own place")).toBe(`${place}`);
      expect(textOf(picture, "own stopped")).toBeUndefined();
      // The bright line ends at the frame, and the word there is the word at this place.
      const line = picture.lines.find(({ key }) => key === `${name} ${choice.page} way`);
      const target = surfaceOf(picture, `frame ${frame}`);
      expectClose((line?.points.at(-1)?.[1] ?? 0) + 100, middleOf(target?.outline) + 100);
      const lit = bright(picture).filter((key) => / in /.test(key));
      const words = lit.map((key) => textOf(picture, key.replace(" in ", " word ")));
      expect(words).toEqual(WORD_AT[place] === undefined ? [] : [WORD_AT[place]]);
    }
  });

  test.prop([own])("leaves the other rows and all words as they are", (choice) => {
    const name = NAMES[choice.program] ?? "clock";
    for (const picture of formsOf(ofPerson(choice))) {
      for (const one of NAMES) {
        for (const page of [0, 1, 2, 3, 4, 5]) {
          const before = mapOf(one).get(page * 100);
          if (one !== name || page !== choice.page) {
            expect(textOf(picture, `${one} row ${page}`)).toBe(
              before === undefined ? undefined : `${before / 100}`,
            );
          }
        }
      }
      for (const [place, word] of Object.entries(WORD_AT)) {
        const found = labelsOf(picture).filter((text) => wordsOf(text) === word);
        expect(found).toHaveLength(1);
        const frame = surfaceOf(picture, `frame ${Math.floor(Number(place) / 100)}`);
        const { at: where, size } = found[0] ?? { at: [0, 0], size: 0 };
        expect(Math.abs((where[1] ?? 0) - middleOf(frame?.outline))).toBeLessThan(size);
      }
    }
  });

  it("has a true sentence for each of its 120 states", () => {
    for (const choice of ALL_OWN) {
      const name = NAMES[choice.program] ?? "clock";
      const other = name === "clock" ? "mail" : "clock";
      const place = mapOf(name, choice).get(choice.page * 100 + 30);
      const caption = captionAt(choice);
      const twins = [0, 1, 2, 3].filter(
        (page) => page !== choice.page && mapOf(name).get(page * 100 + 30) === place,
      );
      const shares = [...mapOf(other).values()].includes(place ?? -1);
      const word = WORD_AT[place ?? -1];
      if (place === undefined) {
        expect(caption).toBe(`No frame: the ${name} is stopped.`);
      } else if (shares) {
        expect(caption).toBe(`The ${name} gets the word ${word} too.`);
      } else if (twins.length > 0) {
        const pages = [...twins, choice.page].sort();
        expect(caption).toBe(
          `Pages ${pages.join(" and ")} are both in frame ${Math.floor(place / 100)}.`,
        );
      } else if (word === undefined) {
        expect(caption).toBe(`No word is in frame ${Math.floor(place / 100)} yet.`);
      } else {
        expect(caption).toBe(`The ${name} gets the word ${word}.`);
      }
      const words = typeset("caption", CAPTION, caption, "text", "title", { anchor: "start" });
      expect(edgesOf(words)[1], caption).toBeLessThan(800 / 9);
    }
  });

  it("lets the mail read noon in one click, and also with a new row", () => {
    const said = [1, 5].map((page) => captionAt({ program: 1, page, frame: 5 }));
    expect(said).toEqual(["The mail gets the word noon too.", "The mail gets the word noon too."]);
  });
});

describe("the click areas", () => {
  test.prop([own])("are on each page and on each frame that a program can get", (choice) => {
    for (const picture of formsOf(ofPerson(choice))) {
      expect(picture.areas).toHaveLength(12 + 9);
      for (const { key, set, corners, pressed } of picture.areas) {
        const [first = "", number = ""] = key.split(" ");
        const n = Number(number);
        if (first === "frame") {
          expect(n).toBeGreaterThan(0);
          expect(set).toEqual({ ...choice, picked: 1, frame: n });
          const now = mapOf(NAMES[choice.program] ?? "clock", choice).get(choice.page * 100);
          expect(pressed).toBe(now === n * 100);
        } else {
          const program = NAMES.indexOf(first as Name);
          expect(set).toEqual({ picked: 1, program, page: n, frame: 0 });
          expect(pressed).toBe(program === choice.program && n === choice.page);
        }
        const surface = first === "frame" ? key : `${first} page ${n}`;
        expectClose(middleOf(corners) + 100, middleOf(surfaceOf(picture, surface)?.outline) + 100);
      }
    }
  });

  it("are not pressed before the first click, and then the last read of the film is there", () => {
    const start = scene.steps.find(({ id }) => id === "try")?.start ?? 0;
    expect(scene.frame(start + 1, {}).caption).toBe("Can you let the mail read noon?");
    for (const picture of formsOf(at("try"))) {
      expect(picture.areas.filter(({ pressed }) => pressed)).toEqual([]);
      expect(textOf(picture, "own place")).toBe("930");
    }
  });

  it("are only in the last step", () => {
    for (let shot = 0; shot <= shotOf("one table"); shot += 0.5) {
      for (const { areas } of formsOf({ ...START, shot })) {
        expect(areas).toEqual([]);
      }
    }
  });
});

describe("the film", () => {
  const film = between(0, shotOf("try")).map((shot): AddressParams => ({ ...START, shot }));

  test.prop([fc.oneof(film, own.map(ofPerson))])(
    "stays in the picture, with one key for each part",
    (p) => {
      const { drawing, tall } = model(p);
      expect(outsideOf(drawing, 800 / 9)).toEqual([]);
      expect(outsideOf(tall, 40)).toEqual([]);
      expect([...doubleKeys(drawing), ...doubleKeys(tall)]).toEqual([]);
    },
  );

  it("has no part that comes or goes at once", () => {
    for (const form of ["drawing", "tall"] as const) {
      expect(jumpsOf((shot) => model({ ...START, shot })[form], shotOf("try"))).toEqual([]);
    }
  });

  test.prop([between(shotOf("mail comes"), shotOf("mail table"))])(
    "loses no page of the mail, and puts none on a page that lies there",
    (shot) => {
      for (const picture of formsOf({ ...START, shot })) {
        const rows = picture.surfaces.filter(({ key }) => /^(clock|mail) in \d$/.test(key));
        expect(rows).toHaveLength(8);
        const boxes = rows.map(({ outline }) => {
          const [xs, ys] = [outline.map(([x]) => x), outline.map(([, y]) => y)];
          return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)] as const;
        });
        for (const [i, a] of boxes.entries()) {
          for (const b of boxes.slice(i + 1)) {
            const wide = Math.min(a[1], b[1]) - Math.max(a[0], b[0]);
            const high = Math.min(a[3], b[3]) - Math.max(a[2], b[2]);
            // Rows of one piece touch each other a little.
            expect(Math.min(wide, high)).toBeLessThan(0.7);
          }
        }
      }
    },
  );

  it("shows the clock as one shift without a crossing, and the mail with crossing lines", () => {
    for (const picture of formsOf(at("mail table"))) {
      const ends = (name: Name) =>
        [0, 1, 2, 3].map((page) => {
          const [from, to] =
            picture.lines.find(({ key }) => key === `${name} ${page}`)?.points ?? [];
          return [from?.[1] ?? 0, to?.[1] ?? 0] as const;
        });
      const steps = ends("clock").map(([from, to]) => Math.round(100 * (to - from)));
      expect(new Set(steps).size).toBe(1);
      const crossings = (name: Name) => {
        const all = ends(name);
        return all.flatMap(([a, b], i) =>
          all.slice(i + 1).filter(([c, d]) => (a - c) * (b - d) < 0),
        ).length;
      };
      expect([crossings("clock"), crossings("mail")]).toEqual([0, 2]);
    }
  });

  it("never has a text on another text", () => {
    for (let shot = 0; shot <= shotOf("try"); shot += 0.1) {
      for (const picture of formsOf({ ...START, shot })) {
        expect(textsOnTexts(picture), `${shot}`).toEqual([]);
      }
    }
  });

  it("says each number that the picture shows", () => {
    const rests = restsOf(scene);
    const pictures = (caption: string) => formsOf({ ...START, shot: rests.get(caption) ?? -1 });
    for (const picture of pictures("So 130 leads to the place 530.")) {
      expect(textOf(picture, "clock reads address")).toBe("130");
      expect(textOf(picture, "clock reads place")).toBe("530");
    }
    for (const picture of pictures("One address, but two tables.")) {
      expect(textOf(picture, "clock reads place")).toBe("530");
      expect(textOf(picture, "mail reads place")).toBe("930");
    }
    for (const picture of pictures("Page 5 of the mail has no frame.")) {
      expect(textOf(picture, "wrong address")).toBe("530");
      expect(textOf(picture, "clock reads place")).toBe("530");
      expect(bright(picture)).toEqual(["mail asks 5"]);
    }
    for (const picture of pictures("No row of the mail leads to noon.")) {
      expect(bright(picture)).toEqual([
        "clock in 1",
        "mail asks 5",
        ...[0, 1, 2, 3].map((n) => `mail row ${n}`),
      ]);
      expect(textOf(picture, "wrong stopped")).toBe("stopped");
    }
    for (const picture of pictures("So 130 is one place for both.")) {
      expect(textOf(picture, "clock reads address")).toBe("130");
      expect(textOf(picture, "clock reads again")).toBe("130");
      expect(textOf(picture, "clock reads place")).toBe("530");
      expect(bright(picture)).toEqual(["clock in 1", "clock page 1", "clock row 1"]);
    }
  });

  it("answers the guess of the person", () => {
    const moment = scene.steps.find(({ id }) => id === "wrong")?.end ?? 0;
    const said = [{}, { guess: 1 }, { guess: 2 }, { guess: 3 }].map(
      (answer) => scene.frame(moment - 4, answer).caption,
    );
    expect(said).toEqual([
      "So the computer stops the mail.",
      "Not noon: the mail is stopped.",
      "Not hello: the mail is stopped.",
      "So the computer stops the mail.",
    ]);
  });

  it("shows each note one time or in shots that follow each other", () => {
    for (const id of Object.keys(NOTES) as (keyof typeof NOTES)[]) {
      const shown = FILM.names.map((_, i) => FILM.at(i).notes[id]);
      const [first, last] = [shown.indexOf(1), shown.lastIndexOf(1)];
      expect(first).toBeGreaterThanOrEqual(0);
      expect(shown.slice(first, last + 1).every((value) => value === 1)).toBe(true);
    }
  });
});
