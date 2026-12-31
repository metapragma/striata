---
section: Database System Concepts, 7th edition, section 5.4, pages 213 to 218
scenes: [until-nothing-new]
date: 2026-12-31
---

# Recursion ends when a round adds nothing: how to draw the idea

**The question of the scene.** How does a query follow steps if you do not know how many?

**The answer.** Each round looks up the next steps of the new rows only. It drops each row that is in the result
already. A round that adds nothing is the end. So the query also ends if the steps go in a ring. If the copies stay, a
ring that the search gets to gives new rows forever.

**Pages not compared yet.** The book was not available on the day of this file. The rules below come from
our own calculation and from open sources. A comparison with the pages above is still open.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. A round that adds nothing is the end | One list of found cities, with the number of the round beside each row. Lines go from the new cities to their rows in the table of flights. The found city comes back to the list. If an equal city is there, a line joins the two, and the copy goes away | Calculated that the rows and the rounds are right. Argument that the picture is clear. Measured, indirect and mixed: a line between two copies helps for one of two questions | **One list beside the table.** The recommendation was taken without a separate answer of the owner, so it can still change |
| 2. Copies that stay, and a number in the row | The same list, now with all copies. Then the number of the round goes into the row, and no two rows are equal | Calculated. Practice: a manual and a teaching text have the same two cases | Not open: it is the last part of the same picture |

**No study about recursive SQL was found** (more than three searches from two sides). One small test of a picture is about
another language, Datalog (see "Evidence" of idea 1). So the recommendations are reasons, not proof.

What the research changed:

- The first picture was a column of cards for each round. It has no table of flights, so the look-up is not
  in it. The list beside the table shows each round as one more join, and it has the look of the scene
  `join-look-up`.
- A copy needs a line to its first row. A darker color alone does not say which row it is equal to (argument, see
  "Evidence" of idea 1).
- An org chart, the usual example, cannot show this idea. It has no ring, and nobody is found by two ways. So
  "union" and "union all" give the same rows.
- A map on which the found cities light up fails too. After each round, the same cities are lit with copies
  and without them.
- "Union drops the copies, so it always ends" is false. It is true only if the row holds names. If a count is in the row,
  each lap of the ring gives new rows. So the scene has a step for it.
- A place that nobody can get to is in the data. In a picture of only the found cities, one never sees it.

### Example data

The data is our own. A row is one flight, one way. The start is Oslo.

| from | to |
| --- | --- |
| Oslo | Lima |
| Oslo | Kyiv |
| Lima | Kyiv |
| Lima | Rome |
| Kyiv | Riga |
| Rome | Cairo |
| Quito | Oslo |
| Cairo | Lima |

The last flight comes in the middle of the scene. It closes a ring: Lima, Rome, Cairo, Lima.

| Round | Found, without the last flight | Found, with the last flight | New |
| --- | --- | --- | --- |
| 1 | Lima, Kyiv | Lima, Kyiv | Lima, Kyiv |
| 2 | Kyiv, Rome, Riga | Kyiv, Rome, Riga | Rome, Riga |
| 3 | Cairo | Cairo | Cairo |
| 4 | nothing | Lima | nothing: the end |

If all copies stay, the first seven rounds give 13 rows: Lima, Kyiv; Kyiv, Rome, Riga; Riga, Cairo; Lima; Kyiv, Rome; Riga,
Cairo; Lima. Lima comes in the rounds 1, 4 and 7. This never ends.

With one flight away, the start Oslo and all copies:

| The flight that is away | Does it end? | Cities that are lost |
| --- | --- | --- |
| Oslo to Lima | in round 3, with 2 rows | Lima, Rome, Cairo |
| Oslo to Kyiv | no | none |
| Lima to Kyiv | no | none |
| Lima to Rome | in round 4, with 5 rows | Rome, Cairo |
| Kyiv to Riga | no | Riga |
| Rome to Cairo | in round 4, with 6 rows | Cairo |
| Quito to Oslo | no | none |
| Cairo to Lima | in round 4, with 7 rows | none |

So only one flight can go if the search must end and no city may be lost: Cairo to Lima.

Without copies, the other starts of the scene give:

| Start | Cities | The round that adds nothing |
| --- | --- | --- |
| Lima | Kyiv, Rome, Riga, Cairo, Lima | 4 |
| Quito | Oslo, Lima, Kyiv, Rome, Riga, Cairo | 5 |

### How to read this file

