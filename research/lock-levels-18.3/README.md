---
section: Database System Concepts, 7th edition, section 18.3, pages 853 to 857
scenes: [marks-above]
date: 2026-12-31
---

# Locks at more than one level

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. A mark on each box around a locked row | Boxes in boxes. Each box has a head with a place for each person. A mark stands in the head, and a lock on the whole table covers all of its rows | Calculated that the rule is exact. **Two of three measured comparisons of pictures, with other data, speak against boxes in boxes.** Both had better results for bars in layers, one of them only for finding a part of a tree. No test of this picture | **Open: the boxes with heads, or bars in layers.** Taken for the scene: the boxes with heads |
| 2. Which locks can be together | The same picture, and two sentences: on one box, two fit if both read, and two marks fit, even to change. In all other cases, the second person waits | Calculated that this says the same as the table of four kinds of lock | Not open |

**No study was found that tests a picture of this idea with learners.** The recommendation is a
reason, not proof.

The owner asked for work without a stop. So the scene uses the recommendation, and the owner can
still change it.

**Question of the scene.** How does a person who wants a whole table see that somebody works on one
row of it?
**Answer.** Before a person locks a row, they leave a mark on the shop and on the table around it. So
a look at the shop and a look at the table are enough, and nobody has to look at the rows.

What the research changed:

- Before the search, the picture was a tree with points and lines. The words of two courses also describe
  levels or a tree. We did not see their drawings. In a tree,
  "the whole table" is a point with lines to its rows. In boxes, it is one thing, and a lock on it
  can cover it.
- The usual table of five kinds of lock has 25 fields. For the four kinds without the double one, two
  sentences say the same: on one box, two fit if both read, and two marks fit, even to change. So the
  scene has no table. This is the third form of the rule. "They collide only if one wants all and one
  changes" was wrong for a reader who thought of two different people. "They fit if nobody wants all"
  was wrong for two people at the same row, because nobody says "all" about a row.
- With boxes, the fitting words are "around" and "inside", not "above" and "below". The scene uses
  them.
- A mark must not show the row. In bars in layers, the eye reads the place of a mark as "above the
  hat". The mark in a database does not say this.
- Two people with a mark on the same table do not stop each other. The first list of the project
  names this as the usual error. No measured result about it was found, but a manual says it in
  strong words. So the scene asks a question about it.

### Example data

The data is our own. A shop has two tables.

| prices | shirt | belt | socks | scarf | hat | gloves | all |
| --- | --- | --- | --- | --- | --- | --- | --- |
| before Ada | 60 | 20 | 10 | 25 | 30 | 15 | 160 |
| after Ada | 60 | 20 | 10 | 25 | 35 | 15 | 165 |

| orders | Mia | Leo | Zoe |
| --- | --- | --- | --- |
| | belt | hat | shirt |

- Ada changes the hat. It is row 5 of 6. Without marks, Ben looks at 5 rows until he finds her lock.
  If no row has a lock, he looks at all 6.
- With marks, he looks at 2 boxes: the shop and the table. This number stays the same if the table
  has a million rows.
- If both people have one wish each (to read or to change; the shop, a table, or a row), there are
  576 cases. In 156 of them, the second person must wait. These are exactly the cases in which both
  want a common row and at least one of them changes. Without marks, if a person looks only at the
  boxes on the way in, 60 of the 156 are missed.

| On one box | reads inside | changes inside | reads all | changes all |
| --- | --- | --- | --- | --- |
| reads inside | together | together | together | wait |
| changes inside | together | together | wait | wait |
| reads all | together | wait | together | wait |
| changes all | wait | wait | wait | wait |

### How to read this file

- The pages of the book were not read for this file. Their numbers and the main sentences come from
  the plan of the project. The book must be compared before or after the merge.
- The sources were read with a tool that gives text and quotes, not the pictures of a page. So a
  drawing is known only by the words around it. "(part)" means that only a part was read.
- "Calculated" means that a program of ours counted it.
- Another reader, a program, opened the sources again and calculated the numbers again. The text has its
  corrections. It could not see the drawings of the sources, and it did not have the book.

## Idea 1: A mark on each box around a locked row

**Idea.** Before a person locks a row, they leave a mark on each box around it. So a person who wants
a whole box sees at the box itself that somebody works inside.

**Structure.** Boxes in boxes. Operations: go in from the outside, leave a mark on each box on the
way, and lock the last one. Then give back from the inside out, or give back everything at the end in
any order. What stays true until the person starts to give back: all boxes around a lock have a mark or
a stronger lock of the same person. So a question about everything in a box has its answer at the box.

**Usual errors.** No study found about locks at more than one level.

