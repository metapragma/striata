import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Area, type Drawing, wordsOf as textIn } from "../../math/drawing";
import { captionsOf, restsOf } from "../../test/film";
import {
  boxOf,
  doubleKeys,
  flashesIn,
  isIn,
  jumpsOf,
  labelsOf,
  lettersOf,
  notesOnPills,
  outsideOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { type MarksParams, model, type Tone } from "./math";
import { FILM, NOTES, shotOf } from "./math/film";
import { PEOPLE, type Person, TALL, WIDE } from "./math/form";
import {
  agree,
  BOXES,
  type Box,
  HAT,
  type Lock,
  looksFor,
  ROWS,
  rowsOf,
  SUM,
  stopOf,
  TABLES,
  type Wish,
  type Work,
  wayTo,
} from "./math/locks";
import { scene } from "./scene";
import { tones } from "./symbols";

const WORKS: readonly Work[] = ["reads", "changes"];
const WISHES: readonly Wish[] = BOXES.flatMap((box) => WORKS.map((work) => ({ box, work })));
const PAIRS = WISHES.flatMap((mine) => WISHES.map((other) => [mine, other] as const));

/** The other way to decide who must wait: the rows that a wish has, and nothing about boxes. */
const rowsIn = (box: Box): readonly string[] =>
  box === "shop"
    ? TABLES.flatMap((table) => ROWS[table].map(({ name }) => name))
    : box === "prices" || box === "orders"
      ? ROWS[box].map(({ name }) => name)
      : [box];
const collide = (a: Wish, b: Wish): boolean =>
  rowsIn(a.box).some((row) => rowsIn(b.box).includes(row)) &&
  (a.work === "changes" || b.work === "changes");

describe("the rules", () => {
  it("are the table of the four kinds of lock that databases use", () => {
    const kinds: readonly (readonly [name: string, lock: Lock])[] = [
      ["IS", { all: false, work: "reads" }],
      ["IX", { all: false, work: "changes" }],
      ["S", { all: true, work: "reads" }],
      ["X", { all: true, work: "changes" }],
    ];
    const table = kinds.map(
      ([name, lock]) =>
        `${name}: ${kinds.flatMap(([other, held]) => (agree(lock, held) ? [other] : [])).join(" ")}`,
    );
    expect(table).toEqual(["IS: IS IX S", "IX: IS IX", "S: IS S", "X: "]);
  });

  it("stop a person exactly if both want a common row and one of them changes it", () => {
    expect(PAIRS.length).toBe(576);
    for (const [mine, other] of PAIRS) {
      expect([mine, other, stopOf(mine, other) !== null]).toEqual([
        mine,
        other,
        collide(mine, other),
      ]);
    }
    expect(PAIRS.filter(([mine, other]) => stopOf(mine, other) !== null).length).toBe(156);
  });

  it("stop a person at a box on the way in, and all boxes before it are free", () => {
    for (const [mine, other] of PAIRS) {
      const stop = stopOf(mine, other);
      if (stop !== null) {
        expect(wayTo(mine.box)).toContain(stop);
        // Nobody waits at a box where both only have marks.
        expect(stop === mine.box || stop === other.box).toBe(true);
      }
    }
  });

  it("go from the shop over the table to the row", () => {
    expect(wayTo("hat")).toEqual(["shop", "prices", "hat"]);
    expect(wayTo("Leo")).toEqual(["shop", "orders", "Leo"]);
    expect(wayTo("orders")).toEqual(["shop", "orders"]);
    expect(wayTo("shop")).toEqual(["shop"]);
  });

  it("have the numbers of the scene", () => {
    const prices = ROWS.prices.map(({ says }) => Number(says));
    expect(prices.reduce((sum, one) => sum + one, 0)).toBe(160);
    expect(SUM).toBe(160 - Number(HAT.before) + Number(HAT.after));
    expect(looksFor("hat")).toBe(5);
    expect(ROWS.prices[4]).toEqual({ name: "hat", says: HAT.before });
    // Each order is for a thing that the shop has.
    expect(ROWS.orders.every(({ says }) => rowsOf("prices").some((row) => row === says))).toBe(
      true,
    );
  });
});

type Picture = Drawing<Tone>;
type FormName = "drawing" | "tall";
const FORMS: readonly FormName[] = ["drawing", "tall"];
const FORM_OF = { drawing: WIDE, tall: TALL } as const;
const atTime = (t: number) => scene.frame(t, {}).params as unknown as MarksParams;
const TRY = atTime(scene.duration - 0.1);
const at = (shot: string, form: FormName = "drawing"): Picture =>
  model({ ...TRY, shot: shotOf(shot) })[form];
/** The scene as it plays, in small steps. */
const EVERY = 0.05;
const PLAYED = Array.from({ length: Math.floor(scene.duration / EVERY) }, (_, i) => {
  const { params, caption } = scene.frame(i * EVERY, {});
  return { t: i * EVERY, caption, params: params as unknown as MarksParams };
});
/** All surfaces: the locks lie over the other parts. */
const surfacesOf = ({ surfaces, moving }: Picture) => [...surfaces, ...(moving?.surfaces ?? [])];
const noun = (box: Box) => (box === "shop" ? "the shop" : box);

/** All that a person can set in the last step. 0: nothing yet. */
const HANDS = [0, 1, 2].flatMap((ada) =>
  [0, 1, 2].flatMap((ben) => [0, ...BOXES.map((_, i) => i + 1)].map((box) => ({ ada, ben, box }))),
);
type Hands = (typeof HANDS)[number];
/** A test that goes through all of it. */
const forAllHands = (check: (set: Hands) => void) => () => {
  for (const set of HANDS) {
    check(set);
  }
};
const wishesOf = ({ ada, ben, box }: Hands) => {
  const wanted = BOXES[box - 1];
  return {
    ada: { box: "hat", work: WORKS[ada - 1] ?? "changes" } satisfies Wish,
    ben: wanted === undefined ? null : { box: wanted, work: WORKS[ben - 1] ?? "reads" },
  };
};

type Sides = ReturnType<typeof boxOf>;
const sidesOf = (corners: Area["corners"]): Sides => {
  const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  };
};
const middleOf = ({ left, right, top, bottom }: Sides) =>
  [(left + right) / 2, (top + bottom) / 2] as const;

