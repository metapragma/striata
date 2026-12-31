/** The picture of a moment, in one of the two forms. */
import { boxAt, cornersOf } from "../../../math/cards";
import {
  type Area,
  between,
  type Dot,
  type Drawing,
  inkOn,
  type Label,
  type Line,
  type Paint,
  type Place,
  type Surface,
  shifted,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther, lit } from "../../../math/film";
import { mixAll, smooth, within } from "../../../math/motion";
import { inMiddle, noteLines } from "../../../math/parts";
import { BUTTONS, type ButtonId, NOTE_IDS, NOTES, ONES, type Shot, TWOS } from "./film";
import type { Form, StatesForm } from "./form";
import {
  firstOfOne,
  firstOfTwo,
  isJoined,
  LISTS,
  nameOf,
  nextOne,
  nextTwo,
  PARTNERS,
  SPLITS,
  STEPS,
  type StepId,
} from "./queue";
import type { Tone } from "./tones";

/** What the person has done in the last step: the states of the modules, and the choice of the take. */
export interface Own {
  readonly one: number;
  readonly two: number;
  readonly last: ButtonId | null;
  readonly wrong: boolean;
}

export interface Moment {
  readonly shot: Shot;
  readonly own: Own;
}

interface Parts {
  readonly surfaces?: readonly Surface<Tone>[];
  readonly lines?: readonly Line<Tone>[];
  readonly dots?: readonly Dot<Tone>[];
  readonly labels?: readonly Label<Tone>[];
}

const ROUND = 0.16;
/** The part of a line that is open if its ends are not joined. */
const OPEN = 0.42;

/** What the picture shows of the shot. In the last step, the person decides the states. */
function nowOf({ shot, own }: Moment): Shot {
  if (shot.free < 1) {
    return shot;
  }
  return {
    ...shot,
    one: lit(ONES, [own.one]),
    two: lit(TWOS, [own.two]),
    asked: own.last === "first" ? 1 : 0,
    pressed: lit(BUTTONS, own.last === null ? [] : [own.last]),
    wrong: own.wrong ? 1 : 0,
    broken: isJoined(own.one, own.two) ? 0 : 1,
  };
}

/** The end of the lines at a state. */
const portOf = ({ at, port }: StatesForm, state: number): Place => {
  const [x, y] = at[state] ?? [0, 0];
  return shifted([x, y], port[0], port[1]);
};
/** The place on the way between the states with a weight, and the sum of the weights. */
function portOfNow(form: StatesForm, weights: Readonly<Record<number, number>>) {
  const ports = form.at.map((_, state) => ({
    port: portOf(form, state),
    weight: weights[state] ?? 0,
  }));
  const sum = ports.reduce((all, { weight }) => all + weight, 0);
  const mean = (axis: 0 | 1) =>
    ports.reduce((all, { port, weight }) => all + port[axis] * weight, 0) / Math.max(sum, 1e-9);
  return { at: [mean(0), mean(1)] as Place, sum };
}

/** A bright line between two states. `open`: from 0 to 1, how far its two halves are from each other. */
function joint(
  key: string,
  { line }: Form,
  [from, to]: readonly [Place, Place],
  open: number,
  strength: number,
): Required<Pick<Parts, "lines" | "dots">> {
  const half = 0.5 - (OPEN / 2) * smooth(open);
  const part = (name: string, end: Place, other: Place): Line<Tone> => ({
    key: `${key} ${name}`,
    points: [end, between(end, other, half)],
    width: line.bright,
    tone: "text",
    strength,
  });
  const dot = (name: string, at: Place): Dot<Tone> => ({
    key: `${key} ${name} end`,
    at,
    radius: line.dot,
    tone: "text",
    strength,
  });
  // Small dots in the opening show which two halves were one line.
  const small = [-1, 0, 1].map(
    (i): Dot<Tone> => ({
      key: `${key} open ${i}`,
      at: between(from, to, 0.5 + (i * OPEN) / 4),
      radius: 0.4 * line.dot,
      tone: "text",
      strength: strength * smooth(within(open, 0.5, 1)),
    }),
  );
  return {
    lines: [part("one", from, to), part("two", to, from)],
    dots: [dot("one", from), dot("two", to), ...small],
  };
}

