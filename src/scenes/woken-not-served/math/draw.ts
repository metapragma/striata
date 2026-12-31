/** The picture of a moment, in one of the two forms. */
import {
  between,
  type Drawing,
  LABEL_STYLES,
  type Label,
  type Place,
  type Surface,
  shifted,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { mix, smooth, smoother, within } from "../../../math/motion";
import { arrowAlong, roundedBox } from "../../../math/outline";
import { areaOf, inMiddle, noteLines, piece, pillsOf } from "../../../math/parts";
import { type Bakery, isBaker, PEOPLE, type Person, WAKES, type Wake } from "./bakery";
import {
  CODE_IDS,
  CODES,
  type Moment,
  NOTE_IDS,
  NOTES,
  QUESTIONS,
  type Question,
  type Shot,
} from "./film";
import type { Form, Area as Zone } from "./form";
import type { Tone } from "./tones";

type Soft = Surface<Tone>;

/** The answers to the questions. */
export const ANSWERS: Readonly<Record<Question, readonly string[]>> = {
  gets: ["Ada", "Cid"],
  needs: ["Cid", "Dan"],
};
export const WAKE_NAMES: Readonly<Record<Wake, string>> = {
  Cid: "Cid",
  Dan: "Dan",
  both: "Both",
  benches: "Two benches",
};
/** The words before the visits in the last step, with the name of the call. */
export const CALL_NAMES: Readonly<Record<Wake, string>> = {
  Cid: "After signal:",
  Dan: "After signal:",
  both: "After broadcast:",
  benches: "After signal:",
};

/**
 * Where a person is in the picture, and if the person is awake. In this scene, the light of a person
 * says "awake": the call gives the light, and the end of the line comes after it.
 */
interface Seat {
  readonly at: Place;
  readonly awake: number;
}

const toneOf = (person: Person): Tone => (isBaker(person) ? "baker" : "customer");

/** The place of a person at rest. Null: this person is not in the story now. */
function seatOf(form: Form, bakery: Bakery, person: Person): Seat | null {
  const { line, inside, bench, out, called } = bakery;
  if (inside === person) {
    return { at: form.inside, awake: 1 };
  }
  if (line.includes(person)) {
    return { at: shifted(form.first, line.indexOf(person) * form.next, 0), awake: 1 };
  }
  if (bench.includes(person)) {
    return { at: [form.seats[person], form.bed], awake: called.includes(person) ? 1 : 0 };
  }
  const place = form.done[out.indexOf(person)];
  return place === undefined ? null : { at: place, awake: 1 };
}

export function draw(form: Form, { before, after, k }: Moment, picked: Wake | null): Drawing<Tone> {
  const soft = smoother(k);
  /** A number of a shot, on its way from one shot to the next one. */
  const now = (of: (shot: Shot) => number): number => mix(of(before), of(after), soft);
  const { radius } = form;
  const [wide, high] = form.person.size;

  const onTheWay = (person: Person, start: Place, end: Place): Place => {
    // In the line, a person takes the next place only when the one before is on the way.
    if ([before, after].every(({ bakery }) => bakery.line.includes(person))) {
      return between(start, end, smoother(within(k, 0.35, 1)));
    }
    if (before.bakery.inside === person && after.bakery.bench.includes(person)) {
      const { aside } = form;
      return between(between(start, aside, soft), between(aside, end, soft), soft);
    }
    return between(start, end, soft);
  };

  const people = PEOPLE.flatMap((person) => {
    const [from, to] = [before, after].map(({ bakery }) => seatOf(form, bakery, person));
    // Who comes or goes does not move: the person comes in at the new place, and goes at the old one.
    const start = from ?? to;
    const end = to ?? from;
    if (start === null || start === undefined || end === null || end === undefined) {
      return [];
    }
    return [
      {
        person,
        at: onTheWay(person, start.at, end.at),
        awake: mix(start.awake, end.awake, soft),
        strength: mix(from === null ? 0 : 1, to === null ? 0 : 1, soft),
      },
    ];
  });

  // A bread is over the head of a person, or on the table. It comes and goes with its baker.
  const overHead = (one: Person): Place | undefined => {
    const at = people.find(({ person }) => person === one)?.at;
    return at && shifted(at, 0, form.bread.over);
  };
  const onTable: Place = [form.inside[0], form.table.y - form.bread.size[1] / 2];
  const breads = people.flatMap(({ person: baker, strength }): Soft[] => {
    if (!isBaker(baker)) {
      return [];
    }
    // At the end of the day, a bread stays where it is, and goes together with the people.
    const [first, last = first] = [before, after]
      .filter(({ bakery }) => seatOf(form, bakery, baker) !== null)
      .map(({ bakery }) => {
        const holder = bakery.breads[baker];
        return holder === "table"
          ? { at: onTable, taken: 0 }
          : { at: overHead(holder), taken: isBaker(holder) ? 0 : 1 };
      });
    if (first?.at === undefined || last?.at === undefined) {
      return [];
    }
    const taken = mix(first.taken, last.taken, soft);
    const outline = loaf(between(first.at, last.at, soft), form.bread.size);
    return [
      { key: `bread ${baker}`, outline, tone: "baker", light: 1, strength },
      {
        key: `bread ${baker} taken`,
        outline,
        tone: "answer",
        light: 1,
        strength: strength * taken,
      },
    ];
  });

  // A call goes from the person inside to each sleeper who wakes up.
  const callsTo = PEOPLE.flatMap((person): Soft[] => {
    const caller = [after, before].find(({ bakery }) => bakery.called.includes(person))?.bakery
      .inside;
    if (caller === null || caller === undefined) {
      return [];
    }
    const { way, side, arrow } = form.call;
    const end = form.seats[person] + side;
    const above = way.at(-1)?.[1] ?? 0;
    return [
      {
        key: `call ${person}`,
        outline: arrowAlong([...way, [end, above], [end, form.bed - 0.42 * high]], arrow),
        tone: toneOf(caller),
        light: 1,
        strength: now(({ bakery }) => (bakery.called.includes(person) ? 1 : 0)),
      },
    ];
  });

  const area = (key: string, { box: [left, right, top, bottom] }: Zone): Soft => ({
    key,
    outline: piece(left, right, (top + bottom) / 2, bottom - top, radius),
    tone: "empty",
    light: 0,
    strength: 1,
  });
  const { bench } = form;
  const [benchLeft, benchRight, benchTop, benchBottom] = bench.box;
  const benches: readonly { readonly key: string; readonly name: string; readonly zone: Zone }[] =
    after.cut
      ? [
          {
            key: "bench of customers",
            name: "Customers: asleep",
            zone: {
              box: [benchLeft, bench.cut[0], benchTop, benchBottom],
              name: [benchLeft, bench.name[1]],
            },
          },
          {
            key: "bench of bakers",
            name: "Bakers: asleep",
            zone: {
              box: [bench.cut[1], benchRight, benchTop, benchBottom],
              name: [bench.cut[1], bench.name[1]],
            },
          },
        ]
      : [{ key: "bench", name: "Bench: asleep", zone: bench }];

  const word = (
    key: string,
    at: Place,
    words: string,
    strength: number,
    tone: Tone = "muted",
  ): Label<Tone> => typeset<Tone>(key, at, words, tone, "note", { anchor: "start", strength });

  const inPills = { on: "dark", off: "text" } as const;
  const asked = QUESTIONS.map((key) => ({
    key,
    pills: pillsOf<Tone>(
      form.pills,
      key,
      ANSWERS[key],
      now(({ asks }) => asks[key]),
      inPills,
    ),
  }));
  const buttons = now((shot) => shot.buttons);
  const ways = pillsOf<Tone>(
    form.pills,
    "wake",
    WAKES.map((one) => WAKE_NAMES[one]),
    buttons,
    inPills,
    (i) => WAKES[i] === picked,
  );
  const pills = [...asked.flatMap((one) => one.pills), ...ways];

  // Who was inside after the call. A visit without a bread was for nothing.
  const visits = after.visits.map(({ person, acts }, i) => {
    const at = shifted(form.visits.first, i * form.visits.next, 0);
    const [w, h] = [form.visits.next - 1.6, form.pills.height];
    const [breadWide, breadHigh] = [0.8 * form.bread.size[0], 0.8 * form.bread.size[1]];
    const visit: Soft = {
      key: `visit ${i}`,
      outline: piece(at[0] - w / 2, at[0] + w / 2, at[1], h, h / 2),
      tone: toneOf(person),
      light: 1,
      strength: 1,
    };
    const bread: Soft = {
      ...visit,
      key: `bread of visit ${i}`,
      outline: loaf(shifted(at, 0, -(h + breadHigh) / 2 - 0.4), [breadWide, breadHigh]),
      tone: isBaker(person) ? "baker" : "answer",
    };
    return {
      surfaces: acts ? [visit, bread] : [visit],
      text: inMiddle<Tone>(visit.key, at, person, "dark", form.pills.size),
    };
  });

  const [tableWide, tableHigh] = form.table.size;

  return {
    boxes: [],
    surfaces: visible<Soft>([
      area("line", form.line),
      area("room", form.room),
      area("out", form.out),
      ...benches.map(({ key, zone }) => area(key, zone)),
      {
        key: "table",
        outline: piece(
          form.inside[0] - tableWide / 2,
          form.inside[0] + tableWide / 2,
          form.table.y + tableHigh / 2,
          tableHigh,
          tableHigh / 2,
        ),
        tone: "table",
        light: 0,
        strength: 1,
      },
      ...callsTo,
      ...people.map(
        ({ person, at: [x, y], awake, strength }): Soft => ({
          key: person,
          outline: piece(x - wide / 2, x + wide / 2, y, high, high / 2),
          tone: toneOf(person),
          light: awake,
          strength,
        }),
      ),
      ...breads,
      {
        key: "no bread",
        outline: loaf(shifted(form.inside, 0, form.bread.over), form.bread.size),
        tone: "table",
        light: 0,
        strength: now((shot) => shot.nothing),
      },
      ...pills.map(
        ({ key, outline, strength, on }): Soft => ({
          key,
          outline,
          tone: on ? "chosen" : "button",
          light: 1,
          strength,
        }),
      ),
      ...visits.flatMap(({ surfaces }) => surfaces),
    ]),
    lines: [],
    dots: [],
    labels: visible([
      word("line name", form.line.name, "Line: awake", 1),
      word("room name", form.room.name, "Inside: one at a time", 1),
      typeset<Tone>("table name", form.table.name, "Table for one bread", "muted", "note"),
      word("out name", form.out.name, "Out", 1),
      ...benches.map(({ key, name, zone }) => word(`${key} name`, zone.name, name, 1)),
      ...people.map(({ person, at, awake, strength }) =>
        inMiddle<Tone>(
          person,
          at,
          person,
          { from: "text", to: "dark", k: smooth(within(awake, 0.2, 0.8)) },
          form.person.word,
          { strength },
        ),
      ),
      ...CODE_IDS.map((id) =>
        typeset<Tone>(`code ${id}`, form.code.at, CODES[id], "text", "name", {
          size: form.code.size,
          anchor: "start",
          strength: afterOther(now(({ codes }) => codes[id])),
        }),
      ),
      ...NOTE_IDS.flatMap((id) => {
        const { at, line } = form.notes[id];
        const place = { half: -at[0], note: { y: at[1], size: LABEL_STYLES.note.size, line } };
        const strength = afterOther(now(({ notes }) => notes[id]));
        return noteLines<Tone>(`note ${id}`, place, NOTES[id], "muted", strength);
      }),
      ...pills.map(({ text }) => text),
      ...(picked === null ? [] : [word("call name", form.visits.name, CALL_NAMES[picked], 1)]),
      ...visits.map(({ text }) => text),
    ]),
    areas: [
      ...asked.flatMap(({ key, pills: some }) =>
        now(({ asks }) => asks[key]) === 1
          ? some.map((pill) => areaOf(pill, { [key]: pill.i + 1 }))
          : [],
      ),
      ...(buttons === 1 ? ways.map((pill) => areaOf(pill, { wake: pill.i + 1 }, pill.on)) : []),
    ],
  };
}

/** A bread: flat below, and round above. */
const loaf = (at: Place, [width, height]: readonly [number, number]): readonly Place[] => {
  const [round, flat] = [0.8 * height, 0.12 * height];
  return roundedBox(at, [width, height], [round, round, flat, flat]);
};
