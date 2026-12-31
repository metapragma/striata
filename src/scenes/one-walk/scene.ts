import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { ANSWERS, model, type WalkModel, type WalkParams } from "./math";
import { shotOf } from "./math/film";
import { CASES } from "./math/steps/choose";
import { KEYS } from "./math/tables";
import { RULE_IDS, SET_IDS } from "./math/walk";
import { Overlay } from "./overlay";

type WalkBeat = Beat<WalkParams, WalkModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: WalkBeat["caption"]): WalkBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: WalkBeat["caption"]): WalkBeat => ({ duration, caption });
const closed = (beats: readonly WalkBeat[]): WalkBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const pilot = "An id is one pilot in both tables.";
const join = "Which language is on which flight?";
const belong = "Equal ids belong together.";
const sort = "Sort both tables by id.";
const close = "Now equal ids are close together.";
const can = "Can one walk find every pair?";

const memory = "Hold one row of each in memory.";
const equal = "Equal ids: this is a pair.";
const again = "The next flight is a pair too.";
const smaller = ({ asked: { left, right } }: WalkModel): string =>
  `Now ${left} is smaller than ${right}.`;
const which = "Which side moves on now?";
const reply = ({ guess }: WalkModel): string =>
  `${guess === "right" ? "Yes, the" : guess === "wrong" ? "No, the" : "The"} left side moves on.`;
const later = ({ asked: { right } }: WalkModel): string =>
  `All later flights have ${right} or more.`;
const nothing = ({ asked: { left } }: WalkModel): string => `So ${left} can match nothing later.`;

const next = ({ asked: { right } }: WalkModel): string => `${right} and ${right} are a pair.`;
const always = "The smaller id always moves on.";
const nextSmaller = ({ alone: { left, met } }: WalkModel): string =>
  `Now ${left} is smaller than ${met}.`;
const alone = ({ alone: { left } }: WalkModel): string => `${left} leaves without a partner.`;
const other = "Now the right side is smaller.";
const either = ({ alone: { right } }: WalkModel): string => `So ${right} has no partner either.`;
const nextPair = ({ group: { id } }: WalkModel): string => `${id} and ${id} are a pair.`;

const twice = ({ group: { id, left } }: WalkModel): string =>
  `${id} is there ${left} times on each side.`;
const end = ({ group: { id } }: WalkModel): string => `Then all flights with ${id} are gone.`;
const late = ({ group: { id } }: WalkModel): string => `The next ${id} comes too late.`;
const loses = ({ lost }: WalkModel): string => `The walk loses ${lost} pairs.`;
const again50 = ({ group: { id } }: WalkModel): string => `New try, from the first ${id}.`;
const readOn = ({ group: { id } }: WalkModel): string => `Read on while the id is ${id}.`;
const keep = ({ group: { id } }: WalkModel): string => `Keep them: another ${id} may come.`;
const meets = ({ group: { id } }: WalkModel): string => `Each ${id} at the left meets them all.`;
const times = ({ group: { left, right } }: WalkModel): string =>
  `${left} times ${right} rows give ${left * right} pairs.`;

const over = "No flight is left: the join can end.";
const all = ({ pairs }: WalkModel): string => `One walk found all ${pairs} pairs.`;
const once = "It read each row only one time.";
const name = "Two lists merge: a merge join.";
const price = "But unsorted tables need a sort.";
const own = "And the sort has its own cost.";
const fit = "The kept rows must fit in memory.";
const only = "It joins only on equal ids.";

const instead = "Equal ids: let both sides move on.";
const worse = ({ rule: { lost } }: WalkModel): string => `Then the walk loses ${lost} pairs.`;
const better = ({ rule }: WalkModel): string =>
  rule.chosen
    ? `${rule.words[0]?.toUpperCase()}${rule.words.slice(1)}: ${rule.lost} pairs lost.`
    : "Which rule loses no pair?";

const ids = "Now take each id only one time.";
const union = "The same walk can write a union.";
const toEnd = "It goes on to the end of both.";
const both = "Or only the ids on both sides.";
const onlyLeft = "Or ids that only the left side has.";
const writes = ({ set }: WalkModel): string => {
  if (!set.chosen) {
    return "Choose what the walk writes.";
  }
  const words = {
    union: "Union: all",
    intersection: "On both sides:",
    difference: "Only at the left:",
  } as const;
  return `${words[set.id]} ${set.ids} ids.`;
};

