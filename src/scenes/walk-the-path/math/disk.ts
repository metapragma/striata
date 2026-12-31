/**
 * The rules: a small disk with files and blocks, and what the disk must read for a path. A file is
 * only an entry with a number, and it says which block it has. The block of a folder is a list of
 * names, and each name has the number of a file.
 */
export type Thing = `file ${number}` | `block ${number}`;
/** The names after the first `/`. The folder `/` itself has none. */
export type Path = readonly string[];

/** The block of each file. */
const BLOCK_OF: Readonly<Record<number, number>> = { 2: 8, 4: 5, 6: 9, 7: 3, 10: 6 };
/** The folder `/` always has this number. */
const ROOT = 2;

export interface Name {
  readonly name: string;
  readonly file: number;
}
/** The words of a file, or the list of a folder. */
type Content = string | readonly Name[];
const CONTENT: Readonly<Record<number, Content>> = {
  3: "Oslo to Kyiv",
  5: "visa, keys",
  6: [{ name: "trip", file: 7 }],
  8: [
    { name: "Ada", file: 6 },
    { name: "Ben", file: 10 },
  ],
  9: [
    { name: "list", file: 4 },
    { name: "plan", file: 7 },
  ],
};

const numbersOf = (table: object): readonly number[] => Object.keys(table).map(Number);
/** From the smallest number to the largest one, as on the disk: first the files, then the blocks. */
export const FILES: readonly number[] = numbersOf(BLOCK_OF);
export const BLOCKS: readonly number[] = numbersOf(CONTENT);
export const fileThing = (file: number): Thing => `file ${file}`;
export const blockThing = (block: number): Thing => `block ${block}`;
export const THINGS: readonly Thing[] = [...FILES.map(fileThing), ...BLOCKS.map(blockThing)];
export const isFile = (thing: Thing): boolean => thing.startsWith("file");
export const numberOf = (thing: Thing): number => Number(thing.split(" ")[1]);

const partOf = <Value>(table: Readonly<Record<number, Value>>, number: number): Value => {
  const found = table[number];
  if (found === undefined) {
    throw new Error(`The disk has no ${number}.`);
  }
  return found;
};
export const blockOf = (file: number): number => partOf(BLOCK_OF, file);
export const contentOf = (block: number): Content => partOf(CONTENT, block);
export const namesIn = (block: number): readonly Name[] => {
  const content = contentOf(block);
  return typeof content === "string" ? [] : content;
};

/** All that a path leads to, in the order of the reads: for each name, its file and its block. */
export function readsOf(path: Path): readonly Thing[] {
  let file = ROOT;
  const reads: Thing[] = [fileThing(file), blockThing(blockOf(file))];
  for (const name of path) {
    const entry = namesIn(blockOf(file)).find((one) => one.name === name);
    if (entry === undefined) {
      throw new Error(`Block ${blockOf(file)} has no name "${name}".`);
    }
    file = entry.file;
    reads.push(fileThing(file), blockThing(blockOf(file)));
  }
  return reads;
}

/** What the disk must read for a path, if the memory has some things already. */
export const missing = (path: Path, memory: readonly Thing[]): readonly Thing[] =>
  readsOf(path).filter((thing) => !memory.includes(thing));

export const wordsOfPath = (path: Path): string => `/${path.join("/")}`;
