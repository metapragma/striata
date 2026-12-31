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
choose.** A common picture can be wrong: two circles for a join are the example.

`research/relational-algebra-2.6/README.md` is the example of a finished file. It is
called "the first research" below. That run had no limits, so it is longer than you
need.

## 1. Split the section into ideas

The unit is the idea, not the topic. For each idea, write:

- the idea in one sentence,
- its objects, its operations, and what stays the same,
- the picture that you would draw now, before any search. Save it as the first
  candidate: "Before the search: ...". At the end, this shows what the research
  changed.

One idea answers one question. If one step causes the other, keep both in one
idea. If people confuse two ideas, draw them on the same data and show them side
by side. An idea that needs no picture gets the recommendation "no picture", with
the reason.

## 2. Read what is known already

- `research/*/choices.md`: the earlier choices and their reasons, one file for each
  section of a book. Read all of them (`cat research/*/choices.md`), because a reason is
  often true for other sections too.
- `references/learning-rules.md` in this skill: general results about pictures,
  motion and questions. Do not research them again.
- The other files in `research/`: the same structure can be there already.

## 3. Research from three sides

Start three agents in parallel, if you can start agents. Otherwise do the three
parts one after the other. Give each agent the ideas from step 1 without your own
first picture, the rules of evidence below, and a limit: at most 15 findings and
40 opened pages.

For one small idea, do all of it yourself, with one limit for the three parts
together: at most 12 findings and 20 opened pages.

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
After that, make your own candidates. Attack your best one and the most common one
in the same way: find the case where the picture breaks, and count or calculate it.
In the first research, this side found the most new pictures. Do not leave it out.

### Rules of evidence

- Cite only a source that you opened. A search result is not a source. Some tools
  give a summary of a page and not the page itself: ask for exact quotes.
- Give each finding one label:
  - **measured**: people were tested. Give the number of people, the result,
    what it was compared with, and the main weakness.
  - **practice**: somebody draws it this way. This shows that it exists, not that
    it works.
  - **calculated**: a proof or your own calculation. Give the method.
  - **argument**: a reason, from a source or from you. Say which.
- Say if you read only a part or only the abstract.
- If you find nothing, write "no study found". Do not write "no study exists".
- A test with experts, with text, or with other data is indirect evidence. Say so.
- Do not copy text or figures from a book or a page into the repository.
- Do not put private data into a search or a URL: no name or address of a person
  who works on this project, and no name of this project. The author or the title
  of a published source is allowed.

## 4. Filter with the structure rule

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
- Does a rule in `references/learning-rules.md` speak against it? Name the rule.

End each candidate with one verdict: "Passes.", "Passes for the question ..." or
"Fails: ...". This is also true for "Before the search". If the same picture is in the
list again, the verdict there is enough.

The recommendation needs a reason from the structure or a measured result.
"Practice" alone is not enough. That nobody has tested a picture is not a point
against it. If a measured result and the structure rule disagree, show both to the
owner.

An idea is **open** if two or more candidates pass for the same question, or if the
recommended picture is new. "Passes." means for each question of the idea. Candidates
that pass for different questions, and that are all in the recommendation, do not make
the idea open. "New" means: no source that you opened draws this idea this way.

Use the same color for the same object and the same motion for the same operation as
in the earlier scenes and research files.

## 5. Sketch

Draw the best two candidates of each open idea on the same small example data, as
SVG files next to the research file. If only one candidate passes, draw this one. Do
not add a weak second sketch only to have two. An idea that is not open needs no
sketch, if words make the picture clear.

Use the colors that are in `src/design/tokens.css` now, not the colors of an older
sketch. A script writes the SVG and takes the numbers from the data. The script is
scratch work: do not commit it. Then render the sketches with a scratch script
(`chromium` from `@playwright/test`) and look at them. If there is no browser, start
it with `executablePath` and the path of an installed Chromium.

A model that looks at a sketch can find a defect, such as text that overlaps. It
cannot tell you which sketch teaches better.

## 6. Write the research file

One folder for each section: `research/<short name of the section>/README.md`. The
file starts with:

```
---
section: <book, chapter, pages>
scenes: [<id of each scene that this research is for>]
date: <year-month-day>
---
```

If you do not know the pages, write "pages not recorded". Do not guess. Write at
least one scene id, in one line and without quotes. If the scene does not exist yet,
choose its id now, for example `hash-join`. A planned id can change until the scene
is merged.

Then write, in this order:

1. The result as a table: the idea, the recommended picture, the strength of the
   evidence, the choice ("Not open" or "Open: A or B"). The strength must agree with
   the field "Evidence" of the idea.
2. What the research changed.
3. The example data in full, as small tables. It must be our own data, not the data
   of the book.
4. One part for each idea, with the heading `## Idea <number>: <name>` and these six
   fields, each at the start of a line: `**Idea.**` `**Structure.**`
   `**Usual errors.**` `**Candidates.**` `**Evidence.**` `**Recommendation.**`

The test `src/scenes/research.test.ts` fails if a scene has no research file or if a
field is missing. The test cannot see if the research is good.

## 7. Check the finished file

Give the finished file to one agent that did not write it. It opens each linked source
again and tries to refute each claim. Is the number there? Is it the number for this
question, and against what? Does the source also have a result that speaks against us?
Is the sentence stronger than the source? It also compares the result table with the
parts below it, and it calculates each number of the example data again with a script.

Correct what fails. If a correction changes a verdict, go back to step 4. Then check
the changed sentences one more time: a correction can bring a new error.

Do not skip this step. In the first research, 33 of 165 findings needed a correction.
After that, a check of the finished text still found 12 claims that did not agree with
their source, because the text was shortened.

If you work alone, open the sources again yourself, and write in the file that the
check was not independent.

## 8. Let the owner choose

Show the result table with all ideas. For each open idea, show the sketches, the
recommendation, and the strength of the evidence in one line. Say plainly if the
evidence is only an argument. For each idea that is not open, say in one line why the
other candidates failed, so that the owner can open it again. Do not start the scene
before the choice.

After the choice, write it into the column "Choice" of the research file. Then add one
line to `choices.md` in the same folder: the date, the idea, the candidates, the choice,
and the reason. The reason is more important than the choice. If the folder has no such
file, copy the head of one from another section. The repository is public, so write no
names and no private details. If a choice shows that a rule in this file is wrong,
propose a change of the rule.