/** A box with a text in its middle. */
function tile(
  key: string,
  at: Place,
  [width, height]: readonly [width: number, height: number],
  words: string,
  size: number,
  tone: Tone,
  light: number,
  strength: number,
  ink: Paint<Tone> = inkOn(light),
): Required<Pick<Parts, "surfaces" | "labels">> {
  return {
    surfaces: [
      boxAt<Tone>(
        key,
        [at[0] - width / 2, at[1] - height / 2],
        [width, height],
        ROUND * height,
        tone,
        { light, strength },
      ),
    ],
    labels:
      words === "" ? [] : [inMiddle<Tone>(`${key} words`, at, words, ink, size, { strength })],
  };
}

/** The hidden states of both modules, with a read beside each of them. */
function drawStates(form: Form, shot: Shot): readonly Parts[] {
  const reads = afterOther(shot.reads);
  const fronts = afterOther(shot.fronts);
  const draw = (
    module: "one" | "two",
    states: readonly {
      readonly words: string;
      readonly first: string | null;
      readonly front: string;
    }[],
    now: Readonly<Record<number, number>>,
    brightOf: (state: number) => number,
  ): readonly Parts[] =>
    states.map(({ words, first, front }, state): Parts => {
      const { at, size, word, read } = form[module];
      const place = at[state] ?? [0, 0];
      const weight = now[state] ?? 0;
      const light = Math.max(weight, brightOf(state));
      const strength = afterOther(shot.all);
      const key = `${module} ${state}`;
      const base = tile(
        key,
        place,
        size,
        words === "" ? "empty" : words,
        words === "" ? 0.6 * word : word,
        module,
        light,
        strength,
      );
      const beside = (name: string, text: string, shown: number) =>
        inMiddle<Tone>(
          `${key} ${name}`,
          shifted(place, read[0], read[1]),
          text,
          "text",
          form.small,
          {
            strength: shown,
          },
        );
      return {
        surfaces: base.surfaces,
        labels: [
          ...base.labels,
          beside("first", first ?? "none", reads),
          beside("front", front, fronts),
        ],
      };
    });
  return [
    ...draw(
      "one",
      LISTS.map((list) => ({ words: list, first: firstOfOne(list), front: "error" })),
      shot.one,
      (one) =>
        Math.max(...TWOS.map((two) => (PARTNERS[two] === one ? (shot.bright[two] ?? 0) : 0))),
    ),
    ...draw(
      "two",
      SPLITS.map((split) => ({
        words: nameOf(split),
        first: firstOfTwo(split),
        front: split.front === "" ? "empty" : split.front,
      })),
      shot.two,
      (two) => shot.bright[two] ?? 0,
    ),
  ];
}

/** The state of each module now, large, before all states show. */
function drawInside({ large }: Form, shot: Shot): readonly Parts[] {
  const strength = shot.inside * afterOther(1 - shot.all);
  const { size, word } = large;
  const draw = (
    module: "one" | "two",
    at: Place,
    states: readonly string[],
    now: Readonly<Record<number, number>>,
  ): Parts => ({
    surfaces: tile(`inside ${module}`, at, size, "", word, module, 1, strength).surfaces,
    labels: states.map((words, state) =>
      inMiddle<Tone>(`inside ${module} ${state}`, at, words, "dark", word, {
        strength: strength * afterOther(now[state] ?? 0),
      }),
    ),
  });
  return [
    draw(
      "one",
      large.at[0],
      LISTS.map((list) => (list === "" ? "empty" : list)),
      shot.one,
    ),
    draw("two", large.at[1], SPLITS.map(nameOf), shot.two),
  ];
}

