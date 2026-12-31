# striata

Moving pictures that explain the ideas of textbooks. Each scene answers one question
from one part of a book, for example "Where can you cut a table and still join it back?".

A scene plays in steps. Each step has one or more sentences, and many have a formula. You
can stop it, go to any moment, and answer its questions. In some steps you change the
picture yourself, and the numbers and the sentences follow. The idea decides the form: most
pictures are flat, and an idea with three dimensions gets a 3D picture.

The app runs in the browser only. There is no server and no account: your browser keeps
the moment at which you stopped, and which scenes you saw.

## What is there

- **The start page** shows the scenes by book and chapter, in the order to learn them, with
  the question and the length of each. A scene that you saw is quiet and has the word
  "seen". If you come back, "Go on" is at the top: the scene that you did not finish, or
  the next one of its book. The start of a scene names the scenes to see first, and its
  end leads to the next one.
- **The scenes** are in `src/scenes/`, one folder for each. `src/scenes/books.ts`
  names the books, about databases, operating systems and types, and their chapters. Not
  every chapter has a scene yet. New scenes come often, so the list is not here: see the
  start page.
- **The reason for each picture** is in `research/`: which pictures were compared for the
  idea, and why one was chosen.
- **Two placeholder scenes**, one in 3D and one flat, are not from a book. They prove that
  all parts work together, and a new scene starts as a copy of one of them. They are not on
  the start page. `#placeholder-rotation` and `#placeholder-squares` open them.

All scenes have one look. See "The look" below.

## Commands

Use Node 26 (see `.node-version`) and pnpm. Node 22 (22.18 or later) and
Node 24 also work.
The pnpm version is pinned in `package.json`.

| Command            | What it does                                                       |
| ------------------ | ------------------------------------------------------------------ |
| `pnpm install`     | Installs the dependencies.                                         |
| `pnpm dev`         | Starts the app with hot reload.                                    |
| `pnpm build`       | Type check, then production build to `dist/`.                      |
| `pnpm build:page`  | The app with all scenes as one HTML file, `dist-page/index.html`.  |
| `pnpm lint`        | Biome: format, lint, and the import rules.                         |
| `pnpm lint:fix`    | The same, and applies the safe fixes.                              |
| `pnpm typecheck`   | TypeScript, all sub-projects.                                      |
| `pnpm test`        | Unit and property tests (Vitest and fast-check).                   |
| `pnpm test:deep`   | The same tests with 5000 random cases for each property.           |
| `pnpm e2e`         | Builds the app, opens each scene in a browser, and checks it.      |
| `pnpm check`       | Format, types, and the tests that the change of your branch needs. |
| `pnpm check --all` | The same with all tests. This takes a long time.                   |
| `pnpm look <id>`   | Writes sheets with frames of one scene, and its sentences.         |

Before the first `pnpm e2e`, run `pnpm exec playwright install chromium` one
time. `pnpm e2e` writes one screenshot for each step of each scene to
`artifacts/screenshots/`. They are for review by eye. The tests do not compare
them with stored pictures. While you make a scene, `pnpm e2e --grep <scene id>` runs
only its tests.

The tests use Chromium. With `E2E_ENGINE=webkit`, they use WebKit, the engine of Safari,
after `pnpm exec playwright install webkit`. GitHub runs both, so you do not need WebKit
on your machine.

The tests of all scenes take a long time, and most changes are in one scene. So
`scripts/scope.ts` reads the imports and finds the scenes that a change can reach. `pnpm check`
and a pull request on GitHub test only these scenes. After each merge, GitHub tests all scenes on
`main`. `ONLY_SCENES="a b" pnpm e2e` lets the rules for every scene look only at the scenes
`a` and `b`, and `ONLY_SCENES="a b" pnpm test` does the same.

On GitHub, the tests run in parts at the same time, and each part takes a share of the
scenes. The check with the name `check` is green only if every part is green. The size of a
part is in `scripts/parts.ts`.

## The idea

```
picture = View(model(params))
params  = takeOver(valuesAt(timeline, t), ranges, overrides)
```

