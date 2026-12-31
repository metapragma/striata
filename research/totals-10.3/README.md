---
section: Database System Concepts, 7th edition, sections 10.3.3, 10.3.5, 11.3.1, 16.5.2.2, 16.5.2.3 and 22.4.1 (pages 487, 490, 531, 535, 780 to 782, 1049 to 1050)
scenes: [sums-of-sums]
date: 2026-12-31
---

# Totals of parts give the full total: how to draw it

This is one small idea, so one maker did the three parts of the research, with one limit for all of them.
Programs opened the pages and gave quotes. The conditions of the idea come from notes that another reader made
with the book. The sentences of the scene are not compared with the pages yet.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. Totals of parts give the full total | Each flight is a column, and one square is one hour. Coral walls put the columns on machines. Below each machine stands the small message that it sends. For the average, the squares of a machine level. Then the walls go, and all squares level | That people take the average of averages: measured. That this picture teaches better: argument | **Open: squares that level, or a beam in balance.** Chosen: the squares. The owner left the choice to the recommendation, and can still change it |

**No study was found about learners and totals of parts in databases.** The error itself is measured, with
grades and weights. The recommendation is a reason, not a proof.

What the research changed:

- The question of the scene is the average of averages, because this error is measured and very common.
- The best measured help for the average is a beam in balance. It shows only the average. The squares show the
  sum, the count, the average and the shortest flight in one picture, so the scene takes them.
- One deleted flight shows both cases at one time. The sum takes it back with one subtraction. The shortest
  flight is lost, and the machine must read its rows again.

### Example data

The data is our own. Six flights, with their hours, lie on three machines.

| Machine | Hours | Sum | Count | Average | Shortest | Middle (median) |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 4, 6 | 10 | 2 | 5 | 4 | 5 |
| 2 | 8 | 8 | 1 | 8 | 8 | 8 |
| 3 | 1, 2, 3 | 6 | 3 | 2 | 1 | 2 |
| All flights | | 24 | 6 | **4** | 1 | 3.5 |
| The same function on the three results | | 24 | 3 | **5** | 1 | 5 |

So the counts must be added, and not counted.

After one flight is deleted:

| Deleted | Sum | Count | Average | Shortest | Rows to read again |
| --- | --- | --- | --- | --- | --- |
| 4 | 20 | 5 | 4 | 1 | the 6 on machine 1 |
| 6 | 18 | 5 | 3.6 | 1 | none |
| 8 | 16 | 5 | 3.2 | 1 | none: machine 2 is empty |
| 1 | 23 | 5 | 4.6 | 2 | the 2 and the 3 on machine 3 |
| 2 | 22 | 5 | 4.4 | 1 | none |
| 3 | 21 | 5 | 4.2 | 1 | none |

The parts have unequal counts on purpose: 2, 1 and 3. With equal counts, the average of averages is right. The
scene writes an average with one digit after the point.

## Idea 1: Totals of parts give the full total

**Idea.** Some totals can be made from the totals of separate parts: a sum, a count and a minimum directly, an
average from the sum and the count. After a delete, a sum can be corrected with the deleted row alone. A minimum
that is lost needs the other rows again.

**Structure.** Without the words of the topic: there is a set, and a function gives one small value for each set.
There is a second operation that makes the value of two separate parts from their two values. Then the walls
between the parts have no influence on the result. Objects: the rows, the parts, the small values. Operations:
put two parts together, and take one row away. The same: the rows, so also the full total, for all places of the
walls. For the sum, the small value also has an opposite: minus. The minimum has no opposite. From "the smallest
is 1" and "1 goes" nothing follows about the next one.

In the picture: the number of squares is the sum, the number of columns is the count, the height of the level
squares is the average, and the lowest column is the minimum. When squares move, no square comes and none goes.

**Usual errors.**

