/** The picture of a moment, in one of the two forms. */
import { areaInRow, boxAt, boxInRow, cornersOf } from "../../../math/cards";
import {
  type Area,
  type Drawing,
  edgesOf,
  type Label,
  type Paint,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { barAt, inLayers, numberAt, rowAt, xOf } from "../../../math/lanes";
import { mix, unit, within } from "../../../math/motion";
import { HALF_WORD } from "../../../math/parts";
import { NOTE_IDS, NOTES, type Shot } from "./film";
import type { Form } from "./form";
import { BARS, type Look, lastMerge, MOST, NAME_IDS, nameIn, ownLook } from "./look";
import { COUNT, FEWEST, frontOf, NUMBERS, readsOf } from "./rows";
import type { Tone } from "./tones";

type Text = Label<Tone>;

/** What the person has selected in the last step: the places of the memory, and the rows that are out. */
export interface Own {
  readonly places: number;
  readonly out: number;
}
export interface Moment {
  readonly shot: Shot;
  readonly own: Own;
  /** False: the values are the ones from before the first click. */
  readonly touched: boolean;
}

const RADIUS = 0.6;
/** In the last step, this is how well a place shows that the memory does not have. */
const NOT_THERE = 0.5;
/** Two rows are on one line if their heights are nearer than this part of the room. */
const NEAR = 1 / 40;

/** The picture of the film, or the one of the person. The film ends in the picture before the first click. */
function sceneOf({ shot, own }: Moment): Shot {
  return shot.own >= 1
    ? {
        ...shot,
        look: ownLook(own.places, own.out),
        band: own.out,
        bandShows: lastMerge(own.places) === null ? 0 : 1,
      }
    : shot;
}

const heightAt = ({ room }: Form, line: number): number => room.top + line * room.height;

/** The rows, the bars of the pages, and the empty places in the runs. */
function drawRows(form: Form, look: Look) {
  const height = mix(...form.row, look.few);
  const size = mix(...form.number, look.few);
  const at = (list: readonly number[], number: number): number =>
    heightAt(form, list[number - 1] ?? 0);
  const is = (list: readonly number[], number: number): number => list[number - 1] ?? 0;
  const homes = NUMBERS.map((number) =>
    rowAt<Tone>(`home ${number}`, form, number, at(look.home, number), height, "empty", {
      strength: 0.6 * is(look.left, number),
    }),
  );
  const bars = BARS.flatMap(([key, page]) => {
    if (!look.bars[key]) {
      return [];
    }
    const lines = page.map((number) => is(look.y, number));
    const apart = Math.max(...lines) - Math.min(...lines);
    const strength = (look.bars[key] ?? 0) * (1 - unit(apart / NEAR));
    const y = heightAt(form, lines.reduce((sum, line) => sum + line, 0) / lines.length);
    const ends = [Math.min(...page), Math.max(...page)] as const;
    return inLayers<Tone>(
      `bar ${key}`,
      (name, tone, part) => barAt<Tone>(name, form, ends, y, height, tone, part),
      { tone: "row", light: Math.min(...page.map((number) => is(look.light, number))), strength },
      [{ name: "out", tone: "out", k: Math.min(...page.map((number) => is(look.done, number))) }],
    );
  });
  const rows = NUMBERS.flatMap((number) => {
    const y = at(look.y, number);
    return inLayers<Tone>(
      `row ${number}`,
      (name, tone, part) => rowAt<Tone>(name, form, number, y, height, tone, part),
      { tone: "row", light: is(look.light, number), strength: 1 },
      [{ name: "out", tone: "out", k: is(look.done, number) }],
    );
  });
  const labels = NUMBERS.map((number): Text => {
    const bright = Math.max(is(look.light, number), is(look.done, number));
    const tone: Paint<Tone> = bright > 0.5 ? "dark" : "text";
    return numberAt<Tone>(`number ${number}`, form, number, at(look.y, number), size, tone);
  });
  return { surfaces: [...homes, ...bars, ...rows], labels };
}

/** An upright band behind the rows, on the number that the scene talks about. */
const drawBand = (form: Form, { band, bandShows }: Shot): Surface<Tone> => {
  const { left, step, room } = form;
  const reach = 0.6;
  return boxAt<Tone>(
    "band",
    [left + (band - 1) * step - reach / 2, room.top - 0.4],
    [step + reach, room.height + 0.8],
    RADIUS,
    "empty",
    { strength: bandShows },
  );
};

/**
 * The names of the lines come when the rows are almost at their lines, and they go before the rows
 * go. So on a phone, no row goes over a name on its way to another line.
 */
const NAMES_COME: readonly [number, number] = [0.96, 1];

function drawNames(form: Form, look: Look): readonly Text[] {
  const height = mix(...form.row, look.few);
  return NAME_IDS.flatMap((id) => {
    const name = nameIn(look, id);
    if (name.strength === 0 || (id.startsWith("page") && !form.names.pages)) {
      return [];
    }
    const y = heightAt(form, name.y);
    const { up } = form.names;
    return typeset<Tone>(
      id,
      [-form.half, up > 0 ? y - height / 2 - up : y + HALF_WORD * form.small],
      id,
      id === "output" ? "text" : "muted",
      "note",
      { anchor: "start", size: form.small, strength: within(name.strength, ...NAMES_COME) },
    );
  });
}

/** The places of the memory as boxes. A box has the color of the page in it. */
function drawPlaces(form: Form, { look, own }: Shot) {
  const surfaces = Array.from({ length: MOST }, (_, i) => i + 1).flatMap((place) => {
    const [at, size] = boxInRow(form.places, place);
    const isThere = unit(look.places - place + 1);
    const isLast = unit(1 - Math.abs(look.places - place));
    return [
      boxAt<Tone>(`place ${place}`, at, size, RADIUS, "empty", {
        strength: Math.max(NOT_THERE * own, isThere),
      }),
      boxAt<Tone>(`full ${place}`, at, size, RADIUS, "row", {
        strength: look.full[place - 1] ?? 0,
      }),
      boxAt<Tone>(`output ${place}`, at, size, RADIUS, "out", { strength: look.output * isLast }),
    ];
  });
  const { x, y, anchor } = form.places.name;
  const words = `memory: ${Math.round(look.places)} places`;
  const label = typeset<Tone>("places", [x, y], words, "text", "note", {
    anchor,
    size: form.small,
  });
  return { surfaces, label };
}

/** How many pages were read until now. For the memory of the person: at the end of the sort. */
function drawCount(form: Form, { look, answer, own }: Shot): readonly Text[] {
  const { y, size } = form.count;
  const counts = [
    ["count", Math.round(look.read), "pages read", unit(2 * look.read) * (1 - own)],
    ["total", readsOf(Math.round(look.places)), "pages read at the end", own],
  ] as const;
  const tone: Paint<Tone> = { from: "text", to: "answer", k: answer };
  return counts.flatMap(([key, read, words, shows]) => {
    if (shows === 0) {
      return [];
    }
    const more = { anchor: "start", strength: afterOther(shows) } as const;
    const large = typeset<Tone>(key, [-form.half, y], `${read}`, tone, "title", { ...more, size });
    const at = [edgesOf(large)[1] + 0.5 * form.small, y] as const;
    return [
      large,
      typeset<Tone>(`${key} unit`, at, words, "text", "note", { ...more, size: form.small }),
    ];
  });
}

/** The note of the last step: how to begin, or where the next row is. */
export function ownNote({ own: { places, out }, touched }: Moment): string {
  const going = lastMerge(places);
  if (!touched) {
    return "Click a place of the memory, or a row.";
  }
  if (going === null) {
    return "All 12 pages fit in the memory, so there is no merge.";
  }
  if (out >= COUNT) {
    return "All rows are out, in order.";
  }
  const { from } = going.merge;
  const next = from.findIndex((run) => frontOf(run, out)?.includes(out + 1));
  const run = NAME_IDS.filter((id) => nameIn(going.before, id).strength > 0)[next];
  return places === FEWEST
    ? `4 runs became 2. Row ${out + 1} is at the front of ${run}.`
    : `Row ${out} is out. Row ${out + 1} is at the front of ${run}.`;
}

function drawNotes(form: Form, moment: Moment): readonly Text[] {
  const { notes, own } = moment.shot;
  const texts = [
    ...NOTE_IDS.map((id) => [id, NOTES[id], notes[id]] as const),
    ["own", ownNote(moment), own] as const,
  ];
  return texts
    .filter(([, , strength]) => strength > 0)
    .map(([id, words, strength]) =>
      typeset<Tone>(`note ${id}`, [-form.half, form.note], words, "text", "note", {
        anchor: "start",
        size: form.small,
        strength: afterOther(strength),
      }),
    );
}

/** In the last step, a click on a place sets the memory, and a click on a row moves the merge to it, if there is one. */
function areasOf(form: Form, { shot, own }: Moment): readonly Area[] {
  if (shot.own === 0) {
    return [];
  }
  const places = Array.from({ length: MOST - FEWEST + 1 }, (_, i) => FEWEST + i);
  const { room, step, together } = form;
  const rows = lastMerge(own.places) === null ? [] : NUMBERS;
  return [
    ...places.map((place) => ({
      key: `place ${place}`,
      corners: areaInRow(form.places, place),
      label: `Give the memory ${place} places`,
      tabStop: true,
      set: { places: place },
    })),
    ...rows
      .filter((number) => number % together === 0)
      .map((number) => ({
        key: `row ${number}`,
        corners: cornersOf(
          [xOf(form, number) + step / 2 - together * step, room.top],
          [together * step, room.height],
        ),
        label: `Merge until row ${number} is out`,
        tabStop: number % 6 === 0,
        set: { out: number },
      })),
  ];
}

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const shot = sceneOf(moment);
  const rows = drawRows(form, shot.look);
  const memory = drawPlaces(form, shot);
  return {
    boxes: [],
    surfaces: visible([drawBand(form, shot), ...rows.surfaces, ...memory.surfaces]),
    lines: [],
    dots: [],
    labels: visible([
      ...drawNames(form, shot.look),
      ...rows.labels,
      memory.label,
      ...drawCount(form, shot),
      ...drawNotes(form, moment),
    ]),
    areas: areasOf(form, moment),
  };
}
