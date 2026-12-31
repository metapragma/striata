/** The picture of a moment, in one of the two forms. */

import { boxAt, cornersOf } from "../../../math/cards";
import {
  type Area,
  type Drawing,
  inkOn,
  type Label,
  type Line,
  type Paint,
  type Part,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { mix, smooth, within } from "../../../math/motion";
import type { PagesForm, Side } from "../../../math/pages/form";
import { placesOf } from "../../../math/pages/form";
import {
  ALONE,
  addressText,
  linesTo,
  noteBeside,
  numberAt,
  rowOf,
} from "../../../math/pages/parts";
import { HALF_WORD, noteLines } from "../../../math/parts";
import { NOTE_IDS, NOTES, type Shot } from "./film";
import {
  ASKED,
  FRAMES,
  HOLES,
  LARGEST,
  type Own,
  PAGE,
  PAGES,
  PLACE,
  PROGRAMS,
  type Program,
  pageIn,
  placeOf,
  SHIFT,
  SHOWN,
  SYSTEM,
  TABLES,
  tableAfter,
  type Way,
  WORDS,
  wayOf,
} from "./programs";
import type { Tone } from "./tones";

type Text = Label<Tone>;

/** The part of the way to a frame after which the frame gets bright. */
const ARRIVES = 0.8;

export interface Moment {
  readonly shot: Shot;
  readonly own: Own;
}

/** The cards at the start of the scene, one for each program. */
interface CardForm {
  readonly top: number;
  readonly height: number;
  /** The way from the middle of the picture to a card, and from the edge of a card to its words. */
  readonly middle: number;
  readonly room: number;
  readonly name: { readonly y: number; readonly size: number };
  readonly address: { readonly y: number; readonly size: number };
  readonly word: { readonly y: number; readonly size: number };
}

export interface Form extends PagesForm {
  readonly card: CardForm;
}

const sideOf = (program: Program): Side => (program === "clock" ? -1 : 1);

/** A program reads an address. */
interface Reading {
  readonly key: string;
  readonly program: Program;
  readonly address: number;
  readonly way: Way;
  /** How much of the reading shows, how bright its row is, and how much of the way to the frame is done. */
  readonly asks: number;
  readonly light: number;
  readonly done: number;
  /** 1: the picture says which page and which place the address means. */
  readonly split: number;
  /** 1: the program is stopped, because its table has no row for this page. */
  readonly stopped: number;
}

/** The place of the word of the clock. As an address of the mail, it has no row. */
export const WRONG = placeOf(wayOf(TABLES.clock, ASKED)) ?? 0;

function readingsOf({ shot, own }: Moment): readonly Reading[] {
  const film = 1 - shot.own;
  const readings: readonly Reading[] = PROGRAMS.map((program) => ({
    key: `${program} reads`,
    program,
    address: ASKED,
    way: wayOf(TABLES[program], ASKED),
    asks: afterOther(shot.asks[program]) * film,
    light: shot.asks[program] * film * (1 - shot.aside),
    done: shot.way[program],
    split: shot.split,
    stopped: 0,
  }));
  const address = own.page * PAGE + PLACE;
  const way = wayOf(tableAfter(own, own.program), address);
  return [
    ...readings,
    {
      key: "wrong",
      program: "mail",
      address: WRONG,
      way: wayOf(TABLES.mail, WRONG),
      asks: afterOther(shot.wrong) * film,
      light: shot.wrong * film,
      done: 0,
      split: shot.wrongPage,
      stopped: shot.stopped,
    },
    {
      key: "own",
      program: own.program,
      address,
      way,
      asks: shot.own,
      light: shot.own,
      done: 1,
      split: 1,
      stopped: way.frame === null ? 1 : 0,
    },
  ];
}

/** How bright a page is, or a frame. A frame gets bright when the way comes to it. */
const lightOfPage = (readings: readonly Reading[], program: Program, page: number): number =>
  Math.max(
    0,
    ...readings
      .filter((reading) => reading.program === program && reading.way.page === page)
      .map(({ light }) => light),
  );
const lightOfFrame = (readings: readonly Reading[], frame: number): number =>
  Math.max(
    0,
    ...readings
      .filter(({ way }) => way.frame === frame)
      .map(({ light, done }) => light * smooth(within(done, ARRIVES, 1))),
  );

const tablesOf = ({ shot, own }: Moment, program: Program) =>
  tableAfter(shot.own > 0 ? own : null, program);

/** The address at which a row starts, small in its upper corner. */
const startAt = (
  form: PagesForm,
  key: string,
  left: number,
  y: number,
  start: number,
  ink: Tone,
  strength: number,
): Text =>
  typeset<Tone>(key, [left + 1.2, y - form.row / 2 + form.start * 1.05], `${start}`, ink, "data", {
    anchor: "start",
    size: form.start,
    strength,
  });

/** A program: its pages, its table, and the lines to the frames. */
function programPart(form: Form, moment: Moment, program: Program) {
  const { shot } = moment;
  const places = placesOf(form);
  const side = sideOf(program);
  const readings = readingsOf(moment);
  const table = tablesOf(moment, program);
  // The pages lie behind the card until the card is as small as they are.
  const there = shot.pages[program] * (1 - smooth(within(shot.cards, 0.1, 0.3)));
  const tables = there * shot.tables[program];
  const surfaces: Surface<Tone>[] = [];
  const lines: Line<Tone>[] = [];
  const labels: Text[] = [];
  for (const [page, frame] of table.entries()) {
    const y = places.row(page);
    const used = page < PAGES;
    const has = frame !== null;
    const strength = used ? there : tables;
    const light = Math.max(
      has ? shot.whole[program] * (1 - shot.own) : 0,
      lightOfPage(readings, program, page),
    );
    const ink = inkOn(light);
    const tone: Tone = has ? program : "empty";
    surfaces.push(
      rowOf<Tone>(
        `${program} page ${page}`,
        form,
        [side * places.page.middle, y],
        form.page.width,
        used ? { at: page, of: PAGES } : ALONE,
        shot.cut,
        tone,
        { light: has ? light : 0, strength },
      ),
    );
    const asked = lightOfPage(readings, program, page);
    if (!has) {
      // The program asks for this page, and its row leads to no frame.
      surfaces.push(
        rowOf<Tone>(
          `${program} asks ${page}`,
          form,
          [side * places.page.middle, y],
          form.page.width,
          ALONE,
          1,
          program,
          { light: 1, strength: asked },
        ),
      );
    }
    const outer = side < 0 ? -form.half : form.half - form.page.width;
    labels.push(
      startAt(
        form,
        `${program} start ${page}`,
        outer,
        y,
        page * PAGE,
        ink,
        used ? strength * afterOther(1 - shot.cut) : 0,
      ),
      numberAt<Tone>(
        `${program} page ${page}`,
        [side * places.page.middle, y],
        `${page}`,
        ink,
        form.page.number,
        strength * afterOther(shot.cut),
      ),
    );
    const rowLight = Math.max(light, program === "mail" ? shot.look * (1 - shot.own) : 0);
    surfaces.push(
      rowOf<Tone>(
        `${program} row ${page}`,
        form,
        [side * places.tile.middle, y],
        form.tile.width,
        ALONE,
        1,
        tone,
        { light: has ? rowLight : 0, strength: tables },
      ),
    );
    if (frame === null) {
      const said = lightOfPage(readings, program, page) * Math.max(shot.noRow, shot.own);
      labels.push(
        typeset<Tone>(
          `${program} no row ${page}`,
          [side * places.tile.middle, y + HALF_WORD * form.head.size],
          "none",
          { from: "muted", to: "text", k: said },
          "data",
          { size: form.head.size, strength: tables },
        ),
      );
      continue;
    }
    labels.push(
      numberAt<Tone>(
        `${program} row ${page}`,
        [side * places.tile.middle, y],
        `${frame}`,
        inkOn(rowLight),
        form.tile.number,
        afterOther(tables),
      ),
    );
    const done = Math.max(
      0,
      ...readings
        .filter((one) => one.program === program && one.way.page === page && one.asks > 0)
        .map((one) => one.done),
    );
    lines.push(
      ...linesTo<Tone>(
        `${program} ${page}`,
        [side * mix(places.page.inner, places.tile.inner, shot.tables[program]), y],
        [side * form.frame.half, places.row(frame)],
        { quiet: "muted", tone: program },
        {
          strength: there * shot.lines[program],
          way: done,
          light: lightOfPage(readings, program, page),
        },
      ),
    );
  }
  labels.push(
    typeset<Tone>(`${program} name`, [side * form.half, form.name.y], program, "text", "name", {
      anchor: side < 0 ? "start" : "end",
      size: form.name.size,
      strength: Math.max(there, program === "mail" ? shot.body : 0),
    }),
    ...(["page", "frame"] as const).map((word) =>
      typeset<Tone>(
        `${program} head ${word}`,
        [side * (word === "page" ? places.page.middle : places.tile.middle), form.head.y],
        word,
        "text",
        "note",
        { size: form.head.size, strength: tables },
      ),
    ),
  );
  return { surfaces, lines, labels };
}

/** The memory: its frames, the pages in them, and the mail on its way into them. */
function memoryPart(form: Form, moment: Moment) {
  const { shot, own } = moment;
  const places = placesOf(form);
  const readings = readingsOf(moment);
  const width = 2 * form.frame.half;
  // The memory comes when the two cards are gone.
  const memory = shot.memory * smooth(within(1 - shot.cards, 0.4, 1));
  const surfaces: Surface<Tone>[] = [];
  const labels: Text[] = [];
  const word = (
    key: string,
    [x, y]: Place,
    text: string,
    ink: Paint<Tone>,
    strength: number,
    size = form.text,
  ): Text =>
    typeset<Tone>(key, [x + places.frame.word, y + HALF_WORD * size], text, ink, "data", {
      anchor: "start",
      size,
      strength,
    });

  /** How far each page of the mail is: from beside the memory to the height of its frame, and then into it. */
  const wayIn = (page: number) => {
    // The last page goes first. So no page goes over another one.
    const done = shot.placed - (PAGES - 1 - page);
    return { up: smooth(within(done, 0, 0.55)), into: smooth(within(done, 0.5, 1)) };
  };

  const covered: number[] = [];
  const contents: Surface<Tone>[] = [];
  const words: Text[] = [];
  for (const program of PROGRAMS) {
    for (const [page, text] of WORDS[program].entries()) {
      const frame = TABLES[program][page] ?? 0;
      const mail = program === "mail";
      const { up, into } = mail ? wayIn(page) : { up: 1, into: 1 };
      const beside = mix(0, LARGEST[0] ?? 0, shot.beside) + page;
      const at: Place = [mix(width + 1.5, 0, into), mix(places.row(beside), places.row(frame), up)];
      const looked = frame === Math.floor(WRONG / PAGE) ? shot.look : 0;
      const light = Math.max(
        Math.max(shot.whole[program], looked) * (1 - shot.own),
        lightOfFrame(readings, frame),
      );
      const strength = mail ? shot.body : memory;
      covered[frame] = light * into;
      contents.push(
        rowOf<Tone>(
          `${program} in ${page}`,
          form,
          at,
          width,
          { at: page, of: PAGES },
          mail ? shot.cut : shot.frames,
          program,
          { light, strength },
        ),
      );
      words.push(word(`${program} word ${page}`, at, text, inkOn(light), strength));
      if (mail) {
        const away = strength * smooth(within(1 - into, 0.6, 1));
        words.push(
          startAt(
            form,
            `body start ${page}`,
            at[0] - form.frame.half,
            at[1],
            page * PAGE,
            inkOn(light),
            away * afterOther(1 - shot.cut),
          ),
          numberAt<Tone>(
            `body page ${page}`,
            [at[0] + places.frame.number, at[1]],
            `${page}`,
            inkOn(light),
            form.page.number,
            away * afterOther(shot.cut),
          ),
        );
      }
    }
  }

  for (let frame = 0; frame < FRAMES; frame += 1) {
    const y = places.row(frame);
    const system = frame === SYSTEM;
    const light = lightOfFrame(readings, frame);
    surfaces.push(
      rowOf<Tone>(
        `frame ${frame}`,
        form,
        [0, y],
        width,
        { at: frame, of: FRAMES },
        shot.frames,
        "empty",
        {
          strength: memory,
        },
      ),
    );
    if (system) {
      surfaces.push(
        rowOf<Tone>("system", form, [0, y], width, ALONE, 1, "system", { strength: memory }),
      );
      labels.push(word("system", [0, y], "system", "text", memory));
    }
    const ink = inkOn(covered[frame] ?? 0);
    labels.push(
      startAt(
        form,
        `start ${frame}`,
        -form.frame.half,
        y,
        frame * PAGE,
        ink,
        memory * afterOther(1 - shot.frames),
      ),
      numberAt<Tone>(
        `frame ${frame}`,
        [places.frame.number, y],
        `${frame}`,
        ink,
        form.page.number,
        memory * afterOther(shot.frames),
      ),
    );
    if (!system && !TABLES.clock.includes(frame)) {
      const held = pageIn(frame);
      const taken = held === null ? 0 : wayIn(held.page).into;
      // A frame is not free any more when a row has it.
      const given = shot.own > 0 && tableAfter(own, own.program).includes(frame);
      labels.push(
        word(
          `free ${frame}`,
          [0, y],
          given ? "empty" : "free",
          { from: "muted", to: "text", k: light },
          memory * afterOther(shot.frames) * smooth(within(1 - taken, 0.6, 1)),
        ),
      );
    }
  }
  for (const hole of HOLES) {
    const [first = 0, last = first] = [hole[0], hole.at(-1)];
    labels.push(
      word(
        `hole ${first}`,
        [0, (places.row(first) + places.row(last)) / 2],
        `${hole.length * PAGE} free`,
        "text",
        afterOther(shot.holes),
        1.2 * form.text,
      ),
    );
  }
  labels.push(
    ...words,
    typeset<Tone>("memory", [0, form.name.y], "memory", "text", "name", {
      size: form.name.size,
      strength: memory,
    }),
    typeset<Tone>(
      "memory head frame",
      [places.frame.number, form.head.y],
      "frame",
      "text",
      "note",
      {
        size: form.head.size,
        strength: memory * afterOther(shot.frames),
      },
    ),
    typeset<Tone>(
      "memory head place",
      [places.frame.head, form.head.y],
      `place ${PLACE}`,
      "text",
      "note",
      { anchor: "start", size: form.head.size, strength: memory * shot.split },
    ),
  );
  return { surfaces: [...surfaces, ...contents], labels };
}

/** The addresses below the pages: what a program reads, and the place in the memory. */
function addressPart(form: Form, moment: Moment): readonly Text[] {
  const { shot } = moment;
  const place = form.address.short ? "" : `, place ${PLACE}`;
  return readingsOf(moment).flatMap(
    ({ key, program, address, way, asks, done, split, stopped }) => {
      const side = sideOf(program);
      // The two threads are in the first reading of the clock.
      const thread = key === "clock reads" ? shot.thread : 0;
      const digits: readonly Part<Tone>[] = [
        { text: `${way.page}`, tone: program },
        { text: `${address % PAGE}`, tone: "text" },
      ];
      /** A line with its notes. Each note has its own strength. */
      const line = (
        name: string,
        at: number,
        text: string | readonly Part<Tone>[],
        tone: Tone,
        strength: number,
        notes: readonly (readonly [text: string, strength: number])[] = [],
      ): readonly Text[] => {
        const main = addressText<Tone>(`${key} ${name}`, form, side, at, text, tone, strength);
        const beside = (words: string, own: number): Text =>
          noteBeside<Tone>(
            `${key} ${name}: ${words}`,
            form,
            side,
            at,
            main,
            words,
            "text",
            strength * own,
          );
        return [main, ...notes.map(([words, own]) => beside(words, own))];
      };
      const comes = asks * smooth(within(done, ARRIVES, 1));
      const found = placeOf(way);
      return [
        ...line("address", 0, digits, "text", asks, [
          [`page ${way.page}${place}`, split * (1 - thread)],
          [`+ ${SHIFT}`, shot.shift],
          ["thread 1", thread],
        ]),
        ...line("again", 1, digits, "text", asks * thread, [["thread 2", 1]]),
        ...(found === null
          ? line("stopped", 1, "stopped", "answer", asks * stopped)
          : line("place", 1 + thread, `${found}`, "answer", comes, [
              [`frame ${way.frame}${place}`, Math.max(split, thread)],
            ])),
      ];
    },
  );
}

/** The two cards at the start. A card becomes the pages of its program, or it goes away. */
function cardPart(form: Form, { shot }: Moment) {
  const { cards } = shot;
  const { card, page, row, gap, radius } = form;
  if (cards === 0) {
    return { surfaces: [], labels: [] };
  }
  const width = form.half - card.middle;
  const shown = smooth(within(cards, 0.6, 1));
  const parts = PROGRAMS.map((program) => {
    const side = sideOf(program);
    const stays = program === "clock";
    const light = shot.whole[program];
    const left = side < 0 ? -form.half : card.middle;
    const k = stays ? cards : 1;
    const word = (
      name: string,
      { y, size }: { readonly y: number; readonly size: number },
      text: string,
      strength: number,
    ): Text =>
      typeset<Tone>(`card ${program} ${name}`, [left + card.room, y], text, inkOn(light), "big", {
        anchor: "start",
        size,
        strength: shown * strength,
      });
    return {
      surface: boxAt<Tone>(
        `card ${program}`,
        [left, mix(form.top + gap / 2, card.top, k)],
        [mix(page.width, width, k), mix(PAGES * row - gap, card.height, k)],
        mix(radius, 2.4, k),
        program,
        { light, strength: stays ? smooth(within(cards, 0, 0.1)) : shown },
      ),
      labels: [
        word("name", card.name, program, 1),
        word("address", card.address, `${ASKED}`, shot.reads[program]),
        word("word", card.word, WORDS[program][Math.floor(ASKED / PAGE)] ?? "", shot.gets[program]),
      ],
    };
  });
  return {
    surfaces: parts.map(({ surface }) => surface),
    labels: parts.flatMap(({ labels }) => labels),
  };
}

/**
 * In the last step, a click on a page reads there, and a click on a frame writes this frame into the
 * row of the page. The frame of the system has no area: nobody else gets it.
 */
function areasOf(form: Form, moment: Moment): readonly Area[] {
  const { shot, own } = moment;
  if (shot.own === 0) {
    return [];
  }
  const places = placesOf(form);
  const now = tableAfter(own, own.program)[own.page] ?? null;
  const wide = form.half - places.tile.inner;
  const pages = PROGRAMS.flatMap((program) =>
    Array.from({ length: SHOWN }, (_, page): Area => {
      const left = sideOf(program) < 0 ? -form.half : places.tile.inner;
      return {
        key: `${program} ${page}`,
        corners: cornersOf([left, places.row(page) - form.row / 2], [wide, form.row]),
        label: `Read the address ${page * PAGE + PLACE} of the ${program}`,
        pressed: own.picked && own.program === program && own.page === page,
        tabStop: true,
        set: { picked: 1, program: PROGRAMS.indexOf(program), page, frame: 0 },
      };
    }),
  );
  const frames = Array.from({ length: FRAMES }, (_, frame) => frame)
    .filter((frame) => frame !== SYSTEM)
    .map(
      (frame): Area => ({
        key: `frame ${frame}`,
        corners: cornersOf(
          [-form.frame.half, places.row(frame) - form.row / 2],
          [2 * form.frame.half, form.row],
        ),
        label: `Write frame ${frame} into the row of page ${own.page} of the ${own.program}`,
        pressed: own.picked && frame === now,
        tabStop: true,
        set: { picked: 1, program: PROGRAMS.indexOf(own.program), page: own.page, frame },
      }),
    );
  return [...pages, ...frames];
}

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const { shot } = moment;
  const memory = memoryPart(form, moment);
  const programs = PROGRAMS.map((program) => programPart(form, moment, program));
  const cards = cardPart(form, moment);
  const parts = [memory, ...programs, cards];
  return {
    boxes: [],
    surfaces: visible(parts.flatMap(({ surfaces }) => surfaces)),
    lines: visible(programs.flatMap(({ lines }) => lines)),
    dots: [],
    labels: visible([
      ...parts.flatMap(({ labels }) => labels),
      ...addressPart(form, moment),
      ...NOTE_IDS.flatMap((id) =>
        noteLines<Tone>(`note ${id}`, form, NOTES[id], "text", afterOther(shot.notes[id])),
      ),
    ]),
    areas: areasOf(form, moment),
  };
}
