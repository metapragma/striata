/** The picture of a moment, in one of the two forms. */
import { boxAt, cornersOf } from "../../../math/cards";
import {
  type Area,
  type Drawing,
  edgesOf,
  type Label,
  type Line,
  type Paint,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { clamp, mix, smooth, unit, within } from "../../../math/motion";
import { HALF, HALF_WORD, inMiddle } from "../../../math/parts";
import {
  BLOCKS,
  countOf,
  LIST_IDS,
  LISTS,
  type ListId,
  lastUse,
  nextUse,
  type Rule,
  readsOf,
  type Setting,
  staysOf,
  USES,
} from "./buffer";
import { COUNTED, COUNTED_IDS, NOTE_IDS, NOTES, type Shot } from "./film";
import type { Form } from "./form";
import type { Tone } from "./tones";

type Text = Label<Tone>;

export interface Moment {
  readonly shot: Shot;
  /** What the person has selected in the last step. */
  readonly own: Setting;
  /** False: the person has not changed anything. */
  readonly touched: boolean;
}

/** The corners of a surface are a little round. */
const RADIUS = 0.6;
/** The space between a surface and the end of its use. */
const INSET = 0.15;
/** The use of the loop that needs a place while the memory is full. */
const FIRST_LOSS = COUNTED.lru.places + 1;
/** How bright a block is that the scene does not talk about. */
const WEAK = 0.4;

/** A number of reads in the picture, and how well it shows. */
interface Count {
  readonly key: string;
  readonly setting: Setting;
  readonly strength: number;
}

/** What the picture shows: the numbers of the film, or the setting of the person. */
interface Scene extends Shot {
  readonly list: ListId;
  readonly settings: readonly Count[];
}
function sceneOf({ shot, own }: Moment): Scene {
  if (shot.own > 0) {
    const [list, stays] = [own.list, staysOf(own)];
    // The last number of the film becomes the number of the person.
    const settings = [{ key: "keeps", setting: own, strength: 1 }];
    return { ...shot, lines: LISTS[list], stays, places: own.places, list, settings };
  }
  const list = LIST_IDS.find((id) => shot.lists[id] > 0.5) ?? "loop";
  const settings = COUNTED_IDS.map((key) => ({
    key,
    setting: COUNTED[key],
    strength: afterOther(shot.counted[key]),
  }));
  return { ...shot, list, settings };
}

/** The places of the uses and of the lines. */
function placesOf({ half, left, top, line, space }: Form) {
  const step = (half - left) / USES;
  return {
    step,
    /** The right end of a use. 0: the left end of the first one. */
    end: (use: number): number => left + use * step,
    top: (block: number): number => top + (block - 1) * (line + space),
    middle: (block: number): number => top + (block - 1) * (line + space) + line / 2,
    bottom: top + BLOCKS.length * (line + space) - space,
  };
}
type Places = ReturnType<typeof placesOf>;

/** 1: the stay of a block after this use reaches its next use. */
function reachOf({ list, stays }: Scene, use: number): number {
  const next = nextUse(list, use);
  return use < 1 || next > USES ? 0 : within((stays[use - 1] ?? 0) - (next - use), -0.4, 0);
}

/** 1: the scene talks about this block, or about all. The others are quiet. */
function lightOf({ focus }: Scene, block: number): number {
  const others = BLOCKS.reduce((sum, one) => sum + (focus[one] ?? 0), 0);
  return mix(1, WEAK, unit(others - (focus[block] ?? 0)));
}

/** The uses, and the bars of the blocks in the memory. */
function drawUses(form: Form, places: Places, scene: Scene) {
  const { now, list, stays, lines } = scene;
  const cells: Surface<Tone>[] = [];
  const bars: Surface<Tone>[] = [];
  const reads: Surface<Tone>[] = [];
  const labels: Text[] = [];
  /** A part of a line, from a moment to a later one. */
  const partOf = (
    key: string,
    line: number,
    [from, to]: readonly [from: number, to: number],
    tone: Tone,
    look: { readonly light?: number; readonly strength?: number },
  ) =>
    boxAt<Tone>(
      key,
      [places.end(from) + INSET, places.top(line)],
      [Math.max(0, places.end(to) - places.end(from) - 2 * INSET), form.line],
      RADIUS,
      tone,
      look,
    );
  for (const [i, line] of lines.entries()) {
    const use = i + 1;
    const block = LISTS[list][i] ?? 0;
    const covered = unit(now - i);
    cells.push(partOf(`cell ${use}`, line, [i, use], "block", { light: 0 }));
    if (covered > 0) {
      const light = lightOf(scene, block);
      const next = nextUse(list, use);
      // A bar goes a little under the next use, so the two are one bar.
      const joins = now > next - 1 ? 0.3 * reachOf(scene, use) : 0;
      const end = Math.min(now, i + (stays[i] ?? 0)) + joins;
      const strength = unit(4 * covered);
      bars.push({
        ...partOf(`bar ${use}`, line, [i, end], "block", { light, strength }),
        // The light lies on the whole line, so two bars that meet look like one.
        whole: partOf("whole", line, [0, USES], "block", {}).outline,
      });
      const isRead = 1 - reachOf(scene, lastUse(list, use));
      reads.push(
        partOf(`read ${use}`, line, [i, i + covered], "read", {
          light,
          strength: strength * isRead,
        }),
      );
    }
    const near = scene.bandShows * unit(1 - Math.abs(scene.band - use));
    const k = Math.max(near, scene.focus[block] ?? 0);
    const tone: Paint<Tone> = covered > 0.5 ? "dark" : { from: "muted", to: "text", k };
    const at = [places.end(use - 0.5), places.middle(line)] as const;
    for (const id of scene.own > 0 ? [list] : LIST_IDS) {
      const strength = scene.own > 0 ? 1 : afterOther(scene.lists[id]);
      labels.push(
        inMiddle<Tone>(`use ${use} ${id}`, at, `${LISTS[id][i]}`, tone, form.number, { strength }),
      );
    }
  }
  return { surfaces: [...cells, ...bars, ...reads], labels };
}

/** The band on the use that is now, with its number below. */
function drawBand(form: Form, places: Places, { band, bandShows }: Scene) {
  const [top, bottom] = [form.top - 1.2, places.bottom + 1.2];
  const middle = places.end(band - 0.5);
  const words = `use ${Math.max(1, Math.round(band))}`;
  const text = (x: number): Text =>
    typeset<Tone>("now", [x, form.now], words, "text", "note", {
      size: form.small,
      strength: bandShows,
    });
  const [from, to] = edgesOf(text(0));
  const surface = boxAt<Tone>(
    "band",
    [places.end(band - 1) - INSET, top],
    [places.step + 2 * INSET, bottom - top],
    RADIUS,
    "empty",
    { strength: bandShows },
  );
  return { surface, label: text(clamp(middle, -form.half - from, form.half - to)) };
}

/** From use 6 to the next use of each block that is in the memory then. */
function drawAhead(places: Places, scene: Scene): readonly Line<Tone>[] {
  const { ahead, now } = scene;
  // A line begins where the bar of its block ends, so the two together are the way from use to use.
  const start = places.end(FIRST_LOSS - 1) + INSET;
  return LISTS.loop.slice(0, FIRST_LOSS - 1).map((block, i) => {
    const end = places.end(nextUse("loop", i + 1) - 1) - 0.3;
    const y = places.middle(block);
    // A line that goes does not run back: it becomes weak.
    const goes = now > FIRST_LOSS - 1;
    return {
      key: `ahead ${block}`,
      points: [
        [start, y],
        [goes ? end : mix(start, end, smooth(ahead)), y],
      ],
      width: 0.6,
      tone: "text",
      strength:
        (goes ? smooth(within(ahead, 0.5, 1)) : smooth(within(ahead, 0, 0.1))) *
        lightOf(scene, block),
    };
  });
}

/** The names of the lines, and the words at the first use. */
function wordsAtLines(form: Form, places: Places, { words, focus }: Scene): readonly Text[] {
  const names = BLOCKS.map((block) =>
    typeset<Tone>(
      `block ${block}`,
      [-form.half, places.middle(block) + HALF * form.small],
      `${form.name}${block}`,
      { from: "muted", to: "text", k: focus[block] ?? 0 },
      "note",
      { anchor: "start", size: form.small },
    ),
  );
  const y = places.middle(1) + HALF_WORD * form.small;
  const textOf = (key: "disk" | "memory", tone: Tone): Text =>
    typeset<Tone>(`words ${key}`, [places.end(1) + 1, y], form.words[key], tone, "note", {
      anchor: "start",
      size: form.small,
      strength: afterOther(words[key]),
    });
  return [...names, textOf("disk", "text"), textOf("memory", "dark")];
}

/** How many blocks are in the memory now. */
const inMemory = ({ now, stays }: Scene): number =>
  stays.reduce(
    (sum, stay, i) => sum + within(now, i, i + 0.5) * within(i + stay - now, -0.5, 0),
    0,
  );

const boxOfPlace = ({ places: { left, top, size, gap } }: Form, place: number) =>
  [[left + (place - 1) * (size[0] + gap), top] as const, size] as const;

/** The places of the memory as boxes. A box is bright when a block is in this place. */
function drawPlaces(form: Form, scene: Scene) {
  const { places, own } = scene;
  const full = inMemory(scene);
  const surfaces = BLOCKS.flatMap((place) => {
    const [at, size] = boxOfPlace(form, place);
    const isThere = Math.max(own, within(places, place - 1, place));
    const isFull = within(full, place - 1, place);
    return [
      boxAt<Tone>(`place ${place}`, at, size, RADIUS, "empty", { strength: isThere }),
      boxAt<Tone>(`full ${place}`, at, size, RADIUS, "block", { strength: isFull }),
    ];
  });
  const count = Math.round(places);
  const [[left, top], [, height]] = boxOfPlace(form, 1);
  const label = typeset<Tone>(
    "places",
    [left - 1.6, top + height / 2 + HALF_WORD * form.small],
    `memory: ${count} ${count === 1 ? "place" : "places"}`,
    "text",
    "note",
    { anchor: "end", size: form.small },
  );
  return { surfaces, label };
}

/** How many uses have read the disk until now. The number is the answer when all uses are done. */
function countsOf(form: Form, { now, settings }: Scene): readonly Text[] {
  const { y, size } = form.count;
  return settings.flatMap(({ key, setting, strength }) => {
    const count = readsOf(setting).filter((use) => use <= now + 0.5).length;
    const shows = strength * smooth(within(now, 0, 0.5));
    const tone: Paint<Tone> = { from: "text", to: "answer", k: within(now, USES - 0.5, USES) };
    const large = typeset<Tone>(`${key} count`, [-form.half, y], `${count}`, tone, "title", {
      anchor: "start",
      size,
      strength: shows,
    });
    const reads = `${count === 1 ? "read" : "reads"} from the disk`;
    const words = now > USES - 0.5 ? `${reads} for ${USES} uses` : reads;
    const at = [edgesOf(large)[1] + 0.5 * form.small, y] as const;
    const more = { anchor: "start", size: form.small, strength: shows } as const;
    return [large, typeset<Tone>(`${key} unit`, at, words, "text", "note", more)];
  });
}

const RULE_NOTES: Readonly<Record<Rule, string>> = {
  LRU: "LRU: the block that was used longest ago goes.",
  MRU: "MRU: the block that was used just now goes.",
  FIFO: "FIFO: the block that came first goes.",
  best: "Best: the block with the farthest next use goes.",
};
/** Each of the two programs has a loop of so many blocks. */
const PROGRAM = 3;
/** The note of the last step: how to begin, a surprise, or the rule in words. */
function ownNote({ own, touched }: Moment): string {
  const { list, places } = own;
  const less = places > 1 ? countOf({ ...own, places: places - 1 }) : Number.POSITIVE_INFINITY;
  return !touched
    ? "Click a place of the memory, or change the rule."
    : less < countOf(own)
      ? `Fewer places are better here: ${places - 1} need only ${less} reads.`
      : list === "programs" && places >= PROGRAM && countOf(own) === USES
        ? `Each program needs ${PROGRAM} places. Both need ${2 * PROGRAM}.`
        : places >= BLOCKS.length
          ? "All 6 blocks fit, so no block goes."
          : RULE_NOTES[own.rule];
}

function notesOf(form: Form, moment: Moment): readonly Text[] {
  const { notes, own } = moment.shot;
  const texts = [
    ...NOTE_IDS.map((id) => [id, NOTES[id], notes[id]] as const),
    ["own", ownNote(moment), own] as const,
  ];
  return texts.map(([id, words, strength]) =>
    typeset<Tone>(`note ${id}`, [-form.half, form.note], words, "text", "note", {
      anchor: "start",
      size: form.small,
      strength: afterOther(strength),
    }),
  );
}

/** In the last step, a click on a place gives the memory so many places. */
function areasOf(form: Form, { shot }: Moment): readonly Area[] {
  if (shot.own === 0) {
    return [];
  }
  const { gap } = form.places;
  return BLOCKS.map((place) => {
    const [[left, top], [width, height]] = boxOfPlace(form, place);
    return {
      key: `place ${place}`,
      corners: cornersOf([left - gap / 2, top - gap / 2], [width + gap, height + gap]),
      label: `Give the memory ${place} ${place === 1 ? "place" : "places"}`,
      tabStop: true,
      set: { places: place },
    };
  });
}

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const scene = sceneOf(moment);
  const places = placesOf(form);
  const uses = drawUses(form, places, scene);
  const band = drawBand(form, places, scene);
  const memory = drawPlaces(form, scene);
  return {
    boxes: [],
    surfaces: visible([band.surface, ...uses.surfaces, ...memory.surfaces]),
    lines: visible(drawAhead(places, scene)),
    dots: [],
    labels: visible([
      ...wordsAtLines(form, places, scene),
      ...uses.labels,
      band.label,
      memory.label,
      ...countsOf(form, scene),
      ...notesOf(form, moment),
    ]),
    areas: areasOf(form, moment),
  };
}
