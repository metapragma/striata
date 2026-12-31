/**
 * Checks that every scene must pass, whatever it explains. They run for each
 * scene folder, so a new scene gets them without a change here.
 */
import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { parseLink, sceneHref } from "../app/link";
import { CAPTION, edgesOf, typeset } from "../math/drawing";
import type { Overrides } from "../timeline/takeover";
import { bookOf } from "./books";
import { loadScene, manifest } from "./manifest";
import { chapterNumber } from "./path";
import { rangesOf, sourcesOf } from "./source";
import type { Frame, Scene, SceneControl } from "./types";

const NONE: Overrides = {};
/** The time between two moments that a test looks at. */
const EVERY = 0.25;

/** The time between two moments of the test for the time to read. */
const READING_STEP = 0.05;
/** A person reads the lines below a film at about this speed. */
const LETTERS_A_SECOND = 20;

/** A question of this length has one line on the start page of a computer, and two on a phone. */
const LONGEST_QUESTION = 72;

/** `ONLY_SCENES="a b"` names the scenes to look at, else all: see `scripts/scope.ts`. */
const only = import.meta.env.VITE_ONLY_SCENES?.split(" ").filter((id: string) => id !== "");
const listed = manifest.filter(({ id }) => only === undefined || only.includes(id));
const scenes: readonly Scene[] = await Promise.all(listed.map(loadScene));

/** The words and the controls of a scene at a moment, without the picture. */
type Moment = { readonly t: number } & Pick<Frame, "caption" | "formula" | "controls" | "question">;
const momentsOfScenes = new Map<string, readonly Moment[]>();

/**
 * The moments from the start to the end, if the person changes nothing. Most tests look at them,
 * and a picture takes time, so each scene calculates them one time.
 */
function momentsOf(scene: Scene): readonly Moment[] {
  const known = momentsOfScenes.get(scene.id);
  if (known !== undefined) {
    return known;
  }
  const length = Math.floor(scene.duration / EVERY) + 1;
  const moments = Array.from({ length }, (_, i): Moment => {
    const t = i * EVERY;
    const { caption, formula, controls, question } = scene.frame(t, NONE);
    return { t, caption, formula, controls, question };
  });
  momentsOfScenes.set(scene.id, moments);
  return moments;
}

/** A value that the person can set with a control. */
function settingOf(control: SceneControl): fc.Arbitrary<number> {
  switch (control.kind) {
    case "slider": {
      const { min, max, step } = control;
      return fc.nat(Math.floor((max - min) / step)).map((n) => min + n * step);
    }
    case "toggle":
      return fc.nat(1);
    case "choice":
      return fc.nat(control.options.length - 1);
    case "answer":
    case "direct":
      return fc.integer({ min: control.min, max: control.max });
  }
}

/** The person has used some of the controls. */
function overridesOf(scene: Scene): fc.Arbitrary<Overrides> {
  const settings = scene.controls.map((control) => [control.key, settingOf(control)] as const);
  return fc
    .record(Object.fromEntries(settings), { requiredKeys: [] })
    .map((values) => values as Overrides);
}

/** Half of the width of a wide picture. */
const RIGHT = 800 / 9;

type Control = Scene["controls"][number];

/** The values that a person can set with a click in the picture or with an answer. */
function valuesOf(control: Control): readonly number[] {
  return control.kind === "answer" || control.kind === "direct"
    ? Array.from({ length: control.max - control.min + 1 }, (_, i) => control.min + i)
    : [];
}

/** All ways to set these controls together. */
function allTogether(controls: readonly Control[]): readonly Overrides[] {
  return controls.reduce<readonly Overrides[]>(
    (all, control) =>
      all.flatMap((others) =>
        valuesOf(control).map((value) => ({ ...others, [control.key]: value })),
      ),
    [NONE],
  );
}

/** With more ways than this, the test tries each two controls together, and not all of them. */
const MANY_WAYS = 500;
/** With more ways than this for two controls, the test tries all values of each one alone. */
const TOO_MANY_WAYS = 150_000;

const waysOf = (controls: readonly Control[]): number =>
  controls.reduce((product, control) => product * valuesOf(control).length, 1);

