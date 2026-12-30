/** The picture of a shot, in one of the two forms. */
import {
  type Area,
  type Drawing,
  edgesOf,
  type Line,
  type Paint,
  type Place,
  shifted,
  typeset,
  visible,
} from "../../../math/drawing";
import { mix, mixAll, smooth, smoother, within } from "../../../math/motion";
import {
  areaAt,
  blend,
  button,
  centered,
  drawingOf,
  emptyLine,
  type LineForm,
  type Look,
  logLine,
  NOTHING,
  onArc,
  type Piece,
  pageCard,
  room,
  type Text,
  type Tone,
  together,
} from "../../../math/recovery/parts";
import { NOTE_IDS, NOTES, type Shot } from "./film";
import type { Form, RoomForm } from "./form";
import { DISKS, NEW, NOTE_DISK, OLD, type Sent } from "./story";

const NOTE_WORDS = { name: "note", words: `was ${OLD}, now ${NEW}` } as const;
const NO_NOTE = "no note";
const PAGE_NAME = "page";
/** The words on the button. After a cut, the same button starts again. */
const powerWords = (pressed: Pressed | null): string =>
  pressed?.cut === true ? "Start again" : "Cut the power";
/** The name of each disk of the square, for the question. */
export const DISK_NAMES = DISKS.map(
  ({ page, note }) => `${page ? NEW : OLD}, ${note ? "with a note" : "no note"}`,
);

/** What the person can press while the scene is free. */
export interface Pressed extends Sent {
  readonly cut: boolean;
}

const LINE = 0.5;
/** The part of its strength that a line loses while it is quiet. */
const QUIET = 0.35;
/** A part that comes shows at the end of its way, after the other part has left. */
const afterOther = (strength: number): number => smooth(within(strength, 0.5, 1));

const plus = (a: Place, b: Place): Place => shifted(a, b[0], b[1]);

/** The width of a text in the style of a value. */
function widthOf(words: string, size: number): number {
  const [left, right] = edgesOf(centered("", [0, 0], words, "text", "value", { size }));
  return right - left;
}

/** The middle of the old price in the words of a note. */
function oldPriceAt(at: Place, form: LineForm): Place {
  const right = at[0] + form.width / 2 - form.pad;
  const after = widthOf(`, now ${NEW}`, form.size);
  return [right - after - widthOf(`${OLD}`, form.size) / 2, at[1]];
}

/** A disk with its page and its note: one of the four disks of the square. */
function smallDisk(
  key: string,
  at: Place,
  form: RoomForm,
  noNote: number,
  { page, note }: Sent,
  look: Look,
): Piece {
  const noteAt = plus(at, form.noteAt);
  return together([
    note
      ? logLine(`${key} note`, noteAt, form.note, NOTE_WORDS, look)
      : emptyLine(`${key} no note`, noteAt, form.note, look.strength, {
          text: NO_NOTE,
          size: noNote,
        }),
    pageCard(`${key} page`, plus(at, form.pageAt), form.page, PAGE_NAME, page ? NEW : OLD, look),
  ]);
}

