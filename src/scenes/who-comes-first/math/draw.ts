/** The picture of a shot, in one of the two forms. */
import {
  type Area,
  between,
  type Drawing,
  edgesOf,
  inkOn,
  LABEL_STYLES,
  type Label,
  type Line,
  type Place,
  type Surface,
  shifted,
  typeset,
  visible,
} from "../../../math/drawing";
import { mix, mixAll, smooth, within } from "../../../math/motion";
import { arrowAlong, roundedBox } from "../../../math/outline";
import { clockAt, HALF } from "../../../math/parts";
import { afterOther } from "../../../math/shots";
import { NOTE_IDS, NOTES, type Shot, TIMES } from "./film";
import { type Form, middleAt } from "./form";
import {
  type Arrow,
  arrowsOf,
  type Mix,
  orderOf,
  PEOPLE,
  type Person,
  PLACES,
  STEPS,
  type Turns,
  type Where,
} from "./mix";
import type { Tone } from "./tones";

type Text = Label<Tone>;
type Soft = Surface<Tone>;

/** The empty space between a shape and an arrow, or between an arrow and its name. */
const GAP = 1;
/** The count of the parts of a bent arrow. */
const PARTS = 32;

export const NAMES: Readonly<Record<Where, string>> = { shop: "Shop", web: "Web", app: "App" };

/** A step shows when it comes over the end of its groove. */
const thereAt = (time: number): number => smooth(within(TIMES + 0.9 - time, 0, 0.55));
/** Its words are away before the end of the groove cuts them. */
const wordsAt = (time: number): number => smooth(within(TIMES + 0.4 - time, 0, 0.35));

/** A person: a step in a groove, a circle, or a copy that is on its way from the groove to the circle. */
interface Shape {
  readonly at: Place;
  readonly size: readonly [width: number, height: number];
  readonly radius: number;
  readonly words: number;
}

const mixShape = (a: Shape, b: Shape, k: number): Shape => ({
  at: between(a.at, b.at, k),
  size: [mix(a.size[0], b.size[0], k), mix(a.size[1], b.size[1], k)],
  radius: mix(a.radius, b.radius, k),
  words: mix(a.words, b.words, k),
});

const surfaceOf = ({ at, size, radius }: Shape, key: string, light: number, strength: number) =>
  ({
    key,
    outline: roundedBox(at, size, [radius, radius, radius, radius]),
    tone: "person",
    light,
    strength,
  }) satisfies Soft;

const nameOf = (person: Person, { at, words }: Shape, key: string, light: number, strength = 1) =>
  typeset<Tone>(key, shifted(at, 0, HALF * words), person, inkOn(light), "value", {
    size: words,
    strength,
  });

/** The way of an arrow between two shapes, up to its tip. `around`: how far it goes aside, to the right of its direction. */
function wayBetween(from: Shape, to: Shape, around: number, grown: number): readonly Place[] {
  const [dx, dy] = [to.at[0] - from.at[0], to.at[1] - from.at[1]];
  const long = Math.hypot(dx, dy);
  // Between two steps that are neighbours in time there is little room.
  const gap = Math.min(GAP, 0.12 * (long - (from.size[0] + to.size[0]) / 2));
  const on = (k: number): Place => {
    const aside = (4 * k * (1 - k) * around) / long;
    return [from.at[0] + k * dx - aside * dy, from.at[1] + k * dy + aside * dx];
  };
  /** How far the way must go until it is out of a shape. */
  const out = (shape: Shape, at: (k: number) => Place): number => {
    let [inside, outside] = [0, 0.5];
    for (let i = 0; i < 24; i += 1) {
      const k = (inside + outside) / 2;
      const [x, y] = at(k);
      // The arrow leaves a step at its end, and a circle on each side.
      const reach = gap + shape.size[0] / 2;
      if (Math.hypot(x - shape.at[0], y - shape.at[1]) < reach) {
        inside = k;
      } else {
        outside = k;
      }
    }
    return outside;
  };
  const start = out(from, on);
  const end = 1 - out(to, (k) => on(1 - k));
  const parts = around === 0 ? 1 : PARTS;
  return Array.from({ length: parts + 1 }, (_, i) => on(mix(start, end, (grown * i) / parts)));
}

