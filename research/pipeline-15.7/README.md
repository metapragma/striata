---
section: Database System Concepts, 7th edition, sections 15.7.1 and 15.7.2 (pages 724 to 730)
scenes: [row-by-row]
date: 2026-12-31
---

# Pipeline: how to draw "one row goes all the way"

This is one small idea, so one maker did the three parts of the research, with one limit for all of
them. Programs opened the pages and gave quotes. The conditions of the idea come from notes that
another reader made with the book. The sentences of the scene are not compared with the pages yet.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. One row goes all the way | The same rows two times, side by side. Each operation is one place to the right. One clock with 9 steps is below both, and it marks the steps that give an answer. Then a sort comes to the end of the plan | Calculated: all steps. That it teaches better: argument. General results speak for two cases side by side | **Open: the places with a clock or lines over time.** Chosen: the places with a clock. The owner left the choice to the recommendation, and can still change it |

**No study was found that tests a picture of this idea with learners.** The recommendation is a reason,
not a proof.

What the research changed:

- The first picture had three operations one above the other, and marks for the first answer. It did not
  show that the work is the same. The two orders do exactly the same 9 steps. Only the order of the
  steps is different. So one clock for both is the center of the picture.
- "Row by row is faster" is false in the example. The work ends at the same step. Only the first
  answer comes sooner. On a disk there is one more difference: the rows that wait must be written and
  read again. So the scene says "the moves are the same", and not "the work is the same".
- The sort is not a third order. It is one operation that makes "row by row" wait. The last flight of the
  table is the first one in the sorted answer, so no answer can come before the last row.
- A first plan had a third operation, "select name and code". It adds steps and no idea, so it is out.

### Example data

The data is our own. The flights and the pilots are the ones of the join scene.

| Row | id | code | day | pilot |
| --- | --- | --- | --- | --- |
| 1 | 10 | OS1 | Mon | Ada |
| 2 | 10 | OS2 | Fri | Ada |
| 3 | 20 | LM7 | Mon | Bo |
| 4 | 40 | OS1 | Fri | Dara |
| 5 | 50 | KV3 | Tue | Eli |
| 6 | 50 | KV4 | Fri | Eli |

The question: which flights are on Friday, and who flies them? There are two operations: "where" tests
the day, and "join" looks up the pilot of the id. A third one can come at the end: "order by code".

After the join, a card shows the name in place of the id, and the code. The day is not needed then.

One step is one operation for one row. The scene calls it a "move", because the player of the scene has
steps too. "Where" has 6 steps. "Join" and the sort have one step for each
row that passed.

| Condition | Sort | All steps | Answers, operation by operation | Answers, row by row |
| --- | --- | --- | --- | --- |
| day = Fri | no | 9 | 7, 8, 9 | 3, 6, 9 |
| day = Fri | by code | 12 | 12, 12, 12 | 12, 12, 12 |
| day = Mon | no | 8 | 7, 8 | 2, 5 |
| day = Mon | by code | 10 | 10, 10 | 10, 10 |
| code = KV4 | no | 7 | 7 | 7 |
| code = KV4 | by code | 8 | 8 | 8 |

A sort is finished with all rows at the step in which it takes the last one. To give a sorted row out
is not counted as a step. Row by row, the sort takes its rows at the steps 4, 8 and 12. The sorted
answer for Friday is KV4, OS1, OS2.

## Idea 1: One row goes all the way

**Idea.** If no operation waits for all of its input, a row can go through all operations before the
next row starts. Then the first answer comes with the first row that passes. A full sort must wait for
the last row, so the pipeline ends in the sort, and a new one starts behind it.

**Structure.** Without the words of the topic: a table of small jobs, with one line for each thing and
one column for each stage. A job can start when the job at its left is finished. The jobs can be done
column by column, or line by line. The number of jobs is the same. Some stages are a wall: no job
behind the wall can start before all jobs in front of it are finished. Objects: things, stages, steps.
Operations: do the next job; change the order of the jobs; put a wall in. The same: the set of the
jobs, and the answer.

**Usual errors.**

