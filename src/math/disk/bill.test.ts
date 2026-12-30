import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { between } from "../../test/arbitraries";
import { edgesOf, wordsOf } from "../drawing";
import { type BillForm, type BillState, bill, count } from "./bill";
import { DEVICES, timeFor } from "./time";

const FORM: BillForm = { bar: 7, height: 8, radius: 1, sums: 16, name: 6, sum: 3, between: 5 };
const PLACE = { left: -80, y: 0, width: 160 };
const TONES = { name: "text", time: "text", jumps: "jump", blocks: "block" } as const;
const STATE: BillState = {
  name: "2 pieces",
  pieces: [3, 2],
  device: DEVICES.disk,
  scale: 10,
  elapsed: Number.POSITIVE_INFINITY,
  sorted: 0,
  light: { jumps: 1, blocks: 1 },
  strength: 1,
};
const wordsAfter = (elapsed: number) =>
  Object.fromEntries(
    bill("a", PLACE, FORM, { ...STATE, elapsed }, TONES)
      .labels.filter(({ strength }) => strength > 0)
      .map((label) => [label.key, wordsOf(label)]),
  );

describe("a bill", () => {
  it("says what the disk has done until now", () => {
    expect(wordsAfter(Number.POSITIVE_INFINITY)).toEqual({
      "a name": "2 pieces",
      "a time": "8.5 ms",
      "a jumps": "2 jumps: 8 ms",
      "a blocks": "5 blocks: 0.5 ms",
    });
    // In the second jump, after the 3 blocks of the first piece.
    expect(wordsAfter(6)).toEqual({
      "a name": "2 pieces",
      "a time": "6 ms",
      "a jumps": "1 jump: 4 ms",
      "a blocks": "3 blocks: 0.3 ms",
    });
    expect(wordsAfter(4.15)).toMatchObject({ "a blocks": "1 block: 0.1 ms" });
    expect(wordsAfter(3)).toEqual({ "a name": "2 pieces", "a time": "3 ms" });
    expect(wordsAfter(0)).toEqual({ "a name": "2 pieces" });
  });

  test.prop([
    fc.array(fc.integer({ min: 1, max: 30 }), { minLength: 1, maxLength: 9 }),
    between(0, 1.2),
  ])("has no text on another one", (pieces, part) => {
    const elapsed = part * timeFor(pieces, DEVICES.disk);
    const { labels } = bill("a", PLACE, FORM, { ...STATE, pieces, elapsed }, TONES);
    const [name, time, jumps, blocks] = labels;
    if (name !== undefined && time !== undefined && jumps !== undefined && blocks !== undefined) {
      expect(edgesOf(name)[1]).toBeLessThan(edgesOf(time)[0]);
      expect(edgesOf(jumps)[1]).toBeLessThan(edgesOf(blocks)[0]);
    }
    expect(labels).toHaveLength(4);
  });

  it("has no time beside its name if another part of the picture shows it", () => {
    const { labels } = bill("a", PLACE, FORM, STATE, { ...TONES, time: null });
    expect(labels.map(({ key }) => key)).toEqual(["a name", "a jumps", "a blocks"]);
  });

  it("counts in words", () => {
    expect([1, 2, 79_200].map((n) => count(n, "block"))).toEqual([
      "1 block",
      "2 blocks",
      "79,200 blocks",
    ]);
  });
});
