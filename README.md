# striata

Guided 3D scenes that explain concepts from mathematics and physics books.

A scene is a directed explanation: it plays in steps, each step with a sentence
and a formula. You can stop it, go to any moment, turn the camera, and take
control of a parameter. The app runs in the browser only. There is no server.

Status: the parts for scenes, and two placeholder scenes that prove that the
parts work together: one in 3D and one flat. The visual style is in the tokens
of `src/design/tokens.css`.

## Commands

Use Node 26 (see `.node-version`) and pnpm. Node 22 (22.12 or later) and
Node 24 also work.
The pnpm version is pinned in `package.json`.

| Command          | What it does                                                 |
| ---------------- | ------------------------------------------------------------ |
| `pnpm install`   | Installs the dependencies.                                   |
| `pnpm dev`       | Starts the app with hot reload.                              |
| `pnpm build`     | Type check, then production build to `dist/`.                |
| `pnpm lint`      | Biome: format, lint, and the import rules.                   |
| `pnpm lint:fix`  | The same, and applies the safe fixes.                        |
| `pnpm typecheck` | TypeScript, all sub-projects.                                |
| `pnpm test`      | Unit and property tests (Vitest and fast-check).             |
| `pnpm test:deep` | The same tests with 5000 random cases for each property.     |
| `pnpm e2e`       | Builds the app, opens each scene in Chromium, and checks it. |
| `pnpm check`     | All of the checks above.                                     |

Before the first `pnpm e2e`, run `pnpm exec playwright install chromium` one
time. `pnpm e2e` writes one screenshot for each step of each scene to
`artifacts/screenshots/`. They are for review by eye. The tests do not compare
them with stored pictures.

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

| Kind     | What the person does                               | Value                      |
| -------- | -------------------------------------------------- | -------------------------- |
| `slider` | Moves a slider.                                    | A number in a range.       |
| `toggle` | Sets a switch.                                     | 0 or 1.                    |
| `choice` | Selects one of some options.                       | The index of the option.   |
| `answer` | Types a whole number, as the answer to a question. | A whole number in a range. |
| `direct` | Clicks or drags in the picture itself.             | A number in a range.       |

A step or a beat lists the controls that it offers. A value from the person
counts only where its control is offered. When the time moves to a moment that
does not offer the control, the value is dropped.

A beat with `ask` is a **question**: the scene shows the question and waits for
the time of the beat. The person types an answer or selects "Show me", and the
scene goes on. An answer is not control of the picture: it stays when the
person gives control back.

A parameter with `snap: true` is a whole number with a discrete meaning, such as
an index or a switch. It does not move smoothly. It has its new value for the
whole beat.

## Structure

```
src/
  math/        Shared pure mathematics. No graphics, no browser.
               `math/drawing.ts` has the parts of a flat picture.
  timeline/    Pure: steps, interpolation, takeover, playback state.
  scenes/      One folder for each scene, the scene types, and the manifest.
               `every-scene.test.ts` runs for every scene in the manifest.
  stage/       The 3D stage. The only place that uses three.js and React Three Fiber.
               Also the page elements that lie on the picture: text, lines and click areas.
  ui/          Page parts: formula (KaTeX), caption, transport, controls.
  player/      The state of one playing scene (Zustand) and the clock.
  storage/     The only place that saves data. Browser storage is behind an interface.
  design/      Design tokens as CSS variables. The page and the 3D stage both read them.
  app/         Scene list, scene loading, links.
  test/        Helpers for tests.
e2e/           Browser tests. scenes.spec.ts runs for every scene in the manifest. A scene can have its own file.
books/         Your local books. Git ignores the contents.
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

## Add a scene

1. Copy a placeholder scene from `src/scenes/` to a new folder:
   `placeholder-rotation` for a 3D picture, `placeholder-squares` for a flat
   picture.
2. `math.ts`: the parameter type, the model type, and `model(params)`. Write
   property tests in `math.test.ts`. If the file gets too long, put more pure
   files in a folder `math/`.
3. `symbols.ts`: give each quantity a color token. Use the same token in the
   view and in the formulas. Color is the link between a symbol and its shape.
4. `view.tsx`: draw the model with the parts from `src/stage`. The page parts
   that lie on the picture are in `overlay.tsx`.
5. `scene.ts`: the id, the title, the source, the parameters, and the steps.
6. Add one entry to `src/scenes/manifest.ts`.

For a flat picture, the model gives a `Drawing` (see `src/math/drawing.ts`):
boxes, lines, dots, text, and areas for a click. All of them use the same places:
x to the right and y down, from the middle of the picture, in hundredths of the
picture height. `DrawingBoxes` and `DrawingPage` from `src/stage/Drawing.tsx`
draw it, so the scene has no drawing code of its own.

The option `stage: { frame, camera, formula }` in `scene.ts`:

- `camera: "free"` has perspective, and the person turns it. `camera: "flat"` is
  fixed and looks straight down.
- With `formula: "picture"` the formula is at the top of the picture, in the
  middle. Keep that place free. On a phone, it is below the caption.

The scene id is permanent. Links and saved progress use it. It does not depend
on the folder name. A step id is used one time in a scene and has no `:`,
because a link can name a step.

## What each scene must pass

`src/scenes/every-scene.test.ts` and `e2e/scenes.spec.ts` run for every scene in
the manifest, without a change for a new scene. They check the rules that do not
depend on the topic:

- The words are full sentences at each moment and for each value of the person.
- A question is asked one time, waits for an answer, and the scene goes on. The
  answer stays after the question, and it does not go away and come back.
- Each control is offered at some moment. Each click area does something.
- No text of the picture lies on another text or is cut. The controls keep their
  place when the words change.
- On a tablet and on a phone, the picture, the caption and the playback part are
  in the window together.
- The same moment always gives the same picture, and a link opens it.

They cannot see if a picture is true, or if it explains the concept. Write the
tests for the truth in `math.test.ts`, and look at the screenshots.

## Links

`?scene=<id>` opens a scene. Optional: `&t=<seconds>` or `&step=<step id>` for
the moment, and `&set.<parameter>=<value>` to take control of a parameter that
has a control.

A link with `t` or `step` always gives the same picture. Without them, the
scene opens where you stopped in this browser.

## Books

Put your books in `books/`. Git ignores them. The repository contains only
references to a book (book, chapter, pages), never its text or figures. See
`books/README.md`.
