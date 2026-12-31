/** The picture of a moment, in one of the two forms. */
import { boxAt, cornersOf } from "../../../math/cards";
import {
  type Area,
  between,
  type Dot,
  type Drawing,
  edgesOf,
  inkOn,
  type Label,
  type Line,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { mix, mixAll, smooth, staggered, within } from "../../../math/motion";
import { HALF, inMiddle, noteLines } from "../../../math/parts";
import {
  ALL_VALUES,
  type Column,
  functionsOf,
  kindOf,
  type Picks,
  pairsOf,
  SETTINGS,
  STATEMENTS,
  SUMS,
} from "./columns";
import { NOTE_IDS, NOTES, type PickId, PLACES, type Shot } from "./film";
import type { Form, SmallForm } from "./form";
import type { Tone } from "./tones";

export interface Moment {
  readonly shot: Shot;
  /** The picks of the person in the last step. */
  readonly own: Picks;
}

interface Parts {
  readonly surfaces: readonly Surface<Tone>[];
  readonly lines?: readonly Line<Tone>[];
  readonly dots?: readonly Dot<Tone>[];
  readonly labels?: readonly Label<Tone>[];
}

const ROUND = 0.2;
/** The radius of the corner of a line, and the parts of this corner. */
const TURN = 2;
const TURN_PARTS = 6;

/** What the picture shows of the shot. In the last step, the picks of the person decide it. */
function nowOf({ shot, own }: Moment): Shot {
  if (shot.free < 1) {
    return shot;
  }
  const isPair = kindOf(own) === "pair" ? 1 : 0;
  const picks = Object.keys(shot.picks).map((id) => {
    const isPicked = SETTINGS.some(({ name, values }, i) => {
      const value = values[own[i] ?? -1];
      return value !== undefined && id === `${name} ${value}`;
    });
    return [id, isPicked ? 1 : 0] as const;
  });
  return {
    ...shot,
    picks: Object.fromEntries(picks),
    plus: isPair,
    pairs: isPair,
    functions: 1 - isPair,
  };
}

/** The first part of a way with corners. `part` 1 is all of it. */
function partOf(points: readonly Place[], part: number): readonly Place[] {
  const lengths = points
    .slice(1)
    .map(([x, y], i) => Math.hypot(x - (points[i]?.[0] ?? x), y - (points[i]?.[1] ?? y)));
  let left = part * lengths.reduce((sum, length) => sum + length, 0);
  const seen: Place[] = points.slice(0, 1);
  for (const [i, length] of lengths.entries()) {
    const [from, to] = [points[i], points[i + 1]];
    if (left <= 0 || from === undefined || to === undefined) {
      break;
    }
    seen.push(between(from, to, Math.min(1, left / length)));
    left -= length;
  }
  return seen;
}

/** From a name down beside its column, and then to the side of a value. */
function wayTo([x, top]: Place, [end, y]: Place): readonly Place[] {
  const corner = Array.from({ length: TURN_PARTS + 1 }, (_, i): Place => {
    const angle = (Math.PI / 2) * (i / TURN_PARTS);
    return [x + TURN * (1 - Math.cos(angle)), y - TURN + TURN * Math.sin(angle)];
  });
  return [[x, top], ...corner, [end, y]];
}

/** The left side of a column, and the left side of its values. */
function sidesOf({ columns, name, gutter }: Form, place: number) {
  const left = (columns[place] ?? 0) - name.size[0] / 2;
  return { left, inner: left + gutter, width: name.size[0] - gutter };
}

interface ValueState {
  readonly key: string;
  readonly word: string;
  readonly column: number;
  readonly y: number;
  readonly height: number;
  readonly size: number;
  readonly light: number;
  readonly strength: number;
}
/** A value as a tile, and the line to it if it is picked. */
function drawValue(form: Form, state: ValueState): Required<Parts> {
  const { key, word, column, y, height, size, light, strength } = state;
  const { left, inner, width } = sidesOf(form, column);
  const bottom = form.name.y + form.name.size[1] / 2;
  return {
    surfaces: [
      boxAt<Tone>(key, [inner, y - height / 2], [width, height], ROUND * height, "value", {
        light,
        strength,
      }),
    ],
    lines:
      light === 0
        ? []
        : [
            {
              key: `line ${key}`,
              points: partOf(wayTo([left + form.line.in, bottom], [inner, y]), light),
              width: form.line.width,
              tone: "name",
              strength: strength * smooth(within(light, 0, 0.3)),
            },
          ],
    dots: [],
    labels: [
      inMiddle<Tone>(`${key} word`, [inner + width / 2, y], word, inkOn(light), size, { strength }),
    ],
  };
}

/** The columns of the settings, with one type for all or with their own values. */
function drawSettings(form: Form, shot: Shot): readonly Required<Parts>[] {
  const world = afterOther(1 - shot.statements);
  const { own, common } = form;
  // The wrong values go first. Then the others come nearer to each other.
  const moved = smooth(within(shot.common, 0, 0.5));
  const stays = smooth(within(shot.common, 0.5, 1));
  return SETTINGS.flatMap(({ name, values }, column) =>
    ALL_VALUES.map((word, i) => {
      const at = (values as readonly string[]).indexOf(word);
      const form = mixAll(own, common, at < 0 ? 1 : moved);
      return {
        key: `${name} ${word}`,
        word,
        column,
        y:
          at < 0
            ? form.y + i * form.step
            : mix(own.y + at * own.step, common.y + i * common.step, moved),
        height: form.height,
        size: form.word,
        light: shot.picks[`${name} ${word}` satisfies PickId] ?? 0,
        strength: world * shot.values * (at < 0 ? stays : 1),
      };
    }),
  )
    .filter(({ strength }) => strength > 0)
    .map((state) => drawValue(form, state));
}

/** The statements with their proofs. A statement without a proof has an empty place. */
function drawStatements(form: Form, shot: Shot): readonly Parts[] {
  const { statements, proofs, sums, sumProofs } = shot;
  const world = afterOther(statements);
  const first = world * afterOther(1 - sums);
  return [
    ...drawProofs(form, STATEMENTS, first, [proofs.first, 0, proofs.last]),
    ...drawProofs(form, SUMS, world * afterOther(sums), [sumProofs, sumProofs, sumProofs]),
  ];
}

function drawProofs(
  form: Form,
  statements: readonly Column[],
  world: number,
  lights: readonly number[],
): readonly Parts[] {
  const { y, height } = form.own;
  const size = Math.min(form.own.word, form.name.statement + 0.6);
  return statements.flatMap(({ name, values }, column): readonly Parts[] => {
    const [word] = values;
    if (word === undefined) {
      const { inner, width } = sidesOf(form, column);
      return [
        {
          surfaces: [
            boxAt<Tone>(
              `${name} empty`,
              [inner, y - height / 2],
              [width, height],
              ROUND * height,
              "empty",
              {
                strength: world,
              },
            ),
          ],
          labels: [
            inMiddle<Tone>(
              `${name} no proof`,
              [inner + width / 2, y],
              "no proof",
              "muted",
              0.8 * size,
              {
                strength: world,
              },
            ),
          ],
        },
      ];
    }
    const light = lights[column] ?? 0;
    return [
      drawValue(form, {
        key: `${name} proof`,
        word,
        column,
        y,
        height,
        size,
        light,
        strength: world,
      }),
    ];
  });
}

/** The names above the columns: the settings, and later the statements. */
function drawNames(form: Form, { names, statements, sums }: Shot): Parts {
  const { y, size, word, statement, sum } = form.name;
  return {
    surfaces: PLACES.map((place) =>
      boxAt<Tone>(
        `name ${place}`,
        [sidesOf(form, place).left, y - size[1] / 2],
        size,
        ROUND * size[1],
        "name",
        { light: names[place] },
      ),
    ),
    labels: PLACES.flatMap((place) => {
      const at: Place = [form.columns[place], y];
      const ink = inkOn(names[place]);
      return [
        inMiddle<Tone>(`name ${place} setting`, at, SETTINGS[place].name, ink, word, {
          strength: afterOther(1 - statements),
        }),
        inMiddle<Tone>(
          `name ${place} statement`,
          at,
          STATEMENTS[place]?.name ?? "",
          ink,
          statement,
          {
            strength: afterOther(statements) * afterOther(1 - sums),
          },
        ),
        inMiddle<Tone>(`name ${place} sum`, at, SUMS[place]?.name ?? "", ink, sum, {
          strength: afterOther(statements) * afterOther(sums),
        }),
      ];
    }),
  };
}

/** The sizes of the columns with their signs, and the result. */
function drawCount(form: Form, { statements, sizes, plus, result }: Shot): Parts {
  const { y, size, equal, result: at, large, word } = form.count;
  const signs = [
    { sign: "×", strength: afterOther(1 - plus) },
    { sign: "+", strength: afterOther(plus) },
  ];
  const worlds: readonly (readonly [
    string,
    readonly Column[],
    number,
    readonly [string, string],
  ])[] = [
    ["settings", SETTINGS, afterOther(1 - statements), ["functions", "pairs"]],
    ["statements", STATEMENTS, afterOther(statements), ["proofs", "proofs"]],
  ];
  const shows = afterOther(sizes);
  const ends = afterOther(result);
  return {
    surfaces: [],
    labels: [
      ...worlds.flatMap(([key, columns, world, words]) => [
        ...columns.map(({ values }, i) =>
          inMiddle<Tone>(
            `size ${key} ${i}`,
            [form.columns[i] ?? 0, y],
            `${values.length}`,
            "value",
            size,
            {
              strength: world * shows,
            },
          ),
        ),
        ...signs.flatMap(({ sign, strength }, i) => {
          const count = (i === 0 ? functionsOf(columns) : pairsOf(columns)).length;
          const more = { anchor: "start", strength: world * ends * strength } as const;
          const baseline = at[1] + HALF * large;
          const number = typeset<Tone>(
            `result ${key} ${sign}`,
            [at[0], baseline],
            `${count}`,
            "answer",
            "value",
            { ...more, size: large },
          );
          const place: Place =
            word.beside > 0
              ? [edgesOf(number)[1] + word.beside, baseline]
              : [-form.half, at[1] + word.below];
          return [
            number,
            typeset<Tone>(`result word ${key} ${sign}`, place, words[i] ?? "", "text", "value", {
              ...more,
              size: word.size,
            }),
          ];
        }),
      ]),
      ...signs.flatMap(({ sign, strength }) =>
        [0, 1].map((i) =>
          inMiddle<Tone>(
            `sign ${sign} ${i}`,
            [((form.columns[i] ?? 0) + (form.columns[i + 1] ?? 0)) / 2, y],
            sign,
            "muted",
            size,
            { strength: strength * shows },
          ),
        ),
      ),
      inMiddle<Tone>("equal", equal, "=", "muted", size, { strength: ends }),
    ],
  };
}

/** How well a small picture fits the picks: 1 if it has the same value in each column with a pick. */
function chosenBy({ picks }: Shot, whole: Picks): number {
  const levels = SETTINGS.map(({ name, values }, i) => {
    const all = values.map((value) => picks[`${name} ${value}`] ?? 0);
    return {
      sum: Math.min(
        1,
        all.reduce((a, b) => a + b, 0),
      ),
      same: all[whole[i] ?? -1] ?? 0,
    };
  });
  const some = 1 - levels.reduce((none, { sum }) => none * (1 - sum), 1);
  return levels.reduce((fit, { sum, same }) => fit * (1 - sum + same), some);
}

/** All functions, or all pairs, as small pictures: the three columns as dots, and the picks are bright. */
function drawSmall(
  { at, inRow, step, size, dots, radius }: SmallForm,
  key: string,
  all: readonly Picks[],
  comes: number,
  chosen: (whole: Picks) => number,
): Parts {
  const each = all.map((whole, n) => {
    const strength = smooth(staggered(comes, n, all.length, 5));
    const [left, top] = [at[0] + (n % inRow) * step[0], at[1] + Math.floor(n / inRow) * step[1]];
    const card = (name: string, tone: Tone, shown: number) =>
      boxAt<Tone>(`${key} ${n} ${name}`, [left, top], size, 0.14 * size[1], tone, {
        strength: shown,
      });
    return {
      surfaces: [
        card("card", "card", strength),
        card("chosen", "chosen", strength * chosen(whole)),
      ],
      dots: SETTINGS.flatMap(({ values }, column) =>
        values.map((_, i): Dot<Tone> => {
          const isPicked = whole[column] === i;
          return {
            key: `${key} ${n} dot ${column} ${i}`,
            at: [
              left + size[0] / 2 + (column - 1) * dots[0],
              top + size[1] / 2 + (i - 1) * dots[1],
            ],
            radius: isPicked ? radius : 0.6 * radius,
            tone: isPicked ? "value" : "dot",
            strength,
          };
        }),
      ),
    };
  });
  return {
    surfaces: each.flatMap(({ surfaces }) => surfaces),
    dots: each.flatMap((one) => one.dots),
  };
}

export function draw(whole: Form, moment: Moment): Drawing<Tone> {
  const shot = nowOf(moment);
  // Without the count, the columns are in the middle.
  const [a, b, c] = whole.columns;
  const right = whole.shift * (1 - smooth(shot.aside));
  const form: Form = { ...whole, columns: [a + right, b + right, c + right] };
  const parts: readonly Parts[] = [
    drawNames(form, shot),
    ...drawSettings(form, shot),
    ...drawStatements(form, shot),
    drawCount(form, shot),
    drawSmall(form.small, "function", functionsOf(SETTINGS), shot.functions, (picks) =>
      chosenBy(shot, picks),
    ),
    drawSmall(form.small, "pair", pairsOf(SETTINGS), shot.pairs, (picks) =>
      // A pair has one pick, so the pick of its own column decides.
      SETTINGS.reduce(
        (level, { name, values }, i) =>
          Math.max(level, shot.picks[`${name} ${values[picks[i] ?? -1]}`] ?? 0),
        0,
      ),
    ),
  ];
  return {
    boxes: [],
    surfaces: visible(parts.flatMap(({ surfaces }) => surfaces)),
    lines: visible(parts.flatMap(({ lines = [] }) => lines)),
    dots: visible(parts.flatMap(({ dots = [] }) => dots)),
    labels: visible([
      ...parts.flatMap(({ labels = [] }) => labels),
      ...NOTE_IDS.flatMap((id) =>
        noteLines<Tone>(`note ${id}`, form, NOTES[id], "text", afterOther(shot.notes[id])),
      ),
    ]),
    areas: shot.free === 1 ? areasOf(form, moment.own) : [],
  };
}

/** A click on a value picks it, or removes it if it is picked. */
function areasOf(form: Form, own: Picks): readonly Area[] {
  const { y, step, height } = form.own;
  return SETTINGS.flatMap(({ name, values }, column) => {
    const { left } = sidesOf(form, column);
    return values.map((value, i): Area => {
      const isPicked = own[column] === i;
      return {
        key: `${name} ${value}`,
        corners: cornersOf([left, y + i * step - height / 2], [form.name.size[0], height]),
        label: isPicked ? `${name} is ${value}. Remove it` : `Pick ${value} for ${name}`,
        tabStop: true,
        set: { [name]: isPicked ? 0 : i + 1 },
      };
    });
  });
}
