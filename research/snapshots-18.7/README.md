---
section: Database System Concepts, 7th edition, sections 18.7 and 18.8.1, pages 869 to 873
scenes: [one-moment]
date: 2026-12-30
---

# Snapshots: how to draw each idea

**The question of the scene.** Ben reads two prices while Ada changes them. Which prices does
Ben get?

**The answer.** Each finished change leaves a new version. A reader takes from each item the
last version that was finished at one moment, and does not wait for a writer.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. Two moments make a mix | One row for each price, and time goes to the right. The two reads are at two times. The learner looks for the moment that had both prices and does not find it | Calculated that it is exact. Argument that it is clear | The bars of idea 2 |
| 2. All values from one moment | The same rows. A price is a bar, from the moment a change is finished to the next one. One upright line at the start of the reader cuts one bar in each row | Calculated that it is exact. One indirect, measured result with two sides. Argument that it is clear | **Bars and an upright line.** The recommendation for all four ideas was taken without a separate answer of the owner, so it can still change |
| 3. The reader and the writer do not wait | The same work two times: with one place for each price the writer has a piece "waits", with old versions the piece is not there | Calculated, and one indirect, measured result with two sides | The same work two times |
| 4. Old versions need room | The same bars. An old bar goes when no open reader can need it | Argument | The bars of idea 2 |

**No study was found that compares two pictures of versions or snapshots with learners.** The
nearest measured results are about isolation levels, sequence diagrams and time lines, so
they are indirect. The recommendations are reasons, not proof.

What the research changed:

- A bar begins when the change is **finished**, not when the price is written. With the time of
  the writing, the upright line gives a wrong price in 9 of 20 mixes (calculated).
- "This pair of prices was never true" is not right for each mix. If Ben sees a change that is
  half done, the pair did stand in the database for a short time. It is right for the mix of the
  scene, because both new prices begin at one finished moment.
- "The line is not upright" does not mean "wrong". It is wrong only if the bars share no
  moment. So the last step has a start at which it goes well by luck.
- "Old" and "mixed" are two different things. A snapshot is often old. It is never mixed.
- "Nobody waits" is too strong. It is true for a person who only reads.

### Example data

The data is our own. A shirt costs 60, in the shop and on the web. Ada sets the prices, and
changes both to 80. Ben reads the shop at 9:02 and the web at 9:05.

| Run | Ada | Shop | Web | Ben gets, if each read takes the newest finished price | Ben gets, from one moment |
| --- | --- | --- | --- | --- | --- |
| The mix | 9:03 to 9:04 | 60, from 9:04 on 80 | 60, from 9:04 on 80 | 60 and 80 | 60 and 60 |
| Ada starts first | 9:01 to 9:04. She has changed the shop before 9:02, and changes the web after it | 60, from 9:04 on 80 | 60, from 9:04 on 80 | 60 and 80 | 60 and 60 |
| Ada waits for Ben | Wants to start at 9:03, works after 9:05 | 60, then 80 | 60, then 80 | 60 and 60 | 60 and 60 |
| Ada changes them two times while Ben is at work | 9:03 to 9:04, and once more after 9:04 | 60, from 9:04 on 80, then 70 | 60, from 9:04 on 80, then 70 | does not show | 60 and 60 |

In the second run, a wrong rule gives a third answer. "The newest price that somebody wrote
before I started" gives 80 and 60. And the run needs the old 60 at 9:02. With only one place for
each price, Ben gets 80 and 80 there, or waits for Ada.

For the last step there is a third row that changes alone: how many shirts are there. Each change
starts and ends between two reads of Ben. Ben reads
the shop, one minute later the web, and one more minute later the number of shirts.

| Row | Versions |
| --- | --- |
| Shop | 60, from 9:02:15 on 80, from 9:04:15 on 70 |
| Web | 60, from 9:02:15 on 80, from 9:04:15 on 70 |
| Stock | 10, from 9:03:15 on 9 |

