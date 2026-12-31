import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { model, type TeachModel, type TeachParams } from "./math";
import { OWN, shotOf } from "./math/film";
import { ALL_LINES, maskOf, TRAINEES } from "./math/teach";
import { Overlay } from "./overlay";

type TeachBeat = Beat<TeachParams, TeachModel>;
type Caption = TeachBeat["caption"];

/** The picture goes to a shot. */
const go = (duration: number, shot: string, caption: Caption): TeachBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: Caption): TeachBeat => ({ duration, caption });
/** The picture changes, and then the person has time to read. */
const show = (move: number, shot: string, stay: number, caption: Caption): TeachBeat[] => [
  go(move, shot, caption),
  rest(stay, caption),
];
/** Beats before a question: the person cannot answer yet. */
const quiet = (beats: readonly TeachBeat[]): TeachBeat[] =>
  beats.map((beat) => ({ ...beat, controls: [] }));

const people = "Five trainees and three teachers.";
const whom = "A line says who teaches whom.";
const most = "Rule: no trainee has two teachers.";
const timo = "Timo has none yet.";
const greta = "But Greta has three trainees.";

const values = "A table has no lines, only values.";
const ids = "So write each line as two ids.";
const jonas = "2 and 80: Jonas and Greta.";
const four = "Four lines are four rows.";
const which = "Where is one new column enough?";
const reply = ({ side }: TeachModel): string =>
  side === null ? "First, try the teachers." : `You said ${side}. Teachers first.`;
const falk = "Falk gets the id of Mira.";
const three = "Greta gets three ids: 2, 3 and 5.";
const one = "But a cell is for one id only.";
const lost = "So two of her lines have no place.";

const back = "Now try the trainees.";
const each = "No trainee gets two ids.";
const equal = "The trainee id is there already.";
const none = "The cell of Timo stays empty.";
const column = "So the lines are one new column.";
const find = "And 80 finds Greta, as in a join.";
const key = "In SQL, make it a “foreign key”.";
const stays = "Deleting Greta fails by default.";

const rule = "New rule: any number of teachers.";
const two = "Jonas gets two ids for one cell.";
const still = "And Greta still needs three ids.";
const again = "So each line must stay a row.";
const own = "The lines get their own table.";

const both = "One row, one trainee, one teacher.";
const room = "So no cell needs two ids.";
const any = "This table can hold any lines.";
const enough = "Old rule: a column is enough.";
const decides = "The rule decides, not today’s rows.";
const next = "Next, you draw the lines.";
const explore = ({ own: { isStart, count, fits } }: TeachModel): string => {
  if (isStart) {
    return "Click on a trainee and a teacher.";
  }
  if (count === 0) {
    return "Without lines, no id is needed.";
  }
  if (fits.trainees && fits.teachers) {
    return `${count === 1 ? "This line fits" : "These lines fit"} on either side.`;
  }
  if (fits.trainees || fits.teachers) {
    return `These fit in a column of “${fits.trainees ? "trainee" : "teacher"}”.`;
  }
  return "These lines need their own table.";
};

/**
 * Where the lines between two tables go: into a column on the side where each row has at most one line, or
 * into their own table. The picture has no codes: a line, a row of two ids, or an id in a cell.
 */
export const scene = defineScene<TeachParams, TeachModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    side: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: which, min: 1, max: 2, options: ["trainee", "teacher"] },
    },
    lines: {
      initial: maskOf(OWN.lines),
      snap: true,
      control: { kind: "direct", min: 0, max: ALL_LINES },
    },
    who: {
      initial: OWN.who,
      snap: true,
      control: { kind: "direct", min: 0, max: TRAINEES.length - 1 },
    },
  },
  steps: [
    {
      id: "lines",
      title: "Who teaches whom",
      controls: [],
      beats: [
        rest(2.6, people),
        ...show(1.4, "lines", 1.2, whom),
        rest(2.8, most),
        ...show(0.6, "Timo", 1.4, timo),
        ...show(0.6, "Greta", 1.8, greta),
      ],
    },
    {
      id: "rows",
      title: "A line is two ids",
      controls: ["side"],
      beats: [
        ...quiet([
          rest(2.6, values),
          ...show(1.2, "rows", 1.4, ids),
          ...show(0.6, "Jonas and Greta", 1.8, jonas),
          ...show(0.6, "four rows", 1.6, four),
        ]),
        { ...rest(12, which), ask: "side" },
        ...show(0.8, "column at the teachers", 1, reply),
        ...show(1.2, "id for Falk", 1, falk),
        go(0.9, "id for Greta", three),
        ...show(1, "ids for Greta", 1.4, three),
        rest(2.4, one),
        ...show(0.6, "two wait", 2, lost),
      ],
    },
    {
      id: "column",
      title: "One new column",
      controls: [],
      beats: [
        go(1.1, "back", back),
        ...show(0.7, "column at the trainees", 0.6, back),
        ...show(1.3, "rows at the trainees", 1, each),
        ...show(1.1, "one id each", 1.1, equal),
        ...show(0.6, "null", 1.5, none),
        ...show(0.6, "ids in a column", 1.8, column),
        ...show(0.6, "look up", 1.9, find),
        ...show(0.6, "all", 1.8, key),
        ...show(0.6, "Greta stays", 2, stays),
      ],
    },
    {
      id: "second",
      title: "Two teachers for one trainee",
      controls: [],
      beats: [
        ...show(1.4, "two teachers", 1.2, rule),
        rest(2.4, two),
        ...show(0.6, "Greta has three", 1.5, still),
        go(0.9, "second row", again),
        ...show(1.2, "own table", 1, again),
        rest(2.4, own),
      ],
    },
    {
      id: "table",
      title: "Their own table",
      controls: [],
      beats: [
        ...show(0.6, "own rows", 1.8, both),
        rest(2.2, room),
        ...show(0.6, "own table again", 1.8, any),
        ...show(1.5, "the old rule", 1.7, enough),
        rest(2.5, decides),
        ...show(0.6, "own", 1.6, next),
      ],
    },
    {
      id: "own",
      title: "Draw the lines",
      controls: ["lines", "who"],
      beats: [rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
