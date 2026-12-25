---
name: research-pictures
description: Use before any storyboard or scene work, each time a book section or a topic comes in. Finds the best way to draw each idea of the section and writes one research file.
---

# Research the pictures for a section

Input: a book section, or a topic. Output: `research/<section>/README.md`, with
sketches. The scene work starts after the owner of the project has chosen a
picture for each open idea.

The goal is the picture that teaches the idea best. It is not the picture that
most people use. **"Common" tells you where to look. It is never a reason to
choose.** A common picture can be wrong: circles for a join are the example.

## 1. Split the section into ideas

The unit is the idea, not the topic. For each idea, write:

- the idea in one sentence,
- its objects, its operations, and what stays the same,
- the picture that you would draw now, before any search. At the end, this shows
  what the research changed.

One idea answers one question. If one step causes the other, keep both in one
idea. Two ideas that people confuse get a note: draw them on the same data, one
after the other. An idea that needs no picture gets the answer "no picture".

## 2. Read what is known already

- `research/choices.md`: the earlier choices and their reasons.
- `references/learning-rules.md` in this skill: general results about pictures,
  motion and questions. Do not research them again.
- The other files in `research/`: the same structure can be there already.

## 3. Research from three sides

Start three agents in parallel, if you can start agents. Otherwise do the three
parts one after the other. Give each agent the ideas from step 1, the rules of
evidence below, and a limit: at most 15 findings and 40 opened pages.

For one small idea, do all of it yourself, with one limit for the three parts
together: at most 12 findings and 20 opened pages. The check in step 4 is extra.

**A. Learners.** What do learners get wrong in this topic, with numbers? Which
pictures were tested with learners, and what was the result? Look for results
of zero and for negative results with the same effort. After three searches
without a study, write "no study found" and go on.

**B. Practice.** How do good books, courses, tools and papers draw it? What
faults are documented for each picture? Look for the people who argue against
the usual picture.

**C. Structure.** Describe each idea without the words of its topic: sets on a
line, all pairs, groups with the same key, a tree, a state that changes in time.
Then search how *other* fields draw this structure, and what was tested there.
After that, make your own candidates, and attack the best one: find the case
where the picture breaks, and count or calculate it. This side found the most
new pictures in the first run. Do not leave it out.

### Rules of evidence

- Cite only a source that you opened. A search result is not a source. Some tools
  give a summary of a page and not the page itself: ask for exact quotes.
- Give each finding one label:
  - **measured**: people were tested. Give the number of people, the result,
    and the main weakness.
  - **practice**: somebody draws it this way. This shows that it exists, not that
    it works.
  - **calculated**: a proof or your own calculation. Give the method.
  - **argument**: a reason, from a source or from you. Say which.
- Say if you read the full text, a part, or only the abstract.
- If you find nothing, write "no study found". Do not fill the gap.
- A test with experts, with text, or with other data is indirect evidence. Say so.
- Do not copy text or figures from a book or a page into the repository.
- Do not put a name, an address or a project name into a search.

## 4. Check

Give the findings that a recommendation depends on to one agent that did not
write them. It opens each source again and tries to refute the claim: is the
number there, does the source say this, is the claim stronger than the source?
Correct or remove what fails. In the first run, 33 of 165 findings needed a
correction, so do not skip this step.

If you work alone, open these sources again yourself. Ask for the exact quote, the
unit of each number, and the conditions of the test. Write in the file that the
check was not independent.

If you can run code, check each number of the example data with a script.

## 5. Filter with the structure rule

Decide in this order:

1. What is the one idea?
2. What are its objects and operations, and what stays the same?
3. Which picture has the same structure? What you can do in the picture must
   match what you can do in the idea.
4. 2D or 3D follows from question 3. It is not a separate choice. A third axis
   must carry information that the flat picture cannot show.

Then compare the candidates that pass:

- Is the set or the object that the question asks about visible as one thing?
- Does the picture show the usual error, or does it hide the error?
- Does it still work in the special cases: empty, equal values, many to many?
- What does it suggest that is false: an order, a distance, a size, a direction?
- Does the example show a rare case as if it were the normal case?
- Can it change into the next picture without a jump?

The visual language is the same in all scenes: one color for one object, one
motion for one operation. The style is close to 3Blue1Brown.

## 6. Sketch

An idea is open if two candidates pass the filter, or if the recommended picture is
new. Draw the best two candidates of each open idea on the same small example data,
as SVG files next to the research file. Use the colors that are in
`src/design/tokens.css` now, not the colors of an older sketch. A script writes the
SVG and takes the numbers from the data. The script is scratch work: do not commit
it. Then render the sketches with Playwright and look at them.

If only one candidate passes the filter, draw one and write why the others
failed. Do not add a weak second sketch only to have two.

A model that looks at a sketch can find a defect, such as text that overlaps. It
cannot tell you which sketch teaches better.

## 7. Write the research file

One folder for each section: `research/<short name of the section>/README.md`.
Use `research/relational-algebra-2.6/README.md` as the example. The file starts
with:

```
---
section: <book, chapter, pages>
scenes: [<id of each scene that this research is for>]
date: <year-month-day>
---
```

If you do not know the pages, write "pages not recorded". Do not guess.

List the ids of the planned scenes too. Then one part for each idea, with the
heading `## Idea <number>: <name>` and these six fields, each at the start of a
line:

`**Idea.**` `**Structure.**` `**Usual errors.**` `**Candidates.**`
`**Evidence.**` `**Recommendation.**`

Start the file with the result: the recommended picture for each idea, which ideas
are open, and what the research changed.

The test `src/scenes/research.test.ts` fails if a scene has no research file or if a
field is missing. The test cannot see if the research is good.

## 8. Let the owner choose

Show the two sketches of each open idea, the recommendation, and the strength of
the evidence in one line. Say plainly if the evidence is only an argument. Do not
start the scene before the choice.

After the choice, add one line to `research/choices.md`: the date, the idea, the
sketches, the choice, and the reason. The repository is public, so write no names and
no private details. If a choice shows that a rule in this file is wrong, propose a change of the rule.
