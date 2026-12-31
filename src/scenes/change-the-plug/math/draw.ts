/** The picture of a moment, in one of the two forms. */
import { boxAt, cornersOf, textIn, wire } from "../../../math/cards";
import {
  type Area,
  between,
  type Dot,
  type Drawing,
  edgesOf,
  inkOn,
  type Label,
  type Line,
  label,
  type Place,
  type Surface,
  shifted,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { mix, smooth, smoother, within } from "../../../math/motion";
import { cutOut } from "../../../math/outline";
import { areaOf, inMiddle, noteLines, pillsOf } from "../../../math/parts";
import { type Moment, NOTE_IDS, NOTES, type Shot } from "./film";
import type { Form } from "./form";
import {
  BOXES,
  type Box,
  ENDS,
  type End,
  type Moves,
  PROGRAMS,
  type Program,
  WORDS,
} from "./plugs";
import type { Tone } from "./tones";

/** The answers to the question "Who moves a line to the file?". */
export const ANSWERS = ["The shell", "The copy", "hello"] as const;

/** What a line keeps if nobody talks about it. */
const QUIET_LINE = 0.5;
/** A copy comes out of the shell. Its words show when it has left the words of the shell. */
const COMES = [0, 0.85] as const;
const WORDS_SHOW = [0.75, 1] as const;
/** The old program goes, the new one comes over it from the left, and then its words show. */
const OLD_GOES = [0, 0.25] as const;
const NEW_COMES = [0.15, 0.7] as const;
const NEW_SHOWS = [0.7, 0.95] as const;
/** A word goes over its line for this part of its way, and this high. Then it goes to its place. */
const ON_LINE = 0.85;
const OVER = 1.2;
/** If a copy changes and writes in one move, it has changed at this time. */
const CHANGED = 0.55;

const HEADINGS: Readonly<Record<Box, readonly [one: string, two: string]>> = {
  shell: ["The shell", "The shell"],
  hello: ["Its copy", "Its first copy"],
  bye: ["Its copy", "Its second copy"],
};
const END_NAMES: Readonly<Record<End, string>> = { screen: "Screen", file: "File note.txt" };

/** The row of a word at an end: the number of words that are there before it. */
const rowOf = (program: Program, end: End, { wrote }: Shot): number =>
  PROGRAMS.slice(0, PROGRAMS.indexOf(program)).filter((one) => wrote[one] === end).length;

/**
 * The values that a click on a plug sets. If the shell moves its line, the copies start again with
 * this line, and they do not move it.
 */
const afterClick = (moves: Moves, box: Box): Readonly<Record<string, number>> =>
  box === "shell"
    ? { shell: Number(!moves.shell), hello: 0, bye: 0 }
    : { [box]: Number(!moves[box]) };

export function draw(form: Form, { before, after, k }: Moment, moves: Moves): Drawing<Tone> {
  const soft = smoother(k);
  const now = (of: (shot: Shot) => number): number => mix(of(before), of(after), soft);
  const { box: size, plug, radius } = form;

  const room = now((shot) => shot.room);
  const topOf = (box: Box): number => mix(form.tops[box][0], form.tops[box][1], room);
  const cornerOf = (box: Box): Place => [form.left, topOf(box)];
  const { lands } = form;
  /** Where the line of a box comes to the screen or to the file. */
  const landingAt = (box: Box, end: End, shot: Shot): Place =>
    shifted(
      form.ends[end],
      0,
      box === "shell" ? lands.shell : lands.first + rowOf(box, end, shot) * lands.next,
    );
  const landing = (box: Box, shot: Shot): Place =>
    between(landingAt(box, "screen", shot), landingAt(box, "file", shot), shot.ends[box]);
  const plugAt = ([left, top]: Place): Place => [left + plug.at[0], top + plug.at[1]];
  const outOf = (corner: Place): Place => shifted(plugAt(corner), plug.size[0], plug.size[1] / 2);
  /** In one move, a copy can change and then write. */
  const isBoth = (program: Program): boolean =>
    before.changed[program] < after.changed[program] && before.wrote[program] === null;

  const boxes = BOXES.map((box) => {
    const [was, is] = [before.there[box] === 1, after.there[box] === 1];
    // In the first shots, a copy comes out of the shell. The two copies of the last step are only there.
    const comes = is && !was && after.room === 0;
    const way = comes ? smoother(within(k, ...COMES)) : 1;
    const corner = between(cornerOf("shell"), cornerOf(box), way);
    const strength =
      was && is
        ? 1
        : is
          ? comes
            ? smooth(within(k, 0, 0.15))
            : smooth(within(k, ...WORDS_SHOW))
          : was
            ? 1 - smooth(within(k, 0, 0.5))
            : 0;
    const shown = comes ? smooth(within(k, ...WORDS_SHOW)) : strength;
    const light = comes ? after.bright[box] : now(({ bright }) => bright[box]);
    const ink = inkOn(light);

    const isProgram = box !== "shell";
    const [old, next] = isProgram ? [before.changed[box], after.changed[box]] : [0, 0];
    // While a box goes away, it keeps its program.
    const stays = was && !is ? old : next;
    const changes = was && is && old === 0 && next === 1;
    const done = isProgram && isBoth(box) && after.wrote[box] !== null ? within(k, 0, CHANGED) : k;
    const covered = changes ? smooth(within(done, ...NEW_COMES)) : stays;
    const [width] = size;
    const part = (key: string, tone: Tone, from: number, to: number): Surface<Tone> => {
      const whole = boxAt<Tone>(`${key} ${box}`, corner, size, radius, tone, { light, strength });
      const outline = cutOut(whole.outline, form.left + from * width, form.left + to * width);
      return { ...whole, outline, whole: whole.outline };
    };
    const surfaces = [
      ...(covered < 1 ? [part("box", "shell", covered, 1)] : []),
      ...(covered > 0 ? [part("program", "program", 0, covered)] : []),
      boxAt<Tone>(`plug ${box}`, plugAt(corner), plug.size, 1.8, "plug", { strength }),
    ];

    const text = (key: string, spot: Form["name"], words: string, one: number) =>
      textIn<Tone>(`${box} ${key}`, corner, width, spot, words, ink, shown * one);
    const does = (key: string, verb: string, object: string, one: number) => {
      const [first, second] = form.does;
      return second === undefined
        ? [text(key, first, `${verb} ${object}`, one)]
        : [text(`${key} verb`, first, verb, one), text(key, second, object, one)];
    };
    const reads = (shot: Shot, one: number) =>
      does(`reads ${shot.reads}`, "reads", shot.reads, one);
    const oldWords = changes ? 1 - smooth(within(done, ...OLD_GOES)) : 1 - stays;
    const newWords = changes ? smooth(within(done, ...NEW_SHOWS)) : stays;
    const texts = [
      text("runs shell", form.name, "shell", oldWords),
      ...(before.reads === after.reads || !was
        ? reads(is ? after : before, oldWords)
        : is
          ? [
              ...reads(before, oldWords * afterOther(1 - soft)),
              ...reads(after, oldWords * afterOther(soft)),
            ]
          : reads(before, oldWords)),
      ...(isProgram
        ? [
            text("runs program", form.name, box, newWords),
            ...does("writes", "writes", `${WORDS[box]} to plug 1`, newWords),
          ]
        : []),
      inMiddle<Tone>(
        `${box} plug`,
        shifted(plugAt(corner), plug.size[0] / 2, plug.size[1] / 2),
        "1",
        "text",
        plug.text,
        { strength },
      ),
    ];
    const heading = (key: string, words: string, one: number) =>
      typeset<Tone>(`${box} ${key}`, shifted(corner, 0, -form.above), words, "muted", "note", {
        anchor: "start",
        size: form.heading,
        strength: shown * one,
      });
    const [alone, among] = HEADINGS[box];
    const headings =
      alone === among
        ? [heading("heading", alone, 1)]
        : [
            heading("heading", alone, afterOther(1 - room)),
            heading("heading two", among, afterOther(room)),
          ];

    // The line of a copy starts as the line of the shell.
    const [oldEnd, newEnd] = [landing(box, before), landing(box, after)];
    const land = comes
      ? between(landing("shell", before), newEnd, way)
      : was && !is
        ? oldEnd
        : is && !was
          ? newEnd
          : between(oldEnd, newEnd, soft);
    const line = wire<Tone>(
      `line ${box}`,
      outOf(corner),
      land,
      {
        part: 1,
        strength:
          strength * mix(QUIET_LINE, 1, comes ? after.lines[box] : now((shot) => shot.lines[box])),
      },
      "text",
      { leaves: "sideways" },
    );
    return { box, comes, corner, surfaces, texts: [...texts, ...headings], line };
  });

  const file = now((shot) => shot.file);
  const ends = ENDS.map((end) => {
    const strength = end === "file" ? file : 1;
    return {
      surface: boxAt<Tone>(`end ${end}`, form.ends[end], form.end, 2, "end", {
        light: 0,
        strength,
      }),
      name: typeset<Tone>(
        `name ${end}`,
        shifted(form.ends[end], 0, -form.above),
        END_NAMES[end],
        "muted",
        "note",
        { anchor: "start", size: form.heading, strength },
      ),
    };
  });

  /** A word in its end, or on its way there along the line. */
  const words = PROGRAMS.map((program) => {
    const [from, to] = [before.wrote[program], after.wrote[program]];
    const flies = from === null && to !== null && after.room === 0;
    const done = isBoth(program) ? within(k, CHANGED - 0.1, 1) : k;
    const shot = to === null ? before : after;
    const end = shot.wrote[program];
    const place =
      end === null ? null : shifted(landingAt(program, end, shot), form.word.x, form.word.down);
    const points = boxes.find(({ box }) => box === program)?.line.line.points ?? [];
    const { style, size: letters } = form.word;
    const [left, right] = edgesOf(
      label<Tone>("", [0, 0], WORDS[program], "text", style, { size: letters }),
    );
    return {
      flies,
      text:
        place === null
          ? null
          : typeset<Tone>(
              `word ${program}`,
              flies ? overLine(points, right - left, place, within(done, 0.25, 1)) : place,
              WORDS[program],
              { from: "text", to: "answer", k: now(({ answer }) => answer) },
              style,
              {
                anchor: "start",
                size: letters,
                strength: flies
                  ? smooth(within(done, 0.2, 0.35))
                  : from === null
                    ? smooth(within(k, ...WORDS_SHOW))
                    : to === null
                      ? 1 - smooth(within(k, 0, 0.4))
                      : 1,
              },
            ),
    };
  });

  const ask = afterOther(now((shot) => shot.ask));
  const pills = pillsOf<Tone>(form.pills, "mover", ANSWERS, ask, { on: "dark", off: "text" });
  const buttons = afterOther(now((shot) => shot.buttons));
  const buttonOf = (box: Box) => ({
    key: `button ${box}`,
    at: plugAt(cornerOf(box)),
  });

  const still = boxes.filter(({ comes }) => !comes);
  const moving = boxes.filter(({ comes }) => comes);
  const wordsThat = (flies: boolean) =>
    words.flatMap((word) => (word.text !== null && word.flies === flies ? [word.text] : []));

  return {
    boxes: [],
    surfaces: visible<Surface<Tone>>([
      ...ends.map(({ surface }) => surface),
      ...still.flatMap(({ surfaces }) => surfaces),
      ...BOXES.map((box) => {
        const { key, at } = buttonOf(box);
        return boxAt<Tone>(key, at, plug.size, 1.8, "button", { strength: buttons });
      }),
      ...pills.map(({ key, outline, strength }) => ({
        key,
        outline,
        tone: "button" as const,
        light: 1,
        strength,
      })),
    ]),
    lines: visible<Line<Tone>>(still.map(({ line }) => line.line)),
    dots: visible<Dot<Tone>>(still.flatMap(({ line }) => line.dots)),
    labels: visible<Label<Tone>>([
      ...ends.map(({ name }) => name),
      ...still.flatMap(({ texts }) => texts),
      ...wordsThat(false),
      ...pills.map(({ text }) => text),
      ...NOTE_IDS.flatMap((id) =>
        noteLines<Tone>(
          `note ${id}`,
          form.note,
          NOTES[id],
          "muted",
          afterOther(now(({ notes }) => notes[id])),
        ),
      ),
    ]),
    // A copy on its way lies over the other parts, and so does a word.
    moving: {
      plates: [],
      surfaces: visible<Surface<Tone>>(moving.flatMap(({ surfaces }) => surfaces)),
      lines: visible<Line<Tone>>(moving.map(({ line }) => line.line)),
      dots: visible<Dot<Tone>>(moving.flatMap(({ line }) => line.dots)),
      labels: visible<Label<Tone>>([...moving.flatMap(({ texts }) => texts), ...wordsThat(true)]),
    },
    areas: [
      ...(ask === 1 ? pills.map((pill) => areaOf(pill, { mover: pill.i + 1 })) : []),
      ...(buttons === 1
        ? BOXES.map((box): Area => {
            const { key, at } = buttonOf(box);
            const { reach } = form;
            return {
              key,
              corners: cornersOf(shifted(at, -reach, -reach), [
                plug.size[0] + 2 * reach,
                plug.size[1] + 2 * reach,
              ]),
              label: `Move the line of ${box} to the ${after.ends[box] === 1 ? "screen" : "file"}`,
              tabStop: true,
              set: afterClick(moves, box),
            };
          })
        : []),
    ],
  };
}

/**
 * The left end of a word on its way over a line, and then to `last`. The line goes only up or only
 * down, so its highest point below the word is at one of the two ends of the word.
 */
function overLine(points: readonly Place[], width: number, last: Place, done: number): Place {
  const [[start], [end]] = [points[0] ?? last, points.at(-1) ?? last];
  const at = (part: number): Place => {
    const step = within(part, 0, 1) * (points.length - 1);
    const [a = last, b = last] = [points[Math.floor(step)], points[Math.ceil(step)]];
    return between(a, b, step - Math.floor(step));
  };
  const way = smoother(done);
  const part = within(way, 0, ON_LINE);
  const [x, y] = at(part);
  const [, ahead] = at(part + width / (end - start));
  return between([x, Math.min(y, ahead) - OVER], last, smooth(within(way, ON_LINE, 1)));
}