/** The caption at the end of each step, for the values that the person can set there. */
function captionsAtEnds(scene: Scene): string[] {
  return scene.steps.flatMap(({ end }) => {
    const t = end - 0.001;
    const offered = scene.controls.filter(
      (control) =>
        valuesOf(control).length > 0 && scene.frame(t, NONE).controls.includes(control.key),
    );
    const sets =
      waysOf(offered) <= MANY_WAYS || offered.length === 1
        ? [offered]
        : offered.flatMap((one, i) => offered.slice(i + 1).map((other) => [one, other]));
    const values = sets.flatMap((set) =>
      waysOf(set) <= TOO_MANY_WAYS ? allTogether(set) : set.flatMap((one) => allTogether([one])),
    );
    return [NONE, ...values].map((overrides) => scene.frame(t, overrides).caption);
  });
}

/** With more answers than this, a test over the time takes only some of them. */
const MANY_ANSWERS = 50;

/** The captions after an answer to a question. They can say what the person chose. */
function captionsAfterAnswers(scene: Scene): string[] {
  const answers = scene.controls.filter(({ kind }) => kind === "answer");
  return answers.flatMap((control) => {
    const values = valuesOf(control);
    const every = Math.ceil(values.length / MANY_ANSWERS);
    const some = values.filter((_, i) => i % every === 0 || i === values.length - 1);
    return momentsOf(scene)
      .filter(({ controls }) => controls.includes(control.key))
      .flatMap(({ t }) => some.map((value) => scene.frame(t, { [control.key]: value }).caption));
  });
}

/** Words for a person: sentences, without the names of missing values. */
function isText({ caption, formula }: Pick<Frame, "caption" | "formula">): boolean {
  return (
    /^\S.*[.?!]$/s.test(caption) &&
    !/undefined|NaN|null|Infinity/.test(`${caption} ${formula ?? ""}`)
  );
}