/** All lines, and one step that moves a copy of each of them. */
function drawLines(form: Form, shot: Shot): readonly Parts[] {
  const quiet = SPLITS.map((_, two): Line<Tone> => {
    const light = shot.bright[two] ?? 0;
    const { quiet: thin, bright } = form.line;
    return {
      key: `line ${two}`,
      points: [portOf(form.one, PARTNERS[two] ?? 0), portOf(form.two, two)],
      width: thin + (bright - thin) * Math.max(light, shot.answer),
      tone:
        light > 0
          ? { from: "line", to: "text", k: light }
          : { from: "line", to: "answer", k: shot.answer },
      strength: afterOther(shot.all),
    };
  });
  const steps = STEPS.flatMap((step) => stepOfAll(form, step, shot.steps[step]));
  const [one, two] = [portOfNow(form.one, shot.one), portOfNow(form.two, shot.two)];
  return [
    { lines: quiet },
    ...steps,
    joint(
      "now",
      form,
      [one.at, two.at],
      shot.broken,
      shot.pair * afterOther(shot.all) * smooth(within(Math.min(one.sum, two.sum), 0.2, 0.9)),
    ),
  ];
}

/** One step for all lines: each copy starts on its line, and both of its ends go to their next states. */
function stepOfAll(form: Form, step: StepId, done: number): readonly Parts[] {
  const strength = smooth(within(done, 0, 0.2)) * (1 - smooth(within(done, 1, 1.5)));
  if (strength === 0) {
    return [];
  }
  const moved = smooth(within(done, 0.2, 0.75));
  const breaks = SPLITS.some(
    (_, two) => !isJoined(nextOne(step, PARTNERS[two] ?? 0), nextTwo(step, two)),
  );
  return SPLITS.map((_, two) => {
    const one = PARTNERS[two] ?? 0;
    const [nextA, nextB] = [nextOne(step, one), nextTwo(step, two)];
    return joint(
      `${step} ${two}`,
      form,
      [
        between(portOf(form.one, one), portOf(form.one, nextA), moved),
        between(portOf(form.two, two), portOf(form.two, nextB), moved),
      ],
      isJoined(nextA, nextB) ? 0 : within(done, 0.7, 0.85),
      // After a step that breaks some lines, only these stay.
      isJoined(nextA, nextB) && breaks ? strength * (1 - smooth(within(done, 0.85, 1))) : strength,
    );
  });
}

