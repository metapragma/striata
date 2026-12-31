/**
 * The shots of the scene, in order. A shot is the state of the picture at a moment
 * of rest. The timeline goes from shot to shot.
 */
import { filmOf, forAll, lit } from "../../../math/film";
import { mixAll } from "../../../math/motion";
import {
  countOf,
  finalPlaces,
  LINE_IDS,
  type LineId,
  type Lists,
  listsWith,
  MACHINES,
  type Machine,
  NUMBER_OF_A,
  type Vote,
  votesFor,
  type Writer,
} from "./raft";

/** The place of each line in a list. The first place is 0. */
export const PLACE_OF = {
  ada: 0,
  eli: 1,
  bo: 1,
  sam: 1,
  lea: 2,
  kim: 2,
  max: 3,
} as const satisfies Record<LineId, number>;

const NUMBERS = [1, 2, 3, 4, 5] as const;
/** What stands beside a list. */
export const NOTES = [
  "lost",
  ...NUMBERS.map((number) => `leader ${number}`),
  ...NUMBERS.map((number) => `leader ${number}, lost`),
  "asks",
  ...MACHINES.map((_, i) => `${i + 1} of ${MACHINES.length}`),
  "yes",
  "no: longer list",
  ...NUMBERS.map((number) => `no: leader ${number} is newer`),
  ...NUMBERS.flatMap((own) =>
    NUMBERS.filter((other) => other < own).map((other) => `no: ${own} is newer than ${other}`),
  ),
] as const;
export type Note = (typeof NOTES)[number];

const wordsOf = (vote: Vote): Note => {
  switch (vote.is) {
    case "yes":
      return "yes";
    case "longer":
      return "no: longer list";
    default:
      return `no: ${vote.own} is newer than ${vote.other}`;
  }
};

type Lights<Key extends string | number> = Readonly<Record<Key, number>>;

/** All shots have the same parts, so a picture between two shots is a mix of their numbers. */
export interface Shot {
  /** For each machine: 1 at the lines that it has. */
  readonly has: Readonly<Record<Machine, Lights<LineId>>>;
  /** The number of the row that sends the new lines. -1: nobody sends them. */
  readonly sender: number;
  /** On the way to this shot: 1 at the lines that are new for a machine. */
  readonly comes: Readonly<Record<Machine, Lights<LineId>>>;
  readonly lost: Lights<Machine>;
  /** 1: this machine leads, or it asks for votes. */
  readonly leads: Lights<Machine>;
  readonly notes: Readonly<Record<Machine, Lights<Note>>>;
  readonly final: Readonly<Record<Machine, Lights<LineId>>>;
  /** 1: the scene talks about this line of this machine. */
  readonly bright: Readonly<Record<Machine, Lights<LineId>>>;
}

/** A moment of rest, in the words of the idea. */
interface Moment {
  readonly lists: Lists;
  readonly sender?: Machine;
  readonly lost?: readonly Machine[];
  /** The leaders with their numbers. Two machines can think that they lead. */
  readonly leaders?: Readonly<Partial<Record<Machine, number>>>;
  readonly asks?: Machine;
  /** False: it has asked, and nobody has answered. */
  readonly votes?: boolean;
  readonly notes?: Readonly<Partial<Record<Machine, Note>>>;
  /** So many lines from the start of the list of A are final. */
  readonly final?: number;
  readonly talksAbout?: readonly LineId[];
  /** The lines of a lost machine are quiet, but they count too. */
  readonly alsoLost?: boolean;
}

function shotFor({
  lists,
  sender,
  lost = [],
  leaders = {},
  asks,
  votes = true,
  notes = {},
  final = 0,
  talksAbout = LINE_IDS,
  alsoLost = false,
}: Moment): Shot {
  const answers = asks === undefined || !votes ? {} : votesFor(lists, lost, asks);
  const noteOf = (machine: Machine): Note | undefined => {
    const [own, number, vote] = [notes[machine], leaders[machine], answers[machine]];
    if (own !== undefined) {
      return own;
    }
    if (machine === asks) {
      return votes ? (`${countOf(answers)} of ${MACHINES.length}` as Note) : "asks";
    }
    if (lost.includes(machine)) {
      return "lost";
    }
    if (number !== undefined) {
      return `leader ${number}` as Note;
    }
    return vote === undefined ? undefined : wordsOf(vote);
  };
  const finals = lists.A.slice(0, final);
  return {
    has: forAll(MACHINES, (machine) => lit(LINE_IDS, lists[machine])),
    sender: sender === undefined ? -1 : MACHINES.indexOf(sender),
    comes: forAll(MACHINES, () => lit(LINE_IDS, [])),
    lost: lit(MACHINES, lost),
    leads: forAll(MACHINES, (machine) =>
      machine === asks || leaders[machine] !== undefined ? 1 : 0,
    ),
    notes: forAll(MACHINES, (machine) => {
      const note = noteOf(machine);
      return lit(NOTES, note === undefined ? [] : [note]);
    }),
    final: forAll(MACHINES, (machine) =>
      lit(
        LINE_IDS,
        finals.filter((line) => lists[machine].includes(line)),
      ),
    ),
    bright: forAll(MACHINES, (machine) =>
      lit(LINE_IDS, lost.includes(machine) && !alsoLost ? [] : talksAbout),
    ),
  };
}

const all = (list: Lists[Machine]): Lists => forAll(MACHINES, () => list);
const start = all(["ada"]);
const ofE: Lists = { ...start, E: ["ada", "eli", "lea", "max"] };
/** Bo is on the leader and on two others. This is also the start of the last step. */
const three = listsWith(3, "this leader");
const repaired = all(["ada", "bo"]);