- Everything that moves is a named number: a **parameter**.
- The **timeline** is a list of steps. Each step moves some parameters to new
  values. The parameters at a time `t` are a pure function of `t`. Thus play,
  stop, and scrub are the same operation: set `t`.
- The person can **take over** a parameter that has a control. Then the value
  from the person replaces the value from the timeline, until the person gives
  control back.
- The **model** is pure mathematics. It makes all the geometry from the
  parameters.
- The **view** only draws the model. It does no calculation.

A step can have **beats**. A beat is a part of a step with its own motion, its
own sentence and its own controls. The list of steps on the page shows the
steps, not the beats.

A control is one of five kinds:

| Kind     | What the person does                   | Value                      |
| -------- | -------------------------------------- | -------------------------- |
| `slider` | Moves a slider.                        | A number in a range.       |
| `toggle` | Sets a switch.                         | 0 or 1.                    |
| `choice` | Selects one of some options.           | The index of the option.   |
| `answer` | Gives the answer to a question.        | A whole number in a range. |
| `direct` | Clicks or drags in the picture itself. | A number in a range.       |

A step or a beat lists the controls that it offers. A value from the person
counts only where its control is offered. When the time moves to a moment that
does not offer the control, the value is dropped.

A click area of a picture sets one or more values of `direct` controls, or the
answer to the question of the moment. All values of one click stay together. A
second click on an area with `pressed: true` gives control back to the steps.

A beat with `ask` is a **question**: the scene shows the question and waits for
the time of the beat. The person gives an answer or selects "Show me", and the
scene goes on. An answer is not control of the picture: it stays when the
person gives control back.

The person types the number. If the control has `options`, a word for each
number, then the person presses a button instead. A click area of the picture can
set the asked parameter too: this click is the answer, and the scene goes on. Such
an area is there only while the scene asks. After an answer, the keyboard is at the
button "Pause".

A parameter with `snap: true` is a whole number with a discrete meaning, such as
an index or a switch. It does not move smoothly. It has its new value for the
whole beat. A link with another number gives the nearest whole number.

## Structure

```
src/
  math/        Shared pure mathematics. No graphics, no browser.
               `math/drawing.ts` has the parts of a flat picture,
               `math/outline.ts` the outlines of its soft surfaces,
               `math/table.ts` the parts of a table, `math/tile.ts` a box with
               words that can go away, and `math/letters.ts` the measures of the
               letters in the two fonts. `math/film.ts` moves a picture from
               shot to shot. `math/shots/` has the shots of two tables with rows
               that move, melt, come and go. `math/disk/` has the time to read
               blocks, with its bar and its bill.
  timeline/    Pure: steps, interpolation, takeover, playback state.
  scenes/      One folder for each scene, the scene types, and the manifest. The manifest
               finds the scene folders by itself. `every-scene.test.ts` runs for every scene.
  stage/       The picture. The only place that uses three.js and React Three Fiber.
               Also the page elements that lie on the picture: text, lines and click areas.
  ui/          Page parts: formula (KaTeX), caption, transport, controls.
  player/      The state of one playing scene (Zustand) and the clock.
  storage/     The only place that saves data. Browser storage is behind an interface.
  design/      The look: colors, fonts and sizes as CSS variables. The page and the picture both read them.
  app/         The start page, scene loading, links, and the way to the next scene.
  test/        Helpers for tests.
public/        Files that the build copies: the licenses of the fonts.
scripts/       `look.mjs` takes the pictures of a scene for your eyes.
e2e/           Browser tests. scenes.spec.ts runs for every scene folder. A scene can have its own file.
               way.spec.ts checks the start page and the way from scene to scene.
               fonts.spec.ts compares the measures of the letters with the browser.
books/         Your local books. Git ignores the contents.
research/      One folder for each book section: which pictures were compared (README.md), and what
               was chosen and why (choices.md).
```

The tools enforce the borders:

- `src/math`, `src/timeline`, and each scene's `math.ts` are compiled without
  the browser types, and Biome blocks imports of React, three.js, and the app
  folders there.
