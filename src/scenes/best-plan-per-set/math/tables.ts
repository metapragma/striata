/** The four tables of the scene in three weeks, and their joins. The data is our own. */

export const TABLE_IDS = ["speaks", "flies", "stops", "hotels"] as const;
export type TableId = (typeof TABLE_IDS)[number];

/** A row: a value for each column. Two rows fit if they have equal values in all columns that both have. */
type Row = Readonly<Record<string, string | number>>;
export type Week = Readonly<Record<TableId, readonly Row[]>>;

const speaks = (...rows: readonly (readonly [language: string, id: number])[]): readonly Row[] =>
  rows.map(([language, id]) => ({ language, id }));
const flies = (...rows: readonly (readonly [id: number, code: string])[]): readonly Row[] =>
  rows.map(([id, code]) => ({ id, code }));
const stops = (...rows: readonly (readonly [code: string, city: string])[]): readonly Row[] =>
  rows.map(([code, city]) => ({ code, city }));
/** The number of a hotel in its city. */
const hotels = (...rows: readonly (readonly [city: string, hotel: number])[]): readonly Row[] =>
  rows.map(([city, hotel]) => ({ city, hotel }));

/** In the first week, three of the tables have the rows of the scene "Join order: a smaller middle". */
export const WEEKS: readonly [Week, ...Week[]] = [
  {
    speaks: speaks(
      ["Danish", 10],
      ["English", 10],
      ["Polish", 10],
      ["Spanish", 20],
      ["Spanish", 30],
      ["English", 50],
    ),
    flies: flies([10, "OS1"], [10, "OS2"], [20, "LM7"], [40, "OS1"], [50, "KV3"], [50, "KV4"]),
    stops: stops(["OS2", "Riga"], ["LM7", "Quito"], ["KV4", "Rome"]),
    hotels: hotels(["Quito", 1], ["Quito", 2], ["Rome", 1], ["Rome", 2], ["Oslo", 1]),
  },
  {
    speaks: speaks(
      ["Danish", 10],
      ["English", 10],
      ["Polish", 10],
      ["Spanish", 10],
      ["Danish", 20],
      ["English", 20],
      ["English", 40],
    ),
    flies: flies([10, "OS1"], [20, "OS1"], [30, "OS1"], [30, "LM7"], [40, "LM7"], [40, "KV3"]),
    stops: stops(["LM7", "Quito"], ["LM7", "Riga"]),
    hotels: hotels(["Riga", 1], ["Riga", 2], ["Riga", 3]),
  },
  {
    speaks: speaks(
      ["Danish", 10],
      ["Danish", 20],
      ["English", 20],
      ["Polish", 20],
      ["Spanish", 20],
      ["English", 30],
    ),
    flies: flies([10, "LM7"], [10, "OS1"], [20, "OS1"]),
    stops: stops(["LM7", "Riga"], ["OS1", "Quito"], ["OS1", "Riga"]),
    hotels: hotels(["Riga", 1], ["Riga", 2], ["Quito", 1], ["Quito", 2]),
  },
];

const isPair = (a: Row, b: Row): boolean =>
  Object.entries(a).every(([column, value]) => (b[column] ?? value) === value);
/** All pairs of rows that fit. If no column is in both, each row meets each row. */
export const join = (left: readonly Row[], right: readonly Row[]): readonly Row[] =>
  left.flatMap((a) => right.filter((b) => isPair(a, b)).map((b) => ({ ...a, ...b })));
/** The rows of a set of tables. They are the same in each order of the joins. */
export const joinAll = (week: Week, set: readonly TableId[]): readonly Row[] =>
  set.map((table) => week[table]).reduce(join, [{}]);
