---
section: Database System Concepts, 7th edition, section 16.2, pages 747 to 753, and section 2.6.9, page 58
scenes: [same-rows]
date: 2026-12-30
---

# Equivalent queries: how to draw each idea

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. When a filter can go before the join | The grid of all pairs from the scene `rows-per-id`. A filter on pilots takes whole lines, before the join or after it. A left join has one more place for each pilot, and this place depends on the whole line | Calculated that the rule holds. Argument that the grid shows why | **Open: new.** Chosen by the maker of the scene, not by the owner |
| 2. Equal here is not equal always | The same grid with the two numbers of rows. A person moves one flight to another day, and the numbers get equal or not | Calculated for the example. One indirect, measured result that examples can feel like a proof | **Open: new.** Chosen by the maker of the scene, not by the owner |

**No study was found in which learners say if two queries are equivalent, or if a filter may
move.** Also none was found that tests a picture of a filter that moves below a join. All
results about learners below are indirect.

What the research changed:

- An earlier file of this project recommended the tree of operators
  ([relational algebra, idea 8](../relational-algebra-2.6/README.md)). It also said that the
  grid fails, because the grid does not show the operators and their order. This is still true
  for a grid that stands still. In the scene, the order is the order in time: the lines go away
  before the pairs come, or after. The question here is also another one: why do the rows stay
  the same? In a tree, an allowed move and a wrong move look the same. Only the number at the
  top tells that something went wrong, and no row says why. So this scene uses the grid.
- The first plan had only the move that is allowed. Then the rule looks like "a filter can
  always go first". The left join is now in the scene, because there the same move gives other
  rows.
- The first plan said that a filter may not go "below the outer side". This is not clear,
  because the rule depends on the side: a filter on the table that keeps all its rows may move,
  and a filter on the table that gets the empty places may not. So the scene does both with the
  same left join: "Oslo" goes first and the rows stay, "Friday" goes first and they do not.
- "The work is smaller" is true for the pairs that are tested. It is not true for each way to
  join. So the scene counts pairs, and it does not say "faster".

### Example data

The data is our own: the pilots and the flights of the join scenes, without the one pilot who
has no flight. So the left join and the join give the same 6 rows, until the filter on the flights
goes first.

| id | name | base |
| --- | --- | --- |
| 10 | Ada | Oslo |
| 20 | Bo | Lima |
| 40 | Dara | Oslo |
| 50 | Eli | Kyiv |

| id | code | day | another day after a click |
| --- | --- | --- | --- |
| 10 | OS1 | Mon | Tue |
| 10 | OS2 | Fri | Mon |
| 20 | LM7 | Mon | Fri |
| 40 | OS1 | Fri | Tue |
| 50 | KV3 | Tue | Fri |
| 50 | KV4 | Fri | Mon |

| Query | Join first | Filter first |
| --- | --- | --- |
| Join, and only pilots from Oslo | 3 rows from 24 pairs | the same 3 rows from 12 pairs |
| Left join, and only pilots from Oslo | 3 rows from 24 pairs | the same 3 rows from 12 pairs |
| Left join, and only flights on Friday | 3 rows from 24 pairs | 4 rows from 12 pairs |
| The same, after a click on one flight | 3, 2, 4, 2, 4, 2 rows | 4, 4, 4, 4, 5, 4 rows |

The last line has the flights in the order of the table. A code and a day are a key: after each
click, no two flights have the same code and the same day.

## Idea 1: When a filter can go before the join

**Idea.** A join looks at each pair alone, and a filter on one table does so too. So their order
does not change the rows. A left join also makes a row for a pilot without a flight. This row
depends on all flights of the pilot, so a filter on the flights cannot go first.

**Structure.** Objects: two tables, and all pairs of their rows. Operations: a test on each pair
("equal ids"), and a test that reads only one side of the pair. The same: the pairs that pass
both tests. Four cases are a proof for each database: equal ids, yes or no, and the filter, yes
or no. In each case, both orders keep the pair or both drop it. This works because each pair is
decided alone. A row with an empty place is not a pair. It says that the whole line has no
partner, so a flight that is taken away before the join can make a new row.