/** The name of a price beside the middle of its arrow. `side`: 1 is at the right of the direction, -1 at the left. */
function besideArrow(
  form: Form,
  { where }: Arrow,
  from: Shape,
  to: Shape,
  { around, side, strength }: Readonly<Record<"around" | "side" | "strength", number>>,
): Text {
  const [dx, dy] = [to.at[0] - from.at[0], to.at[1] - from.at[1]];
  const long = Math.hypot(dx, dy);
  const [nx, ny] = [(-side * dy) / long, (side * dx) / long];
  const size = form.arrowName;
  const text = typeset<Tone>(`arrow ${where}`, [0, 0], NAMES[where], "text", "note", {
    size,
    strength,
  });
  const [left, right] = edgesOf(text);
  const away =
    side * around +
    GAP / 2 +
    form.arrow.head[1] / 2 +
    Math.abs(nx) * ((right - left) / 2) +
    Math.abs(ny) * (0.36 * size) +
    // Above an arrow, a letter such as "p" needs room, too.
    Math.max(0, -ny) * (0.25 * size);
  const [x, y] = between(from.at, to.at, 0.5);
  return { ...text, at: shifted(text.at, x + nx * away, y + ny * away + 0.36 * size) };
}

/** `turns`: the arrows that the person has turned. */
export function draw(form: Form, shot: Shot, turns: Turns): Drawing<Tone> {
  const { thickness, radius } = form;
  const along = mixAll(form.along.alone, form.along.beside, shot.beside);
  const { block, ends } = along;
  const now: Mix = [...STEPS].sort((a, b) => shot.at[a.id] - shot.at[b.id]);
  const arrows = arrowsOf(now);
  const order = orderOf(arrows) ?? [];

  const inGroove = (person: Person, where: Where): Shape => ({
    at: [middleAt(along, shot.at[`${person} ${where}`]), form.groove[where]],
    size: [block, thickness],
    radius,
    words: along.inBlock,
  });
  const inCircle = (person: Person): Shape => {
    const wide = (r: number, at: Place): Shape => ({
      at,
      size: [2 * r, 2 * r],
      radius: r,
      words: form.inCircle,
    });
    const free = wide(form.circle, form.people[person]);
    const seat = form.row[order.indexOf(person)];
    return seat === undefined || shot.row === 0
      ? free
      : mixShape(free, wide(form.rowCircle, seat), shot.row);
  };

  const steps = STEPS.map(({ id, person, where }) => {
    const [shape, light, time] = [inGroove(person, where), shot.light[id], shot.at[id]];
    return {
      surface: surfaceOf(shape, id, light, thereAt(time)),
      name: nameOf(person, shape, `${id} name`, light, wordsAt(time)),
    };
  });

  const arrowOf = (key: string, way: readonly Place[], light: number, grown: number): Soft => ({
    key,
    outline: arrowAlong(way, form.arrow),
    tone: "price",
    light,
    strength: grown > 0 ? 1 : 0,
  });
  const inGrooves = arrows.map(({ where, from, to }) => {
    const [a, b] = [inGroove(from, where), inGroove(to, where)];
    const light = Math.min(shot.light[`${from} ${where}`], shot.light[`${to} ${where}`]);
    const grown = shot.link[where];
    return arrowOf(`tie ${where}`, wayBetween(a, b, 0, grown), light, grown);
  });

  const middle: Place = [
    PEOPLE.reduce((sum, person) => sum + form.people[person][0], 0) / PEOPLE.length,
    PEOPLE.reduce((sum, person) => sum + form.people[person][1], 0) / PEOPLE.length,
  ];
  /** The outer side of an arrow between the people. The arrow keeps it on the way to the row. */
  const sideOf = ({ from, to }: Arrow): number => {
    const [p, q] = [form.people[from], form.people[to]];
    const right = (q[0] - p[0]) * (middle[1] - p[1]) - (q[1] - p[1]) * (middle[0] - p[0]) < 0;
    return right ? 1 : -1;
  };
  const nameOfArrow = (arrow: Arrow, from: Shape, to: Shape, strength: number, around = 0): Text =>
    besideArrow(form, arrow, from, to, { around, side: sideOf(arrow), strength });

  // A copy of the two steps at a price goes to the circles, and its arrow goes with it.
  const flying = arrows.filter(({ where }) => shot.fly[where] > 0 && shot.fly[where] < 1);
  const landed = arrows.filter(({ where }) => shot.fly[where] === 1);
  const copies = flying.map((arrow) => {
    const { where, from, to } = arrow;
    const [a, b] = [from, to].map((person) => ({
      person,
      shape: mixShape(inGroove(person, where), inCircle(person), shot.fly[where]),
    })) as [{ person: Person; shape: Shape }, { person: Person; shape: Shape }];
    return {
      surfaces: [
        arrowOf(`copy ${where}`, wayBetween(a.shape, b.shape, 0, 1), 1, 1),
        ...[a, b].map(({ person, shape }) => surfaceOf(shape, `copy ${person} ${where}`, 1, 1)),
      ],
      labels: [
        ...[a, b].map(({ person, shape }) =>
          nameOf(person, shape, `copy ${person} ${where} name`, 1),
        ),
        // The name of the price comes in before the copy is there.
        nameOfArrow(arrow, a.shape, b.shape, afterOther(shot.fly[where])),
      ],
    };
  });

  const there = PEOPLE.filter((person) =>
    landed.some(({ from, to }) => from === person || to === person),
  );
  const circles = there.map((person) => {
    const [shape, light] = [inCircle(person), shot.person[person]];
    return {
      surface: surfaceOf(shape, person, light, 1),
      name: nameOf(person, shape, `${person} name`, light),
    };
  });
  const people = landed.map((arrow) => {
    const { where, from, to } = arrow;
    const [a, b] = [inCircle(from), inCircle(to)];
    const grown = shot.link[where];
    const skips = order.indexOf(to) - order.indexOf(from) > 1;
    const around = skips ? sideOf(arrow) * form.around * shot.row : 0;
    return {
      surface: arrowOf(`arrow ${where}`, wayBetween(a, b, around, grown), shot.arrow[where], grown),
      name: nameOfArrow(arrow, a, b, afterOther(grown), around),
    };
  });

  const bars: Line<Tone>[] = [];
  const words: Text[] = [];
  const shown = afterOther(shot.order);
  // The lines show the times of each person, so they are there only when the steps lie apart.
  const apart = shown * shot.row;
  order.forEach((person, i) => {
    const [from, to] = [
      middleAt(along, 2 * i + 1) - block / 2,
      middleAt(along, 2 * i + 2) + block / 2,
    ];
    bars.push({
      key: `bar ${i}`,
      points: [
        [from, form.bar],
        [to, form.bar],
      ],
      width: 0.5,
      tone: "answer",
      strength: apart,
    });
    words.push(
      typeset<Tone>(
        `order ${i}`,
        [(from + to) / 2, form.words],
        i === 0 ? `${person} first` : `then ${person}`,
        "answer",
        "value",
        { size: form.wordSize, strength: shown },
      ),
    );
  });

  const small = LABEL_STYLES.note.size;
  const [nx, ny] = form.nobody.size;
  const pill = roundedBox(form.nobody.at, [nx, ny], [ny / 2, ny / 2, ny / 2, ny / 2]);
  const names = PLACES.map((where) =>
    typeset<Tone>(
      where,
      [form.name.x, form.groove[where] + HALF * form.name.size],
      NAMES[where],
      "text",
      "name",
      { anchor: "start", size: form.name.size },
    ),
  );
  const buttons = names.map((name) => {
    const where = name.key as Where;
    const [left, right] = edgesOf(name);
    const [pad, high] = form.button;
    const at: Place = [(left + right) / 2, form.groove[where]];
    return { where, outline: roundedBox(at, [right - left + 2 * pad, high], [2, 2, 2, 2]) };
  });
  const button = (key: string, outline: readonly Place[], strength: number): Soft => ({
    key,
    outline,
    tone: "button",
    light: 1,
    strength,
  });

  return {
    boxes: [],
    surfaces: visible([
      ...PLACES.map(
        (where): Soft => ({
          key: `groove ${where}`,
          outline: roundedBox(
            [(ends[0] + ends[1]) / 2, form.groove[where]],
            [ends[1] - ends[0], thickness],
            [radius, radius, radius, radius],
          ),
          tone: "empty",
          light: 0,
          strength: 1,
        }),
      ),
      ...buttons.map(({ where, outline }) => button(`button ${where}`, outline, shot.buttons)),
      button("nobody", pill, shot.nobody),
      ...inGrooves,
      ...steps.map(({ surface }) => surface),
      ...people.map(({ surface }) => surface),
      ...circles.map(({ surface }) => surface),
    ]).filter(({ outline }) => outline.length > 0),
    lines: visible(bars),
    dots: [],
    labels: visible([
      ...names,
      ...Array.from({ length: TIMES }, (_, i) =>
        typeset<Tone>(
          `time ${i + 1}`,
          [middleAt(along, i + 1), form.clock + HALF * small],
          clockAt(i + 1),
          "muted",
          "note",
          { strength: shot.clock },
        ),
      ),
      ...steps.map(({ name }) => name),
      ...circles.map(({ name }) => name),
      ...people.map(({ name }) => name),
      typeset<Tone>(
        "nobody",
        shifted(form.nobody.at, 0, 0.3 * form.wordSize),
        "Nobody",
        "text",
        "value",
        { size: form.wordSize, strength: shot.nobody },
      ),
      ...words,
      ...NOTE_IDS.map((id) =>
        typeset<Tone>(`note ${id}`, form.note, NOTES[id], "text", "note", {
          anchor: "start",
          strength: afterOther(shot.notes[id]),
        }),
      ),
    ]),
    areas: [
      ...(shot.nobody === 1 ? answersOf(inCircle, pill) : []),
      ...(shot.buttons === 1 ? PLACES.map((where) => turnOf(form, ends[1], where, turns)) : []),
    ],
    moving: {
      plates: [],
      surfaces: copies.flatMap(({ surfaces }) => surfaces),
      lines: [],
      labels: copies.flatMap(({ labels }) => labels),
    },
  };
}

