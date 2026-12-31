/**
 * The bill for some reading: what it is, the time that it takes, the bar of this time,
 * and below the bar how much of it are jumps and how much are blocks.
 *
 * Pure: no graphics, no DOM.
 */
import { edgesOf, type Label, type Paint, type Surface, typeset } from "../drawing";
import { unit } from "../motion";
import { type BarState, timeBar } from "./bar";
import { blocksIn, readsOf, timeFor, timeWords } from "./time";

/** The sizes of a bill. All heights go down from the baseline of its name. */
export interface BillForm {
  /** The middle of the bar, and its height. */
  readonly bar: number;
  readonly height: number;
  readonly radius: number;
  /** The baseline of the line below the bar. */
  readonly sums: number;
  /** The size of the name and of the time, and the size of the line below the bar. */
  readonly name: number;
  readonly sum: number;
  /** The space between the two parts of this line. */
  readonly between: number;
}

export interface BillPlace {
  readonly left: number;
  /** The baseline of the name. */
  readonly y: number;
  /** The width of the bar for the time `scale`. */
  readonly width: number;
}

export interface BillState extends BarState {
  readonly name: string;
}

export interface BillTones<Tone extends string> {
  readonly name: Paint<Tone>;
  /** Null: the time does not stand beside the name. */
  readonly time: Paint<Tone> | null;
  readonly jumps: Tone;
  readonly blocks: Tone;
}

/** 1 jump, 20 jumps, 10,000 blocks. */
export const count = (n: number, one: string): string =>
  `${n.toLocaleString("en-US")} ${one}${n === 1 ? "" : "s"}`;

/** What the device has done after this time. A jump counts as soon as it is over. */
function doneAfter({ pieces, device, elapsed }: BarState) {
  const total = timeFor(pieces, device);
  if (elapsed >= total) {
    return { jumps: pieces.length, blocks: blocksIn(pieces), time: total };
  }
  const reads = readsOf(pieces, device);
  return {
    jumps: reads.filter(({ from }) => from <= elapsed + 1e-9).length,
    blocks: reads.reduce(
      (sum, { from, to }) =>
        sum +
        Math.floor(unit((elapsed - from) / (to - from)) * ((to - from) / device.block) + 1e-6),
      0,
    ),
    time: elapsed,
  };
}

export function bill<Tone extends string>(
  key: string,
  { left, y, width }: BillPlace,
  form: BillForm,
  state: BillState,
  tones: BillTones<Tone>,
): { readonly surfaces: readonly Surface<Tone>[]; readonly labels: readonly Label<Tone>[] } {
  const { device, strength } = state;
  const done = doneAfter(state);
  const start = { anchor: "start" } as const;
  const name = typeset<Tone>(`${key} name`, [left, y], state.name, tones.name, "name", {
    ...start,
    size: form.name,
    strength,
  });
  const jumps = typeset<Tone>(
    `${key} jumps`,
    [left, y + form.sums],
    `${count(done.jumps, "jump")}: ${timeWords(done.jumps * device.jump)}`,
    tones.jumps,
    "note",
    { ...start, size: form.sum, strength: done.jumps > 0 ? strength : 0 },
  );
  const blocks = typeset<Tone>(
    `${key} blocks`,
    [edgesOf(jumps)[1] + form.between, y + form.sums],
    `${count(done.blocks, "block")}: ${timeWords(done.blocks * device.block)}`,
    tones.blocks,
    "note",
    { ...start, size: form.sum, strength: done.blocks > 0 ? strength : 0 },
  );
  const time =
    tones.time === null
      ? []
      : [
          typeset<Tone>(
            `${key} time`,
            [edgesOf(name)[1] + 0.7 * form.name, y],
            timeWords(done.time),
            tones.time,
            "name",
            // The first moments of a reading have no time to show.
            { ...start, size: form.name, strength: strength * unit(done.time / device.jump) },
          ),
        ];
  const { height, radius } = form;
  return {
    surfaces: timeBar<Tone>(key, { left, y: y + form.bar, width, height, radius }, state, tones),
    labels: [name, ...time, jumps, blocks],
  };
}
