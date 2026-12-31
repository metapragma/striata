import { describe, expect, it } from "vitest";
import { manifest } from "./manifest";

/**
 * Each scene needs a research file: `research/<section>/README.md`, made with
 * the skill in `.claude/skills/research-pictures/`. This test proves that the
 * file exists, names the scene, and has the six fields for each idea. It does
 * not read the fields, and it cannot prove that the research is good.
 */

/** A placeholder explains no idea from a book. Do not use this start for a real scene. */
const placeholder = /^placeholder-/;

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

/** The block between the two `---` lines at the start of a research file. */
function headOf(text: string): string {
  return /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text)?.[1] ?? "";
}

/** The scene ids in the line `scenes: [a, b]` of the head. */
function scenesOf(text: string): readonly string[] {
  const list = /^scenes: \[(.*)\]\s*$/m.exec(headOf(text))?.[1] ?? "";
  return list
    .split(",")
    .map((id) => id.trim())
    .filter((id) => id !== "");
}

function headProblems(path: string, text: string): readonly string[] {
  const problems = ["section", "date"]
    .filter((key) => !new RegExp(`^${key}: \\S`, "m").test(headOf(text)))
    .map((key) => `${path}: the first block between "---" lines needs the line "${key}: ...".`);
  if (scenesOf(text).length === 0) {
    problems.push(
      `${path}: no scene id found. The first block between "---" lines needs the line "scenes: [first-id, second-id]": one line, no quotes, at least one id.`,
    );
  }
  for (const id of scenesOf(text).filter((id) => !/^[a-z0-9-]+$/.test(id))) {
    problems.push(`${path}: the scene id ${id} can have only a-z, 0-9 and "-", without quotes.`);
  }
  return problems;
}

function ideaProblems(path: string, text: string): readonly string[] {
  const [start = "", ...ideas] = text.split(/^## (?=Idea \d+: )/m);
  const count = (part: string, field: string) => part.split(`\n**${field}.**`).length - 1;
  const problems = ideas.flatMap((idea) =>
    fields.flatMap((field) => {
      const name = idea.split("\n", 1)[0]?.trim();
      const times = count(idea, field);
      if (times === 1) return [];
      if (times === 0) return [`${path}: "${name}" has no field "${field}".`];
      return [
        `${path}: "${name}" has the field "${field}" ${times} times. The next idea needs the heading "## Idea <number>: <name>".`,
      ];
    }),
  );
  for (const line of text.match(/^#+ (?:Idea )?\d.*$/gim) ?? []) {
    if (!/^## Idea \d+: /.test(line)) {
      problems.push(`${path}: write the heading "${line.trim()}" as "## Idea <number>: <name>".`);
    }
  }
  if (ideas.length === 0 || fields.some((field) => count(start, field) > 0)) {
    problems.push(`${path}: the first idea needs the heading "## Idea 1: <name>".`);
  }
  return problems;
}

function researchProblems(sceneIds: readonly string[], research: Files): readonly string[] {
  const covered = new Set(Object.values(research).flatMap(scenesOf));
  return [
    ...sceneIds
      .filter((id) => !covered.has(id) && !placeholder.test(id))
      .map(
        (id) =>
          `No file research/<section>/README.md has the scene "${id}" in its line "scenes: [...]". If there is no research yet, follow .claude/skills/research-pictures/SKILL.md.`,
      ),
    ...Object.entries(research).flatMap(([path, text]) => [
      ...headProblems(path, text),
      ...ideaProblems(path, text),
    ]),
  ];
}

describe("the research files", () => {
  it("cover each scene and have all parts", () => {
    const sceneIds = manifest.map((entry) => entry.id);
    expect(researchProblems(sceneIds, files)).toEqual([]);
  });

  // One file for all sections makes a conflict in each open pull request after each merge.
  it("are in the folder of their section, also the choices", () => {
    expect(Object.keys(import.meta.glob("../../research/*.md"))).toEqual([]);
  });
});

describe("the check of the research files", () => {
  const path = "research/a/README.md";
  const idea = (heading: string) =>
    `${heading}\n\n${fields.map((field) => `**${field}.** Text.`).join("\n\n")}\n\n`;
  const head = "---\nsection: A book\nscenes: [first, second]\ndate: 2026-01-31\n---\n\n";
  const good = head + idea("## Idea 1: One") + idea("## Idea 2: Two");
  const problemsOf = (text: string) => researchProblems(["first"], { [path]: text });

  it("accepts a complete file, also for a scene that does not exist yet", () => {
    expect(problemsOf(good)).toEqual([]);
  });

  it("accepts the line ends of Windows", () => {
    expect(problemsOf(good.replaceAll("\n", "\r\n"))).toEqual([]);
  });

  it("finds a scene without a research file", () => {
    const problems = researchProblems(["first", "third"], { [path]: good });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('"third"');
  });

  it("needs no research file for a placeholder, and only for a placeholder", () => {
    const problems = researchProblems(["placeholder-one", "my-placeholder-two"], { [path]: good });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('"my-placeholder-two"');
  });

  it("does not accept an id that is only in the text of the file", () => {
    const text = `${good}\nscenes: [third]\n`;
    expect(researchProblems(["third"], { [path]: text })).toHaveLength(1);
  });

  it.each(fields)("finds an idea without the field %s", (field) => {
    expect(problemsOf(good.replace(`**${field}.**`, ""))).toEqual([
      `${path}: "Idea 1: One" has no field "${field}".`,
    ]);
  });

  it.each(["section", "date"])("finds a file without the line %s", (key) => {
    const problems = problemsOf(good.replace(`${key}: `, "other: "));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain(`"${key}: ..."`);
  });

  it.each(["### Idea 2: Two", "## 2. Two"])("finds the wrong heading %s", (heading) => {
    const problems = problemsOf(head + idea("## Idea 1: One") + idea(heading));
    expect(problems).toHaveLength(fields.length + 1);
    expect(problems[0]).toContain("2 times");
  });

  it.each(["### Idea 2: Two", "## Idea 2 - Two", "## 2. Two"])(
    "finds the wrong heading %s of an idea without fields",
    (heading) => {
      const problems = problemsOf(`${head + idea("## Idea 1: One")}${heading}\n\nNo picture.\n`);
      expect(problems).toHaveLength(1);
      expect(problems[0]).toContain(`"${heading}"`);
    },
  );

  it.each(['["first"]', "[<id of the scene>]"])("finds the wrong scene id in %s", (list) => {
    const problems = researchProblems([], { [path]: good.replace("[first, second]", list) });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("without quotes");
  });

  it("finds a wrong first heading", () => {
    expect(problemsOf(head + idea("### Idea 1: One") + idea("## Idea 2: Two"))).toHaveLength(2);
  });

  it("finds a file without ideas and without scenes", () => {
    expect(researchProblems([], { [path]: "# Title\n" })).toHaveLength(4);
  });
});
