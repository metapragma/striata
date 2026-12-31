/** The picture of a shot, in one of the two forms. */
import { cornersOf, wire } from "../../../math/cards";
import { drawArc } from "../../../math/cut/arc";
import {
  type Area,
  between,
  type Drawing,
  inkOn,
  type Label,
  type Place,
  type Surface,
  typeset,
  visible,
  written,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { mix, smooth, within } from "../../../math/motion";
import { HALF } from "../../../math/parts";
import { cells, heads, rowOutline } from "../../../math/table";
import type { Shot } from "./film";
import type { Form } from "./form";
import { FLIGHTS, type Search } from "./reach";
import type { Tone } from "./tones";

/** The line from a copy to the first row of its city: its width, and its dots. */
const ARC = { line: [0.5, 0.5], dot: [0.75, 0.75] } as const;
/** The words of a flight that is away are weaker. */
const AWAY = 0.85;

/** What the picture says about the result. */
export interface Answer {
  readonly number: string;
  readonly word: string;
}

export interface Click {
  /** The flight that is away, or `null`. */
  readonly gone: number | null;
}

export function draw(
  form: Form,
  search: Search,
  shot: Shot,
  answer: Answer,
  click: Click | null,
): Drawing<Tone> {
  const { list, flights } = form;
  const rows = {
    pitch: mix(list.open.pitch, list.dense.pitch, shot.dense),
    height: mix(list.open.height, list.dense.height, shot.dense),
    size: mix(list.open.size, list.dense.size, shot.dense),
  };
  const lineStart = list.left + list.width;
  /** The middle of a row of the list, and of a flight. */
  const middleOf = (place: number): number => list.top + place * rows.pitch + rows.height / 2;
  const flightAt = (flight: number): number =>
    flights.top + flight * flights.pitch + flights.row.height / 2;
  /** How strong the number of the round is beside its row, and in it. It is never at both places. */
  const round = {
    beside: 1 - smooth(within(shot.inside, 0, 0.5)),
    inside: afterOther(shot.inside),
  };
  const startAt = list.start + list.open.height / 2;

  const table = FLIGHTS.map((flight, i) => {
    const { there = 0, light = 0 } = shot.flights[i] ?? {};
    const shows = smooth(there);
    const start: Place = [flights.left, flightAt(i)];
    const isAway = click?.gone === i;
    return {
      surface: {
        key: `flight ${i}`,
        outline: rowOutline(start, flights.row, "left"),
        tone: isAway ? ("empty" as const) : ("flight" as const),
        light,
        strength: isAway ? 1 : shows,
      },
      labels: cells(`flight ${i}`, flights.row.columns, flight, start, light).map(
        (word): Label<Tone> => ({
          ...word,
          parts: isAway ? word.parts.map((part) => ({ ...part, tone: "muted" })) : word.parts,
          strength: word.strength * (isAway ? AWAY : afterOther(there)),
        }),
      ),
    };
  });

  const white = <Part extends object>(parts: readonly Part[] = []) =>
    parts.map((part) => ({ ...part, tone: "text" as const }));

  const cities = search.finds.map(({ number, city, flight, from, equal, round: when }) => {
    const found = shot.found[number];
    if (found === undefined) {
      return null;
    }
    const to = flights.row.columns[1]?.x ?? 0;
    const home: Place = [flights.left + to - list.word, flightAt(flight)];
    const start = between(home, [list.left, middleOf(found.place)], found.way);
    const height = mix(flights.row.height, rows.height, found.way);
    const strength = smooth(within(found.there, 0, 0.25));
    const light = found.light;
    const width = mix(flights.row.width - to + list.word, list.width, found.way);
    const parent = from === null ? null : shot.found[from];
    const leaves = parent === undefined || parent === null ? startAt : middleOf(parent.place);
    const { line, dots } = wire<Tone>(
      `look ${number}`,
      [lineStart, leaves],
      [flights.left, flightAt(flight)],
      { part: found.line, strength: smooth(within(found.shows, 0, 0.3)) },
      "text",
      { leaves: "sideways" },
    );
    // The dot at the end comes softly, with the end of the line.
    const ends = [1, within(found.line, 0.8, 1)];
    const ink = inkOn(light);
    const middle = middleOf(found.place);
    const small = Math.min(list.round.size, rows.size);
    const landed = smooth(within(found.way * found.there, 0.8, 1));
    const twin = equal === null ? undefined : shot.found[equal];
    const words = (
      key: string,
      x: number,
      y: number,
      size: number,
      text: string,
      tone: Tone,
      k: number,
    ) =>
      typeset<Tone>(`${key} ${number}`, [x, y + HALF * size], text, tone, "value", {
        anchor: "start",
        size,
        strength: k,
      });
    const arc =
      twin === undefined
        ? undefined
        : drawArc(ARC, {
            key: `equal ${number}`,
            x: list.left,
            from: middle,
            to: middleOf(twin.place),
            depth: -list.arc,
            way: found.equal,
          });
    return {
      surface: {
        key: `city ${number}`,
        outline: rowOutline(
          start,
          { width, height, radius: Math.min(list.radius, height / 2) },
          "right",
        ),
        tone: "city" as const,
        light,
        strength,
      },
      labels: [
        words(
          "city",
          start[0] + list.word,
          start[1],
          mix(flights.row.columns[1]?.size ?? 0, rows.size, found.way),
          city,
          ink,
          strength,
        ),
        words("round", list.round.x, middle, small, `${when}`, "muted", landed * round.beside),
        words("in", list.round.inside, middle, small, `${when}`, ink, landed * round.inside),
      ],
      line,
      twins: white(arc?.dots).map((dot) => ({
        ...dot,
        strength: smooth(within(found.equal, 0, 0.4)),
      })),
      arcs: white(arc?.lines),
      dots: dots.map((dot, i) => ({ ...dot, strength: line.strength * (ends[i] ?? 1) })),
    };
  });
  const drawn = cities.flatMap((city) => (city === null ? [] : [city]));
  /** The cities on their way lie over the lines. */
  const isMoving = (i: number): boolean => {
    const way = shot.found[i]?.way ?? 0;
    return way > 0 && way < 1;
  };
  const some = Math.max(0, ...Object.values(shot.found).map(({ there, way }) => there * way));

  const count = smooth(within(shot.answer, 0.5, 1));
  const surfaces: Surface<Tone>[] = [
    {
      key: "start",
      outline: rowOutline(
        [list.left, startAt],
        { width: list.width, height: list.open.height, radius: list.radius },
        "right",
      ),
      tone: "start",
      light: 1,
      strength: shot.start,
    },
    ...table.map(({ surface }) => surface),
  ];
  return {
    boxes: [],
    surfaces: visible([
      ...surfaces,
      ...drawn.filter((_, i) => !isMoving(i)).map(({ surface }) => surface),
    ]),
    lines: visible(drawn.flatMap(({ line, arcs }) => [line, ...arcs])),
    dots: visible(drawn.flatMap(({ dots: ends, twins }) => [...ends, ...twins])),
    labels: visible([
      written("flight", flights.name, "flight", "text", 1),
      ...heads<Tone>("head", flights.row.columns, [flights.left, flights.top], "muted", {
        size: form.heads.size,
      }),
      ...headsOf(form, shot.start, smooth(some), round),
      typeset<Tone>(
        "start",
        [list.left + list.word, startAt + HALF * list.open.size],
        search.start,
        "text",
        "value",
        { anchor: "start", size: list.open.size, strength: shot.start },
      ),
      ...table.flatMap(({ labels }) => labels),
      ...drawn.filter((_, i) => !isMoving(i)).flatMap(({ labels }) => labels),
      written("number", form.answer.number, answer.number, "answer", count),
      written("word", form.answer.word, answer.word, "text", count),
    ]),
    areas: click === null ? [] : areasOf(form, click),
    moving: {
      plates: [],
      surfaces: visible(drawn.filter((_, i) => isMoving(i)).map(({ surface }) => surface)),
      lines: [],
      labels: visible(drawn.filter((_, i) => isMoving(i)).flatMap(({ labels }) => labels)),
    },
  };
}

/** The words above the start and above the list. The round stands beside its row, or in it. */
const headsOf = (
  { list, heads: { up, size } }: Form,
  start: number,
  found: number,
  { beside, inside }: { readonly beside: number; readonly inside: number },
): Label<Tone>[] => {
  const head = (words: string, x: number, y: number, strength: number, key = words) =>
    typeset<Tone>(`head-${key}`, [x, y - up], words, "muted", "data", {
      anchor: "start",
      size,
      strength,
    });
  return [
    head("start", list.left + list.word, list.start, start),
    head("round", list.round.x, list.top, found * beside),
    head("round", list.round.inside, list.top, found * inside, "in"),
    head("found", list.left + list.word, list.top, found),
  ];
};

/** A click on a flight takes it away, or puts it back. */
const areasOf = ({ flights }: Form, { gone }: Click): readonly Area[] =>
  FLIGHTS.map(({ from, to }, i) => {
    const pressed = gone === i;
    return {
      key: `flight ${i}`,
      corners: cornersOf(
        [flights.left, flights.top + i * flights.pitch],
        [flights.row.width, flights.row.height],
      ),
      label: `Take away the flight from ${from} to ${to}`,
      pressed,
      tabStop: true,
      set: { gone: pressed ? 0 : i + 1 },
    };
  });
