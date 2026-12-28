/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import { asCards } from "./cards";
import { type Coming, FINAL, START, STORY } from "./pilots";
import type { Shot, Word } from "./shot";
import { type Light, type Standing, sizesOf, stand } from "./stand";
import { floorsOf, type Page, pathTo, ROOM } from "./tree";

const ALL: Light = { rows: () => true, signs: () => true };

const note = (text: string): Readonly<Record<string, Word>> => ({
  [`note ${text}`]: {
    at: [CAPTION[0], 44],
    text,
    tone: "text",
    style: "note",
    size: LABEL_STYLES.note.size,
    anchor: "start",
    strength: 1,
  },
});

/** The page of rows with this id is bright, and nothing else. */
const pageOf = (tree: Page, ids: readonly number[], signs: readonly number[] = []): Light => {
  const rows = new Set(ids.flatMap((id) => pageRows(tree, id)));
  return { rows: (id) => rows.has(id), signs: (sign) => signs.includes(sign) };
};

function pageRows(tree: Page, id: number): readonly number[] {
  const page = pathTo(tree, id).at(-1);
  return page?.kind === "rows" ? page.rows : [];
}

/** The two halves of the first page of signs say what the sign means. */
function halves(tree: Page, sign: number): Readonly<Record<string, Word>> {
  const { size, left } = sizesOf(tree);
  const y = size.top - 3.2 - size.signs / 2 + 1.15;
  const word = (at: Place, text: string): Word => ({
    at,
    text,
    tone: "text",
    style: "note",
    size: LABEL_STYLES.note.size,
    anchor: "middle",
    strength: 1,
  });
  return {
    less: word([left(0) + size.width / 2 - 2, y], `less than ${sign}`),
    more: word([left(1) + size.width / 2 - 9, y], `${sign} or more`),
  };
}

const shots: Shot[] = [];
const names = new Map<string, number>();
function add(name: string, shot: Shot, ...words: Readonly<Record<string, Word>>[]): void {
  names.set(name, shots.length);
  shots.push({ ...shot, words: Object.assign({}, ...words) });
}

let tree = START;
const momentsOf = (id: Coming) => STORY.get(id) ?? [];

/** The page is cut, but the sign over the cut is not there yet. */
function withoutSign(standing: Standing, sign: number): Shot {
  const { signs, posts, ...shot } = stand({ ...standing, over: sign });
  const others = <Item>(parts: Readonly<Record<string, Item>>) =>
    Object.fromEntries(Object.entries(parts).filter(([key]) => key !== `${sign}`));
  return { ...shot, signs: others(signs), posts: others(posts), order: "aside" };
}

/** One row comes. */
function comes(id: Coming): void {
  const [placed, ...cuts] = momentsOf(id);
  if (placed === undefined) {
    return;
  }
  const page = pageOf(tree, [id]);
  add(`${id} comes`, stand({ tree, light: page, coming: id }));
  const full: Standing = { tree: placed.tree, light: pageOf(placed.tree, [id]) };
  add(`${id} is in`, { ...stand(full), order: "room" });
  for (const { tree: after, number } of cuts) {
    const light = pageOf(after, [id, number], [number]);
    add(`${id} cuts`, withoutSign({ tree: after, light, cutFrom: full }, number));
    add(`${id} is done`, stand({ tree: after, light, fresh: number }));
  }
  tree = momentsOf(id).at(-1)?.tree ?? tree;
}

// ---------- one page, and the first cut
add("page", stand({ tree, light: ALL }));
add("50 comes", stand({ tree, light: ALL, coming: 50 }));
{
  const [placed, cut] = momentsOf(50);
  if (placed !== undefined && cut !== undefined) {
    const full: Standing = { tree: placed.tree, light: ALL };
    add("50 is too many", { ...stand(full), order: "room" });
    const apart = withoutSign({ tree: cut.tree, light: ALL, cutFrom: full }, cut.number);
    add("first cut", { ...apart, pages: {}, holes: {} });
    add("place for signs", withoutSign({ tree: cut.tree, light: ALL }, cut.number));
    const sign = stand({ tree: cut.tree, light: ALL, fresh: cut.number });
    const words = [
      halves(cut.tree, cut.number),
      note("Row 40 stays. The sign only repeats its number."),
    ];
    add("first sign", sign, ...words);
    tree = cut.tree;
  }
}

// ---------- more rows
for (const id of [60, 70, 35, 80, 25, 5, 45, 15] as const) {
  comes(id);
}
add(
  "signs are full",
  stand({ tree, light: { rows: () => false, signs: () => true } }),
  note(`The signs are on a page, too. It has room for ${ROOM}.`),
);

// ---------- the page of signs is too full
{
  const [placed, cut, cutSigns] = momentsOf(55);
  if (placed !== undefined && cut !== undefined && cutSigns !== undefined) {
    const near = note("55 is between 40 and 70.");
    add("55 comes", stand({ tree, light: pageOf(tree, [55], [40, 70]), coming: 55 }), near);
    const full: Standing = { tree: placed.tree, light: pageOf(placed.tree, [55]) };
    add("55 is in", { ...stand(full), order: "room" }, near);
    const near5 = pageOf(cut.tree, [50, 55], [cut.number]);
    add("55 cuts", withoutSign({ tree: cut.tree, light: near5, cutFrom: full }, cut.number));
    const five: Standing = { tree: cut.tree, light: near5, over: cut.number };
    add("fifth sign", stand({ ...five, fresh: cut.number }));
    const signs: Light = { rows: () => false, signs: () => true };
    add("question", stand({ ...five, light: signs }));
    const only: Light = { rows: () => false, signs: (sign) => sign === cutSigns.number };
    add("middle sign", stand({ ...five, light: only }));
    const up = stand({ tree: cutSigns.tree, light: only, cutFrom: { ...five, light: only } });
    add("cut signs", up, note("The sign moves, and no copy stays. Only a row must stay."));
    add(
      "higher",
      up,
      note(
        `To find a row, you now read ${floorsOf(tree).length + 2} pages, not ${floorsOf(tree).length + 1}. It is the same for each row.`,
      ),
    );
    tree = cutSigns.tree;
  }
}

// ---------- the tree of the book
const floors = floorsOf(FINAL).length + 1;
const answer = (strength: number): Readonly<Record<string, Word>> => ({
  answer: {
    at: [CAPTION[0], 43.78],
    text: `${floors}`,
    tone: "answer",
    style: "giant",
    size: LABEL_STYLES.giant.size,
    anchor: "start",
    strength,
  },
  "answer word": {
    at: [-56, 43.78],
    text: "pages",
    tone: "text",
    style: "title",
    size: LABEL_STYLES.title.size,
    anchor: "start",
    strength,
  },
});
add("book", asCards(FINAL, null));
add("way", asCards(FINAL, 55), answer(1));

export const SHOTS: readonly Shot[] = shots;

/** The number of a shot, for the timeline. */
export function shotOf(name: string): number {
  const found = names.get(name);
  if (found === undefined) {
    throw new Error(`The scene has no shot "${name}".`);
  }
  return found;
}

/** The shot in which the person looks for a row. */
export const lookFor = (id: number): Shot => ({
  ...asCards(FINAL, id),
  words: { ...answer(1) },
});

export const READ = floors;