/** Where the name of each box is: the heads of the shop and of the tables, and the rows. */
const placesOf = (picture: Picture) =>
  BOXES.map((box) => {
    const name = labelsOf(picture).find(({ key }) => key === `name ${box}`);
    const [[left, top], [right, bottom]] =
      name === undefined
        ? [
            [0, 0],
            [0, 0],
          ]
        : lettersOf(name);
    return { box, left, right, top, bottom };
  });
/** The name of the box at the height of a place. Side by side, the nearest name at the left counts. */
const boxAt = (picture: Picture, [x, y]: readonly [number, number]): Box | undefined =>
  placesOf(picture)
    .filter(({ left, top, bottom }) => left < x && Math.abs((top + bottom) / 2 - y) < 2.2)
    .toSorted((a, b) => b.left - a.left)[0]?.box;

/** What a person sees of Ada or Ben: the words in each box, a lock with its light, and a mark with its line. */
function seenOf(picture: Picture, person: Person): readonly string[] {
  const marks = picture.lines
    .filter(({ key, strength }) => key.startsWith(`mark ${person} `) && strength > 0.5)
    .map(({ points, tone }) => {
      const place = sidesOf(points);
      const inside = labelsOf(picture)
        .filter((text) => text.strength > 0.5 && !text.key.startsWith("name"))
        .filter((text) => {
          const [[left, top], [right, bottom]] = lettersOf(text);
          return isIn([left, top], place) && isIn([right, bottom], place);
        })
        .map(textIn);
      expect(tone).toBe(person);
      return `${boxAt(picture, middleOf(place))}: ${inside.join(" ")} (mark)`;
    });
  const locks = surfacesOf(picture)
    .filter(({ key, strength }) => key.startsWith(`lock ${person}`) && strength > 0.5)
    .map(({ key, light, tone }) => {
      const place = boxOf(picture, key);
      const words = labelsOf(picture)
        .filter((text) => /^(wants|has|waits) /.test(text.key) && text.strength > 0.5)
        .filter((text) => isIn(middleOf(sidesOf(lettersOf(text))), place))
        .map(textIn);
      expect(tone).toBe(person);
      const covered = rowsOf("prices")
        .concat(rowsOf("orders"))
        .filter((row) => {
          const box = boxOf(picture, `row ${row}`);
          const [, y] = middleOf(box);
          return (
            place.left > box.left && place.right < box.right + 0.01 && isIn([place.left, y], place)
          );
        });
      const first = boxAt(picture, [place.left, place.top + 3]);
      return `${first}: ${words.join(" ")} (${light === 1 ? "bright" : light === 0 ? "quiet" : "between"}) ${covered.length}`;
    });
  return [...marks, ...locks];
}

const ADA_IN = ["shop: Ada changes inside (mark)", "prices: Ada changes inside (mark)"];
const ADA_LOCK = "hat: Ada changes (bright) 1";
const ADA_HAS = [...ADA_IN, ADA_LOCK];
const BEN_IN = "shop: Ben reads inside (mark)";
const BEN_ALL = [BEN_IN, "prices: Ben reads all (bright) 6"];
const BEN_STOPS = [BEN_IN, "prices: Ben waits (quiet) 0"];
const BEN_CHANGES = ["shop: Ben changes inside (mark)", "prices: Ben changes inside (mark)"];
const ADA_READS = [
  "shop: Ada reads inside (mark)",
  "prices: Ada reads inside (mark)",
  "hat: Ada reads (bright) 1",
];

