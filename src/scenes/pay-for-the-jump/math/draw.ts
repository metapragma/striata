/** The picture of a moment, in one of the two forms. */
import { bill, count } from "../../../math/disk/bill";
import {
  DEVICES,
  type Device,
  type Pieces,
  readsOf,
  timeFor,
  timeWords,
} from "../../../math/disk/time";
import {
  type Area,
  type Dot,
  type Drawing,
  edgesOf,
  inkOn,
  type Label,
  type Line,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { mix, smooth, unit, within } from "../../../math/motion";
import { roundedBox } from "../../../math/outline";
import { BLOCKS, CUTS, type Cuts, piecesAfter, twentyOf } from "./file";
import { LONG, NOTE_IDS, NOTES, type NoteId, type Shot, SLOTS, type SlotId } from "./film";
import type { Form } from "./form";
import type { Tone } from "./tones";

type Text = Label<Tone>;

/** Half of the height of the digits, for the size 1: a number with this baseline is in the middle. */
const HALF = 0.327;
/** The space between a block and the edge of the disk. */
const MARGIN = 0.8;

export interface Moment {
  readonly shot: Shot;
  /** The time that the disk has read, in one piece and in twenty pieces. */
  readonly row: number;
  readonly apart: number;
  readonly cuts: Cuts;
  /** The device that the person has selected. */
  readonly own: Device;
}

/** What a bar shows. */
interface Content {
  readonly name: string;
  readonly pieces: Pieces;
  readonly device: Device;
  readonly elapsed: number;
}

const DONE = Number.POSITIVE_INFINITY;
/** Nothing in the first half of the way, so that two texts never show at the same place. */
const late = (strength: number): number => smooth(within(strength, 0.5, 1));

function contentOf(id: SlotId, { shot, row, apart, cuts, own }: Moment): Content {
  const { disk, ssd, memory } = DEVICES;
  const one = (device: Device): Content => ({
    name: device.name,
    pieces: [1],
    device,
    elapsed: DONE,
  });
  switch (id) {
    case "row":
      return { name: "1 piece", pieces: [BLOCKS], device: disk, elapsed: row };
    case "apart":
      return { name: "20 pieces", pieces: twentyOf(1), device: disk, elapsed: apart };
    case "many": {
      const each = Math.round(10 ** shot.each);
      return {
        name: `20 pieces of ${count(each, "block")}`,
        pieces: twentyOf(each),
        device: disk,
        elapsed: DONE,
      };
    }
    case "disk":
      return one(disk);
    case "ssd":
      return one(ssd);
    case "memory":
      return one(memory);
    case "own": {
      const pieces = piecesAfter(cuts);
      return { name: count(pieces.length, "piece"), pieces, device: own, elapsed: DONE };
    }
  }
}

/** One bar with its words. */
function slotOf(form: Form, moment: Moment, id: SlotId) {
  const { shot } = moment;
  const { place, scale } = shot.slots[id];
  // One bar goes away before another one comes to the same place.
  const strength = late(shot.slots[id].strength);
  if (strength === 0) {
    return { surfaces: [], labels: [] };
  }
  const content = contentOf(id, moment);
  const { left, width } = form;
  const y = placeOf(isDevice(id) ? form.three : form.two, place);
  return bill<Tone>(
    id,
    { left, y, width },
    isDevice(id) ? form.low : form.slot,
    {
      ...content,
      // While the disk reads, the bar always has room: more time makes all parts smaller.
      scale: Math.max(
        id === "own" ? timeFor(twentyOf(1), content.device) : 10 ** scale,
        id === "row" || id === "apart" ? moment.apart : 0,
      ),
      sorted: shot.sorted,
      light: shot.light,
      strength,
    },
    {
      name: "text",
      time:
        id === "own"
          ? null
          : id === "apart"
            ? { from: "text", to: "answer", k: shot.answer }
            : "text",
      jumps: "jump",
      blocks: "block",
    },
  );
}

/** These notes show only while the person has selected their device. */
const NOTES_OF: Partial<Readonly<Record<NoteId, Device>>> = {
  onDisk: DEVICES.disk,
  onSsd: DEVICES.ssd,
  inMemory: DEVICES.memory,
};

const isDevice = (id: SlotId): boolean => id === "disk" || id === "ssd" || id === "memory";

/** The height of a slot. Between two places, the slot is on its way. */
function placeOf(places: readonly number[], at: number): number {
  const [before, after] = [Math.floor(at), Math.ceil(at)];
  return mix(places[before] ?? 0, places[after] ?? places[before] ?? 0, at - before);
}

/** The blocks on the disk, and one arc for each jump. */
function diskOf(form: Form, { shot, row, apart, cuts }: Moment) {
  const { y, height, jump, number } = form.disk;
  const long = unit(shot.each / Math.log10(LONG[2]));
  const block = mix(form.disk.block, form.disk.long, long);
  const { left, width } = form;
  /** For each block: 1 if a new piece starts with it. The first block always starts one. */
  const opens = [1, ...CUTS.map((cut) => Math.max(shot.spread, cuts[cut]))];
  const start = left + form.disk.start;
  // All pieces are far from each other, so all jumps are equally wide: from the middle of a
  // block, or from the start, to the middle of a block.
  const space = width - form.disk.start - (BLOCKS + 0.5) * block - MARGIN;
  const gap = space / opens.reduce((sum, open) => sum + open, 0);
  const lefts: number[] = [];
  for (const [i, open] of opens.entries()) {
    lefts.push((i === 0 ? start - block / 2 : (lefts[i - 1] ?? 0)) + block + open * gap);
  }

  // The disk reads the one piece first, and later the twenty pieces.
  const isApart = shot.spread > 0.5;
  const elapsed = isApart ? apart : row;
  const inOne = readsOf([BLOCKS], DEVICES.disk);
  const inTwenty = readsOf(twentyOf(1), DEVICES.disk);
  const reads = isApart ? inTwenty : inOne;
  /** 1 as soon as the disk has read this block. Softly from one reading to the other. */
  const lightOf = (i: number): number =>
    mix(
      row >= (inOne[0]?.from ?? 0) + (i + 1) * DEVICES.disk.block - 1e-9 ? 1 : 0,
      apart >= (inTwenty[i]?.to ?? 0) - 1e-9 ? 1 : 0,
      shot.spread,
    );
  /** The arcs of one reading go away before the ones of the next reading come. */
  const arcs = smooth(Math.abs(2 * shot.spread - 1));
  /** The disk goes away before a bar comes to its place. */
  const strength = late(shot.there);

  const surfaces: Surface<Tone>[] = [
    {
      key: "disk",
      outline: roundedBox([left + width / 2, y], [width, height], [2, 2, 2, 2]),
      tone: "empty",
      light: 0,
      strength,
    },
  ];
  const labels: Text[] = [];
  const lines: Line<Tone>[] = [];
  const top = y - height / 2;
  let head: Place = [start, top];
  for (const [i, x] of lefts.entries()) {
    const open = opens[i] ?? 0;
    const middle = x + block / 2;
    const light = lightOf(i);
    const [size, r]: [readonly [number, number], number] = [
      [block - 0.35, height - 2 * MARGIN],
      0.7,
    ];
    surfaces.push({
      key: `block ${i + 1}`,
      outline: roundedBox([middle, y], size, [r, r, r, r]),
      tone: "block",
      light: light * shot.light.blocks,
      strength,
    });
    if (number !== null) {
      labels.push(
        typeset<Tone>(
          `block ${i + 1}`,
          [middle, y + HALF * number],
          `${i + 1}`,
          inkOn(light * shot.light.blocks),
          "count",
          { size: number, strength: strength * (1 - unit(4 * long)) },
        ),
      );
    }
    const before: Place = i === 0 ? [start, top] : [(lefts[i - 1] ?? 0) + block / 2, top];
    // The way of this jump that is done.
    const { from } = (isApart ? reads[i] : reads[0]) ?? { from: 0 };
    const done = open === 0 ? 0 : unit((elapsed - (from - DEVICES.disk.jump)) / DEVICES.disk.jump);
    if (done > 0) {
      const points = arc(before, [middle, top], jump, done);
      lines.push({
        key: `jump ${i + 1}`,
        points,
        width: 0.55,
        tone: { from: "muted", to: "jump", k: shot.light.jumps },
        strength: strength * arcs * open,
      });
      head = points.at(-1) ?? head;
    }
    if (light === 1) {
      head = [middle, top];
    }
  }
  const reading = elapsed < (reads.at(-1)?.to ?? 0) ? 1 : 0;
  const dots: Dot<Tone>[] = [
    { key: "head", at: head, radius: 1.1, tone: "text", strength: strength * reading * arcs },
  ];
  return { surfaces, labels, lines, dots, lefts, block };
}

/** The first part of an arc from one place to another. A short arc is lower. */
function arc([x, y]: Place, [end]: Place, high: number, done: number): readonly Place[] {
  const parts = 32;
  const height = Math.min(high, 0.75 * (end - x));
  return Array.from({ length: parts + 1 }, (_, i): Place => {
    // Half of an ellipse, so a long way has a flat top.
    const turn = Math.PI * (i / parts) * done;
    return [mix(x, end, (1 - Math.cos(turn)) / 2), y - height * Math.sin(turn)];
  });
}

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const { shot, cuts, own } = moment;
  const disk = diskOf(form, moment);
  const slots = SLOTS.map((id) => slotOf(form, moment, id));
  const { note, answer, left } = form;
  const [y, height] = [form.disk.y, form.disk.height];

  const notes: Text[] = NOTE_IDS.flatMap((id) => {
    const lines = note.line === null ? [NOTES[id].join(" ")] : NOTES[id];
    return lines.map((text, i) =>
      typeset<Tone>(
        `note ${id} ${i}`,
        [left, (shot.there > 0.5 ? note.y : note.below) + i * (note.line ?? 0)],
        text,
        "text",
        "note",
        {
          anchor: "start",
          size: note.size,
          strength:
            late(shot.notes[id]) * (NOTES_OF[id] === undefined || NOTES_OF[id] === own ? 1 : 0),
        },
      ),
    );
  });

  const total = timeFor(piecesAfter(cuts), own);
  const [number = "", unitOfTime = ""] = timeWords(total).split(" ");
  const numberOf = (size: number): Text =>
    typeset<Tone>("answer", [left, answer.y], number, "answer", "giant", {
      anchor: "start",
      size,
      strength: late(shot.giant),
    });
  // A very short time has more digits. Then they are smaller, so that they have room.
  const [, end] = edgesOf(numberOf(answer.size));
  const giant = numberOf(answer.size * Math.min(1, (answer.room * form.width) / (end - left)));
  const ms = typeset<Tone>(
    "answer unit",
    [edgesOf(giant)[1] + 0.35 * answer.unit, answer.y],
    unitOfTime,
    "text",
    "title",
    { anchor: "start", size: answer.unit, strength: giant.strength },
  );

  const areas: Area[] =
    shot.giant === 1
      ? CUTS.map((cut, i) => {
          const middle =
            (disk.lefts[i + 1] ?? 0) -
            ((disk.lefts[i + 1] ?? 0) - (disk.lefts[i] ?? 0) - disk.block) / 2;
          const half = disk.block / 2;
          return {
            key: `cut ${i + 1}`,
            corners: [
              [middle - half, y - height / 2],
              [middle + half, y - height / 2],
              [middle + half, y + height / 2],
              [middle - half, y + height / 2],
            ],
            label: `A cut between block ${i + 1} and block ${i + 2}`,
            tabStop: true,
            pressed: cuts[cut] === 1,
            set: { [cut]: cuts[cut] === 1 ? 0 : 1 },
          };
        })
      : [];

  return {
    boxes: [],
    surfaces: visible([...disk.surfaces, ...slots.flatMap(({ surfaces }) => surfaces)]),
    lines: visible(disk.lines),
    dots: visible(disk.dots),
    labels: visible([
      ...disk.labels,
      ...slots.flatMap(({ labels }) => labels),
      ...notes,
      giant,
      ms,
    ]),
    areas,
  };
}
