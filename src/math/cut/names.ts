/** The names above a part of a cut table: the names of its columns, and of the part. */
import type { Label } from "../drawing";
import { smooth, within } from "../motion";
import { heads, type Row } from "../table";
import type { Form } from "./form";
import { type Cut, type Side, type Tone, text } from "./rows";

/** The place of a part: its left end, and the upper edge of its first row. */
interface Part<Name extends string> {
  readonly left: number;
  readonly top: number;
  readonly row: Row<Name>;
}

const WORDS = { pilot: "pilot", flight: "flies" } as const;

/** The names of the columns of one part. The flights get the name of the column at the cut together with its words. */
export function columnNames<Name extends string>(
  form: Form,
  key: string,
  side: Side,
  { left, top, row }: Part<Name>,
  cut: Cut,
  strengthOf: (name: Name) => number = () => 1,
): readonly Label<Tone>[] {
  const copied = smooth(within(cut.own, 0.5, 1));
  return heads<Tone>(key, row.columns, [left, top], "muted", { size: form.headSize }).map(
    (head, i) => {
      const column = row.columns[i];
      const own = column === undefined ? 1 : strengthOf(column.name);
      return { ...head, strength: own * (side === "flight" && i === 0 ? copied : 1) };
    },
  );
}

/** The name of a part. It comes as soon as the part is a table of its own. */
export function partName(
  form: Form,
  side: Side,
  { left, top, row }: Part<string>,
  { apart }: Cut,
  word: string = WORDS[side],
): Label<Tone> {
  return text(
    `name-${side}`,
    [left + (row.columns[0]?.x ?? 0), top - form.name.up],
    [{ text: word, tone: "text", dot: side }],
    "text",
    "name",
    { anchor: "start", size: form.name.size, strength: smooth(within(apart, 0.6, 1)) },
  );
}