/** The parameters of the two questions. The page offers one of them at a time. */
const QUESTIONS = ["one", "two"] as const;

/** The people and "Nobody" are the answers to a question. */
function answersOf(inCircle: (person: Person) => Shape, pill: readonly Place[]): readonly Area[] {
  const answers = [
    ...PEOPLE.map((person) => ({
      label: person,
      corners: surfaceOf(inCircle(person), person, 1, 1).outline,
    })),
    { label: "Nobody", corners: pill },
  ];
  return QUESTIONS.flatMap((question) =>
    answers.map(({ label, corners }, i) => ({
      key: `${question} ${label}`,
      corners,
      label,
      tabStop: true,
      set: { [question]: i + 1 },
    })),
  );
}

/** A click on a price, on its name or on its groove, turns its arrow. */
function turnOf(form: Form, right: number, where: Where, turns: Turns): Area {
  const left = form.name.x - 2;
  const [top, bottom] = [-0.5, 0.5].map((half) => form.groove[where] + half * form.thickness) as [
    number,
    number,
  ];
  return {
    key: `turn ${where}`,
    corners: [
      [left, top],
      [right, top],
      [right, bottom],
      [left, bottom],
    ],
    label: `${NAMES[where]}: turn the arrow`,
    pressed: turns[where],
    tabStop: true,
    set: { [where]: 1 },
  };
}
