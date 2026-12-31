/** The tiles of the two types, their lines, and the blocks of equal tiles. */
import { boxAt } from "../../../math/cards";
import {
  inkOn,
  type Label,
  type Line,
  type Paint,
  type Place,
  type Surface,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { mix, smooth, unit, within } from "../../../math/motion";
import { inMiddle } from "../../../math/parts";
import { EQUATIONS, type Shot } from "./film";
import type { Form } from "./form";
import { type Case, goingHome, type Layout, opening, type Way, widthOf } from "./layout";
import type { Tone } from "./tones";
import { ARROW, type Block, LEFT_NODES, type NodeId, resultOf } from "./types";
import { arrowLine } from "./words";

export interface Parts {
  readonly surfaces: readonly Surface<Tone>[];
  readonly lines: readonly Line<Tone>[];
  readonly labels: readonly Label<Tone>[];
}

const LINE_PARTS = 24;
const isLeft = (id: NodeId): boolean => LEFT_NODES.includes(id);
const sideOf = (id: NodeId): "left" | "right" => (isLeft(id) ? "left" : "right");

/** How far each of the five equations is, from 0 to 1. */
const doneOf = ({ joined, apart }: Shot, equation: number): number =>
  smooth(unit(joined - equation)) * (1 - opening(apart));

/** A line that leaves a function downward and comes to its part from above. */
const wayDown = ({ from, to }: Way): readonly Place[] =>
  Array.from({ length: LINE_PARTS + 1 }, (_, i): Place => {
    const k = i / LINE_PARTS;
    return [mix(from[0], to[0], smooth(k)), mix(from[1], to[1], k)];
  });

/** A line that leaves a function downward and comes to its part from below: the part is in the same row. */
const wayBack = ({ from, to }: Way, deep: number): readonly Place[] =>
  Array.from({ length: LINE_PARTS + 1 }, (_, i): Place => {
    const k = i / LINE_PARTS;
    const across = k * k * (3 - 2 * k);
    return [mix(from[0], to[0], across), mix(from[1], to[1], k) + deep * 4 * k * (1 - k)];
  });

function drawTile(
  form: Form,
  key: string,
  one: Case,
  id: NodeId,
  [x, y]: Place,
  { light, strength }: { readonly light: number; readonly strength: number },
): Parts {
  const { height, text } = form.tile;
  const width = widthOf(form, one.graph, id);
  const word = one.graph.get(id)?.word ?? "";
  const ink = inkOn(light);
  const arrow = 0.62 * height;
  return {
    surfaces: [
      boxAt<Tone>(
        key,
        [x - width / 2, y - height / 2],
        [width, height],
        0.18 * height,
        sideOf(id),
        {
          light,
          strength,
        },
      ),
    ],
    lines:
      word === ARROW ? [arrowLine(`${key} arrow`, [x - arrow / 2, y], arrow, ink, strength)] : [],
    labels:
      word === ARROW ? [] : [inMiddle<Tone>(`${key} word`, [x, y], word, ink, text, { strength })],
  };
}

/** The plate below the tiles of a block. */
function drawBlock(
  form: Form,
  one: Case,
  { spots }: Layout,
  block: Block,
  strength: number,
): Surface<Tone> {
  const { pad, tile } = form;
  const edges = block.flatMap((id) => {
    const [x] = spots[id] ?? [0, 0];
    const half = widthOf(form, one.graph, id) / 2;
    return [x - half, x + half];
  });
  const heights = block.map((id) => (spots[id] ?? [0, 0])[1]);
  const [left, right] = [Math.min(...edges) - pad, Math.max(...edges) + pad];
  const [top, bottom] = [
    Math.min(...heights) - tile.height / 2 - pad,
    Math.max(...heights) + tile.height / 2 + pad,
  ];
  return boxAt<Tone>(
    `block ${block.join(" ")}`,
    [left, top],
    [right - left, bottom - top],
    0.18 * tile.height + pad,
    "block",
    { strength },
  );
}

/** The blocks of the last stage go when the blocks of the next one come. A block of both stages stays. */
export function drawBlocks(form: Form, one: Case, layout: Layout, { joined, apart }: Shot) {
  const before = Math.floor(joined);
  const comes = smooth(within(joined - before, 0.5, 1));
  const [old, next] = [before, Math.ceil(joined)].map((stage) =>
    (one.stages[stage] ?? []).filter((block) => block.length > 1),
  );
  const nameOf = (block: Block): string => block.join(" ");
  const has = (blocks: readonly Block[] | undefined, block: Block): boolean =>
    blocks?.some((other) => nameOf(other) === nameOf(block)) ?? false;
  const stays = 1 - opening(apart);
  return [
    ...(old ?? []).map((block) =>
      drawBlock(form, one, layout, block, stays * (has(next, block) ? 1 : 1 - comes)),
    ),
    ...(next ?? [])
      .filter((block) => !has(old, block))
      .map((block) => drawBlock(form, one, layout, block, stays * comes)),
  ];
}

/** The two lines of the function that is the result of the right type. Both go to Z. */
function drawOwnLines(
  form: Form,
  key: string,
  one: Case,
  { spots }: Layout,
  shot: Shot,
  strength: number,
): readonly Line<Tone>[] {
  const [at, z] = [spots.c, spots.Z];
  if (one.graph.get("c")?.parts === null || at === undefined || z === undefined) {
    return [];
  }
  const half = form.tile.height / 2;
  const moved = unit(shot.joined) * (1 - goingHome(shot.apart));
  const isRing = resultOf(one.graph, one.stages.at(-1) ?? []).kind === "ring";
  const tone: Paint<Tone> = { from: "right", to: "answer", k: isRing ? shot.answer : 0 };
  const toLeft = z[0] < at[0] ? 1 : -1;
  return [-1, 1].flatMap((way): readonly Line<Tone>[] => {
    const name = way === -1 ? "input" : "result";
    const from: Place = [at[0] + way * form.port, at[1] + half];
    // The line that starts nearer to Z lies inside the other one.
    const isInner = way === -toLeft;
    const below: Way = {
      from,
      to: [z[0] - way * form.port, z[1] + half],
    };
    return [
      {
        key: `${key} ${name}`,
        points: wayDown({ from, to: [z[0], z[1] - half] }),
        width: form.line,
        tone,
        strength: strength * (1 - smooth(within(moved, 0, 0.5))),
      },
      {
        key: `${key} ${name} back`,
        points: wayBack(below, form.ring * (isInner ? 0.62 : 1)),
        width: form.line,
        tone,
        strength: strength * smooth(within(moved, 0.5, 1)),
      },
    ];
  });
}

const CAUSE_OF: Readonly<Record<string, number>> = {
  "left top": 0,
  "right top": 0,
  "left input": 1,
  "right input": 1,
};

/** One of the two types as tiles with their lines. */
export function drawSide(
  form: Form,
  prefix: string,
  one: Case,
  layout: Layout,
  shot: Shot,
  side: "left" | "right",
  strength: number,
  light: (id: NodeId) => number,
): Parts {
  const ids = [...one.graph.keys()].filter((id) => sideOf(id) === side);
  // The left type starts without its upper function.
  const shown = (id: NodeId): number => strength * (id === "left top" ? smooth(shot.above) : 1);
  const tiles = ids.map((id) =>
    drawTile(form, `${prefix}${id}`, one, id, layout.spots[id] ?? [0, 0], {
      light: light(id),
      strength: shown(id),
    }),
  );
  const lines = [`${side} top`, `${side} input`].flatMap((from) =>
    ["input", "result"].flatMap((part): readonly Line<Tone>[] => {
      const way = layout.ways[`${from} ${part}`];
      return way === undefined
        ? []
        : [
            {
              key: `${prefix}${from} ${part}`,
              points: wayDown(way),
              width: form.line,
              tone: { from: side, to: "text", k: doneOf(shot, CAUSE_OF[from] ?? 0) },
              strength: shown(from as NodeId),
            },
          ];
    }),
  );
  return {
    surfaces: tiles.flatMap(({ surfaces }) => surfaces),
    lines: [
      ...lines,
      ...(side === "right" ? drawOwnLines(form, `${prefix}c`, one, layout, shot, strength) : []),
      ...tiles.flatMap((tile) => tile.lines),
    ],
    labels: tiles.flatMap(({ labels }) => labels),
  };
}

/** The sign "=" between two tiles that must join. It is in the middle between their blocks. */
export function drawSigns(
  form: Form,
  one: Case,
  { spots }: Layout,
  shot: Shot,
): readonly Label<Tone>[] {
  const blocks = one.stages[Math.floor(shot.joined)] ?? [];
  return EQUATIONS.flatMap((number) => {
    const pair = one.equations[number];
    const strength = shot.signs[number];
    if (strength === 0 || pair === undefined) {
      return [];
    }
    const sides = pair.map((id) => {
      const block = blocks.find((ids) => ids.includes(id)) ?? [id];
      const edges = block.flatMap((other) => {
        const [x] = spots[other] ?? [0, 0];
        const half = widthOf(form, one.graph, other) / 2;
        return [x - half, x + half];
      });
      return { left: Math.min(...edges), right: Math.max(...edges), y: (spots[id] ?? [0, 0])[1] };
    });
    const start = Math.min(...sides.map(({ right }) => right));
    const end = Math.max(...sides.map(({ left }) => left));
    const y = sides.reduce((sum, side) => sum + side.y, 0) / 2;
    return [
      inMiddle<Tone>(
        `sign ${number}`,
        [(start + end) / 2, y],
        "=",
        "text",
        number === 0 ? form.equal.top : form.equal.size,
        { strength: afterOther(strength) },
      ),
    ];
  });
}
