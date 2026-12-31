---
name: build-scene
description: Use to build a scene after its picture is chosen, or to check if a scene is ready. The steps go from the storyboard to the merged pull request, with the six points of the ready test.
---

# Build a scene from its chosen picture

Input: one idea with a chosen picture in `research/`. If there is no research file, stop
and follow `.claude/skills/research-pictures/SKILL.md` first. Output: a scene on `main`
that passes the ready test.

## The ready test

A scene is ready when all six points are true. Read them before you start: points 1 to 4
decide how you build it.

1. **One idea.** The research file has the question of the scene and its answer, each in
   one sentence.
2. **True.** A test calculates each number of the picture in a second way. A second reader
   compares each sentence on the screen with the pages of the book and finds no error.
3. **Clear.** A reader who did not see the plan watches the scene one time. Then the reader
   says the idea in one sentence and answers one question with new data.
4. **You can test the idea in the picture.** At the end, a click or a value changes the
   picture, and the result follows from the idea.
5. **Clean.** `pnpm check` passes on GitHub. Somebody looked at each step on a wide screen
   and on a phone. The scene is at most 2 minutes long.
6. **It is on `main`**, and on the one page that has all scenes.

If the reader of point 3 is a program, the point is weak: it finds a scene that confuses,
and it cannot prove that a scene teaches. Write "read by a program" in the pull request.

## 1. Read before you write

- The research file of the section and its `choices.md`, `CLAUDE.md`, and "The look" and
  "Add a scene" in `README.md`.
- The pages of the book again, with your own eyes. Write down each condition, exception and
  "only if". The easiest way to be wrong is to leave one of them out.
- One finished scene with the same kind of picture, from `math.ts` to `math.test.ts`.
- `src/math/` for parts that exist: tables, cuts, look-up lines, soft motions. The same
  structure gets the same picture, the same color and the same motion. If two scenes need a
  part, it belongs in `src/math/` or `src/stage/`, not in both scenes.

## 2. Write the storyboard

No code yet. Make one table with a row for each beat: the time, the full caption, what the
eye sees, what moves, and which control is there. Then read only the captions from top to
bottom. They must tell the idea without the picture, and the picture must tell it without
them.

- **Start with a case, not with a definition.** Small real data, and a question that a
  person can understand before the first technical word. Name the idea after it is seen.
- **Show what goes wrong without the idea.** Then the rule has a reason.
- **Show the usual error of learners** from the research file, and what happens because of
  it.
- **Let the person decide one time before the answer comes**, with a question beat (`ask`),
  if there is a step at which many people are wrong. Do not give the answer away in the
  name of the step.
- **End with the picture in the hands of the person** (point 4). Each value that the person
  can set gives a true picture and a true sentence. This includes the boring cases: nothing
  changes, everything is equal, nothing is left.
- **No code to learn.** Each mark is a name, a number, a row, or a line between two equal
  numbers. A picture where an angle was the id looked good and failed: a learner did not
  understand it after two explanations.
- **One thing moves at a time**, and the caption speaks about this thing.
- Use the same small world as the scenes near it, for example the pilots and their flights.
  Our data are our own. Never take the data, the numbers or the sentences of the book.
- Most scenes have 5 to 7 steps and 45 to 110 seconds. A caption in the picture has at most
  about 35 letters. If the idea does not fit in 2 minutes, it is two ideas.

## 3. Write the model and its tests

- `math.ts` first, without any picture: the data, and the functions that calculate the
  result. Then the story: which state belongs to which parameters. Then the drawing, in the
  wide form and in the tall form for a phone. If the file is long, use a folder `math/` with
  one file for each of the three.
- **The second way** (point 2). Calculate each result again in the test, from the definition
  in the book, with a slow method that has nothing in common with the scene: all orders, all
  pairs, all subsets. Do not copy a number from the output of the scene into the test.
- **The words too.** Each caption that says something about the data gets a test that asks
  the model. Do it for each value that a person can set, not only for the values of the
  steps. "No copy" over a picture of a copy passed all other tests in an earlier scene.
- **Nothing gets lost.** Test that no row, no page and no line disappears or appears during
  a motion without a reason, and that nothing leaves the picture (`outsideOf`).
- For each property, break the code on purpose one time and see the test fail.

## 4. Look at it

`pnpm look <scene id>` writes sheets with frames for a computer and for a phone, and
`words.txt` with all sentences and their times, to `artifacts/look/<scene id>/`. Look at
every sheet. Then look at each fast motion closely, for example with
`--from 12 --to 14 --every 0.1`.

The tests see text that lies on text, and text that is cut. They do not see:

- a picture that is false for half a second in the middle of a motion,
- an object that jumps, blinks, or goes through another one,
- a bright object that nobody talks about, or the answer in its color before the answer,
- a caption that speaks about something that is not there yet, or that has gone,
- the eye on the left while the change is on the right,
- a phone form that has the same parts as the wide form, but does not show the idea.

## 5. Let others read it

Start three readers in parallel, if you can start agents. None of them wrote the scene.
Prepare the question with new data and its answer before the readers start.

- **Facts.** Input: `words.txt`, the sheets, and the pages of the book. For each sentence:
  true, false, or true only under a condition, with the place in the book. The reader also
  compares each sentence with the picture at that moment, and tries to refute it.
- **A new reader.** Input: the sheets in their order, one time, and nothing else. No plan,
  no research file, no code, no title of the idea in your message. The reader says the idea
  in one sentence, answers the question with new data, and names each moment that was not
  clear.
- **Code.** Input: the diff and `CLAUDE.md`. Wrong results, broken rules, parts that exist
  already.

Correct what they find. A wrong answer of the new reader is a fault of the scene, not of
the reader. After a correction, look again, and give the changed moments to a new reader:
the first one knows the answer now. A correction can bring a new error.

If you cannot start agents, do the three parts yourself, from the sheets and not from the
code. Then write in the pull request that no second reader checked it.

## 6. Pull request and merge

1. One pull request has one scene, or two that need each other. It changes the folder of the
   scene, the research file and one row in `choices.md` beside it. A change in a shared part
   goes first, in its own small pull request, because other scenes are built at the same time.
2. Merge `main` into your branch. A missing new field in a file shows no conflict, so run
   the checks on the merged state: `pnpm check`. It tests only the scenes that your change can
   reach, so for one scene it takes about two minutes. GitHub does the same for the pull
   request, in Chromium and in WebKit, and tests all scenes on `main` after the merge.
3. The text of the pull request has the question, the answer in one sentence, what a person
   can do at the end, and the six points with one line each: how it was checked, or why it is
   still open. The repository is public: no private data, and no text or figure of the book.
4. Merge when the check with the name `check` is there and green on the newest commit, and if
   the owner allowed it. It comes last, after all parts, so other green parts alone say nothing.
   If `main` changed in between, merge it on your machine and run `pnpm check` on the result.
   If the change was in a shared part that your scene uses, push the merge and wait for a new
   check.
5. Look at the check of `main` after your merge. If it is red because of your change, repair it
   before you do something else.
6. Bring the one page with all scenes up to date, and open the new scene there one time.
   `pnpm build:page` makes that page from the newest `main`.

If the owner changes something after that, look for the same fault in the other scenes. If
it is a rule, write it here.