- "A mark on the table blocks the table." The manual of MySQL says that intention locks block nothing
  but requests for a full table
  ([MySQL 8.4](https://dev.mysql.com/doc/refman/8.4/en/innodb-locking.html), practice, part).
- Locks on rows are enough. A blog says that the database must then check every single row. Its
  example is a lock on a page of the table, not on the whole table
  ([SQL Server Central](https://www.sqlservercentral.com/blogs/intent-locks-in-sql-server), practice).
- In 216 exam answers about locks in programs, only about half removed all errors
  ([Strömbäck and others](https://core.ac.uk/display/235215411), measured, abstract, no control
  group). It is about threads, so it is indirect.

**Candidates.**

- Before the search: a tree with one point for the database, points for the tables and many points
  for the rows. Marks stand on the points. Two courses use this form: one draws the levels below each
  other with one name for each level
  ([Wisconsin](https://pages.cs.wisc.edu/~yxy/cs764-f25/slides/L16.pdf)), and the other one speaks of a
  tree ([Purdue](https://www.cs.purdue.edu/homes/clifton/cs44800/MultiLevelLock.pdf), practice, part).
  Passes for the question which boxes get a mark. Fails for the question what a lock on the table
  covers: the table with all its rows is not one object.
- Boxes in boxes with heads. The shop is a box, and each table is a box with a head and rows. Each
  person has an own column, so the marks and the lock stand below each other. A lock on the table goes down over all
  rows. Passes. Limits: with more than three levels, the boxes get too small. Two people need two
  columns, so ten people do not fit. That a mark and a lock collide is not a place in the picture:
  the words "Ben waits" must say it.
- Bars in layers: a bar for the shop, below it a bar for each table, and below them the rows. Each bar
  is as wide as all that it contains. Passes. It has the best measured results for the question what
  is above a thing. Limits: a mark stands above its row, so the picture says more than the mark does.
  On a phone, nine rows side by side have no space for their names.
- A door with a sign for each room and each floor. It is good as words, but it is a second world
  beside the table. Fails: a person at a door does not lock a whole floor with one sign, and a new
  comparison costs a step.
- A list of all locks, as a database keeps them. Fails: nobody sees which box is inside which one.
- The table with 25 fields. Fails for the main question: it says who can be together and not why. It
  comes back as one sentence in idea 2.

**Evidence.**

- Measured, other data: 12 people compared bars in layers, half rings and boxes in boxes. For the
  question how two things are related (parent, child, ancestor), bars took 20.0 seconds and boxes 44.2.
  For the closest common box, 20.3 and 33.0 seconds. The boxes were liked least. The tree was real and
  large ([Woodburn and others 2019](https://arxiv.org/pdf/1908.01277), measured). **This speaks against
  boxes in boxes.**
- Measured, other data: 14 people, six pictures of trees. For finding a part of a tree, bars in layers
  were one of the two best, and boxes in boxes with margins were the worst. For following a connection,
  both were in the last group
  ([Dang and others 2017](https://ceur-ws.org/Vol-1947/paper05.pdf), measured). **This speaks against
  boxes in boxes, too.**
- Measured, other data: 40 people named the relation of two things in three pictures. Boxes in which
  the outer ones are not visible: 30% correct. Boxes with visible outer boxes and a color for the title:
  72%. A picture like a map: 86%, but slower
  ([2019](https://ar5iv.labs.arxiv.org/html/1909.09351), measured, part). So the outer boxes need their
  own space and their own head.
- Measured, other data: 33 students got questions with the words "inside" or "under". Words that fit the
  picture had an effect on the time only after a correction
  ([Ziemkiewicz and Kosara 2008](https://www.tableau.com:443/sites/default/files/2023-01/Ziemkiewicz_InfoVis_2008.pdf),
  measured, part). It is weak, but it is the reason for the words "around" and "inside".
- Argument, from the paper that has the idea: a person who starts in the middle of the tree breaks the
  rule for all others, so locks are taken from the outside in. They go back from the inside out, or all
  at the end in any order
  ([Gray and others 1976](https://www.cs.purdue.edu/homes/bb/cs542-20Spr/readings/cc/granularity-locks.pdf),
  argument, part).
- Calculated: 576 cases, see the example data.

**Recommendation.** The boxes with heads. This is a reason from the structure, **against a part of the
measured results**. The table with its rows is one object, and this object is what Ben wants. A mark in
a head says "somewhere inside, or soon", and no more. One study had a large tree. For the others, we
do not know the size. Most questions were about how two things are related, but one was about finding a
part of a tree, and there the boxes were the worst. Here there are three levels, and each box has a head with a place
for each person. No study tested such a picture. The bars in layers are still possible.

## Idea 2: Which locks can be together

**Idea.** Two people can be on one box if both only read, or if both only have marks there.

**Structure.** A lock has two properties: all of the box or something inside, and read or change. Two
marks say nothing about a common row, so the rows decide. As soon as one person wants all, each row
that the other person takes is a common row. So the rule does not wait for the rows to decide. Then only
two readers can be together.

**Usual errors.** Two marks to change are seen as a conflict. A person who learned "two writers never
together" can take this rule to the table (argument, no study found).

**Candidates.**

- Before the search: the table with the kinds of lock, as in the courses. Fails: 16 or 25 fields
  to learn, and the reason is not there.
- Cases one after the other in the picture of idea 1, and then the rule in two sentences. Passes.

**Evidence.** Calculated: the rule gives the same answer as the table for all 16 pairs of the four
kinds. It also follows from the rows: for a table with two or more rows, the pairs that wait are
exactly the pairs that have a common row with a change for each possible choice of rows. The paper of
1976 gives the same reason for two marks: the locks further down decide
([Gray and others 1976](https://www.cs.purdue.edu/homes/bb/cs542-20Spr/readings/cc/granularity-locks.pdf),
argument, part). A fifth kind of lock reads all of the box and changes something inside. It is both
locks together, and the rule is right for each of its two parts, but not for both as one lock. The
scene does not show this kind.

**Recommendation.** The cases and the two sentences, in the picture of idea 1. Not open, because the table
fails.
