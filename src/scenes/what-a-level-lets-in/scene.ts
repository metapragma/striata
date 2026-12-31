import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { type LevelModel, type LevelParams, model } from "./math";
import { ANSWERS } from "./math/draw";
import { shotOf } from "./math/film";
import { LEVELS, RULES } from "./math/levels";
import { Overlay } from "./overlay";

type LevelBeat = Beat<LevelParams, LevelModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: LevelBeat["caption"]): LevelBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: LevelBeat["caption"]): LevelBeat => ({
  duration,
  caption,
});
/** A value that only a click in the picture sets. */
const picked = (max: number) =>
  ({ initial: 0, snap: true, control: { kind: "direct", min: 0, max } }) as const;
/** Beats in which the person cannot set a value yet. */
const quiet = (beats: readonly LevelBeat[]): readonly LevelBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const shop = "A shop has two rows.";
const looks = "Ada looks at both prices.";
const book = "Then Ben adds a row: a book.";
const bookIn = "Ben commits this change.";
const cap = "Ben changes the price of the cap.";
const capIn = "Ben commits this change, too.";
const mug = "Now Ben changes the mug.";
const notYet = "This change is not committed.";
const again = "Ada looks again. What is there?";
const depends = "The isolation level decides it.";

const wall = "The level is like a wall.";
const strongest = "Serializable: the highest wall.";
const nothing = "Ada sees the same as before.";
const how = "Ada gets old prices, or Ben waits.";
const stronger = "And this level promises more.";

const weaker = "One level weaker: repeatable read.";
const ask = "What does the standard let in?";
const reply = ({ said }: LevelModel): string =>
  said === null
    ? "A new row can get in."
    : said === "A new row"
      ? "Right: a new row can get in."
      : "No: a new row can get in.";
const same = "The old rows stay the same.";
const oneMore = "But Ada can see one row more.";

const committed = "Read committed: a lower wall.";
const changed = "Now a changed price gets in, too.";
const usual = "All that is committed can get in.";
const uncommitted = "Read uncommitted: no wall is left.";
const open = "Ada sees a price without a commit.";
const back = "Then Ben takes this change back.";
const never = "But Ada still has the price 21.";

const rewind = "Back to repeatable read.";
const may = "The standard only says “may”.";
const less = "A database can let in less.";
const postgres = "PostgreSQL keeps the book out.";

const nothingIn = "Nothing can get in.";
const explore = ({ choice }: LevelModel): string => {
  if (choice === null) {
    return "Choose a level and its rules.";
  }
  const { level, rules } = choice;
  return rules === "The standard"
    ? {
        Serializable: nothingIn,
        "Repeatable read": "A new row can get in.",
        "Read committed": usual,
        "Read uncommitted": "Every change can get in.",
      }[level]
    : {
        Serializable: nothingIn,
        "Repeatable read": postgres,
        "Read committed": usual,
        "Read uncommitted": "PostgreSQL keeps the price 21 out.",
      }[level];
};

/**
 * What each isolation level lets a reader see of other people. Ada looks two times, and Ben makes
 * three changes in between. The level is the height of a wall between the shop and the second look.
 * Each weaker level makes the wall lower by one row, and one more kind of change gets in.
 */
export const scene = defineScene<LevelParams, LevelModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: ask, min: 1, max: ANSWERS.length, options: [...ANSWERS] },
    },
    level: picked(LEVELS.length),
    rules: picked(RULES.length),
  },
  steps: [
    {
      id: "looks",
      title: "Two looks",
      controls: [],
      beats: [
        rest(1.8, shop),
        go(1.1, "first look", looks),
        rest(1.2, looks),
        go(0.8, "book", book),
        rest(1.1, book),
        go(0.4, "book committed", bookIn),
        rest(1.4, bookIn),
        go(0.8, "cap", cap),
        rest(1.6, cap),
        go(0.4, "cap committed", capIn),
        rest(1.6, capIn),
        go(0.8, "mug", mug),
        rest(1.2, mug),
        go(0.5, "open change", notYet),
        rest(1.8, notYet),
        go(0.6, "second look", again),
        rest(2.2, again),
        rest(2.5, depends),
      ],
    },
    {
      id: "strong",
      title: "The strongest level",
      controls: [],
      beats: [
        go(0.9, "wall", wall),
        rest(1.4, wall),
        go(0.6, "serializable", strongest),
        rest(1.8, strongest),
        go(0.8, "nothing in", nothing),
        rest(1.5, nothing),
        go(0.4, "how", how),
        rest(3.4, how),
        go(0.5, "stronger", stronger),
        rest(3.4, stronger),
      ],
    },
    {
      id: "weaker",
      title: "One level weaker",
      controls: ["guess"],
      beats: [
        ...quiet([go(0.8, "repeatable read", weaker), rest(3, weaker), go(0.5, "ask", ask)]),
        { ...rest(12, ask), ask: "guess" as const },
        go(1.1, "book in", reply),
        rest(0.8, reply),
        go(0.6, "old rows", same),
        rest(1.9, same),
        go(0.6, "one more", oneMore),
        rest(3, oneMore),
      ],
    },
    {
      id: "two",
      title: "Two more levels",
      controls: [],
      beats: [
        go(0.9, "read committed", committed),
        rest(1.3, committed),
        go(1.1, "cap in", changed),
        rest(1.2, changed),
        go(0.6, "usual", usual),
        rest(3, usual),
        go(0.9, "read uncommitted", uncommitted),
        rest(1.4, uncommitted),
        go(1.1, "mug in", open),
        rest(1.3, open),
        go(0.8, "back", back),
        rest(1.5, back),
        rest(2.2, never),
      ],
    },
    {
      id: "less",
      title: "The standard and PostgreSQL",
      controls: [],
      beats: [
        go(1.2, "again", rewind),
        rest(1, rewind),
        go(0.4, "may", may),
        rest(3.4, may),
        go(1.2, "less", less),
        rest(1.2, less),
        rest(3.4, postgres),
      ],
    },
    {
      id: "choose",
      title: "You choose the level",
      controls: ["level", "rules"],
      beats: [...quiet([go(0.8, "try", explore)]), rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