- A scene cannot import three.js, React Three Fiber, Zustand, or KaTeX. It uses
  `src/stage` and `src/ui`. A change of library then stays in one folder.
- A scene cannot import the player, the storage, or the app. Its picture
  depends only on its model.
- The `.tsx` files of a scene cannot use `Math`, `Date`, or `performance`. A
  calculation belongs in `math.ts`, where a test can check it.

## Before a scene

First find the right picture for the idea. The steps are in
`.claude/skills/research-pictures/SKILL.md`, and the result is a file in
`research/`. The most common picture is not always the best one. A test fails if
a scene in the manifest has no research file. The placeholder scenes do not need
one.

## Add a scene

The steps from the storyboard to the pull request are in
`.claude/skills/build-scene/SKILL.md`, with the test that says when a scene is ready. The
files of a scene are:

1. Copy a placeholder scene from `src/scenes/` to a new folder:
   `placeholder-rotation` for a 3D picture, `placeholder-squares` for a flat
   picture.
2. `math.ts`: the parameter type, the model type, and `model(params)`. Write
   property tests in `math.test.ts`. If the file gets too long, put more pure
   files in a folder `math/`.
3. `symbols.ts`: give each quantity a color token. Use the same token in the
   view and in the formulas. Color is the link between a symbol and its shape.
4. `view.tsx`: draw the model with the parts from `src/stage`. The page parts
   that lie on the picture are in `overlay.tsx`. A flat picture without `boxes`
   has only an `overlay.tsx`. Then the page makes no canvas and needs no WebGL.
5. `listing.ts`: the facts that the app needs before it loads the scene. See below.
6. `scene.ts`: the parameters and the steps. It takes the id, the title and the source
   from the listing: `defineScene({ ...listing, params, steps, ... })`.

```ts
import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "cut-and-join",
  title: "Normalization: cut and join",
  question: "Where can you cut a table and still join it back?",
  source: {
    book: "database-system-concepts",
    chapter: "7, sections 7.1 and 7.2",
    pages: [305, 313],
  },
  first: ["join-look-up", "write-it-once"],
  place: 50,
  seconds: 94,
};
```

- `question`: the question that the scene answers, in one short sentence. The start page
  and the end of the scene before it show it.
- `source`: one book, or a list of books. `book` is a key of `src/scenes/books.ts`.
  `chapter` starts with the number of the chapter. `pages` is one part, `[641, 644]`, or
  a list of parts, `[[641, 644], [650, 650]]`. The scene is in the chapter of each book,
  and on the way through the first book. Without a book, `null`, it is not on the start
  page.
- `first`: the ids of the scenes that a person must see before this one, or `[]`. The start
  of the scene names them, and in the same chapter they are before it. A scene that is not
  built yet can be in it too.
- `place`: the order in the chapter, from the smallest number to the largest. The numbers
  have gaps, so a scene can go between two others. Two scenes can have the same number:
  then the id decides.
- `seconds`: the length. A test tells you the right number.

The app finds the new folder by itself. Do not change `src/scenes/manifest.ts`. So two
people can add scenes at the same time without a conflict. The app loads the
`listing.ts` of every scene at its start, and no other scene code. Thus this file imports
only its type.

For a flat picture, the model gives a `Drawing` (see `src/math/drawing.ts`). All
of its parts use the same places: x to the right and y down, from the middle of
the picture, in hundredths of the picture height. `DrawingBoxes` and
`DrawingPage` from `src/stage/Drawing.tsx` draw it, so the scene has no drawing
code of its own. The parts are:

- `boxes`: many small cells.
- `surfaces`: a row, a card, a half of a large card, or a strip that flows. The
  value `light` goes from 0 (quiet) to 1 (bright). `src/math/outline.ts` makes
  the outlines: `roundedBox`, `strip`, `arrowAlong` for an arrow along a way, and
  `cutOut` for a surface that grows or comes out from behind an edge. If you cut a
  surface, give the full outline as `whole`, so the light stays at its place. A
  surface with `fades` has no visible end, for example a length that nobody knows. A
  surface in a color without a quiet form is flat when its `light` is 0, for example
  an empty place.
