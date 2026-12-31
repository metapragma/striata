/** The picture of a shot, in one of the two forms. */
import {
  between,
  type Drawing,
  inkOn,
  type Label,
  type Place,
  type Surface,
  shifted,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther, forAll } from "../../../math/film";
import { mix, mixAll, smooth, within } from "../../../math/motion";
import { arrowAlong, besideBox, roundedBox } from "../../../math/outline";
import { areaOf, inMiddle, type Pill, pillsOf } from "../../../math/parts";
import { type Arm, NOTE_IDS, NOTES, QUESTIONS, type Question, type Shot } from "./film";
import type { Form } from "./form";
import {
  goesUp,
  LEVELS,
  levelOf,
  type Member,
  NEEDS,
  PEOPLE,
  type Person,
  type Plan,
  RING,
  RULED,
  THINGS,
  type Thing,
  turned,
} from "./locks";
import type { Tone } from "./tones";

type Soft = Surface<Tone>;

/** The answers to the questions. */
export const ANSWERS: Readonly<Record<Question, readonly string[]>> = {
  who: [...RING, "Nobody"],
  dan: ["Yes", "No"],
  again: ["Yes", "No"],
};

/** The choice of the person in the last step: the plan of each member of the ring. */
export type Choice = Readonly<Record<Member, Plan>>;

/** An arm gets clear in this first part of its way. */
const COMES = 0.3;

/** Where the straight way from the middle of a box to a place leaves the box. */
function leaves(middle: Place, [width, height]: Place, to: Place): Place {
  const box = [shifted(middle, -width / 2, -height / 2), shifted(middle, width / 2, height / 2)];
  return besideBox([middle, to], box as [Place, Place])[0]?.[0] ?? to;
}