const LOST_A = { lists: three, lost: ["A"] } as const satisfies Moment;
const FINAL = finalPlaces(three, "A", 2);

/** The other story. A writes Bo as leader 2, and Bo is still on two machines when A is leader 4. */
const early: Lists = { ...start, A: ["ada", "bo"], B: ["ada", "bo"] };
const two = listsWith(2, "an older leader");
const sent = listsWith(3, "an older leader");
const replaced: Lists = { ...all(["ada", "sam"]), A: sent.A };
const own: Lists = { ...sent, A: [...sent.A, "kim"], B: [...sent.B, "kim"], C: [...sent.C, "kim"] };
const ADA = 1;
const OLD = { lost: ["E"], leaders: { A: 4 }, final: ADA } as const;

/** The last step: Bo is on so many machines, A is lost, and the person lets a machine ask. */
export function ownShot(copies: number, writer: Writer, asks: Machine | undefined): Shot {
  const lists = listsWith(copies, writer);
  const number = NUMBER_OF_A[writer];
  return shotFor({
    lists,
    lost: ["A"],
    notes: { A: `leader ${number}, lost` as Note },
    // Ada is on all five from the start.
    final: Math.max(ADA, finalPlaces(lists, "A", number)),
    ...(asks === undefined ? {} : { asks }),
  });
}

const MOMENTS: readonly (readonly [name: string, moment: Moment])[] = [
  ["start", { lists: start }],
  ["E leads", { lists: start, leaders: { E: 1 } }],
  ["E writes", { lists: ofE, leaders: { E: 1 } }],
  ["E is lost", { lists: ofE, lost: ["E"] }],
  ["A leads", { lists: ofE, lost: ["E"], leaders: { A: 2 } }],
  ["A writes", { lists: { ...ofE, A: ["ada", "bo"] }, lost: ["E"], leaders: { A: 2 } }],
  ["A sends", { lists: three, sender: "A", lost: ["E"], leaders: { A: 2 } }],

  ["A is lost", LOST_A],
  ["the question", LOST_A],
  ["answered", LOST_A],
  ["E asks", { ...LOST_A, asks: "E", votes: false }],
  ["E gets votes", { ...LOST_A, asks: "E" }],
  ["D gets votes", { ...LOST_A, asks: "D" }],
  ["C gets votes", { ...LOST_A, asks: "C" }],

  ["both have Bo", { ...LOST_A, talksAbout: ["bo"] }],
  ["three have Bo", { ...LOST_A, talksAbout: ["bo"], alsoLost: true }],
  ["they say no", { ...LOST_A, asks: "E", talksAbout: ["bo"], alsoLost: true }],
  ["Bo is final", { ...LOST_A, final: FINAL }],

  ["C leads", { ...LOST_A, leaders: { C: 3 }, final: FINAL }],
  ["C sends", { lists: repaired, sender: "C", lost: ["A"], leaders: { C: 3 }, final: FINAL }],
  [
    "A is refused",
    {
      lists: repaired,
      leaders: { C: 3, A: 2 },
      notes: forAll(["B", "D", "E"], () => "no: leader 3 is newer" as const),
      final: FINAL,
    },
  ],

  ["another story", { lists: early, leaders: { A: 2 }, final: ADA }],
  ["E is leader 3", { lists: early, lost: ["A"], leaders: { E: 3 }, final: ADA }],
  ["E writes Sam", { lists: two, lost: ["A"], leaders: { E: 3 }, final: ADA }],
  [
    "both are lost",
    { lists: two, lost: ["A", "E"], final: ADA, talksAbout: ["sam"], alsoLost: true },
  ],
  ["A is leader 4", { ...OLD, lists: two }],
  ["it is on three", { ...OLD, lists: sent, sender: "A" }],
  ["A is lost again", { lists: sent, lost: ["A"], final: ADA }],
  ["E can win", { lists: sent, lost: ["A"], asks: "E", final: ADA }],
  ["Bo is replaced", { lists: replaced, sender: "E", lost: ["A"], leaders: { E: 5 }, final: ADA }],
  ["once more", { ...OLD, lists: sent }],
  ["its own line", { ...OLD, lists: { ...sent, A: own.A } }],
  ["on three", { ...OLD, lists: own, sender: "A" }],
  ["E cannot win", { lists: own, lost: ["A"], asks: "E", final: ADA }],
  ["both are final", { lists: own, lost: ["A"], asks: "E", final: finalPlaces(own, "A", 4) }],
];

/** Where the person starts: the lists of the first story. */
export const START = { copies: 3, writer: "this leader" } as const;

/**
 * A new line comes from its sender, and a final line has its color on the way. A line that goes
 * stays in its row.
 */
function between(before: Shot, after: Shot, k: number): Shot {
  if (k === 0) {
    return before;
  }
  const mixed = mixAll(before, after, k);
  const comes = forAll(MACHINES, (machine) =>
    forAll(LINE_IDS, (id) => (after.has[machine][id] > before.has[machine][id] ? 1 : 0)),
  );
  return {
    ...mixed,
    sender: after.sender,
    comes,
    final: forAll(MACHINES, (machine) =>
      forAll(LINE_IDS, (id) => (comes[machine][id] === 1 ? after : mixed).final[machine][id]),
    ),
  };
}

export const FILM = filmOf(
  [
    ...MOMENTS.map(([name, moment]) => [name, shotFor(moment)] as const),
    ["free", ownShot(START.copies, START.writer, undefined)] as const,
  ],
  between,
);
/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;
