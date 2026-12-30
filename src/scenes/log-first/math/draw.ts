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
const PAGE_NAME = "page";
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
const QUIET = 0.6;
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

/** A disk with its page and its note. The four disks of the square and the large disk have the same parts. */
function disk(
  key: string,
  at: Place,
  form: RoomForm,
  { page, note }: Sent,
  look: { readonly page: Look; readonly note: Look; readonly hole: number },
): Piece {
  const noteAt = plus(at, form.noteAt);
  return together([
    emptyLine(`${key} no note`, noteAt, form.note, look.hole),
    note
      ? logLine(`${key} note`, noteAt, form.note, NOTE_WORDS, look.note)
      : { surfaces: [], labels: [] },
    pageCard(
      `${key} page`,
      plus(at, form.pageAt),
      form.page,
      PAGE_NAME,
      page ? NEW : OLD,
      look.page,
    ),
  ]);
}

export function draw(form: Form, shot: Shot, pressed: Pressed | null): Drawing<Tone> {
  const { room: large, memory, disk: diskAt } = form;
  const inMemory = { note: plus(memory, large.noteAt), page: plus(memory, large.pageAt) };
  const onDisk = { note: plus(diskAt, large.noteAt), page: plus(diskAt, large.pageAt) };
  const { power, light, square } = shot;
  const words = smooth(power);
  const big = square > 0 ? 0 : 1;

  // The memory: a copy of the page comes up, its price changes, and the note comes.
  const lifted = smoother(shot.lifted);
  const lift: Look = { light: light.memoryPage, strength: words * big };
  const price = { from: OLD, to: NEW, k: shot.edited };
  const memoryNote: Look = { light: light.memoryNote, strength: words * big * smooth(shot.noted) };
  const memoryPieces = [
    shot.lifted >= 1
      ? pageCard("memory page", inMemory.page, large.page, PAGE_NAME, price, lift)
      : null,
    logLine("memory note", inMemory.note, large.note, NOTE_WORDS, memoryNote),
  ].filter((piece) => piece !== null);

  // The disk. Before the copy arrives, the old page is there.
  const repairing = shot.page >= 1 && shot.repair > 0;
  const diskPrice = repairing
    ? { from: NEW, to: OLD, k: within(shot.repair, 0.5, 1) }
    : shot.page >= 1
      ? NEW
      : OLD;
  const diskPage: Look = { light: light.diskPage, strength: big };
  const diskNote: Look = { light: light.diskNote, strength: big };
  const diskPieces = [
    emptyLine("disk no note", onDisk.note, large.note, big),
    shot.note >= 1 ? logLine("disk note", onDisk.note, large.note, NOTE_WORDS, diskNote) : null,
    pageCard("disk page", onDisk.page, large.page, PAGE_NAME, diskPrice, diskPage),
  ].filter((piece) => piece !== null);

  // The parts on their way go over the other parts.
  const way = (k: number, from: Place, to: Place): Place => [
    mix(from[0], to[0], smoother(k)),
    mix(from[1], to[1], smoother(k)),
  ];
  const onWay = (k: number): boolean => k > 0 && k < 1;
  const flying = [
    onWay(shot.lifted)
      ? pageCard(
          "copy up",
          way(shot.lifted, onDisk.page, inMemory.page),
          large.page,
          PAGE_NAME,
          OLD,
          { light: 1, strength: smooth(within(lifted, 0, 0.2)) },
        )
      : null,
    onWay(shot.page)
      ? pageCard(
          "copy down",
          way(shot.page, inMemory.page, onDisk.page),
          large.page,
          PAGE_NAME,
          NEW,
          { light: 1, strength: 1 },
        )
      : null,
    onWay(shot.note)
      ? logLine("note down", way(shot.note, inMemory.note, onDisk.note), large.note, NOTE_WORDS, {
          light: 1,
          strength: 1,
        })
      : null,
  ].filter((piece) => piece !== null);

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

  // The price comes back from the note. If the page did not go down, the page still has it.
  const flight = smoother(within(shot.repair, 0, 0.8));
  const resultAt: Place = [onDisk.page[0], result.y];
  const from =
    shot.page > 0
      ? oldPriceAt(onDisk.note, large.note)
      : plus(onDisk.page, [0, large.page.numberDown]);
  const answer: Text[] =
    shot.repair > 0
      ? [
          centered(
            "repaired price",
            onArc(from, resultAt, shot.page > 0 ? 8 : 0, flight),
            `${OLD}`,
            "answer",
            "big",
            {
              size: mix(
                shot.page > 0 ? large.note.size : large.page.numberSize,
                result.size,
                flight,
              ),
              strength: smooth(within(shot.repair, 0, 0.15)) * big,
            },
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
    strength: smooth(within(shot.repair, 0.85, 1)) * big,
  };

  const four = square > 0 ? drawSquare(form, shot) : { surfaces: [], labels: [], lines: [] };
  const memoryPiece = together(memoryPieces);
  const diskPiece = together(diskPieces);
  const flyingPiece = together(flying);

  const powerButton =
    pressed === null
      ? { surfaces: [], labels: [] }
      : button(
          "power",
          form.power.at,
          form.power.size,
          pressed.cut ? "Power on again" : "Cut the power",
          form.power.words,
          1,
        );

  return drawingOf({
    surfaces: visible([
      room("memory", memory, large.size, words * big),
      ...memoryPiece.surfaces,
      room("disk", diskAt, large.size, big),
      ...diskPiece.surfaces,
      ...four.surfaces,
      ...powerButton.surfaces,
    ]),
    lines: visible([...stories.map(({ line }) => line), answerLine, ...four.lines]),
    labels: visible([
      centered("memory name", form.names.memory, "Memory", blend("muted", "text", words), "name", {
        anchor: "start",
        size: form.names.size,
        strength: 1 - smooth(within(square, 0, 0.3)),
      }),
      centered("disk name", form.names.disk, "Disk", "text", "name", {
        anchor: "start",
        size: form.names.size,
        strength: 1 - smooth(within(square, 0, 0.3)),
      }),
      ...memoryPiece.labels,
      ...diskPiece.labels,
      ...stories.map(({ label }) => label),
      ...four.labels,
      ...powerButton.labels,
      ...NOTE_IDS.map((id) =>
        typeset<Tone>(`note ${id}`, form.notes.at, NOTES[id], "text", "note", {
          anchor: "start",
          size: form.notes.size,
          strength: afterOther(shot.notes[id]),
        }),
      ),
    ]),
    areas: areasOf(form, shot, inMemory, pressed),
    moving: {
      plates: [],
      surfaces: visible(flyingPiece.surfaces),
      lines: [],
      labels: visible([...flyingPiece.labels, ...answer]),
    },
  });
}

/** The four disks that a crash can leave. They come out of the one large disk. */
function drawSquare(form: Form, shot: Shot) {
  const k = smoother(within(shot.square, 0.15, 1));
  const rooms = DISKS.map((sent, i) => {
    const corner = form.corners[i] ?? form.disk;
    const at: Place = [mix(form.disk[0], corner[0], k), mix(form.disk[1], corner[1], k)];
    const shape = mixAll(form.room, form.small, k);
    // The large disk looks like one of the four. The others show when they are beside it.
    const strength = i === NOTE_DISK ? 1 : smooth(within(k, 0.72, 1));
    const light = shot.disks[i] ?? 0;
    const look: Look = { light, strength };
    return together([
      { surfaces: [room(`disk ${i}`, at, shape.size, strength)], labels: [] },
      disk(`disk ${i}`, at, shape, sent, {
        page: look,
        note: look,
        hole: sent.note ? 0 : strength,
      }),
    ]);
  });

  const { size } = form.small;
  const [half, high] = [size[0] / 2, size[1] / 2];
  const [first, bad, noted, last] = form.corners;
  const across = ([x, y]: Place, [toX]: Place): readonly Place[] => [
    [x + half + 1.2, y],
    [toX - half - 1.2, y],
  ];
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
    { key: "page", points: [across(first, bad), downward(bad, last)] },
    { key: "note", points: [downward(first, noted), across(noted, last)] },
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
      strength: smooth(shot.ways[key]) * (1 - QUIET * shot.quiet[key]),
    })),
  );
  const labels: Text[] = ways.flatMap(({ key }) =>
    said[key].map((text, i) => {
      const place = form.ways[key][i] ?? { at: form.disk, anchor: "middle" as const };
      return centered(`way ${key} words ${i}`, place.at, text, tones[key], "note", {
        anchor: place.anchor,
        size: form.ways.size,
        strength: smooth(shot.ways[key]),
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
  const send = pressed.cut
    ? []
    : [
        areaAt(inMemory.note, noteSize, "round", {
          key: "send note",
          label: "Send the note to the disk",
          pressed: pressed.note,
          set: { sendNote: 1 },
        }),
        areaAt(inMemory.page, pageSize, "box", {
          key: "send page",
          label: "Send the page to the disk",
          pressed: pressed.page,
          set: { sendPage: 1 },
        }),
      ];
  // The power is first in the list, so it keeps its place when the two others go.
  return [
    areaAt(form.power.at, form.power.size, "round", {
      key: "cut",
      label: "Cut the power",
      pressed: pressed.cut,
      set: { cut: 1 },
    }),
    ...send,
  ];
}
