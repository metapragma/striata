/** The shots of the scene, in order, for one form of the picture. The timeline goes from shot to shot. */
import type { Place } from "../../../math/drawing";
import { asCards } from "./cards";
import { after, FINAL, FIRST, LAST, MIDDLE, START, STORY } from "./pilots";
import type { Form } from "./places";
import type { Shot, Word } from "./shot";
import { holeAt, type Light, layoutOf, type Standing, stand } from "./stand";
import { countOn, floorsOf, isTooFull, type Page, pagesOfRows, ROOM, signsOf } from "./tree";

type Words = Readonly<Record<string, Word>>;
/** The shots by their names, in order. */
export type Film = ReadonlyMap<string, Shot>;

/** The number of pages to read for each row, from the top page to the page of the row. */
const pagesToRead = (tree: Page): number => floorsOf(tree).length + 1;
export const READ = pagesToRead(FINAL);

/** The last sign that is not larger than the id, and the first one that is larger. */
function signsBeside(tree: Page, id: number): readonly number[] {
  const signs = signsOf(tree);
  const right = signs.filter((sign) => sign <= id).length;
  return signs.slice(Math.max(right - 1, 0), right + 1);
}

/** The rows of the page that has this row. */
const rowsWith = (tree: Page, id: number): readonly number[] =>
  pagesOfRows(tree).find(({ rows }) => rows.includes(id))?.rows ?? [];

const ALL: Light = { rows: () => true, signs: () => true };

/** Only these signs are bright, and no row. */
const signsOnly = (signs: (sign: number) => boolean): Light => ({ rows: () => false, signs });

/** The light while this row comes: the signs that it goes between are bright. The row brings its own light. */
const lightOn = (tree: Page, id: number): Light =>
  signsOnly((sign) => signsBeside(tree, id).includes(sign));

/** These rows are bright, and the sign that is new. */
const lightIn = (rows: readonly number[], own?: number): Light => ({
  rows: (id) => rows.includes(id),
  signs: (sign) => sign === own,
});

const word = (at: Place, text: string, size: number, more: Partial<Word> = {}): Word => ({
  at,
  text,
  tone: "text",
  style: "note",
  size,
  anchor: "start",
  strength: 1,
  ...more,
});

/** A short text below the picture. */
function noteOf({ note }: Form, ...sentences: readonly string[]): Words {
  const lines = note.line === null ? [sentences.join(" ")] : sentences;
  return Object.fromEntries(
    lines.map((text, i) => [
      `note ${text}`,
      word([note.at[0], note.at[1] + i * (note.line ?? 0)], text, note.size),
    ]),
  );
}

/** The two sides of the first sign say what the sign means. */
function halvesOf(form: Form, tree: Page, sign: number): Words {
  const { size, left, floor, signWidth, holeWidth } = layoutOf(form, tree);
  const middle = left(1) - size.gap / 2;
  const half = (from: number, to: number, text: string): Word =>
    word([(from + to) / 2, floor(0) + 0.32 * form.halves], text, form.halves, { anchor: "middle" });
  return {
    less: half(left(0), middle - signWidth / 2, `less than ${sign}`),
    more: half(
      middle + signWidth / 2,
      holeAt(left(1) + size.width, holeWidth, 1),
      `${sign} or more`,
    ),
  };
}

/** The answer of the scene: how many pages the computer reads to find a row. */
const answerOf = ({ answer }: Form): Words => ({
  answer: word(answer.at, `${READ}`, answer.size, { tone: "answer", style: "giant" }),
  "answer word": word([answer.word, answer.at[1]], "pages", answer.wordSize, { style: "title" }),
});

