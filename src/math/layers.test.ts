import { describe, expect, it } from "vitest";
import { boxAt } from "./cards";
import { joined, lineAround } from "./layers";

const box = (key: string) => boxAt(key, [0, 0], [2, 1], 0.1, "a");
const line = lineAround("l", [1, 2], [4, 3], 0.5, "a", 0.7);

describe("layers", () => {
  it("lie on each other in their order", () => {
    const all = joined([
      { surfaces: [box("1"), box("2")] },
      {},
      { surfaces: [box("3")], lines: [line] },
    ]);
    expect(all.surfaces.map(({ key }) => key)).toEqual(["1", "2", "3"]);
    expect(all.lines).toEqual([line]);
    expect(all.labels).toEqual([]);
  });
});

describe("a line around a box", () => {
  it("goes over all four corners, and closes the first one", () => {
    expect(line.points).toEqual([
      [1, 2],
      [5, 2],
      [5, 5],
      [1, 5],
      [1, 2],
      [5, 2],
    ]);
    expect(line).toMatchObject({ key: "l", width: 0.5, tone: "a", strength: 0.7 });
  });

  it("goes along the round corners of the box, and closes", () => {
    const { points } = lineAround("l", [0, 0], [2, 1], 0.5, "a", 1, 0.1);
    const { outline } = box("l");
    expect(points.slice(0, outline.length)).toEqual(outline);
    expect(points.slice(outline.length)).toEqual(outline.slice(0, 2));
  });
});
