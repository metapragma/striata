---
section: Database System Concepts, 7th edition, sections 18.4.3 and 18.10.2, pages 858 to 861 and 887
scenes: [phantom-row]
date: 2026-12-31
---

# The phantom row: how to draw each idea

**The question of the scene.** How can two people be in conflict if they touch no common row?

**The answer.** The answer of a search also depends on the places in its range that are empty. A lock on each found
row does not cover these places. In the repair of this scene, each lock also covers the empty place before its row, the
search locks the next row after its range too, and each new row first asks the next row.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. A search and a new row are in conflict | A line of prices. The rows are pieces on it, and the range of the search is a band. The new row comes into an empty place of the band | Calculated that no new row meets a lock on a found row. Argument that the picture is clear, with indirect measured results | **The line of prices.** The recommendation was taken without a separate answer of the owner, so it can still change |
| 2. The next row guards the empty place | The same line. The lock of a row grows to the left, up to the row before. The new row goes to the right, up to the next row, and asks there | Calculated. Practice for a lock as a row with the place before it. The band of the range on the same line is our own idea | The same choice as for idea 1 |

**No study was found** that tests a picture of phantoms or of locks on an index with learners. So the recommendations are
reasons, not proof.

What the research changed:

- A common picture is a list of steps in two columns: count, insert, count again. It shows the two different answers, but
  not why no lock noticed the new row. It also looks the same as a changed value that is read two times.
- A sorted list is near to a real index, but it has no place for the range. In a small model, in 36% of the cases one slot of the list
  holds places in the range and places outside of it (in 21%, this slot is between two rows, and in the other cases it is at an end of the list). So a list cannot show the price of the repair.
- The example needs a new row after the last found row. Without it, nobody can see why the next row after the range needs a lock.
- The repair has a price, and it is on both sides of the range. One programmer reported it as an error of the
  database. So the scene shows it.

### Example data

The data is our own. A shop has four things. Ada wants to know how many of them cost from 10 to 20. Ada looks two times.
Ben adds a book between the two looks.

| Row | Price | In the range |
| --- | --- | --- |
| pen | 5 | no |
| cap | 12 | yes |
| mug | 17 | yes |
| bag | 26 | no |

The prices are whole numbers from 1 to 30, and a new row has a price that no other row has. So there are 9 empty places in the range and 17
outside.

| Locks of Ada | Empty places in the range without a lock | Places outside where a new row must wait |
| --- | --- | --- |
| Row locks: only the two found rows | 10, 11, 13, 14, 15, 16, 18, 19, 20 | none |
| Wide locks: each one reaches back to the row before | 18, 19, 20 | 6, 7, 8, 9 |
| Wide locks, and also the next row, the bag | none | 6, 7, 8, 9, 21, 22, 23, 24, 25 |

The lock is called "wide" and not "long", because a "long" lock usually means a lock that a person keeps until the end.

### How to read this file

- The sources were read with a tool that gives text and quotes, not the pictures of a page. "(part)" means that only a part was
  read, and "(abstract)" only the abstract.
- "Calculated" means that a program of ours tried all cases of a small model: prices from 1 to 10, each set of rows without equal prices,
  each range, and each new price. These are 56,320 pairs of a set of rows and a range. The counts are counts of cases, not chances.

## Idea 1: A search and a new row are in conflict

**Idea.** The answer of a search depends on the rows that fit, and also on the rows that are not there. If another person adds a row
that fits, the answer changes. But the two people have touched no common row, so locks on rows do not notice it.

**Structure.** Without the words of the topic: points on a line, and an interval. The question is how many points are in the interval. The answer
depends on the whole interval, also on its empty places. A guard stands only at each point. Objects: rows, a range, locks. Operation: put a new
point on the line. The same: each guard stands, and no guarded point changes.

**Usual errors.**

