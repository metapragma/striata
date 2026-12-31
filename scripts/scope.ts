/**
 * Which tests a change needs. The tests of 50 scenes take a long time, and most changes are in
 * one scene. A scene imports only shared files and its own folder, so a change in one scene
 * cannot break another one. A change in a shared file checks each scene that imports it.
 * If this is not clear from the imports, all tests run. On `main`, all tests always run.
 */
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

/** Each file of the code by its path from the root, with the files that it imports. */
export type Project = ReadonlyMap<string, readonly string[]>;

export interface Scope {
  /** The ids of the scenes to check. */
  readonly scenes: readonly string[];
  /** The unit tests that belong to no scene. */
  readonly tests: readonly string[];
}

/** The tests that run in one job, or on one machine. */
export interface Part {
  readonly part: number;
  /** For the variable `ONLY_SCENES`: the rules for every scene then look only at these scenes. */
  readonly scenes: string;
  /** The names of the test files, or the folders. */
  readonly files: string;
}

const ROOT = path.resolve(import.meta.dirname, "..");
const FOLDERS = ["src", "e2e", "scripts"];

/** Words for people. No program reads them, only the test for the research files, and it always runs. */
const WORDS = /^(research|\.claude)\/|^[^/]+\.md$/;
/** The code that a scene can use alone. The other shared files are a part of the app, so all scenes use them. */
const SHARED = /^src\/(math|test)\//;
const UNIT_TEST = /\.test\.ts$/;
/** The unit tests that look at all scene folders. They always run. */
const OVER_SCENES = /^src\/scenes\/[^/]+\.test\.ts$/;
const RULES = "src/scenes/every-scene.test.ts";
const BROWSER_RULES = ["e2e/scenes.spec.ts", "e2e/engines.spec.ts"];

function importsIn(file: string, files: ReadonlySet<string>): string[] {
  const code = readFileSync(path.join(ROOT, file), "utf8");
  return [...code.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*"(\.[^"]+)"/g)].flatMap(([, name = ""]) => {
    const base = path.posix.join(path.posix.dirname(file), name);
    return ["", ".ts", ".tsx", "/index.ts"].map((end) => base + end).filter((it) => files.has(it));
  });
}

export function readProject(): Project {
  const files = new Set(
    FOLDERS.flatMap((folder) =>
      readdirSync(path.join(ROOT, folder), { recursive: true, encoding: "utf8" }).map((file) =>
        path.posix.join(folder, ...file.split(path.sep)),
      ),
    ),
  );
  const code = [...files].filter((file) => /\.tsx?$/.test(file)).toSorted();
  return new Map(code.map((file) => [file, importsIn(file, files)]));
}

export function sceneIdsOf(project: Project): readonly string[] {
  return [...project.keys()].flatMap((file) => {
    const id = /^src\/scenes\/([^/]+)\/listing\.ts$/.exec(file)?.[1];
    return id === undefined ? [] : [id];
  });
}

/** The scene that a file belongs to. */
function sceneOf(file: string, ids: readonly string[]): string | undefined {
  const [, folder, spec] = /^src\/scenes\/([^/]+)\/|^e2e\/([^/]+)\.spec\.ts$/.exec(file) ?? [];
  return ids.find((id) => id === folder || id === spec);
}

export function everything(project: Project): Scope {
  const scenes = sceneIdsOf(project);
  return {
    scenes,
    tests: [...project.keys()].filter(
      (file) => UNIT_TEST.test(file) && file !== RULES && sceneOf(file, scenes) === undefined,
    ),
  };
}

/** What to check after a change of these files. */
export function scopeOf(changed: readonly string[], project: Project): Scope {
  const all = everything(project);
  const scenes = new Set<string>();
  const tests = new Set(all.tests.filter((file) => OVER_SCENES.test(file)));
  const seen = new Set<string>();
  const next = changed.filter((file) => !WORDS.test(file));
  for (let file = next.pop(); file !== undefined; file = next.pop()) {
    if (seen.has(file)) {
      continue;
    }
    seen.add(file);
    const [scene, name] = [sceneOf(file, all.scenes), file];
    if (scene !== undefined) {
      scenes.add(scene);
    } else if (UNIT_TEST.test(file) && SHARED.test(file)) {
      tests.add(file);
    } else if (!SHARED.test(file)) {
      return all;
    }
    next.push(...[...project].filter(([, uses]) => uses.includes(name)).map(([user]) => user));
  }
  // A test that is not there any more cannot run.
  return {
    scenes: all.scenes.filter((id) => scenes.has(id)),
    tests: all.tests.filter((file) => tests.has(file)),
  };
}

/** The scenes in lists with at most `most` scenes. Without a scene, there is one empty list. */
function divided(scenes: readonly string[], most: number): readonly (readonly string[])[] {
  const count = Math.max(1, Math.ceil(scenes.length / most));
  return Array.from({ length: count }, (_, part) => scenes.filter((_, i) => i % count === part));
}

export function unitParts({ scenes, tests }: Scope, most: number): readonly Part[] {
  return divided(scenes, most).map((own, i) => ({
    part: i + 1,
    scenes: own.join(" "),
    files: [RULES, ...own.map((id) => `src/scenes/${id}/`), ...(i === 0 ? tests : [])].join(" "),
  }));
}

export function browserParts({ scenes }: Scope, project: Project, most: number): readonly Part[] {
  const ids = sceneIdsOf(project);
  const specs = [...project.keys()].filter((file) => /^e2e\/.*\.spec\.ts$/.test(file));
  /** The tests of the start page, of the fonts and of the way between the scenes. */
  const ofApp = specs.filter(
    (file) => !BROWSER_RULES.includes(file) && sceneOf(file, ids) === undefined,
  );
  return divided(scenes, most).map((own, i) => ({
    part: i + 1,
    scenes: own.join(" "),
    files: [
      ...BROWSER_RULES,
      ...specs.filter((file) => own.includes(sceneOf(file, ids) ?? "")),
      ...(i === 0 ? ofApp : []),
    ].join(" "),
  }));
}

/** The files that differ between a commit and another one, or the files on the disk. */
export function changedSince(from: string, to?: string): readonly string[] {
  const git = (...words: string[]) =>
    execFileSync("git", words, { cwd: ROOT, encoding: "utf8" }).split("\n").filter(Boolean);
  // With --no-renames, a file with a new name gives its old name too.
  return to === undefined
    ? [
        ...git("diff", "--name-only", "--no-renames", from),
        ...git("ls-files", "--others", "--exclude-standard"),
      ]
    : git("diff", "--name-only", "--no-renames", from, to);
}

/** For the person who reads the log. */
export function wordsFor({ scenes }: Scope, project: Project): string {
  const all = sceneIdsOf(project).length;
  return scenes.length === all
    ? `All ${all} scenes.`
    : `${scenes.length} of ${all} scenes: ${scenes.join(", ") || "none"}.`;
}