**Usual errors.**

- The filter on the other table is moved below a left join. No number was found. One popular
  post about the order of SQL says for such a query that filtering first does not change the
  result ([post](https://jvns.ca/blog/2019/10/03/sql-queries-don-t-start-with-select/),
  practice, part). If the filter only moves, this is false. It is true if the left join also
  becomes a join, or if the filter also stays after the join.
- Errors with outer joins were rare in one count of errors. Most of the 237 students used another
  way, so the count says little about left joins
  ([Taipalus and others](https://jyx.jyu.fi/bitstreams/8fce5c27-bfd9-4b5b-ab94-22233067504c/download),
  measured, part).
- A tool can show the rule without its reason. A teaching tool shows a tree before and after a
  filter moves below a join, and its authors say that each rule is now applied without
  explanation ([Relational Playground](https://arxiv.org/pdf/2306.13486), practice, part). What
  learners make of this was not tested.

**Candidates.**

- Before the search: the tree of operators with the number of rows on each line, and the filter
  slides below the join. Passes for the question "where are fewer rows?". It does not show why
  the rows stay the same. The sketch shows the wrong move ([tree.svg](tree.svg)), and the allowed
  move has the same form.
- The grid of all pairs. A filter on pilots takes whole lines, and a filter on flights takes
  whole columns. The pairs with equal ids stay at their places in each order. A left join has
  one more column, "no flight". Passes, but only with this column: without it, the wrong move
  looks right ([grid.svg](grid.svg)).
- One pair and four cases in a small table. Passes for the question "how do we know it for each
  database?". The step from one pair to a table of rows must be said in words. The grid shows
  the same proof with two lights, one for each test.
- The filter as a box with a plug for each column that it reads. It can go down a branch only if
  all its plugs fit. Fails: `day` fits on the side of the flights, but below a left join this
  move is wrong.
- The pilots with their flights beside them, and an empty place for a pilot without a flight.
  Passes for the left join. It does not show the pairs that fail, so it cannot show why the
  first move is allowed.

**Evidence.** Calculated, with SQLite, for each part of the example data (each of the 10 rows in
or out, 1,024 parts):

| Move of the filter | Parts with other rows |
| --- | --- |
| Oslo, before a join | 0 |
| Friday, before a join | 0 |
| Oslo, before a left join that keeps the pilots | 0 |
| Friday, before the same left join | 808 |
| Oslo, before a full join | 964 |

In 799 of these parts, a flight has no pilot, and the keys do not allow this. In the 225 allowed
parts, the numbers are 0, 0, 0, 207 and 165.

The zeros are only a check. The four cases are the proof for the join. The rule for the left join
agrees with the documentation of a database: a filter on the table that keeps its rows can move
below the join, and a filter on the table that gets the empty places cannot. For the conditions
of the join itself, it is the other way round
([Hive](https://hive.apache.org/development/designdocs/outerjoinbehavior/), practice, part). In
a full join, both tables get empty places, so neither filter can move.

That the grid shows the reason is an argument. A source draws a join as cells of a grid
([paper](https://khoury.northeastern.edu/home/mirek/papers/2011-SIGMOD-ParallelJoins.pdf),
practice, part), but for another question. No opened source draws a moved filter as whole lines
of it. One indirect result is on the side of a table of cases. 540 students saw one of four
pictures of two ways to split a set, and solved four tasks. The share of answers with the right
strategy was 72.4% with a 2 x 2 table, 55.1% with a tree that shows both orders, and 37.3% with a
tree of one order ([study](https://pmc.ncbi.nlm.nih.gov/articles/PMC7472875), measured, part). The
topic was probability. 86% of the students knew the 2 x 2 table before, but 98% knew the tree with
one order, and it was the worst. This result speaks for the table of four cases and against a
tree. It says nothing about the grid.

Some results speak against too much hope. Tables that move did not help people to find the reason
in one test: 49% chose the right reason, and 51% with a table that stands still (560 people,
[Pu and others](https://xiaoyingpu.github.io/files/pu2021datamation.pdf), measured, part). A
little more people saw that the surprising result is possible, 60% against 52%. In the same paper,
plots that move did help: 68% against 47% (702 people). People who saw lit cells beside a
description of a query in plain words were faster than people with the description alone, 16.2
against 24.7 minutes, and had the same number of right answers (20 people,
[study](https://arxiv.org/pdf/1808.04614), measured, part). In a survey, 43 learners said how easy
it is to understand the plan of a query. 58.1% gave plain sentences a score above 3 of 5, and 48.8%
gave it to a tree ([LANTERN](https://personal.ntu.edu.sg/assourav/papers/SIGMOD-21-LANTERN.pdf),
measured, part). This is an opinion, not a test, and the difference is only 4 people. So the scene
says the reason in a sentence, and not only in the picture.

Fewer pairs do not mean less time in each case. If the join looks up the one pilot of each
flight, there are 6 look-ups before the move and after it (calculated).

**Recommendation.** The grid ([grid.svg](grid.svg)). It is the picture of the scene
`rows-per-id`, so the person knows it. A filter after the join leaves empty places, and a filter
before the join takes the line away at its side: this shows the smaller work. Then two lights
show the two tests on the same pairs. Then the left join gets its own column. The filter on the
pilots goes first and the rows stay. For the filter on the flights, the scene asks for the number
of rows before it shows them.

## Idea 2: Equal here is not equal always

**Idea.** Two queries are equivalent only if they give the same rows for each allowed database.
One database with different rows is enough to show that they are not equivalent. Many databases
with equal rows do not prove that they are.

**Structure.** Objects: two queries, and all databases that the keys allow. The question is about
all of them, and a picture shows one. To say "no" needs one example. To say "yes" needs a reason
that does not depend on the data.

**Usual errors.** Some equal results can feel like a proof. In school mathematics, about 40% of 394
pupils chose an argument by three examples, and about 30% chose the general argument
([Knuth and others](https://labweb.education.wisc.edu/knuth/mathproject/papers/Knuth_PMENA04.pdf),
measured, part). The authors also say that pupils seem to see the difference between the two
arguments. Nobody was asked about queries.

**Candidates.**

- Before the search: two results beside each other. Fails: it shows that they are equal here, and
  not more.
- The same grid with the two numbers of rows, and the person changes one day. Passes for the
  question "are they always equal?". In 1 of the 6 changes, the numbers get equal, so the person
  can see that equal numbers say little. For a pair that is equivalent, the person would search
  without an end. So the reason of idea 1 must come first ([day.svg](day.svg)).
- A square with four tables at its corners and two ways to the last corner. If the ways agree, it
  closes. Passes for the question "what is the same in the two orders?". It shows one database,
  and it does not show why the ways agree.

**Evidence.** Calculated for the example. The pilots keep their flights, and each flight can be
on one of three days: 486 databases keep the key of code and day. The two orders of the left join
give the same rows in 10 of them. For this pair of queries, equal numbers always mean equal rows,
because the filter that goes first only adds rows. This is not true for each pair of queries, so
the scene does not say it as a rule.

In a tool paper, 96% of 3,619 pairs of queries that are not equivalent had an example with fewer
than 3 rows that shows it
([paper](https://web.eecs.umich.edu/~xwangsd/pubs/vldb24demo.pdf), calculated, part; probably
for each table). The tool looks for small examples first and stops after some time, so pairs that
need a large example are probably not counted. So a small example is often enough, but not always.

Students who could see a very small database on which their query and the right query differ scored
higher on two hard problems: 97.98 against 92.38, and 94.40 against 89.80
([Miao and others](https://arxiv.org/pdf/1904.04467), about 170 students, measured, part). They
chose the tool freely, so the tool may not be the cause. They repaired a query. They did not say if
two queries are equivalent.

**Recommendation.** The change of a day in the same grid, as the last step of the scene. A click
changes only the day, and never an id, so each flight still has its pilot.
