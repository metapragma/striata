/**
 * The look of two tables that face each other, in a wide picture and in a tall one
 * for a phone. The left table has a word and an id, and the right one an id, a code
 * and a day. All numbers are in hundredths of the picture height.
 */
import type { LabelStyle } from "../drawing";
import type { Column } from "../table";
import type { Look } from "./draw";

/** A look, and the way from the upper edge of a row to the upper edge of the next one. */
export interface TablesLook extends Look {
  readonly pitch: number;
}

type Own = Pick<Column<string>, "style" | "size" | "down">;
const own = (style: LabelStyle, size: number, down: number): Own => ({ style, size, down });
const from = (x: number, name: string, look: Own): Column<string> => ({
  name,
  x,
  anchor: "start",
  headUp: 0,
  ...look,
});
const upTo = (x: number, name: string, look: Own): Column<string> => ({
  ...from(x, name, look),
  anchor: "end",
});

/** Each row of a table comes after the row above it and the slit between them. */
const withPitch = (look: Look): TablesLook => ({ ...look, pitch: look.left.height + look.slit });

const WIDE = {
  word: own("value", 4.1, 1.45),
  data: own("data", 2.7, 1.45),
  id: own("count", 5.2, 1.7),
};

/** `word` is the name of the first column of the left table. */
export const wideLook = (word: string): TablesLook =>
  withPitch({
    left: {
      width: 24,
      height: 5.45,
      radius: 2.72,
      columns: [from(2.6, word, WIDE.word), upTo(22.6, "id", WIDE.id)],
    },
    right: {
      width: 34,
      height: 5.45,
      radius: 2.72,
      columns: [
        from(1.8, "id", WIDE.id),
        from(11.6, "code", WIDE.word),
        from(23.6, "day", WIDE.data),
      ],
    },
    slit: 0.4,
    line: [0.4, 0.26],
    dot: [0.7, 0.5],
  });

const TALL = {
  word: own("value", 3.3, 1.15),
  data: own("data", 2.5, 1.15),
  id: own("count", 4, 1.3),
};

export const tallLook = (word: string): TablesLook =>
  withPitch({
    left: {
      width: 19.5,
      height: 3.75,
      radius: 1.87,
      columns: [from(1.8, word, TALL.word), upTo(18.4, "id", TALL.id)],
    },
    right: {
      width: 27.5,
      height: 3.75,
      radius: 1.87,
      columns: [
        from(1.4, "id", TALL.id),
        from(9.4, "code", TALL.word),
        from(19.4, "day", TALL.data),
      ],
    },
    slit: 0.3,
    line: [0.34, 0.24],
    dot: [0.6, 0.42],
  });
