import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { model, type WhoModel, type WhoParams } from "./math";
import { LIST, shotOf } from "./math/film";
import { LAST_ID } from "./math/pick";
import { BASES, MACHINES, RULES } from "./math/rules";
import { Overlay } from "./overlay";

type WhoBeat = Beat<WhoParams, WhoModel>;
type Caption = WhoBeat["caption"];

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: Caption): WhoBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): WhoBeat => ({ duration, caption });

/** The question goes to the machines, and they answer. */
const asked = (name: string, caption: Caption): WhoBeat[] => [
  go(0.9, `${name}, goes`, caption),
  go(0.6, `${name}, answers`, caption),
];

const share = "Four machines share a pilot table.";
const ranges = "Each machine has a range of ids.";
const who = "Who is pilot 50?";
const onlyOne = "Only one machine can have it.";
const few = "And who are the pilots 65 to 80?";
const near = "One again: its range has them all.";
const newest = ({ newest: [one, two] }: WhoModel): string =>
  `${one} and ${two} are the newest pilots.`;
const last = "Here, each new id is the highest.";
const busy = "One machine gets all the new work.";

const other = "So take another rule.";
const divide = "Four machines: divide the id by 4.";
const remainder = "The remainder tells us where.";
const apart = "The newest pilots are apart now.";
const hash = "This is hash partitioning.";
const still = "Pilot 50: still one machine.";
const again = "Now the pilots 65 to 80 again.";
const howMany = "How many machines must look?";
const reply = ({ answer, machines, few: { ranges: before, withRow } }: WhoModel): string => {
  switch (answer) {
    case "all":
      return `Right, all ${machines} must look.`;
    case "with a row":
      return `${withRow} have a row. But all ${machines} must look.`;
    case "as before":
      return `It was ${before}. Now it is all ${machines}.`;
    default:
      return `All ${machines} must look.`;
  }
};
const nothing = "Two of them find no pilot.";
const mustLook = "They must look to know that.";
const tears = "A hash tears near ids apart.";

const byBase = "Each pilot has a home base, too.";
const kyiv = "Who is in Kyiv?";
const noHelp = "Kyiv does not say where to look.";
const allLook = ({ machines }: WhoModel): string => `So all ${machines} look, for one row.`;

const second = "So make a second list, by base.";
const says = "It names the ids of each base.";
const divided = "It is divided, too, but by base.";
const kyivAgain = "Again: who is in Kyiv?";
const first = "First ask the list. It says 50.";
const then = "Then ask the machine with 50.";
const hundred = "With 100 machines, Kyiv is still 2.";
const global = "This is called a global index.";
const most = ({ most: { base, count } }: WhoModel): string => `But ${base} has ${count} pilots.`;
const spread = ({ machines }: WhoModel): string => `Their rows are on all ${machines} machines.`;
const onlyFew = "The list helps only for few rows.";
const moves = "Bo moves from Lima to Rome.";
const changes = ({ changed: { alone, list } }: WhoModel): string =>
  `${list} machines must change, not ${alone}.`;
const price = "Fewer to ask, more to change.";

const explore = ({ own, machines }: WhoModel): string => {
  if (own === null) {
    return "Click ids or a base to ask.";
  }
  const { question, asked: count } = own;
  const said =
    question.by === "base"
      ? question.base
      : question.from === question.to
        ? `Pilot ${question.from}`
        : `Pilots ${question.from} to ${question.to}`;
  return count === machines
    ? `${said}: all ${machines} must look.`
    : `${said}: ask ${count} of ${machines}.`;
};

/**
 * Who must answer a question. The rows go to four machines by their id. The picture
 * makes one difference clear: a machine that is asked is not the same as a machine
 * that has a row of the answer.
 */
export const scene = defineScene<WhoParams, WhoModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    answer: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "How many machines must look?",
        min: 1,
        max: MACHINES.length,
        options: MACHINES.map((machine) => `${machine + 1}`),
      },
    },
    rule: {
      initial: RULES.indexOf(LIST.rule),
      snap: true,
      control: { kind: "choice", label: "Rule", options: ["Ranges", "Hash"] },
    },
    list: { initial: 1, snap: true, control: { kind: "toggle", label: "Second list" } },
    from: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: LAST_ID } },
    to: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: LAST_ID } },
    base: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: BASES.length } },
  },
  steps: [
    {
      id: "ranges",
      title: "A range for each machine",
      controls: [],
      beats: [
        rest(2.2, share),
        go(3.6, "dealt", ranges),
        rest(0.6, ranges),
        go(0.7, "ranges", ranges),
        rest(0.6, ranges),
        go(0.6, "one", who),
        rest(1, who),
        ...asked("one", onlyOne),
        rest(1.6, onlyOne),
        go(0.7, "few", few),
        rest(1.6, few),
        ...asked("few", near),
        rest(1.8, near),
        go(0.7, "newest", newest),
        rest(1.6, newest),
        rest(2.2, last),
        rest(2.4, busy),
      ],
    },
    {
      id: "hash",
      title: "A remainder for each machine",
      controls: ["answer"],
      beats: [
        ...[
          go(0.6, "away", other),
          go(0.05, "away, ready", other),
          rest(1, other),
          go(0.7, "divide", divide),
          rest(1.6, divide),
          go(0.6, "divide, ready", remainder),
          go(3.6, "dealt again", remainder),
          rest(1, remainder),
          go(0.7, "newest again", apart),
          rest(1.8, apart),
          go(0.7, "name", hash),
          rest(2.8, hash),
          go(0.6, "one again", still),
          ...asked("one again", still),
          rest(1, still),
          go(0.7, "how many", again),
          rest(1.5, again),
        ].map((beat) => ({ ...beat, controls: [] })),
        { ...rest(12, howMany), ask: "answer" as const },
        ...asked("how many", reply),
        rest(1.6, reply),
        rest(2.2, nothing),
        rest(2.2, mustLook),
        rest(2.4, tears),
      ],
    },
    {
      id: "other-column",
      title: "Ask by another column",
      controls: [],
      beats: [
        go(0.8, "bases", byBase),
        rest(1.6, byBase),
        go(0.6, "kyiv", kyiv),
        rest(1.2, kyiv),
        rest(2.2, noHelp),
        ...asked("kyiv", allLook),
        rest(1.8, allLook),
      ],
    },
    {
      id: "second-list",
      title: "A second list",
      controls: [],
      beats: [
        go(1, "list", second),
        rest(1.4, second),
        rest(2, says),
        go(0.6, "list, bases", divided),
        rest(1.7, divided),
        go(0.6, "kyiv again", kyivAgain),
        rest(1, kyivAgain),
        ...asked("kyiv again", first),
        rest(1.4, first),
        go(1, "kyiv again, second trip", then),
        go(0.6, "kyiv again, found", then),
        rest(1.6, then),
        rest(2.4, hundred),
        rest(2.4, global),
        go(0.7, "most", most),
        rest(1.2, most),
        ...asked("most", spread),
        go(1, "most, second trip", spread),
        go(0.6, "most, found", spread),
        rest(1.2, spread),
        rest(2.2, onlyFew),
        go(0.7, "before the move", moves),
        rest(0.9, moves),
        go(1.6, "moved", moves),
        rest(0.4, moves),
        go(0.7, "changed", changes),
        rest(1.8, changes),
        rest(2.4, price),
        go(0.8, "free", explore),
      ],
    },
    {
      id: "try",
      title: "Ask your own question",
      controls: ["rule", "list", "from", "to", "base"],
      beats: [rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