| Ben starts at | Without old versions | Was it so at one moment? | From one moment |
| --- | --- | --- | --- |
| 9:01 | 60, 60, 10 | Yes | 60, 60, 10 |
| 9:02 | 60, 80, 9 | No | 60, 60, 10 |
| 9:03 | 80, 80, 9 | Yes, by luck | 80, 80, 10 |
| 9:04 | 80, 70, 9 | No | 80, 80, 9 |

### How to read this file

- The sources were read with a tool that gives text and quotes, not the pictures of a page.
  "(part)" means that only a part was read, and "(abstract)" only the abstract.
- "Calculated" means that a program of ours tried all cases of a small model, or many random cases
  where the text says so. The counts are counts of cases, not chances.
- Another reader, a program, opened each source again and calculated the numbers again. The text
  has its corrections. It could not see the book, the figures of a page, or the raw files.
- The mixes with "20" have one writer with three events (write shop, write web, finish) and one
  reader with three events (start, read, read).
- An "isolation level" says which wrong results a database permits. At "read committed", each
  query of a person can see a different moment.

## Idea 1: Two moments make a mix

**Idea.** A person who reads one value now and another one later can get a pair that was never
true, although each value alone is right.

**Structure.** Without the words of the topic: some lines in time, each cut into pieces, and
one touch on each line. Objects: prices, their pieces of time, reads. Operation: read a price.
The same: the piece that each price had at each moment.

**Usual errors.**

