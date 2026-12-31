/** The picture of a shot, in one of the two forms. */

import { boxAt, cornersOf } from "../../../math/cards";
import {
  type Area,
  type Drawing,
  inkOn,
  type Label,
  type Paint,
  type Place,
  type Surface,
  shifted,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { mix, smooth, smoother, within } from "../../../math/motion";
import { NOTES, type Note, PLACE_OF, type Shot } from "./film";
import { type Form, rowOf, topOf } from "./form";
import { LINE_IDS, LINES, MACHINES, type Machine } from "./raft";
import type { Tone } from "./tones";

/** A click area: the row of one machine. */
export type RowArea = Omit<Area, "corners"> & { readonly machine: Machine };

const PLACES = 1 + LINE_IDS.reduce((last, id) => Math.max(last, PLACE_OF[id]), 0);

/** A "no" is about the lists. All other notes are about the machine that leads or asks. */
const toneOf = (note: Note): Tone =>
  note.startsWith("no") ? "text" : note.includes("lost") ? "muted" : "leader";

/** `areas`: the rows that the person can click. */
export function draw(form: Form, shot: Shot, areas: readonly RowArea[] = []): Drawing<Tone> {
  const { height, radius, name, line, note } = form;
  const rows = MACHINES.map((machine) => {
    const row = rowOf(machine);
    const top = topOf(form, row);
    const lost = smooth(shot.lost[machine]);
    const leads = smooth(shot.leads[machine]);
    const at: Place = [name.left, top];
    const title: Paint<Tone> = lost > 0.5 ? "muted" : inkOn(leads);
    const head = {
      surfaces: [
        boxAt<Tone>(`name ${machine}`, at, [name.width, height], radius, "machine", { light: 0 }),
        boxAt<Tone>(`leads ${machine}`, at, [name.width, height], radius, "leader", {
          strength: leads,
        }),
      ],
      label: typeset<Tone>(
        `word ${machine}`,
        shifted(at, ...name.word.at),
        machine,
        title,
        "name",
        {
          anchor: "middle",
          size: name.word.size,
        },
      ),
    };
    const lines = LINE_IDS.map((id) => {
      const place = PLACE_OF[id];
      const has = shot.has[machine][id];
      const { pilot, by } = LINES[id];
      const comes = shot.comes[machine][id] === 1;
      const isSent = comes && shot.sender >= 0 && shot.sender !== row;
      // New lines of one machine come one after the other. A line that goes makes room first.
      const wait = 0.18 * (place - 1);
      const k = isSent ? has : comes ? within(has, wait, 0.64 + wait) : within(has, 0.5, 1);
      const from = isSent ? topOf(form, shot.sender) : top;
      const y = mix(from, top, smoother(k));
      const corner: Place = [line.left + place * line.pitch, y];
      const strength = smooth(within(k, 0, 0.3));
      const light = smooth(shot.bright[machine][id]);
      const final = smooth(shot.final[machine][id]);
      const box = (key: string, tone: Tone, more: { light?: number; strength: number }) =>
        boxAt<Tone>(`${key} ${machine} ${id}`, corner, [line.width, height], radius, tone, more);
      const surfaces: readonly Surface<Tone>[] = [
        box("line", "line", { light, strength }),
        box("final", "final", { strength: strength * final }),
      ];
      const ink = final > 0.5 ? "dark" : inkOn(light);
      const words = smooth(within(k, 0.4, 1));
      const [left, up] = line.pilot.at;
      const [right, low] = line.number.at;
      const labels: readonly Label<Tone>[] = [
        typeset<Tone>(`pilot ${machine} ${id}`, shifted(corner, left, up), pilot, ink, "name", {
          anchor: "start",
          size: line.pilot.size,
          strength: words,
        }),
        typeset<Tone>(
          `number ${machine} ${id}`,
          shifted(corner, line.width - right, low),
          `${by}`,
          ink,
          "count",
          { anchor: "end", size: line.number.size, strength: words },
        ),
      ];
      return { surfaces, labels, isSent };
    });
    const notes = NOTES.map((words) =>
      typeset<Tone>(
        `note ${machine} ${words}`,
        [note.at[0], top + note.at[1]],
        words,
        toneOf(words),
        note.style,
        {
          anchor: "start",
          size: note.size,
          strength: afterOther(shot.notes[machine][words] ?? 0),
        },
      ),
    );
    return { head, lines, notes };
  });
  const lines = rows.flatMap((row) => row.lines);
  const [still, onWay] = [lines.filter((one) => !one.isSent), lines.filter((one) => one.isSent)];
  return {
    boxes: [],
    surfaces: visible([
      ...rows.flatMap(({ head }) => head.surfaces),
      ...still.flatMap(({ surfaces }) => surfaces),
    ]),
    lines: [],
    dots: [],
    labels: visible([
      ...rows.flatMap(({ head, notes }) => [head.label, ...notes]),
      ...still.flatMap(({ labels }) => labels),
    ]),
    areas: areas.map(({ machine, ...area }) => ({
      ...area,
      corners: cornersOf(
        [name.left, topOf(form, rowOf(machine))],
        [line.left + (PLACES - 1) * line.pitch + line.width - name.left, height],
      ),
    })),
    moving: {
      plates: [],
      surfaces: visible(onWay.flatMap(({ surfaces }) => surfaces)),
      lines: [],
      labels: visible(onWay.flatMap(({ labels }) => labels)),
    },
  };
}
