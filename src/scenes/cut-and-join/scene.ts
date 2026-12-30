import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { CUTS, type CutModel, type CutParams, LOOK_UPS, lightOf, model, ROUNDS } from "./math";
import { Overlay } from "./overlay";

type CutBeat = Beat<CutParams, CutModel>;

/** A beat with an even motion. The model gives each part its soft start and its soft end. */
const move = (duration: number, to: Partial<CutParams>, caption: CutBeat["caption"]): CutBeat => ({
  duration,
  to,
  caption,
  ease: linear,
});

const rest = (duration: number, caption: CutBeat["caption"]): CutBeat => ({ duration, caption });

/** The steps of a cut count on from round to round, and so do the look-ups. */
const STEPS = 3;
const [, BASE, AGAIN] = ROUNDS.keys();

const table = (m: CutModel): string => `One table with ${m.rows} rows.`;
const row = "Each row is a flight and its pilot.";
const oneTime = "Write each pilot only one time.";
const cut = "Cut at the id. Both parts keep it.";

const again = "Now join the two parts again.";
const looks = "Each flight looks for its id.";
const finds = "Each flight finds one pilot.";
const gives = (m: CutModel): string => `So the join gives ${m.good.rows} rows.`;
const same = "They are the same rows as before.";

const back = "So we have the table again.";
const order = "Now put the base at the cut.";
const oneTimeAgain = "Again, each pilot only one time.";
const cutBase = "Cut at the base. Both keep it.";

const asks = (m: CutModel): string => `${m.asker.code} looks for a pilot in ${m.asker.base}.`;
const two = (m: CutModel): string => `It finds two: ${m.asker.finds.join(" and ")}.`;
const which = (m: CutModel): string => `${m.asker.finds.join(" or ")}? The parts cannot say.`;
const many = (m: CutModel): string => `${m.many} flights find two pilots each.`;

const more = (m: CutModel): string => `So the join gives ${m.bad.rows} rows.`;
const wrong = (m: CutModel): string => `${m.bad.false} of them were not in the table.`;
const unknown = "The parts cannot say which ones.";
const less = "More rows, but we know less.";
const lossy = "Such a cut is called lossy.";

const compare = "Compare the cut at the id.";
const rule = "Two pilots never have the same id.";
const always = (m: CutModel): string => `So the join gives the same ${m.good.rows} rows.`;
const lossless = "Such a cut is called lossless.";

const explore = ({ picked }: CutModel): string => {
  if (picked === null) {
    return "Click on name, base or id to cut.";
  }
  const { column, rows } = picked;
  if (picked.false > 0) {
    return `At the ${column}: ${rows} rows, ${picked.false} are false.`;
  }
  return picked.byLuck
    ? `At the ${column}: ${rows} rows, but by luck.`
    : `At the ${column}: ${rows} rows, all true.`;
};

/**
 * Where a table can be cut. The look-up is the one of the scene `join-look-up`.
 * The picture has no codes: each mark is a name, a number, a row, or a line
 * between two equal values.
 */
export const scene = defineScene<CutParams, CutModel>({
  id: "cut-and-join",
  title: "Normalization: cut and join",
  source: {
    book: "Abraham Silberschatz, Henry F Korth, S. Sudarshan, Database System Concepts (2019, 7th edition)",
    chapter: "7, sections 7.1 and 7.2",
    pages: [305, 313],
  },
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    round: { initial: 0, snap: true },
    split: { initial: 0 },
    looked: { initial: 0 },
    copied: { initial: 0 },
    home: { initial: 0 },
    order: { initial: 0 },
    light: { initial: lightOf("parts") },
    note: { initial: 0 },
    count: { initial: 0 },
    away: { initial: 0 },
    pick: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: CUTS.length } },
  },
  steps: [
    {
      id: "cut",
      title: "Cut at the id",
      controls: [],
      beats: [
        rest(2.2, table),
        rest(2.6, row),
        move(1.4, { split: 1 }, oneTime),
        rest(1.2, oneTime),
        move(1.2, { split: 2 }, cut),
        rest(0.5, cut),
        move(1.7, { split: STEPS }, cut),
        rest(1.4, cut),
      ],
    },
    {
      id: "join",
      title: "Join it again",
      controls: [],
      beats: [
        rest(1.4, again),
        move(0.3, { light: lightOf("found") }, looks),
        move(3.4, { looked: LOOK_UPS }, looks),
        rest(0.4, looks),
        rest(1.8, finds),
        move(0.6, { light: lightOf("note"), note: 1 }, finds),
        rest(3.4, finds),
        move(0.6, { light: lightOf("joined"), note: 0 }, gives),
        move(4.2, { copied: 1 }, gives),
        move(0.7, { count: 1 }, gives),
        rest(0.8, gives),
        rest(2.4, same),
      ],
    },
    {
      id: "base",
      title: "Cut at the base",
      controls: [],
      beats: [
        move(1.8, { home: 1, count: 0 }, back),
        // Here only the long rows show, and they are bright in both lights.
        move(0.9, { light: lightOf("again") }, back),
        move(0.3, { round: BASE ?? 1 }, order),
        move(1.6, { order: 1 }, order),
        rest(0.6, order),
        move(1.3, { split: STEPS + 1 }, oneTimeAgain),
        rest(0.9, oneTimeAgain),
        move(1.2, { split: STEPS + 2 }, cutBase),
        rest(0.4, cutBase),
        move(1.6, { split: 2 * STEPS }, cutBase),
        rest(1.2, cutBase),
      ],
    },
    {
      id: "two",
      title: "One flight, two pilots",
      controls: [],
      beats: [
        move(0.8, { light: lightOf("asks") }, asks),
        rest(1.4, asks),
        move(1.4, { light: lightOf("two"), looked: LOOK_UPS + 1 }, two),
        rest(1.8, two),
        rest(3, which),
        move(2, { light: lightOf("many"), looked: 2 * LOOK_UPS }, many),
        rest(1.8, many),
      ],
    },
    {
      id: "false",
      title: "Rows that were never there",
      controls: [],
      beats: [
        move(0.6, { light: lightOf("more") }, more),
        move(5.8, { copied: 2 }, more),
        move(0.7, { count: 1 }, more),
        rest(1, more),
        move(0.8, { light: lightOf("false") }, wrong),
        rest(2.6, wrong),
        move(0.8, { light: lightOf("unknown") }, unknown),
        rest(1.8, unknown),
        rest(2.6, less),
        rest(2.6, lossy),
      ],
    },
    {
      id: "lossless",
      title: "Where to cut",
      controls: [],
      beats: [
        move(0.5, { away: 1 }, compare),
        move(
          0.05,
          {
            round: AGAIN ?? 2,
            split: 3 * STEPS,
            looked: 3 * LOOK_UPS,
            count: 0,
            light: lightOf("end"),
          },
          compare,
        ),
        move(0.6, { away: 0 }, compare),
        rest(1.4, compare),
        rest(2.8, rule),
        move(0.7, { count: 1 }, always),
        rest(2, always),
        rest(3, lossless),
      ],
    },
    {
      id: "try",
      title: "Cut it yourself",
      controls: ["pick"],
      beats: [rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
