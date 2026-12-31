/**
 * `pnpm check`: the format, the types, and the tests that the change of this branch needs.
 * `pnpm check --all`: the same with all tests.
 */
import { execFileSync, spawnSync } from "node:child_process";
import {
  browserParts,
  changedSince,
  everything,
  type Part,
  readProject,
  scopeOf,
  unitParts,
  wordsFor,
} from "./scope.ts";

function run(words: readonly string[], scenes?: string): void {
  process.stderr.write(`\n> ${words.join(" ")}\n`);
  const env = scenes === undefined ? process.env : { ...process.env, ONLY_SCENES: scenes };
  const { status } = spawnSync("pnpm", ["exec", ...words], { stdio: "inherit", env });
  if (status !== 0) {
    process.exit(status ?? 1);
  }
}

const project = readProject();
const base = () =>
  execFileSync("git", ["merge-base", "origin/main", "HEAD"], { encoding: "utf8" }).trim();
const scope = process.argv.includes("--all")
  ? everything(project)
  : scopeOf(changedSince(base()), project);
process.stderr.write(`${wordsFor(scope, project)}\n`);

run(["biome", "check", "."]);
run(["tsc", "-b"]);
const tests = (tool: readonly string[], parts: readonly Part[]) => {
  for (const { scenes, files } of parts) {
    run([...tool, ...files.split(" ")], scenes);
  }
};
const ALL_IN_ONE = Number.POSITIVE_INFINITY;
tests(["vitest", "run"], unitParts(scope, ALL_IN_ONE));
tests(["playwright", "test"], browserParts(scope, project, ALL_IN_ONE));
