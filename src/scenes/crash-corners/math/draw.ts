/** The picture of a shot, in one of the two forms: the large disk, or the eight small ones. */
import { boxAt, cornersOf, wire } from "../../../math/cards";
import {
  type Area,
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
import { afterOther } from "../../../math/film";
import { mix, mixAll, smooth, within } from "../../../math/motion";
import { drawTile, middleOf, type Tile } from "../../../math/tile";
import { CHECKS, NOTE_IDS, NOTES, type Shot } from "./film";
import type { Form, TileColumn } from "./form";
import {
  CRASHED,
  DISKS,
  type Disk,
  EDGES,
  FILE,
  FIRST_WORDS,
  FULL,
  isWrong,
  NEXT,
  type Result,
  resultOf,
  VALUES,
  WRITES,
  type Write,
} from "./story";

export type Tone = Write | "answer" | "empty" | "room" | "text" | "muted" | "dark";

const NAMES: Readonly<Record<Write | "full", string>> = {
  file: `file ${FILE}`,
  full: `block ${FULL}`,
  block: `block ${NEXT}`,
  map: "map",
};
const SAYS: Readonly<Record<Result, string>> = {
  "old plan": "old plan",
  "new plan": "new plan",
  "wrong words": "wrong words",
  "looks free": `${NEXT} looks free`,
  lost: `block ${NEXT} lost`,
};
/** The line of the map is quiet: plum is never a thin line. */
const LINE_TONES: Readonly<Record<Write, Tone>> = { file: "file", block: "block", map: "muted" };

const ROOM_RADIUS = 3;
const EDGE = 0.5;
const BEST_EDGE = 0.8;
/** What a line, the words below a disk and the plum of the map keep while they are quiet. */
const QUIET = { line: 0.35, says: 0.8, map: 0.5 } as const;
const EMPTY = { name: "", value: "" } as const;

interface Piece {
  readonly surfaces: readonly Surface<Tone>[];
  readonly labels: readonly Label<Tone>[];
}
interface Look {
  readonly light: number;
  readonly strength: number;
  /** From 0 to 1: the write is not done, so only its empty place is there. */
  readonly gone?: number;
}

/** One of the three parts. The map has light words at all times. Its plum gets weaker when it is quiet. */
function partOf(
  key: string,
  write: Write,
  tile: Tile<TileColumn>,
  values: Readonly<Record<TileColumn, string>>,
  { light, strength, gone = 0 }: Look,
): Piece {
  const isMap = write === "map";
  const { surfaces, labels } = drawTile<TileColumn, Tone>(key, tile, values, {
    tone: write,
    light: isMap ? 0 : light,
    strength,
    gone,
  });
  if (!isMap || gone >= 1) {
    return { surfaces, labels };
  }
  const plum = surfaces.map((one) =>
    one.tone === write ? { ...one, strength: one.strength * mix(QUIET.map, 1, light) } : one,
  );
  const ground = surfaces
    .filter(({ tone }) => tone === write)
    .map((one) => ({ ...one, key: `${key}-ground`, tone: "empty" as const, strength }));
  return { surfaces: [...ground, ...plum], labels };
}

const together = (pieces: readonly Piece[]): Piece => ({
  surfaces: pieces.flatMap(({ surfaces }) => surfaces),
  labels: pieces.flatMap(({ labels }) => labels),
});
const weaker = (labels: readonly Label<Tone>[], share: number): readonly Label<Tone>[] =>
  labels.map((text) => ({ ...text, strength: text.strength * share }));

/** The place of one part in a small disk. */
function smallTile({ small }: Form, disk: Disk, write: Write): Tile<TileColumn> {
  const [width, height] = small.part;
  const i = WRITES.indexOf(write);
  const [x, y] = small.middleOf(disk);
  const round = height / 2;
  const isLast = i === WRITES.length - 1;
  return {
    at: [x + (i - WRITES.length / 2) * width, y - height / 2],
    size: [width, height],
    radii: [i === 0 ? round : 0, isLast ? round : 0, isLast ? round : 0, i === 0 ? round : 0],
    columns: [],
  };
}

/** The word on one part of a small disk. A round end needs a little room, so the word goes to the inner side. */
function smallWord(form: Form, disk: Disk, write: Write, look: Look): Label<Tone> {
  const { at, size } = smallTile(form, disk, write);
  const { wordSize } = form.small;
  const isDone = disk.done.includes(write);
  const inward = { file: 0.35, block: 0, map: -0.35 }[write];
  return typeset<Tone>(
    `${disk.id} ${write} word`,
    [at[0] + size[0] / 2 + inward, at[1] + size[1] / 2 + 0.34 * wordSize],
    write,
    isDone ? inkOn(write === "map" ? 0 : look.light) : "muted",
    "note",
    { size: wordSize, strength: look.strength },
  );
}

function smallDisk(form: Form, disk: Disk, shot: Shot): Piece {
  const isFirst = disk.id === CRASHED.id;
  const look: Look = {
    light: shot.diskLight[disk.id] ?? 0,
    strength: isFirst ? 1 : shot.others,
  };
  const parts = WRITES.map((write) => {
    const gone = disk.done.includes(write) ? 0 : 1;
    const key = `${disk.id} ${write}`;
    const tile = smallTile(form, disk, write);
    return partOf(key, write, tile, EMPTY, { ...look, gone });
  });
  const { saysDown, saysSize } = form.small;
  const says = typeset<Tone>(
    `${disk.id} says`,
    shifted(form.small.middleOf(disk), 0, saysDown),
    SAYS[resultOf(disk)],
    isWrong(disk) ? "text" : "muted",
    "note",
    {
      size: saysSize,
      strength: (shot.says[disk.id] ?? 0) * mix(QUIET.says, 1, look.light),
    },
  );
  const words = WRITES.map((write) => smallWord(form, disk, write, look));
  return together([...parts, { surfaces: [], labels: [...words, says] }]);
}

/** The large disk on its way to be one of the small ones: its three parts come together. */
function largeParts(form: Form, shot: Shot): Piece {
  const { small, light, second, sent } = shot;
  const [leaves, comes] = [1 - within(small, 0, 0.35), smooth(within(small, 0.7, 1))];
  const k = smooth(within(small, 0.15, 0.9));
  return together(
    WRITES.map((write) => {
      const isDone = CRASHED.done.includes(write);
      const { before, after } = VALUES[write];
      const tile = mixAll(
        form.tiles[write],
        { ...smallTile(form, CRASHED, write), columns: form.tiles[write].columns },
        k,
      );
      const piece = partOf(
        `${CRASHED.id} ${write}`,
        write,
        tile,
        { name: NAMES[write], value: write === "file" && sent >= 1 ? after : before },
        {
          light: mix(light[write], 1, isDone ? k : 0),
          strength: write === "file" ? 1 : smooth(second),
          gone: isDone ? 0 : smooth(within(small, 0.35, 0.8)),
        },
      );
      return {
        surfaces: piece.surfaces,
        labels: [
          ...weaker(piece.labels, leaves),
          smallWord(form, CRASHED, write, { light: 1, strength: comes }),
        ],
      };
    }),
  );
}

export function draw(form: Form, shot: Shot, stop: Disk | null): Drawing<Tone> {
  const { small, power, sent, light } = shot;
  // The rooms, block 3 and the lines to the blocks are only at the large disk.
  const large = 1 - within(small, 0, 0.35);
  const { waiting, tiles } = form;

  const room = (key: "memory" | "disk", strength: number): Surface<Tone> =>
    boxAt<Tone>(key, form[key].at, form[key].size, ROOM_RADIUS, "room", { light: 0, strength });
  const title = (key: "memory" | "disk", words: string, strength: number) =>
    typeset<Tone>(`${key} title`, form[key].title, words, "text", "name", {
      anchor: "start",
      size: form.titleSize,
      strength,
    });

  const inMemory = WRITES.map((write) =>
    partOf(
      `waiting ${write}`,
      write,
      waiting[write],
      { name: NAMES[write], value: VALUES[write].after },
      { light: shot.waitLight[write], strength: smooth(shot.waits[write]) * power },
    ),
  );
  const full = partOf(
    "full",
    "block",
    tiles.full,
    { name: NAMES.full, value: FIRST_WORDS },
    { light: light.full, strength: large },
  );
  const down =
    sent > 0 && sent < 1
      ? partOf(
          "file on its way",
          "file",
          {
            ...tiles.file,
            at: [tiles.file.at[0], mix(waiting.file.at[1], tiles.file.at[1], sent)],
          },
          { name: NAMES.file, value: VALUES.file.after },
          { light: 1, strength: 1 },
        )
      : null;

  const [fileX, fileY]: Place = [tiles.file.at[0] + tiles.file.size[0], middleOf(tiles.file)];
  const pointer = (key: "full" | "block", reach: Shot["toNext"], shown: number) =>
    wire<Tone>(
      `line ${key}`,
      [fileX, fileY],
      [tiles[key].at[0], middleOf(tiles[key])],
      { ...reach, strength: reach.strength * large * mix(0.5, 1, shown) },
      "text",
      { leaves: "sideways" },
    );
  const pointers = [
    pointer("full", { part: 1, strength: 1 }, Math.min(light.file, light.full)),
    pointer("block", shot.toNext, Math.min(light.file, light.block)),
  ];

  const parts = small >= 1 ? together(DISKS.map((one) => smallDisk(form, one, shot))) : null;
  const shownParts = parts ?? largeParts(form, shot);

  return {
    boxes: [],
    surfaces: visible([
      room("memory", power),
      room("disk", large),
      ...inMemory.flatMap(({ surfaces }) => surfaces),
      ...full.surfaces,
      ...shownParts.surfaces,
    ]),
    lines: visible([...pointers.map(({ line }) => line), ...edgesOf(form, shot)]),
    dots: visible(pointers.flatMap(({ dots }) => dots)),
    labels: visible([
      title("memory", "Memory", power),
      title("disk", "Disk", large),
      ...inMemory.flatMap(({ labels }) => labels),
      ...full.labels,
      ...shownParts.labels,
      // In the middle of a move, no note shows. So a note never changes its place in sight.
      ...NOTE_IDS.map((id) => noteAt(form, `note ${id}`, NOTES[id], shot.notes[id], small > 0.5)),
      ...(stop === null ? [] : [noteAt(form, "check", CHECKS[stop.id as CheckId], 1, true)]),
    ]),
    areas: shot.free === 1 ? areasOf(form, stop) : [],
    ...(down === null ? {} : { moving: { plates: [], lines: [], ...down } }),
  };
}
type CheckId = keyof typeof CHECKS;

const noteAt = (form: Form, key: string, words: string, shown: number, isLow: boolean) =>
  typeset<Tone>(key, isLow ? form.notes.low : form.notes.at, words, "text", "note", {
    anchor: "start",
    size: form.notes.size,
    strength: afterOther(shown),
  });

/** One line for each write that is left at each disk. */
const edgesOf = ({ small }: Form, shot: Shot): readonly Line<Tone>[] =>
  EDGES.map(({ key, write, from, to }) => {
    const light = shot.edgeLight[key] ?? 0;
    const [start, end] = [
      shifted(small.middleOf(from), ...mixAll(small.bare, small.leaves, shot.says[from.id] ?? 0)),
      shifted(small.middleOf(to), ...small.arrives),
    ];
    const { part, strength } = shot.edges;
    const best = shot.best * light;
    const tone: Paint<Tone> = { from: LINE_TONES[write], to: "answer", k: best };
    return {
      key: `edge ${key}`,
      points: [start, [mix(start[0], end[0], part), mix(start[1], end[1], part)]],
      width: mix(EDGE, BEST_EDGE, best),
      tone,
      strength: strength * mix(QUIET.line, 1, light),
    };
  });

/** The eight disks, for a click. A second click on a disk gives all of them back. */
const areasOf = (form: Form, stop: Disk | null): readonly Area[] =>
  DISKS.map((disk, i) => {
    const { at } = smallTile(form, disk, "file");
    const [width, height] = form.small.part;
    return {
      key: `stop ${disk.id}`,
      corners: cornersOf(at, [WRITES.length * width, height]),
      label: `Stop here. Written: ${disk.done.length === 0 ? "nothing" : disk.done.join(", ")}`,
      pressed: stop?.id === disk.id,
      tabStop: true,
      set: { stop: i + 1 },
    };
  });
