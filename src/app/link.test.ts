import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { parseLink, sceneHref, startHref } from "./link";

describe("parseLink", () => {
  it("reads the scene, the time, the step and the values that the person controls", () => {
    expect(parseLink("?scene=rotation&t=2.5&step=rotate&set.angle=1.25&set.reveal=0")).toEqual({
      sceneId: "rotation",
      t: 2.5,
      stepId: "rotate",
      overrides: { angle: 1.25, reveal: 0 },
    });
  });

  it("selects nothing for an empty address", () => {
    expect(parseLink("")).toEqual({ sceneId: null, t: null, stepId: null, overrides: {} });
  });

  it("ignores values that are not finite numbers", () => {
    const link = parseLink("?scene=&t=soon&step=&set.angle=NaN&set.reveal=Infinity&set.=1&set.x=");
    expect(link).toEqual({ sceneId: null, t: null, stepId: null, overrides: {} });
  });

  test.prop([fc.string()])("never throws, and gives only finite numbers", (search) => {
    const link = parseLink(search);
    expect(link.t === null || Number.isFinite(link.t)).toBe(true);
    for (const value of Object.values(link.overrides)) {
      expect(Number.isFinite(value)).toBe(true);
    }
  });

  const nothing = { t: null, stepId: null, overrides: {} };

  /** The form of a scene id: small letters and digits, with single lines between them. */
  const ids = fc.stringMatching(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/).filter((id) => id !== "scenes");

  test.prop([ids, fc.constantFrom("", "?", "?scene=other&t=3&step=go&set.angle=1")])(
    "a link of the app opens its scene at the start, also from an address with a moment",
    (id, search) => {
      expect(parseLink(search + sceneHref(id))).toEqual({ sceneId: id, ...nothing });
    },
  );

  it("the link to the start page wins over the scene in the long form", () => {
    expect(parseLink(`?scene=rotation&t=3${startHref}`)).toEqual({ sceneId: null, ...nothing });
  });
});