describe("the locks and the marks", () => {
  const SEEN: Readonly<Record<string, readonly (readonly string[])[]>> = {
    shop: [[], []],
    "Ada locks": [[ADA_LOCK], []],
    "Ben wants": [[ADA_LOCK], ["prices: Ben reads all? (quiet) 0"]],
    looks: [[ADA_LOCK], ["prices: Ben reads all? (quiet) 0"]],
    found: [[ADA_LOCK], ["prices: Ben waits (quiet) 0"]],
    out: [[], []],
    "with marks": [[], []],
    "Ada at the shop": [["shop: Ada changes? (quiet) 0"], []],
    "Ada at the table": [[...ADA_IN.slice(0, 1), "prices: Ada changes? (quiet) 0"], []],
    "Ada at the hat": [ADA_HAS, []],
    marks: [ADA_HAS, []],
    "Ben marks the shop": [ADA_HAS, [BEN_IN, "prices: Ben reads all? (quiet) 0"]],
    "Ben waits": [ADA_HAS, BEN_STOPS],
    name: [ADA_HAS, BEN_STOPS],
    "new price": [ADA_HAS, BEN_STOPS],
    "row first": [ADA_IN, BEN_STOPS],
    "marks last": [[], BEN_STOPS],
    "Ben has all": [[], BEN_ALL],
    "one lock": [[], BEN_ALL],
    "Ada comes again": [[...ADA_IN.slice(0, 1), "prices: Ada changes? (quiet) 0"], BEN_ALL],
    "Ada waits": [[...ADA_IN.slice(0, 1), "prices: Ada waits (quiet) 0"], BEN_ALL],
    "next day": [[], []],
    "next day, belt": [[], []],
    "Ada again": [ADA_HAS, []],
    "Ben, belt": [ADA_HAS, [...BEN_CHANGES.slice(0, 1), "prices: Ben changes? (quiet) 0"]],
    ask: [ADA_HAS, [...BEN_CHANGES.slice(0, 1), "prices: Ben changes? (quiet) 0"]],
    "other row": [ADA_HAS, [...BEN_CHANGES, "belt: Ben changes (bright) 1"]],
    "Ben out of the belt": [ADA_HAS, []],
    "Ben, hat": [ADA_HAS, []],
    "Ben at the hat": [ADA_HAS, [...BEN_CHANGES, "hat: Ben changes? (quiet) 1"]],
    "same row": [ADA_HAS, [...BEN_CHANGES, "hat: Ben waits (quiet) 1"]],
    "third day": [[], []],
    "third day, read": [[], []],
    "Ada reads": [ADA_READS, []],
    "Ben reads": [ADA_READS, BEN_ALL],
    "Ben out": [ADA_READS, []],
    "Ben out, change": [ADA_READS, []],
    "Ben comes again": [
      ADA_READS,
      [...BEN_CHANGES.slice(0, 1), "prices: Ben changes all? (quiet) 0"],
    ],
    "Ben changes": [ADA_READS, [...BEN_CHANGES.slice(0, 1), "prices: Ben waits (quiet) 0"]],
    "both read": [ADA_READS, [...BEN_CHANGES.slice(0, 1), "prices: Ben waits (quiet) 0"]],
    "two marks": [ADA_READS, [...BEN_CHANGES.slice(0, 1), "prices: Ben waits (quiet) 0"]],
    "last day": [[], []],
    "last day, hat": [[], []],
    try: [ADA_HAS, []],
  };

  it("are at their boxes in each shot, in both forms", () => {
    expect(Object.keys(SEEN)).toEqual([...FILM.names]);
    for (const [shot, seen] of Object.entries(SEEN)) {
      for (const form of FORMS) {
        const picture = at(shot, form);
        expect([shot, PEOPLE.map((person) => seenOf(picture, person))]).toEqual([shot, seen]);
      }
    }
  });

  it("agree with the rules: where a person waits, the other one has something in the way", () => {
    for (const shot of FILM.names) {
      const { Ada, Ben, marks } = FILM.at(shotOf(shot));
      if (marks === 0) {
        continue;
      }
      for (const [mine, other] of [
        [Ada, Ben],
        [Ben, Ada],
      ] as const) {
        if (mine.waits === 1 && mine.way > 0 && other.way >= wayTo(other.wish.box).length) {
          const stop = stopOf(mine.wish, other.wish);
          expect([shot, stop && wayTo(stop).length]).toEqual([shot, mine.way]);
        }
        if ([mine, other].every(({ wish, way }) => way > wayTo(wish.box).length)) {
          expect([shot, stopOf(mine.wish, other.wish)]).toEqual([shot, null]);
        }
      }
    }
  });

  it("go from the inside out", () => {
    const strengthsAt = (shot: number) => {
      const picture = model({ ...TRY, shot }).drawing;
      const of = (list: readonly { key: string; strength: number }[], key: string) =>
        list.find((one) => one.key === key)?.strength ?? 0;
      return [
        of(surfacesOf(picture), "lock Ada"),
        ...["prices", "shop"].map((box) => of(picture.lines, `mark Ada ${box}`)),
      ];
    };
    for (const [from, to] of [
      ["new price", "marks last"],
      ["same row", "third day"],
    ] as const) {
      for (let shot = shotOf(from); shot <= shotOf(to); shot += 0.02) {
        const [lock = 0, table = 0, shop = 0] = strengthsAt(shot);
        // A part goes only when all that is inside of it is gone.
        expect([shot, table === 1 || lock === 0]).toEqual([shot, true]);
        expect([shot, shop === 1 || table === 0]).toEqual([shot, true]);
      }
      expect(strengthsAt(shotOf(to))).toEqual([0, 0, 0]);
    }
  });

  it("stay at their place on each way out", () => {
    const outs = FILM.names.flatMap((name, i) =>
      PEOPLE.filter((person) => {
        const before = FILM.at(i - 1)[person];
        return before.way > 0 && FILM.at(i)[person].way < before.way;
      }).map((person) => ({ name, i, person })),
    );
    expect(outs.map(({ name, person }) => `${person}: ${name}`)).toEqual([
      "Ada: out",
      "Ben: out",
      "Ada: row first",
      "Ada: marks last",
      "Ada: next day",
      "Ben: next day",
      "Ben: Ben out of the belt",
      "Ada: third day",
      "Ben: third day",
      "Ben: Ben out",
      "Ada: last day",
      "Ben: last day",
    ]);
    for (const { i, person } of outs) {
      const start = model({ ...TRY, shot: i - 1 }).drawing;
      const key = `lock ${person}`;
      const marksIn = (picture: Picture) =>
        picture.lines.flatMap((one) => (one.key.startsWith(`mark ${person} `) ? [one.key] : []));
      for (let shot = i - 0.98; shot < i; shot += 0.02) {
        const picture = model({ ...TRY, shot }).drawing;
        const lock = surfacesOf(picture).find((one) => one.key === key);
        if (lock !== undefined) {
          const [now, before] = [picture, start].map((one) => boxOf(one, key));
          expect([shot, now?.left, now?.top]).toEqual([shot, before?.left, before?.top]);
        }
        // No new mark comes on the way out.
        const marks = marksIn(picture);
        expect([shot, marks]).toEqual([shot, marksIn(start).filter((one) => marks.includes(one))]);
      }
    }
  });

  it("come at once at their place as long as nobody leaves marks", () => {
    for (const [name, person] of [
      ["Ada locks", "Ada"],
      ["Ben wants", "Ben"],
    ] as const) {
      const [end, key] = [shotOf(name), `lock ${person}`];
      const place = boxOf(at(name), key);
      for (let shot = end - 0.98; shot < end; shot += 0.02) {
        const picture = model({ ...TRY, shot }).drawing;
        const isThere = surfacesOf(picture).some((one) => one.key === key);
        expect([shot, isThere ? boxOf(picture, key) : place]).toEqual([shot, place]);
        expect(
          picture.lines.filter((one) => one.key.startsWith("mark ")).map((one) => one.key),
        ).toEqual([]);
      }
    }
  });

  it("change the words and the place only bit by bit, so a new wish comes when the person is outside", () => {
    const STEP = 0.01;
    /** The words, and the place of each lock, of all that can be seen. */
    const seenAt = (picture: Picture) => ({
      words: new Map(
        labelsOf(picture)
          .filter(({ key }) => /^(wants|has|waits|mark work) /.test(key))
          .map((text) => [text.key, textIn(text)]),
      ),
      tops: new Map(
        PEOPLE.map((person) => `lock ${person}`)
          .filter((key) => surfacesOf(picture).some((one) => one.key === key))
          .map((key) => [key, boxOf(picture, key).top]),
      ),
    });
    for (const form of FORMS) {
      const most = FORM_OF[form].shop.height * 6 * STEP;
      let before = seenAt(at("shop", form));
      for (let shot = STEP; shot <= shotOf("try"); shot += STEP) {
        const now = seenAt(model({ ...TRY, shot })[form]);
        for (const [key, words] of now.words) {
          expect([shot, key, words]).toEqual([shot, key, before.words.get(key) ?? words]);
        }
        for (const [key, top] of now.tops) {
          const way = Math.abs(top - (before.tops.get(key) ?? top));
          expect([shot, key, way < most]).toEqual([shot, key, true]);
        }
        before = now;
      }
    }
  });

  it("say that a person waits only after the way in", () => {
    const starts = FILM.names.flatMap((name, i) =>
      PEOPLE.filter((person) => FILM.at(i)[person].waits > FILM.at(i - 1)[person].waits).map(
        (person) => [name, FILM.at(i)[person].way - FILM.at(i - 1)[person].way],
      ),
    );
    expect(starts).toEqual(
      ["found", "Ben waits", "Ada waits", "same row", "Ben changes"].map((name) => [name, 0]),
    );
  });

  it("come from the outside in: a lock on a row has both marks before it is bright", () => {
    for (const [from, to, person] of [
      ["with marks", "Ada at the hat", "Ada"],
      ["next day, belt", "Ada again", "Ada"],
      ["ask", "other row", "Ben"],
      ["third day, read", "Ada reads", "Ada"],
    ] as const) {
      for (let shot = shotOf(from); shot <= shotOf(to); shot += 0.02) {
        const picture = model({ ...TRY, shot }).drawing;
        const lock = surfacesOf(picture).find(({ key }) => key === `lock ${person}`);
        const marks = picture.lines.filter(
          ({ key, strength }) => key.startsWith(`mark ${person}`) && strength > 0.5,
        );
        expect([shot, (lock?.light ?? 0) < 0.5 || marks.length === 2]).toEqual([shot, true]);
      }
    }
  });
});

