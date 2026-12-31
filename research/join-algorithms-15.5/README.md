---
section: Database System Concepts, 7th edition, sections 15.5.4 and 15.5.5 (pages 708 to 716), 15.6.3 (pages 720 to 722), 22.3 and 22.4.1 (pages 1043 to 1050) and 10.3 (pages 483 to 489)
scenes: [same-id-same-box, one-walk]
date: 2026-12-30
---

# How a join runs: how to draw the hash join and the merge join

The example data is our own. The sketches and the numbers come from scripts. In this
file, a "box" is what the book calls a partition.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. Same id, same box | Boxes that go from the left table to the right table, with lines between equal ids | Argument. One indirect measured result for visible groups | **Chosen: the boxes.** The grid stays out |
| 2. When boxes pay | The count of how many times the big table is read | Calculation, and practice for the formulas | Not open |
| 3. One busy id | The rows of one id melt into one piece. It moves, but no function cuts it | Argument, and a proof | **Chosen: the piece that moves** |
| 4. Add up first | The same machines. Each one adds up its own rows, and only the totals travel | Practice, and a calculation. One small test of an animation showed no gain | Not open |
| 5. One walk | Two sorted lists, with the two front ids as one large comparison | Argument. Indirect measured results for merging | **Chosen: the two lists** |
| 6. Union, intersection, difference | The two lists with equal ids at one height. A switch chooses which heights are written | Argument, and a calculation of the counts | **Chosen: one height for each id** |

**No study was found that tests a picture of a hash join or of a merge join with
learners.** The recommendations are reasons, not proof. The owner gave the permission
to take the recommendation for these scenes without a question. So "Chosen" means
here: the recommendation was taken.

## What the research changed

- The boxes go through both tables. The first plan had numbered boxes with two halves
  between the tables. Now the two tables stand in one row of boxes, so a person sees
  that both are cut in the same way, and the lines show that nothing leaves a box.
- **A small example shows the opposite of the usual claim.** With 3 memory loads, boxes
  cost more than no boxes. The scene must say this.
- "Cannot be split" is too strong. No function of the id can split a busy id. A join
  can, if it copies rows of the other table.
- A busy id is two problems. With many machines, one machine has too much work. With one
  machine, it is a problem only if the busy id is in the table that must fit in memory.
  The scene shows the first one.
- In idea 5 the example needs an id with 2 rows on each side. With 1 row on one side,
  the usual error does not show for each wrong rule.
- The set operators have the same walk, but not the same rule at equal ids. They need
  lists without repeats.
- Dropped: a pipe diagram with a function and empty numbered boxes. It has no ids, so
  the reason is not in the picture.

## Example data

For ideas 1 to 4. The order is the order in the table. `rest` is the id modulo 3.

| name | id | rest |
| --- | --- | --- |
| Dara | 40 | 1 |
| Eli | 50 | 2 |
| Ada | 10 | 1 |
| Finn | 60 | 0 |
| Bo | 20 | 2 |
| Chen | 30 | 0 |

| id | code | day | rest | row number modulo 3 |
| --- | --- | --- | --- | --- |
| 10 | OS1 | Mon | 1 | 0 |
| 60 | LM8 | Thu | 0 | 1 |
| 20 | LM7 | Mon | 2 | 2 |
| 10 | OS2 | Tue | 1 | 0 |
| 50 | KV3 | Tue | 2 | 1 |
| 10 | OS1 | Wed | 1 | 2 |
| 50 | KV4 | Fri | 2 | 0 |
| 10 | OS2 | Fri | 1 | 1 |
| 40 | OS1 | Fri | 1 | 2 |

- The memory holds 2 rows of the small table, so 6 rows are 3 loads. If the small table
  fits in memory, no boxes are needed, and the join reads 6 + 9 = 15 rows.
- 54 pairs, 9 of them have equal ids. With the boxes, 18 pairs stay.
- Box 0 has 1 flight, box 1 has 5, box 2 has 3. Box 1 has two different ids, 10 and 40.
- Lines that cross: 23 in the tables, 6 in the boxes, 0 if both tables are sorted.
- Lines that leave their box if the flights are dealt out in turn: 7.

For ideas 5 and 6, both tables are sorted:

| language | id |
| --- | --- |
| Dutch | 10 |
| Greek | 20 |
| Irish | 30 |
| Czech | 50 |
| Dutch | 50 |
| Polish | 60 |

| id | code | day |
| --- | --- | --- |
| 10 | OS1 | Mon |
| 10 | OS2 | Fri |
| 20 | LM7 | Mon |
| 40 | OS1 | Fri |
| 50 | KV3 | Tue |
| 50 | KV4 | Fri |

