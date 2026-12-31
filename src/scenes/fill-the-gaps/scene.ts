import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { type GapsModel, type GapsParams, model } from "./math";
import { ANSWERS } from "./math/draw";
import { shotOf } from "./math/film";
import { CLOSED } from "./math/program";
import { Overlay } from "./overlay";

type GapsBeat = Beat<GapsParams, GapsModel>;
type Caption = GapsBeat["caption"];

/** The picture goes to a shot. The film gives the shot its soft start. */
const go = (duration: number, shot: string, caption: Caption): GapsBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): GapsBeat => ({ duration, caption });
/** Beats in which the person cannot set a value yet. */
const quiet = (beats: readonly GapsBeat[]): readonly GapsBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const left = "nextId reads the id of x.";
const leftRest = "All other fields of x: the rest R.";
const right = "loud reads the city of x.";
const rightRest = "Again, all others are a rest: S.";
const pair = "pair gives one x to both functions.";
const equal = "So its two types must be equal.";

const oneNames = "Only the left type names the id.";
const ask = "What must S hold then?";
const reply = ({ guess }: GapsModel): string =>
  guess === 0
    ? "S must hold the id."
    : ANSWERS[guess - 1] === "id"
      ? "Right: S must hold the id."
      : "No: S must hold the id.";
const city = "And R must hold the city.";

const others = "Neither type names the others.";
const shared = "R and S share one new rest: T.";
const facts = "So this is what R and S are.";

const merged = "Now the two types are one.";
const used = "In this call, T is “size: int”.";

const what = "What if nextId has no rest?";
const closed = "Then it allows no other fields.";
const again = "S holds the id, and no other field.";
const absent = "But at the left, the city is absent.";
const error = "No type equals both: a type error.";

const explore = ({ isFirst, clashes, isOpen }: GapsModel): string => {
  if (isFirst) {
    return "Repair it: click “absent” at the left.";
  }
  if (clashes > 0) {
    return `Type error: ${clashes === 1 ? "one field is" : "two fields are"} missing.`;
  }
  return isOpen ? "Equal, with one new rest: T." : "Equal, but no more fields fit.";
};

const direct = (isThere: boolean) =>
  ({ initial: isThere ? 1 : 0, snap: true, control: { kind: "direct", min: 0, max: 1 } }) as const;

/**
 * Two record types side by side, with one row for each name. A field goes along its row into the rest of the
 * other type. What nobody names is one tile over both columns.
 */
export const scene = defineScene<GapsParams, GapsModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: ask, min: 1, max: ANSWERS.length, options: [...ANSWERS] },
    },
    leftCity: direct(CLOSED.left.city),
    leftRest: direct(CLOSED.left.rest),
    rightId: direct(CLOSED.right.id),
    rightRest: direct(CLOSED.right.rest),
  },
  steps: [
    {
      id: "program",
      title: "One x, two functions",
      controls: [],
      beats: [
        rest(2, left),
        go(0.8, "left", left),
        rest(1.2, left),
        go(0.8, "left rest", leftRest),
        rest(2, leftRest),
        go(1, "right", right),
        rest(1.8, right),
        go(0.8, "right rest", rightRest),
        rest(1.6, rightRest),
        go(0.8, "pair", pair),
        rest(2.4, pair),
        go(0.6, "equal", equal),
        rest(3, equal),
      ],
    },
    {
      id: "gaps",
      title: "What is in S?",
      controls: ["guess"],
      beats: [
        ...quiet([
          go(0.6, "one names", oneNames),
          rest(2, oneNames),
          go(0.6, "ask", ask),
          rest(0.4, ask),
        ]),
        { ...rest(12, ask), ask: "guess" as const },
        go(1.6, "id", reply),
        rest(2.8, reply),
        go(1.6, "city", city),
        rest(1.8, city),
      ],
    },
    {
      id: "others",
      title: "What is left",
      controls: [],
      beats: [
        rest(2.4, others),
        go(1.2, "shared", shared),
        rest(2.4, shared),
        go(0.6, "fact R", facts),
        rest(2, facts),
        go(0.6, "fact S", facts),
        rest(2, facts),
        go(0.6, "answer", facts),
        rest(3.4, facts),
      ],
    },
    {
      id: "one",
      title: "One type",
      controls: [],
      beats: [go(1.4, "merged", merged), rest(3.2, merged), go(1, "used", used), rest(3, used)],
    },
    {
      id: "closed",
      title: "Without a rest",
      controls: [],
      beats: [
        go(1.2, "back", what),
        rest(1.6, what),
        go(1, "closed", closed),
        rest(2.4, closed),
        go(1.4, "id again", again),
        rest(3, again),
        go(0.6, "absent", absent),
        rest(2.8, absent),
        go(0.6, "error", error),
        rest(3.4, error),
      ],
    },
    {
      id: "try",
      title: "Your turn",
      controls: ["leftCity", "leftRest", "rightId", "rightRest"],
      beats: [...quiet([go(0.6, "try", explore)]), rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
