import { describe, expect, it } from "vitest";
import { CHEN, joinAfterCutAt, PILOTS, type PilotColumn, ROWS_OF, TABLE } from "./table";

const COLUMNS = ["name", "base", "id"] as const satisfies readonly PilotColumn[];
const wordsOf = (row: object): string => Object.values(row).join(" ");
const inOrder = ({ name, base, id, code, day }: (typeof TABLE)[number]) =>
  [name, base, id, code, day].join(" ");
const rowsNow = TABLE.map(inOrder);

/** Cuts a table and joins it again in another way: each part is a set of rows, and each row meets each other row. */
function cutAndJoin(table: typeof TABLE, column: PilotColumn): string[] {
  const pilots = new Map(
    table.map(({ name, base, id }) => [`${name} ${base} ${id}`, { name, base, id }]),
  );
  const flights = new Map(
    table.map((row) => [`${row[column]} ${row.code} ${row.day}`, { key: row[column], ...row }]),
  );
  return [...flights.values()].flatMap(({ key, code, day }) =>
    [...pilots.values()]
      .filter((pilot) => pilot[column] === key)
      .map((pilot) => inOrder({ ...pilot, code, day })),
  );
}

describe("the table", () => {
  it("obeys its rules: an id has one pilot, and a code on a day has one pilot", () => {
    for (const [i, a] of TABLE.entries()) {
      for (const b of TABLE.slice(i + 1)) {
        expect(a.id !== b.id || (a.name === b.name && a.base === b.base)).toBe(true);
        expect(a.code !== b.code || a.day !== b.day).toBe(true);
      }
    }
  });

  it("has each pilot of the list, and not the one without a flight", () => {
    expect(new Set(TABLE.map(({ id }) => id))).toEqual(new Set(PILOTS.map(({ id }) => id)));
    expect(new Set(PILOTS.map(wordsOf)).size).toBe(PILOTS.length);
    expect(TABLE.map(({ id }) => id)).not.toContain(CHEN.id);
    ROWS_OF.forEach((rows, i) => {
      expect(new Set(rows.map((j) => TABLE[j]?.id))).toEqual(new Set([PILOTS[i]?.id]));
    });
    expect(ROWS_OF.flat()).toEqual([...TABLE.keys()]);
  });
});

describe("a cut and a join", () => {
  it.each(COLUMNS)("give the rows of the two parts with an equal %s", (column) => {
    const joined = joinAfterCutAt(column).map(({ flight, pilot }) => {
      const [row, found] = [TABLE[flight], PILOTS[pilot]];
      return row === undefined || found === undefined ? "" : inOrder({ ...row, ...found });
    });
    expect([...joined].sort()).toEqual(cutAndJoin(TABLE, column).sort());
    // No cut loses a row, and a row is false only if the table did not have it.
    expect(rowsNow.filter((row) => !joined.includes(row))).toEqual([]);
    joinAfterCutAt(column).forEach(({ isTrue }, s) => {
      expect(isTrue).toBe(rowsNow.includes(joined[s] ?? ""));
    });
  });

  it("give the table back at the id, and false rows at the base", () => {
    const count = (column: PilotColumn) => {
      const all = joinAfterCutAt(column);
      return [all.length, all.filter(({ isTrue }) => !isTrue).length];
    };
    expect(count("id")).toEqual([7, 0]);
    expect(count("base")).toEqual([10, 3]);
    expect(count("name")).toEqual([7, 0]);
  });

  it("give the table back at the name only by luck: a second pilot with a name brings false rows", () => {
    for (const { name } of PILOTS) {
      const more = [...TABLE, { name, base: "Lima", id: 60, code: "LM7", day: "Fri" } as const];
      expect(cutAndJoin(more, "id")).toHaveLength(more.length);
      expect(cutAndJoin(more, "name").length).toBeGreaterThan(more.length);
    }
  });
});