export function draw(form: Form, shot: Shot, pressed: Pressed | null): Drawing<Tone> {
  const { room: large, memory, disk: diskAt } = form;
  const inMemory = { note: plus(memory, large.noteAt), page: plus(memory, large.pageAt) };
  const onDisk = { note: plus(diskAt, large.noteAt), page: plus(diskAt, large.pageAt) };
  const { power, light, square } = shot;
  // When the power is on again, the story starts again. So no part flies back: the
  // old state goes in the first half, and the start comes in the second half.
  const isOff = power < 1;
  const isBack = isOff && power > 0;
  const on = smooth(within(power, 0.5, 1));
  // The four disks go in the same way, when the last step comes.
  const big = square === 0 ? 1 : isBack ? on : 0;

  // The memory: a copy of the page comes up, its price changes, and the note comes.
  const lift: Look = { light: light.memoryPage, strength: on * big };
  const price = { from: OLD, to: NEW, k: shot.edited };
  const memoryNote: Look = { light: light.memoryNote, strength: on * big * smooth(shot.noted) };
  const memoryPiece = together([
    shot.lifted >= 1
      ? pageCard("memory page", inMemory.page, large.page, PAGE_NAME, price, lift)
      : NOTHING,
    logLine("memory note", inMemory.note, large.note, NOTE_WORDS, memoryNote),
  ]);

  // The disk. Before the copy arrives, the old page is there.
  const isDown = shot.page >= 1;
  const diskPrice =
    isOff && shot.page > 0 && !isDown
      ? { from: NEW, to: OLD, k: 1 - shot.page }
      : isDown && shot.repair > 0
        ? { from: NEW, to: OLD, k: within(shot.repair, 0.5, 1) }
        : isDown
          ? NEW
          : OLD;
  const diskNote = shot.note >= 1 ? 1 : isOff ? smooth(within(shot.note, 0.5, 1)) : 0;
  const diskPiece = together([
    emptyLine("disk no note", onDisk.note, large.note, big * smooth(shot.noted) * (1 - diskNote), {
      text: NO_NOTE,
      size: form.noNote.large,
    }),
    logLine("disk note", onDisk.note, large.note, NOTE_WORDS, {
      light: light.diskNote,
      strength: big * diskNote,
    }),
    pageCard("disk page", onDisk.page, large.page, PAGE_NAME, diskPrice, {
      light: light.diskPage,
      strength: big,
    }),
  ]);

  // The parts on their way go over the other parts.
  const way = (k: number, from: Place, to: Place): Place => [
    mix(from[0], to[0], smoother(k)),
    mix(from[1], to[1], smoother(k)),
  ];
  const isOnWay = (k: number): boolean => !isOff && k > 0 && k < 1;
  const bright: Look = { light: 1, strength: 1 };
  const flying = together([
    isOnWay(shot.lifted)
      ? pageCard(
          "copy up",
          way(shot.lifted, onDisk.page, inMemory.page),
          large.page,
          PAGE_NAME,
          OLD,
          bright,
        )
      : NOTHING,
    isOnWay(shot.page)
      ? pageCard(
          "copy down",
          way(shot.page, inMemory.page, onDisk.page),
          large.page,
          PAGE_NAME,
          NEW,
          bright,
        )
      : NOTHING,
    isOnWay(shot.note)
      ? logLine(
          "note down",
          way(shot.note, inMemory.note, onDisk.note),
          large.note,
          NOTE_WORDS,
          bright,
        )
      : NOTHING,
  ]);

  // After the crash, the place of the memory is free for the question about the price.
  const cardTop = onDisk.page[1] - large.page.height / 2;
  const { pasts, result } = form;
  const past = (key: "old" | "new", words: string, strength: number) => {
    const right: Place = [onDisk.page[0] + pasts[key], pasts.y];
    const shows = afterOther(strength) * big;
    const now = right[0] - widthOf(`${NEW}`, pasts.size) / 2;
    const side = key === "old" ? -1 : 1;
    const line: Line<Tone> = {
      key: `past ${key} line`,
      points: [
        [now, pasts.y + 0.6 * pasts.size],
        [onDisk.page[0] + side * 0.2 * large.page.width, cardTop - 1],
      ],
      width: LINE,
      tone: "text",
      strength: shows,
    };
    const label = centered(`past ${key}`, right, words, "text", "value", {
      anchor: "end",
      size: pasts.size,
      strength: shows,
    });
    return { line, label };
  };
  const stories = [
    past("old", `${OLD}, then ${NEW}`, shot.pasts.old),
    past("new", `always ${NEW}`, shot.pasts.new),
  ];

  // The price comes from the note. Without a note, the page itself still has it.
  const { repair } = shot;
  const flight = isBack || shot.note < 1 ? 1 : smoother(within(repair, 0, 0.8));
  const resultAt: Place = [onDisk.page[0], result.y];
  const shows = big * smooth(isBack ? within(repair, 0.6, 1) : within(repair, 0, 0.15));
  const answer: Text[] =
    repair > 0
      ? [
          centered(
            "repaired price",
            onArc(oldPriceAt(onDisk.note, large.note), resultAt, 8, flight),
            `${OLD}`,
            "answer",
            "big",
            { size: mix(large.note.size, result.size, flight), strength: shows },
          ),
        ]
      : [];
  const answerLine: Line<Tone> = {
    key: "repaired line",
    points: [
      [resultAt[0], result.y + 0.42 * result.size],
      [resultAt[0], cardTop - 1],
    ],
    width: LINE,
    tone: "text",
    strength: smooth(within(repair, 0.85, 1)) * big,
  };

  const four = square > 0 ? drawSquare(form, shot, isBack ? power : 0) : { ...NOTHING, lines: [] };
  // The names go when the four disks come. The name of the memory also goes when something else is in its place.
  const named = square > 0 && !isBack ? 1 - smooth(within(square, 0, 0.3)) : big;
  const taken = isOff ? Math.max(shot.pasts.old, repair) : 0;
  const passing = form.names.inWay && isOnWay(shot.note) ? shot.note : 0;
  const passes = smooth(Math.min(within(passing, 0.1, 0.35), 1 - within(passing, 0.7, 0.95)));

  const powerButton = button(
    "power",
    form.power.at,
    form.power.size,
    powerWords(pressed),
    form.power.words,
    smooth(within(shot.free, 0.5, 1)),
  );

  return drawingOf({
    surfaces: visible([
      room("memory", memory, large.size, on * big),
      ...memoryPiece.surfaces,
      room("disk", diskAt, large.size, big),
      ...diskPiece.surfaces,
      ...four.surfaces,
      ...powerButton.surfaces,
    ]),
    lines: visible([...stories.map(({ line }) => line), answerLine, ...four.lines]),
    labels: visible([
      centered("memory name", form.names.memory, "Memory", blend("muted", "text", on), "name", {
        anchor: "start",
        size: form.names.size,
        strength: named * (1 - smooth(within(taken, 0, 0.5))),
      }),
      centered("disk name", form.names.disk, "Disk", "text", "name", {
        anchor: "start",
        size: form.names.size,
        strength: named * (1 - passes),
      }),
      ...memoryPiece.labels,
      ...diskPiece.labels,
      ...stories.map(({ label }) => label),
      ...four.labels,
      ...powerButton.labels,
      ...NOTE_IDS.map((id) =>
        typeset<Tone>(
          `note ${id}`,
          square > 0 ? form.notes.low : form.notes.at,
          NOTES[id],
          "text",
          "note",
          { anchor: "start", size: form.notes.size, strength: afterOther(shot.notes[id]) },
        ),
      ),
    ]),
    areas: areasOf(form, shot, inMemory, pressed),
    moving: {
      plates: [],
      surfaces: visible(flying.surfaces),
      lines: [],
      labels: visible([...flying.labels, ...answer]),
    },
  });
}