- The join has 7 rows. If both sides move on after a match, the walk finds 4 of them.
- Without repeats: union 6 ids, intersection 3, difference (left without right) 2.

## Idea 1: Same id, same box

**Idea.** One function of the id gives each row of both tables a box. Equal ids are
always in the same box, so each box can be joined alone.

**Structure.** Two sets, one function to a few boxes, and lines between equal ids. The
same: no line leaves its box. It is not true that two rows in one box have the same id.

**Usual errors.**

- No study was found on boxes for a join. The nearest result is about hash tables: when
  the table grows, 33.3% of the answers left the keys at their old places
  ([Karpierz and Wolfman 2014](https://www.cs.ubc.ca/~wolf/work/tnp/pot-packet/resources/sigcse-2014-dsci.pdf),
  measured, 78 students, a pilot, part). 62.8% were correct. Our guess: some people see
  the box as a property of the key, and not as the result of a function.
- One box for each id, or boxes that are all equally full. If 12 different ids go to 4
  boxes by chance, all boxes have the same count in only 2.2% of the cases (calculated).

**Candidates.**

- Before the search: two tables, and between them numbered boxes with two halves. The
  rows slide in. This is the same as the next one, but the boxes and the tables are two
  things. Passes.
- Boxes that go from one table to the other, with a line between equal ids:
  `boxes.svg`. A person can count the lines that leave a box. It does not show the
  comparisons that fail, so the words must say them. Passes.
- The grid of all pairs, with the rows moved together by box: `grid.svg`. It shows how
  many comparisons stay. A thesis draws the hash join in this way
  ([Zurek 1997](https://www.dcs.ed.ac.uk/home/tz/phd/thesis/node21.htm), practice,
  part). But it shows neither the memory nor the way of a row. Passes for the question
  "how many pairs are compared".
- A pipe diagram: a table, a function, and numbered boxes without ids
  ([Berkeley slides](https://dsf.berkeley.edu/dbcourse/lecs/15Relops.pdf), practice,
  text only). Fails: a person cannot see that equal ids meet.
- Bands from each table to each box, as wide as the count of rows. Fails: two bands in
  one box look like a full match.

**Evidence.**

- Measured, indirect: 20 students looked for groups in two lists with lines between
  them. A mark for each group gave more answers that were right or partly right and had
  a reason (F(1,18) = 14.8). It did not make people faster. The order of the lists had no
  clear effect on that
  ([BiSet evaluation](https://people.cs.vt.edu/naren/papers/tvcg-biset-eval-final.pdf),
  part). Weakness: another task, and in these groups each item belongs to each item.
- Measured, indirect, a warning about the grid: 20 students made examples in a grid of ten
  cities. Only 3 of them thought in several separate groups
  ([Asghari and Tall 2005](https://www.maths.tcd.ie/EMIS/proceedings/PME29/PME29RRPapers/PME29Vol2AsghariTall.pdf),
  interviews, no other picture was compared, part).
- Measured, for 2D: videos of hash tables in 3D and in 2D made almost no difference
  ([Lewis 2024](https://experts.illinois.edu/en/publications/hash-table-notional-machines-a-comparison-of-2d-and-3d-representa/),
  abstract only, it does not give the number of people).
- No source was found that draws boxes through both tables with lines between equal
  ids.

**Recommendation.** The boxes through both tables. The boxes are not equally full, and
one box has two different ids. Show two cases where a line leaves its box: a rule that
does not use the id, and a join that does not ask for equal ids.

## Idea 2: When boxes pay

**Idea.** Without boxes, the big table is read one time for each memory load of the
small one. With boxes, each row is read two times and written one time.

**Structure.** A count that grows with the size of the small table, against a count
that stays.

**Usual errors.**

- Cost is hard: 2 of 359 students estimated the cost of a plan correctly
  ([Bhowmick 2023](https://dataedinitiative.github.io/DataEd23/sources/sourav.pdf),
  measured, slides only, the task is not given).
- Before the lesson on efficiency, many pupils took the shorter program for the faster
  one: only 19.44% saw that the longer one does less work
  ([Gal-Ezer and Zur 2003](https://www.openu.ac.il/personal_sites/download/galezer/efficiency.pdf),
  measured, 174 pupils, part). An extra step that writes the rows can look like a loss
  for the same reason. That is our guess.

**Candidates.**

- Before the search: the memory goes down the small table, and for each load the big
  table is read. The count stands below it. Passes for the question "why boxes at all".
- One bar for each reading, with a slider for the size. Passes for the question "from
  which size do boxes pay". That is another question, and the scene does not ask it.
- Two panels with a count of the compared pairs. Fails: the price of the boxes, to write
  and to read again, is not in it.

**Evidence.** Calculated: with s and b pages and k memory loads, no boxes cost
s + k · b, and boxes cost 3 · (s + b). Boxes win only if k is more than 3 + 2s / b. In
the example, k is 3: 33 rows without boxes and 45 with boxes. The formulas are in the
[CMU notes](https://15445.courses.cs.cmu.edu/fall2025/notes/12-joins.pdf) (practice,
part). They hold for one round, while each box of the small table fits in memory.

**Recommendation.** The count of the readings: 3 without boxes, 2 with boxes. Say what
100 loads would cost, and say that boxes do not pay at the size of the example. Only
the boxes of one table must fit in memory.

## Idea 3: One busy id

**Idea.** All rows with one id go to one box. If one id has many rows, no function of
the id makes this box smaller than the rows of this id.

**Structure.** Pieces of different sizes go into boxes. A piece is all rows with one id,
and a function moves pieces, but does not cut them.

**Usual errors.** No study was found. A card game for MapReduce does not show the
problem: a full deck has 13 cards of each suit
([The Data Shuffle 2019](https://jise.org/Volume30/n2/JISEv30n2p84.pdf), part; the
remark is ours). The [Berkeley slides](https://dsf.berkeley.edu/dbcourse/lecs/15Relops.pdf)
say that a full box is divided again, and do not name this case. If the rows of one id in
the smaller table do not fit in memory, that never ends. The
[CMU notes](https://15445.courses.cs.cmu.edu/fall2025/notes/12-joins.pdf) name it, and use
a nested loop for this id.

**Candidates.**

- Before the search: one box is much higher than the others. Passes, but it does not
  show why another function does not help.
- The rows of the busy id melt into one piece, and another function moves it:
  `busy-1.svg` and `busy-2.svg`. Passes.
- Bars for 3, 4 and 7 boxes, with the busy id in its own color: `bars.svg`. Other ids
  come and go, and the bright part stays. A person must compare three pictures. Passes.

**Evidence.**

- Argument, a proof: a function gives equal ids the same value
  ([DeWitt 1992](https://www.vldb.org/conf/1992/P027.PDF), part). The same paper shows
  the way out: it divides the rows of the busy id over some machines, and copies the
  equal rows of the other table to all of them.
- Practice: PostgreSQL stops to make more boxes if a split moves no row or all rows
  ([source code](https://doxygen.postgresql.org/nodeHash_8c_source.html), part).
- Calculated: in the example, the fullest box has 5 of 9 flights with 3 boxes, 6 with 4
  boxes, and 4 with 7 boxes. It never has fewer than the 4 flights of id 10.
- No source was found that draws the piece.

**Recommendation.** The piece that moves. The other ids go to other boxes at the same
time, so a person sees that a function can divide a box with many ids. Say "no function
of the id", and name the copies as the way out.

## Idea 4: Add up first

**Idea.** For a count or a sum, each machine first adds up its own rows. Then only one
total for each id and machine travels.

**Structure.** Rows that melt, then move, then melt again. The same: the sum for each id.

**Usual errors.** No study was found. Two false uses are easy to make: totals for a join,
which needs each row, and an average of averages.

**Candidates.**

- Before the search: the boxes of idea 1 are machines. Equal rows on one machine melt
  into one row with a total. This row goes to the machine of its id. Passes.
- A diagram with one row of pairs for each step
  ([Lin and Dyer](https://www.student.cs.uwaterloo.ca/~cs451/content/MapReduce-algorithms-ch2-20171225.pdf),
  practice, part). The authors say that their order of the steps is not the real order in
  one system. Fails: it is a second picture for machines that are on the screen already.

**Evidence.**

- Practice: the source above draws the same idea.
- Measured, no gain: an animation with this step was not better than slides
  ([Di Rocco 2023](https://link.springer.com/article/10.1007/s11227-022-04805-9), 25
  students in the test, no statistical test between the groups, part). With so few
  people, a medium effect can stay hidden.
- Calculated: in the example, 9 flights become 8 totals. That is a small gain. The strong
  fact is the limit: id 10 has at most one total on each machine, so 3, for any count of
  flights. One of the three is on the right machine already.

**Recommendation.** The same machines as in idea 3. Say first that the question is now a
count and not a join. Say the limit, not the gain of the small example.

## Idea 5: One walk

**Idea.** Both tables are sorted by id. The row with the smaller front id can match
nothing that comes later, so its side moves on. At equal ids, each row of one group
meets each row of the other group.

**Structure.** Two sorted lists, one place in each. A comparison of the two places says
which one moves. The same: all rows above the two places are finished.

**Usual errors.**

- No study was found on merging with repeated ids. In a pilot on search trees, 44.9% of
  78 students were correct on a question about a repeated key (Karpierz and Wolfman 2014,
  measured, another structure).
- Printed programs are incomplete here. One database guide prints a loop that never leaves
  the first match, but its text says how the walk goes back
  ([Oracle 12.2](https://docs.oracle.com/database/122/TGSQL/joins.htm), part). A simple
  loop that moves only one side is correct only if the ids of the
  other side do not repeat, and its author says so
  ([Freedman](https://learn.microsoft.com/en-us/archive/blogs/craigfr/merge-join), part).

**Candidates.**

- Before the search: two sorted lists that face each other, with a finger at each front.
  The person says which finger moves. Passes.
- The same two lists, with the two front ids as one large comparison, and the rows of the
  fronts bright: `walk-1.svg` and `walk-2.svg`. The large comparison is the one of the
  scene "Join: look it up". Passes.
- A path in the grid of all pairs: `staircase.svg`. A path that never goes back visits
  at most m + n − 1 cells of a group with m and n rows, so the lost pair is a hole. A
  thesis draws the merge join in this way ([Zurek
  1997](https://www.dcs.ed.ac.uk/home/tz/phd/thesis/node20.htm), practice, part). But
  one table must turn from upright to flat, and that is a jump. Passes for the question
  "which pairs does the walk visit".
- A zipper, or two piles of cards. Fails: each tooth has one partner, and a card that is
  put away does not come back.

**Evidence.**

- Measured, indirect: cards and a guided animation of a merge sort were better than a
  text, 74% against 43%
  ([Hansen 2002](https://www.academia.edu/83748216/Designing_Educationally_Effective_Algorithm_Visualizations),
  28 students, part). In another experiment of the same paper, with 20 students, the
  animation alone gave 70% and a lecture alone 44%. After both groups had both, they were
  equal (72%).
- Measured, indirect: more explanation of a simple merge gave almost no change in the
  merge task ([Ai 2022](https://arxiv.org/pdf/2205.10250), 79 people online, part). The
  authors say that it helped with a later, harder task. Our guess: the time belongs to the
  repeated ids, not to the easy part.
- Calculated: in the example, a walk that moves both sides after a match finds 4 of 7
  pairs. Moving only the left side finds 4, and only the right side 5.

**Recommendation.** The two lists with the large comparison. First ids that are one time
at the left, then the group with 2 and 2 rows. Show the pairs that a wrong walk loses, and
then the group as one piece. Say that the tables must be sorted first, and that this has a
price.

## Idea 6: Union, intersection, difference

**Idea.** The same walk gives three operators. Only the choice of what to write is
different.

**Structure.** Each id is in one of three places: only left, both, only right.

**Usual errors.** No study was found on these operators as a walk. The rule at equal ids
is easy to mix up. For m and n equal rows, a join gives m · n rows, the operators of SQL
without `ALL` give at most one, and `UNION ALL` gives m + n (calculated). These operators
compare whole rows, so the example takes only the id of each table. For them, two nulls
are the same. For a join, null is equal to nothing.

**Candidates.**

- Before the search: a switch below the two lists. The rows that are written get bright.
  Passes.
- Equal ids stand at one height, and an id without a partner has an empty place opposite:
  `rungs.svg`. The switch chooses which heights are written. Passes.
- Three columns: only left, both, only right: `columns.svg`. The old program
  [comm](https://www.man7.org/linux/man-pages/man1/comm.1.html) writes the same three
  columns in another order (practice). It is a new picture for one short step. Passes.
- Two circles. Fails: they hide the walk and the order.

**Evidence.** Practice for the three columns. Calculated for the counts. The heights are
our own candidate: no opened source draws them for this idea.

**Recommendation.** One height for each id. The rows only slide a little, so there is no
jump from idea 5. First the repeats melt, because these operators give each id one time.
The lists have different lengths, so the end of the walk matters: the intersection can
stop when one list ends, and the union must go on.

## Limits of this research

- The sources were read with a tool that gives text and quotes, not the pictures of a
  page. "(part)" means that only a part was read.
- "No study was found" means: not in these searches. A second search found none.
- Three searches ran in parallel: learners, practice, and structure. An independent
  reader opened the linked sources again. Its corrections are in the text.
