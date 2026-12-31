# Rules for work in this repository

Read `README.md` first: it gives the idea, the structure, and the commands.

## Before a scene

A new section or topic starts with research, not with a storyboard and not with
code. Follow `.claude/skills/research-pictures/SKILL.md`. It gives one file in
`research/`, and the owner chooses the pictures from it. A scene without a
research file fails in `pnpm test`.

After the choice, follow `.claude/skills/build-scene/SKILL.md`. It has the steps from
the storyboard to the pull request, and the six points that make a scene ready.

## Rules for a scene

- `math.ts` is pure. No imports from React, three.js, or the app. All geometry
  and all numbers that the scene shows come from `model(params)`.
- `view.tsx` draws the 3D part of the model, or the boxes of a flat drawing, and
  calculates nothing. A flat scene without boxes has no `view.tsx`. `Math` is
  blocked in the `.tsx` files of a scene. If the view needs a number, add it to
  the model.
- `overlay.tsx` draws the text, the lines and the click areas on the picture. It
  also calculates nothing: the model gives each place, each text and the values
  that a click sets. For a flat picture, the model gives a `Drawing`, and the
  parts in `src/stage/Drawing.tsx` draw it.
- A value from the person reaches the scene only through a control of a
  parameter. A click in the picture sets a `direct` control, or the answer that
  the scene asks for, with `useControl`.
- A discrete parameter (an index, a switch) has `snap: true`.
- The picture is a function of `(t, overrides)` only. No `useFrame` animation,
  no timers, no local state that changes the picture, no random numbers.
- A scene imports only from `src/stage`, `src/ui`, `src/math`, `src/timeline`,
  `src/design`, `src/scenes/define.ts`, and its own folder. Its test files can
  also import from `src/test`. If a part is missing in `src/stage`, add it
  there.
- Colors come from the tokens in `src/design/tokens.css`. No color literals in
  a scene. One quantity has one token, in the picture and in the formula.
- Follow "The look" in `README.md`. No codes and no legend: each mark is a name,
  a number, a row, or a line between two equal numbers. At most two partner
  colors. Cream (`sym-3`) is only for the answer.
- An object that the scene talks about is bright, and so is a finished part of the
  result. The others are quiet. Text on a bright surface has the token `dark`.
- The scene id never changes after the scene is merged.
- Each step and each beat has a caption. Write captions as full sentences. A
  caption can show a number from the model, but it must not calculate.
- Do not copy text or figures from a book into the repository. Refer to the
  book with `source` in `listing.ts`.
- `listing.ts` has the facts of a scene: id, title, question, source, scenes to see
  first, place and length. Do not write them a second time in `scene.ts`.

## Tests

- Mathematics: property tests with `test.prop` from `@fast-check/vitest`. Use
  the number generators in `src/test/arbitraries.ts`. Compare with the helpers
  in `src/test/approx.ts`.
- When you add a property, break the code on purpose one time and make sure
  that the test fails.
- A rule that every scene must pass goes in `src/scenes/every-scene.test.ts` or
  in `e2e/scenes.spec.ts`, not in the tests of one scene.
- Do not skip a test and do not weaken an assertion to get a pass.

## Before you finish

Run `pnpm check`. It runs the tests of the scenes that your change can reach.
Then look at the screenshots in `artifacts/screenshots/`: a test cannot tell you
that a picture explains the concept.

If the machine has a Chromium already and must not download one, set
`PW_CHROMIUM_PATH` to its path before `pnpm e2e`.

## Text

Write comments, captions, and documents in simple, short sentences.
