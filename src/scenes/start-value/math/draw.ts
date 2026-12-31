/** The picture of a shot, in one of the two forms. */
import {
  type Area,
  type Drawing,
  edgesOf,
  type Label,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { within } from "../../../math/motion";
import { areaOf, HALF_WORD, noteLines, type Pill, piece, pillsOf } from "../../../math/parts";
import { type Calls, CELLS, FIRST, MOST_PLACES, onceMore } from "./counts";
import { NOTE_IDS, NOTES, type Shot } from "./film";
import type { Form } from "./form";
import type { Tone } from "./tones";

/** The answers to the question: start values. */
export const ANSWERS = ["0", "1", "3"] as const;
const PLACES = Array.from({ length: MOST_PLACES + 1 }, (_, places) => `${places}`);
const BUTTONS = ["Ada bakes", "Ben takes"] as const;

/** The left end of the cell k. It can be between two cells. */
const leftOf = ({ half, next }: Form, k: number): number => -half + (k - 1) * next;

/**
 * The cell k is the loaf k, or the person k. It is closed, then it may be done, then the first one
 * has done it, and then the second one, too.
 */
function cellOf(form: Form, { ahead, behind, start }: Shot, k: number) {
  const { y, cell, radius, number } = form;
  const left = leftOf(form, k);
  const outline: readonly Place[] = piece(left, left + cell[0], y, cell[1], radius);
  const reached = (count: number) => within(count, k - 1, k);
  const [isOpen, isAhead, isBehind] = [reached(behind + start), reached(ahead), reached(behind)];
  const surface = (key: string, tone: Tone, light: number, strength: number): Surface<Tone> => ({
    key: `cell ${k} ${key}`,
    outline,
    tone,
    light,
    strength,
  });
  return {
    surfaces: [
      surface("closed", "closed", 0, 1),
      surface("ahead", "ahead", isAhead, isOpen),
      surface("behind", "behind", 1, isBehind),
    ],
    text: typeset<Tone>(
      `cell ${k}`,
      [left + cell[0] / 2, y + HALF_WORD * number],
      `${k}`,
      isAhead > 0
        ? { from: "text", to: "dark", k: isAhead }
        : { from: "muted", to: "text", k: isOpen },
      "note",
      { size: number },
    ),
  };
}

/**
 * The shelf with its places, or the room: it goes from the first loaf that is not taken to the last
 * free place. So it is always as long as the start value, and it moves on with each loaf that is taken.
 */
function placesOf(form: Form, { behind, start, places }: Shot): Surface<Tone> {
  const { y, cell, radius, around } = form;
  const left = leftOf(form, behind + 1) - around[0];
  const right = leftOf(form, Math.min(CELLS, behind + start)) + cell[0] + around[0];
  return {
    key: "places",
    outline: piece(left, Math.max(left, right), y, cell[1] + 2 * around[1], radius + around[1] / 2),
    tone: "room",
    light: 0,
    // Without a place, there is no shelf.
    strength: places * within(start, 0, 0.5),
  };
}

/**
 * Two people stand at their next cell: the first one above the row, the second one below it. For the
 * bread, they are Ada and Ben. For the room, they are the next one who goes in and who comes out.
 */
function peopleOf(form: Form, shot: Shot): readonly Label<Tone>[] {
  const { ahead, behind, start, room } = shot;
  // Also on the way, nobody waits in front of a free place.
  const aheadWaits = shot.aheadWaits * (1 - within(start + behind - ahead, 0, 0.5));
  const { above, below, size } = form.name;
  const nameOf = (
    tone: "ahead" | "behind",
    name: string,
    strength: number,
    /** The words after the name, and how much of each one shows. */
    then: readonly (readonly [text: string, strength: number])[],
  ): readonly Label<Tone>[] => {
    const [count, y, there] =
      tone === "ahead" ? [ahead, above, shot.aheadThere] : [behind, below, shot.behindThere];
    const text = (words: string, x: number, part: number) =>
      typeset<Tone>(`${tone} ${name} ${words}`, [x, y], words, tone, "name", {
        size,
        anchor: "start",
        strength: afterOther(strength) * there * part,
      });
    const own = text(name, leftOf(form, count + 1), 1);
    const after = edgesOf(own)[1] + 0.26 * size;
    return [own, ...then.map(([words, part]) => text(words, after, afterOther(part)))];
  };
  return [
    ...nameOf("ahead", "Ada", 1 - room, [["waits", aheadWaits]]),
    ...nameOf("behind", "Ben", 1 - room, [["waits", shot.behindWaits]]),
    ...nameOf("ahead", "Next", room, [
      ["in", 1 - aheadWaits],
      ["waits", aheadWaits],
    ]),
    ...nameOf("behind", "Next", room, [["out", 1]]),
  ];
}

interface Count {
  readonly key: "ahead" | "behind";
  readonly number: number;
  readonly strength: number;
  readonly start: number;
  readonly unknown: number;
  /** What the number counts, and how much of each text shows. */
  readonly words: readonly (readonly [text: string, strength: number])[];
}
/** The number of a semaphore, and its words. */
function countOf(form: Form, count: Count): readonly Label<Tone>[] {
  const { y, size, small } = form.count;
  const { key, number, start, unknown, words } = count;
  const strength = afterOther(count.strength);
  const digits = typeset<Tone>(
    `${key} count`,
    [form.count[key], y],
    unknown > 0.5 ? "?" : `${Math.round(number)}`,
    { from: "text", to: "answer", k: start },
    "count",
    { size, anchor: "start", strength },
  );
  const beside = words.map(([text, part], i) =>
    typeset<Tone>(
      `${key} words ${i + 1}`,
      [form.count[key] + 0.72 * size, y],
      text,
      "muted",
      "note",
      { size: small, anchor: "start", strength: strength * afterOther(part) },
    ),
  );
  return [digits, ...beside];
}
/** Two semaphores for the bread, and one for the room. */
function countsOf(form: Form, shot: Shot): readonly Label<Tone>[] {
  const { ahead, behind, start, room, unknown } = shot;
  const [loaves, places] = [ahead - behind, start + behind - ahead];
  const isStart = Math.min(1, shot.aheadStart + unknown);
  return [
    ...countOf(form, {
      key: "behind",
      number: loaves,
      strength: shot.behindCount,
      start: shot.behindStart,
      unknown: 0,
      words: [[Math.round(loaves) === 1 ? "loaf" : "loaves", 1]],
    }),
    ...countOf(form, {
      key: "ahead",
      number: places,
      strength: shot.aheadCount,
      start: shot.aheadStart,
      unknown,
      words: [
        [Math.round(places) === 1 ? "free place" : "free places", 1 - room],
        ["may go in", room * (1 - isStart)],
        ["start value", room * isStart],
      ],
    }),
  ];
}

/** The answers of the question, and in the last step the places on the shelf and a button for each person. */
function pillsIn(form: Form, shot: Shot, calls: Calls) {
  const inPills = { on: "dark", off: "text" } as const;
  const { at, size, room } = form.pills;
  const free = afterOther(shot.free);
  const words = typeset<Tone>(
    "places at the start",
    [at[0], at[1] + 0.3 * size],
    "Places at the start",
    "text",
    "value",
    { size, anchor: "start", strength: free },
  );
  const answers = pillsOf<Tone>(form.pills, "ask", ANSWERS, afterOther(shot.ask), inPills);
  const placesAt: Place = [edgesOf(words)[1] + 0.7 * room, at[1]];
  const places = pillsOf<Tone>(
    { ...form.pills, at: placesAt },
    "places",
    PLACES,
    free,
    inPills,
    (i) => i === calls.places,
  );
  const [last = words] = places.slice(-1).map(({ text }) => text);
  const buttonsAt: Place =
    form.buttons === null ? [edgesOf(last)[1] + 2.6 * room, at[1]] : [at[0], form.buttons];
  const buttons = pillsOf<Tone>({ ...form.pills, at: buttonsAt }, "button", BUTTONS, free, inPills);
  return { words, answers, places, buttons };
}

/** `calls`: what a person chooses in the last step. */
export function draw(form: Form, shot: Shot, calls: Calls): Drawing<Tone> {
  const cells = Array.from({ length: CELLS }, (_, i) => cellOf(form, shot, i + 1));
  const { words, answers, places, buttons } = pillsIn(form, shot, calls);
  const pills: readonly Pill<Tone>[] = [...answers, ...places, ...buttons];
  return {
    boxes: [],
    surfaces: visible([
      placesOf(form, shot),
      ...cells.flatMap(({ surfaces }) => surfaces),
      ...pills.map(
        ({ key, outline, strength, on }): Surface<Tone> => ({
          key,
          outline,
          tone: on ? "text" : "button",
          light: 1,
          strength,
        }),
      ),
    ]),
    lines: [],
    dots: [],
    labels: visible([
      ...cells.map(({ text }) => text),
      ...peopleOf(form, shot),
      ...countsOf(form, shot),
      words,
      ...pills.map(({ text }) => text),
      ...NOTE_IDS.flatMap((id) =>
        noteLines<Tone>(`note ${id}`, form, NOTES[id], "text", afterOther(shot.notes[id])),
      ),
    ]),
    areas: areasOf(shot, calls, { answers, places, buttons }),
  };
}

function areasOf(
  { ask, free }: Shot,
  calls: Calls,
  pills: Readonly<Record<"answers" | "places" | "buttons", readonly Pill<Tone>[]>>,
): readonly Area[] {
  if (ask === 1) {
    return pills.answers.map((pill) => areaOf(pill, { value: pill.i + 1 }));
  }
  if (free === 1) {
    return [
      ...pills.places.map((pill) => ({
        ...areaOf(pill, { places: pill.i }, pill.on && calls.places !== FIRST.places),
        label: pill.i === 1 ? "1 place" : `${pill.i} places`,
      })),
      ...pills.buttons.map((pill) => areaOf(pill, onceMore(pill.i === 0 ? "ada" : "ben", calls))),
    ];
  }
  return [];
}