- "All at once is faster." A teacher of work methods writes that he expected the batch to be the
  fastest way to fill 10 envelopes ([Lean Simulations](https://www.leansimulations.org/2012/06/envelope-stuffing-one-piece-flow.html),
  practice). It is one person who tells his own expectation. After three searches, no study was found
  that counts what learners of databases expect.
- "Row by row is faster." For the end of the work this is not true if a waiting row costs nothing. In
  the example, both orders end at step 9 (calculated). The last answer can come sooner: with "day = Mon"
  at step 5 and not at step 8. After it, row by row only tests rows that do not pass.
- "A sort takes all rows and gives all rows at one time." A sort can take its rows one after the other
  and give them one after the other. Only the middle must wait: the merge starts after the last input
  row (page 728 of the book, from the notes).
- "Row by row always gives an early answer." If only the last row matches, the first answer comes at
  the end in both orders (calculated).
- "Each sort waits for the last row." This is true for a full sort. If the rows already come in groups, a
  system can sort one group after the other and give answers sooner. One database calls this an
  incremental sort ([PostgreSQL](https://www.postgresql.org/docs/current/using-explain.html)).
- "Without a sort, no operation waits." A hash join waits too: for one of its tables, or for both when
  they do not fit in memory (from the notes). The scene has a look-up join, which does not wait.

**Candidates.**

- Before the search: three operations one above the other. At the left all rows pile up between them, at
  the right one row climbs through all. Passes for the question "where do rows wait". It has no place
  for time, so a person must remember when the first answer came.
- The places with a clock: `lanes.svg`. Passes.
  - A row stays at its height and goes one place to the right with each operation. So the place says
    which operations are finished.
  - The rows that wait are the bright rows between two operations. At the left there are three, and at
    the right there is never more than one.
  - The clock has one line for each order, with the same 9 steps. A step that gives an answer is cream.
    The first cream step is the first answer, and the end of the line is the end of the work. Both can be
    compared by their place.
  - With a sort, the rows stand in the last place without the color of the answer, until the last one is
    there. A line behind the sort shows where the pipeline ends.
- Lines over time: `time.svg`. Time goes to the right, and the operations are levels. Passes. It is the
  drawing of a railway: each row is one line, and a level part of the line is a row that waits. It shows
  the full story in one still picture. But the rows are only lines there, so a person does not see what
  an operation does with a row, and the levels of three lines lie on each other.
- The tree of a plan with arrows for "give me the next row". Passes for the question "who asks whom".
  It does not show the time. A lecture has numbers for the first steps in such a tree
  ([MIT](https://dsg.csail.mit.edu/6.5830/lectures/lec6.pdf)).
- Pipes with water. Fails: water comes out at the end while more goes in, but there are no single rows,
  and a wall in a pipe stops the flow for ever. A sort only waits.

Attack on the places with a clock:

- Two panels side by side can look like two machines that work at the same time, or like a race. The
  clock counts steps and not seconds, and the words say that both orders end at the same step.
- One step for each row and operation is not the cost of a real system. A look-up can cost much more
  than a test. This changes the length of the steps. It does not change the order of the first answers:
  row by row, each step before the first answer is also there in the other order.
- The scene must not say that the system gives answers earlier to the person in each case. A program
  can still collect them. The scene speaks about the plan.
- In a real system, blocks of rows can go through the plan together. This is a middle way: a small pile.

**Evidence.**

- Calculated: the steps of the table above, with a script that does the steps one by one.
- Calculated: "row by row" never gives its first answer later. The steps that must come before the first
  answer are: the tests of all rows up to the first match, and the other operations for this row. Each
  order must do these steps. "Row by row" does nothing else before.
- Practice: a lecture says that a system "tries to process each tuple through as many operators as
  possible before retrieving the next tuple", and that "some operators consume all inputs before
  emitting". It names sorting and aggregation ([MIT](https://dsg.csail.mit.edu/6.5830/lectures/lec6.pdf)).
- Practice: the documentation of a database has a number for this wait. The start-up cost is the time
  "before the output phase can begin", for example "to do the sorting in a sort node"
  ([PostgreSQL](https://www.postgresql.org/docs/current/using-explain.html), read in part).
- Practice: a guide says that a sort "must read the complete input before it can produce the first
  output", and that an index can make the sort unnecessary, so that the first results come "without
  processing all input data" ([Winand](https://use-the-index-luke.com/sql/sorting-grouping)).
- Practice, from another field: a page about streams in Java shows that each element goes through the
  filter and then through the map, before the next element starts
  ([DZone](https://dzone.com/articles/understanding-lazy-evaluation-in-java-streams)). It does not say
  what a sort changes.
- Practice, from another field: a teacher of work methods lets people compare a batch with single
  pieces in a simulation on the computer. The page says that single pieces need less time
  ([MoreSteam](https://www.moresteam.com/help/process-playground/teaching-one-piece-flow)). There, several
  people work at the same time. In this scene, one step comes after the other.
- Measured, but not for this topic: two cases side by side help more than the same cases one after the
  other (see `references/learning-rules.md` of the research skill).

**Recommendation.** The places with a clock. First both orders run at the same clock. The film stops at
step 3, 6, 7 and 9. Then a sort comes to the end of the plan, the scene asks for the step of
the first answer, and the clock runs again. At the end, the person clicks a step of the clock, changes
the condition, and takes the sort out. The clock of the person starts at step 6, because the two orders look
different there, with the sort and without it. At the last step they look the same.