/**
 * Two sorted lists go past the memory, one row at a time. A line between two equal
 * ids is a pair of the join, and it stays with its rows.
 */
export const scene = defineScene<WalkParams, WalkModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: which,
        min: 1,
        max: ANSWERS.length,
        options: ANSWERS,
      },
    },
    rule: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: RULE_IDS.length } },
    set: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: SET_IDS.length } },
  },
  steps: [
    {
      id: "sort",
      title: "Sort both tables",
      controls: [],
      beats: [
        rest(2.2, pilot),
        rest(2.3, join),
        go(1.2, "lines", belong),
        rest(0.7, belong),
        ...KEYS.left.slice(1).map((_, i) => go(0.5, `sort ${i + 1}`, sort)),
        rest(2.2, close),
        go(0.6, "sorted", can),
        rest(1.5, can),
      ],
    },
    {
      id: "fronts",
      title: "One row of each table",
      controls: ["guess"],
      beats: [
        ...closed([
          go(1.4, "stop 1", memory),
          rest(0.9, memory),
          go(0.6, "pair 1", equal),
          rest(1.3, equal),
          go(0.8, "stop 2", again),
          go(0.5, "pair 2", again),
          rest(0.8, again),
          go(0.8, "stop 3", smaller),
          rest(1.1, smaller),
        ]),
        { ...rest(7, which), ask: "guess" as const },
        rest(2.1, reply),
        go(0.8, "later", later),
        rest(1.5, later),
        rest(2.1, nothing),
      ],
    },
    {
      id: "walk",
      title: "The smaller id moves on",
      controls: [],
      beats: [
        go(0.8, "stop 4", next),
        go(0.5, "pair 4", next),
        rest(0.4, next),
        // At equal ids, the right side moves on. The rule about the smaller id comes after that.
        go(0.8, "stop 5", next),
        rest(1.8, always),
        go(0.8, "stop 6", always),
        rest(1.95, nextSmaller),
        go(0.8, "stop 7", alone),
        rest(1.3, alone),
        rest(2.1, other),
        go(0.8, "stop 8", either),
        rest(1.2, either),
        go(0.5, "pair 8", nextPair),
        rest(1, nextPair),
      ],
    },
    {
      id: "repeats",
      title: "The same id two times",
      controls: [],
      beats: [
        go(0.8, "stop 9", twice),
        go(0.5, "pair 9", twice),
        rest(1, twice),
        go(0.8, "flights end", end),
        rest(1.5, end),
        go(0.8, "too late", late),
        rest(1.2, late),
        rest(1.8, loses),
        go(1.3, "again", again50),
        rest(0.9, again50),
        go(0.8, "group 1", readOn),
        rest(1.1, readOn),
        rest(2.2, keep),
        go(0.6, "group 1, lines", meets),
        go(0.8, "group 2", meets),
        go(0.6, "group 2, lines", meets),
        rest(0.4, meets),
        go(0.5, "block", times),
        rest(1.7, times),
      ],
    },
    {
      id: "end",
      title: "Each row one time",
      controls: [],
      beats: [
        go(0.9, "over", over),
        rest(1.4, over),
        go(1.3, "all pairs", all),
        rest(1.2, all),
        go(0.5, "one read", once),
        rest(1.8, once),
        rest(2.4, name),
        go(0.5, "price", price),
        rest(1.7, price),
        rest(2.1, own),
        go(0.5, "limits", fit),
        rest(2.4, fit),
        go(0.5, "only equal", only),
        rest(2.6, only),
      ],
    },
    {
      id: "rules",
      title: "What to do at equal ids",
      controls: ["rule"],
      beats: [
        ...closed([go(1, "rule", instead), rest(1.9, instead), rest(2, worse)]),
        rest(4.5, better),
      ],
    },
    {
      id: "sets",
      title: "The same walk, other results",
      controls: ["set"],
      beats: [
        // The rule that the person chose stays until its picture is away.
        { ...go(1.3, "only ids", ids), controls: ["rule"] },
        ...closed([
          rest(0.9, ids),
          ...CASES.slice(1).map((_, n) => go(0.45, `union ${n + 1}`, union)),
          go(0.45, "union", toEnd),
          rest(1.8, toEnd),
          go(0.7, "intersection", both),
          rest(1.4, both),
          go(0.7, "difference", onlyLeft),
          rest(1.6, onlyLeft),
          go(0.05, "set", writes),
        ]),
        rest(4, writes),
      ],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