export function draw(form: Form, shot: Shot, choice: Choice): Drawing<Tone> {
  const { things, people } = mixAll(form.ring, form.levels, shot.levels);
  const { card, pill, arm: look } = form;

  /** An arm starts in the person. The hand of a person who holds a thing is under the thing. */
  const armOf = (person: Person, thing: Thing, arm: Arm): Soft => {
    const [from, to] = [people[person], things[thing]];
    const edge = leaves(to, card.size, from);
    const start = leaves(from, pill.size, to);
    const long = Math.hypot(edge[0] - start[0], edge[1] - start[1]);
    const past = mix(-look.gap, look.thick, arm.hold);
    const tip = between(start, edge, 1 + past / Math.max(long, look.gap));
    const width = mix(look.thin, look.thick, arm.hold);
    return {
      key: `${person} to ${thing}`,
      outline: arrowAlong([from, between(start, tip, arm.reach)], {
        width,
        head: [Math.max(look.head[0] * arm.head, 0.01), Math.max(look.head[1] * arm.head, width)],
      }),
      tone: "person",
      light: arm.light,
      strength: shot.here[person] * smooth(within(arm.reach, 0, COMES)),
    };
  };
  const arms = PEOPLE.flatMap((person) =>
    NEEDS[person].map((thing, i) => armOf(person, thing, shot.arms[person][i as 0 | 1])),
  );

  /** A thing is bright while somebody has it. */
  const taken = (thing: Thing): number =>
    Math.min(
      1,
      PEOPLE.reduce((sum, person) => {
        const own = shot.arms[person][NEEDS[person].indexOf(thing) as 0 | 1] as Arm | undefined;
        return sum + (own === undefined ? 0 : own.hold * own.reach * shot.here[person]);
      }, 0),
    );
  const box = (
    key: string,
    at: Place,
    size: Place,
    radius: number,
    tone: Tone,
    light: number,
    strength: number,
  ): Soft => ({
    key,
    outline: roundedBox(at, size, [radius, radius, radius, radius]),
    tone,
    light,
    strength,
  });
  const cards = THINGS.map((thing) => {
    const [light, strength] = [taken(thing), thing === "Bag" ? shot.bag : 1];
    return {
      surface: box(thing, things[thing], card.size, card.radius, "thing", light, strength),
      text: inMiddle<Tone>(`${thing} name`, things[thing], thing, inkOn(light), card.words, {
        strength,
      }),
    };
  });
  const names = forAll(PEOPLE, (person) => {
    const [light, strength] = [shot.awake[person], shot.here[person]];
    const half = pill.size[1] / 2;
    return {
      surface: box(person, people[person], pill.size, half, "person", light, strength),
      text: inMiddle<Tone>(`${person} name`, people[person], person, inkOn(light), pill.words, {
        strength,
      }),
    };
  });

  const band = RING.flatMap((person) =>
    NEEDS[person].map(
      (thing): Soft => ({
        key: `band ${person} ${thing}`,
        outline: arrowAlong([people[person], things[thing]], {
          width: form.band,
          head: [0.01, form.band],
        }),
        tone: "empty",
        light: 0,
        strength: shot.ring,
      }),
    ),
  );

  const { floor, list } = form;
  const floors = LEVELS.map((thing) => {
    const y = form.levels.things[thing][1] + card.size[1] / 2 + floor.below;
    return {
      line: box(
        `level ${thing}`,
        [(floor.ends[0] + floor.ends[1]) / 2, y],
        [floor.ends[1] - floor.ends[0], look.thin],
        0,
        "empty",
        0,
        afterOther(shot.levels),
      ),
      number: typeset<Tone>(
        `number ${thing}`,
        [floor.ends[0], y - 0.35 * floor.number],
        `${levelOf(thing)}`,
        "muted",
        "value",
        { anchor: "start", size: floor.number, strength: afterOther(shot.levels) },
      ),
    };
  });

  const inList = (key: string, words: string, place: number, strength: number): Label<Tone> =>
    typeset<Tone>(
      key,
      shifted(list.at, list.next[0] * place, list.next[1] * place),
      words,
      "answer",
      "value",
      { anchor: "start", size: list.size, strength },
    );

  const inPills = { on: "dark", off: "text" } as const;
  const asked = QUESTIONS.map((key) => ({
    key,
    pills: pillsOf<Tone>(form.pills, key, ANSWERS[key], afterOther(shot.asks[key]), inPills),
  }));
  const pills: readonly Pill<Tone>[] = asked.flatMap((one) => one.pills);

  return {
    boxes: [],
    surfaces: visible([
      ...floors.map(({ line }) => line),
      ...band,
      ...arms,
      ...cards.map(({ surface }) => surface),
      ...PEOPLE.map((person) => names[person].surface),
      ...pills.map(
        ({ key, outline, strength }): Soft => ({
          key,
          outline,
          tone: "button",
          light: 1,
          strength,
        }),
      ),
    ]),
    lines: [],
    dots: [],
    labels: visible([
      ...floors.map(({ number }) => number),
      ...cards.map(({ text }) => text),
      ...PEOPLE.map((person) => names[person].text),
      // The last step shows the start, and the list tells the end.
      ...(["Who gets done", "Who will get done"] as const).map((words, i) =>
        typeset<Tone>(i === 0 ? "list" : "list later", list.title, words, "muted", "note", {
          anchor: "start",
          strength: afterOther(i === 0 ? 1 - shot.buttons : shot.buttons),
        }),
      ),
      ...PEOPLE.map((person) =>
        inList(`${person} done`, person, shot.done[person].place, shot.done[person].shown),
      ),
      inList("nobody", "Nobody", 0, shot.nobody),
      ...pills.map(({ text }) => text),
      ...NOTE_IDS.map((id) =>
        typeset<Tone>(`note ${id}`, form.note, NOTES[id], "text", "note", {
          anchor: "start",
          strength: afterOther(shot.notes[id]),
        }),
      ),
    ]),
    areas: [
      ...asked.flatMap(({ key, pills: own }) =>
        shot.asks[key] === 1 ? own.map((one) => areaOf(one, { [key]: one.i + 1 })) : [],
      ),
      ...(shot.buttons === 1
        ? RING.map((person) => {
            return {
              key: `turn ${person}`,
              corners: names[person].surface.outline,
              label: `${person} takes the ${turned(RULED[person])[0].toLowerCase()} first`,
              pressed: !goesUp(choice[person]),
              tabStop: true,
              set: { [person.toLowerCase()]: 1 },
            };
          })
        : []),
    ],
  };
}
