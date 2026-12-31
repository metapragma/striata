/** The picture of a shot, in one of the two forms. */
import {
  type Drawing,
  edgesOf,
  LABEL_STYLES,
  type Label,
  type Line,
  type Paint,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { mix, mixAll, smooth, within } from "../../../math/motion";
import { areaOf, clockAt, HALF, inMiddle, piece, pillsOf, wordsOfWork } from "../../../math/parts";
import { LOCKS, type LockId, NOTE_IDS, NOTES, type Shot, TIMES } from "./film";
import { type Form, placeOf } from "./form";
import {
  type Keeps,
  type Lock,
  PEOPLE,
  type Person,
  priceAt,
  ROWS,
  type Row,
  SHARED,
  WAITS_FOR,
  WORK,
} from "./locks";
import type { Tone } from "./tones";

type Soft = Surface<Tone>;

/** A lock fills this part of a minute before and after its middle. */
const HALF_MINUTE = 0.47;
/** A step comes in at the end of its minute, when its lock is there: from the middle of the minute, these parts of it. */
const COMES = [0.15, 0.45] as const;
/** The price changes in the middle of this time. */
const CHANGES = (COMES[0] + COMES[1]) / 2;

const NAMES: Readonly<Record<Row, string>> = { shop: "Shop", web: "Web", hat: "Hat" };
/** The answers to the two questions. */
export const ANSWERS = {
  enough: ["Yes", "No"],
  first: PEOPLE.map((person) => `${person} first`),
} as const;
const KEEPS = PEOPLE.map((person) => `${person} keeps it`);

/** The minute at which a step stands. It moves along its lock to the line of its person. */
const placeOfStep = (shot: Shot, id: LockId, person: Person): number =>
  mix(shot.locks[id].step, shot.line[person].at, shot.slid[person]);

export function draw(form: Form, shot: Shot, keeps: Keeps): Drawing<Tone> {
  const { row, thickness, name, foot, below, inStep } = mixAll(
    form.rows.two,
    form.rows.three,
    shot.third,
  );
  const { ends, radius } = form;
  const x = (time: number): number => placeOf(form, time);
  /** The third row comes in when the other rows have made room for it. */
  const showOf = (which: Row): number => (which === "hat" ? afterOther(shot.third) : 1);

  const bars: Soft[] = [];
  const steps: Soft[] = [];
  const words: Label<Tone>[] = [];
  for (const { id, person, row: own } of LOCKS) {
    const { from, to } = shot.locks[id];
    const [left, right] = [x(from - HALF_MINUTE), x(Math.min(to + HALF_MINUTE, shot.now))];
    if (right <= left) {
      continue;
    }
    const shown = showOf(own) * shot.there[id];
    bars.push({
      key: `lock ${id}`,
      outline: piece(left, right, row[own], thickness, radius),
      tone: person,
      light: 0,
      strength: shown,
    });
    const place = placeOfStep(shot, id, person);
    const strength = shown * smooth(within(shot.now, place + COMES[0], place + COMES[1]));
    const at = x(place);
    const light = shot.light[id];
    steps.push({
      key: id,
      outline: piece(
        at - form.step / 2,
        at + form.step / 2,
        row[own],
        thickness - 2 * form.frame,
        radius - form.frame / 2,
      ),
      tone: person,
      light,
      strength,
    });
    const ink = light > 0.5 ? "dark" : "text";
    words.push(
      typeset<Tone>(`${id} name`, [at, row[own] + inStep[0]], person, ink, "note", {
        size: form.personSize,
        strength,
      }),
      typeset<Tone>(`${id} change`, [at, row[own] + inStep[1]], WORK[person].words, ink, "value", {
        size: form.changeSize,
        strength,
      }),
    );
  }

  // A person waits for a price: an empty piece below the row of the price.
  const waits = SHARED.flatMap((own) => {
    const { from, to, shown } = shot.waits[own];
    const [begin, end] = [x(from - HALF_MINUTE), x(Math.min(to + HALF_MINUTE, shot.now))];
    if (end <= begin || shown === 0) {
      return [];
    }
    const { height, gap, size } = form.wait;
    const y = row[own] + thickness / 2 + gap + height / 2;
    const texts = wordsOfWork<Tone>(
      `wait ${own}`,
      `${WAITS_FOR[own]} waits`,
      [begin, end],
      y,
      size,
      { inside: "text", beside: "text" },
    ).map((text) => ({ ...text, strength: text.strength * shown }));
    const seen = visible(texts).flatMap(edgesOf);
    return [
      {
        surface: {
          key: `wait ${own}`,
          outline: piece(begin, end, y, height, height / 4),
          tone: "empty",
          light: 0,
          strength: shown,
        } satisfies Soft,
        texts,
        y,
        half: (height / 2) * shown,
        ends: [Math.min(begin, ...seen), Math.max(end, ...seen)] as const,
      },
    ];
  });

  // The line through all locks of a person. It goes behind a piece in which somebody waits.
  const top = row.shop - thickness / 2 - 1.4;
  const lines: Line<Tone>[] = PEOPLE.flatMap((person) => {
    const at = x(shot.line[person].at);
    const low = mix(top, foot[person], afterOther(shot.line[person].shown));
    const cuts = waits.filter(({ ends: [left, right] }) => left <= at && at <= right);
    const starts = [top, ...cuts.map(({ y, half }) => y + half)];
    const stops = [...cuts.map(({ y, half }) => y - half), low];
    return starts.flatMap((from, i): Line<Tone>[] => {
      const to = Math.min(stops[i] ?? low, low);
      return to <= from
        ? []
        : [
            {
              key: `line ${person} ${i}`,
              points: [
                [at, from],
                [at, to],
              ],
              width: form.line,
              tone: "answer",
              strength: 1,
            },
          ];
    });
  });
  const byLine = [...PEOPLE].sort((a, b) => shot.line[a].at - shot.line[b].at);
  const orderWords = byLine.map((person, i) =>
    typeset<Tone>(
      `order ${person}`,
      [x(shot.line[person].at), below],
      i === 0 ? `${person} first,` : `then ${person}`,
      "answer",
      "value",
      { size: form.wordSize, strength: afterOther(shot.order) },
    ),
  );

  // The price of each row now. A price changes when its step comes in.
  const run: readonly Lock[] = LOCKS.filter(({ id }) => shot.there[id] > 0).map(
    ({ id, person, row: own }) => ({
      person,
      row: own,
      ...shot.locks[id],
      step: placeOfStep(shot, id, person) + CHANGES,
    }),
  );
  // While one of the two prices is ahead of the other one, they do not agree.
  const isSame = priceAt(run, "shop", shot.now) === priceAt(run, "web", shot.now);
  const nearest = Math.min(
    ...run.filter((lock) => lock.row !== "hat").map(({ step }) => Math.abs(shot.now - step)),
  );
  const same = isSame ? shot.agree * smooth(within(nearest, 0, 0.15)) : 0;
  const agree: Paint<Tone> = { from: "text", to: "answer", k: same };
  const prices = ROWS.map((own) =>
    inMiddle<Tone>(
      `price ${own}`,
      [form.price.x, row[own]],
      `${priceAt(run, own, shot.now)}`,
      own === "hat" ? "text" : agree,
      form.price.size,
      { strength: showOf(own) },
    ),
  );
  lines.push({
    key: "equal",
    points: [
      [form.price.x, row.shop + form.price.clear],
      [form.price.x, row.web - form.price.clear],
    ],
    width: 0.5,
    tone: "answer",
    strength: afterOther(same),
  });

  const inPills = { on: "dark", off: "text" } as const;
  const enough = pillsOf<Tone>(form.pills, "enough", ANSWERS.enough, shot.enough, inPills);
  const first = pillsOf<Tone>(form.pills, "first", ANSWERS.first, shot.first, inPills);
  const keepPills = pillsOf<Tone>(form.pills, "keeps", KEEPS, shot.buttons, inPills, (i) =>
    i === 0 ? keeps.Ada : keeps.Ben,
  );
  const pills = [...enough, ...first, ...keepPills];
  const small = LABEL_STYLES.note.size;

  return {
    boxes: [],
    surfaces: visible([
      ...ROWS.map(
        (own): Soft => ({
          key: `row ${own}`,
          outline: piece(ends[0], ends[1], row[own], thickness, radius),
          tone: "empty",
          light: 0,
          strength: showOf(own),
        }),
      ),
      ...waits.map(({ surface }) => surface),
      ...bars,
      ...pills.map(
        ({ key, outline, strength, on, i }): Soft => ({
          key,
          outline,
          tone: on ? (PEOPLE[i] ?? "button") : "button",
          light: 1,
          strength,
        }),
      ),
    ]),
    lines: visible(lines),
    dots: [],
    labels: visible([
      ...ROWS.map((own) =>
        typeset<Tone>(own, [form.note[0], name[own]], NAMES[own], "text", "name", {
          anchor: "start",
          size: form.nameSize,
          strength: showOf(own),
        }),
      ),
      ...Array.from({ length: TIMES }, (_, i) =>
        typeset<Tone>(
          `time ${i + 1}`,
          [x(i + 1), form.clock + HALF * small],
          clockAt(i + 1),
          "muted",
          "note",
        ),
      ),
      typeset<Tone>("price", [form.price.x, form.clock + HALF * small], "Price", "muted", "note"),
      ...prices,
      ...waits.flatMap(({ texts }) => texts),
      ...orderWords,
      ...pills.map(({ text }) => text),
      ...NOTE_IDS.map((id) =>
        typeset<Tone>(`note ${id}`, form.note, NOTES[id], "text", "note", {
          anchor: "start",
          strength: afterOther(shot.notes[id]),
        }),
      ),
    ]),
    areas: [
      ...(shot.enough === 1 ? enough.map((pill) => areaOf(pill, { enough: pill.i + 1 })) : []),
      ...(shot.first === 1 ? first.map((pill) => areaOf(pill, { first: pill.i + 1 })) : []),
      ...(shot.buttons === 1
        ? keepPills.map((pill) => areaOf(pill, pill.i === 0 ? { ada: 1 } : { ben: 1 }, pill.on))
        : []),
    ],
    // The steps go over the lines when they move along their locks.
    moving: { plates: [], surfaces: visible(steps), lines: [], labels: visible(words) },
  };
}
