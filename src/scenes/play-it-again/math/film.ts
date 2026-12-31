/** The shots of the scene, in order. */
import { filmWith, forAll, lit, shotsFrom } from "../../../math/film";
import { mix, mixAll, smoother } from "../../../math/motion";
import { FIRST, LINES, type LineNumber, OF_PEOPLE, STORY, type Way, wayOf } from "./log";

/** The short texts. In the tall form, each of them has two lines. */
export const NOTES = {
  disk: ["The disk keeps the page and the log.", "A crash clears the memory."],
  early: ["This can be before Ada has ended.", "The line is on the disk already."],
  back: ["Each step back has its own line.", "The end has one, too."],
  waits: ["The database made Ben wait", "until Ada's last line."],
  must: ["Ben's last line is on the disk,", "so Ben's 70 must stay."],
  short: ["Ada gave up. So the short way", "does not repeat Ada's lines."],
  ask: ["Ada's 80 can be on the disk. So take it", "back: write the old price."],
  older: ["Ada was back at 60 already,", "before Ben wrote 70."],
  checkpoint: ["Repeat all starts at a checkpoint: all", "changes before it are on the disk."],
  late: ["The short way does this step last,", "after Ben's 70."],
  later: ["The repair works in the memory.", "The page goes to the disk later."],
  history: ["Repeat all gives the price that was in", "the memory just before the crash."],
  first: ["Now without the first crash:", "Cem comes after Ben."],
  open: ["Cem has no last line.", "So Cem is still open."],
  oldest: ["The oldest first, 70 and then 90,", "would leave 90."],
  middle: ["Back to the middle of this repair:", "only one change is taken back."],
  twice: ["The step back to 90 comes two times.", "No harm: it only writes 90 again."],
  end: ["This repair writes lines, too,", "and at the end: Cem gave up."],
  own: ["Click a line: the power fails after it.", "Click the page for another price."],
  Ada: ["Ada has no last line. So both ways", "take back Ada's changes."],
  Ben: ["Ben has no last line. So both ways", "take back Ben's changes."],
  Cem: ["Both ways take back Cem's changes.", "The short way takes back Ada's, too."],
  nobody: ["In this log, nobody is open. Only the", "short way takes something back."],
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** A way to repair the page, as the picture shows it. */
export interface WayShot {
  readonly strength: number;
  /** 0: this way is alone, and has much room. 1: the two ways stand side by side. */
  readonly half: number;
  /** The stop of the page on its way. Stop 1 is the first one. 0: the page is still on the disk. */
  readonly at: number;
  /** 1: the price after the repair shows. */
  readonly result: number;
  /** The number of the lines in the log when this repair started. */
  readonly knows: number;
}

export interface Shot {
  /** The number of the lines in the log. Between two numbers, the last line is on its way. */
  readonly lines: number;
  /** For how many lines the picture has room. */
  readonly rows: number;
  /** 1: the first change has gone down to the page on the disk. */
  readonly early: number;
  readonly memory: number;
  readonly ways: Readonly<Record<Way, WayShot>>;
  /** The lines that the scene talks about. */
  readonly lights: Readonly<Record<LineNumber, number>>;
  /** 1: the person can move the crash, and change the price on the disk. */
  readonly free: number;
  readonly notes: Readonly<Record<NoteId, number>>;
}

const AWAY: WayShot = { strength: 0, half: 0, at: 0, result: 0, knows: 5 };
const HERE: WayShot = { ...AWAY, strength: 1 };
const HERE_7 = { ...HERE, knows: OF_PEOPLE };
const HERE_8 = { ...HERE, knows: STORY.length };

const START: Shot = {
  lines: 0,
  rows: 5,
  early: 0,
  memory: 1,
  ways: { short: AWAY, all: AWAY },
  lights: lit(LINES, []),
  free: 0,
  notes: lit(NOTE_IDS, []),
};
const note = (shown: NoteId) => ({ notes: lit(NOTE_IDS, [shown]) });
const lights = (...bright: LineNumber[]) => ({ lights: lit(LINES, bright) });
const ONCE = { ...lights(), notes: lit(NOTE_IDS, []) };

/** The stop beside a line, on the way down and on the way up. */
const downAt = (line: number): number => line + 1;
const upAt = (lines: number, line: number): number => downAt(lines) + 1 + lines - line;
/** The last stop of a way, after a number of lines. */
const endOf = (way: Way, lines: number): number => wayOf(STORY.slice(0, lines), way, FIRST).length;

const SHORT_END: WayShot = { ...HERE, at: endOf("short", 5) };
const ALL_FIVE: WayShot = { ...HERE, half: 1, at: endOf("all", 5) };
const SIDE = { ...SHORT_END, half: 1, result: 1 };

/** Both ways side by side, at their ends, for a crash after a line. */
export const ended = (crash: number): Shot["ways"] =>
  forAll(["short", "all"], (way) => ({
    strength: 1,
    half: 1,
    result: 1,
    knows: crash,
    at: endOf(way, crash),
  }));
/** The lines that are on the disk after this crash are bright. */
export const linesBefore = (crash: number): Shot["lights"] =>
  forAll(LINES, (line) => (line <= crash ? 1 : 0));

const only = (all: WayShot) => ({ ways: { short: AWAY, all } });

const SHOTS = shotsFrom(START, ONCE, [
  ["page", note("disk")],
  ["ada writes", { lines: 1, ...lights(1) }],
  ["early", { early: 1, ...lights(1), ...note("early") }],
  ["ada gives up", { lines: 3, ...lights(2, 3), ...note("back") }],
  ["ben", { lines: 5, ...lights(4, 5), ...note("waits") }],
  ["crash", { memory: 0, ...lights(1, 2, 3, 4, 5) }],
  ["must", { ...lights(5), ...note("must") }],

  ["short", { ways: { short: HERE, all: AWAY }, ...lights(4), ...note("short") }],
  [
    "ben first",
    { ways: { short: { ...HERE, at: downAt(5) }, all: AWAY }, ...lights(4), ...note("short") },
  ],
  ["ask", { ...lights(1), ...note("ask") }],
  ["ada back", { ways: { short: SHORT_END, all: AWAY }, ...lights(1) }],
  ["lost", { ways: { short: { ...SHORT_END, result: 1 }, all: AWAY }, ...lights(1) }],
  ["older", { ...lights(2, 4), ...note("older") }],

  ["aside", { ways: { short: SIDE, all: AWAY } }],
  ["all comes", { ways: { short: SIDE, all: { ...HERE, half: 1 } }, ...note("checkpoint") }],
  [
    "ada again",
    { ways: { short: SIDE, all: { ...HERE, half: 1, at: downAt(3) } }, ...note("checkpoint") },
  ],
  ["ben again", { ways: { short: SIDE, all: ALL_FIVE } }],
  [
    "right",
    { ways: { short: SIDE, all: { ...ALL_FIVE, result: 1 } }, ...lights(3, 5), ...note("later") },
  ],
  ["place", { ...lights(2), ...note("late") }],
  ["name", note("history")],

  ["away", { ...only(AWAY), rows: OF_PEOPLE }],
  ["memory again", { memory: 1, ...note("first") }],
  ["cem", { lines: OF_PEOPLE, ...lights(6, 7), ...note("first") }],
  ["second crash", { memory: 0, ...lights(6, 7), ...note("open") }],
  ["all again", { ...only(HERE_7) }],
  ["all down", { ...only({ ...HERE_7, at: downAt(7) }) }],
  ["cem back", { ...only({ ...HERE_7, at: endOf("all", 7) }) }],
  ["seventy", { ...only({ ...HERE_7, at: endOf("all", 7), result: 1 }), ...note("oldest") }],

  ["once more", { ...only(AWAY), rows: STORY.length, ...note("middle") }],
  ["one step", { ...only({ ...HERE_7, at: upAt(7, 7) }), ...note("middle") }],
  ["its line", { lines: STORY.length, ...lights(8), ...note("middle") }],
  ["third crash", { ...only(AWAY), ...lights(8) }],
  ["the same", { ...only(HERE_8) }],
  ["down again", { ...only({ ...HERE_8, at: downAt(8) }) }],
  ["back again", { ...only({ ...HERE_8, at: endOf("all", 8) }), ...note("twice") }],
  ["seventy again", { ...only({ ...HERE_8, at: endOf("all", 8), result: 1 }), ...note("end") }],

  ["leaves", { ...only(AWAY), lines: OF_PEOPLE }],
  [
    "own",
    {
      rows: OF_PEOPLE,
      ways: ended(OF_PEOPLE),
      free: 1,
      lights: linesBefore(OF_PEOPLE),
      ...note("own"),
    },
  ],
]);

/** A way that comes has its new state from the start, and a way that goes keeps its old state. */
function wayBetween(before: WayShot, after: WayShot, k: number): WayShot {
  const strength = mix(before.strength, after.strength, smoother(k));
  if (before.strength === 0 && k > 0) {
    return { ...after, strength };
  }
  if (after.strength === 0) {
    return { ...before, strength };
  }
  // The page has a soft start and a soft end at each stop.
  return { ...mixAll(before, after, smoother(k)), at: mix(before.at, after.at, k) };
}

export const FILM = filmWith(
  SHOTS,
  (before, after, k): Shot => ({
    ...mixAll(before, after, smoother(k)),
    lines: mix(before.lines, after.lines, k),
    ways: {
      short: wayBetween(before.ways.short, after.ways.short, k),
      all: wayBetween(before.ways.all, after.ways.all, k),
    },
  }),
);

/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;