describe("the boxes", () => {
  it("have their names, and in each row what it says", () => {
    for (const shot of FILM.names) {
      for (const form of FORMS) {
        const picture = at(shot, form);
        const names = BOXES.map((box) => textOf(picture, `name ${box}`));
        expect(names).toEqual(BOXES.map(noun));
        const hat = shotOf(shot) >= shotOf("new price") ? HAT.after : HAT.before;
        for (const table of TABLES) {
          for (const { name, says } of ROWS[table]) {
            const shown = labelsOf(picture)
              .filter(({ key }) => key === `says ${name}` || key === `new ${name}`)
              .map(textIn);
            expect([shot, name, shown]).toEqual([shot, name, [name === "hat" ? hat : says]]);
          }
        }
      }
    }
  });

  it("are inside of the box around them, and none lies on another one", () => {
    for (const form of FORMS) {
      const picture = at("shop", form);
      const lineOf = (box: Box) =>
        sidesOf(picture.lines.find(({ key }) => key === `box ${box}`)?.points ?? [[0, 0]]);
      const holds = (outer: Sides, inner: Sides) =>
        isIn([inner.left, inner.top], outer) && isIn([inner.right, inner.bottom], outer);
      const [prices, orders] = TABLES.map(lineOf);
      for (const table of TABLES) {
        expect(holds(lineOf("shop"), lineOf(table))).toBe(true);
        for (const row of rowsOf(table)) {
          expect(holds(lineOf(table), boxOf(picture, `row ${row}`))).toBe(true);
        }
      }
      const apart =
        form === "drawing"
          ? (orders?.left ?? 0) - (prices?.right ?? 0)
          : (orders?.top ?? 0) - (prices?.bottom ?? 0);
      expect(apart).toBeGreaterThan(0.5);
      for (const { box, right, bottom } of placesOf(picture)) {
        const inside = box === "shop" || box === "prices" || box === "orders" ? lineOf(box) : null;
        expect(isIn([right, bottom], inside ?? boxOf(picture, `row ${box}`))).toBe(true);
      }
    }
  });

  it("have a line around the head that the scene talks about", () => {
    const framed: Readonly<Record<string, Box>> = {
      "Ben marks the shop": "shop",
      "Ben waits": "prices",
      name: "prices",
      "Ben changes": "prices",
      "two marks": "shop",
    };
    for (const shot of FILM.names) {
      for (const form of FORMS) {
        const picture = at(shot, form);
        const frames = picture.lines
          .filter(({ key }) => key.startsWith("frame"))
          .map(({ points }) => {
            const place = sidesOf(points);
            const inside = placesOf(picture).filter(
              ({ left, right, top, bottom }) =>
                isIn([left, top], place) && isIn([right, bottom], place),
            );
            // Both people have their place inside of the line.
            for (const text of labelsOf(picture).filter(({ key }) => /^mark work/.test(key))) {
              const [[left, top], [right]] = lettersOf(text);
              if (top > place.top && top < place.bottom) {
                expect(left > place.left && right < place.right).toBe(true);
              }
            }
            return inside.map(({ box }) => box).join(" ");
          });
        expect([shot, frames]).toEqual([shot, framed[shot] ? [framed[shot]] : []]);
      }
    }
  });
});