- A value that changes between two reads is not easy to explain. In a practice system, 64.2% of
  the answers about it were right at "read committed", and 73.9% at the weakest level. The tasks in
  which something can go wrong had 38.8% to 73.9%
  ([IPSJ report](https://ipsj.ixsq.nii.ac.jp/record/224128/files/IPSJ-CE23168004.pdf),
  measured, 53 students, part, no control group). It is one value that is read two times, not
  two values, so it is indirect.
- 64 of 66 beginners saw that two sellers can sell one seat to two people. Only 6 wrote about how
  the steps mix, but the question did not ask for it
  ([Lewandowski and others](https://cacm.acm.org/?p=31195), measured, part). Our guess, not
  tested: some learners think "my two reads are one moment".

**Candidates.**

- Before the search: one row for each price, and the reader as a line that is not upright,
  because the two reads are at two times. The next candidate is the same with bars.
- Rows with bars, and the line of the reader. The learner looks for the moment with 60 and 80.
  The bar with 60 in the shop ends where the bar with 80 on the web begins. So there is no such
  moment, and this can be seen. Passes. Weakness: people judge "at the same time" across
  separate rows badly. In a test with streams of a meeting, 49% of such answers were wrong with
  separate rows and 17.8% when the streams share one bar
  ([Waikato](https://researchcommons.waikato.ac.nz/bitstream/handle/10289/1781/Visualisation%20of%20parallel%20data%20streams%20with%20temporal%20mosaics.pdf?sequence=1),
  measured, 30 people, part). For "do these two bars overlap", another test had 0.52 with bars and
  0.84 with a picture of points (see idea 2). So the moment must be drawn: a line from row to row.
- A row of all pairs that ever were true: 60 and 60, then 80 and 80. The learner looks for 60
  and 80 there. It follows a definition of database research, in which a read is explained by
  the states that it could come from
  ([Crooks and others](https://www.cs.cornell.edu/~youerpu/papers/2017-podc-seeing.pdf),
  argument, part). Passes for the question "was it ever so?". Fails for "why?": it hides the
  two times of the reads.
- A picture from daily life: one look at the left shoe, a change behind a curtain, one look at
  the right shoe ([Jepsen](https://jepsen.io/consistency/phenomena/a5a), practice). Or many
  photographers who each take a part of a sky full of birds
  ([Chandy and Lamport](https://www.cs.princeton.edu/courses/archive/fall17/cos418/papers/chandy_lamport.pdf),
  argument, part). Fails: the old shoe is gone, so there is nothing that idea 2 can go back to.
- The usual list of steps, time goes down: one column for each person
  ([CMU](https://15445.courses.cs.cmu.edu/fall2025/slides/20-multiversioning.pdf)), or one list
  with the name of the person at each line
  ([Hermitage](https://github.com/ept/hermitage/blob/master/postgres.md)) (practice, part).
  Fails: the learner must keep the state of the prices in the head, and the two prices have no
  place of their own.

**Evidence.** Calculated: values come from one moment exactly if their bars share a moment. No
exception in all histories with 1 to 4 finished changes and 2 or 3 prices. If Ben reads in the
same order as Ada writes, and sees only finished changes, 6 of 20 mixes give 60 and 80, and this
pair was never true.

**Recommendation.** Rows with bars. Ask "When were the prices 60 and 80?" with the answer
"Never". The reason is the structure: the picture has a place for each moment, so the learner
can look for it.

## Idea 2: All values from one moment

**Idea.** The database keeps the old versions. A reader gets from each item the last version
that was finished when the reader started.

**Structure.** The same lines in time, and one cut through all of them. Objects: versions, and
one moment. Operation: finish a change, which begins a new version; and start a reader, which
chooses the moment. The same: old versions, because nobody writes over them.

**Usual errors.** No study was found about the choice of a version. Two wrong rules sound like
the right one: "the newest finished version at the time when I read", and "the newest version
that was written before I started". Each of them gives another result than the right rule in 9 of
20 mixes (calculated). An indirect sign for the second one: at the weakest isolation level, only
38.8% of the answers were right about a value that the other person had not finished
([IPSJ report](https://ipsj.ixsq.nii.ac.jp/record/224128/files/IPSJ-CE23168004.pdf), measured,
part).

**Candidates.**

- Before the search: versions as bars over time in each row, and the reader as an upright line
  at one moment. The next candidate is the same.
- **Bars and an upright line.** The line stands at the start of the reader. It cuts one bar in
  each row, and these are the values that the reader gets. The later read still happens at its
  own time, but it goes back along its row to the line. So the line that leaned in idea 1 stands
  up. Passes. Limits: it can look as if Ben reads all prices at once, so the real time of each
  read must stay visible. It can also look as if the database copies everything at the start. A
  change that is not finished needs its own look, outside of the row.
- Piles of cards. Each price is a pile, a new version goes on top, and a divider goes on each
  pile when the reader starts. The reader takes the first card below the divider. It is right in
  all 141 cases of the calculation. Passes. Weakness: "one moment" is not one thing, it is one
  divider for each pile. And equal height looks like equal time. But in 24 of 66 rows of cards the
  two cards did not begin together, and in 14 of 66 they were never true together (2 prices, 3
  changes, calculated). A related error: in a test with layers of rock, most pupils of grades 7
  and 8 used only the order in one pile and did not connect the piles
  ([Dodick and Orion](https://serc.carleton.edu/files/serc/dodickorion-fin.pdf), measured, 285
  pupils of grades 7 to 12, part).
- One whole page for each moment. Fails: it suggests that each change copies everything, and the
  usual word "snapshot" suggests the same. "A snapshot is certainly not a physical copy", says
  [Postgres Pro](https://postgrespro.com/blog/pgsql/5967899) (practice, part).
- Bars for the people, and one mark for the snapshot
  ([Postgres Pro](https://edu.postgrespro.com/16/dba2-16-en/dba2_03_mvcc_snapshots.html),
  practice, part). It shows the word "finished" well: only a bar that ends before the mark counts.
  Fails alone: the prices are not in it. The scene has these bars below the rows of the prices.
- The usual picture: the steps in columns, and a table of the versions with a number for the
  begin and the end
  ([CMU](https://15445.courses.cs.cmu.edu/fall2025/slides/20-multiversioning.pdf), practice,
  part). Fails: the learner must compare numbers for each value, and the snapshot is only a
  sentence. In 9 of 20 mixes, the last finished value above a read is not the value that the
  reader gets (calculated).

![Bars and an upright line](one-line.svg)

![Piles of cards with a divider](piles.svg)

The first sketch shows the run "The mix". The second one shows the last step, with a start of Ben at
9:01 or 9:02.

2D is enough: time is one axis and the items are the other one.

**Evidence.**

- Calculated: a line at the start of the reader cuts exactly one bar in each row, and these bars
  are the state after the last finished change. No error in 20,000 random histories with 2 to 4
  values and 1 to 5 writers.
- Measured, indirect: for questions about the start of a bar, the score was 0.85 with bars and 0.70
  with a picture of points. For "do these two overlap" it was 0.52 with bars and 0.84 with points,
  and over the whole test 0.61 and 0.69. So bars are good for the start and the end, and weak for a
  shared moment
  ([Qiang and others](https://qiang-yi.github.io/pubs/QY_JVLC.pdf), about 258 students, part).
- Argument: distributed systems use the same line. If a cut through several time lines is
  consistent, it can be drawn as one upright line
  ([Mattern](https://courses.csail.mit.edu/6.895/fall02/papers/Mattern/VirtTime_GlobState.pdf),
  a theorem, there without its proof, part).

No source was found that draws this combination, so it is new. Close to it are a grid with one
row for each time and one column for each object
([Wikipedia](https://en.wikipedia.org/wiki/Multiversion_concurrency_control), practice, part) and
a query that turns aside to older blocks
([Oracle](https://docs.oracle.com/en/database/oracle/oracle-database/19/cncpt/img_text/cncpt069.html),
practice).

**Recommendation.** Bars and an upright line. The reason is the structure: one moment is one
object. Show one case in which Ada has started and is not finished when Ben starts, and ask which
price Ben gets. At the end, the person moves the start of Ben, with old versions and without them.

## Idea 3: The reader and the writer do not wait

**Idea.** If there is one place for each price, a reader and a writer must wait for each other,
or a mix is possible. With old versions, neither of them waits.

**Structure.** Objects: places for a value, and people who need them. Operation: use a place.
The same: the work of both people.

**Usual errors.** No study was found. The usual sentence "readers do not block writers" has
limits. A second writer of the same price still waits
([PostgreSQL](https://www.postgresql.org/docs/14/transaction-iso.html), practice, part). A
reader that asks for a lock, `SELECT ... FOR UPDATE`, also takes part in the waiting, and there is a
rare case with distributed transactions in which a reader waits
([Oracle](https://docs.oracle.com/en/database/oracle/oracle-database/19/cncpt/data-concurrency-and-consistency.html),
practice, part).

**Candidates.**

- Before the search: no picture was planned.
- The same work two times. With one place, the row of Ada has an empty piece with the word
  "waits". With old versions, the piece goes away and her work moves to the left. Passes.
- The sentence without a picture
  ([PostgreSQL](https://www.postgresql.org/docs/18/mvcc-intro.html), practice). Fails: it hides
  the reason, which is the old version.

**Evidence.**

- Calculated: with locks that each person keeps to the end, somebody waits in 4 of 6 orders of
  the two reads and the two writes. With old versions, it is 0 of 6.
- Measured, indirect: for questions that apply the diagram, a sequence diagram that marks the
  waiting gave 0.642 of 1 and a normal one 0.482 (p < 0.05, one-tailed). For questions about the
  understanding of the diagram it was 0.593 against 0.683, no clear difference. An easier
  experiment before it had no clear effect
  ([Xie](https://getd.libs.uga.edu/pdfs/xie_shaohua_200808_phd.pdf), 38 and 24 students, part).

**Recommendation.** The same work two times, one after the other in the same picture, and the
motion between them is the waiting that goes away. Say that it is about a person who only reads.

## Idea 4: Old versions need room

**Idea.** The database must keep an old version as long as an open reader can need it.

**Structure.** Objects: versions and open readers. Operation: throw a version away. The same:
the version of each open reader.

**Usual errors.** No study was found.

**Candidates.**

- Before the search: no picture was planned.
- The same bars. Ben stays open and Ada changes the prices again and again. All versions since
  the start of Ben stay. When Ben is done, the old ones go. Passes.

**Evidence.** Argument, from the book. A version can go when a newer one is also older than the
oldest open reader.

**Recommendation.** One short step in the same picture. It is the price of idea 3.

## What this section does not show

Two people who both read a snapshot and both write can still make an error together. This is
"write skew", and it needs its own scene. So no sentence says that a snapshot makes everything
safe.
