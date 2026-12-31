import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing } from "../../math/drawing";
import { captionsOf } from "../../test/film";
import {
  boxOf,
  doubleKeys,
  flashesIn,
  isIn,
  jumpsOf,
  labelsOf,
  lettersOf,
  outsideOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { model, type ReachParams, STARTS } from "./math";
import { FILM, shotOf } from "./math/film";
import { BACK, CITIES, FLIGHTS, MOST, searchFrom } from "./math/reach";
import { scene } from "./scene";
import { tones } from "./symbols";

/** The flights as arrows from city to city, without the search of the scene. */
type Arrows = readonly (readonly [from: string, to: string])[];
const ARROWS: Arrows = FLIGHTS.map(({ from, to }) => [from, to]);
const NUMBERS = FLIGHTS.map((_, i) => i);

/** For each city, the number of ways with exactly so many flights from the start to it. */
function waysOf(start: string, arrows: Arrows, count: number): ReadonlyMap<string, number> {
  let ways = new Map<string, number>([[start, 1]]);
  for (let i = 0; i < count; i++) {
    const next = new Map<string, number>();
    for (const [from, to] of arrows) {
      const more = (next.get(to) ?? 0) + (ways.get(from) ?? 0);
      if (more > 0) {
        next.set(to, more);
      }
    }
    ways = next;
  }
  return ways;
}
/** For each city that has a way, the smallest number of flights, but one or more. */
function nearestOf(start: string, arrows: Arrows): ReadonlyMap<string, number> {
  const nearest = new Map<string, number>();
  for (let count = CITIES.length; count >= 1; count--) {
    for (const city of waysOf(start, arrows, count).keys()) {
      nearest.set(city, count);
    }
  }
  return nearest;
}
const byName = (a: string, b: string): number => a.localeCompare(b);

const anyStart = fc.constantFrom(...CITIES);
const anyFlights = fc.subarray(NUMBERS);
const arrowsOf = (flights: readonly number[]): Arrows =>
  ARROWS.filter((_, i) => flights.includes(i));

describe("the search", () => {
  test.prop([anyStart, anyFlights])(
    "finds each city in the round that is its smallest number of flights, if copies go",
    (start, flights) => {
      const { finds, rounds } = searchFrom(start, flights, false);
      const nearest = nearestOf(start, arrowsOf(flights));
      const stays = finds.filter((find) => find.stays);
      expect(new Map(stays.map(({ city, round }) => [city as string, round]))).toEqual(nearest);
      expect(stays).toHaveLength(nearest.size);
      // It always ends, and the last round adds nothing.
      expect(rounds).toBe(1 + Math.max(0, ...nearest.values()));
      expect(rounds).toBeLessThanOrEqual(CITIES.length + 1);
    },
  );

  test.prop([anyStart, anyFlights])(
    "gives one row for each way, if copies stay, and ends only if no way is so long",
    (start, flights) => {
      const { finds, rounds } = searchFrom(start, flights, true);
      const arrows = arrowsOf(flights);
      for (let round = 1; round <= MOST; round++) {
        const cities = finds.filter((find) => find.round === round).map(({ city }) => city);
        const ways = [...waysOf(start, arrows, round)].flatMap(([city, count]) =>
          Array.from({ length: count }, () => city),
        );
        expect([...cities].sort(byName)).toEqual(ways.sort(byName));
      }
      // A way with as many flights as there are cities comes to a city two times, so it has a ring.
      const isEndless = waysOf(start, arrows, CITIES.length).size > 0;
      const longest = Math.max(
        ...Array.from({ length: MOST }, (_, i) => i).filter(
          (count) => waysOf(start, arrows, count).size > 0,
        ),
      );
      expect(rounds).toBe(isEndless ? null : 1 + longest);
      expect(finds.every((find) => find.stays)).toBe(true);
    },
  );

  test.prop([anyStart, anyFlights, fc.boolean()])(
    "looks up only the cities of the last round, and names the first equal row",
    (start, flights, keeps) => {
      const { finds } = searchFrom(start, flights, keeps);
      finds.forEach((find, i) => {
        expect(find.number).toBe(i);
        const parent = find.from === null ? null : finds[find.from];
        expect(ARROWS[find.flight]).toEqual([parent?.city ?? start, find.city]);
        expect(parent?.round ?? 0).toBe(find.round - 1);
        expect(parent?.stays ?? true).toBe(true);
        const before = finds.slice(0, i).findIndex(({ city }) => city === find.city);
        expect(find.equal).toBe(before < 0 ? null : before);
      });
    },
  );

  it("has no two equal rows if the round is in the row, so nothing would be dropped", () => {
    const { finds } = searchFrom("Oslo", NUMBERS, true);
    const rows = finds.map(({ city, round }) => `${city} ${round}`);
    expect(new Set(rows).size).toBe(rows.length);
    expect(new Set(finds.map(({ city }) => city)).size).toBe(5);
  });
});

const REST: ReachParams = { shot: 0, ends: 0, start: 0, gone: 0, keeps: 1 };
const paramsAt = (t: number): ReachParams => ({ ...REST, ...scene.frame(t, {}).params });
const LAST = shotOf("own");
/** Each choice of the person in the last step. */
const CHOICES: readonly ReachParams[] = STARTS.flatMap((_, start) =>
  [0, ...NUMBERS.map((i) => i + 1)].flatMap((gone) =>
    [0, 1].map((keeps) => ({ ...REST, shot: LAST, start, gone, keeps })),
  ),
);
/** The film, each tenth of a second. */
const FILM_AT: readonly ReachParams[] = Array.from(
  { length: Math.round(scene.duration * 10) + 1 },
  (_, n) => paramsAt(Math.min(n / 10, scene.duration)),
);
const picturesOf = (p: ReachParams): readonly Drawing<string>[] => {
  const { drawing, tall } = model(p);
  return [drawing, tall];
};

/** What a person can read in the picture. A part that is almost gone does not count. */
function readIn(picture: Drawing<string>) {
  const surfaces = [...picture.surfaces, ...(picture.moving?.surfaces ?? [])];
  const seen = surfaces.filter(({ strength }) => strength > 0.5);
  const yOf = (key: string): number => {
    const { top, bottom } = boxOf(picture, key);
    return (top + bottom) / 2;
  };
  const rowsOf = (kind: string) =>
    seen
      .filter(({ key }) => key.startsWith(`${kind} `))
      .map(({ key, light, tone }) => ({
        number: Number(key.split(" ")[1]),
        y: yOf(key),
        box: boxOf(picture, key),
        isBright: light > 0.5,
        tone,
      }))
      .sort((a, b) => a.y - b.y);
  const list = rowsOf("city").map((row) => ({
    ...row,
    city: textOf(picture, `city ${row.number}`),
    beside: textOf(picture, `round ${row.number}`),
    inside: textOf(picture, `in ${row.number}`),
  }));
  const flights = rowsOf("flight").map((row) => ({
    ...row,
    from: textOf(picture, `flight ${row.number}-from`),
    to: textOf(picture, `flight ${row.number}-to`),
  }));
  const rowAt = <Row extends { readonly y: number }>(rows: readonly Row[], y = Number.NaN) =>
    rows.find((row) => Math.abs(row.y - y) < 1e-9);
  const lines = picture.lines.filter(({ strength }) => strength > 0.5);
  const endsOf = (kind: string) =>
    lines
      .filter(({ key }) => key.startsWith(`${kind} `))
      .map(({ points }) => [points[0]?.[1], points.at(-1)?.[1]] as const);
  const start = textOf(picture, "start");
  const startRow = start === undefined ? undefined : { y: yOf("start"), city: start };
  return {
    start,
    startRow,
    list,
    flights,
    /** The line of a look-up: the city that it leaves, and the flight that it goes to. */
    looks: endsOf("look").map(([from, to]) => ({
      city: rowAt(startRow === undefined ? list : [startRow, ...list], from),
      flight: rowAt(flights, to),
    })),
    twins: endsOf("equal").map(([from, to]) => [rowAt(list, from), rowAt(list, to)] as const),
    answer: [textOf(picture, "number"), textOf(picture, "word")].filter(
      (words) => words !== undefined,
    ),
  };
}
type Seen = ReturnType<typeof readIn>;
const namesIn = ({ list }: Seen) => list.map(({ city }) => city);
const brightIn = ({ list }: Seen) => list.filter(({ isBright }) => isBright);
const litIn = ({ flights }: Seen) => flights.filter(({ isBright }) => isBright);
const namesOf = (rows: readonly { readonly city: string | undefined }[]) =>
  rows.map(({ city }) => city);
const goalsOf = (rows: readonly { readonly to: string | undefined }[]) => rows.map(({ to }) => to);

/** The rows that a list must have, from the count of the ways. */
function wantedOf({ start, gone, keeps }: ReachParams) {
  const from: string = STARTS[start] ?? "";
  const arrows = ARROWS.filter((_, i) => i !== gone - 1);
  const nearest = nearestOf(from, arrows);
  const ways = Array.from({ length: MOST }, (_, i) => waysOf(from, arrows, i + 1));
  const rows =
    keeps === 1
      ? ways.flatMap((round, i) =>
          [...round].flatMap(([city, count]) =>
            Array.from({ length: count }, () => `${i + 1} ${city}`),
          ),
        )
      : [...nearest].map(([city, round]) => `${round} ${city}`);
  const isEndless = keeps === 1 && (ways.at(-1)?.size ?? 0) > 0;
  return { from, cities: [...nearest.keys()], rows: rows.sort(byName), isEndless };
}

/** The lines that must leave these rows: one to each flight that leaves the city. `away` is not in the table. */
const looksFrom = (
  rows: readonly (Pick<Seen["list"][number], "city" | "y"> | undefined)[],
  away = -1,
): readonly string[] =>
  rows
    .flatMap((row) =>
      ARROWS.flatMap(([from], i) =>
        from === row?.city && i !== away ? [`${row.y.toFixed(3)} to ${i}`] : [],
      ),
    )
    .sort(byName);
const looksIn = ({ looks }: Seen): readonly string[] =>
  looks.map(({ city, flight }) => `${city?.y.toFixed(3)} to ${flight?.number}`).sort(byName);

/** The shots with empty places between the rows. In the list with all copies, Cairo is in row 7, after Riga. */
const GAPS: Readonly<Record<string, number>> = { "drop 2": 1, "names, drop": 2, "names, open": 2 };

describe("the picture", () => {
  it("has the rows of each search of the person, round after round", () => {
    for (const p of CHOICES) {
      const wanted = wantedOf(p);
      for (const picture of picturesOf(p)) {
        const seen = readIn(picture);
        expect(seen.start).toBe(wanted.from);
        const rows = seen.list.map(({ city, beside }) => `${beside} ${city}`);
        expect([...rows].sort(byName)).toEqual(wanted.rows);
        const rounds = seen.list.map(({ beside }) => Number(beside));
        expect([...rounds].sort((a, b) => a - b)).toEqual(rounds);
        expect(seen.list.every(({ isBright }) => isBright)).toBe(true);
        // Each row is looked up, but not the rows of the last round for which there is room.
        const asks = seen.list.filter(({ beside }) => Number(beside) < MOST);
        const away = p.gone - 1;
        expect(looksIn(seen)).toEqual(looksFrom([seen.startRow, ...asks], away));
        const used = new Set(seen.looks.map(({ flight }) => flight?.number));
        expect(litIn(seen).map(({ number }) => number)).toEqual([...used].sort());
      }
    }
  });

  it("looks up only the rows of the last round, in each round with copies", () => {
    for (let round = 1; round <= MOST; round++) {
      for (const part of ["look", "round"]) {
        for (const picture of picturesOf({ ...REST, shot: shotOf(`copies, ${part} ${round}`) })) {
          const seen = readIn(picture);
          const last = seen.list.filter(({ beside }) => Number(beside) === round - 1);
          expect(looksIn(seen)).toEqual(looksFrom(round === 1 ? [seen.startRow] : last));
          const used = new Set(seen.looks.map(({ flight }) => flight?.number));
          expect(litIn(seen).map(({ number }) => number)).toEqual([...used].sort());
          const speaks = part === "look" ? round - 1 : round;
          const rounds = brightIn(seen).map(({ beside }) => Number(beside));
          expect(rounds).toEqual(rounds.map(() => speaks));
          const all = [...waysOf("Oslo", ARROWS, speaks).values()].reduce((a, b) => a + b, 0);
          expect(rounds).toHaveLength(speaks === 0 ? 0 : all);
        }
      }
    }
  });

  it("has all flights in the same order, and a flight that is away is an empty place", () => {
    for (const p of CHOICES) {
      for (const picture of picturesOf(p)) {
        const { flights } = readIn(picture);
        expect(flights.map(({ from, to }) => [from, to])).toEqual(ARROWS);
        flights.forEach(({ tone, isBright }, i) => {
          const isAway = i === p.gone - 1;
          expect(tone).toBe(isAway ? "empty" : "flight");
          expect(isAway && isBright).toBe(false);
          const word = labelsOf(picture).find(({ key }) => key === `flight ${i}-to`);
          expect(word?.parts[0]?.tone === "muted").toBe(isAway);
        });
        const heads = ["start", "round", "found", "from", "to"].map((name) =>
          textOf(picture, `head-${name}`),
        );
        expect(heads.slice(3)).toEqual(["from", "to"]);
        expect(heads[0]).toBe("start");
        expect(heads.slice(1, 3)).toEqual(
          readIn(picture).list.length > 0 ? ["round", "found"] : [undefined, undefined],
        );
      }
    }
  });

  it("says how many cities or rows there are, or that there is no end", () => {
    for (const p of CHOICES) {
      const { rows, isEndless } = wantedOf(p);
      const [one, many] = p.keeps === 1 ? ["row", "rows"] : ["city", "cities"];
      for (const picture of picturesOf(p)) {
        const words = readIn(picture).answer.map((part) => part.trim());
        expect(words.filter((part) => part !== "")).toEqual(
          isEndless ? ["no end"] : [`${rows.length}`, rows.length === 1 ? one : many],
        );
      }
    }
  });

  it("has a gap between two rows, and each word in its row", () => {
    for (const p of CHOICES) {
      for (const picture of picturesOf(p)) {
        const { list, flights } = readIn(picture);
        for (const rows of [list, flights]) {
          rows.slice(1).forEach(({ box }, i) => {
            expect(box.top).toBeGreaterThan(rows[i]?.box.bottom ?? 0);
          });
        }
        for (const text of labelsOf(picture)) {
          const [kind, number = ""] = text.key.split(/[ -]/);
          if (kind === "city" || (kind === "flight" && number !== "")) {
            const box = boxOf(picture, `${kind} ${number}`);
            expect(
              lettersOf(text).every((corner) => isIn(corner, box)),
              text.key,
            ).toBe(true);
          }
        }
      }
    }
  });

  it("has no empty place between two rows of the list, but only while copies go", () => {
    for (const name of FILM.names) {
      for (const picture of picturesOf({ ...REST, shot: shotOf(name) })) {
        const { list } = readIn(picture);
        const steps = list.slice(1).map(({ y }, i) => y - (list[i]?.y ?? 0));
        const wide = steps.filter((step) => step > 1.5 * Math.min(...steps));
        expect(wide, name).toHaveLength(GAPS[name] ?? 0);
      }
    }
  });

  it("has a dot at the end of a look-up only when the line is there", () => {
    let arrived = 0;
    for (const p of FILM_AT) {
      for (const { lines, dots } of picturesOf(p)) {
        for (const { key, at } of dots.filter((dot) => dot.key.endsWith(" end"))) {
          const [x = Number.NaN] =
            lines.find((line) => `${line.key} end` === key)?.points.at(-1) ?? [];
          if (key.startsWith("look")) {
            expect(at[0] - x, `${key} at ${p.shot}`).toBeLessThan(8);
            arrived++;
          }
        }
      }
    }
    expect(arrived).toBeGreaterThan(1000);
  });

  it("joins only two equal cities, and both are bright then", () => {
    let twins = 0;
    for (const name of FILM.names) {
      const p = { ...REST, shot: shotOf(name) };
      for (const picture of picturesOf(p)) {
        const seen = readIn(picture);
        const side = Math.min(...seen.list.map(({ box }) => box.left));
        for (const { points } of picture.lines.filter(({ key }) => key.startsWith("equal"))) {
          expect(points.every(([x]) => x <= side + 1e-9)).toBe(true);
        }
        for (const [copy, first] of seen.twins) {
          twins++;
          expect(copy?.city).toBe(first?.city);
          expect(copy).not.toBe(first);
          expect([copy, first].every((row) => row?.isBright)).toBe(true);
          expect(brightIn(seen)).toHaveLength(2);
        }
      }
    }
    // Kyiv in round 2 and Lima in round 4, each in two forms.
    expect(twins).toBe(4);
  });

  it("has the round beside the row or in the row, and never in both places", () => {
    let [beside, inside] = [0, 0];
    for (const p of FILM_AT) {
      for (const picture of picturesOf(p)) {
        for (const row of readIn(picture).list) {
          expect(row.beside === undefined || row.inside === undefined).toBe(true);
          const round = row.beside ?? row.inside;
          if (round === undefined) {
            continue;
          }
          const key = row.beside === undefined ? "in" : "round";
          const text = labelsOf(picture).find((one) => one.key === `${key} ${row.number}`);
          const isInside = text !== undefined && isIn(lettersOf(text)[0], row.box);
          expect(isInside).toBe(key === "in");
          beside += key === "round" ? 1 : 0;
          inside += key === "in" ? 1 : 0;
        }
      }
    }
    expect(beside).toBeGreaterThan(1000);
    expect(inside).toBeGreaterThan(500);
  });

  it("has one color for the cities, one for the flights, and cream only for the result", () => {
    const toneOf: Readonly<Record<string, string>> = { city: "city", start: "start" };
    for (const p of [...CHOICES, ...FILM_AT]) {
      for (const picture of picturesOf(p)) {
        for (const { key, tone } of [...picture.surfaces, ...(picture.moving?.surfaces ?? [])]) {
          const [kind = "", number] = key.split(" ");
          const isAway = p.shot === LAST && Number(number) === p.gone - 1;
          expect(tone, key).toBe(toneOf[kind] ?? (isAway ? "empty" : "flight"));
        }
        const cream = labelsOf(picture).filter(({ parts }) =>
          parts.some(({ tone }) => tone === "answer"),
        );
        expect(cream.every(({ key }) => key === "number")).toBe(true);
      }
    }
    // The same two colors as in "Join: look it up".
    expect(tones).toMatchObject({ city: "sym-1", flight: "sym-2", answer: "sym-3" });
  });

  it("takes a flight away with a click on it, and only in the last step", () => {
    for (const p of CHOICES) {
      for (const picture of picturesOf(p)) {
        expect(picture.areas).toHaveLength(FLIGHTS.length);
        picture.areas.forEach(({ corners, label, set, pressed }, i) => {
          const box = boxOf(picture, `flight ${i}`);
          const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
          expect(Math.min(...xs)).toBeCloseTo(box.left, 6);
          expect(Math.max(...xs)).toBeCloseTo(box.right, 6);
          expect(Math.min(...ys)).toBeCloseTo(box.top, 6);
          expect(Math.max(...ys)).toBeCloseTo(box.bottom, 6);
          const { from, to } = FLIGHTS[i] ?? {};
          expect(label).toBe(`Take away the flight from ${from} to ${to}`);
          expect(pressed).toBe(i === p.gone - 1);
          expect(set).toEqual({ gone: i === p.gone - 1 ? 0 : i + 1 });
        });
      }
    }
    for (const p of FILM_AT.filter(({ shot }) => shot < LAST)) {
      expect(picturesOf(p).flatMap(({ areas }) => areas)).toEqual([]);
    }
  });

  it("is in its frame at each moment, with each key once and no text on a text", () => {
    for (const p of [...CHOICES, ...FILM_AT]) {
      const { drawing, tall } = model(p);
      const where = `${p.shot}, ${p.start}, ${p.gone}, ${p.keeps}`;
      expect(outsideOf(drawing, 84), where).toEqual([]);
      expect(outsideOf(tall, 40), where).toEqual([]);
      expect([drawing, tall].flatMap(doubleKeys), where).toEqual([]);
      expect([drawing, tall].flatMap(textsOnTexts), where).toEqual([]);
    }
  });

  it("has no jump and no flash: each part comes and goes slowly", () => {
    for (const form of ["drawing", "tall"] as const) {
      const pictureAt = (t: number) => model(paramsAt(t))[form];
      expect(jumpsOf(pictureAt, scene.duration)).toEqual([]);
      expect(
        flashesIn(
          FILM_AT.map((p) => model(p)[form]),
          3,
        ),
      ).toEqual([]);
    }
  });

  it("is the same at the end of the film and at the start of the person", () => {
    expect(paramsAt(0)).toEqual(REST);
    expect(paramsAt(scene.duration)).toEqual({ ...REST, shot: LAST });
    const keysOf = ({ surfaces, labels, lines, dots }: Drawing<string>) =>
      [surfaces, labels, lines, dots].map((parts) => new Set(parts.map(({ key }) => key)));
    const near = model({ ...REST, shot: LAST - 1e-9 }).drawing;
    expect(keysOf(near)).toEqual(keysOf(model({ ...REST, shot: LAST }).drawing));
  });
});

const RING = ["Lima", "Rome", "Cairo"];
const FIVE = ["Lima", "Kyiv", "Rome", "Riga", "Cairo"];
const twice = (city: string) => [city, city];

/** The film: each sentence, and what must be true when it ends. */
const STORY: readonly (readonly [caption: string, isTrue: (end: Seen) => readonly boolean[]])[] = [
  [
    "Each row is one flight, one way.",
    ({ flights, list, start }) => [flights.length === 7, list.length === 0, start === undefined],
  ],
  ["Where can you get from Oslo?", ({ start, list }) => [start === "Oslo", list.length === 0]],
  [
    "Two flights leave Oslo.",
    (end) => [
      litIn(end).length === 2,
      litIn(end).every(({ from }) => from === "Oslo"),
      end.looks.length === 2,
    ],
  ],
  [
    "So Lima and Kyiv are found.",
    (end) => [
      namesIn(end).join() === "Lima,Kyiv",
      brightIn(end).length === 2,
      end.list.every(({ beside }) => beside === "1"),
    ],
  ],
  ["But from there, you can fly on.", () => ["Lima", "Kyiv"].map((city) => leaves(city) > 0)],

  [
    "Round 2 looks up the new cities.",
    (end) => [
      namesOf(brightIn(end)).join() === "Lima,Kyiv",
      litIn(end).every(({ from }) => from === "Lima" || from === "Kyiv"),
      end.looks.length === 3,
    ],
  ],
  [
    "It finds Kyiv, Rome and Riga.",
    (end) => [namesOf(brightIn(end)).join() === "Kyiv,Rome,Riga", end.list.length === 5],
  ],
  [
    "Kyiv is in the list already.",
    (end) => [end.twins.length === 1, namesOf(brightIn(end)).join() === `${twice("Kyiv")}`],
  ],
  [
    "So only Rome and Riga are new.",
    (end) => [
      namesOf(brightIn(end)).join() === "Rome,Riga",
      namesIn(end).join() === "Lima,Kyiv,Rome,Riga",
    ],
  ],

  ["Round 3 looks up Rome and Riga.", (end) => [namesOf(brightIn(end)).join() === "Rome,Riga"]],
  [
    "Only Rome has a flight, to Cairo.",
    (end) => [
      leaves("Rome") === 1,
      leaves("Riga") === 0,
      goalsOf(litIn(end)).join() === "Cairo",
      namesOf(brightIn(end)).join() === "Cairo",
    ],
  ],
  [
    "Round 4: no flight leaves Cairo.",
    (end) => [
      namesOf(brightIn(end)).join() === "Cairo",
      end.flights.every(({ from }) => from !== "Cairo"),
      litIn(end).length === 0,
      end.looks.length === 0,
    ],
  ],
  ["Nothing is new, so it stops.", (end) => [namesIn(end).join() === FIVE.join()]],
  [
    "From Oslo, you get to five cities.",
    (end) => [end.answer.join(" ") === "5 cities", brightIn(end).length === 5],
  ],
  [
    "No flight goes to Quito.",
    (end) => [
      end.flights.every(({ to }) => to !== "Quito"),
      litIn(end)
        .map(({ from }) => from)
        .join() === "Quito",
    ],
  ],
  ["Each round is one more join.", (end) => [end.looks.length === 6, end.answer.length === 2]],
  ["You need not know how many.", (end) => [end.looks.length === 6]],
  ["In SQL, this is “with recursive”.", (end) => [end.answer.join(" ") === "5 cities"]],

  [
    "Now Cairo has a flight to Lima.",
    (end) => [end.flights.length === 8, litIn(end).map(({ number }) => number)[0] === BACK],
  ],
  [
    "Lima, Rome, Cairo, Lima: a ring.",
    (end) => [
      litIn(end).length === 3,
      RING.every((city, i) =>
        litIn(end).some(({ from, to }) => from === city && to === RING[(i + 1) % 3]),
      ),
    ],
  ],
  ["Does the search still end?", (end) => [namesIn(end).join() === FIVE.join()]],
  [
    "Look up Cairo.",
    (end) => [
      namesOf(brightIn(end)).join() === "Cairo",
      goalsOf(litIn(end)).join() === "Lima",
      end.looks.length === 1,
    ],
  ],
  [
    "Round 4 finds Lima.",
    (end) => [end.list.at(-1)?.city === "Lima", end.list.at(-1)?.beside === "4"],
  ],
  [
    "But round 1 found Lima already.",
    (end) => [
      end.twins.length === 1,
      namesOf(brightIn(end)).join() === `${twice("Lima")}`,
      brightIn(end)[0]?.beside === "1",
    ],
  ],
  ["So nothing is new, and it ends.", (end) => [namesIn(end).join() === FIVE.join()]],
  ["To go on, it needs a new city.", (end) => [brightIn(end).length === 5]],
  ["With seven cities, it must end.", () => [CITIES.length === 7]],

  ["What if all copies stay?", (end) => [end.list.at(-1)?.beside === "3"]],
  [
    "Then Lima starts it all again.",
    (end) => [
      end.list.filter(({ beside }) => beside === "4").length === 1,
      end.list.filter(({ beside }) => beside === "7").length === 1,
      end.list.length === 13,
    ],
  ],
  [
    "Lima comes in rounds 1, 4 and 7.",
    (end) => [
      brightIn(end)
        .map(({ beside }) => beside)
        .join() === "1,4,7",
      brightIn(end).every(({ city }) => city === "Lima"),
      end.list.filter(({ city }) => city === "Lima").length === 3,
    ],
  ],
  ["With a ring, this never ends.", () => [waysOf("Oslo", ARROWS, 100).size > 0]],
  ["In SQL, “union all” keeps copies.", (end) => [brightIn(end).length === 13]],
  ["“Union” drops them, as before.", (end) => [end.list.length === 13]],

  [
    "Now put the round into each row.",
    (end) => [end.list.every(({ inside, beside }) => inside !== undefined && beside === undefined)],
  ],
  [
    "Lima 1 and Lima 4 are not equal.",
    (end) => [
      brightIn(end)
        .map(({ city, inside }) => `${city} ${inside}`)
        .join() === "Lima 1,Lima 4,Lima 7",
    ],
  ],
  [
    "Then “union” never ends, either.",
    (end) => [new Set(end.list.map(({ city, inside }) => `${city} ${inside}`)).size === 13],
  ],
  [
    "Names only: then “union” ends.",
    (end) => [
      namesIn(end).join() === FIVE.join(),
      end.list.every(({ inside, beside }) => inside === undefined && beside !== undefined),
    ],
  ],
  [
    "Now all copies stay again.",
    (end) => [end.list.length === 13, end.answer.join("").trim() === "no end"],
  ],
  ["Click a flight away, so it ends.", (end) => [end.flights.length === 8]],
];
const leaves = (city: string): number =>
  ARROWS.slice(0, BACK).filter(([from]) => from === city).length;

describe("the words", () => {
  it("are the sentences of the story, and each one is true for its picture", () => {
    const all = scene.steps.flatMap(({ id }) => captionsOf(scene, id));
    expect(all).toEqual(STORY.map(([caption]) => caption));
    const ends = new Map<string, number>();
    for (let n = 0; n < scene.duration * 20; n++) {
      ends.set(scene.frame(n / 20, {}).caption, n / 20);
    }
    for (const [caption, isTrue] of STORY) {
      for (const picture of picturesOf(paramsAt(ends.get(caption) ?? 0))) {
        const checks = isTrue(readIn(picture));
        expect(checks, caption).toEqual(checks.map(() => true));
      }
    }
  });

  it("reply to each answer of the person", () => {
    const said = [0, 1, 2].map((ends) =>
      captionsOf(scene, "ring", ends === 0 ? {} : { ends }).find((words) =>
        words.endsWith("Look up Cairo."),
      ),
    );
    expect(said).toEqual([
      "Look up Cairo.",
      "You said no. Look up Cairo.",
      "You said yes. Look up Cairo.",
    ]);
    expect([0, 1, 2].map((ends) => model({ ...REST, ends }).ends)).toEqual([null, "no", "yes"]);
  });

  it("are on the button that sets their value", () => {
    const wordsOn = (key: string): readonly string[] => {
      const control = scene.controls.find((one) => one.key === key);
      return control !== undefined && "options" in control ? (control.options ?? []) : [];
    };
    expect(wordsOn("ends")).toEqual(["No", "Yes"]);
    expect(wordsOn("start")).toEqual(STARTS);
    expect(wordsOn("start").map((_, start) => model({ ...REST, start }).own.start)).toEqual(STARTS);
    expect(wordsOn("keeps")).toEqual(["Drop them", "Keep them"]);
    expect([0, 1].map((keeps) => model({ ...REST, keeps }).own.keeps)).toEqual([false, true]);
  });

  it("are true for each choice of the person, at each moment of the last step", () => {
    const { start: begins, end } = scene.steps.at(-1) ?? { start: 0, end: 0 };
    for (const p of CHOICES) {
      const { start, gone, keeps } = p;
      const { from, cities, isEndless } = wantedOf(p);
      const all = wantedOf({ ...p, gone: 0 }).cities;
      const lost = all.filter((city) => !cities.includes(city));
      expect(model(p).own.noWayBack).toBe(lost.join() === from);
      const arrows = ARROWS.filter((_, i) => i !== gone - 1);
      const last = Math.max(...nearestOf(from, arrows).values());
      const wanted = (): string => {
        if (cities.length === 0) {
          return `No flight leaves ${from}.`;
        }
        if (isEndless) {
          return gone === 0 ? "Click a flight away, so it ends." : "It still never ends.";
        }
        if (keeps === 1 && lost.join() === from) {
          return `It ends. No way back to ${from}.`;
        }
        if (keeps === 1) {
          return lost.length === 0
            ? "It ends, and no city is lost."
            : `It ends, but ${lost.length} ${lost.length === 1 ? "city is" : "cities are"} lost.`;
        }
        return cities.includes(from)
          ? `You can also come back to ${from}.`
          : `Round ${last + 1} adds nothing, so it stops.`;
      };
      for (let t = begins; t <= end; t += 2) {
        expect(scene.frame(t, { start, gone, keeps }).caption).toBe(wanted());
      }
    }
  });

  it("ask for a flight, and from Oslo only one of them ends the search and loses no city", () => {
    const right = NUMBERS.filter((i) => {
      const { caption } = scene.frame(scene.duration, { gone: i + 1 });
      return caption === "It ends, and no city is lost.";
    });
    expect(right).toEqual([BACK]);
    const ends = NUMBERS.filter((i) => {
      const { caption } = scene.frame(scene.duration, { gone: i + 1 });
      return caption.startsWith("It ends");
    }).map((i) => ARROWS[i]?.join(" to "));
    expect(ends).toEqual(["Oslo to Lima", "Lima to Rome", "Rome to Cairo", "Cairo to Lima"]);
  });
});
