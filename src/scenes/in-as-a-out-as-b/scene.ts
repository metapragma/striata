import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { model, type SwitchModel, type SwitchParams } from "./math";
import { ANSWERS } from "./math/draw";
import { MOST, shotOf } from "./math/film";
import { PROGRAMS } from "./math/machine";
import { Overlay } from "./overlay";

type SwitchBeat = Beat<SwitchParams, SwitchModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: SwitchBeat["caption"]): SwitchBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: SwitchBeat["caption"]): SwitchBeat => ({
  duration,
  caption,
});
/** A value that only a click in the picture sets. */
const picked = (max: number) =>
  ({ initial: 0, snap: true, control: { kind: "direct", min: 0, max } }) as const;
/** Beats in which the person cannot set a value yet. */
const quiet = (beats: readonly SwitchBeat[]): readonly SwitchBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const runs = "The game runs, step after step.";
const rings = "The timer rings: the game stops.";
const says = "A note says: go on with step 9.";
const works = "The kernel uses the game's pile.";
const back = "A return takes the top note.";
const goesOn = "So the game goes on at step 9.";

const again = "Step 10. The timer rings again.";
const picks = "Now the kernel picks the music.";
const waits = "The music waits: it has two notes.";
const calls = "So it calls a function: switch.";
const leaves = "The call leaves a note, as always.";
const moves = "In switch, the CPU changes piles.";
const ask = "The call returns. Who goes on?";
const reply = ({ said }: SwitchModel): string =>
  said === null
    ? "The music: the CPU is on its pile."
    : said === "Music"
      ? "Yes, the CPU is on the music's pile."
      : "No, the CPU is on the music's pile.";
const takes = "The return takes the top note.";
const next = "Then the kernel returns to step 5.";
const inOut = "In as the game, out as the music.";

const open = "The game's call did not return yet.";
const forMusic = "The timer rings: the music stops.";
const same = "The same call, the same move.";
const old = "Now the game's call returns.";
const eleven = "The game goes on at step 11.";
const noGap = "The game sees no gap: 10, then 11.";

const key = "A key press stops the game, too.";
const starts = "The kernel makes a program: mail.";
const empty = "Its pile is new, and empty.";
const none = "A return would find no note here.";
const byHand = "So the kernel writes two notes.";
const asIf = "As if it had stopped before step 1.";
const too = "Now switch can go to the mail.";
const first = "The mail starts with a return.";
const like = "After that, it is like the others.";

const mailStops = "The timer rings: the mail stops.";
const mailCalls = "The kernel calls switch for it.";
const alike = "Now all three piles are alike.";
const explore = ({ turn }: SwitchModel): string => {
  if (turn === null) {
    return "Choose where the CPU goes.";
  }
  const program = turn.to.toLowerCase();
  return turn.from === turn.to
    ? `It stays: the ${program} goes on at ${turn.step}.`
    : `The ${program} goes on at step ${turn.step}.`;
};

/**
 * Why a function is called for one program and returns for another one. Each program has a pile of
 * notes that say where to go on, and the CPU stands on one pile. A return takes the top note. The
 * switch only moves the CPU to another pile, and there an older call has left its note.
 */
export const scene = defineScene<SwitchParams, SwitchModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    next: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: ask, min: 1, max: ANSWERS.length, options: [...ANSWERS] },
    },
    from: picked(PROGRAMS.length),
    to: picked(PROGRAMS.length),
    music: picked(MOST),
    game: picked(MOST),
    mail: picked(MOST),
  },
  steps: [
    {
      id: "return",
      title: "The timer rings",
      controls: [],
      beats: [
        rest(1.4, runs),
        go(0.5, "step 8", runs),
        rest(0.7, runs),
        go(1.1, "it rings", rings),
        rest(1.4, rings),
        go(0.5, "words", says),
        rest(2.8, says),
        go(0.4, "it works", works),
        rest(1.8, works),
        go(1.1, "back", back),
        rest(1.4, back),
        rest(2.3, goesOn),
      ],
    },
    {
      id: "call",
      title: "A call",
      controls: ["next"],
      beats: [
        ...quiet([
          go(0.5, "step 10", again),
          rest(0.6, again),
          go(1.1, "it rings again", again),
          rest(0.6, again),
          go(0.6, "it picks", picks),
          rest(2, picks),
          rest(2.2, waits),
          rest(2.5, calls),
          go(1, "it calls", leaves),
          rest(1.4, leaves),
          go(1.4, "it moves", moves),
          go(0.4, "map", moves),
          rest(2.4, moves),
          go(0.5, "ask", ask),
        ]),
        { ...rest(12, ask), ask: "next" as const },
        go(0.6, "answer", reply),
        rest(1.9, reply),
        go(1.1, "first return", takes),
        rest(1.2, takes),
        go(1.1, "music", next),
        rest(1.3, next),
        go(0.5, "step 6", inOut),
        rest(3.4, inOut),
      ],
    },
    {
      id: "old",
      title: "The other call",
      controls: [],
      beats: [
        go(0.7, "still open", open),
        rest(3.4, open),
        go(1.1, "music stops", forMusic),
        rest(1.4, forMusic),
        go(1, "music calls", same),
        go(1.4, "it moves back", same),
        rest(0.4, same),
        go(1.1, "old call", old),
        rest(1.2, old),
        go(1.1, "game", eleven),
        rest(1.2, eleven),
        rest(2.2, noGap),
        go(0.5, "step 12", noGap),
        rest(0.4, noGap),
      ],
    },
    {
      id: "new",
      title: "A new program",
      controls: [],
      beats: [
        go(1.1, "key", key),
        rest(1.2, key),
        go(0.7, "mail comes", starts),
        rest(1.8, starts),
        rest(2.4, empty),
        rest(2.7, none),
        go(0.9, "by hand", byHand),
        rest(1.7, byHand),
        rest(3, asIf),
        go(1, "game calls", too),
        go(1.4, "it moves on", too),
        go(1.1, "mail returns", first),
        go(1.1, "mail", first),
        rest(0.7, first),
        go(0.5, "step 2", like),
        rest(1.9, like),
      ],
    },
    {
      id: "choose",
      title: "You choose the pile",
      controls: ["from", "to", "music", "game", "mail"],
      beats: [
        ...quiet([
          go(1.1, "mail stops", mailStops),
          rest(1, mailStops),
          go(1, "mail calls", mailCalls),
          rest(1.1, mailCalls),
          go(0.6, "alike", alike),
          rest(1.6, alike),
          go(0.5, "try", explore),
        ]),
        rest(6, explore),
      ],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
