import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { ANSWERS, BOXES, isRow, type MarksModel, type MarksParams, model, WORKS } from "./math";
import { shotOf } from "./math/film";
import { looksFor } from "./math/locks";
import { Overlay } from "./overlay";

type MarksBeat = Beat<MarksParams, MarksModel>;
type Caption = MarksBeat["caption"];

/** The picture goes to a shot. The film has the soft start and the soft end. */
const go = (duration: number, shot: string, caption: Caption): MarksBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): MarksBeat => ({ duration, caption });
/** The person is outside here, so a new wish can come at once. */
const set = (shot: string, caption: Caption): MarksBeat => go(0.05, shot, caption);

const shop = "A shop has two tables with rows.";
const locks = "Ada locks the hat to change it.";
const wants = "Ben wants to add up all prices.";
const search = "Is a row in the table locked?";
const found = `${looksFor("hat")} looks, and he finds Ada's lock.`;

const wayIn = "So Ada leaves marks on her way in.";
const marks = "They say: I change a row in here.";
const first = "First, Ben marks the shop, too.";
const second = "At the table, Ada's mark stops him.";
const name = "He did not look at a single row.";

const price = "Ada is done: the hat costs 35.";
const row = "First, her lock on the row goes.";
const last = "Then her marks, from inside out.";
const all = "Now Ben gets one lock on all rows.";
const both = "Now Ben's lock stops Ada.";

const again = "A new day: Ada changes the hat.";
const belt = "Ben wants to change the belt.";
const ask = "Does Ada's mark stop him?";
const reply = ({ said }: MarksModel): string =>
  `${said === "No" ? "Right, no" : "No"}. Two marks always fit.`;
const other = "Each of them has another row.";
const same = "And if he wants the hat, like Ada?";
const waits = "Then he waits at the hat itself.";

const reads = "What if Ada only reads the hat?";
const readers = "Then Ben can read all rows, too.";
const changes = "But to change all, he must wait.";
const bothRead = "On one box, two fit if both read.";
const twoMarks = "Two marks fit, even to change.";

const explore = ({ own }: MarksModel): string => {
  if (own === null) {
    return "What does Ben want? Click a box.";
  }
  const { box, stop, works, sameTable } = own;
  if (stop === null) {
    return sameTable && !(isRow(box) && box !== "hat")
      ? "Both only read, so nobody waits."
      : `Nobody waits: another ${sameTable ? "row" : "table"}.`;
  }
  return isRow(stop) ? "Ben waits at the hat itself." : `Ben waits: Ada ${works.Ada} inside.`;
};

const direct = (max: number) =>
  ({ initial: 0, snap: true, control: { kind: "direct", min: 0, max } }) as const;

/**
 * A person who wants a row leaves a mark on each box around it, and then locks the row. So a person who
 * wants the whole table needs no look at the rows. The marks say if somebody reads or changes inside.
 */
export const scene = defineScene<MarksParams, MarksModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    says: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: ask, min: 1, max: ANSWERS.length, options: [...ANSWERS] },
    },
    ada: direct(WORKS.length),
    ben: direct(WORKS.length),
    box: direct(BOXES.length),
  },
  steps: [
    {
      id: "row",
      title: "One row, or the whole table",
      controls: [],
      beats: [
        rest(2.4, shop),
        go(1.6, "Ada locks", locks),
        rest(2.4, locks),
        go(1.2, "Ben wants", wants),
        rest(3, wants),
        go(3.4, "looks", search),
        rest(0.4, search),
        go(0.6, "found", found),
        rest(3.4, found),
      ],
    },
    {
      id: "marks",
      title: "A mark on each box around it",
      controls: [],
      beats: [
        go(0.9, "out", wayIn),
        set("with marks", wayIn),
        go(0.7, "Ada at the shop", wayIn),
        go(0.9, "Ada at the table", wayIn),
        go(1.4, "Ada at the hat", wayIn),
        rest(0.6, wayIn),
        go(0.6, "marks", marks),
        rest(3, marks),
        go(1.6, "Ben marks the shop", first),
        rest(3, first),
        go(0.6, "Ben waits", second),
        rest(3, second),
        go(0.6, "name", name),
        rest(3, name),
      ],
    },
    {
      id: "out",
      title: "From the inside out",
      controls: [],
      beats: [
        go(0.8, "new price", price),
        rest(1.4, price),
        go(1.2, "row first", row),
        rest(3, row),
        go(1.8, "marks last", last),
        rest(0.8, last),
        go(1.2, "Ben has all", all),
        rest(2.4, all),
        go(0.6, "one lock", all),
        rest(2.2, all),
        go(1.3, "Ada comes again", both),
        rest(0.3, both),
        go(0.5, "Ada waits", both),
        rest(3, both),
      ],
    },
    {
      id: "two",
      title: "Two marks on one table",
      controls: ["says"],
      beats: [
        ...[
          go(0.8, "next day", again),
          set("next day, belt", again),
          go(1.6, "Ada again", again),
          rest(0.4, again),
          go(1.2, "Ben, belt", belt),
          rest(1.8, belt),
          go(0.5, "ask", ask),
        ].map((beat) => ({ ...beat, controls: [] })),
        { ...rest(10, ask), ask: "says" as const },
        go(1, "other row", reply),
        rest(2.2, reply),
        rest(2, other),
        go(0.9, "Ben out of the belt", same),
        set("Ben, hat", same),
        rest(1.6, same),
        go(1.6, "Ben at the hat", waits),
        rest(0.2, waits),
        go(0.5, "same row", waits),
        rest(2.8, waits),
      ],
    },
    {
      id: "read",
      title: "Read or change",
      controls: [],
      beats: [
        go(0.8, "third day", reads),
        set("third day, read", reads),
        go(1.4, "Ada reads", reads),
        rest(1.2, reads),
        go(1.6, "Ben reads", readers),
        rest(2.4, readers),
        go(1, "Ben out", changes),
        set("Ben out, change", changes),
        go(1.2, "Ben comes again", changes),
        rest(0.4, changes),
        go(0.5, "Ben changes", changes),
        rest(2, changes),
        go(0.5, "both read", bothRead),
        rest(2.4, bothRead),
        go(0.6, "two marks", twoMarks),
        rest(3, twoMarks),
      ],
    },
    {
      id: "try",
      title: "Say what Ben wants",
      controls: ["ada", "ben", "box"],
      beats: [
        ...[
          go(0.8, "last day", explore),
          set("last day, hat", explore),
          go(1.2, "try", explore),
        ].map((beat) => ({ ...beat, controls: [] })),
        rest(5, explore),
      ],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
