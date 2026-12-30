import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { lightOf, model, type PriceModel, type PriceParams, TEACHER_COUNT } from "./math";
import { Overlay } from "./overlay";

type PriceBeat = Beat<PriceParams, PriceModel>;

/** A beat with an even motion. The model gives each part its soft start and its soft end. */
const move = (
  duration: number,
  to: Partial<PriceParams>,
  caption: PriceBeat["caption"],
): PriceBeat => ({ duration, to, caption, ease: linear });

const rest = (duration: number, caption: PriceBeat["caption"]): PriceBeat => ({
  duration,
  caption,
});

const table = "Here, pilots teach trainees.";
const ruleOne = "Rule one: a teacher has one base.";
const learns = ({ trainee, before }: PriceModel): string =>
  `${trainee} learns from ${before.join(" and ")}.`;
const ruleTwo = "Rule two: never both at one base.";
const alsoOther = ({ other }: PriceModel): string => `The same is true for ${other}.`;

const twice = ({ copied }: PriceModel): string => `${copied.teacher}'s base stands twice: a copy.`;
const change = ({ copied }: PriceModel): string =>
  `${copied.teacher}'s base changes in one row only.`;
const twoBases = ({ copied }: PriceModel): string =>
  `Now ${copied.teacher} has two bases: an error.`;
const unseen = "The database does not see it.";
const oneKey = "Trainee and base are a key here.";
const checksTwo = "This key checks rule two.";
const noKey = "But no key checks rule one.";

const back = "Take the change back.";
const melt = "Equal pilots melt into one row.";
const cut = "Cut: both parts keep the teacher.";
const key = "In this part, the teacher is a key.";
const checksOne = "So now a key checks rule one.";

const comes = ({ trainee, added }: PriceModel): string =>
  `Now ${trainee} also learns from ${added}.`;
const accepted = "This row is new, so it goes in.";
const looks = ({ trainee }: PriceModel): string => `But look up the teachers of ${trainee}.`;
const error = ({ broken }: PriceModel): string =>
  `${broken?.trainee} has two teachers in ${broken?.base}.`;
const breaks = "This breaks rule two.";
const alone = "Each table alone looks right.";
const join = "Only a join shows the error.";

const isDependency = "Rule two is a dependency, too.";
const columns = "It needs all three columns.";
const nowhere = "Now no table has all three.";
const uncheck = "So no key can check rule two.";
const lost = "The dependency is not preserved.";
const compare = "Compare it with the one table.";
const here = ({ copied }: PriceModel): string => `One table: ${copied.teacher} can have two bases.`;
const third = "Third normal form allows a copy.";
const there = ({ broken }: PriceModel): string => `Two tables: two teachers in ${broken?.base}.`;
const each = "Each design misses one error.";
const noCut = "No cut here checks both rules.";
const once = ({ copied }: PriceModel): string =>
  `Two tables: ${copied.teacher}'s base stands once.`;
const book = "The book prefers the two tables.";
const out = "Take the wrong row out again.";
const next = "Now change the bases yourself.";

const explore = ({ moved }: PriceModel): string => {
  if (moved === null) {
    return "Click a pilot to change the base.";
  }
  const { teacher, base, broken } = moved;
  const names = broken.map(({ trainee }) => trainee);
  return names.length === 0
    ? `${teacher} to ${base}: both rules hold.`
    : names.length === 1
      ? `${names[0]} has two teachers in ${base}.`
      : `${names.join(" and ")}: two teachers in ${base}.`;
};

/**
 * The price of a cut. The cut and the look-up are the ones of the other scenes
 * about normalization. The picture has no codes: each mark is a name, a row, or a
 * line between two equal names.
 */