describe("the looks of Ben without marks", () => {
  const countsOf = (picture: Picture) =>
    labelsOf(picture)
      .filter(({ key, strength }) => key.startsWith("look ") && strength > 0.5)
      .map((text) => `${boxAt(picture, middleOf(sidesOf(lettersOf(text))))}: ${textIn(text)}`);

  it("are counted at the rows, until he finds the lock", () => {
    const all = ["shirt: look 1", "belt: look 2", "socks: look 3", "scarf: look 4", "hat: look 5"];
    for (const shot of FILM.names) {
      for (const form of FORMS) {
        const isThere = shot === "looks" || shot === "found";
        expect([shot, countsOf(at(shot, form))]).toEqual([shot, isThere ? all : []]);
      }
    }
  });

  it("go all at once: the line does not run back", () => {
    for (let shot = shotOf("found"); shot <= shotOf("with marks"); shot += 0.01) {
      const picture = model({ ...TRY, shot }).drawing;
      const line = picture.lines.find(({ key }) => key === "look");
      if (line !== undefined) {
        const row = boxOf(picture, "row hat");
        expect(sidesOf(line.points).top).toBeCloseTo(row.top, 0);
        expect(labelsOf(picture).filter(({ key }) => key.startsWith("look ")).length).toBe(5);
      }
    }
  });

  it("go down from row to row with a line", () => {
    for (let look = 1; look <= looksFor("hat"); look += 1) {
      // The film has a soft start, so the shot of a look is searched.
      const steps = Array.from({ length: 1001 }, (_, i) => shotOf("Ben wants") + i / 1000);
      const shot = steps.find((one) => FILM.at(one).looks >= look - 0.001) ?? 0;
      for (const form of FORMS) {
        const picture = model({ ...TRY, shot })[form];
        const line = picture.lines.find(({ key }) => key === "look");
        const row = boxOf(picture, `row ${rowsOf("prices")[look - 1]}`);
        expect(sidesOf(line?.points ?? [[0, 0]]).top).toBeCloseTo(row.top, 0);
        expect(countsOf(picture).length).toBe(look);
      }
    }
  });
});

