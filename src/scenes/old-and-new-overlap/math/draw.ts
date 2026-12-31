/** The picture of a moment, in one of the two forms. */
import {
  type Area,
  type Dot,
  type Drawing,
  edgesOf,
  type Label,
  type Line,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { joined as joinedLayers, type Layer, lineAround } from "../../../math/layers";
import { hasStarted, mix, smooth, within } from "../../../math/motion";
import {
  areaOf,
  choiceLayer,
  HALF_WORD,
  inMiddle,
  noteLines,
  type Pill,
  piece,
  pillsOf,
} from "../../../math/parts";
import { LOOPS, NOTE_IDS, NOTES, PAIR, ROUNDS, type Shot } from "./film";
import type { Form } from "./form";
import { type Box, boxesOf, copiesIn, endOf, mostUntil, TABLE, WAYS, type Way } from "./lives";
import type { Tone } from "./tones";

/** The answers to the question "how many boxes?": as many as at the question, or more. The last one is right. */
export const ANSWERS = ["3", `${ROUNDS}`, `${ROUNDS + 1}`] as const;

interface Parts extends Layer<Tone> {
  readonly dots: readonly Dot<Tone>[];
}
const joined = (parts: readonly Partial<Parts>[]): Parts => ({
  ...joinedLayers<Tone>(parts),
  dots: parts.flatMap(({ dots }) => dots ?? []),
});

/** Where a time and a place in memory are in the picture. */
interface Scale {
  readonly form: Form;
  readonly x: (time: number) => number;
  readonly y: (place: number) => number;
}
/** The width of the picture is the time until `end`. */
const scaleOf = (form: Form, end: number): Scale => ({
  form,
  x: (time) => form.half * ((2 * time) / end - 1),
  y: (place) => form.base - place * form.pitch,
});

const ROUND_CORNER = 2;
/** The places take turns with the two colors, so the old box and the new one always have different colors. */
const toneOf = ({ place }: Pick<Box, "place">): "even" | "odd" =>
  place % 2 === 0 ? "even" : "odd";

/** A bar from one time to another. It grows until `now`. */
function barOf(
  key: string,
  { form, x, y }: Scale,
  place: number,
  [from, to]: readonly [from: number, to: number],
  now: number,
  tone: Tone,
  light: number,
  strength: number,
): readonly Surface<Tone>[] {
  const end = Math.min(now, to);
  return hasStarted(from, end)
    ? [
        {
          key,
          outline: piece(x(from), x(end), y(place), form.bar, ROUND_CORNER),
          tone,
          light,
          strength,
        },
      ]
    : [];
}

/** How well a text shows that needs this width in a bar. It comes when the bar is long enough. */
const roomFor = (width: number, long: number): number => smooth(within(long, width, 1.08 * width));

/** The boxes of a loop until `now`. The dark part of a bar only waits. */
function drawBoxes(
  key: string,
  scale: Scale,
  boxes: readonly Box[],
  now: number,
  strengthOf: (box: Box) => number,
): Partial<Parts> {
  const { form, x, y } = scale;
  const all = boxes.map((box) => ({ box, name: `${key} ${box.round}`, strength: strengthOf(box) }));
  return {
    surfaces: all.flatMap(({ box, name, strength }) => {
      const { place, from, to, needs } = box;
      const tone = toneOf(box);
      return [
        ...barOf(`${name} waits`, scale, place, [from, to], now, tone, 0, strength),
        ...needs.flatMap((need, i) =>
          barOf(`${name} needed ${i}`, scale, place, [need.from, need.to], now, tone, 1, strength),
        ),
      ];
    }),
    labels: all.flatMap(({ box: { place, needs }, name, strength }) =>
      needs.map(({ from, to, total }, i) => {
        const text = inMiddle<Tone>(
          `${name} total ${i}`,
          [x(from) + form.inset, y(place)],
          `${total}`,
          "dark",
          form.number,
          { anchor: "start" },
        );
        const need = edgesOf(text)[1] + 0.15 * form.inset - x(from);
        return { ...text, strength: strength * roomFor(need, x(Math.min(now, to)) - x(from)) };
      }),
    ),
  };
}

/** The word in the dark part of the lowest bar. */
function drawWaits(
  key: string,
  { form, x, y }: Scale,
  [box]: readonly Box[],
  now: number,
  strength: number,
): Partial<Parts> {
  const { inset, waits: size } = form;
  const from = x(box?.needs.at(-1)?.to ?? 0);
  const text = typeset<Tone>(
    `${key} word`,
    [from + 0.6 * inset, y(0) + HALF_WORD * size],
    "waits",
    "ink",
    "note",
    { size, anchor: "start" },
  );
  const need = edgesOf(text)[1] + 0.15 * inset - from;
  return { labels: [{ ...text, strength: strength * roomFor(need, x(now) - from) }] };
}

/** A copy: the total goes from the new box down into the old one, where nobody needs the old total any more. */
function drawCopies(
  key: string,
  { form, x, y }: Scale,
  boxes: readonly Box[],
  now: number,
  strength: number,
): Partial<Parts> {
  const ways = copiesIn(boxes).flatMap(({ from, to }, i) => {
    const time = mix(from, to, 0.35);
    const done = smooth(within(now, time, to));
    const [start, end] = [y(1) + 0.4 * form.number + 0.3, y(0)];
    return done > 0 ? [{ i, at: x(time), start, end: mix(start, end, done), done }] : [];
  });
  return {
    lines: ways.map(
      ({ i, at, start, end }): Line<Tone> => ({
        key: `${key} copy ${i}`,
        points: [
          [at, start],
          [at, end],
        ],
        width: 0.5,
        tone: "ink",
        strength,
      }),
    ),
    dots: ways.map(
      ({ i, at, end, done }): Dot<Tone> => ({
        key: `${key} copy end ${i}`,
        at: [at, end],
        radius: 0.11 * form.bar,
        tone: "ink",
        strength: strength * smooth(within(done, 0, 0.2)),
      }),
    ),
  };
}

/** 1 if a round has started, and 0 before. */
const started = (round: number, now: number): number =>
  smooth(within(now, round - 0.1, round + 0.1));

/** The bottom of the memory, and the numbers of the table at the start of their rounds. */
function drawGround(
  key: string,
  { form, x, y }: Scale,
  end: number,
  rounds: number,
  brightOf: (round: number) => number,
  strength: number,
): Partial<Parts> {
  const under = y(0) + form.pitch - form.bar / 2;
  return {
    lines: [
      {
        key: `${key} ground`,
        points: [
          [x(0), under],
          [x(end), under],
        ],
        width: 0.3,
        tone: "ground",
        strength,
      },
    ],
    labels: TABLE.slice(0, rounds).map((number, i) =>
      typeset<Tone>(
        `${key} number ${i}`,
        [x(i + 1) + form.inset, form.table.y],
        `+${number}`,
        { from: "muted", to: "ink", k: brightOf(i + 1) },
        "value",
        { size: form.table.size, anchor: "start", strength },
      ),
    ),
  };
}

/** The line at the time of the picture, while a loop runs. It is as high as the pile. */
function drawNow(
  key: string,
  { form, x, y }: Scale,
  boxes: readonly Box[],
  now: number,
  strength: number,
): Partial<Parts> {
  const end = endOf(boxes);
  const top = Math.max(
    ...boxes.map(({ place, from }) => place * smooth(within(now, from - 0.08, from))),
  );
  const shows = smooth(within(now, 0, 0.2)) * (1 - smooth(within(now, end - 0.25, end)));
  return {
    lines: [
      {
        key: `${key} now`,
        points: [
          [x(now), y(0) + form.pitch - form.bar / 2],
          [x(now), y(top) - form.bar / 2 - 2],
        ],
        width: 0.3,
        tone: "ink",
        strength: strength * shows,
      },
    ],
  };
}

/** A large number with its words behind it. */
function drawCount(
  key: string,
  form: Form,
  which: "boxes" | "copies",
  count: number,
  strength: number,
): Partial<Parts> {
  const { [which]: at, size, words } = form.counts;
  const number = typeset<Tone>(`${key} ${which}`, at, `${count}`, "answer", "big", {
    size,
    anchor: "start",
    strength,
  });
  const text = which === "boxes" ? "boxes at once" : count === 1 ? "copy" : "copies";
  return {
    labels: [
      number,
      typeset<Tone>(
        `${key} ${which} words`,
        [edgesOf(number)[1] + 0.4 * words, at[1]],
        text,
        "ink",
        "name",
        {
          size: words,
          anchor: "start",
          strength,
        },
      ),
    ],
  };
}

/** A free place under a box that is still there, from one time to another. */
function drawHole(
  key: string,
  { form, x, y }: Scale,
  [from, to]: readonly [from: number, to: number],
  strength: number,
): Partial<Parts> {
  const [left, right] = [x(from) + 0.6, x(to)];
  const open = smooth(within(right - left, 0.4, 3.4)) * strength;
  if (open <= 0) {
    return {};
  }
  const middle: Place = [mix(left, right, 0.5), y(0)];
  const word = inMiddle<Tone>(`${key} word`, middle, "hole", "ink", 0.9 * form.word);
  const [first, last] = edgesOf(word);
  const corner: Place = [left, y(0) - form.bar / 2];
  return {
    lines: [
      lineAround<Tone>(key, corner, [right - left, form.bar], 0.3, "ink", open, ROUND_CORNER),
    ],
    labels: [{ ...word, strength: open * roomFor(last - first + 2, right - left) }],
  };
}

/** The first step: a block with another block in it. The end of the outer block cannot be before the inner one. */
function drawPair(scale: Scale, time: number, early: number, strength: number): Partial<Parts> {
  const { form, x, y } = scale;
  const { outer, inner } = PAIR;
  const end = mix(outer[1], PAIR.early, early);
  const words = (name: string, place: number, from: number, to: number) => {
    const text = inMiddle<Tone>(name, [x(from) + form.inset, y(place)], name, "dark", form.word, {
      anchor: "start",
    });
    const need = edgesOf(text)[1] + 0.15 * form.inset - x(from);
    return { ...text, strength: strength * roomFor(need, x(Math.min(time, to)) - x(from)) };
  };
  const hole = drawHole("hole", scale, [end, inner[1]], strength);
  return {
    surfaces: [
      ...barOf("outer", scale, 0, [outer[0], end], time, "even", 1, strength),
      ...barOf("inner", scale, 1, inner, time, "odd", 1, strength),
    ],
    lines: hole.lines ?? [],
    labels: [
      words("outer block", 0, outer[0], outer[1]),
      words("inner block", 1, inner[0], inner[1]),
      ...(hole.labels ?? []),
    ],
  };
}

/** The width of the picture in the film: the time until the end of the last block. */
const FILM_END = endOf(LOOPS.blocks);

/** The loop with blocks, and then the second run with the early ends. */
function drawLoop(scale: Scale, shot: Shot, strength: number): readonly Partial<Parts>[] {
  const { blocksTime, cut, freeTime } = shot;
  const { free } = LOOPS;
  const blocks = blocksOf(shot);
  /** A box has another place in the second run. Its old bar goes when the time comes there. */
  const moves = ({ round, place }: Box): boolean => free[round]?.place !== place;
  const gone = (from: number): number => smooth(within(freeTime, from - 0.5, from - 0.05));
  const [first, second, third] = blocks;
  return [
    drawBoxes(
      "blocks",
      scale,
      blocks,
      blocksTime,
      (box) => strength * (moves(box) ? 1 - gone(box.from) : 1),
    ),
    drawBoxes(
      "free",
      scale,
      free.filter(({ round }) => blocks.some((box) => box.round === round && moves(box))),
      freeTime,
      () => strength,
    ),
    // The first hole. In the second run, the third box takes this place.
    drawHole(
      "first hole",
      scale,
      [first?.to ?? 0, second?.to ?? 0],
      strength * (1 - gone(third?.from ?? 0)),
    ),
    drawWaits("blocks", scale, blocks, blocksTime, strength * (1 - smooth(within(cut, 0, 0.3)))),
    drawNow("blocks", scale, blocks, blocksTime, strength),
    drawNow("free", scale, free, freeTime, strength),
  ];
}
/** The boxes of the loop with blocks. `cut`: their ends go back to the last reads. */
const blocksOf = ({ cut }: Shot): readonly Box[] =>
  LOOPS.blocks.map((box, i) => ({ ...box, to: mix(box.to, LOOPS.free[i]?.to ?? box.to, cut) }));

/** The loop that copies each new total into the old box. */
const drawCopyLoop = (scale: Scale, { copyTime }: Shot, strength: number) => [
  drawBoxes("copy", scale, LOOPS.copy, copyTime, () => strength),
  drawCopies("copy", scale, LOOPS.copy, copyTime, strength),
  drawNow("copy", scale, LOOPS.copy, copyTime, strength),
];

/** The loop of the film: its boxes, the numbers of the table, and the counts. */
function drawFilm(form: Form, shot: Shot): readonly Partial<Parts>[] {
  const { loop, copy, blocksTime, freeTime, copyTime, counted } = shot;
  const strength = afterOther(loop + copy);
  if (strength <= 0) {
    return [];
  }
  const scale = scaleOf(form, FILM_END);
  /** At the start of the second run, all numbers get quiet again. */
  const brightOf = (round: number): number => {
    const before = started(round, blocksTime) * (1 - smooth(within(freeTime, 0, 0.5)));
    return mix(before + started(round, freeTime), started(round, copyTime), copy);
  };
  const [boxes, time] = copy > 0.5 ? [LOOPS.copy, copyTime] : [blocksOf(shot), blocksTime];
  const done = copiesIn(LOOPS.copy).filter(({ to }) => to <= copyTime).length;
  return [
    drawGround("film", scale, FILM_END, ROUNDS, brightOf, strength),
    ...(loop > 0 ? drawLoop(scale, shot, afterOther(loop)) : []),
    ...(copy > 0 ? drawCopyLoop(scale, shot, afterOther(copy)) : []),
    drawCount("film", form, "boxes", mostUntil(boxes, time), strength * afterOther(counted)),
    drawCount("film", form, "copies", done, afterOther(copy) * counted),
  ];
}

/** What the person sets: the number of rounds, and the way (a place in `WAYS`). */
export interface Own {
  readonly rounds: number;
  readonly way: number;
}
/** The first picture of the last step: three rounds with blocks. */
export const OWN: Own = { rounds: 3, way: 0 };
export function ownOutcome({ rounds, way }: Own) {
  const name: Way = WAYS[way] ?? "blocks";
  const boxes = boxesOf(name, rounds);
  return {
    way: name,
    rounds,
    boxes: mostUntil(boxes, endOf(boxes)),
    copies: copiesIn(boxes).length,
  };
}
const WAY_WORDS = { blocks: "blocks", free: "free early", copy: "copy" } as const;

const OWN_END = endOf(boxesOf("blocks", TABLE.length));

/** The last step. */
function drawOwn(form: Form, own: Own, strength: number) {
  const outcome = ownOutcome(own);
  const boxes = boxesOf(outcome.way, own.rounds);
  const end = endOf(boxes);
  // The most rounds fill the width, so a round is as wide in each picture of this step.
  const scale = scaleOf(form, OWN_END);
  const pills = (place: Form["ways"], key: string, words: readonly string[], on: number) =>
    pillsOf<Tone>(place, key, words, strength, { on: "ink", off: "muted" }, (i) => i === on);
  const rounds = pills(
    form.rounds,
    "rounds",
    TABLE.map((_, i) => `${i + 1}`),
    own.rounds - 1,
  );
  const ways = pills(
    form.ways,
    "way",
    WAYS.map((way) => WAY_WORDS[way]),
    own.way,
  );
  const area = (pill: Pill<Tone>, set: Partial<Own>, isFirst: boolean, label: string): Area => ({
    ...areaOf(pill, set as Record<string, number>, pill.on && !isFirst),
    label,
  });
  const lastPill = Math.max(...rounds.flatMap(({ outline }) => outline.map(([x]) => x)));
  return {
    areas: [
      ...rounds.map((pill) =>
        area(
          pill,
          { rounds: pill.i + 1 },
          own.rounds === OWN.rounds,
          pill.i === 0 ? "1 round" : `${pill.i + 1} rounds`,
        ),
      ),
      ...ways.map((pill) =>
        area(pill, { way: pill.i }, own.way === OWN.way, `The way "${pill.words}"`),
      ),
    ],
    parts: joined([
      choiceLayer<Tone>([...rounds, ...ways], { filled: "button", edge: "muted" }),
      {
        labels: [
          typeset<Tone>(
            "rounds word",
            [lastPill + form.rounds.gap, form.rounds.at[1] + 0.3 * form.rounds.size],
            "rounds",
            "ink",
            "value",
            { size: form.rounds.size, anchor: "start", strength },
          ),
        ],
      },
      drawGround("own", scale, OWN_END, own.rounds, () => 1, strength),
      drawBoxes("own", scale, boxes, end, () => strength),
      ...(outcome.way === "blocks" ? [drawWaits("own", scale, boxes, end, strength)] : []),
      drawCount("own", form, "boxes", outcome.boxes, strength),
      ...(outcome.way === "copy"
        ? [
            drawCopies("own", scale, boxes, end, strength),
            drawCount("own", form, "copies", outcome.copies, strength),
          ]
        : []),
    ]),
  };
}

export function draw(form: Form, shot: Shot, own: Own, isFree: boolean): Drawing<Tone> {
  const { asks, notes } = shot;
  const yours = shot.own > 0 ? drawOwn(form, own, afterOther(shot.own)) : null;
  const answers = pillsOf<Tone>(form.answers, "answer", ANSWERS, afterOther(asks), {
    on: "dark",
    off: "ink",
  });
  const pair = afterOther(shot.pair);
  const parts = joined([
    ...(pair > 0 ? [drawPair(scaleOf(form, PAIR.outer[1]), shot.pairTime, shot.early, pair)] : []),
    ...drawFilm(form, shot),
    yours?.parts ?? {},
  ]);
  const noteLabels = NOTE_IDS.flatMap((id): readonly Label<Tone>[] =>
    noteLines<Tone>(`note ${id}`, form, NOTES[id], "ink", afterOther(notes[id])),
  );
  return {
    boxes: [],
    surfaces: visible([
      ...parts.surfaces,
      ...answers.map(
        ({ key, outline, strength }): Surface<Tone> => ({
          key,
          outline,
          tone: "button",
          light: 1,
          strength,
        }),
      ),
    ]),
    lines: visible(parts.lines),
    dots: visible(parts.dots),
    labels: visible([...parts.labels, ...answers.map(({ text }) => text), ...noteLabels]),
    areas: [
      ...(asks === 1 ? answers.map((pill) => areaOf(pill, { guess: pill.i + 1 })) : []),
      ...(isFree ? (yours?.areas ?? []) : []),
    ],
  };
}
