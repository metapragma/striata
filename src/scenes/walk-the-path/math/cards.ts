/** The copies in the memory, and the lines between them. A line joins two equal numbers. */
import { boxAt, type Spot, textIn, wire } from "../../../math/cards";
import {
  between,
  type Dot,
  edgesOf,
  inkOn,
  type Label,
  type Line,
  type Place,
  type Surface,
  visible,
} from "../../../math/drawing";
import { mix, smooth, smoother, within } from "../../../math/motion";
import {
  blockOf,
  blockThing,
  contentOf,
  fileThing,
  isFile,
  namesIn,
  numberOf,
  type Path,
  readsOf,
  THINGS,
  type Thing,
  wordsOfPath,
} from "./disk";
import { type Moment, PATHS, type Shot } from "./film";
import type { Form, Room } from "./form";
import type { Tone } from "./tones";

/** What a text, a card and a line keep if they are not on the way of the path. */
const QUIET = { text: 0.6, card: 0.5, line: 0.35 } as const;
/** The parts of a read: the copy comes, then its words show, then a line goes to it. */
const COMES = [0, 0.7] as const;
const WORDS = [0.7, 0.9] as const;
export const LINE = [0.7, 1] as const;

export const toneOf = (thing: Thing): "file" | "block" => (isFile(thing) ? "file" : "block");
export function roomOf(rooms: Readonly<Record<Thing, Room>>, thing: Thing): Room {
  const room = rooms[thing];
  if (room === undefined) {
    throw new Error(`The picture has no place for ${thing}.`);
  }
  return room;
}

/** A number of a shot, on its way from one shot to the next one. */
export const nowIn =
  ({ before, after, k }: Moment) =>
  (of: (shot: Shot) => number): number =>
    mix(of(before), of(after), smoother(k));

/** A text in a card. */
interface Written {
  readonly words: string;
  readonly spot: Spot;
  /** The thing whose number is at the end of the words. */
  readonly leadsTo: Thing | null;
  /** The path that ends with this name. */
  readonly path: Path | null;
}

/** What stands in a card: its own name, and then what it says. */
function writtenIn(form: Form, thing: Thing): readonly Written[] {
  const kind = toneOf(thing);
  const number = numberOf(thing);
  const own = {
    words: thing,
    spot: form.name[kind],
    leadsTo: null,
    path: null,
  } as const;
  if (kind === "file") {
    const block = blockThing(blockOf(number));
    return [own, { ...own, words: block, spot: form.says, leadsTo: block }];
  }
  const content = contentOf(number);
  if (typeof content === "string") {
    return [own, { ...own, words: content, spot: form.words }];
  }
  const [right, down] = form.next;
  return [
    own,
    ...namesIn(number).map(
      ({ name, file }, i): Written => ({
        words: `${name} ${file}`,
        spot: { ...form.words, x: form.words.x + i * right, down: form.words.down + i * down },
        leadsTo: fileThing(file),
        // On this disk, no two files have the same name.
        path: PATHS.find((path) => path.at(-1) === name) ?? null,
      }),
    ),
  ];
}

interface CardText {
  readonly text: Label<Tone>;
  readonly path: Path | null;
}
export interface Card {
  readonly thing: Thing;
  /** The copy is on its way from the disk to the memory. */
  readonly comes: boolean;
  readonly surface: Surface<Tone>;
  readonly ink: "dark" | "text";
  readonly texts: readonly CardText[];
}

const isThere = (shot: Shot, ...things: readonly Thing[]): boolean =>
  things.every((thing) => shot.there[thing] === 1);

/** 1: the path does not need this thing. */
const isOff = (thing: Thing) => (shot: Shot) => (readsOf(shot.path).includes(thing) ? 0 : 1);

/** How strong a line is: in full if the way of the path goes along it. */
function lineIn(shot: Shot, from: Thing, to: Thing): number {
  if (!isThere(shot, from, to)) {
    return 0;
  }
  return isOff(from)(shot) + isOff(to)(shot) === 0 ? 1 : QUIET.line;
}

export function cardsOf(
  form: Form,
  moment: Moment,
): {
  readonly cards: readonly Card[];
  readonly lines: readonly Line<Tone>[];
  readonly dots: readonly Dot<Tone>[];
} {
  const { before, after, k } = moment;
  const now = nowIn(moment);

  const textAt = (
    thing: Thing,
    { words, spot }: Written,
    ink: "dark" | "text",
    strength: number,
  ): Label<Tone> => {
    const { at, size } = roomOf(form.cards, thing);
    return textIn<Tone>(`${thing}: ${words}`, at, size[0], spot, words, ink, strength);
  };

  const cards = THINGS.map((thing): Card => {
    const [was, is] = [isThere(before, thing), isThere(after, thing)];
    const comes = is && !was;
    const [place, card] = [roomOf(form.disk.places, thing), roomOf(form.cards, thing)];
    const way = comes ? smoother(within(k, ...COMES)) : 1;
    const light = comes ? (after.bright[thing] ?? 0) : now(({ bright }) => bright[thing] ?? 0);
    // A copy that is in the memory stays there: no shot takes one away.
    const isIn = is ? 1 : 0;
    const shown = comes ? smooth(within(k, ...WORDS)) : isIn;
    const off = now(isOff(thing));
    const ink = inkOn(light);
    return {
      thing,
      comes,
      ink,
      surface: boxAt<Tone>(
        `card ${thing}`,
        between(place.at, card.at, way),
        between(place.size, card.size, way),
        form.radius,
        toneOf(thing),
        {
          light,
          strength: (comes ? smooth(within(k, 0, 0.15)) : isIn) * mix(1, QUIET.card, off),
        },
      ),
      texts: writtenIn(form, thing).map((written) => {
        const { path } = written;
        const aside = path === null ? 0 : now((shot) => shot.aside[wordsOfPath(path)] ?? 0);
        const quiet = mix(1, QUIET.text, Math.max(aside, off));
        return { text: textAt(thing, written, ink, shown * quiet), path };
      }),
    };
  });

  /** The end of a line at a card, beside the number of a text in this card. */
  const endAt = (thing: Thing, written: Written, side: "in" | "out"): Place => {
    const { at, size } = roomOf(form.cards, thing);
    const text = textAt(thing, written, "text", 1);
    const [out, away] = side === "out" ? [1, 1] : [0, -1];
    return form.leaves === "sideways"
      ? [at[0] + out * size[0] + away, text.at[1]]
      : [edgesOf(text)[1] - 0.25 * text.size, at[1] + out * size[1] + away];
  };
  const wires = THINGS.flatMap((from) =>
    writtenIn(form, from).flatMap((written) => {
      const to = written.leadsTo;
      const [own] = to === null ? [] : writtenIn(form, to);
      if (to === null || own === undefined) {
        return [];
      }
      const comes = !isThere(before, from, to) && isThere(after, from, to);
      const strength = comes
        ? lineIn(after, from, to) * smooth(within(k, LINE[0], LINE[0] + 0.1))
        : now((shot) => lineIn(shot, from, to));
      return [
        wire<Tone>(
          `line ${from}: ${written.words}`,
          endAt(from, written, "out"),
          endAt(to, own, "in"),
          { part: comes ? smooth(within(k, ...LINE)) : 1, strength },
          "text",
          { leaves: form.leaves },
        ),
      ];
    }),
  );
  return {
    cards,
    lines: visible(wires.map(({ line }) => line)),
    dots: visible(wires.flatMap(({ dots }) => dots)),
  };
}