describe("the scene folders", () => {
  it("have a listing and a scene each, so that no scene is missing in the list", () => {
    const files = new Set(Object.keys(import.meta.glob("./*/*")));
    const folders = new Set([...files].map((path) => path.slice(0, path.lastIndexOf("/") + 1)));
    const missing = [...folders]
      .flatMap((folder) => [`${folder}listing.ts`, `${folder}scene.ts`])
      .filter((path) => !files.has(path));
    expect(missing).toEqual([]);
    expect(manifest).toHaveLength(folders.size);
  });

  it("have each scene that ONLY_SCENES names, so that a wrong name does not check nothing", () => {
    const ids = manifest.map(({ id }) => id);
    expect((only ?? []).filter((id: string) => !ids.includes(id))).toEqual([]);
  });

  it("have different scene ids", () => {
    const ids = manifest.map(({ id }) => id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });
});

describe.each(listed.map((entry) => [entry.id, entry] as const))(
  "the listing of %s",
  (id, entry) => {
    it("asks the question of the scene in one short sentence", () => {
      expect(entry.question).toMatch(/^[A-Z][^.?!]*\?$/);
      expect(entry.question.length, "letters").toBeLessThanOrEqual(LONGEST_QUESTION);
    });

    it("names the length of the scene", () => {
      const seconds = Math.round(scenes.find((scene) => scene.id === id)?.duration ?? 0);
      expect(entry.seconds, `Write "seconds: ${seconds}" in the listing.ts of ${id}.`).toBe(
        seconds,
      );
    });

    it("has an id that works in a link", () => {
      expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      // The start page has a name in the address too.
      expect(parseLink(sceneHref(id)).sceneId).toBe(id);
    });

    it("names a chapter that the book has, so that the start page has a place for the scene", () => {
      const sources = sourcesOf(entry);
      const unknown = sources.filter(
        ({ book, chapter }) => bookOf(book).chapters[chapterNumber(chapter)] === undefined,
      );
      expect(unknown).toEqual([]);
      // Only a sample for authors has no book.
      expect(sources.length > 0).toBe(!id.startsWith("placeholder-"));
    });

    it("names other scenes to see first, by their ids", () => {
      expect(entry.first).not.toContain(id);
      expect(entry.first.filter((other) => !/^[a-z0-9-]+$/.test(other))).toEqual([]);
    });
  },
);

describe.each(scenes.map((scene) => [scene.id, scene] as const))("the scene %s", (_, scene) => {
  it("names the pages of each book from the first to the last", () => {
    for (const { book, pages } of scene.sources) {
      const numbers = rangesOf(pages).flat();
      expect(numbers, book).toEqual(numbers.toSorted((a, b) => a - b));
    }
  });

  it("has full sentences at each moment", () => {
    const wrong = momentsOf(scene).filter((moment) => !isText(moment));
    expect(wrong.map(({ t, caption }) => `${t} s: ${caption}`)).toEqual([]);
  });

  test.prop([fc.double({ min: 0, max: 1, noNaN: true }), overridesOf(scene)])(
    "has full sentences for each value of the person",
    (share, overrides) => {
      const frame = scene.frame(share * scene.duration, overrides);
      expect(isText(frame), `${frame.caption} | ${frame.formula}`).toBe(true);
    },
  );

  it("can do what the words ask, where a step button stops", () => {
    const direct = scene.controls.filter(({ kind }) => kind === "direct").map(({ key }) => key);
    const dead = scene.steps
      .map(({ still }) => scene.frame(still, NONE))
      .filter(({ caption }) => /\bclick\b/i.test(caption))
      .filter(({ controls }) => !controls.some((key) => direct.includes(key)));
    expect(dead.map(({ caption }) => caption)).toEqual([]);
  });

  it("offers a control where a step button stops in the last step, if a question does not come first", () => {
    const { start, still, end } = scene.steps.at(-1) ?? { start: 0, still: 0, end: 0 };
    const first = momentsOf(scene).find(
      ({ t, controls }) => t >= start && t < end && controls.length > 0,
    );
    const offers = [start, still].every((t) => scene.frame(t, NONE).controls.length > 0);
    expect(offers || first === undefined || first.question !== null).toBe(true);
  });

  it("has room for each caption in the picture", () => {
    const all = new Set([
      ...momentsOf(scene).map(({ caption }) => caption),
      ...captionsAtEnds(scene),
      ...captionsAfterAnswers(scene),
    ]);
    const captions = scene.stage.caption === "picture" ? [...all] : [];
    const cut = captions.filter(
      (caption) =>
        edgesOf(typeset("caption", CAPTION, caption, "text", "title", { anchor: "start" }))[1] >
        RIGHT,
    );
    expect(cut).toEqual([]);
  });

  it("gives a person the time to read each caption", () => {
    const seconds = new Map<string, number>();
    for (let t = 0; t < scene.duration; t += READING_STEP) {
      const { caption, change } = scene.frame(t, NONE);
      if (change.comes * change.goes > 0.5) {
        seconds.set(caption, (seconds.get(caption) ?? 0) + READING_STEP);
      }
    }
    const fast = [...seconds].filter(([caption, time]) => caption.length > LETTERS_A_SECOND * time);
    expect(fast).toEqual([]);
  });

  it("asks each question one time", () => {
    const asked = momentsOf(scene).map(({ question }) => question?.key ?? null);
    const starts = asked.filter((key, i) => key !== null && key !== asked[i - 1]);
    expect(new Set(starts).size).toBe(starts.length);
  });

  it("keeps an answer without a gap after its question", () => {
    // The page drops a value at a moment that does not offer its control. So an answer goes one
    // time, and the scene does not offer its control again after that.
    for (const { key } of scene.controls.filter(({ kind }) => kind === "answer")) {
      const offered = momentsOf(scene).filter(({ controls }) => controls.includes(key));
      const [first, last] = [offered[0]?.t ?? 0, offered.at(-1)?.t ?? 0];
      expect(offered, key).toHaveLength((last - first) / EVERY + 1);
      expect(offered[0]?.question?.key, "the control starts with the question").toBe(key);
      expect(offered.at(-1)?.question, "the answer stays after the question").toBeNull();
    }
  });

  it("offers each of its controls at some moment", () => {
    const offered = new Set(momentsOf(scene).flatMap(({ controls }) => controls));
    expect(scene.controls.map(({ key }) => key).filter((key) => !offered.has(key))).toEqual([]);
  });
});
