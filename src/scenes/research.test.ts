import { describe, expect, it } from "vitest";
import { manifest } from "./manifest";

/**
 * Each scene needs a research file: `research/<section>/README.md`, made with
 * the skill in `.claude/skills/research-pictures/`. This test proves that the
 * file exists and has all its parts. It cannot prove that the research is good.
 */

/** Scenes that explain no idea from a book. Do not add a real scene here. */
const withoutResearch: readonly string[] = ["placeholder-rotation"];

const fields = [
  "Idea",
  "Structure",
  "Usual errors",
  "Candidates",
  "Evidence",
  "Recommendation",
] as const;

type Files = Readonly<Record<string, string>>;

const files: Files = import.meta.glob("../../research/*/README.md", {
  query: "?raw",
  import: "default",
  eager: true,
});

/** The scene ids in the line `scenes: [a, b]` at the start of a research file. */
function scenesOf(text: string): readonly string[] {
  const head = /^---\n([\s\S]*?)\n---\n/.exec(text)?.[1] ?? "";
  const list = /^scenes: \[(.*)\]$/m.exec(head)?.[1] ?? "";
  return list
    .split(",")
    .map((id) => id.trim())
    .filter((id) => id !== "");
}

function missingParts(path: string, text: string): readonly string[] {
  const ideas = text.split(/^## (?=Idea \d+: )/m).slice(1);
  const problems = ideas.flatMap((idea) =>
    fields
      .filter((field) => !idea.includes(`\n**${field}.**`))
      .map((field) => `${path}: "${idea.split("\n", 1)[0]}" has no field "${field}".`),
  );
  if (scenesOf(text).length === 0) problems.push(`${path}: the line "scenes: [...]" is missing.`);
  if (ideas.length === 0) problems.push(`${path}: there is no heading "## Idea 1: ...".`);
  return problems;
}

function researchProblems(sceneIds: readonly string[], research: Files): readonly string[] {
  const covered = new Set(Object.values(research).flatMap(scenesOf));
  return [
    ...sceneIds
      .filter((id) => !covered.has(id) && !withoutResearch.includes(id))
      .map(
        (id) =>
          `The scene "${id}" has no research file. Follow .claude/skills/research-pictures/SKILL.md, then add the id to the line "scenes: [...]" of the file.`,
      ),
    ...Object.entries(research).flatMap(([path, text]) => missingParts(path, text)),
  ];
}

describe("the research files", () => {
  it("cover each scene and have all parts", () => {
    expect(
      researchProblems(
        manifest.map((entry) => entry.id),
        files,
      ),
    ).toEqual([]);
  });
});

describe("the check of the research files", () => {
  const good = `---\nsection: A book\nscenes: [first, second]\n---\n\n## Idea 1: One\n\n${fields
    .map((field) => `**${field}.** Text.`)
    .join("\n\n")}\n`;

  it("accepts a complete file, also for a scene that does not exist yet", () => {
    expect(researchProblems(["first"], { "a/README.md": good })).toEqual([]);
  });

  it("finds a scene without a research file", () => {
    const problems = researchProblems(["first", "third"], { "a/README.md": good });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('"third"');
  });

  it("does not accept an id that is only in the text of the file", () => {
    const text = `${good}\nscenes: [third]\n`;
    expect(researchProblems(["third"], { "a/README.md": text })).toHaveLength(1);
  });

  it.each(fields)("finds an idea without the field %s", (field) => {
    const text = good.replace(`**${field}.**`, "");
    const problems = researchProblems(["first"], { "a/README.md": text });
    expect(problems).toEqual([`a/README.md: "Idea 1: One" has no field "${field}".`]);
  });

  it("finds a file without ideas and without scenes", () => {
    expect(researchProblems([], { "a/README.md": "# Title\n" })).toHaveLength(2);
  });
});