- "If all rows that I read are locked, my answer cannot change." This is our guess about learners.
- In a practice system about two transactions, 53 students chose one of four explanations. If a phantom could occur, 61.7% to 67.1% of
  the answers were right. If a changed value could occur, it was 64.2% and 73.9%
  ([IPSJ report 2023](https://ipsj.ixsq.nii.ac.jp/record/224128/files/IPSJ-CE23168004.pdf), measured, part, no control group). So there is no proof that the
  phantom is harder.
- People use what is there more than what is absent. 126 people judged from which source a card with letters came. The letters on the card were used more often
  than the missing letters, also when they pointed to the wrong answer. In one of the mixed cases it was the other way round (30% and 37%) ([Cherubini and others 2013](https://boa.unimib.it/retrieve/e39773b1-8322-35a3-e053-3a05fe0aac26/Cherubini-2013-Psychological%20Res-AAM.pdf),
  measured, part, indirect).
- Many learners see nothing between two neighbours. Of 212 pupils, about one third said at least one time that there is no number between two given numbers
  ([Vamvakoussi and others](https://olympias.lib.uoi.gr/jspui/bitstream/123456789/31003/1/What_fills_the_gap_between_discrete_and.pdf), measured, part, indirect).

**Candidates.**

- Before the search: a line of prices with a band for the range, and the found rows get locks. The next candidate is the same.
- **A line of prices.** Each row is a piece at its price, and the range is a band. A new row comes into the band between two locks and touches none of them. Passes.
  The empty places are visible before the new row comes. Limits: the line does not show the time, so the two counts must stand beside it. It can look as if a long
  empty place matters more, but only the order counts. If two rows have the same price, they stand on the same place. So all prices in the scene are different.
- Prices to the right, and time goes down. Each row is an upright line from the moment of its start. The first look crosses two lines, and the second one crosses
  three. Passes for the question "when does the new row come?". Weak for idea 2: the place without a lock is a small part of a plane with two axes.
- A sorted list, and the new row pushes two rows apart. Fails: the range is not in the picture. If the range has no row, there is no place for it at all.
- Two columns with steps, the usual form ([CMU](https://15445.courses.cs.cmu.edu/spring2025/slides/18-timestampordering.pdf), practice, part). Fails: no lock and no empty
  place is in the picture. Two other courses only have text for the phantom.

![A line of prices with three kinds of locks](line.svg)

![Prices to the right, and time goes down](plane.svg)

2D is enough. The price is one axis. The height shows who holds what.

**Evidence.**

- Calculated: with locks on the found rows only, no new row in the range meets a lock, in all 112,640 cases.
- Measured, indirect: 100 people compared bar charts. Without a direct question, 30.7% or 50.0% of the answers named something that was missing. With a direct question,
  it was 88.0% and 91.3%. This question already said that something can be missing, and it came second about the same charts ([arXiv 2601.07234](https://arxiv.org/html/2601.07234v1), part). So the scene asks a question about it.
- Argument from a source: two looks are not necessary. In one example, a person reads a list. Then another person adds a row and changes a stored
  total. Then the first person reads this total, and no order fits ([Berenson and others 1995](https://arxiv.org/pdf/cs/0701157), part). So the scene must not say that one look is always safe. A row whose price changes into the range
  is the same case.
- A limit: a database that reads from a snapshot gives Ada the same count two times without these locks (scene `one-moment`). This scene is about
  a database that works with locks.
- One conflict alone is no error. It only says who is first. Here, the first look is before Ben and the second one is after Ben. This is a ring, as in the scene
  `who-comes-first`.

**Recommendation.** The line of prices. The reason is the structure: a search is a question about an interval, so the interval must be one object in the
picture.

## Idea 2: The next row guards the empty place

**Idea.** An empty place has no row, so nobody can lock it. The next row stands for it. The lock of a row covers the row and the empty place before it, up to the row before.
A search locks each row that it finds and the next row after its range. A new row first needs the lock of its next row. Then each new row in the range meets a lock of the search.

**Structure.** Points cut a line into pieces, and each piece belongs to the point at its right end. A claim on an interval becomes a claim on all pieces that touch it. So it is a
little too large at both ends, and never too small. Operation: go to the right to the next point, and ask there. The same: each place belongs to exactly one point. After the last row, there must be an end
mark that can have a lock too.

**Usual errors.**

- "It is enough to lock the rows that I found." Our guess. With wide locks, it is wrong for places after the last found row, and for a range that has no row.
- Which empty place belongs to a row? A programmer read the manual and still could not tell the names apart, or say if the place before or after a row is locked
  ([MySQL bug 36988](https://bugs.mysql.com/bug.php?id=36988), practice, part, one person). So a lock and the place before its row must be one object.
- A wait outside of the range looks like an error. In one report, a person deletes all rows from 100, and another person cannot add 50. A part of it was then
  changed in the database, for a search that starts at a row that exists
  ([MySQL bug 9354](https://bugs.mysql.com/bug.php?id=9354), practice, part, one report).

**Candidates.**

- Before the search: a lock on the next row after the range, as the last step. The next candidate shows also why the next row is the right one.
- **The same line. A lock grows to the left, and a new row goes to the right.** The hole in the band is visible as one place, from 18 to 20. The lock of the bag closes it, and the parts of the locks outside of the
  band are the price. Passes. The nearest source is a line with points and the places between them, in the blog of the MySQL team, where a place has the name of the row after it
  ([MySQL blog](https://dev.mysql.com/blog-archive/innodb-data-locking-part-2-locks/), practice, part). There, the range of the search is not on the line.
- One page of an index with a box for each place between two keys
  ([CMU](https://15445.courses.cs.cmu.edu/spring2025/slides/18-timestampordering.pdf), practice, part). Fails: neither the range nor the new row is in the picture, so nobody can see who
  waits and why.
- A list of intervals: (10, 11], (11, 13], (13, 20]
  ([MySQL manual](https://dev.mysql.com/doc/refman/8.4/en/innodb-locking.html), practice, part). Fails: it is exact, but the reader must compare the numbers in the head.

**Evidence.**

- Calculated: with wide locks on the found rows only, 47,103 of 112,640 new rows in the range (42%) meet no lock. All of them come after the last found row, or the range has no row. With the lock of the next row, each one meets a lock.
- Calculated: this last form also stops 75,772 of 168,960 new rows outside of the range (45%). They are one half on each side.
- Practice: the direction is a choice. A course in Munich joins each row with the place *after* it, and then the search also locks the last row *before* its range, if no row is at the start of the range
  ([TU Munich](https://db.in.tum.de/teaching/ss22/transactions/pdf/chapter9.pdf?lang=en), part). The name "next-key lock" also has two meanings: in the MySQL manual it is a row with the place before it, and in the slides of CMU a row with
  the place after it. So the scene says the direction in words.
- Practice: a new row needs the lock of the next row only for a short time in SQL Server
  ([Microsoft](https://learn.microsoft.com/en-us/previous-versions/sql/sql-server-2008-r2/ms191272(v=sql.105)), part) and in an early paper
  ([Mohan 1990](https://vldb.org/conf/1990/P392.PDF), part). So the scene says that Ben *asks* there, and not how long Ben keeps the lock.
- Practice: a search that finds nothing also needs this lock. In SQL Server, it is the next row (the same Microsoft page, part). If there is no next row, there is one special lock for the end of the index (Mohan 1990, part).
- A limit: in MySQL, two people can hold such a lock on the same empty place, and each one then stops the new row of the other one
  ([MySQL manual](https://dev.mysql.com/doc/refman/8.4/en/innodb-locking.html), practice, part). In the scene only Ada searches, so this does not matter.
- Measured, indirect: 29 children of grade 6 worked with number lines. 6 of them counted at least one time the marks and not the spaces between them
  ([Horne 2008](https://acuresearchbank.acu.edu.au/download/b0c42bc06b73134adfb9b309ec012b29c92246652cbb242db5202bbb5b4c4b04/264132/Horne_2008_Fraction_number_line_tasks.pdf), part).
  So a lock is a surface over the empty place, and not only a sign at the row.

**Recommendation.** The same line. The reason is the structure: "the next row stands for the empty place" is one motion in the picture, and a hole in the cover of the band is the usual error.
