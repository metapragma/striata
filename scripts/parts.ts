/**
 * The jobs of a check on GitHub, for `.github/workflows/ci.yml`.
 *
 *   node scripts/parts.ts            all tests
 *   node scripts/parts.ts <commit>   the tests for the change since this commit
 *
 * Each line has the name of an output and its value: two lists of jobs as JSON, and the version of
 * Playwright, which names the image with its browsers.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  browserParts,
  changedSince,
  everything,
  readProject,
  scopeOf,
  unitParts,
  wordsFor,
} from "./scope.ts";

/** A job with this many scenes takes about five minutes. WebKit is slower, and it compares the pictures too. */
const SCENES_IN_A_JOB = { unit: 18, chromium: 18, webkit: 9 };

const [from] = process.argv.slice(2);
const project = readProject();
const scope =
  from === undefined ? everything(project) : scopeOf(changedSince(from, "HEAD"), project);
const browser = (["chromium", "webkit"] as const).flatMap((engine) =>
  browserParts(scope, project, SCENES_IN_A_JOB[engine]).map((part) => ({ engine, ...part })),
);

process.stderr.write(`${wordsFor(scope, project)}\n`);
process.stdout.write(`unit=${JSON.stringify(unitParts(scope, SCENES_IN_A_JOB.unit))}\n`);
process.stdout.write(`browser=${JSON.stringify(browser)}\n`);

const packageFile = path.resolve(import.meta.dirname, "..", "package.json");
const { devDependencies } = JSON.parse(readFileSync(packageFile, "utf8"));
process.stdout.write(`playwright=${devDependencies["@playwright/test"]}\n`);