/** What the user has: a card for each module with its last read, and the buttons. */
function drawUser({ user: beside, alone, half }: Form, shot: Shot): readonly Parts[] {
  const user = mixAll(alone, beside, shot.inside);
  const [names, lists] = [afterOther(1 - shot.inside), afterOther(shot.inside)];
  const asked = afterOther(shot.asked);
  const askedFront = afterOther(shot.askedFront);
  /** The words of a read, with the weight of the states that give it. */
  const readsOf = (states: readonly string[], now: Readonly<Record<number, number>>) =>
    [...new Set(states)].map((words) => ({
      words,
      weight: states.reduce((sum, own, i) => sum + (own === words ? (now[i] ?? 0) : 0), 0),
    }));
  const cards = [
    {
      module: "one",
      names: ["module 1", "one list"],
      firsts: LISTS.map((list) => firstOfOne(list) ?? "none"),
      fronts: LISTS.map(() => "error"),
      now: shot.one,
    },
    {
      module: "two",
      names: ["module 2", "front | back"],
      firsts: SPLITS.map((split) => firstOfTwo(split) ?? "none"),
      fronts: SPLITS.map(({ front }) => (front === "" ? "empty" : front)),
      now: shot.two,
    },
  ] as const;
  const text = (
    key: string,
    corner: Place,
    { at, size }: { readonly at: Place; readonly size: number },
    words: string,
    strength: number,
  ) =>
    typeset<Tone>(key, shifted(corner, at[0], at[1]), words, "dark", "value", {
      anchor: "start",
      size,
      strength,
    });
  const choice = afterOther(shot.choice);
  const [right, wrong] = user.choice.parts;
  const corner = ([left, top]: Place, [width, height]: readonly [number, number]): Place => [
    left + width / 2,
    top + height / 2,
  ];
  /** A button is a quiet box, and a plum one lies over it while it is pressed. */
  const button = (
    key: string,
    at: Place,
    size: readonly [number, number],
    words: string,
    word: number,
    pressed: number,
    strength: number,
  ): Parts => {
    const base = tile(key, corner(at, size), size, words, word, "button", 1, strength, "text");
    const over = tile(
      `${key} pressed`,
      corner(at, size),
      size,
      "",
      word,
      "pressed",
      1,
      strength * pressed,
    );
    return { surfaces: [...base.surfaces, ...over.surfaces], labels: base.labels };
  };
  return [
    ...cards.map(({ module, names: [name, list], firsts, fronts, now }, i): Parts => {
      const at = user.cards[i] ?? [-half, 0];
      return {
        surfaces: [boxAt<Tone>(`card ${module}`, at, user.card, ROUND * 11, module, { light: 1 })],
        labels: [
          text(`card ${module} name`, at, user.name, name, names),
          text(`card ${module} list`, at, user.name, list, lists),
          ...readsOf(firsts, now).map(({ words, weight }) =>
            text(
              `read ${module} ${words}`,
              at,
              user.read,
              `first: ${words}`,
              asked * afterOther(weight),
            ),
          ),
          ...readsOf(fronts, now).map(({ words, weight }) =>
            text(
              `front ${module} ${words}`,
              at,
              user.read,
              `front: ${words}`,
              askedFront * afterOther(weight),
            ),
          ),
        ],
      };
    }),
    ...BUTTONS.map((id, i) =>
      button(
        `button ${id}`,
        user.buttons[i] ?? [0, 0],
        user.button,
        id,
        user.word,
        shot.pressed[id],
        1,
      ),
    ),
    button(
      "choice right",
      right,
      user.choice.size,
      "right",
      user.choice.word,
      1 - shot.wrong,
      choice,
    ),
    button("choice wrong", wrong, user.choice.size, "wrong", user.choice.word, shot.wrong, choice),
    {
      labels:
        user.choice.text === null
          ? []
          : [
              inMiddle<Tone>("choice text", user.choice.text, "take:", "muted", user.word, {
                anchor: "start",
                strength: choice,
              }),
            ],
    },
  ];
}

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const shot = nowOf(moment);
  const parts: readonly Parts[] = [
    ...drawUser(form, shot),
    ...drawInside(form, shot),
    ...drawStates(form, shot),
    ...drawLines(form, shot),
  ];
  return {
    boxes: [],
    surfaces: visible(parts.flatMap(({ surfaces = [] }) => surfaces)),
    lines: visible(parts.flatMap(({ lines = [] }) => lines)),
    dots: visible(parts.flatMap(({ dots = [] }) => dots)),
    labels: visible([
      ...parts.flatMap(({ labels = [] }) => labels),
      ...NOTE_IDS.flatMap((id) =>
        noteLines<Tone>(`note ${id}`, form, NOTES[id], "text", afterOther(shot.notes[id])),
      ),
    ]),
    areas: shot.free === 1 ? areasOf(form, moment.own) : [],
  };
}

/** The buttons of the user, and the choice of the take. */
function areasOf({ user }: Form, { one, two, wrong }: Own): readonly Area[] {
  const setOf = (id: ButtonId): Readonly<Record<string, number>> => {
    const last = BUTTONS.indexOf(id) + 1;
    if (id === "first") {
      return { last };
    }
    const step: StepId = id === "take" && wrong ? "wrong take" : id;
    return { one: nextOne(step, one), two: nextTwo(step, two), last };
  };
  const [right, other] = user.choice.parts;
  const area = (
    key: string,
    at: Place,
    size: readonly [number, number],
    label: string,
    set: Area["set"],
  ) => ({
    key,
    corners: cornersOf(at, size),
    label,
    tabStop: true,
    set,
  });
  return [
    ...BUTTONS.map((id, i) =>
      area(id, user.buttons[i] ?? [0, 0], user.button, `Press ${id} in both modules`, setOf(id)),
    ),
    area("right", right, user.choice.size, "Use the right take", { wrong: 0 }),
    area("wrong", other, user.choice.size, "Use the wrong take", { wrong: 1 }),
  ];
}
