/** The picture of a moment, in one of the two forms. */
import { boxAt, cornersOf } from "../../../math/cards";
import {
  type Area,
  type Drawing,
  inkOn,
  type Label,
  type Paint,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { bandBehind, rowAt, xOf } from "../../../math/lanes";
import { joined, type Layer, lineAround } from "../../../math/layers";
import { mix, smooth, within } from "../../../math/motion";
import { HALF_WORD, inMiddle, noteLines } from "../../../math/parts";
import {
  COLUMNS,
  type Column,
  DATA,
  type DataDisk,
  DISKS,
  type Disk,
  EXTRA,
  flipped,
  isData,
  nameOf,
  type Prices,
  switched,
} from "./disks";
import { type Cell, MARKS, type Moment, marked, NOTE_IDS, NOTES } from "./film";
import type { Form } from "./form";
import type { Tone } from "./tones";

/** What the person has set at the end. */
export interface Hands {
  readonly prices: Prices;
  readonly lost: readonly Disk[];
  /** The lost disks as one number. */
  readonly set: number;
}

/** A 1 of a disk that the scene does not talk about has this much of its light. */
const DIM = 0.3;
/** A 0 of such a disk shows its number only so much. */
const FAINT = 0.55;

const yOf = ({ rows }: Form, disk: Disk): number => rows.first + (disk - 1) * rows.step;
const toneOf = (disk: Disk): Tone => (isData(disk) ? "data" : "extra");

/** The left end and the width of all bits of a row. */
const rowBox = ({ lanes }: Form): readonly [left: number, width: number] => [
  lanes.left + 0.05 * lanes.step,
  (COLUMNS.length - 0.1) * lanes.step,
];

const blend = (from: Tone, to: Tone, k: number): Paint<Tone> =>
  k <= 0 ? from : k >= 1 ? to : { from, to, k };

/** One bit: its place, its color, and its number. In the middle of a change, no number is there. */
function drawCell(
  form: Form,
  moment: Moment,
  disk: Disk,
  column: Column,
  { value, there }: Cell,
): Partial<Layer<Tone>> {
  const { extra, found, bright, asked, unknown } = moment.now;
  const key = `${disk} ${column}`;
  const [y, open] = [yOf(form, disk), bitsPart(moment)];
  const shows = open * (disk === EXTRA ? extra : 1);
  const cell = (name: string, tone: Tone, light: number, strength: number): Surface<Tone> =>
    rowAt<Tone>(`${name} ${key}`, form.lanes, column, y, form.rows.height, tone, {
      light,
      strength,
    });
  const light = value * mix(DIM, 1, bright[disk]);
  const [is, turns] = [value >= 0.5 ? 1 : 0, Math.abs(2 * value - 1)];
  // The question is about the one lost bit in the band.
  const question = Math.max(unknown, column === moment.band.at ? asked : 0);
  // The question mark is away before the number comes.
  const [unread, written] = [1 - smooth(within(there, 0, 0.5)), smooth(within(there, 0.5, 1))];
  const ink = is === 1 ? inkOn(light) : "text";
  return {
    surfaces: [
      cell("place", "empty", 0, shows),
      cell("bit", toneOf(disk), light, shows * there * (1 - found[disk])),
      cell("found", is === 1 ? "answer" : "empty", 1, shows * there * found[disk] * turns),
    ],
    labels: [
      inMiddle<Tone>(
        `number ${key}`,
        [xOf(form.lanes, column), y],
        `${is}`,
        blend(ink, is === 1 ? "dark" : "answer", found[disk]),
        form.bit,
        { strength: shows * written * turns * mix(is === 1 ? 1 : FAINT, 1, bright[disk]) },
      ),
      inMiddle<Tone>(`question ${key}`, [xOf(form.lanes, column), y], "?", "text", form.bit, {
        strength: shows * question * unread,
      }),
    ],
  };
}

/** The price leaves its card before the bits come. */
const bitsPart = ({ now }: Moment): number => smooth(within(now.bits, 0.35, 0.8));
const cardPart = ({ now }: Moment): number => 1 - smooth(within(now.bits, 0.35, 0.8));

/** The name of a disk, its card, its price, and the words about it. */
function drawDisk(form: Form, moment: Moment, disk: Disk): Partial<Layer<Tone>> {
  const { price, names, status } = form;
  const { extra, bits, found, bright } = moment.now;
  const y = yOf(form, disk);
  const [left, width] = rowBox(form);
  const shows = disk === EXTRA ? extra : 1;
  const there = Math.max(...moment.cells[disk].map((cell) => cell.there));
  const { words, strength } = moment.prices[disk];
  const card = cardPart(moment) * shows;
  const box = (key: string, tone: Tone, light: number, part: number): Surface<Tone> =>
    boxAt<Tone>(
      `${key} ${disk}`,
      [left, y - form.rows.height / 2],
      [width, form.rows.height],
      0.6,
      tone,
      { light, strength: part },
    );
  const says = moment.status[disk];
  const broken = says.words === "broken" ? says.strength : 0;
  const line = status.words[says.words as keyof typeof status.words] ?? "";
  return {
    surfaces: [box("card place", "empty", 0, card), box("card", toneOf(disk), 1, card * there)],
    labels: [
      typeset<Tone>(
        `name ${disk}`,
        [-form.half, y - names.up + HALF_WORD * names.size * 0.86],
        nameOf(disk),
        blend("text", "muted", Math.max(broken, 0.6 * (1 - bright[disk]))),
        "value",
        { anchor: "start", size: names.size, strength: shows },
      ),
      inMiddle<Tone>(`card price ${disk}`, [left + width / 2, y], words, "dark", price.card, {
        strength: strength * (1 - smooth(within(bits, 0, 0.35))),
      }),
      inMiddle<Tone>(
        `price ${disk}`,
        [price.x, y],
        words,
        found[disk] > 0
          ? blend("text", "answer", found[disk])
          : blend("text", "muted", 1 - bright[disk]),
        price.size,
        { strength: strength * smooth(within(bits, 0.65, 1)) },
      ),
      typeset<Tone>(
        `status ${disk}`,
        [status.x, y + status.down + HALF_WORD * status.size],
        line,
        "muted",
        "note",
        { anchor: "start", size: status.size, strength: shows * says.strength },
      ),
    ],
  };
}

/** The number of 1s in each column, and if it is odd or even. */
function drawCounts(form: Form, { ones, now, band }: Moment): Partial<Layer<Tone>> {
  const { y, size, word, small } = form.counts;
  return {
    labels: [
      typeset<Tone>(
        "counts",
        [-form.half, y + HALF_WORD * small],
        "number of 1s",
        "muted",
        "note",
        { anchor: "start", size: small, strength: now.counts },
      ),
      ...COLUMNS.flatMap((column, i) => {
        const { count, strength } = ones[i] ?? { count: 0, strength: 0 };
        const odd = count % 2 === 1;
        const shows = now.counts * strength;
        const x = xOf(form.lanes, column);
        // An odd number is bright, and so is the number in the band.
        const inBand = band.strength * (1 - Math.min(1, Math.abs(band.at - column)));
        const tone = odd ? "text" : blend("muted", "text", inBand);
        return [
          inMiddle<Tone>(`count ${column}`, [x, y], `${count}`, tone, size, {
            strength: shows,
          }),
          typeset<Tone>(`parity ${column}`, [x, word], odd ? "odd" : "even", tone, "note", {
            size: small,
            strength: shows,
          }),
        ];
      }),
    ],
  };
}

/** The lines around some bits. */
function drawMarks(form: Form, { now }: Moment): Partial<Layer<Tone>> {
  const { lanes, rows, line } = form;
  const size = [0.9 * lanes.step, rows.height] as const;
  return {
    lines: MARKS.flatMap((mark) =>
      DISKS.flatMap((disk) =>
        COLUMNS.filter((column) => marked(mark, disk, column)).map((column) =>
          lineAround<Tone>(
            `mark ${mark} ${disk} ${column}`,
            [xOf(lanes, column) - size[0] / 2, yOf(form, disk) - size[1] / 2],
            size,
            line,
            "text",
            now.marks[mark],
          ),
        ),
      ),
    ),
  };
}

const drawNotes = (form: Form, { now }: Moment, own: readonly string[] | null) =>
  own === null
    ? NOTE_IDS.flatMap((id) =>
        noteLines<Tone>(
          `note ${id}`,
          form,
          NOTES[id].filter((part) => part !== ""),
          "text",
          afterOther(now.notes[id]),
        ),
      )
    : noteLines<Tone>("note own", form, own, "text", 1);

/** In the last step, a click on a name breaks the disk, and a click on a bit changes it. */
function areasOf(form: Form, { prices, lost, set }: Hands): readonly Area[] {
  const { lanes, rows, half } = form;
  const top = (disk: Disk): number => yOf(form, disk) - rows.step / 2;
  const names = DISKS.map((disk): Area => {
    const gone = lost.includes(disk);
    // The bits of a broken disk and of the extra disk have no own click, so all of the row is one area.
    const right = gone || !isData(disk) ? lanes.left + COLUMNS.length * lanes.step : lanes.left;
    return {
      key: `disk ${disk}`,
      corners: cornersOf([-half - 1, top(disk)], [right + half + 1, rows.step]),
      label: `${isData(disk) ? `Disk ${disk}` : "The extra disk"} ${gone ? "works again" : "breaks"}`,
      tabStop: true,
      set: { lost: switched(set, disk) },
    };
  });
  const bits = DATA.filter((disk) => !lost.includes(disk)).flatMap((disk: DataDisk) =>
    COLUMNS.map((column): Area => {
      const corner: Place = [xOf(lanes, column) - lanes.step / 2, top(disk)];
      const next = flipped(prices[disk], column);
      return {
        key: `bit ${disk} ${column}`,
        corners: cornersOf(corner, [lanes.step, rows.step]),
        label: `Disk ${disk}: change bit ${column}. The price is then ${next}`,
        tabStop: true,
        set: { [`price${disk}`]: next },
      };
    }),
  );
  return [...names, ...bits];
}

export function draw(
  form: Form,
  moment: Moment,
  hands: Hands | null,
  note: readonly string[] | null,
): Drawing<Tone> {
  const { band, now } = moment;
  const parts = joined<Tone>([
    { surfaces: [bandBehind<Tone>(form.lanes, band.at, form.band, "column", band.strength)] },
    ...DISKS.map((disk) => drawDisk(form, moment, disk)),
    ...DISKS.flatMap((disk) =>
      COLUMNS.map((column, i) =>
        drawCell(form, moment, disk, column, moment.cells[disk][i] ?? { value: 0, there: 0 }),
      ),
    ),
    drawCounts(form, moment),
    drawMarks(form, moment),
  ]);
  const labels: readonly Label<Tone>[] = [...parts.labels, ...drawNotes(form, moment, note)];
  return {
    boxes: [],
    surfaces: visible(parts.surfaces),
    lines: visible(parts.lines),
    dots: [],
    labels: visible(labels).filter(({ parts: words }) => words.some(({ text }) => text !== "")),
    areas: hands === null || now.bits < 1 ? [] : areasOf(form, hands),
  };
}
