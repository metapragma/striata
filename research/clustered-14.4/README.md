---
section: Database System Concepts, 7th edition, sections 14.4.1 and 14.4.2 (pages 650 to 653), and parts of 13.2.2 (pages 592 to 594) and 15.3.1 (page 697)
scenes: [name-not-place]
date: 2026-12-31
---

# Index: store the id, not the page: how to draw it

This is one small idea, so one maker did the three parts of the research, with one limit for all of
them. Programs opened the pages and gave quotes. The conditions of the idea come from notes that
another reader made with the book. The sentences of the scene are not compared with the pages yet.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. Point to a name, not to a place | The table stands between two indexes by name. The left index stores the page of each row, and its lines go to the pages. The right index stores the id, and its lines go through the tree by id. One new row cuts a page, and both sides show what is wrong then | Calculated: the wrong entries. Measured on one system: the price of a look-up. That it teaches better: argument. General results speak for two cases side by side | **Open: two indexes around the table, or one index whose lines get a middle.** Chosen: two indexes. The owner left the choice to the recommendation, and can still change it |

**No study was found that tests a picture of this idea with learners.** The recommendation is a reason,
not a proof.

What the research changed:

- The first picture had one index, first with places and then with ids. Then a person must remember the
  first half. With two indexes, one new row makes the difference in one moment.
- "The place is bad" is false. A table that is a pile (a heap) does not sort its rows, so a page is
  never cut. There, a place is good, and the look-up is shorter. The scene must say that the rows move
  because the table is a tree.
- The price is larger than "one more step". In one published test, 100 rows cost 104 page reads with
  places and 418 with ids. The small tree of the scene has one floor, so it costs only one read more. A
  note says that a large tree has more floors.
- The gain is smaller than it looks. If the ids come in any order, a new row moves 0.7 rows on average.
  If the ids only grow, a system can begin an empty page at the end, and then no row moves. The hard part is
  not the average. With 100 rows in a page, about 50 entries are
  wrong at one moment, in each index that stores places.

### Example data

The data is our own. The pilots are the ones of the other scenes, with three more. A page has room for 4
rows. The table is a tree by id.

| | Page 1 | Page 2 | Page 3 |
| --- | --- | --- | --- |
| Before | 10 Ada, 20 Bo, 30 Chen, 40 Dara | 50 Eli, 60 Finn, 70 Gus | |
| After the row 15 Max | 10 Ada, 15 Max, 20 Bo | 50 Eli, 60 Finn, 70 Gus | 30 Chen, 40 Dara |

The three pages stand at fixed places, so the new page is the last one. The order of the ids is 1, 3, 2.

| Index by name | Before | After, if nobody repairs it | Wrong |
| --- | --- | --- | --- |
| with the page | Ada 1, Bo 1, Chen 1, Dara 1, Eli 2, Finn 2, Gus 2 | the same, and Max 1 | Chen, Dara |
| with the id | Ada 10, Bo 20, Chen 30, Dara 40, Eli 50, Finn 60, Gus 70 | the same, and Max 15 | none |

The tree by id has the page numbers in the order of the ids, and one sign between two of them: page 1, 50,
page 2. The cut adds one sign and one page number: page 1, 30, page 3, 50, page 2.

The person can also take two other rows. The row 35 Hana cuts the same page, but only 40 Dara moves,
because Hana takes the place of a second row in the new page. So one entry is wrong. The row 80 Ivo has a
free place in page 2, so no page is cut and no entry is wrong.

A page with 100 rows, by a small program that puts 200,000 rows into pages:

| The ids come | Rows that move for each new row | Rows that move in one cut |
| --- | --- | --- |
| in any order | 0.71 | 50, or 49 if the new row is in the new half |
| from small to large, and a cut puts half of the page away | 0.96 | 49 |
| from small to large, and the new row begins an empty page | 0 | 0 |

## Idea 1: Point to a name, not to a place

The words of this file say "name" for the value that stays. In the scene this value is the id, because the
index is in the order of the names of the pilots. "Name" for both would mix them.

**Idea.** An index can store the place of a row, or its id. If a page is cut, rows move, and each stored
place of these rows is wrong. An id stays right, because only the tree by id knows the places. The price:
each look-up goes through this tree too.

**Structure.** Without the words of the topic: things have a name that stays and a place that changes.
Many lists point to the things. A list can hold places or names. If it holds names, one other list goes
from the names to the places. Objects: things, names, places, lists. Operations: move some things; find a
thing from a list; repair a list. The same: the names. A move costs one repair for each list of places
that has the thing, and one repair in the list from names to places. A look-up costs one way more if the
list holds names.

**Usual errors.**