/** A room on its way to its small form. First its parts go up and down, and then to the side, so they do not meet. */
function between(a: RoomForm, b: RoomForm, across: number, down: number): RoomForm {
  const place = (from: Place, to: Place): Place => [
    mix(from[0], to[0], across),
    mix(from[1], to[1], down),
  ];
  return {
    size: place(a.size, b.size),
    note: mixAll(a.note, b.note, across),
    noteAt: place(a.noteAt, b.noteAt),
    page: mixAll(a.page, b.page, down),
    pageAt: place(a.pageAt, b.pageAt),
  };
}

/** The four disks that a crash can leave. They come out of the one large disk. */
function drawSquare(form: Form, shot: Shot, leaves: number) {
  const progress = leaves > 0 ? 1 : shot.square;
  const across = smoother(within(progress, 0.35, 0.9));
  const down = smoother(within(progress, 0, 0.55));
  const stays = 1 - smooth(within(leaves, 0, 0.5));
  const shape = between(form.room, form.small, across, down);
  const rooms = DISKS.map((sent, i) => {
    const corner = form.corners[i] ?? form.disk;
    const at: Place = [mix(form.disk[0], corner[0], across), mix(form.disk[1], corner[1], across)];
    // The large disk looks like one of the four. The others show when they are beside it.
    const strength = stays * (i === NOTE_DISK ? 1 : smooth(within(progress, 0.75, 1)));
    return together([
      { surfaces: [room(`disk ${i}`, at, shape.size, strength)], labels: [] },
      smallDisk(`disk ${i}`, at, shape, form.noNote.small, sent, {
        light: shot.disks[i] ?? 0,
        strength,
      }),
    ]);
  });

  const { size } = form.small;
  const [half, high] = [size[0] / 2, size[1] / 2];
  const [first, bad, noted, last] = form.corners;
  const { around } = form.ways;
  /** A way from a disk to the one beside it. `side` is -1 over the disks, and 1 below them. */
  const sideways = ([x, y]: Place, [toX]: Place, side: -1 | 1): readonly Place[] => {
    const [edge, far] = [y + side * (high + 1), y + side * (high + around)];
    return around === 0
      ? [
          [x + half + 1.2, y],
          [toX - half - 1.2, y],
        ]
      : [
          [x, edge],
          [x, far],
          [toX, far],
          [toX, edge],
        ];
  };
  const downward = ([x, y]: Place, [, toY]: Place): readonly Place[] => [
    [x, y + high + 1.2],
    [x, toY - high - 1.2],
  ];
  // The way of the note is quiet before it becomes the answer. So it never goes over the normal color.
  const tones: Record<"page" | "note", Paint<Tone>> = {
    page: blend("text", "muted", shot.quiet.page),
    note: blend(shot.answer > 0 ? "answer" : "text", "muted", shot.quiet.note),
  };
  const ways = [
    { key: "page", points: [sideways(first, bad, -1), downward(bad, last)] },
    { key: "note", points: [downward(first, noted), sideways(noted, last, 1)] },
  ] as const;
  const said = {
    page: ["page first", "then the note"],
    note: ["note first", "then the page"],
  } as const;
  const lines: Line<Tone>[] = ways.flatMap(({ key, points }) =>
    points.map((part, i) => ({
      key: `way ${key} ${i}`,
      points: part,
      width: LINE,
      tone: tones[key],
      strength: stays * smooth(shot.ways[key]) * (1 - QUIET * shot.quiet[key]),
    })),
  );
  const labels: Text[] = ways.flatMap(({ key }) =>
    said[key].map((text, i) => {
      const place = form.ways[key][i] ?? { at: form.disk, anchor: "middle" as const };
      return centered(`way ${key} words ${i}`, place.at, text, tones[key], "note", {
        anchor: place.anchor,
        size: form.ways.size,
        strength: stays * smooth(shot.ways[key]),
      });
    }),
  );
  const all = together(rooms);
  return { surfaces: all.surfaces, labels: [...all.labels, ...labels], lines };
}

