/** The picture: a story with the places of one form. */
import { drawArc } from "../../../math/cut/arc";
import { cellOf, middleOf, mixSpans, type Span } from "../../../math/cut/form";
import { drawLookUp } from "../../../math/cut/look-up";
import { columnNames, partName } from "../../../math/cut/names";
import { drawBlock, keysOnWay, oneRow, type Tone, text } from "../../../math/cut/rows";
import { type Area, type Drawing, inkOn, type Surface, visible } from "../../../math/drawing";
import { mix, mixAll } from "../../../math/motion";
import { cutOut } from "../../../math/outline";
import { columnOf, rowOutline } from "../../../math/table";
import {
  type Layout,
  type LessonColumn,
  lessonRow,
  type Places,
  type TeacherColumn,
  teacherRow,
} from "./form";
import { ALL_LESSONS, LESSONS, MOVE, MOVES, NEW, ROWS_OF, TEACHERS, teacherOf } from "./rules";
import type { Design, Story } from "./story";

/** The column at which the table is cut. */
const KEY = "teacher";

/** The words in the picture about the two designs. */
export const TITLES = {
  one: { name: "one table", note: "third normal form" },
  two: { name: "two tables", note: "Boyce-Codd normal form" },
} as const;

export function draw(places: Places, story: Story, pick: number): Drawing<Tone> {
  const { compare, main, beside } = story;
  const layout = mixAll(places.large, places.small, compare);
  const drawn = drawDesign("", layout, places.way, main);
  const other =
    beside.strength > 0 ? drawDesign("beside-", places.small, places.way, beside) : null;
  const parts = other === null ? [drawn] : [drawn, other];

  const titles = (["one", "two"] as const).flatMap((design) => {
    const { at, size, note } = places.titles[design];
    const more = { anchor: "start", strength: beside.strength } as const;
    return [
      text(`title-${design}`, at, TITLES[design].name, "text", "name", { ...more, size }),
      text(`form-${design}`, note.at, TITLES[design].note, "muted", "note", {
        ...more,
        size: note.size,
      }),
    ];
  });

  return {
    boxes: [],
    surfaces: visible(parts.flatMap(({ surfaces }) => surfaces)),
    lines: visible(parts.flatMap(({ lines }) => lines)),
    dots: visible(parts.flatMap(({ dots }) => dots)),
    labels: visible([...parts.flatMap(({ labels }) => labels), ...titles]),
    areas: story.free
      ? drawn.teachers.map(({ outline }, i): Area => {
          const { teacher = "" } = TEACHERS[i] ?? {};
          return {
            key: `move-${i}`,
            corners: outline,
            label: `Move ${teacher} to ${MOVES[i]}`,
            pressed: pick === i + 1,
            tabStop: true,
            // A second click on the same teacher moves this teacher back.
            set: { pick: pick === i + 1 ? 0 : i + 1 },
          };
        })
      : [],
    moving: { plates: [], surfaces: [], lines: [], labels: visible(drawn.keys) },
  };
}

