import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing, Place } from "../../math/drawing";
import {
  boxOf,
  doubleKeys,
  isIn,
  jumpsOf,
  labelsOf,
  lettersOf,
  outsideOf,
  strengthOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { type CrashParams, model } from "./math";
import { SHOTS, shotOf } from "./math/film";
import { DISKS, type Disk, diskWith, EDGES, isWrong, resultOf, WRITES } from "./math/story";
import { scene } from "./scene";

const NOBODY: CrashParams = { shot: 0, reads: 0, way: 0, stop: 0 };
const LAST = SHOTS.length - 1;
const at = (shot: string, person: Partial<CrashParams> = {}) =>
  model({ ...NOBODY, ...person, shot: shotOf(shot) });
const both = ({ drawing, tall }: ReturnType<typeof model>) =>
  [
    [drawing, 800 / 9],
    [tall, 40],
  ] as const;

/** All orders of the three writes. */
const ORDERS = [
  ["file", "block", "map"],
  ["file", "map", "block"],
  ["block", "file", "map"],
  ["block", "map", "file"],
  ["map", "file", "block"],
  ["map", "block", "file"],
] as const;
const stopsOf = (order: (typeof ORDERS)[number]) =>
  [0, 1, 2, 3].map((n) => diskWith(...order.slice(0, n)));

/**
 * A disk with its real parts, and not only the list of its writes: the blocks of file 7,
 * the words in each block, and the blocks that the map calls free.
 */
function realDisk({ done }: Disk) {
  const words = new Map([
    [3, "Oslo to Kyiv"],
    [5, "visa, keys"],
  ]);
  const file = [3];
  const free = new Set([5]);
  for (const write of done) {
    if (write === "file") {
      file.push(5);
    } else if (write === "block") {
      words.set(5, "Kyiv to Lviv");
    } else {
      free.delete(5);
    }
  }
  return { reads: file.map((block) => words.get(block)), file, free };
}

/** What is wrong, from the parts of the disk. */
function faultsOf(disk: Disk): readonly string[] {
  const { reads, file, free } = realDisk(disk);
  return [
    ...(reads.includes("visa, keys") ? ["wrong words"] : []),
    ...(file.some((block) => free.has(block)) ? ["looks free"] : []),
    ...(!file.includes(5) && !free.has(5) ? ["lost"] : []),
  ];
}

describe("the eight disks", () => {
  it("have the faults that their parts have", () => {
    expect(DISKS).toHaveLength(8);
    expect(new Set(DISKS.map(({ id }) => id)).size).toBe(8);
    for (const disk of DISKS) {
      const faults = faultsOf(disk);
      const result = resultOf(disk);
      if (faults.length === 0) {
        const isNew = realDisk(disk).reads.includes("Kyiv to Lviv");
        expect(result, disk.id).toBe(isNew ? "new plan" : "old plan");
      } else {
        expect(result, disk.id).toBe(faults[0]);
      }
      expect(isWrong(disk)).toBe(faults.length > 0);
    }
  });

  it("have a wrong one in each order, and always at the last stop before the end", () => {
    for (const order of ORDERS) {
      const wrong = stopsOf(order).map(isWrong);
      expect(wrong[0]).toBe(false);
      expect(wrong[2], order.join()).toBe(true);
      expect(wrong[3]).toBe(false);
    }
  });

  it("only lose a block if and only if the file is last", () => {
    for (const order of ORDERS) {
      const isMild = stopsOf(order).every((disk) => !isWrong(disk) || resultOf(disk) === "lost");
      expect(isMild, order.join()).toBe(order[2] === "file");
    }
  });
});

/** What the picture itself says about a small disk: the parts that are written, and the words below. */
function read(picture: Drawing<string>, { id }: Disk) {
  const parts = WRITES.map((write) => ({
    write,
    isDone: strengthOf(picture, `${id} ${write}`) > 0,
    isEmpty: strengthOf(picture, `${id} ${write}-empty`) > 0,
  }));
  expect(parts.every(({ isDone, isEmpty }) => isDone !== isEmpty)).toBe(true);
  return {
    done: parts.filter(({ isDone }) => isDone).map(({ write }) => write),
    says: textOf(picture, `${id} says`),
  };
}
const middleOf = (picture: Drawing<string>, { id }: Disk): Place => {
  const key = (write: string) =>
    strengthOf(picture, `${id} ${write}`) > 0 ? `${id} ${write}` : `${id} ${write}-empty`;
  const [left, right] = [boxOf(picture, key("file")), boxOf(picture, key("map"))];
  return [(left.left + right.right) / 2, (left.top + left.bottom) / 2];
};

/** The parts of a disk that are bright. The map has no light: its plum is strong or weak. */
const brightParts = (picture: Drawing<string>, id: string) =>
  WRITES.filter((write) =>
    picture.surfaces.some(
      ({ key, light, strength }) =>
        key === `${id} ${write}` && (write === "map" ? strength : light) > 0.9,
    ),
  );

const WORDS = {
  lost: "block 5 lost",
  "looks free": "5 looks free",
  "wrong words": "wrong words",
} as const;

describe("the picture of the eight disks", () => {
  const pictures = SHOTS.slice(shotOf("eight")).flatMap((name) =>
    both(at(name)).map(([picture]) => [name, picture] as const),
  );

  it("has each disk one time, with the parts that are written", () => {
    for (const [name, picture] of pictures) {
      const seen = DISKS.map((disk) => read(picture, disk).done.join());
      expect(new Set(seen).size, name).toBe(8);
      expect(seen).toEqual(DISKS.map(({ done }) => done.join()));
    }
  });

  it("says below each disk what is wrong there", () => {
    for (const [picture] of both(at("which"))) {
      for (const disk of DISKS) {
        const [fault] = faultsOf(disk) as readonly (keyof typeof WORDS)[];
        const fine = realDisk(disk).reads.length === 2 ? "new plan" : "old plan";
        expect(read(picture, disk).says).toBe(fault === undefined ? fine : WORDS[fault]);
      }
    }
  });

  it("has a line from each disk to each disk with one more write, and no other line", () => {
    for (const [picture] of both(at("which"))) {
      const middles = DISKS.map((disk) => ({ disk, middle: middleOf(picture, disk) }));
      const nearest = (place: Place, side: readonly Disk[]): Disk | undefined =>
        middles
          .filter(({ disk }) => side.includes(disk))
          .toSorted(
            (a, b) =>
              Math.hypot(a.middle[0] - place[0], a.middle[1] - place[1]) -
              Math.hypot(b.middle[0] - place[0], b.middle[1] - place[1]),
          )[0]?.disk;
      const lines = picture.lines.map(({ points }) => {
        const [start, end] = [points[0], points.at(-1)];
        expect(start !== undefined && end !== undefined).toBe(true);
        return [nearest(start ?? [0, 0], DISKS), nearest(end ?? [0, 0], DISKS)] as const;
      });
      expect(lines).toHaveLength(12);
      for (const [from, to] of lines) {
        const added = to?.done.filter((write) => from?.done.includes(write) === false);
        expect(added).toHaveLength(1);
        expect(to?.done).toHaveLength((from?.done.length ?? 9) + 1);
      }
      expect(new Set(lines.map(([from, to]) => `${from?.id} ${to?.id}`)).size).toBe(12);
    }
  });

  it("gives all lines of one write the same direction and the same color", () => {
    for (const [picture] of both(at("which"))) {
      const looks = WRITES.map((write) => {
        const same = EDGES.filter((edge) => edge.write === write).map(({ key }) => {
          const line = picture.lines.find((one) => one.key === `edge ${key}`);
          const [start, end] = [line?.points[0] ?? [0, 0], line?.points[1] ?? [0, 0]];
          const way = [end[0] - start[0], end[1] - start[1]].map((step) => step.toFixed(3));
          return `${way.join()} ${JSON.stringify(line?.tone)}`;
        });
        expect(same).toHaveLength(4);
        expect(new Set(same).size).toBe(1);
        return same[0];
      });
      expect(new Set(looks).size).toBe(3);
    }
  });

  it("gives a line the color of the part that it writes", () => {
    const { drawing } = at("which");
    for (const { key, write } of EDGES) {
      const line = drawing.lines.find((one) => one.key === `edge ${key}`)?.tone;
      const part = drawing.surfaces.find((one) => one.key === `${write} ${write}`)?.tone;
      const from = typeof line === "string" ? line : line?.from;
      // Plum is never a thin line.
      expect(from).toBe(write === "map" ? "muted" : part);
    }
  });

  it("has only the disks bright that the words are about", () => {
    const about: Readonly<Record<string, (disk: Disk) => boolean>> = {
      fine: (disk) => faultsOf(disk).length === 0 && disk.done.length < 3,
      lost: (disk) => faultsOf(disk).includes("lost"),
      "looks free": (disk) => faultsOf(disk).join() === "looks free",
      "wrong words": (disk) => faultsOf(disk).includes("wrong words"),
      "last stop": (disk) => ORDERS.some((order) => stopsOf(order)[2]?.id === disk.id),
      best: ({ id }) => ORDERS.some((order) => order[2] === "file" && stopsOf(order)[2]?.id === id),
    };
    for (const [name, isMeant] of Object.entries(about)) {
      for (const [picture] of both(at(name))) {
        const bright = DISKS.filter(({ id }) =>
          labelsOf(picture).some(({ key, strength }) => key === `${id} says` && strength > 0.99),
        );
        expect(bright, name).toEqual(DISKS.filter(isMeant));
        for (const disk of DISKS) {
          expect(brightParts(picture, disk.id), name).toEqual(isMeant(disk) ? disk.done : []);
        }
      }
    }
  });

  it("puts all disks with the same number of writes into one column, or into one row on a phone", () => {
    const { drawing, tall } = at("which");
    for (const [picture, axis] of [
      [drawing, 0],
      [tall, 1],
    ] as const) {
      const places = DISKS.map((disk) => [disk.done.length, middleOf(picture, disk)[axis]]);
      const steps = [0, 1, 2, 3].map((n) => {
        const same = places.filter(([writes]) => writes === n).map(([, place]) => place ?? 0);
        expect(Math.max(...same) - Math.min(...same)).toBeLessThan(1e-9);
        return same[0] ?? 0;
      });
      expect(steps.toSorted((a, b) => a - b)).toEqual(steps);
    }
  });

  it("has cream only for the lines of the orders with the file last", () => {
    const mild = ORDERS.filter((order) => order[2] === "file").flatMap((order) => {
      const stops = stopsOf(order);
      return order.map((write, i) => `edge ${stops[i]?.id} > ${write}`);
    });
    for (const name of SHOTS) {
      for (const [picture] of both(at(name))) {
        const cream = picture.lines
          .filter(({ tone }) => typeof tone !== "string" && tone.to === "answer" && tone.k > 0.5)
          .map(({ key }) => key);
        const isBest = ["best", "file last", "log"].includes(name);
        expect(cream.toSorted(), name).toEqual(isBest ? [...new Set(mild)].toSorted() : []);
        const words = labelsOf(picture).flatMap(({ parts }) => parts.map(({ tone }) => tone));
        expect(words).not.toContain("answer");
      }
    }
  });

  it("shows no line over a disk or over its words", () => {
    for (const [picture] of both(at("which"))) {
      const boxes = [
        ...picture.surfaces.map(({ key }) => boxOf(picture, key)),
        ...picture.labels.map(lettersOf).map(([[left, top], [right, bottom]]) => {
          return { left, top, right, bottom };
        }),
      ];
      for (const { key, points } of picture.lines) {
        const [[x, y], [toX, toY]] = points as [Place, Place];
        const way = Array.from({ length: 101 }, (_, i): Place => {
          const k = i / 100;
          return [x + (toX - x) * k, y + (toY - y) * k];
        });
        expect(
          way.filter((place) => boxes.some((box) => isIn(place, box))),
          key,
        ).toEqual([]);
      }
    }
  });
});

describe("the large disk", () => {
  /** The three parts that change, as they stand in the picture. */
  const parts = (picture: Drawing<string>, first: string) =>
    WRITES.map((write) => textOf(picture, `${first} ${write}-value`));

  it("has the old parts, and the new ones wait in the memory", () => {
    for (const [picture] of both(at("three"))) {
      expect(parts(picture, "file")).toEqual(["3", "visa, keys", "5 free"]);
      expect(parts(picture, "waiting")).toEqual(["3, 5", "Kyiv to Lviv", "5 taken"]);
      expect(textOf(picture, "full-value")).toBe("Oslo to Kyiv");
    }
  });

  it("has only the new list of the file after the crash, and the memory is lost", () => {
    for (const [picture] of both(at("crash"))) {
      expect(parts(picture, "file")).toEqual(["3, 5", "visa, keys", "5 free"]);
      expect(parts(picture, "waiting")).toEqual([undefined, undefined, undefined]);
      expect(textOf(picture, "memory title")).toBeUndefined();
      expect(strengthOf(picture, "memory")).toBe(0);
    }
  });

  it("has only the parts bright that the words are about", () => {
    const about: Readonly<Record<string, readonly string[]>> = {
      plan: ["file", "full"],
      "free block": ["block", "map"],
      three: [],
      "file down": ["file"],
      points: ["file", "block"],
      crash: ["file"],
      reads: ["file", "block", "full"],
      "map says": ["map"],
    };
    for (const [name, meant] of Object.entries(about)) {
      for (const [picture] of both(at(name))) {
        const full = picture.surfaces.some(({ key, light }) => key === "full" && light > 0.9);
        const bright = [...brightParts(picture, "file"), ...(full ? ["full"] : [])];
        expect(bright, name).toEqual(meant);
      }
    }
  });

  it("does not light up a part that is not written, on its way to a small disk", () => {
    for (let i = 0; i <= 40; i++) {
      for (const [picture] of both(model({ ...NOBODY, shot: shotOf("map says") + i / 40 }))) {
        const block = picture.surfaces.find(({ key }) => key === "file block");
        expect((block?.light ?? 0) * (block?.strength ?? 0)).toBeLessThan(0.1);
      }
    }
  });

  it("has a line from the file to each block in its list", () => {
    for (const name of SHOTS.slice(0, shotOf("one disk"))) {
      for (const [picture] of both(at(name))) {
        const list = (textOf(picture, "file file-value") ?? "").split(", ");
        const file = boxOf(picture, "file file");
        const ends = picture.lines.map(({ points }) => {
          const [start, end] = [points[0] ?? [0, 0], points.at(-1) ?? [0, 0]];
          expect(start[0]).toBeCloseTo(file.right);
          const block = [
            ["3", boxOf(picture, "full")],
            ["5", strengthOf(picture, "file block") > 0 ? boxOf(picture, "file block") : null],
          ].find(([, box]) => {
            const place = box as ReturnType<typeof boxOf> | null;
            return place !== null && place.top < end[1] && end[1] < place.bottom;
          });
          return block?.[0];
        });
        // The line comes in the shot after the list has arrived.
        expect(ends).toEqual(name === "file down" ? ["3"] : list);
      }
    }
  });
});

const params: fc.Arbitrary<CrashParams> = fc.record({
  // Each shot, and moments between two shots.
  shot: fc.integer({ min: 0, max: LAST * 20 }).map((n) => n / 20),
  reads: fc.nat(3),
  way: fc.nat(4),
  stop: fc.nat(8),
});

describe("the picture in motion", () => {
  test.prop([params])("has all of its parts inside, and each part one time", (p) => {
    for (const [picture, right] of both(model(p))) {
      expect(outsideOf(picture, right), `${p.shot}`).toEqual([]);
      expect(doubleKeys(picture)).toEqual([]);
      expect(textsOnTexts(picture), `${p.shot}`).toEqual([]);
    }
  });

  it("has all words of a tile in the tile", () => {
    for (const name of SHOTS.slice(0, shotOf("one disk"))) {
      for (const [picture] of both(at(name))) {
        for (const label of picture.labels) {
          const key = label.key.replace(/-(name|value)$/, "");
          if (key !== label.key) {
            const box = boxOf(picture, key);
            const [[left, top], [right, bottom]] = lettersOf(label);
            expect(left, label.key).toBeGreaterThan(box.left + 1);
            expect(right, label.key).toBeLessThan(box.right - 1);
            expect([box.top < top, bottom < box.bottom]).toEqual([true, true]);
          }
        }
      }
    }
  });

  it("has no part that comes or goes at once", () => {
    for (const form of ["drawing", "tall"] as const) {
      const jumps = jumpsOf((shot) => model({ ...NOBODY, shot })[form], LAST, "lines too");
      // The list on its way starts on its copy in the memory and ends on the list of the disk.
      // An empty place and the ground of the map come below a tile, and a line gets its last
      // dot when it arrives. Nobody sees a jump there.
      const hidden = /file on its way|file file-value|-empty |-ground |^dot .* end /;
      expect(jumps.filter((jump) => !hidden.test(jump))).toEqual([]);
    }
  });
});

describe("the notes", () => {
  it("do not change their place while a person sees them", () => {
    for (const form of ["drawing", "tall"] as const) {
      const notesAt = (shot: number) =>
        new Map(
          labelsOf(model({ ...NOBODY, shot })[form])
            .filter(({ key }) => key.startsWith("note "))
            .map(({ key, at: [x, y] }) => [key, [x, y] as const]),
        );
      const seen = new Set<string>();
      for (let i = 0; i < LAST * 20; i++) {
        const [now, next] = [notesAt(i / 20), notesAt((i + 1) / 20)];
        for (const [key, [x, y]] of now) {
          seen.add(key);
          const [toX, toY] = next.get(key) ?? [x, y];
          expect(Math.hypot(toX - x, toY - y), `${key} at ${i / 20}`).toBeLessThan(1);
        }
      }
      expect(seen.size).toBeGreaterThan(10);
    }
  });
});

describe("the areas for a click", () => {
  it("lie on the disks, and each one stops there", () => {
    for (const [picture] of both(at("try"))) {
      expect(picture.areas).toHaveLength(8);
      picture.areas.forEach((area, i) => {
        const disk = DISKS[i] as Disk;
        const [x, y] = middleOf(picture, disk);
        const [a, , c] = area.corners;
        expect(((a?.[0] ?? 0) + (c?.[0] ?? 0)) / 2).toBeCloseTo(x);
        expect(((a?.[1] ?? 0) + (c?.[1] ?? 0)) / 2).toBeCloseTo(y);
        expect(model({ ...NOBODY, ...area.set, shot: LAST }).stop?.id).toBe(disk.id);
      });
    }
  });

  it("are there only at the end, and the chosen one is marked as pressed", () => {
    const withAreas = SHOTS.filter((name) => at(name).drawing.areas.length > 0);
    expect(withAreas).toEqual(["try"]);
    for (let stop = 0; stop <= 8; stop++) {
      const pressed = at("try", { stop }).drawing.areas.map((area) => area.pressed);
      expect(pressed).toEqual(DISKS.map((_, i) => i + 1 === stop));
    }
  });

  it("make the lines of all orders through this disk bright", () => {
    DISKS.forEach((disk, i) => {
      const { drawing } = at("try", { stop: i + 1 });
      const through = ORDERS.filter((order) => stopsOf(order).some(({ id }) => id === disk.id));
      const expected = through.flatMap((order) =>
        order.map((write, n) => `edge ${stopsOf(order)[n]?.id} > ${write}`),
      );
      const bright = drawing.lines.filter(({ strength }) => strength > 0.9).map(({ key }) => key);
      expect(bright.toSorted()).toEqual([...new Set(expected)].toSorted());
      for (const one of DISKS) {
        expect(brightParts(drawing, one.id)).toEqual(one.id === disk.id ? disk.done : []);
      }
    });
  });
});

describe("the captions", () => {
  const captionOf = (stop: number) => scene.frame(scene.duration, { stop }).caption;

  it("say at the end what is wrong on the disk", () => {
    const words = {
      lost: /Block 5 is lost/,
      "looks free": /looks free/,
      "wrong words": /words of another file/,
    } as const;
    expect(captionOf(0)).toMatch(/^Click/);
    DISKS.forEach((disk, i) => {
      const [fault] = faultsOf(disk) as readonly (keyof typeof words)[];
      const isNew = realDisk(disk).reads.length === 2;
      const right = fault === undefined ? (isNew ? /new plan/ : /old plan/) : words[fault];
      expect(captionOf(i + 1), disk.id).toMatch(right);
    });
  });

  it("have a note at the end about what a check of the disk can do", () => {
    const repairs = {
      lost: /can free it again/,
      "looks free": /can repair the map/,
      "wrong words": /repairs only that|finds nothing/,
    } as const;
    // The three disks without a fault, by the number of their writes.
    const fine: Readonly<Record<number, RegExp>> = {
      0: /Nothing is written/,
      1: /5 is free. That is right/,
      3: /Nothing is left/,
    };
    DISKS.forEach((disk, i) => {
      const [fault] = faultsOf(disk) as readonly (keyof typeof repairs)[];
      for (const [picture] of both(at("try", { stop: i + 1 }))) {
        const note = textOf(picture, "check") ?? "";
        // A check compares only the file and the map. It does not see the words of a block.
        const right = fault === undefined ? fine[disk.done.length] : repairs[fault];
        expect(right, disk.id).toBeDefined();
        expect(note, disk.id).toMatch(right ?? "");
        if (fault === "wrong words") {
          expect(/looks free/.test(note), disk.id).toBe(faultsOf(disk).includes("looks free"));
        }
      }
    });
  });

  it("answer what the person chose", () => {
    const replyTo = (key: string, overrides: Record<string, number>): string => {
      const asked = Array.from({ length: Math.ceil(scene.duration * 4) }, (_, i) => i / 4)
        .map((t) => scene.frame(t, {}).question)
        .find((question) => question?.key === key);
      return scene.frame(asked?.resumeAt ?? 0, overrides).caption;
    };
    expect([1, 2, 3].map((reads) => /^Right/.test(replyTo("reads", { reads })))).toEqual([
      false,
      false,
      true,
    ]);
    expect(replyTo("reads", {})).toContain("visa, keys");
    // The stop that the answer names is wrong in each order that starts with this write.
    WRITES.forEach((write, i) => {
      const reply = replyTo("way", { way: i + 1 });
      const stop = /one write/.test(reply) ? 1 : /two writes/.test(reply) ? 2 : 0;
      for (const order of ORDERS.filter(([first]) => first === write)) {
        expect(faultsOf(stopsOf(order)[stop] as Disk), reply).not.toEqual([]);
      }
    });
    expect(replyTo("way", { way: 4 })).toMatch(/^Right/);
    expect(replyTo("way", {})).toMatch(/none/);
  });
});