- "Every index stores the address of the row." This is true for a heap, and false for a table that is a
  tree in many systems ([MySQL](https://dev.mysql.com/doc/refman/8.4/en/innodb-index-types.html),
  [Winand](https://use-the-index-luke.com/sql/clustering/index-organized-clustered-index), practice).
  After three searches, no study was found that counts this error.
- "Two names for one thing" is hard in general. In a course for advanced students, 10 of 32 gave a wrong
  answer to a question with two names for one object, and 7 of 32 at the end of the course
  ([Tunnell Wilson and others 2017](https://cs.brown.edu/~sk/Publications/Papers/Published/tfk-stu-underst-alias-proc-calls/paper.pdf),
  measured, 4 studies at one university, no other group to compare with). This is about variables in a
  program and not about an index, so it is indirect.
- "The second search is only waste." It is the price for entries that stay right (argument).
- "The id makes the look-up one read longer." It is one way through a tree, for each row (argument).

**Candidates.**

- Before the search: one index at the left with a line to each row. A new row cuts a page, and some lines
  end at the wrong page. Then the entries store the id. Passes for the question "what is wrong after the
  cut". The two cases come one after the other, so a person must remember the first one.
- Two indexes around the table: `two-indexes.svg`. Passes.
  - One new row is one event for both sides. At the left, two lines end at a page that does not have
    the row now. At the right, one sign is new, and no entry changes.
  - A look-up is a way: at the left it has one part, and at the right it has two parts. So the price is in
    the same picture.
  - The scene "Index: when it is slower" has the file between two indexes too. There, the two indexes have
    different orders. Here they have the same order and store different things. Their names say this.
- One index whose lines get a middle: `line-with-a-middle.svg`. The line from an entry to its page becomes
  two parts, with the tree by id in the middle. Passes for "what is an indirect pointer". The two cases are
  not on the screen at one time, and the count of the wrong entries is gone when the ids come.
- A list of letters: each move sends one letter to each index that must know it. Passes for the count of the
  repairs. Fails for the look-up: there is no way to go.
- A town with a post office: people move, and letters go to the name. Passes for the structure. Fails for the
  cut: people do not move because a street is full, and a person knows many wrong things about a post office.

Attack on two indexes around the table:

- A table never has the same index two times. The person can think that a system has both. The words must say
  "one way" and "the other way".
- The tree by id has one level in the picture. A real one has about three. The note must say that the way is
  longer. The scene counts only the pages by the tree and of the table. The way in the index itself is the
  same at both sides, so it is not in the count.
- A pile of rows (a heap) is not in the picture. One note must say that rows move here because they stand in
  the order of the id.
- The stored place in the picture is only a page number. A real entry also has the place in the page, a slot.
  A name of page and slot has the page number in it, so this cut makes it wrong too.
- An id that is not unique needs one more part, and a change of the id itself touches each index. The scene
  does not change an id, and its ids are unique.

**Evidence.**

- Calculated: the tables above, with a program that cuts a page into two halves.
- Practice, the id: "each record in a secondary index contains the primary key columns for the row"
  ([MySQL](https://dev.mysql.com/doc/refman/8.4/en/innodb-index-types.html), whole text). The page also says
  that a long key makes the other indexes larger.
- Practice, the reason: a stored address "is only possible, if the table row stays at fixed storage
  positions", and an insert "might split a leaf node"
  ([Winand](https://use-the-index-luke.com/sql/clustering/index-organized-clustered-index), whole text).
- Practice, the other way: rows in a heap "seldom move, and when they do move, they leave a forwarding
  address at the old location"
  ([Stairway to SQL Server Indexes](https://www.sqlservercentral.com/steps/bookmarks-in-sql-server-indexes-stairway-to-sql-server-indexes-level-6),
  whole text).
- Practice, both together: one system stores the id and also "a physical guess". If the row has moved, the
  guess is old, and the system searches by the id
  ([Oracle](https://docs.oracle.com/cd/E36909_01/server.1111/e25789/indexiot.htm), whole text).
- Measured on one system, by the author of a guide: with 10 million rows, 1 row cost 4 page reads with places
  and 8 with ids. 100 rows cost 104 and 418
  ([Winand 2014](https://use-the-index-luke.com/blog/2014-01/unreasonable-defaults-primary-key-clustering-key),
  whole text). These are reads of pages, also of pages that are in memory.
- Practice, a picture: a company draws both ways one after the other. With places, "when a tuple location
  changes, all indexes must be updated". With ids, "only the primary index needs to be updated". It also says
  that a look-up with ids searches two indexes
  ([Uber 2016](https://www.uber.com/blog/postgres-to-mysql-migration/), whole text; only the words beside the
  two drawings were read). There, a row gets a new place because it is changed, and not because a page is cut.
- From another field: papers can name another paper by its place on the web or by its DOI, which stays. In 1.6
  million references, 505,647 used the place although a DOI was there, and 397,412 used the DOI
  ([Van de Sompel and others 2016](https://arxiv.org/pdf/1602.09102), whole text). So people use the place even
  when a name is there. This is a count, and not a test with learners.
- Not read: one more page about the reason in SQL Server. Its address goes to another site now.

**Recommendation.** Two indexes around the table. First only the left one: a look-up goes to the page at
once. Then a new row cuts the page, and the scene asks how many entries are wrong. Then the right index with
the ids, and the same cut: one new sign, and no wrong entry. Then the price: the way of a look-up, and the case
in which no row moves. At the end,
the person takes a new row and a name to look up, and sees both sides.
