# striata

Guided 3D scenes that explain concepts from mathematics and physics books.

A scene is a directed explanation: it plays in steps, each step with a sentence
and a formula. You can stop it, go to any moment, turn the camera, and take
control of a parameter. The app runs in the browser only. There is no server.

Status: skeleton with one placeholder scene. The first real concept and the
visual style are not decided yet.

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

## Structure

```
src/
  math/        Shared pure mathematics. No graphics, no browser.
  timeline/    Pure: steps, interpolation, takeover, playback state.
  scenes/      One folder for each scene, the scene types, and the manifest.
  stage/       The 3D stage. The only place that uses three.js and React Three Fiber.
  ui/          Page parts: formula (KaTeX), caption, transport, sliders.
  player/      The state of one playing scene (Zustand) and the clock.
  storage/     The only place that saves data. Browser storage is behind an interface.
  design/      Design tokens as CSS variables. The page and the 3D stage both read them.
  app/         Scene list, scene loading, links.
  test/        Helpers for tests.
e2e/           Browser tests. They run for every scene in the manifest.
books/         Your local books. Git ignores the contents.
research/      One folder for each book section: which pictures were compared, and why one was chosen.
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

1. Copy `src/scenes/placeholder-rotation/` to a new folder.
2. `math.ts`: the parameter type, the model type, and `model(params)`. Write
   property tests in `math.test.ts`.
3. `view.tsx`: draw the model with the parts from `src/stage`.
4. `symbols.ts`: give each quantity a color token. Use the same token in the
   view and in the formulas. Color is the link between a symbol and its shape.
5. `scene.ts`: the id, the title, the source, the parameters, and the steps.
6. Add one entry to `src/scenes/manifest.ts`.

The scene id is permanent. Links and saved progress use it. It does not depend
on the folder name.

The browser tests run for the new scene without a change.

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
