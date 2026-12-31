/** The picture of a moment, in one of the two forms. */
import {
  type Area,
  type Drawing,
  edgesOf,
  inkOn,
  type Label,
  type Line,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther, forAll } from "../../../math/film";
import { mix, smooth, within } from "../../../math/motion";
import { cutOut } from "../../../math/outline";
import {
  areaOf,
  inMiddle,
  type NoteForm,
  noteLines,
  piece,
  pillsOf,
  wordsOfWork,
} from "../../../math/parts";
import { NOTE_IDS, NOTES, type Shot } from "./film";
import { type Form, xOf, yOf } from "./form";
import {
  JOBS,
  type Job,
  LARGEST_SHARE,
  OWN_END,
  PAUSE,
  type PerJob,
  type Run,
  stepOf,
  type Turn,
  WHOLE,
} from "./run";
import type { Tone } from "./tones";

export interface Moment {
  readonly shot: Shot;
  readonly run: Run;
  readonly shares: PerJob;
  /** The time now, in minutes. No later turn shows. */
  readonly now: number;
  /** True: the game makes its pause in this run. */
  readonly pause: boolean;
}

export const NAMES: Readonly<Record<Job, string>> = {
  game: "Game",
  video: "Video",
  backup: "Backup",
};
/** The answers to the question. */
export const ANSWERS = ["The game", "The backup"] as const;
const NEXT = "Next minute";
const AGAIN = "Start again";

/** The numbers of the count below the rows. The rows go up to 12 first, and then up to 30. */
const TICKS = [0, 3, 6, 9, 12, 18, 24, 30] as const;
const NEAR = 12;
const FAR = 30;
/** Between a mark and the word after it. */
const BESIDE = 1.6;

/** The way to the right: how far the rows go now. */
const reachOf = ({ far }: Shot): number => mix(NEAR, FAR, far);

/** A turn as it is drawn: before the counts have their weights, each minute counts the same. */
interface Piece extends Turn {
  readonly k: number;
  /** The count that the piece has now. A piece that grows is not at its end yet. */
  readonly until: number;
}

/** The turns of a job until now. */
function piecesOf({ shot, run, shares, now }: Moment, job: Job): readonly Piece[] {
  const step = stepOf(shares[job]);
  const scale = mix(WHOLE, step, shot.weighted) / step;
  return run.turns
    .filter((turn) => turn.job === job && turn.minute < now)
    .map((turn, k) => {
      const [from, to] = [turn.from * scale, turn.to * scale];
      return { ...turn, k, from, to, until: mix(from, to, within(now - turn.minute, 0, 1)) };
    });
}

/** The place of a job: the end of its last piece. After the pause, the game can move up from there. */
function countOf({ shot, run, now, pause }: Moment, job: Job, pieces: readonly Piece[]): number {
  const last = pieces.at(-1)?.until ?? 0;
  const isBack = pause && job === PAUSE.job && now === PAUSE.to;
  return isBack ? mix(last, run.counts[PAUSE.to]?.[job] ?? last, shot.up) : last;
}

interface Parts {
  readonly surfaces: readonly Surface<Tone>[];
  readonly labels: readonly Label<Tone>[];
}

