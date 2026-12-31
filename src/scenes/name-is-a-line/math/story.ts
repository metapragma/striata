/** The folders, the files, and what holds a file. */

/** The names in the folders. `quick` is a shortcut: its file has a path as its text. */
export const NAMES = ["list", "plan", "trip", "quick"] as const;
export type Name = (typeof NAMES)[number];

/** All that can hold a file: a name in a folder, or a program that has the file open. */
export const HOLDERS = [...NAMES, "program"] as const;
export type Holder = (typeof HOLDERS)[number];

export const FILES = [4, 7, 9] as const;
export type FileId = (typeof FILES)[number];

/** The number in each row: the file that the row leads to. */
export const FILE_OF: Readonly<Record<Holder, FileId>> = {
  list: 4,
  plan: 7,
  trip: 7,
  quick: 9,
  program: 7,
};

/** The file that the scene is about. */
export const PLAN = 7;

/** The shortcut leads to this name, and not to a file. */
export const TARGET = { folder: "Ben", name: "trip" } as const;

export const TEXTS = {
  4: "visa, keys",
  7: "Oslo to Lima",
  // With the first slash, the path starts at the top. Without it, it starts in the folder of Ada.
  9: `/${TARGET.folder}/${TARGET.name}`,
} as const satisfies Record<FileId, string>;
/** The text of file 7 after Ben has changed it. */
export const CHANGED = "Oslo to Kyiv";

/** What holds something at a moment. */
export type Held = readonly Holder[];

/** The number of the lines that end at a file. */
export const linesTo = (file: FileId, held: Held): number =>
  held.filter((holder) => FILE_OF[holder] === file).length;

/** A file is there as long as one line ends at it. */
export const isThere = (file: FileId, held: Held): boolean => linesTo(file, held) > 0;

/** True: the path in the shortcut leads to a name that is there. */
export const findsName = (held: Held): boolean =>
  held.includes("quick") && held.includes(TARGET.name);
