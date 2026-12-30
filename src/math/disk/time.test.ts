import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { expectClose } from "../../test/approx";
import { between } from "../../test/arbitraries";
import {
  blocksIn,
  DEVICES,
  type Device,
  jumping,
  reading,
  readsOf,
  timeFor,
  timeWords,
} from "./time";

const device: fc.Arbitrary<Device> = fc.record({
  name: fc.constant("some device"),
  jump: between(0.001, 10),
  block: between(0.001, 10),
});
const pieces = fc.array(fc.integer({ min: 1, max: 40 }), { minLength: 1, maxLength: 30 });

describe("the time to read", () => {
  it("is 6 ms for twenty blocks in one piece, and 82 ms for twenty pieces", () => {
    expectClose(timeFor([20], DEVICES.disk), 6);
    expectClose(
      timeFor(
        Array.from({ length: 20 }, () => 1),
        DEVICES.disk,
      ),
      82,
    );
  });

  test.prop([pieces, device])("is a jump for each piece and a little for each block", (all, d) => {
    const blocks = all.reduce((sum, own) => sum + own, 0);
    expect(blocksIn(all)).toBe(blocks);
    expectClose(jumping(all, d), all.length * d.jump);
    expectClose(reading(all, d), blocks * d.block);
    expectClose(timeFor(all, d), all.length * d.jump + blocks * d.block);
  });

  test.prop([pieces, device, fc.nat()])("one more cut costs one more jump", (all, d, some) => {
    const at = some % all.length;
    const own = all[at] ?? 0;
    if (own < 2) {
      return;
    }
    const cut = [...all.slice(0, at), 1, own - 1, ...all.slice(at + 1)];
    expectClose(timeFor(cut, d), timeFor(all, d) + d.jump);
  });

  test.prop([pieces, device])("goes jump, blocks, jump, blocks, with no wait between", (all, d) => {
    const reads = readsOf(all, d);
    expect(reads).toHaveLength(all.length);
    let before = 0;
    for (const [i, { from, to }] of reads.entries()) {
      expectClose(from - before, d.jump, 1e-6);
      expectClose(to - from, (all[i] ?? 0) * d.block, 1e-6);
      before = to;
    }
    expectClose(before, timeFor(all, d));
  });
});

describe("a time in words", () => {
  it.each([
    [82, "82 ms"],
    [6, "6 ms"],
    [4.1, "4.1 ms"],
    [0.1 + 0.2, "0.3 ms"],
    [0.09, "0.09 ms"],
    [0.0001, "0.0001 ms"],
    [0, "0 ms"],
    [720.4, "720 ms"],
    [800, "800 ms"],
    [999.7, "1 s"],
    [8000, "8 s"],
    [7920, "7.9 s"],
  ])("%f is %s", (time, words) => {
    expect(timeWords(time)).toBe(words);
  });

  test.prop([between(0.0001, 99_000)])("is never far from the time", (time) => {
    const [number = "", unit] = timeWords(time).split(" ");
    const read = Number(number) * (unit === "s" ? 1000 : 1);
    expect(Math.abs(read - time) / time).toBeLessThanOrEqual(0.0501);
  });
});