/** One row: the place for the count, a piece for each minute on the CPU, and the mark at the count. */
function rowOf(form: Form, moment: Moment, job: Job): Parts {
  const { shot, run, shares, now, pause } = moment;
  const seen = shot.seen[job];
  const reach = reachOf(shot);
  const x = (count: number): number => xOf(form, reach, count);
  const y = yOf(form, job);
  const { thickness, radius, wordSize, between } = form;
  const pieces = piecesOf(moment, job);
  const count = countOf(moment, job, pieces);
  const counted = String(stepOf(shares[job]));

  const drawn = pieces.map((own) => {
    const whole = piece(x(own.from), x(own.to) - between, y, thickness, radius);
    const end = Math.min(x(own.to) - between, x(own.until));
    const passed = now - own.minute;
    // The piece is bright while it grows.
    const light = smooth(within(passed, 0, 0.15)) * (1 - smooth(within(passed, 0.75, 1)));
    const words = (key: string, text: string, strength: number): readonly Label<Tone>[] =>
      wordsOfWork<Tone>(`${key} ${job} ${own.k}`, text, [x(own.from), end], y, wordSize, {
        inside: inkOn(light),
        beside: null,
      }).map((label) => ({ ...label, strength: label.strength * seen * strength }));
    return {
      surface: {
        key: `turn ${job} ${own.k}`,
        outline: cutOut(whole, x(own.from), end),
        whole,
        tone: "work",
        light,
        strength: seen,
      } satisfies Surface<Tone>,
      labels: [
        ...words("minute", "1 min", afterOther(1 - shot.weighted)),
        ...words("number", counted, afterOther(shot.weighted)),
      ],
    };
  });

  const [width, out] = form.mark;
  const isGame = pause && job === PAUSE.job;
  const mark: Surface<Tone> = {
    key: `mark ${job}`,
    outline: piece(
      x(count) - width / 2,
      x(count) + width / 2,
      y,
      thickness + 2 * out,
      Math.min(width / 2, radius),
    ),
    tone: "work",
    light: isGame ? 1 - shot.asleep : 1,
    strength: seen * shot.counted,
  };

  /** Quiet or clear words in the empty part of the row, from their left end or in their middle. */
  const says = (
    key: string,
    at: number,
    words: string,
    tone: Tone,
    strength: number,
    anchor: "start" | "middle",
  ): Label<Tone> =>
    inMiddle<Tone>(`${key} ${job}`, [at, y], words, tone, wordSize, {
      anchor,
      strength: seen * strength,
    });
  const afterMark = x(count) + width / 2 + BESIDE;
  const next = run.turns[Math.round(now)]?.job;
  const { from: start, to: back } = PAUSE;
  const others = Math.min(
    ...JOBS.filter((other) => other !== PAUSE.job).map((other) => run.counts[back]?.[other] ?? 0),
  );
  const own = run.counts[start]?.[job] ?? 0;
  const middle = (x(own) + x(others)) / 2;
  return {
    surfaces: [
      {
        key: `row ${job}`,
        outline: piece(...form.ends, y, thickness, radius),
        tone: "empty",
        light: 0,
        strength: 1,
      },
      ...drawn.map(({ surface }) => surface),
      mark,
    ],
    labels: [
      ...drawn.flatMap(({ labels }) => labels),
      ...(next === job ? [says("next", afterMark, "next", "text", shot.next, "start")] : []),
      ...(isGame
        ? [
            says(
              "pause",
              afterMark,
              "pause",
              "muted",
              // The word needs the empty place after the mark.
              afterOther(shot.asleep) * afterOther(shot.far),
              "start",
            ),
            says(
              "behind",
              middle,
              `${others - own} behind`,
              "text",
              // The words need the empty place.
              afterOther(shot.behind) * (1 - smooth(within(count - own, 0, 1))),
              "middle",
            ),
            says("skipped", middle, "pause", "muted", afterOther(shot.up), "middle"),
          ]
        : []),
    ],
  };
}

interface Head {
  readonly name: Label<Tone>;
  readonly share: Label<Tone>;
  readonly time: Label<Tone>;
}

/** The name and the share at the left, and the CPU time at the right. */
function headOf(form: Form, { shot, run, shares, now }: Moment, job: Job): Head {
  const y = yOf(form, job);
  const { half, nameSize, nameDown, inOneLine } = form;
  const minutes = run.turns.filter((turn) => turn.job === job && turn.minute + 1 <= now).length;
  const name = inMiddle<Tone>(`name ${job}`, [-half, y + nameDown], NAMES[job], "text", nameSize, {
    anchor: "start",
  });
  return {
    name,
    share: typeset<Tone>(
      `share ${job}`,
      [inOneLine ? edgesOf(name)[1] + form.nameRoom + 1.4 : -half, y + form.shareDown],
      `share ${shares[job]}`,
      "muted",
      "note",
      { size: form.smallSize, anchor: "start", strength: shot.shares },
    ),
    time: inMiddle<Tone>(
      `time ${job}`,
      [form.times, inOneLine ? y + nameDown : y],
      `${minutes} min`,
      { from: "text", to: "answer", k: shot.exact },
      nameSize,
      { anchor: inOneLine ? "end" : "middle", strength: shot.seen[job] * shot.counted },
    ),
  };
}

/** The words "CPU time": above the column of the times, or beside the place of the first one. */
function timesOf(form: Form, { shot }: Moment): Label<Tone> {
  const [x, y, anchor] = form.inOneLine
    ? ([form.times - form.timeRoom, form.top + form.shareDown, "end"] as const)
    : ([form.times, form.top - form.thickness / 2 - 3.4, "middle"] as const);
  return typeset<Tone>("times", [x, y], "CPU time", "muted", "note", {
    size: form.smallSize,
    anchor,
    strength: shot.counted,
  });
}