- `lines` and `dots`. A thin line in the color of the ground divides a surface.
- `labels`: text. Each style has a font and a size, and `size` changes the size.
  `typeset` puts the baseline and the edge of the letters at a place, so texts of
  different sizes stand on one line and start on one upright line. `textAt` is a
  place for a text in a form of the picture, and `written` writes a text there.
  `edgesOf` gives the left and the right end of the letters, for something beside a
  text. `inkOn` gives the tone of the words on a surface. `alongWay` bends a text
  with a strip. With `dot` the dot of an i shows the color of an object, in the
  styles with the picture font.
- `areas`: places for a click. A second click on an area with `pressed` takes the
  choice back, and a click on an area with `startsAgain` takes back all of its values.
- `moving`: parts that go over the other parts.

The color of a line, a dot or a text can be between two tones: `{ from, to, k }`.
`visible` keeps only the parts that show. `src/math/table.ts` makes a table:
`rowOutline` and `cornersOf` for the form of a row, `cells` for its words, and
`heads` for the names above the columns. `src/math/tile.ts` draws one box with
words, for example a row that a person can take away: then an empty place stays.
`src/math/motion.ts` has the soft
motions, and `mixAll` moves all places from one state of a picture to another.
`src/math/film.ts` is for a scene that is a list of shots: `filmOf` gives the state
of the picture between two shots, and the number of a shot. With `shotsFrom`, a shot
names only what is new. With `inTurn`, the old text goes, and then the new one comes at
the same place.
`src/math/parts.ts` has the parts of such a picture: a piece of a row, a jump over a
row, a piece of work with a name in it, words in a pill with a click area, the time on
a clock, the note at the bottom, the answer of the scene, and an arrow as a line.
`src/math/fields.ts` draws a record type: one row for each name, with a tile for a
field that is there and an empty place for a field that is absent.
`src/math/range.ts` is for neighbours in a row that a person selects: `rangeAfter`
gives the new range after a click.
`src/math/pages/` has the parts of a picture with pages, tables and frames.
`src/math/cards.ts` is for things that have cards: a box from its corner, a text at a
place in a box, and a line from a question to the card that must answer.
`src/math/recovery/` has what the scenes about a crash share: a disk and its repair, a
page, a line of the log, and a button.
`outsideOf` in `src/test/picture.ts` finds the parts that leave the picture. Use it
in the test of each flat scene.

The option `stage: { frame, camera, formula, caption, tall }` in `scene.ts`:

- `camera: "free"` has perspective, and the person turns it. `camera: "flat"` is
  fixed and looks straight down.
- With `formula: "picture"` the formula is at the top of the picture, in the
  middle. Keep that place free. On a phone, it is below the caption.
- With `caption: "picture"` the caption is one large sentence at the upper left
  of the picture. Keep that place free, and write at most about 35 letters. The
  picture then has the full width of the page. On a phone, the caption is below
  the picture. Do not use it together with `formula: "picture"`.
- While the scene plays, each caption goes softly in its last 0.4 seconds, and the
  next one comes softly in its first 0.6 seconds. If two captions start with the
  same two words or more, these words stay. A scene at rest shows all of the
  caption. Give a caption enough time: a test checks that a person can read it.
- A person who goes to a step while the film stands sees the first motion of the
  step, and then the film stands again. It stops at the first pause of the step, and
  a link to the step goes there. So give the first motion and the pause after it the
  same caption.
- With `tall: true` the picture has a second form for a phone: 4 wide and 5 high.
  There x goes from -40 to 40. The model gives a second `Drawing`, and
  `DrawingBoxes` and `DrawingPage` get it as `tall`. They show one of the two. If
  only the option or only the drawing is there, the scene stops with a message.

The scene id is permanent. Links and saved progress use it. It does not depend
on the folder name. A step id is used one time in a scene and has no `:`,
because a link can name a step.

## The look

A picture has no codes. Each mark is a name, a number, a row, or a line between
two equal numbers. So no picture needs a legend.

