/** The picture of a moment, in one of the two forms. */
import { boxAt, cornersOf } from "../../../math/cards";
import { type Area, type Drawing, type Place, visible } from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { smooth } from "../../../math/motion";
import { noteLines } from "../../../math/parts";
import { CASE_IDS, CASES, NOTE_IDS, NOTES, type Shot } from "./film";
import type { Form } from "./form";
import { type Case, caseOf, layoutOf, placesAt } from "./layout";
import { drawBlocks, drawSide, drawSigns } from "./tiles";
import type { Tone } from "./tones";
import { CHOICES, type Choice, type NodeId, type Right, resultOf, type Slot } from "./types";
import { drawFail, piecesOf, wordFor, writeType } from "./words";

export interface Moment {
  readonly shot: Shot;
  /** The right type of the person in the last step. */
  readonly own: Right;
}

/** The right type that shows best, or the type of the person. */
function mainCase({ shot, own }: Moment): Case | null {
  if (shot.free === 1) {
    return caseOf(own);
  }
  const [best] = [...CASE_IDS].sort((a, b) => shot.cases[b] - shot.cases[a]);
  return best === undefined || shot.cases[best] === 0 ? null : caseOf(CASES[best]);
}

const LEFT_TYPE = ["X", "Y", "Y"] as const;

/** The words of the two types after all steps, or null if no type fits. */
function endsOf({ graph, stages, right: { a, b, c } }: Case) {
  const result = resultOf(graph, stages.at(-1) ?? []);
  if (result.kind !== "fits") {
    return null;
  }
  // If a letter is still unknown, it is in one block with Z. So it has the name Z in both types.
  const { X, Y, Z } = result.types;
  const [x, y, z] = [X ?? "Z", Y ?? "Z", Z ?? "Z"];
  const of = (choice: Choice): string => (choice === "Z" ? z : wordFor(choice));
  return { left: [x, y, y], right: [of(a), of(b), of(c)] } as const;
}

/** The two types as text, and what they are at the end. */
function drawTypes(form: Form, moment: Moment) {
  const { shot, own } = moment;
  const { left, right, down, size } = form.types;
  const below = ([x, y]: Place): Place => [x, y + down];
  const one = mainCase(moment);
  const ends = one === null || shot.answer === 0 ? null : endsOf(one);
  const strength = afterOther(shot.answer);
  const inCream = (key: string, at: Place, words: readonly [string, string, string]) => ({
    ...writeType(
      key,
      at,
      size,
      piecesOf(words, { word: "answer", sign: "answer" }, strength, 1),
      0,
    ),
    pills: [],
  });

  const shown =
    shot.free === 1
      ? [{ key: "right type", type: own, strength: 1 }]
      : CASE_IDS.map((id) => ({
          key: `right type ${id}`,
          type: CASES[id] as Right,
          strength: afterOther(shot.cases[id]),
        })).filter((each) => each.strength > 0);
  const rights = shown.flatMap(({ key, type: { a, b, c }, strength }) => {
    const tones = { word: "right", sign: "muted" } as const;
    const pieces = piecesOf([wordFor(a), wordFor(b), wordFor(c)], tones, strength, 1);
    const write = (at: Place) => [
      writeType(key, at, size, pieces, shot.grounds),
      ...(ends === null ? [] : [inCream("right end", below(at), ends.right)]),
    ];
    // A long type starts more to the left, so that it ends in the picture.
    const over = Math.max(0, ...write(right).map((line) => line.right - form.half));
    return write([right[0] - over, right[1]]);
  });
  const lefts = [
    writeType(
      "left type",
      left,
      size,
      piecesOf(LEFT_TYPE, { word: "left", sign: "muted" }, 1, smooth(shot.above)),
      0,
    ),
    ...(ends === null ? [] : [inCream("left end", below(left), ends.left)]),
  ];
  const all = [...lefts, ...rights];
  return {
    labels: all.flatMap(({ labels }) => labels),
    lines: all.flatMap(({ lines }) => lines),
    pills: rights.flatMap(({ pills }) => pills),
  };
}

/** The tiles, the lines and the blocks of both types. */
function drawGraphs(form: Form, moment: Moment) {
  const { shot } = moment;
  const one = mainCase(moment);
  const light = (id: NodeId): number => shot.bright[id];
  if (one === null) {
    // The left type is alone. Its places do not depend on the right type.
    const alone = caseOf(CASES.first);
    return [drawSide(form, "", alone, layoutOf(form, alone, 0), shot, "left", 1, light)];
  }
  const layout = placesAt(form, one, shot);
  const rights =
    shot.free === 1
      ? [drawSide(form, "right ", one, layout, shot, "right", 1, light)]
      : CASE_IDS.filter((id) => shot.cases[id] > 0).map((id) => {
          const other = caseOf(CASES[id]);
          return drawSide(
            form,
            `right ${id} `,
            other,
            placesAt(form, other, shot),
            shot,
            "right",
            afterOther(shot.cases[id]),
            light,
          );
        });
  const result = resultOf(one.graph, one.stages.at(-1) ?? []);
  return [
    { surfaces: drawBlocks(form, one, layout, shot), lines: [], labels: [] },
    drawSide(form, "", one, layout, shot, "left", 1, light),
    ...rights,
    { surfaces: [], lines: [], labels: drawSigns(form, one, layout, shot) },
    { surfaces: [], ...drawFail(form, one, layout, result, shot) },
  ];
}

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const { shot, own } = moment;
  const graphs = drawGraphs(form, moment);
  const types = drawTypes(form, moment);
  // Only the person can change the right type, so its places have a ground only at the end.
  const pills = shot.grounds > 0 ? types.pills : [];
  const { grounds, free } = shot;
  return {
    boxes: [],
    surfaces: visible([
      ...graphs.flatMap(({ surfaces }) => surfaces),
      ...pills.map(({ slot, at, size }) =>
        boxAt<Tone>(`pill ${slot}`, at, size, 0.3 * size[1], "place", { strength: grounds }),
      ),
    ]),
    lines: visible([...graphs.flatMap(({ lines }) => lines), ...types.lines]),
    dots: [],
    labels: visible([
      ...graphs.flatMap(({ labels }) => labels),
      ...types.labels,
      ...NOTE_IDS.flatMap((id) =>
        noteLines<Tone>(`note ${id}`, form, NOTES[id], "text", afterOther(shot.notes[id])),
      ),
    ]),
    areas: (free === 1 ? pills : []).map(({ slot, at, size }): Area => {
      const next = nextOf(slot, own[slot]);
      return {
        key: `change ${slot}`,
        corners: cornersOf(at, size),
        label: `${SLOT_NAMES[slot]}: ${CHOICE_NAMES[own[slot]]}. Change it to ${CHOICE_NAMES[next]}`,
        tabStop: true,
        set: { [slot]: CHOICES[slot].indexOf(next) },
      };
    }),
  };
}

const SLOT_NAMES: Readonly<Record<Slot, string>> = {
  a: "Input of the inner function",
  b: "Result of the inner function",
  c: "Result of the outer function",
};
const CHOICE_NAMES: Readonly<Record<Choice, string>> = {
  Z: "the unknown type Z",
  int: "int",
  bool: "bool",
  function: "a function from Z to Z",
};
function nextOf(slot: Slot, now: Choice): Choice {
  const choices = CHOICES[slot];
  return choices[(choices.indexOf(now) + 1) % choices.length] ?? now;
}
