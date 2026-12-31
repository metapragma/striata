import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { model, type RestModel, type RestParams } from "./math";
import { ANSWERS } from "./math/draw";
import { FIRST_CALLS, FIRST_RULE, shotOf } from "./math/film";
import { RULES } from "./math/program";
import { Overlay } from "./overlay";

type RestBeat = Beat<RestParams, RestModel>;
type Caption = RestBeat["caption"];

/** The picture goes to a shot. The film gives the shot its soft start. */
const go = (duration: number, shot: string, caption: Caption): RestBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): RestBeat => ({ duration, caption });
/** Beats in which the person cannot set a value yet. */
const quiet = (beats: readonly RestBeat[]): readonly RestBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const code = "setId sets one field of a record.";
const first = "This record has no id. It gets one.";
const second = "This one gets a new id.";
const keep = "All other fields stay as they are.";

const types = "Now we look only at the types.";
const absent = "“Absent”: there is no such field.";
const others = "And there are no other fields.";

const exact = "First try: name id and city.";
const fits = "It fits the first call.";
const refused = "The second call is a type error.";
const runs = "But when we run it, it works.";

const loose = "Second try: name only the id.";
const bothFit = "So both calls fit.";
const lost = "But the output forgets the others.";
const noRead = "So “setId(x).city” is an error.";

const ask = "What must the type also say?";
const reply = ({ guess }: RestModel): string => {
  const isRight = ANSWERS[guess - 1] === "The others stay the same";
  return guess === 0
    ? "In and out share one name: R."
    : isRight
      ? "Right. They share one name: R."
      : "Not enough: they share a name, R.";
};
const finds = "At each call, the compiler finds R.";
const openFirst = "In call 1, R is “city: text”.";
const openSecond = "In call 2, R is “size: int”.";
const kept = "Now “setId(x).city” is a text.";

const anyId = "setId takes any id, or no id.";
const read = "But trimId reads the old id.";
const needs = "So the first call is an error.";

const stack = "A stack has a type like this, too.";
const add = "add takes two ints, and gives one.";
const below = "S is all that lies below.";

const explore = ({ isFirst, errors, isLoose }: RestModel): string => {
  if (isFirst) {
    return "Click a field, or choose a type.";
  }
  if (errors > 0) {
    return "An error: not the same fields.";
  }
  return isLoose ? "Both fit, but it knows only the id." : "Both fit, and it keeps the others.";
};

const direct = (initial: number, max: number) =>
  ({ initial, snap: true, control: { kind: "direct", min: 0, max } }) as const;
const field = (isThere: boolean) => direct(isThere ? 1 : 0, 1);

/**
 * A record as a list of places, one for each name. The function changes one place. All other places are one
 * closed tile with a name, and this tile is the same in the input and in the output.
 */
export const scene = defineScene<RestParams, RestModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: ask, min: 1, max: ANSWERS.length, options: [...ANSWERS] },
    },
    rule: direct(RULES.indexOf(FIRST_RULE), RULES.length - 1),
    firstId: field(FIRST_CALLS[0].id),
    firstCity: field(FIRST_CALLS[0].city),
    firstSize: field(FIRST_CALLS[0].size),
    secondId: field(FIRST_CALLS[1].id),
    secondCity: field(FIRST_CALLS[1].city),
    secondSize: field(FIRST_CALLS[1].size),
  },
  steps: [
    {
      id: "calls",
      title: "Two calls",
      controls: [],
      beats: [
        rest(3.2, code),
        go(0.8, "first", first),
        rest(0.6, first),
        go(1.4, "first out", first),
        rest(1.4, first),
        go(0.8, "second", second),
        rest(0.4, second),
        go(1.4, "second out", second),
        rest(1.2, second),
        go(0.6, "keep", keep),
        rest(2.6, keep),
      ],
    },
    {
      id: "types",
      title: "Only the types",
      controls: [],
      beats: [
        go(0.9, "types", types),
        rest(1.8, types),
        go(0.6, "absent", absent),
        rest(2.2, absent),
        go(0.6, "others", others),
        rest(2.4, others),
      ],
    },
    {
      id: "exact",
      title: "Name id and city",
      controls: [],
      beats: [
        go(1.2, "exact", exact),
        rest(2.2, exact),
        go(0.5, "fits", fits),
        rest(1.6, fits),
        go(0.6, "refused", refused),
        rest(2.8, refused),
        go(0.6, "runs", runs),
        rest(2.8, runs),
      ],
    },
    {
      id: "loose",
      title: "Name only the id",
      controls: [],
      beats: [
        go(0.9, "loose", loose),
        rest(3, loose),
        go(0.5, "both fit", bothFit),
        rest(1.4, bothFit),
        go(0.9, "lost", lost),
        rest(2.6, lost),
        go(0.6, "no read", noRead),
        rest(2.6, noRead),
      ],
    },
    {
      id: "missing",
      title: "What is missing?",
      controls: ["guess"],
      beats: [
        ...quiet([go(0.6, "ask", ask), rest(0.4, ask)]),
        { ...rest(12, ask), ask: "guess" as const },
        go(1.2, "rest", reply),
        rest(2.8, reply),
        go(0.6, "row", finds),
        rest(1.8, finds),
        go(1, "open first", openFirst),
        rest(1.8, openFirst),
        go(1, "open second", openSecond),
        rest(1.8, openSecond),
        go(0.6, "kept", kept),
        rest(2.8, kept),
        go(0.6, "answer", kept),
        rest(3, kept),
      ],
    },
    {
      id: "read",
      title: "Set, or read",
      controls: [],
      beats: [
        go(0.6, "any id", anyId),
        rest(2.6, anyId),
        go(0.8, "read", read),
        rest(2.6, read),
        go(0.6, "needs id", needs),
        rest(3, needs),
      ],
    },
    {
      id: "stack",
      title: "A stack",
      controls: [],
      beats: [
        go(1.8, "stack", stack),
        rest(1.8, stack),
        rest(2.8, add),
        go(0.6, "below", below),
        rest(3.2, below),
      ],
    },
    {
      id: "try",
      title: "Your turn",
      controls: [
        "rule",
        "firstId",
        "firstCity",
        "firstSize",
        "secondId",
        "secondCity",
        "secondSize",
      ],
      beats: [...quiet([go(1.4, "try", explore)]), rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
