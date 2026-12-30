import { fc, test } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import { inOrder } from "./manifest";
import type { SceneListing } from "./types";

/** Few places, so that many scenes have the same one. */
const listings: fc.Arbitrary<SceneListing[]> = fc.uniqueArray(
  fc.record({
    id: fc.string(),
    title: fc.string(),
    question: fc.string(),
    source: fc.constant(null),
    first: fc.constant([]),
    place: fc.integer({ min: 0, max: 3 }),
    seconds: fc.nat(),
  }),
  { selector: ({ id }) => id },
);

describe("the order of the scene list", () => {
  test.prop([
    listings.chain((all) =>
      fc.tuple(
        fc.constant(all),
        fc.shuffledSubarray(all, { minLength: all.length, maxLength: all.length }),
      ),
    ),
  ])("goes up, and does not depend on the order of the folders", ([all, mixed]) => {
    const sorted = all.toSorted(inOrder);
    expect(mixed.toSorted(inOrder)).toEqual(sorted);
    const places = sorted.map(({ place }) => place);
    expect(places).toEqual(places.toSorted((a, b) => a - b));
  });
});
