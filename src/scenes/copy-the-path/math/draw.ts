/** The picture of a moment, in one of the two forms. */
import {
  type Area,
  between,
  type Drawing,
  inkOn,
  type Label,
  type Line,
  type Place as Point,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { mix, within } from "../../../math/motion";
import { areaOf, HALF_WORD, inMiddle, noteLines, piece, pillsOf } from "../../../math/parts";
import { type Block, CHANGES, type Disk, FILES, newestOf } from "./disk";
import { type Moment, NOTE_IDS, NOTES, type Shot } from "./film";
import { type Form, levelOf } from "./form";
import type { Tone } from "./tones";

/** The answers to the question: how many blocks must be new. */
export const ANSWERS = ["1 block", "3 blocks", "7 blocks"] as const;
/** Not "Start again": the start is a block here. */
export const AGAIN = "Begin again";

/** What the person has chosen in the last step. */
export interface Choice {
  readonly disk: Disk;
  /** The root whose tree is bright. */
  readonly chosen: number;
  /** The files that the person has changed. */
  readonly changes: readonly number[];
}

interface Spot {
  readonly left: number;
  readonly top: number;
  readonly width: number;
}
/** The place of a block: beside the block that it replaces. */
function spotOf(form: Form, { place, old }: Block): Spot {
  const { top, width, next } = form.rows[levelOf(place)];
  let left = form.left[place];
  for (let before = old; before !== null; before = before.old) {
    left += next;
  }
  return { left, top, width };
}
/** Where the block is now: on its way from the old block, or at its place. */
function nowOf(form: Form, block: Block, { here }: Shot): Spot {
  const own = spotOf(form, block);
  return block.old === null
    ? own
    : { ...own, left: mix(spotOf(form, block.old).left, own.left, here[block.number] ?? 0) };
}
const above = (form: Form, { left, top, width }: Spot): Point => [left + width / 2, top - form.pad];
const below = (form: Form, { left, top, width }: Spot): Point => [
  left + width / 2,
  top + form.height + form.pad,
];
/** The end of a line to a block. */
function endAt(form: Form, { blocks }: Disk, number: number): Point {
  const block = blocks[number - 1];
  if (block === undefined) {
    throw new Error(`There is no block ${number}.`);
  }
  return above(form, spotOf(form, block));
}

/**
 * The lines of a block: one for each number in it. They grow down when the block is beside the old one.
 * They never go to another block, because a block is written one time only.
 */
function linesOf(form: Form, disk: Disk, block: Block, shot: Shot): readonly Line<Tone>[] {
  const { here, tied, light } = shot;
  const { number, names, old } = block;
  const from = below(form, nowOf(form, block, shot));
  const down = old === null ? (tied[number] ?? 0) : within(here[number] ?? 0, 0.5, 1);
  return names.map(
    (name, i): Line<Tone> => ({
      key: `line ${number} ${i}`,
      points: [from, between(from, endAt(form, disk, name), down)],
      width: form.wide,
      tone: {
        from: "quiet block",
        to: "block",
        k: Math.min(light[number] ?? 0, light[name] ?? 0),
      },
      strength: within(down, 0, 0.1),
    }),
  );
}

function blockOf(form: Form, block: Block, shot: Shot) {
  const { here, light } = shot;
  const { number, old } = block;
  const { left, top, width } = nowOf(form, block, shot);
  const isThere = here[number] ?? 0;
  const strength = old === null ? isThere : within(isThere, 0, 0.2);
  const lit = light[number] ?? 0;
  const y = top + form.height / 2;
  const surface: Surface<Tone> = {
    key: `block ${number}`,
    outline: piece(left, left + width, y, form.height, form.radius),
    tone: "block",
    light: lit,
    strength,
  };
  const text = inMiddle<Tone>(
    `number ${number}`,
    [left + width / 2, y],
    `${number}`,
    inkOn(lit),
    form.number,
    // A copy gets its number when it is beside the old block.
    { strength: old === null ? isThere : within(isThere, 0.7, 1) },
  );
  return { surface, text };
}

/** The start: the one block with a place that never changes. Its line goes to the root that counts. */
function startOf(form: Form, disk: Disk, { shot, from, to, k }: Moment) {
  const { here, tied, light } = shot.start;
  const {
    top,
    size: [width, height],
    word,
  } = form.start;
  const middle = form.left.root + form.rows.root.width / 2;
  const [left, right] = [middle - width / 2, middle + width / 2];
  const y = top + height / 2;
  const end = between(endAt(form, disk, from), endAt(form, disk, to), k);
  const begins: Point = [middle, top + height + form.pad];
  const surface: Surface<Tone> = {
    key: "start",
    outline: piece(left, right, y, height, form.radius),
    tone: "start",
    light,
    strength: here,
  };
  const text = typeset<Tone>(
    "start word",
    [middle, y + HALF_WORD * word],
    "start",
    inkOn(light),
    "value",
    { size: word, strength: here },
  );
  const line: Line<Tone> = {
    key: "start line",
    points: [begins, between(begins, end, tied)],
    width: 1.6 * form.wide,
    tone: { from: "quiet start", to: "start", k: light },
    strength: within(tied, 0, 0.1),
  };
  return { surface, text, line };
}

/** The names of the places. A name is there when its first block is there. */
function namesOf(form: Form, { blocks }: Disk, { here }: Shot): readonly Label<Tone>[] {
  const { size, ...places } = form.names;
  const files = FILES.map((file) =>
    typeset<Tone>(`name ${file}`, [form.left[file], form.fileName.y], file, "text", "value", {
      size: form.fileName.size,
      anchor: "start",
    }),
  );
  const others = blocks.flatMap(({ number, place, old }) => {
    const level = levelOf(place);
    if (old !== null || level === "files") {
      return [];
    }
    const [x, y] = places[level];
    return typeset<Tone>(
      `name ${place}`,
      [form.left[place] + x, form.rows[level].top + y],
      place,
      "text",
      "value",
      { size, anchor: "end", strength: here[number] ?? 0 },
    );
  });
  return [...files, ...others];
}

/** How many blocks a change needs, and what the disk holds. */
function countOf({ count }: Form, { blocks, roots }: Disk, shot: Shot): readonly Label<Tone>[] {
  const first = blocks.filter(({ old }) => old === null).length;
  const [last = 0, before = 0] = [...roots].reverse();
  return [
    typeset<Tone>("count", count.at, `${last - before} new blocks`, "answer", "count", {
      size: count.size,
      anchor: count.anchor,
      strength: afterOther(shot.count),
    }),
    typeset<Tone>(
      "sum",
      count.at,
      `${roots.length} trees of ${first} blocks: ${blocks.length} in all.`,
      "text",
      "value",
      { size: count.sum, anchor: count.anchor, strength: afterOther(shot.sum) },
    ),
  ];
}

/** `choice`: what the person has done in the last step. */
export function draw(form: Form, moment: Moment, choice: Choice): Drawing<Tone> {
  const { shot } = moment;
  const { disk } = choice;
  const inPills = { on: "dark", off: "text" } as const;
  const answers = pillsOf<Tone>(form.pills, "ask", ANSWERS, afterOther(shot.ask), inPills);
  const isChanged = choice.changes.length > 0;
  const again = pillsOf<Tone>(
    { ...form.pills, at: form.again },
    "again",
    [AGAIN],
    isChanged ? shot.free : 0,
    inPills,
  );
  const pills = [...answers, ...again];
  const start = startOf(form, disk, moment);
  const blocks = disk.blocks.map((block) => blockOf(form, block, shot));
  return {
    boxes: [],
    surfaces: visible([
      // A new block comes out from below the old one.
      ...blocks.map(({ surface }) => surface).reverse(),
      start.surface,
      ...pills.map(
        ({ key, outline, strength }): Surface<Tone> => ({
          key,
          outline,
          tone: "button",
          light: 1,
          strength,
        }),
      ),
    ]),
    lines: visible(
      // The bright lines lie on the quiet ones.
      [...disk.blocks.flatMap((block) => linesOf(form, disk, block, shot)), start.line].sort(
        (a, b) => lightOf(a) - lightOf(b),
      ),
    ),
    dots: [],
    labels: visible([
      start.text,
      ...blocks.map(({ text }) => text),
      ...namesOf(form, disk, shot),
      ...countOf(form, disk, shot),
      ...pills.map(({ text }) => text),
      ...NOTE_IDS.flatMap((id) =>
        noteLines<Tone>(`note ${id}`, form, NOTES[id], "text", afterOther(shot.notes[id])),
      ),
    ]),
    areas:
      shot.ask === 1
        ? answers.map((pill) => areaOf(pill, { value: pill.i + 1 }))
        : shot.free === 1
          ? [
              ...filesIn(form, choice),
              ...(isChanged
                ? again.map((pill) => ({
                    ...areaOf(pill, changed([])),
                    startsAgain: true,
                  }))
                : []),
              ...rootsIn(form, choice),
            ]
          : [],
  };
}
const lightOf = ({ tone }: Line<Tone>): number => (typeof tone === "object" ? tone.k : 1);

const cornersOf = (left: number, top: number, right: number, bottom: number): readonly Point[] => [
  [left, top],
  [right, top],
  [right, bottom],
  [left, bottom],
];
/** The values of the controls after these changes. The newest tree is bright. */
const changed = ([second = 0, third = 0]: readonly number[]) => ({ second, third, look: 0 });
/** A click on a file changes it. */
function filesIn(form: Form, { changes }: Choice): readonly Area[] {
  if (changes.length === CHANGES) {
    return [];
  }
  const { top, width, next: way } = form.rows.files;
  const { y, size } = form.fileName;
  return FILES.map((file, i) => ({
    key: `file ${file}`,
    corners: cornersOf(
      form.left[file] - form.pad,
      top - form.pad,
      form.left[file] + CHANGES * way + way + width + form.pad / 4,
      y + 0.3 * size,
    ),
    label: `Change ${file}`,
    tabStop: true,
    set: changed([...changes, i + 1]),
  }));
}
/** A click on a root shows its tree. The newest root is the last one: only its area comes and goes. */
function rootsIn(form: Form, { disk, chosen }: Choice): readonly Area[] {
  const newest = newestOf(disk);
  return disk.roots
    .map((root, i): Area | null => {
      const block = disk.blocks[root - 1];
      if (block === undefined || (root === newest && chosen === newest)) {
        return null;
      }
      const { left, top, width } = spotOf(form, block);
      const room = (form.rows.root.next - width) / 2;
      const corners = cornersOf(
        left - room,
        top - room,
        left + width + room,
        top + form.height + room,
      );
      const isChosen = root === chosen;
      return {
        key: `root ${root}`,
        corners,
        label: `Show the tree of root ${root}`,
        tabStop: true,
        set: { look: i + 1 },
        ...(isChosen ? { pressed: true } : {}),
      };
    })
    .filter((area) => area !== null);
}