/** The places for a click: at the two questions, and at the end. */
function areasOf(
  form: Form,
  shot: Shot,
  inMemory: { readonly note: Place; readonly page: Place },
  pressed: Pressed | null,
): readonly Area[] {
  const { note, page } = form.room;
  const noteSize = [note.width, note.height] as const;
  const pageSize = [page.width, page.height] as const;
  if (shot.asksFirst === 1) {
    return [
      areaAt(inMemory.note, noteSize, "round", {
        key: "first note",
        label: "The note must go first",
        set: { first: 2 },
      }),
      areaAt(inMemory.page, pageSize, "box", {
        key: "first page",
        label: "The page must go first",
        set: { first: 1 },
      }),
    ];
  }
  if (shot.asksDisk === 1) {
    return form.corners.map((at, i) =>
      areaAt(at, form.small.size, "box", {
        key: `pick ${i}`,
        label: `Nobody can repair this disk: ${DISK_NAMES[i]}`,
        set: { disk: i + 1 },
      }),
    );
  }
  if (pressed === null) {
    return [];
  }
  const { note: noteDown, page: pageDown, cut } = pressed;
  const send = cut
    ? []
    : [
        areaAt(inMemory.note, noteSize, "round", {
          key: "send note",
          label: "Send the note to the disk",
          set: { sendNote: 1 },
        }),
        areaAt(inMemory.page, pageSize, "box", {
          key: "send page",
          label: "Send the page to the disk",
          set: { sendPage: 1 },
        }),
      ];
  // The button is first in the list, so it keeps its place when the two others go. After
  // a cut, a second press gives back all that the person did: the lost memory does not come back.
  return [
    areaAt(form.power.at, form.power.size, "round", {
      key: "cut",
      label: powerWords(pressed),
      pressed: cut,
      set: cut ? { cut: 1, sendNote: noteDown ? 1 : 0, sendPage: pageDown ? 1 : 0 } : { cut: 1 },
    }),
    ...send,
  ];
}
