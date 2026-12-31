/**
 * The rules. Each box has a plug 1, and its line leads to one end: the screen or the file. A copy
 * starts with the line of the shell. After that, a move of one line does not move another line.
 */
export const ENDS = ["screen", "file"] as const;
export type End = (typeof ENDS)[number];
const other = (end: End): End => (end === "screen" ? "file" : "screen");

/** The programs that the copies become, and the word that each one writes to plug 1. */
export const WORDS = { hello: "Hello", bye: "Bye" } as const;
export type Program = keyof typeof WORDS;
export const PROGRAMS = Object.keys(WORDS) as readonly Program[];

/** The shell, and the copy for each program. */
export type Box = "shell" | Program;
export const BOXES: readonly Box[] = ["shell", ...PROGRAMS];

/** Who moves its line: the shell before it makes the copies, or a copy before it changes. */
export type Moves = Readonly<Record<Box, boolean>>;

/** Where each line leads in the end. */
export function endsOf(moves: Moves): Readonly<Record<Box, End>> {
  const shell: End = moves.shell ? "file" : "screen";
  const ofCopy = (program: Program): End => (moves[program] ? other(shell) : shell);
  return { shell, hello: ofCopy("hello"), bye: ofCopy("bye") };
}