/** One design, large or small. `start` is the first part of the name of each part. */
function drawDesign(start: string, layout: Layout, way: number, design: Design) {
  const { cut, strength } = design;
  const { rows, one, two } = layout;
  const spanAt = (top: number, i: number): Span => [
    top + i * rows.pitch,
    top + i * rows.pitch + rows.height,
  ];
  const faded = <Item extends { readonly strength: number }>(items: readonly Item[]) =>
    strength === 1 ? items : items.map((item) => ({ ...item, strength: item.strength * strength }));

  const teacher = teacherRow(layout, cut.apart);
  const left = mix(one.left, two.teachersAt.left, cut.apart);
  const lesson = lessonRow(layout, cut.own);
  const lessonsLeft = mix(one.left + one.teachers.width, two.lessonsAt.left, cut.apart);
  const top = mix(one.top, two.lessonsAt.top, cut.apart);
  const seam = left + teacher.width;
  const lessonSpan = (j: number): Span => spanAt(top, j);

  // The teachers: one block for each of them.
  const blocks = TEACHERS.map((item, i) => {
    const own = ROWS_OF[i] ?? [];
    const all: Span = [lessonSpan(own[0] ?? 0)[0], lessonSpan(own.at(-1) ?? 0)[1]];
    const span = mixSpans(all, spanAt(two.teachersAt.top, i), cut.apart);
    // The new lesson names this teacher, too. So its light counts after the cut.
    const isNew = teacherOf(ALL_LESSONS[NEW] ?? { teacher: "", trainee: "" }) === i;
    const after = Math.max(
      ...[...own, ...(isNew ? [NEW] : [])].map((j) => design.teachers[j] ?? 0),
    );
    const block = drawBlock<TeacherColumn>(
      {
        key: `${start}teacher-${i}`,
        rows: own.map((j) => ({
          span: cut.apart > 0 ? span : lessonSpan(j),
          words: { ...item, base: design.bases[j]?.text ?? item.base },
          light: cut.melt >= 1 ? after : (design.teachers[j] ?? 0),
        })),
        one: span,
        melt: cut.melt,
      },
      teacher,
      left,
      "pilot",
      (index, column) => (column === "base" ? (design.bases[own[index] ?? -1]?.strength ?? 1) : 1),
    );
    const labels = block.labels.map((word) => {
      const j = own.findIndex((_, index) => word.key === `${start}teacher-${i}-${index}-base`);
      const light = design.baseLights[own[j] ?? -1] ?? 0;
      return light > (design.teachers[own[j] ?? -1] ?? 0)
        ? { ...word, parts: word.parts.map((part) => ({ ...part, tone: inkOn(light) })) }
        : word;
    });
    return { ...block, labels, span };
  });

  // In a row of the one table, the base can be bright alone.
  const [, afterBase] = cellOf(teacher, "base", left);
  const bases = LESSONS.flatMap((_, j): Surface<Tone>[] => {
    const light = design.baseLights[j] ?? 0;
    const whole = rowOutline([left, middleOf(lessonSpan(j))], teacher, "right");
    return light > (design.teachers[j] ?? 0)
      ? [
          {
            key: `${start}base-${j}`,
            outline: cutOut(whole, Number.NEGATIVE_INFINITY, afterBase),
            whole,
            tone: "pilot",
            light,
            strength: 1,
          },
        ]
      : [];
  });

  // The lessons. The new one comes from the right.
  const lessons = ALL_LESSONS.map((item, j) => {
    const comes = j === NEW ? design.extra : 1;
    const block = drawBlock<LessonColumn>(
      oneRow(`${start}lesson-${j}`, lessonSpan(j), { ...item }, design.lessons[j] ?? 0),
      lesson,
      lessonsLeft + way * (1 - comes),
      "flight",
      (_, column) => (column === KEY && cut.own < 1 ? 0 : 1),
    );
    const shown = <Item extends { readonly strength: number }>(items: readonly Item[]) =>
      items.map((part) => ({ ...part, strength: part.strength * comes }));
    return { surfaces: shown(block.surfaces), labels: shown(block.labels) };
  });

  const key = columnOf(lesson, KEY);
  const keys = keysOnWay(
    key,
    LESSONS.map((item, j) => ({
      key: `${start}key-${j}`,
      word: item.teacher,
      from: left + columnOf(teacher, KEY).x,
      to: lessonsLeft + key.x,
      y: middleOf(lessonSpan(j)),
      light: design.lessons[j] ?? 0,
    })),
    cut.own,
  );

  const [first = 0, second = 0] = ROWS_OF[MOVE.teacher] ?? [];
  const arc = drawArc(layout, {
    key: `${start}link`,
    x: seam,
    from: middleOf(lessonSpan(first)),
    to: middleOf(lessonSpan(second)),
    depth: layout.arc,
    way: design.link,
    light: Math.max(design.teachers[first] ?? 0, design.teachers[second] ?? 0),
  });
  // A bright line lies on the others.
  const lookUps = ALL_LESSONS.map((item, j) => ({ item, j }))
    .sort((a, b) => (design.lines[a.j]?.light ?? 0) - (design.lines[b.j]?.light ?? 0))
    .filter(({ j }) => j !== NEW || design.extra >= 1)
    .map(({ item, j }) =>
      drawLookUp<TeacherColumn>(layout, {
        key: `${start}${j}`,
        pilot: [seam, middleOf(blocks[teacherOf(item)]?.span ?? lessonSpan(j))],
        flight: [lessonsLeft, middleOf(lessonSpan(j))],
        line: design.lines[j]?.way ?? 0,
        copy: 0,
        light: design.lines[j]?.light ?? 0,
      }),
    );

  const teacherPart = {
    left,
    top: mix(one.top, two.teachersAt.top, cut.apart),
    row: teacher,
  };
  const lessonPart = { left: lessonsLeft, top, row: lesson };
  const names = [
    ...columnNames(
      layout,
      `${start}head-teacher`,
      "pilot",
      teacherPart,
      cut,
      undefined,
      design.names,
    ),
    ...columnNames(
      layout,
      `${start}head-lesson`,
      "flight",
      lessonPart,
      cut,
      undefined,
      // The scene talks about the teacher as the key of the pilots. In the lessons, it is not a key.
      (name) => (name === KEY ? 0 : design.names(name)),
    ),
    partName(layout, "pilot", teacherPart, cut),
    partName(layout, "flight", lessonPart, cut, "trains"),
  ];

  return {
    surfaces: faded([
      ...blocks.flatMap(({ surfaces }) => surfaces),
      ...bases,
      ...lessons.flatMap(({ surfaces }) => surfaces),
    ]),
    lines: faded([...arc.lines, ...lookUps.flatMap(({ lines }) => lines)]),
    dots: faded([...arc.dots, ...lookUps.flatMap(({ dots }) => dots)]),
    labels: faded([...names, ...[...blocks, ...lessons].flatMap(({ labels }) => labels)]),
    keys: faded(keys),
    teachers: blocks.map(({ span }) => ({
      outline: rowOutline([left, middleOf(span)], teacher, "right"),
    })),
  };
}