- The average of the averages, without the counts. 37 students got two average grades, for two and for three
  terms. "Only fourteen" found the right one. The most frequent wrong answer was the average of the two
  averages. In interviews, 13 of 15 answered with it, and 7 of them did not change the answer later
  ([Pollatsek, Lima and Well 1981](https://srri.umass.edu/sites/srri/files/PollatsekLimaWell1981/index.pdf),
  measured, whole text; few persons, and grades, not tables).
- The same error is possible when a machine sends the average of its part: "the mean of means of arbitrary
  subsets of a set of values is not the same as the mean of the set of values"
  ([Lin 2013](https://arxiv.org/pdf/1304.7544), practice, whole text).
- "The minimum adds up, so it can also be taken back." For a new row this is right. For a deleted row it is wrong:
  a maximum is "holistic for DELETE" ([Gray and others](https://arxiv.org/pdf/cs/0701155), practice, read in part).
- "Each total can be made from small values of the parts." A median cannot: its small values have no fixed limit
  of size (the same paper).
- A sum of zero is taken for an empty group. The sum alone does not say it. The count does.

**Candidates.**

- Before the search: three machines with their rows, one small card for each machine, and an arrow to one result.
  Passes for "what is sent". It has only numbers, so nobody sees why the average is wrong.
- Squares that level: `level.svg` and `delete.svg`. Passes.
  - One square is one hour, so the sum can be counted. It stays 24 in each motion.
  - A wall holds the squares on their machine. A person sees that the level of a narrow machine is only a few
    squares: 8 squares on machine 2, but 6 squares on the wider machine 3.
  - Without the walls, the squares level at 4 and not at 5.
  - A deleted flight takes its column away. The columns beside it do not move.
- A beam in balance with a weight for each machine: `beam.svg`. Training with a beam helped: students who did not know
  the beam before "performed significantly better" on new problems about the average
  ([Hardiman, Well and Pollatsek 1984](https://srri.umass.edu/node/600), measured, abstract only). Passes for the
  average with counts. Fails for the sum, the minimum and the delete, so the scene would need a second picture.
- A tree, from the rows at the bottom to one number at the top. Usual for the plan of a sum on many machines.
  Passes for the order of the work. It hides the sizes of the parts.
- A table with one row for each part. Passes as the message below each machine, and the scene uses it there.

Attack on the squares:

- A beam has the better evidence for the average. In one small study it is the other way round: two of seven
  students put four sets of data in the right order with squares that level, and nobody did with a beam
  ([Sigley, Guyot and White 2019](https://ww2.amstat.org/meetings/proceedings/2019/data/assets/pdf/1199584.pdf),
  measured, whole text). But that study is about the spread of data and not about parts.
- Bars can be read wrongly. In a picture with bars for frequencies, 43.5% of 186 students found the right average
  ([Cooper and Shore 2008](https://jse.amstat.org/v16n2/cooper.pdf), measured, read in part). There, a bar is a
  count of values. Here, a bar is one flight, and its number stands at its foot.
- The squares can level only if the average is a whole number. The numbers of the film are chosen for this. The
  person sees the squares without the level, and the averages as numbers.
- No real machine moves its rows to calculate an average. The squares show the meaning, not the work. The
  sentences say that a machine sends a sum and a count.
- A minimum is lost only if its last copy goes. But the message does not say if there is another copy, so the
  machine must look. The six flights have six different hours, and the scene does not show two equal ones.
- Totals of parts need parts without a common row. The walls show this: each column is on one machine.
- Floating-point numbers can break "take back" in a real database: PostgreSQL shows a sum that gives 0 and
  not 1 after a row goes ([PostgreSQL 19](https://www.postgresql.org/docs/19/xaggr.html), practice, whole page).
  The scene has whole hours.

**Evidence.**

- Calculated: all numbers above, also with a database program. For all 32 places of the walls, the sum is 24, the
  shortest is 1 and the average from sums and counts is 4. The average of averages goes from 3 to 5.
- Practice: the pair of sum and count is the usual repair, with "a division at the end" (Lin 2013). The database
  literature calls a sum "distributive", an average "algebraic" and a median "holistic" (Gray and others).
- Practice: a system can have an opposite step for a total, "which allows rows to be removed from the
  aggregate's running state value". Without it, the total is calculated again from the start (PostgreSQL 19).
- The slides of a tutorial use the average as an example of a message that does not work
  ([Lin 2013, slides](https://cs.uwaterloo.ca/~jimmylin/publications/WWW2013-MapReduce-tutorial-slides.pdf),
  practice, text without the pictures).
- No source that was opened draws the parts as squares that level. The pictures themselves were not seen. So the
  recommended picture counts as new.

**Check.** A second reader, a program, calculated all numbers again and opened the web pages again. It corrected
one number and six sentences of this file. As a new reader of the scene, it did not find where the wrong 5 comes
from. Now the scene shows (5 + 8 + 2) / 3 = 5.

**Recommendation.** The squares. First, each machine sends its sum, and the sums give 24. Then each machine levels
its squares: 5, 8 and 2. The scene asks for the average of all six. The walls go, and the squares level at 4, not
at 5. The counts 2, 1 and 3 say why. So each machine sends its sum and its count. The shortest flight needs one
number. Then the flight of 1 hour is deleted: the sum and the count take it back, and machine 3 must read its
flights again to find the shortest one. The person deletes another flight, or moves the walls.