/** The words of the shots by their names. The other shots have no words. */
function wordsOf(form: Form): Readonly<Record<string, Words>> {
  const [first = 0] = signsOf(after(FIRST));
  const way = noteOf(
    form,
    `${LAST.id} is between ${signsBeside(LAST.before, LAST.id).join(" and ")}.`,
  );
  const [, second = LAST] = STORY;
  const right = noteOf(form, `${second.id} is more than ${first}, so it goes right.`);
  /** The first row that goes between two others. */
  const amid = STORY.find(
    ({ id, moments }) => rowsWith(moments[0]?.tree ?? START, id).at(-1) !== id,
  );
  const order = noteOf(form, "The rows stay in the order of their numbers.");
  return {
    [`${second.id} comes`]: right,
    [`${second.id} is in`]: right,
    ...Object.fromEntries(["comes", "is in", "cuts"].map((what) => [`${amid?.id} ${what}`, order])),
    [`${FIRST.id} is done`]: {
      ...halvesOf(form, after(FIRST), first),
      ...noteOf(form, `Row ${first} stays below.`, "The sign only repeats its number."),
    },
    "signs have a page": noteOf(form, `It has room for ${ROOM} signs.`),
    "signs are full": noteOf(form, `It has ${ROOM} signs and no free place.`),
    [`${LAST.id} comes`]: way,
    [`${LAST.id} is in`]: way,
    question: noteOf(form, "Each half must get the same number of signs."),
    "cut signs": noteOf(form, `Row ${MIDDLE} is still in its page.`, "So no data is lost."),
    higher: noteOf(
      form,
      `To find a row, you now read ${READ} pages, not ${pagesToRead(LAST.before)}.`,
      "It is the same for each row.",
    ),
    way: answerOf(form),
    look: answerOf(form),
  };
}

export function filmOf(form: Form): Film {
  const words = wordsOf(form);
  const film = new Map<string, Shot>();
  const add = (name: string, shot: Shot, more: Partial<Shot> = {}): void => {
    film.set(name, { ...shot, ...more, words: words[name] ?? {} });
  };
  const show = (name: string, standing: Standing, more?: Partial<Shot>): void =>
    add(name, stand(form, standing), more);

  show("page", { tree: START, light: ALL });
  for (const arrival of STORY) {
    const { id, before, moments } = arrival;
    // At first there is only one page, so all of it is bright.
    const isFirst = arrival === FIRST;
    const light = isFirst ? ALL : lightOn(before, id);
    show(`${id} comes`, { tree: before, light, coming: id });
    let last: Standing = { tree: before, light };
    /** The rows that the cut is about. */
    let rows: readonly number[] = [];
    for (const { change, number, tree } of moments) {
      if (change === "row") {
        rows = rowsWith(tree, id);
        // A page that is too full is bright. In a page that has room, only the new row is.
        const { signs } = light;
        last = { tree, light: { ...lightIn(rows.length > ROOM ? rows : [id]), signs } };
        show(`${id} is in`, last, { order: "room" });
      } else if (change === "cut rows") {
        const apart: Standing = { tree, light: lightIn(rows, number), missing: number };
        // The first sign needs the first page of signs. That page comes after the cut.
        const noPage = isFirst ? { pages: {}, holes: {} } : {};
        show(`${id} cuts`, { ...apart, cutFrom: last }, { ...noPage, order: "aside" });
        if (isFirst) {
          show("place for signs", apart);
        }
        // The new sign stands over its page if the page has no place for it.
        const noPlace = (floorsOf(tree)[0] ?? []).some(isTooFull);
        last = { tree, light: apart.light, ...(noPlace ? { over: number } : {}) };
        show(`${id} is done`, { ...last, fresh: number });
      } else {
        // For the question, all signs have the same height and the same light. So none looks like the answer.
        const full = { tree: last.tree };
        show("question", { ...full, light: signsOnly(() => true) });
        const only = { light: signsOnly((sign) => sign === number) };
        show("middle sign", { ...full, ...only });
        show("cut signs", { tree, ...only, cutFrom: { ...full, ...only } }, { order: "aside" });
        show("higher", { tree, ...only });
      }
    }
    if (isFirst) {
      show("signs have a page", { tree: after(arrival), light: signsOnly(() => true) });
    }
    // This is one page with four signs. At the end, two pages have four signs together.
    if ((floorsOf(after(arrival))[0] ?? []).some((page) => countOn(page) === ROOM)) {
      show("signs are full", { tree: after(arrival), light: signsOnly(() => true) });
    }
  }
  add("book", asCards(form, FINAL, null));
  add("way", asCards(form, FINAL, LAST.id));
  add("look", asCards(form, FINAL, null));
  return film;
}

/** The shot in which the person looks for a row. Its way is bright. */
export const lookFor = (form: Form, id: number): Shot => ({
  ...asCards(form, FINAL, id),
  words: answerOf(form),
});
