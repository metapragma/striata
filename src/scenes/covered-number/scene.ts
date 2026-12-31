import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { MOST, model, OWN, type SumModel, type SumParams, shotOf } from "./math";
import { Overlay } from "./overlay";

type SumBeat = Beat<SumParams, SumModel>;
type Caption = SumBeat["caption"];

/** The picture goes to a shot. The film gives each part its soft start and its soft end. */
const go = (duration: number, shot: string, caption: Caption): SumBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): SumBeat => ({ duration, caption });
const quiet = (beats: readonly SumBeat[]): SumBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const join = "join puts two lists together.";
const length = "Its type has the length: 2 + 1.";
const promise = "The code promises a list of 3.";
const looks = "To add, look at the first one.";
const tile = "A tile? It comes out. Look again.";
const whole = "Empty? Take the second length.";
const three = "3 came out, and 3 was promised.";

const name = "Now a length is only a name: n.";
const zero = "0 + n: the first one is empty.";
const unopened = "So n comes out whole, unopened.";
const agrees = "0 + n is n. The compiler agrees.";

const other = "Now n is the first one: n + 0.";
const ask = "What comes out for n + 0?";
const reply = ({ guess }: SumModel): string => {
  switch (guess) {
    case "waits":
      return "Right: the sum has to wait.";
    case "n":
    case "zero":
      return "No: the sum has to wait.";
    case null:
      return "The sum has to wait.";
  }
};
const nobody = "A tile or empty? Nobody knows.";
const stays = "So n + 0 stays as it is.";
const refused = "The compiler cannot see it is n.";

const value = "Suppose it runs with n = 2.";
const done = "Then nothing waits: 2 comes out.";
const each = "The same for 0, 1 and 3.";
const cannot = "But nobody can try each n.";

const parts = "Here, a proof needs two parts.";
const start = "The start: 0 + 0 is 0.";
const step = "The step: put one tile before n.";
const left = "A tile comes out. n + 0 is left.";
const say = "Say that n + 0 is n for this n.";
const same = "Then it is true for 1 + n, too.";
const all = "So it is true for each n.";
const tool = "A person or a tool must prove it.";
const passes = "With the proof, the code passes.";

const lean = "Lean looks at the second one.";
const leanDone = "In Lean, n + 0 is n at once.";
const leanWaits = "But in Lean, 0 + n has to wait.";

const now = "Now change the picture.";
const explore = ({ fits, total }: SumModel): string =>
  fits ? `The compiler sees it: ${total}.` : "Equal, but this needs a proof.";

/**
 * A length in a type is a row of tiles, and a length without a value is a cover with the name n. The addition looks
 * at one of its two numbers. If this one is covered, it waits, also if the result is the same for each n.
 */
export const scene = defineScene<SumParams, SumModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "What comes out for n + 0?",
        min: 1,
        max: 3,
        options: ["n, as before", "0", "n + 0: the sum has to wait"],
      },
    },
    first: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: MOST } },
    second: { initial: 2, snap: true, control: { kind: "direct", min: 0, max: MOST } },
    cover: { initial: OWN.cover, snap: true, control: { kind: "direct", min: 0, max: 2 } },
    looks: { initial: OWN.looks, snap: true, control: { kind: "direct", min: 0, max: 1 } },
  },
  steps: [
    {
      id: "tiles",
      title: "A length in a type",
      controls: [],
      beats: [
        rest(3.2, join),
        go(0.6, "plus", length),
        rest(1.8, length),
        go(1, "promise", promise),
        rest(2.4, promise),
        go(0.8, "look", looks),
        rest(1.6, looks),
        go(1.5, "one out", tile),
        rest(0.2, tile),
        go(1.5, "two out", tile),
        rest(0.3, tile),
        go(0.5, "empty", whole),
        rest(0.6, whole),
        go(1.7, "whole", whole),
        rest(0.3, whole),
        go(0.8, "three", three),
        rest(2, three),
      ],
    },
    {
      id: "name",
      title: "A length without a value",
      controls: [],
      beats: [
        go(1.2, "name", name),
        rest(3, name),
        go(0.7, "0 + n", zero),
        rest(1.5, zero),
        go(1.7, "n out", unopened),
        rest(0.5, unopened),
        go(0.8, "n is n", agrees),
        rest(2.2, agrees),
      ],
    },
    {
      id: "order",
      title: "The other order",
      controls: ["guess"],
      beats: [
        ...quiet([go(1.6, "n first", other), rest(2.4, other), go(0.4, "ask", ask)]),
        { ...rest(12, ask), ask: "guess" as const },
        go(0.8, "not known", reply),
        rest(1.8, reply),
        ...quiet([
          rest(2.4, nobody),
          go(0.8, "waits", stays),
          rest(2.8, stays),
          go(0.8, "not n", refused),
          rest(3.4, refused),
        ]),
      ],
    },
    {
      id: "run",
      title: "In the run",
      controls: [],
      beats: [
        go(1.6, "value", value),
        rest(1.4, value),
        go(1.3, "run 1", done),
        go(1.3, "run 2", done),
        go(0.9, "run end", done),
        rest(1, done),
        go(0.7, "value 0", each),
        rest(0.7, each),
        go(0.7, "value 1", each),
        rest(0.7, each),
        go(0.7, "value 3", each),
        rest(0.7, each),
        go(0.4, "each n", cannot),
        rest(2, cannot),
      ],
    },
    {
      id: "proof",
      title: "A proof for each n",
      controls: [],
      beats: [
        go(1, "two parts", parts),
        rest(1.4, parts),
        go(1, "start", start),
        rest(0.4, start),
        go(0.8, "start end", start),
        rest(1, start),
        go(1, "step from", step),
        go(1, "step", step),
        rest(1, step),
        go(0.6, "step look", left),
        go(1.6, "step out", left),
        rest(1.4, left),
        go(1, "say", say),
        rest(1.6, say),
        go(0.8, "if", same),
        rest(1.8, same),
        go(0.4, "true", all),
        rest(2.4, all),
        go(0.4, "proof", tool),
        rest(2.6, tool),
        go(0.4, "passes", passes),
        rest(2, passes),
      ],
    },
    {
      id: "rule",
      title: "The addition of another language",
      controls: [],
      beats: [
        go(1.2, "Lean", lean),
        rest(2.6, lean),
        go(1.6, "Lean end", leanDone),
        rest(1.6, leanDone),
        go(1.6, "Lean waits", leanWaits),
        rest(2.4, leanWaits),
      ],
    },
    {
      id: "try",
      title: "Change the picture",
      controls: ["first", "second", "cover", "looks"],
      beats: [...quiet([go(1, "back", now), go(0.8, "try", now)]), rest(5, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
