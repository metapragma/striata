import { fc, test } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import { expectClose } from "../../test/approx";
import { between } from "../../test/arbitraries";
import type { Surface } from "../drawing";
import { type BarPlace, type BarState, timeBar } from "./bar";
import { DEVICES, jumping, readsOf, timeFor } from "./time";

const PLACE: BarPlace = { left: -80, y: 5, width: 160, height: 8, radius: 1 };
const TONES = { jumps: "jump", blocks: "block" } as const;
const state: fc.Arbitrary<BarState> = fc
  .record({
    pieces: fc.array(fc.integer({ min: 1, max: 60 }), { minLength: 1, maxLength: 12 }),
    device: fc.constantFrom(DEVICES.disk, DEVICES.ssd, DEVICES.memory),
    part: between(0.02, 1.5),
    space: between(1, 3),
    sorted: fc.oneof(fc.constantFrom(0, 1), between(0, 1)),
  })
  .map(({ pieces, device, part, space, sorted }) => ({
    pieces,
    device,
    elapsed: part * timeFor(pieces, device),
    scale: space * timeFor(pieces, device),
    sorted,
    light: { jumps: 1, blocks: 1 },
    strength: 1,
  }));
const bar = (own: BarState) => timeBar("a", PLACE, own, TONES);
/** The left end and the right end of a surface. */
const endsOf = ({ outline }: Surface<string>): readonly [number, number] => {
  const xs = outline.map(([x]) => x);
  return [Math.min(...xs), Math.max(...xs)];
};
const widthOf = (surface: Surface<string>): number => {
  const [from, to] = endsOf(surface);
  return to - from;
};
const blocksOf = (own: BarState) => bar(own).filter(({ tone }) => tone === "block");

describe("the bar of the time", () => {
  test.prop([state])("is as long as the time that is over", (own) => {
    const [jumps] = bar(own);
    expect(jumps?.tone).toBe("jump");
    const time = Math.min(own.elapsed, timeFor(own.pieces, own.device));
    expectClose(jumps === undefined ? 0 : widthOf(jumps), (time / own.scale) * PLACE.width, 1e-6);
  });

  test.prop([state])("shows the time of the blocks true to scale, also after the sort", (own) => {
    const all = { ...own, elapsed: Number.POSITIVE_INFINITY };
    const blocks = blocksOf(all).reduce((sum, surface) => sum + widthOf(surface), 0);
    const time = timeFor(own.pieces, own.device) - jumping(own.pieces, own.device);
    expectClose(blocks, (time / own.scale) * PLACE.width, 1e-6);
  });

  test.prop([state])("has the blocks where the device reads them", (own) => {
    const reads = readsOf(own.pieces, own.device).filter(({ from }) => from < own.elapsed);
    const blocks = blocksOf({ ...own, sorted: 0 });
    expect(blocks).toHaveLength(reads.length);
    for (const [i, surface] of blocks.entries()) {
      const at = (time: number) => PLACE.left + (time / own.scale) * PLACE.width;
      const { from, to } = reads[i] ?? { from: 0, to: 0 };
      const [start, end] = endsOf(surface);
      expectClose(start + 1000, at(from) + 1000);
      expectClose(end + 1000, at(Math.min(to, own.elapsed)) + 1000);
    }
  });

  test.prop([state])("has all blocks in one part at its end after the sort", (own) => {
    const all = { ...own, sorted: 1, elapsed: Number.POSITIVE_INFINITY };
    const [jumps, ...blocks] = bar(all);
    expect(blocks).toHaveLength(1);
    const [block] = blocks;
    if (jumps !== undefined && block !== undefined) {
      expectClose(endsOf(block)[1] + 1000, endsOf(jumps)[1] + 1000);
    }
  });
});
