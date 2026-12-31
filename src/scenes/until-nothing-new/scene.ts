import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { model, type ReachModel, type ReachParams, STARTS } from "./math";
import { shotOf } from "./math/film";
import { FLIGHTS } from "./math/reach";
import { Overlay } from "./overlay";

type ReachBeat = Beat<ReachParams, ReachModel>;
type Caption = ReachBeat["caption"];

/** The picture goes to a shot. */
const go = (duration: number, shot: string, caption: Caption): ReachBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): ReachBeat => ({ duration, caption });
/** The picture changes, and then the person has time to read. */
const show = (move: number, shot: string, stay: number, caption: Caption): ReachBeat[] => [
  go(move, shot, caption),
  rest(stay, caption),
];
/** Beats before a question: the person cannot answer yet. */
const quiet = (beats: readonly ReachBeat[]): ReachBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const each = "Each row is one flight, one way.";
const where = "Where can you get from Oslo?";
const two = "Two flights leave Oslo.";
const found = "So Lima and Kyiv are found.";
const on = "But from there, you can fly on.";

const second = "Round 2 looks up the new cities.";
const three = "It finds Kyiv, Rome and Riga.";
const already = "Kyiv is in the list already.";
const only = "So only Rome and Riga are new.";

const third = "Round 3 looks up Rome and Riga.";
const cairo = "Only Rome has a flight, to Cairo.";
const fourth = "Round 4: no flight leaves Cairo.";
const stop = "Nothing is new, so it stops.";
const five = "From Oslo, you get to five cities.";
const quito = "No flight goes to Quito.";
const join = "Each round is one more join.";
const many = "You need not know how many.";
const sql = "In SQL, this is “with recursive”.";

const back = "Now Cairo has a flight to Lima.";
const ring = "Lima, Rome, Cairo, Lima: a ring.";
const ends = "Does the search still end?";
const reply = ({ ends: said }: ReachModel): string => {
  switch (said) {
    case "no":
      return "You said no. Look up Cairo.";
    case "yes":
      return "You said yes. Look up Cairo.";
    default:
      return "Look up Cairo.";
  }
};
const finds = "Round 4 finds Lima.";
const first = "But round 1 found Lima already.";
const over = "So nothing is new, and it ends.";
const another = "To go on, it needs a new city.";
const seven = "With seven cities, it must end.";

const keep = "What if all copies stay?";
const longer = "Then Lima starts it all again.";
const limas = "Lima comes in rounds 1, 4 and 7.";
const never = "With a ring, this never ends.";
const all = "In SQL, “union all” keeps copies.";
const union = "“Union” drops them, as before.";

const put = "Now put the round into each row.";
const unequal = "Lima 1 and Lima 4 are not equal.";
const either = "Then “union” never ends, either.";
const names = "Names only: then “union” ends.";

const next = "Now all copies stay again.";
const explore = ({ own }: ReachModel): string => {
  const { start, gone, keeps, rounds, cities, lost, noWayBack, comesBack } = own;
  if (cities === 0) {
    return `No flight leaves ${start}.`;
  }
  if (keeps && rounds === null) {
    return gone === null ? "Click a flight away, so it ends." : "It still never ends.";
  }
  if (keeps && noWayBack) {
    return `It ends. No way back to ${start}.`;
  }
  if (keeps) {
    return lost === 0
      ? "It ends, and no city is lost."
      : `It ends, but ${lost} ${lost === 1 ? "city is" : "cities are"} lost.`;
  }
  return comesBack
    ? `You can also come back to ${start}.`
    : `Round ${rounds} adds nothing, so it stops.`;
};

/**
 * How a query follows flights from city to city if nobody knows how many there are: each round looks up the
 * new cities only, and a round that adds nothing is the end. So it ends in a ring, too. At the end, the
 * person changes the start and the flights, and can keep the copies.
 */
export const scene = defineScene<ReachParams, ReachModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    ends: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: ends, min: 1, max: 2, options: ["No", "Yes"] },
    },
    start: {
      initial: 0,
      snap: true,
      control: { kind: "choice", label: "Start", options: [...STARTS] },
    },
    gone: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: FLIGHTS.length } },
    keeps: {
      initial: 1,
      snap: true,
      control: { kind: "choice", label: "Copies", options: ["Drop them", "Keep them"] },
    },
  },
  steps: [
    {
      id: "direct",
      title: "The direct flights",
      controls: [],
      beats: [
        rest(2.2, each),
        ...show(0.8, "start", 1.6, where),
        ...show(1, "look 1", 1, two),
        ...show(1.2, "copy 1", 1, found),
        rest(2.2, on),
      ],
    },
    {
      id: "round",
      title: "The next flights",
      controls: [],
      beats: [
        ...show(1.1, "look 2", 1.3, second),
        ...show(1.4, "copy 2", 1.2, three),
        ...show(0.9, "compare 2", 1.5, already),
        go(0.6, "drop 2", only),
        ...show(0.6, "close 2", 1.4, only),
      ],
    },
    {
      id: "end",
      title: "Until nothing is new",
      controls: [],
      beats: [
        ...show(1, "look 3", 1.4, third),
        ...show(1.1, "copy 3", 1.3, cairo),
        ...show(0.8, "look 4", 1.6, fourth),
        rest(2.2, stop),
        ...show(1, "result", 1.5, five),
        ...show(0.6, "not found", 1.4, quito),
        ...show(0.6, "result again", 1.6, join),
        rest(2.2, many),
        rest(2.4, sql),
      ],
    },
    {
      id: "ring",
      title: "A flight back",
      controls: ["ends"],
      beats: [
        ...quiet([...show(1, "back", 1.3, back), ...show(0.7, "ring", 1.6, ring)]),
        { ...rest(12, ends), ask: "ends" },
        ...show(0.9, "ring, look 4", 0.9, reply),
        ...show(1.1, "ring, copy 4", 0.8, finds),
        ...show(1.1, "ring, compare 4", 1.4, first),
        ...show(0.8, "ring, drop 4", 1.5, over),
        ...show(1, "ring, over", 1.4, another),
        rest(2.4, seven),
      ],
    },
    {
      id: "copies",
      title: "Keep the copies",
      controls: [],
      beats: [
        go(0.6, "clear", keep),
        ...show(0.6, "copies, start", 1, keep),
        go(3, "copies, round 3", keep),
        go(5, "copies, round 7", longer),
        ...show(0.6, "three times Lima", 1.8, limas),
        rest(2.2, never),
        ...show(0.6, "copies, all", 1.6, all),
        rest(2, union),
      ],
    },
    {
      id: "count",
      title: "A number in the row",
      controls: [],
      beats: [
        ...show(1, "round in the row", 1.4, put),
        ...show(0.6, "Lima 1, Lima 4", 1.8, unequal),
        rest(2.2, either),
        go(0.8, "names only", names),
        go(0.6, "names, drop", names),
        ...show(0.7, "names, close", 1.4, names),
        go(0.6, "names, open", next),
        ...show(1, "own", 1.2, next),
      ],
    },
    {
      id: "own",
      title: "Change it",
      controls: ["start", "gone", "keeps"],
      beats: [rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
