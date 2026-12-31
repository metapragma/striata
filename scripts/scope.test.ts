import { describe, expect, it } from "vitest";
import {
  browserParts,
  everything,
  type Project,
  readProject,
  sceneIdsOf,
  scopeOf,
  unitParts,
} from "./scope.ts";

/** A small app with three scenes. Only `a` and `b` use `lines.ts`, and `b` uses it over `cards.ts`. */
const project: Project = new Map([
  ["e2e/a.spec.ts", []],
  ["e2e/engines.spec.ts", []],
  ["e2e/scenes.spec.ts", []],
  ["e2e/way.spec.ts", []],
  ["src/app/App.tsx", ["src/math/motion.ts"]],
  ["src/app/link.test.ts", []],
  ["src/math/cards.ts", ["src/math/lines.ts"]],
  ["src/math/lines.test.ts", ["src/math/lines.ts"]],
  ["src/math/lines.ts", []],
  ["src/math/motion.ts", []],
  ["src/scenes/a/listing.ts", []],
  ["src/scenes/a/math.test.ts", ["src/scenes/a/math.ts"]],
  ["src/scenes/a/math.ts", ["src/math/lines.ts"]],
  ["src/scenes/b/listing.ts", []],
  ["src/scenes/b/math.ts", ["src/math/cards.ts"]],
  ["src/scenes/c/listing.ts", []],
  ["src/scenes/every-scene.test.ts", []],
  ["src/scenes/research.test.ts", []],
]);
const all = everything(project);
const ALWAYS = "src/scenes/research.test.ts";

describe("the tests that a change needs", () => {
  it("are the tests of a scene after a change in its folder or in its browser test", () => {
    const own = { scenes: ["a"], tests: [ALWAYS] };
    expect(scopeOf(["src/scenes/a/view.tsx"], project)).toEqual(own);
    expect(scopeOf(["e2e/a.spec.ts"], project)).toEqual(own);
  });

  it("are the tests of each scene that uses a changed shared file, also over another file", () => {
    const lines = "src/math/lines.test.ts";
    expect(scopeOf(["src/math/lines.ts"], project)).toEqual({
      scenes: ["a", "b"],
      tests: [lines, ALWAYS],
    });
    expect(scopeOf(["src/math/cards.ts"], project)).toEqual({ scenes: ["b"], tests: [ALWAYS] });
    expect(scopeOf([lines], project)).toEqual({ scenes: [], tests: [lines, ALWAYS] });
  });

  it("are all tests after a change in the app, in the rules or in the tools", () => {
    expect(all.scenes).toEqual(["a", "b", "c"]);
    for (const file of [
      "src/app/App.tsx",
      "src/math/motion.ts",
      "src/scenes/define.ts",
      "src/scenes/every-scene.test.ts",
      "e2e/way.spec.ts",
      "package.json",
      ".github/workflows/ci.yml",
      "public/new.txt",
    ]) {
      expect(scopeOf(["src/scenes/a/math.ts", file], project), file).toEqual(all);
    }
  });

  it("are only the tests over all folders after a change of words", () => {
    const words = ["README.md", "research/x-1/README.md", ".claude/skills/y/SKILL.md"];
    expect(scopeOf(words, project)).toEqual({ scenes: [], tests: [ALWAYS] });
  });

  it("have no scene that is not there any more", () => {
    expect(scopeOf(["src/scenes/a/math.ts", "src/scenes/a/old.ts"], project).scenes).toEqual(["a"]);
    // Its folder is gone, so this is a change of the list of scenes, and all tests run.
    expect(scopeOf(["src/scenes/gone/listing.ts"], project)).toEqual(all);
  });
});

describe("the parts", () => {
  const filesOf = (parts: readonly { readonly files: string }[]) =>
    parts.flatMap(({ files }) => files.split(" "));

  it("have each scene one time, and each test", () => {
    const real = readProject();
    const scope = everything(real);
    const ids = sceneIdsOf(real);
    for (const parts of [unitParts(scope, 9), browserParts(scope, real, 9)]) {
      expect(parts).toHaveLength(Math.ceil(ids.length / 9));
      expect(parts.flatMap(({ scenes }) => scenes.split(" ")).toSorted()).toEqual(ids.toSorted());
    }
    const [unit, browser] = [filesOf(unitParts(scope, 9)), filesOf(browserParts(scope, real, 9))];
    const lost = [...real.keys()]
      .filter((file) => /\.(test|spec)\.ts$/.test(file))
      .filter((file) => ![...unit, ...browser].some((name) => file.startsWith(name)));
    expect(lost).toEqual([]);
  });

  it("have the tests of a scene in its part, and the tests of no scene in the first one", () => {
    expect(browserParts(all, project, 2)).toEqual([
      {
        part: 1,
        scenes: "a c",
        files: "e2e/scenes.spec.ts e2e/engines.spec.ts e2e/a.spec.ts e2e/way.spec.ts",
      },
      { part: 2, scenes: "b", files: "e2e/scenes.spec.ts e2e/engines.spec.ts" },
    ]);
    expect(unitParts(scopeOf(["src/math/cards.ts"], project), 2)).toEqual([
      {
        part: 1,
        scenes: "b",
        files: `src/scenes/every-scene.test.ts src/scenes/b/ ${ALWAYS}`,
      },
    ]);
  });

  it("are one part without a scene", () => {
    const none = scopeOf(["README.md"], project);
    expect(unitParts(none, 9).map(({ scenes }) => scenes)).toEqual([""]);
    expect(browserParts(none, project, 9).map(({ scenes }) => scenes)).toEqual([""]);
  });
});