export const scene = defineScene<PriceParams, PriceModel>({
  id: "price-of-a-cut",
  title: "Normalization: the price of a cut",
  source: {
    book: "Abraham Silberschatz, Henry F Korth, S. Sudarshan, Database System Concepts (2019, 7th edition)",
    chapter: "7, section 7.3",
    pages: [315, 319],
  },
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    light: { initial: lightOf("table") },
    link: { initial: 0 },
    change: { initial: 0 },
    split: { initial: 0 },
    extra: { initial: 0 },
    lines: { initial: 0 },
    others: { initial: 0 },
    compare: { initial: 0 },
    pick: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: TEACHER_COUNT } },
  },
  steps: [
    {
      id: "rules",
      title: "Two rules",
      controls: [],
      beats: [
        rest(2.4, table),
        move(0.7, { light: lightOf("base") }, ruleOne),
        rest(2, ruleOne),
        move(0.7, { light: lightOf("finn") }, learns),
        rest(1.6, learns),
        rest(3, ruleTwo),
        move(0.7, { light: lightOf("gil") }, alsoOther),
        rest(1.8, alsoOther),
      ],
    },
    {
      id: "one",
      title: "One table",
      controls: [],
      beats: [
        move(1, { light: lightOf("bo"), link: 1 }, twice),
        rest(1.6, twice),
        move(1.2, { change: 1 }, change),
        rest(1.4, change),
        rest(2.4, twoBases),
        rest(2.2, unseen),
        move(0.7, { light: lightOf("oneKey") }, oneKey),
        rest(2, oneKey),
        rest(2.2, checksTwo),
        move(0.7, { light: lightOf("noKey") }, noKey),
        rest(2, noKey),
      ],
    },
    {
      id: "two",
      title: "Two tables",
      controls: [],
      beats: [
        move(1.2, { change: 0, link: 0 }, back),
        rest(0.8, back),
        move(1.3, { light: lightOf("parts"), split: 1 }, melt),
        rest(0.9, melt),
        move(1.1, { split: 2 }, cut),
        rest(0.3, cut),
        move(1.7, { split: 3 }, cut),
        rest(0.6, cut),
        move(0.7, { light: lightOf("key") }, key),
        rest(1.6, key),
        rest(2.4, checksOne),
      ],
    },
    {
      id: "price",
      title: "A new row",
      controls: [],
      beats: [
        move(1.2, { light: lightOf("comes"), extra: 1 }, comes),
        rest(1.4, comes),
        rest(2.4, accepted),
        move(1.4, { light: lightOf("looks"), lines: 1 }, looks),
        rest(1.4, looks),
        move(0.8, { light: lightOf("error") }, error),
        rest(1.6, error),
        rest(2, breaks),
        move(0.9, { light: lightOf("alone"), lines: 0 }, alone),
        rest(1.8, alone),
        move(1.2, { light: lightOf("join"), lines: 1 }, join),
        rest(1.8, join),
      ],
    },
    {
      id: "compare",
      title: "Compare the two",
      controls: [],
      beats: [
        move(0.8, { light: lightOf("columns"), lines: 0 }, isDependency),
        rest(1.6, isDependency),
        rest(2, columns),
        rest(2, nowhere),
        rest(2, uncheck),
        rest(2.4, lost),
        move(1.8, { light: lightOf("one"), compare: 1, lines: 1 }, compare),
        rest(0.8, compare),
        rest(2.4, here),
        rest(2.2, third),
        move(0.8, { light: lightOf("two") }, there),
        rest(2.2, there),
        move(0.8, { light: lightOf("both") }, each),
        rest(1.8, each),
        rest(2.4, noCut),
        move(0.8, { light: lightOf("once") }, once),
        rest(1.8, once),
        move(0.8, { light: lightOf("better") }, book),
        rest(1.8, book),
        move(0.6, { lines: 0 }, out),
        move(1.7, { extra: 0, compare: 0, light: lightOf("end") }, out),
        move(0.7, { lines: 1, others: 1 }, next),
        rest(1.4, next),
      ],
    },
    {
      id: "try",
      title: "Move a pilot",
      controls: ["pick"],
      beats: [rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
