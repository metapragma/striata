import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { ALL_PILOTS, COVERS, lightOf, model, type OnceModel, type OnceParams } from "./math";
import { Overlay } from "./overlay";

type OnceBeat = Beat<OnceParams, OnceModel>;

/** A beat with an even motion. The model gives each part its soft start and its soft end. */
const move = (
  duration: number,
  to: Partial<OnceParams>,
  caption: OnceBeat["caption"],
): OnceBeat => ({ duration, to, caption, ease: linear });

const rest = (duration: number, caption: OnceBeat["caption"]): OnceBeat => ({ duration, caption });

const table = "Pilots and flights, in one table.";
const cover = "Cover one base, and find it again.";
const sameId = (m: OnceModel): string => `The next row is also pilot ${m.first.id}.`;
const copy = (m: OnceModel): string => `It says ${m.first.base}. So this is a copy.`;
const coverAlone = (m: OnceModel): string => `Now cover the base of ${m.alone.name}.`;
const noOther = (m: OnceModel): string => `No other row is pilot ${m.alone.id}.`;
const noCopy = (m: OnceModel): string => `So this ${m.alone.base} is not a copy.`;

const moves = (m: OnceModel): string => `${m.first.name} moves to ${m.newBase}.`;
const twoBases = "One pilot, and now two bases.";
const which = "The table cannot say which is true.";
const both = "So each copy must change, too.";

const noFlight = (m: OnceModel): string => `${m.missing.name} has no flight yet.`;
const isFlight = "But each row here is a flight.";
const noPlace = (m: OnceModel): string => `So ${m.missing.name} has no row in this table.`;

const twice = (m: OnceModel): string => `${m.twice} stand here twice.`;
const oneTime = "Write each pilot only one time.";
const keep = "Now cut. Both parts keep the id.";
const ownTable = "The pilots have their own table.";
const leads = "The id leads back to the pilot.";

const hasRow = (m: OnceModel): string => `Now ${m.missing.name} has a row, too.`;
const back = (m: OnceModel): string => `${m.first.name} moves back. One change.`;
const once = "Each pilot's base is written once.";
const name = "This is called normalization.";

/** The old number of changes is in the sentence only if the one table needed more than one. */
const explore = ({ moved }: OnceModel): string =>
  moved === null
    ? "Click on a pilot. The pilot moves."
    : moved.before === "two"
      ? `${moved.from} to ${moved.to}: one change, not two.`
      : `${moved.from} to ${moved.to}: one change.`;

/**
 * Why one fact must stand in one place. The picture has no codes: each mark is a
 * name, a number, a row, or a line between two equal numbers.
 */
export const scene = defineScene<OnceParams, OnceModel>({
  id: "write-it-once",
  title: "Normalization: write it once",
  source: {
    book: "Abraham Silberschatz, Henry F Korth, S. Sudarshan, Database System Concepts (2019, 7th edition)",
    chapter: "7, section 7.1",
    pages: [303, 305],
  },
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    light: { initial: lightOf("all") },
    cover: { initial: 0 },
    link: { initial: 0 },
    told: { initial: 0 },
    change: { initial: 0 },
    chen: { initial: 0 },
    split: { initial: 0 },
    lines: { initial: 0 },
    seat: { initial: 0 },
    back: { initial: 0 },
    pick: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: ALL_PILOTS.length } },
  },
  steps: [
    {
      id: "copy",
      title: "Find a copy",
      controls: [],
      beats: [
        rest(2.8, table),
        move(1, { light: lightOf("first"), cover: COVERS.first }, cover),
        rest(1.8, cover),
        move(1, { light: lightOf("next"), link: 1 }, sameId),
        rest(1.2, sameId),
        rest(1, copy),
        move(1, { told: 1 }, copy),
        rest(1.8, copy),
        move(1.4, { light: lightOf("alone"), cover: COVERS.alone, link: 0 }, coverAlone),
        rest(0.8, coverAlone),
        rest(2.2, noOther),
        move(0.8, { cover: 2.5 }, noCopy),
        rest(1.8, noCopy),
      ],
    },
    {
      id: "change",
      title: "Change one row",
      controls: [],
      beats: [
        move(1, { light: lightOf("move") }, moves),
        move(1, { change: 1 }, moves),
        rest(0.8, moves),
        move(0.8, { link: 1 }, twoBases),
        rest(2, twoBases),
        rest(2.8, which),
        move(1, { change: 2 }, both),
        rest(1.8, both),
      ],
    },
    {
      id: "no-row",
      title: "A pilot without a flight",
      controls: [],
      beats: [
        move(1, { light: lightOf("chen"), link: 0, chen: 1 }, noFlight),
        rest(1.6, noFlight),
        move(0.7, { light: lightOf("rows") }, isFlight),
        rest(2, isFlight),
        move(1, { light: lightOf("away"), chen: 2 }, noPlace),
        rest(2, noPlace),
      ],
    },
    {
      id: "melt",
      title: "Write each pilot one time",
      controls: [],
      beats: [
        move(0.8, { light: lightOf("twice") }, twice),
        rest(2.2, twice),
        move(1.6, { light: lightOf("pilots"), split: 1 }, oneTime),
        rest(1.8, oneTime),
        move(1.1, { light: lightOf("parts"), split: 2 }, keep),
        rest(0.5, keep),
        move(1.8, { split: 3 }, keep),
        rest(1.4, keep),
        move(0.6, { light: lightOf("own") }, ownTable),
        rest(1.8, ownTable),
        move(0.9, { light: lightOf("leads"), lines: 1 }, leads),
        rest(2.2, leads),
      ],
    },
    {
      id: "once",
      title: "One place, one change",
      controls: [],
      beats: [
        move(1.4, { light: lightOf("seat"), seat: 1 }, hasRow),
        rest(1.8, hasRow),
        move(0.8, { light: lightOf("back") }, back),
        move(1, { back: 1 }, back),
        rest(2, back),
        move(0.8, { light: lightOf("once") }, once),
        rest(2.4, once),
        move(0.6, { light: lightOf("end") }, name),
        rest(2.8, name),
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
