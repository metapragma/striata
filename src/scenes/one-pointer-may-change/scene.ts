import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { ANSWERS, model, OWN, type PointerModel, type PointerParams, shotOf } from "./math";
import { Overlay } from "./overlay";

type PointerBeat = Beat<PointerParams, PointerModel>;
type Caption = PointerBeat["caption"];

/** The picture goes to a shot. The film has the soft start and the soft end. */
const go = (duration: number, shot: string, caption: Caption): PointerBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): PointerBeat => ({ duration, caption });
const quiet = (beats: readonly PointerBeat[]): PointerBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const leads = "p points to a box with a number.";
const reads = "So the program can read it.";
const second = "q = p makes a second pointer.";

const ask = "q writes a text. What does p find?";
const reply = ({ said }: PointerModel): string =>
  said === null
    ? "The text: there is only one box."
    : said === '"cat"'
      ? "Right: there is only one box."
      : "No, the text: there is one box.";
const wrong = "But now the note of p is false.";
const again = "So *p + 1 adds 1 to a text.";

const both = "Can a check change both notes?";
const write = "The write is the same in both calls.";
const apart = "Two boxes: both notes are true.";
const same = "One box: the note of p is false.";

const alone = "Alone, p may change the type.";
const follows = "Its note changes with the box.";
const back = "It can change again and again.";
const freed = "free(p) changes the type, too.";

const share = "share(p) allows a second pointer.";
const fixed = "After share(p), the type is fixed.";
const fits = "A new number is fine.";
const refused = "But a text is refused.";

const explore = ({ own: { wrong: count, changes } }: PointerModel): string =>
  count === 0
    ? changes
      ? "One pointer: its note changes, too."
      : "Still a number: all notes are true."
    : count === 1
      ? "Then the other note is false."
      : `Then the other ${count} notes are false.`;

const direct = (initial: number, min: number, max: number) =>
  ({ initial, snap: true, control: { kind: "direct", min, max } }) as const;

/**
 * Two pointers lead to one box, and each one has a note with the type of the value. A write of another type
 * through one of them makes the other note false. So a type may change only while there is one pointer.
 */
export const scene = defineScene<PointerParams, PointerModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    guess: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: ask, min: 1, max: ANSWERS.length, options: [...ANSWERS] },
    },
    pointers: direct(OWN.pointers, 1, 3),
    writer: direct(OWN.writer, 1, 3),
    value: direct(OWN.value, 0, 1),
  },
  steps: [
    {
      id: "note",
      title: "A pointer has a note",
      controls: [],
      beats: [
        rest(0.8, leads),
        go(1.8, "new", leads),
        rest(3.2, leads),
        go(1.8, "read", reads),
        rest(2.6, reads),
      ],
    },
    {
      id: "two",
      title: "Two pointers to one box",
      controls: ["guess"],
      beats: [
        ...quiet([go(1.8, "copy", second), rest(2.6, second), go(0.8, "ask", ask)]),
        { ...rest(12, ask), ask: "guess" as const },
        go(2.4, "write", reply),
        rest(1.8, reply),
        ...quiet([
          go(0.8, "false", wrong),
          rest(3, wrong),
          go(2, "read again", again),
          rest(3.2, again),
        ]),
      ],
    },
    {
      id: "function",
      title: "One box or two?",
      controls: [],
      beats: [
        go(1.4, "function", both),
        rest(3.4, both),
        go(2.2, "written", write),
        rest(1, write),
        go(0.5, "apart", apart),
        rest(2.8, apart),
        go(0.5, "same", same),
        rest(3.2, same),
      ],
    },
    {
      id: "alone",
      title: "One pointer alone",
      controls: [],
      beats: [
        go(1.8, "alone", alone),
        rest(1.8, alone),
        go(2, "to text", follows),
        rest(2.6, follows),
        go(2, "back", back),
        rest(1.6, back),
        go(1.6, "freed", freed),
        rest(3, freed),
      ],
    },
    {
      id: "share",
      title: "Many pointers, one type",
      controls: [],
      beats: [
        go(1.6, "share", share),
        go(1.2, "is shared", share),
        rest(3, share),
        go(1.6, "second", fixed),
        rest(1.4, fixed),
        go(2, "same type", fits),
        rest(2.2, fits),
        go(1.4, "refused", refused),
        rest(3.8, refused),
        go(0.5, "lists", refused),
        rest(3.4, refused),
      ],
    },
    {
      id: "try",
      title: "Set the pointers and the write",
      controls: ["pointers", "writer", "value"],
      beats: [...quiet([go(1.4, "try", explore)]), rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