The colors are in `src/design/tokens.css`. Each color has one meaning:

| Token                | Color            | Meaning                                             |
| -------------------- | ---------------- | --------------------------------------------------- |
| `bg`                 | Wine             | The ground of each picture and of the page.         |
| `sym-1`              | Coral            | The first object, or the input.                     |
| `sym-2`              | Celadon          | The second object.                                  |
| `sym-3`              | Cream            | The answer, and only the answer.                    |
| `quiet-1`, `quiet-2` | Dark coral, teal | An object that is there, but not talked about now.  |
| `region`             | Plum             | A region or a surface. Never text or a thin line.   |
| `ghost`              | Dark wine        | An empty place.                                     |
| `grid`               | Grey wine        | A place that somebody else uses, outside the story. |
| `fg`, `muted`        | Light, rose      | Text, and quiet text such as the names of columns.  |
| `dark`               | Very dark wine   | Text on a bright surface.                           |

- A picture has at most two partner colors. There is no third one.
- A bright object is an object that the scene talks about now, or a finished part
  of the result. Light has no other meaning.
- A part of a formula has a color only if the same thing has it in the picture.
- There is one soft light from the upper left. A surface has no line around it,
  no gloss and no shadow.
- Large words, names, numbers and the letters of formulas are in Newsreader. Data
  and notes are in Hanken Grotesk. Both fonts have the SIL Open Font License 1.1.
  They are in the build, with their licenses in `public/licenses/`.
- The styles of text and their sizes are in `LABEL_STYLES`. Use few sizes in one
  picture, and at most one giant number. A thing that is not needed any more can
  get smaller, for example a table that has given all its rows.

## What each scene must pass

`src/scenes/every-scene.test.ts` and `e2e/scenes.spec.ts` run for every scene in
the manifest, without a change for a new scene. They check the rules that do not
depend on the topic:

- The words are full sentences at each moment and for each value of the person.
- A question is asked one time, waits for an answer, and the scene goes on. The
  answer stays after the question, and it does not go away and come back.
- Each control is offered at some moment. Each click area does something, and a
  second click on it takes the mark away.
- No text of the picture lies on another text or is cut, on a wide window and on
  a phone. In the tall form, no text is smaller than 11 pixels. The controls and
  the playback part keep their place when the words change.
- The text of the picture is clear against its ground, also the quiet text.
- The caption shows one time, and so does the formula.
- On a computer, a tablet and a phone, the picture, the caption, the field or the
  buttons for an answer and the playback part are in the window together. Beside
  or below a wide picture, the formula and the sliders are in the window too. In
  a very low window, a scroll shows all words. No formula is wider than its place.
- A scene at rest shows all of its caption, also at the first moment of a step.
- On a phone, the page does not scroll by itself: not during play, and not when
  the Tab key goes to the playback part.
- On a phone, the controls are directly below the words when the caption is in the
  picture and the scene has no formula.
- With the colors of a high contrast mode, the picture keeps its own colors.
- Without WebGL, the words and the playback part stay.
- The same moment always gives the same picture, and a link opens it.
- The start names the scenes to see first, and the end leads to the next scene.

They cannot see if a picture is true, or if it explains the concept. Write the
tests for the truth in `math.test.ts`, and look at the screenshots.

## Links

`#<id>` opens a scene, and `#scenes` opens the start page. The links in the app have
this form, so they work without a new load of the page.

`?scene=<id>` opens a scene too. Optional: `&t=<seconds>` or `&step=<step id>` for
the moment, and `&set.<parameter>=<value>` to take control of a parameter that
has a control. If an address has both forms, `#` wins.

A link with `t` or `step` always gives the same picture. Without them, the
scene opens where you stopped in this browser. A finished scene starts again.

The way from scene to scene follows the start page: the book, then the chapter, then
the scenes to see first, then the place. `src/scenes/path.ts` makes this order.

## Books

Put your books in `books/`. Git ignores them. The repository contains only
references to a book (book, chapter, pages), never its text or figures. See
`books/README.md`.