describe("the picture of the person", () => {
  const wordsOn = ({ box, work }: Wish) =>
    `${work}${box === "shop" || box === "prices" || box === "orders" ? " all" : ""}`;

  it(
    "shows how far Ben can go",
    forAllHands((set) => {
      const { ada, ben } = wishesOf(set);
      const m = model({ ...TRY, ...set });
      for (const form of FORMS) {
        const seen = seenOf(m[form], "Ada");
        expect(seen).toEqual([
          `shop: Ada ${ada.work} inside (mark)`,
          `prices: Ada ${ada.work} inside (mark)`,
          `hat: Ada ${ada.work} (bright) 1`,
        ]);
        if (ben === null) {
          expect(seenOf(m[form], "Ben")).toEqual([]);
          continue;
        }
        // The boxes that Ben passes, one by one.
        const way = wayTo(ben.box);
        const waitsAt = way.findIndex((box, i) => {
          const mine: Lock = { all: i === way.length - 1, work: ben.work };
          const held = box === "hat" ? true : box === "shop" || box === "prices" ? false : null;
          return held !== null && !agree(mine, { all: held, work: ada.work });
        });
        const passed = way.slice(0, waitsAt < 0 ? way.length - 1 : waitsAt);
        const ben2 = seenOf(m[form], "Ben");
        expect(ben2.slice(0, passed.length)).toEqual(
          passed.map((box) => `${box}: Ben ${ben.work} inside (mark)`),
        );
        const locks = ben2.slice(passed.length);
        if (waitsAt >= 0) {
          const box = way[waitsAt];
          expect(locks).toEqual([`${box}: Ben waits (quiet) ${box === "hat" ? 1 : 0}`]);
        } else {
          expect(locks[0]?.startsWith(`${ben.box}: Ben ${wordsOn(ben)} (bright)`)).toBe(true);
          // The lock is on each row of the box, and on no other one.
          const covered = locks.map((one) => Number(one.split(" ").at(-1)));
          expect(covered.reduce((sum, one) => sum + one, 0)).toBe(rowsIn(ben.box).length);
        }
      }
    }),
  );

  it(
    "says if Ben waits, and why",
    forAllHands((set) => {
      const { ada, ben } = wishesOf(set);
      const { caption } = scene.frame(scene.duration - 0.1, set);
      if (ben === null) {
        expect(caption).toBe("What does Ben want? Click a box.");
      } else if (collide(ada, ben)) {
        expect(caption).toBe(
          ben.box === "hat" ? "Ben waits at the hat itself." : `Ben waits: Ada ${ada.work} inside.`,
        );
      } else if (rowsIn(ben.box).includes("hat")) {
        expect([ada.work, ben.work]).toEqual(["reads", "reads"]);
        expect(caption).toBe("Both only read, so nobody waits.");
      } else {
        const isPrice = rowsIn("prices").includes(ben.box);
        expect(caption).toBe(`Nobody waits: another ${isPrice ? "row" : "table"}.`);
      }
    }),
  );

  /** The one area at the middle of a place, and what a click there does. */
  const clickAt = (picture: Picture, place: Sides): Area | undefined => {
    const found = picture.areas.filter(({ corners }) => isIn(middleOf(place), sidesOf(corners)));
    expect(found.length).toBeLessThanOrEqual(1);
    return found[0];
  };

  it(
    "changes with a click on a box",
    forAllHands((set) => {
      const { ben } = wishesOf(set);
      for (const form of FORMS) {
        const picture = model({ ...TRY, ...set })[form];
        for (const [i, place] of placesOf(picture).entries()) {
          const area = clickAt(picture, place);
          const what =
            place.box === "shop"
              ? "the whole shop"
              : place.box === "prices" || place.box === "orders"
                ? `the whole table ${place.box}`
                : `the row ${place.box}`;
          expect([area?.label, area?.set, area?.pressed]).toEqual([
            `Ben wants ${what}`,
            { box: i + 1 },
            ben?.box === place.box,
          ]);
        }
      }
    }),
  );

  it(
    "changes with a click on a button",
    forAllHands((set) => {
      const works = { Ada: wishesOf(set).ada.work, Ben: WORKS[set.ben - 1] ?? "reads" };
      for (const form of FORMS) {
        const picture = model({ ...TRY, ...set })[form];
        const pills = picture.surfaces.filter(({ tone }) => tone === "button" || tone === "chosen");
        expect(pills.length).toBe(4);
        const seen = pills.map(({ key, tone }) => {
          const place = boxOf(picture, key);
          const area = clickAt(picture, place);
          const words = labelsOf(picture)
            .filter((text) => isIn(middleOf(sidesOf(lettersOf(text))), place))
            .map(textIn);
          // The name of the person is the nearest name at the left.
          const person = labelsOf(picture)
            .filter((one) => one.key.startsWith("own "))
            .filter((one) => lettersOf(one)[1][0] < place.left)
            .map(textIn)
            .at(-1);
          expect([area?.label, area?.pressed]).toEqual([
            `${person} ${words.join(" ")}`,
            // Pressed is what the person has set, and not what the step starts with.
            tone === "chosen" && (person === "Ada" ? set.ada : set.ben) > 0,
          ]);
          const next = wishesOf({ ...set, box: 1, ...area?.set });
          expect((person === "Ada" ? next.ada : next.ben)?.work).toBe(words.join(" "));
          return `${person} ${words.join(" ")}${tone === "chosen" ? " on" : ""}`;
        });
        expect(seen).toEqual(
          PEOPLE.flatMap((person) =>
            WORKS.map((work) => `${person} ${work}${works[person] === work ? " on" : ""}`),
          ),
        );
        const labels = picture.areas.map(({ label }) => label);
        expect(new Set(labels).size).toBe(labels.length);
        expect(picture.areas.every(({ tabStop }) => tabStop)).toBe(true);
      }
    }),
  );

  it("is there only in the last step, and the answers only at the question", () => {
    for (const shot of FILM.names) {
      for (const form of FORMS) {
        const picture = at(shot, form);
        const labels = picture.areas.map(({ label }) => label);
        const expected = shot === "ask" ? 2 : shot === "try" ? BOXES.length + 4 : 0;
        expect([shot, labels.length]).toEqual([shot, expected]);
        // A thin line below a name says that a click is possible.
        const below = picture.lines.filter(({ key }) => key.startsWith("mark name"));
        expect([shot, below.length]).toEqual([shot, shot === "try" ? BOXES.length : 0]);
      }
    }
  });
});