/** The numbers of the count, below the rows. */
function ticksOf(form: Form, shot: Shot): readonly Label<Tone>[] {
  const reach = reachOf(shot);
  const shown = afterOther(shot.weighted);
  const more = { size: form.smallSize, strength: shown };
  return [
    typeset<Tone>("count", [-form.half, form.ticks + form.countDown], "Count", "muted", "note", {
      ...more,
      anchor: "start",
    }),
    ...TICKS.map((tick) => {
      // A new number comes when the row has reached it.
      const comes = smooth(within(reach, Math.min(tick, FAR - 0.25), Math.min(tick + 2, FAR)));
      const stays = tick % WHOLE === 0 ? 1 : 1 - smooth(within(shot.far, 0, 0.4));
      return typeset<Tone>(
        `count ${tick}`,
        [xOf(form, reach, tick), form.ticks],
        String(tick),
        "muted",
        "note",
        { ...more, strength: shown * (tick <= NEAR ? stays : comes) },
      );
    }),
  ];
}

/** A line between two equal numbers: from the count of the others up to the row of the game. */
function lineOf(form: Form, { shot, run }: Moment): Line<Tone> {
  const x = xOf(form, reachOf(shot), run.counts[PAUSE.to]?.video ?? 0);
  const [, out] = form.mark;
  const edge = form.thickness / 2 + out;
  return {
    key: "level",
    points: [
      [x, yOf(form, "game") - edge],
      [x, yOf(form, "video") - edge],
    ],
    width: 0.45,
    tone: "text",
    // It goes when the game arrives there.
    strength: shot.line * (1 - smooth(within(shot.up, 0.8, 1))),
  };
}

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const { shot, shares, now } = moment;
  const rows = JOBS.map((job) => rowOf(form, moment, job));
  const heads = forAll(JOBS, (job) => headOf(form, moment, job));

  const inPills = { on: "dark", off: "text" } as const;
  const free = afterOther(shot.free);
  const answers = pillsOf<Tone>(form.pills, "who", ANSWERS, afterOther(shot.who), inPills);
  const buttons = pillsOf<Tone>(
    form.pills,
    "button",
    [now === OWN_END ? AGAIN : NEXT],
    free,
    inPills,
  );
  // In the last step, each name is a button for the share.
  const names = JOBS.map((job) => {
    const share = (shares[job] % LARGEST_SHARE) + 1;
    return {
      key: `name ${job}`,
      label: `${NAMES[job]}: share ${share}`,
      outline: piece(
        -form.half - form.nameRoom,
        edgesOf(heads[job].name)[1] + form.nameRoom,
        yOf(form, job) + form.nameDown,
        form.namePill,
        form.namePill / 2,
      ),
      set: { [job]: share },
    };
  });
  const [side, height] = form.beside;
  const besidePills: NoteForm = { half: -side, note: { ...form.note, y: height } };

  return {
    boxes: [],
    surfaces: visible([
      ...rows.flatMap(({ surfaces }) => surfaces),
      ...[
        ...names.map(({ key, outline }) => ({ key, outline, strength: free })),
        ...answers,
        ...buttons,
      ].map(
        ({ key, outline, strength }): Surface<Tone> => ({
          key,
          outline,
          tone: "button",
          light: 1,
          strength,
        }),
      ),
    ]),
    lines: visible([lineOf(form, moment)]),
    dots: [],
    labels: visible([
      timesOf(form, moment),
      ...JOBS.flatMap((job) => [heads[job].name, heads[job].share, heads[job].time]),
      ...rows.flatMap(({ labels }) => labels),
      ...ticksOf(form, shot),
      ...[...answers, ...buttons].map(({ text }) => text),
      ...NOTE_IDS.flatMap((id) =>
        noteLines<Tone>(
          `note ${id}`,
          id === "own" ? besidePills : form,
          NOTES[id],
          "text",
          afterOther(shot.notes[id]),
        ),
      ),
    ]),
    areas: [
      ...(shot.who === 1 ? answers.map((pill) => areaOf(pill, { who: pill.i + 1 })) : []),
      ...(shot.free === 1
        ? [
            ...names.map(
              ({ key, label, outline, set }): Area => ({
                key,
                corners: outline,
                label,
                tabStop: true,
                set,
              }),
            ),
            ...buttons.map((pill) => areaOf(pill, { minute: now === OWN_END ? 0 : now + 1 })),
          ]
        : []),
    ],
  };
}