- The sources were read with a tool that gives text and quotes, not the pictures of a page. So we do
  not know all that they draw. "(part)" means that only a part was read.
- "Calculated" means a proof, or a program of ours. It shows that the rows of a picture are right. It
  does not show that the picture is clear.

## Idea 1: A round that adds nothing is the end

**Idea.** A query can follow steps without a fixed number of joins. Each round looks up the new rows only. It stops when
a round finds nothing that is new.

**Structure.** A set grows. Its front is the part that came last. One round takes only the front, follows all steps
out of it, and drops what is in the set already. The rest is the new front. The end is an empty front. What stays the
same: the table of steps, and all rows that the set has. PostgreSQL works in this way: the step part sees only the rows of the
last round, and "union" compares a new row with all earlier rows ([the
manual](https://www.postgresql.org/docs/18/queries-with.html), practice, part). Why it ends: with n names, each round that
goes on adds one name or more, so there are at most n + 1 rounds (calculated).

**Usual errors.** No study with numbers about recursive queries was found. These errors have a source or a
calculation:

- "The query calls itself, as a function does." PostgreSQL says that such a query runs in rounds, one after the other ([the
  manual](https://www.postgresql.org/docs/18/queries-with.html), practice, part).
- "Each round reads all that was found." It reads only the last round (same page). To read all of it again gives no new row,
  because the table of steps does not change (argument).
- "It is enough to compare with the last round." False: in our ring, Lima comes again in round 4, and round 3 has
  only Cairo. This search would never end (calculated).
- "The start is in the result", or "the start is never in it". It is in the result only if a step leads back to it, or if the
  query puts it there (calculated). People who learn the language Alloy confuse "one step or more" and
  "zero steps or more". The data are 93,283 answers on a page with exercises. We saw no number for this one error ([the
  paper](https://arxiv.org/html/2402.06624v3), measured, part, indirect).
- "The end comes when there are no more steps." This is what a tree teaches. With a ring, there is always one more step.

**Candidates.**

- Before the search: a column of cards for each round, with lines from card to card. A new city is bright, a copy is dark.
  Passes for the question "which round finds what", if a line joins a copy to its first card. The look-up is not
  in it. Eight columns (the start and seven rounds) are too narrow for the names on a phone (argument).
- **A. One list of found cities beside the table of flights** ([sketch](one-list.svg), round 4). Passes. The lines from the
  new cities to the table are the look-up. The found city goes back into the list, so the list reads itself.
  The line to Lima of round 1 shows that the comparison is with all rounds. It breaks with many rows: the list has room
  for 13.
- **B. One lane for each city, one column for each round** ([sketch](lanes.svg), round 4). Passes. "Was it found before?" is
  "is there a card to the left of it?". Quito keeps an empty lane. No source that we opened draws it this way. Its weak
  side: the table is not there, so the join is not there. And with two copies in one round, two cards are on one place.
- C. Two lists for each round, "new" and "found" ([one
  example](https://dev.to/amos_augo/visualizing-recursive-sql-queries-a-step-by-step-walkthrough-488g), practice, part). The page of
  DuckDB has one table with a row for each round and a column for each list ([its
  page](https://duckdb.org/2025/05/23/using-key.html), practice, part). Passes for the question "what is new", but the table of
  flights is not in it, and the same city stands in two lists at the same time. In A, the bright rows are the list "new"
  until the comparison. Then the two equal rows are bright.
- D. A map where the found cities light up. This is the usual picture of a search in waves ([one
  example](https://www.redblobgames.com/pathfinding/a-star/introduction.html), practice, part). Fails: a flight to a lit city
  changes nothing on the map, so the ring is not seen. After each round, the same cities are lit with copies and without
  them. From round 3 on, nothing changes (calculated).
- E. An org chart, with the two lists of C for each round (the same example as in C). Fails: a tree has one way to each
  person and no ring, so there is never a copy.
- F. The table of flights alone, where the used rows light up. Passes for the question "why must it end": the flights that are
  not used run out. A has this too.

**Evidence.** Calculated: the rows of each round, and the bound of n + 1 rounds. Measured, but indirect:

- 12 people read drawings of networks in which some persons stand two times ([Henry and others
  2008](https://www.lri.fr/~anab/publications/Henry-InfoVis2008.pdf), measured, part). The result is mixed. For the shortest
  way, a line between the two copies gave almost nothing: 55% right answers, against 53% with only a color and 69% without
  copies. For the most central person of a group, it gave much: 82%, against 25% with only a color and 69% without copies.
  These were large, still networks, and the 12 people knew such drawings. Our question is "which row is it equal to?", and
  the line answers it directly. That is an argument, not a result of this study.
- 21 people watched a state go through a network. With the network in levels, they were faster than with a free layout: 32.7 s
  against 38.7 s with motion, and 29.5 s against 33.7 s with small pictures side by side ([the
  paper](https://cronfa.swansea.ac.uk/Record/cronfa20859/Download/0020859-28042015144719.pdf), measured, part). The levels are
  layers of the drawing, not rounds. If this speaks for one of our pictures, then for B and not for A. The small pictures
  were also faster than the motion: 31.6 s against 35.7 s. So each round of A must stand still before the next one starts.
- 14 learners used drawn traces of Datalog programs, one of them with a rule that uses itself ([the
  paper](https://arxiv.org/pdf/2607.18864), measured, part). The study asked for opinions only. It had no second group and no test
  of learning.
- Two studies used moving pictures of algorithms. The authors say that the predictions of the learners, and not the
  motion, may be the reason for the gain ([the
  record](https://ersearch2.cvtisr.sk/vufind/SummonRecord/FETCH-LOGICAL-c335t-34f3b0c99eb2275c0df22d1075ac59be3e6a2168cd0e050a8516b5b1040b4bd73?lng=en),
  measured, abstract only, no number of people in it). It speaks for a question before round 4.

None of them compares A with B.

**Recommendation.** A. The look-up in the table is the operation of the idea, and only A and F show it. F does not show
the list of the result. A needs one list where C needs two. It has the look of `join-look-up`, so "each round is one
more join" can be seen. B is the second choice. The evidence for A against B is only an argument.

## Idea 2: Copies that stay, and a number in the row

**Idea.** If all copies stay ("union all"), a ring that the search gets to gives new rows forever. If the copies go
("union"), but the row has a number that grows, no two rows are equal, and it never ends, too.

**Structure.** "Equal" means that the whole row is equal. The names from a table are finite in number. A count is
not. So the search ends for sure only if the rows that are possible are finite in number (argument from the rule of idea 1).

**Usual errors.** "Union is the cure for each ring." The manual of PostgreSQL says that it is not enough if the depth is
in the row ([the manual](https://www.postgresql.org/docs/18/queries-with.html), practice, part). A teaching text of
MySQL has the same two cases with a ring of planets: (Mars, 2) and (Mars, 20) are two rows ([part four of the
text](https://dev.mysql.com/blog-archive/mysql-8-0-1-recursive-common-table-expressions-in-mysql-ctes-part-four-depth-first-or-breadth-first-traversal-transitive-closure-cycle-avoidance/),
practice, part). Another error: a limit on the depth is a repair. It ends the query, but the copies are still there, or
cities are missing (calculated).

**Candidates.**

- Before the search: the same list, and it grows with copies until the picture is full. Passes. The words must say
  that it goes on, because a full picture looks like an end.
- The number of the round goes from its place beside the row into the row. Passes: before this, "Lima" and "Lima" are
  equal. After it, "Lima 1" and "Lima 4" are not.
- A tree with each way as its own branch. Fails: two equal cities stand on two branches, and nothing shows that the
  two rows are equal. So it cannot show why "union" ends, and why it does not end with a number in the row.

**Evidence.** Calculated: 13 rows in seven rounds, with the rounds in the row too. A run on PostgreSQL 16 and on SQLite
3.55 gave the same rows for a ring with a count. No study was found.

**Recommendation.** The same list with all copies, and then the number in the row. In idea 1, the number of the round stands
beside the row and not in it. This is the same difference.

### What the scene must not say

- "In every database." In SQL Server, only "union all" is allowed between the two parts of such a query ([its
  page](https://learn.microsoft.com/en-us/sql/t-sql/queries/recursive-common-table-expression-transact-sql), practice, part).
- "Every database works in rounds." SQLite takes one row after the other from a queue ([its
  page](https://sqlite.org/lang_with.html), practice, part). The rows of the result are the same.
- "The rows come in this order." PostgreSQL and SQLite do not promise it (the same pages).
- "With a count, you cannot stop it." A limit on the count, or a check of the way so far, stops it. PostgreSQL has the word
  "cycle" for this.
- "Union all never ends." Without a ring it ends, but a city with two ways comes two times. In our data, this is Kyiv.
  And so Riga comes two times too.