describe("the picture", () => {
  it("has one color for each person, and cream only for the sum", () => {
    expect([tones.Ada, tones.Ben, tones.answer]).toEqual(["sym-1", "sym-2", "sym-3"]);
    for (const shot of FILM.names) {
      for (const form of FORMS) {
        const picture = at(shot, form);
        const cream = labelsOf(picture).filter(({ parts }) =>
          parts.some(({ tone }) => tone === "answer"),
        );
        expect([shot, cream.map(textIn)]).toEqual([
          shot,
          shot === "Ben has all" ? ["All prices together: 165"] : [],
        ]);
        expect(
          [...surfacesOf(picture), ...picture.lines].some(({ tone }) => tone === "answer"),
        ).toBe(false);
      }
    }
  });

  it("has dark words on bright locks, and light words on quiet ones", () => {
    for (const { params: p } of PLAYED) {
      const picture = model(p).drawing;
      for (const person of PEOPLE) {
        const lock = surfacesOf(picture).find(({ key }) => key === `lock ${person}`);
        const words = labelsOf(picture).filter(
          ({ key, strength }) =>
            strength > 0.5 && ["wants", "has", "waits"].some((one) => key === `${one} ${person}`),
        );
        expect(words.length).toBeLessThanOrEqual(1);
        if (lock !== undefined && (lock.light === 0 || lock.light === 1)) {
          expect(
            words.every(({ parts }) => parts[0]?.tone === (lock.light ? "dark" : "text")),
          ).toBe(true);
        }
      }
    }
  });

  it("stands on a finished picture when a person goes to a step", () => {
    const shots = scene.steps.map(({ still }) => atTime(still).shot);
    expect(shots.every(Number.isInteger)).toBe(true);
  });

  it("has nothing that comes or goes at once, as it plays", () => {
    const LONG = 4;
    for (const form of FORMS) {
      const pictureAt = (place: number) => model(atTime(place * LONG))[form];
      expect(jumpsOf(pictureAt, (scene.duration - 0.01) / LONG, "lines too")).toEqual([]);
    }
  });

  it("never lets a box flash", () => {
    for (const form of FORMS) {
      const pictures = PLAYED.map(({ params: p }) => {
        const picture = model(p)[form];
        return { ...picture, surfaces: surfacesOf(picture) };
      });
      expect(flashesIn(pictures, 5)).toEqual([]);
    }
  });

  const expectInOrder = (p: MarksParams) => {
    const { drawing, tall } = model(p);
    expect(outsideOf(drawing, 800 / 9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
    for (const picture of [drawing, tall]) {
      expect(textsOnTexts(picture)).toEqual([]);
      expect(doubleKeys(picture)).toEqual([]);
      expect(notesOnPills(picture, ["answer", "Ada", "Ben"])).toEqual([]);
    }
  };

  it("stays inside of its edges, and no text lies on another one, as it plays", () => {
    for (const [i, { params: p }] of PLAYED.entries()) {
      if (i % 3 === 0) {
        expectInOrder(p);
      }
    }
  });

  it(
    "stays inside of its edges for each choice of the person",
    forAllHands((set) => {
      expectInOrder({ ...TRY, ...set });
    }),
  );

  it("has the notes, the sum and the buttons below the box of the shop", () => {
    for (const shot of FILM.names) {
      for (const form of FORMS) {
        const picture = at(shot, form);
        const shop = sidesOf(picture.lines.find(({ key }) => key === "box shop")?.points ?? []);
        const below = [
          ...labelsOf(picture)
            .filter(({ key }) => /^(note|sum|own)/.test(key))
            .map((text) => sidesOf(lettersOf(text))),
          ...picture.surfaces
            .filter(({ tone }) => tone === "button" || tone === "chosen")
            .map(({ key }) => boxOf(picture, key)),
        ];
        expect([shot, below.every(({ top }) => top > shop.bottom + 0.5)]).toEqual([shot, true]);
      }
    }
  });

  it("has the words of a lock and of a mark inside of it", () => {
    for (const shot of FILM.names) {
      for (const form of FORMS) {
        const picture = at(shot, form);
        for (const text of labelsOf(picture)) {
          const [, name, box] = /^mark (?:name|work) (Ada|Ben) (.*)$/.exec(text.key) ?? [];
          const [, person] = /^(?:wants|has|waits) (Ada|Ben)$/.exec(text.key) ?? [];
          const mark = picture.lines.find(({ key }) => key === `mark ${name} ${box}`);
          const place =
            person !== undefined ? boxOf(picture, `lock ${person}`) : mark && sidesOf(mark.points);
          if (place !== undefined) {
            const [[a, b], [c, d]] = lettersOf(text);
            const { left, right, top, bottom } = place;
            const free = Math.min(a - left, right - c, b - top, bottom - d);
            expect([shot, text.key, free > FORM_OF[form].line.mark]).toEqual([
              shot,
              text.key,
              true,
            ]);
          }
        }
      }
    }
  });

  test.prop([fc.constantFrom(...PLAYED)])("says the same words in both forms", ({ params: p }) => {
    // On a phone, a note has two lines, and the order of the texts is the same.
    const wordsIn = (picture: Picture) =>
      labelsOf(picture)
        .filter(({ strength }) => strength > 0.99)
        .map(textIn)
        .join(" ");
    expect(wordsIn(model(p).tall)).toBe(wordsIn(model(p).drawing));
  });
});

describe("the words", () => {
  const story: Readonly<Record<string, readonly (readonly [caption: string, shot: string])[]>> = {
    row: [
      ["A shop has two tables with rows.", "shop"],
      ["Ada locks the hat to change it.", "Ada locks"],
      ["Ben wants to add up all prices.", "Ben wants"],
      ["Is a row in the table locked?", "looks"],
      ["5 looks, and he finds Ada's lock.", "found"],
    ],
    marks: [
      ["So Ada leaves marks on her way in.", "Ada at the hat"],
      ["They say: I change a row in here.", "marks"],
      ["First, Ben marks the shop, too.", "Ben marks the shop"],
      ["At the table, Ada's mark stops him.", "Ben waits"],
      ["He did not look at a single row.", "name"],
    ],
    out: [
      ["Ada is done: the hat costs 35.", "new price"],
      ["First, her lock on the row goes.", "row first"],
      ["Then her marks, from inside out.", "marks last"],
      ["Now Ben gets one lock on all rows.", "one lock"],
      ["Now Ben's lock stops Ada.", "Ada waits"],
    ],
    two: [
      ["A new day: Ada changes the hat.", "Ada again"],
      ["Ben wants to change the belt.", "Ben, belt"],
      ["Does Ada's mark stop him?", "ask"],
      ["No. Two marks always fit.", "other row"],
      ["Each of them has another row.", "other row"],
      ["And if he wants the hat, like Ada?", "Ben, hat"],
      ["Then he waits at the hat itself.", "same row"],
    ],
    read: [
      ["What if Ada only reads the hat?", "Ada reads"],
      ["Then Ben can read all rows, too.", "Ben reads"],
      ["But to change all, he must wait.", "Ben changes"],
      ["On one box, two fit if both read.", "both read"],
      ["Two marks fit, even to change.", "two marks"],
    ],
    try: [["What does Ben want? Click a box.", "try"]],
  };

  it("tell the story, and each caption has its picture", () => {
    for (const { id } of scene.steps) {
      expect([id, captionsOf(scene, id)]).toEqual([id, story[id]?.map(([caption]) => caption)]);
    }
    const pairs = Object.values(story).flat();
    expect([...restsOf(scene)]).toEqual(pairs.map(([caption, shot]) => [caption, shotOf(shot)]));
  });

  it("answer the person", () => {
    const asks = PLAYED.filter(({ caption }) => caption === "Does Ada's mark stop him?");
    const t = (asks.at(-1)?.t ?? 0) + 1;
    expect([{}, { says: 1 }, { says: 2 }].map((set) => scene.frame(t, set).caption)).toEqual([
      "No. Two marks always fit.",
      "No. Two marks always fit.",
      "Right, no. Two marks always fit.",
    ]);
    // The picture never gives the answer before.
    for (const { params: p } of asks) {
      expect(seenOf(model(p).drawing, "Ben").join(" ")).not.toMatch(/bright|waits/);
    }
  });

  it("have each note at its caption", () => {
    const told = PLAYED.flatMap(({ caption, params: p }, i) => {
      const isAtRest = PLAYED[i + 1]?.params.shot === p.shot;
      const shown = Object.entries(FILM.at(p.shot).notes).flatMap(([id, k]) =>
        k === 1 ? [id] : [],
      );
      return isAtRest ? shown.map((id) => `${id}: ${caption}`) : [];
    });
    expect([...new Set(told)]).toEqual([
      "free: Ada locks the hat to change it.",
      "single: Ben wants to add up all prices.",
      "looks: 5 looks, and he finds Ada's lock.",
      "inside: They say: I change a row in here.",
      "first: First, Ben marks the shop, too.",
      "two: At the table, Ada's mark stops him.",
      "name: He did not look at a single row.",
      "order: First, her lock on the row goes.",
      "one: Now Ben gets one lock on all rows.",
      "both: Now Ben's lock stops Ada.",
      "rows: No. Two marks always fit.",
      "rows: Each of them has another row.",
      "same: Then he waits at the hat itself.",
      "readers: Then Ben can read all rows, too.",
      "rule: Two marks fit, even to change.",
    ]);
  });

  it("have notes that agree with the numbers", () => {
    const rows = ROWS.prices.length;
    expect(NOTES.single.join(" ")).toContain(`not ${rows} locks,`);
    expect(NOTES.looks.join(" ")).toContain(`all ${rows}.`);
    expect(wayTo("prices").length).toBe(2);
    expect(NOTES.two.join(" ")).toContain("Only 2 looks,");
  });

  it("say the rule that decides", () => {
    // On one box, two fit if both read, and two marks fit. In all other cases, one of them waits.
    const locks = WORKS.flatMap((work) => [true, false].map((all): Lock => ({ all, work })));
    for (const a of locks) {
      for (const b of locks) {
        const bothRead = [a, b].every(({ work }) => work === "reads");
        const bothAreMarks = [a, b].every(({ all }) => !all);
        expect(agree(a, b)).toBe(bothRead || bothAreMarks);
      }
    }
  });
});
