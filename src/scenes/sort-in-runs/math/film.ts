/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmOf, forAll, lit, shotsFrom } from "../../../math/film";
import { bandOf, EMPTY } from "../../../math/lanes";
import { mix, mixAll, smooth, staggered, within } from "../../../math/motion";
import {
  type Going,
  type Look,
  lastMerge,
  loaded,
  loadLook,
  mergeLook,
  NAME_IDS,
  nameIn,
  ownLook,
  pairMerges,
  tableLook,
} from "./look";
import { COUNT, FEWEST, NUMBERS, SIMPLE } from "./rows";

/** The memory of the film. */
export const PLACES = 4;
/** The memory and the row before the first click of the person. */
export const OWN = { places: PLACES, out: 9 } as const;

/** The short texts below the picture. */
export const NOTES = {
  axis: "One line is one page. Small numbers are at the left.",
  memory: "The table is on the disk. The disk gives whole pages.",
  see: "We see row 1 here. The database must read to know.",
  simple: "The simplest way: read the whole table for one row.",
  again: "There is no order, so each page can have row 2.",
  all: "For each of the 24 rows, it reads all 12 pages.",
  sort: "A row keeps its number, but it changes its page.",
  run: "A sorted run: pages in order, one after the other.",
  disk: "The run goes to the disk. The memory is free again.",
  knows: "The database does not see a number before it reads.",
  front: "A run is in order, so its smallest row comes first.",
  output: "Now merge: 3 sorted runs become one.",
  full: "A full page of the output goes to the disk.",
  next: "The next page of the same run takes the place.",
  twice: "Each page 2 times: for its run, and for the merge.",
  writes: "We count reads. Each run is also written to the disk.",
  loads: "12 pages, 3 at a time: 4 runs.",
  one: "One place is always for the output.",
  anew: "The 2 new runs are read again.",
  pass: "Each page is read 3 times: 3 times 12 is 36.",
  many: "999 runs with 1000 pages each: 999,000 pages.",
  jumps: "To jump less, a sort reads some pages of a run at once.",
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

const merge = lastMerge(PLACES);
const last = lastMerge(FEWEST);
if (merge === null || last === null) {
  throw new Error("The memory of the film is too small for the table, so there is a merge.");
}
const [firstPair, secondPair] = pairMerges();
/** The merges of the film. */
export const GOING = { merge, firstPair, secondPair, last } as const satisfies Record<
  string,
  Going
>;
export type GoingId = keyof typeof GOING;

export interface Shot {
  readonly look: Look;
  /** The merge that goes on, and how many rows of it are out. Empty: no merge. */
  readonly going: GoingId | "";
  readonly out: number;
  /** The number that the upright band is on, and how well the band shows. */
  readonly band: number;
  readonly bandShows: number;
  /** 1: the number of the pages is the answer. */
  readonly answer: number;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** 1: the memory and the row of the person. */
  readonly own: number;
}

const note = (id: NoteId): Partial<Shot> => ({ notes: lit(NOTE_IDS, [id]) });
const band = (number: number): Partial<Shot> => ({ band: number, bandShows: 1 });

/** A merge after so many rows. The band is on the number of the last row that is out. */
function merged(id: GoingId, out: number): Partial<Shot> {
  const going = GOING[id];
  return {
    going: id,
    out,
    look: mergeLook(going, out),
    band: numberAt(going, bandOf(out)),
    bandShows: out > 0 ? 1 : 0,
  };
}
/** The number of the row at this place of the output. Between two places, between their numbers. */
export function numberAt({ merge: { to } }: Going, place: number): number {
  const rows = to.flat();
  const [low, high] = [Math.floor(place), Math.ceil(place)].map(
    (i) => rows[Math.min(Math.max(i, 1), rows.length) - 1] ?? 1,
  );
  return mix(low ?? 1, high ?? 1, place - Math.floor(place));
}

const table = tableLook(PLACES);
/** All pages go through the memory. `done`: the rows that the simple way has found. */
const search = (part: number, before: number, done: number): Partial<Shot> => {
  const look = loaded(table, part, before + (part + 1) * PLACES);
  return { look: { ...look, done: NUMBERS.map((number) => (number <= done ? 1 : 0)) } };
};
const found = (done: number, read: number): Partial<Shot> => ({
  look: { ...table, done: NUMBERS.map((number) => (number <= done ? 1 : 0)), read },
});

const START: Shot = {
  look: table,
  going: "",
  out: 0,
  band: 1,
  bandShows: 0,
  answer: 0,
  notes: lit(NOTE_IDS, []),
  own: 0,
};
const once: Partial<Shot> = { notes: START.notes };
const noBand: Partial<Shot> = { bandShows: 0 };

/** A merge goes on row after row. In all other motions, the rows go to their new places together. */
function between(before: Shot, after: Shot, k: number): Shot {
  const mixed = mixAll(before, after, k);
  if (before.going !== "" && before.going === after.going) {
    const out = mix(before.out, after.out, k);
    const now = merged(before.going, out);
    return { ...mixed, ...now, bandShows: mixed.bandShows };
  }
  const { look } = mixed;
  return {
    ...mixed,
    look: {
      ...look,
      // One load of the memory goes before the next one comes.
      light: look.light.map((_, i) => {
        const [from, to] = [before.look.light[i] ?? 0, after.look.light[i] ?? 0];
        return mix(from, to, to < from ? within(k, 0, 0.5) : within(k, 0.5, 1));
      }),
      // A name that comes or goes does not move.
      names: forAll(NAME_IDS, (id) => {
        const [from, to] = [nameIn(before.look, id), nameIn(after.look, id)];
        const y = from.strength === 0 ? to.y : to.strength === 0 ? from.y : mix(from.y, to.y, k);
        return { y, strength: mix(from.strength, to.strength, k) };
      }),
      // The rows of the simple way are found from the smallest one to the largest one.
      done: look.done.map((_, i) =>
        mix(before.look.done[i] ?? 0, after.look.done[i] ?? 0, smooth(staggered(k, i, COUNT, 6))),
      ),
      // An empty place does not move. It goes where it is.
      home: look.home.map((_, i) =>
        (before.look.left[i] ?? 0) > 0 ? (before.look.home[i] ?? 0) : (after.look.home[i] ?? 0),
      ),
    },
  };
}

/** The scene goes to the first shot of a step in a very short time, so a button of a step shows its picture. */
export const FILM = filmOf(
  shotsFrom(START, once, [
    ["table", note("axis")],
    ["memory", note("memory")],

    ["row 1", { ...band(1), ...note("see") }],
    ["1 a", { ...search(0, 0, 0), ...note("simple") }],
    ["1 b", { ...search(1, 0, 0), ...note("simple") }],
    ["1 c", { ...search(2, 0, 0), ...note("simple") }],
    ["1 found", found(1, 12)],
    ["2 a", { ...search(0, 12, 1), ...band(2), ...note("again") }],
    ["2 b", { ...search(1, 12, 1), ...note("again") }],
    ["2 c", { ...search(2, 12, 1), ...note("again") }],
    ["2 found", { ...found(2, 24), ...note("again") }],
    ["all", { ...found(COUNT, SIMPLE), ...band(COUNT), ...note("all") }],

    ["start", { look: table, ...noBand }],
    ["fill", { look: loadLook(PLACES, 0, "read") }],
    ["sort", { look: loadLook(PLACES, 0, "sorted"), ...note("sort") }],
    ["line", { look: loadLook(PLACES, 0, "line"), ...note("run") }],
    ["disk", { look: loadLook(PLACES, 0, "written"), ...note("disk") }],
    ["2 fill", { look: loadLook(PLACES, 1, "read") }],
    ["2 sort", { look: loadLook(PLACES, 1, "sorted") }],
    ["2 disk", { look: loadLook(PLACES, 1, "written") }],
    ["3 fill", { look: loadLook(PLACES, 2, "read") }],
    ["3 sort", { look: loadLook(PLACES, 2, "sorted") }],
    ["3 disk", { look: loadLook(PLACES, 2, "written") }],
    ["runs", { look: merge.before }],

    ["who", { ...band(1), ...note("knows") }],
    ["fronts", { ...frontsOnly(), ...note("front") }],

    ["output", { ...merged("merge", 0), ...note("output") }],
    ["out 1", { ...merged("merge", 1), ...note("full") }],
    ["out 4", { ...merged("merge", 3 + EMPTY), ...note("full") }],
    ["next", { ...merged("merge", 4), ...note("next") }],
    ["out", merged("merge", COUNT)],
    ["reads", { ...noBand, answer: 1, ...note("twice") }],
    ["writes", { answer: 1, ...note("writes") }],

    ["3 places", { look: firstPair.before, going: "", out: 0, answer: 0, ...note("loads") }],
    ["pair", { ...merged("firstPair", 0), ...note("one") }],
    ["pair 1", { ...merged("firstPair", 12), ...noBand }],
    ["pair 2 start", { ...merged("secondPair", 0) }],
    ["pair 2", { ...merged("secondPair", 12), ...noBand }],
    ["2 runs", { look: last.before, going: "", out: 0, ...note("anew") }],
    ["last start", { ...merged("last", 0), ...note("anew") }],
    ["last", { ...merged("last", COUNT) }],
    ["3 times", { ...noBand, answer: 1, ...note("pass") }],
    ["many", { answer: 1, ...note("many") }],
    ["less jumps", { answer: 1, ...note("jumps") }],

    ["try", { look: ownLook(OWN.places, OWN.out), going: "", ...band(OWN.out), own: 1 }],
  ]),
  between,
);

/** The fronts of the runs are in memory, and nothing is out. The place of the output is still free. */
function frontsOnly(): Partial<Shot> {
  const look = mergeLook(merge ?? GOING.merge, 0);
  return { look: { ...look, output: 0, names: GOING.merge.before.names } };
}
