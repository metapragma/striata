---
section: Database System Concepts, 7th edition, sections 6.4, 6.7.4 and 6.7.6, pages 252 to 256 and 268 to 271
scenes: [line-to-column]
date: 2026-12-31
---

# A line becomes a column, or a table of its own: how to draw the idea

**The question of the scene.** When is a column enough, and when do the lines need their own table?

**The answer.** A line between two rows is two ids. If each row on one side has at most one line, the id of the other
side fits into one new cell of this row. So the lines are one new column. If a row on each side can have two lines, one of
the cells would need two ids. Then each line stays a row, and the rows are a table of their own.

**Pages not compared yet.** The book was not available on the day of this file. The rules below come from our own
calculation and from open sources. A comparison with the pages above is still open.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. A line becomes a column, or a table of its own | Two tables with lines between their rows. Each line becomes a small row of two ids. The small rows go to one side. If no other row wants the same cell, the two equal ids become one, and one new cell is left. If two rows want one cell, they wait beside it, and all rows go back and stay a table | Calculated that the rows and the counts are right. Measured, indirect: beginners made more errors when they wrote a relationship as tables than when they drew it. Argument that the picture is clear | **The line is a row, and it moves.** The recommendation was taken without a separate answer of the owner, so it can still change |

**No study was found** that tests a picture in which lines become rows, and none that counts how many people put the
column on the wrong side (about 22 searches from two sides). One small study has points for this step, but it tests no
picture. So the recommendation is a reason, not a proof.

What the research changed:

- The first picture had the lines and the column only. Now each line is first a row of two ids. This one motion explains
  both ends: the column is this row after it melts into a table, and the table of the lines is this row when it stays.
- The scene tries the wrong side first. There the collision is seen, and it is the reason for the rule.
- "The column goes to exactly one side" is false. If each row on both sides has at most one line, both sides are right.
- "At most one" is a rule for all rows that can come, not a fact about the rows of today. The scene says so in words.
- A table of its own is always right, also with "at most one". The column is only enough. So the scene says "enough", and it
  never says that the table is an error.
- The reason for the table of its own is "any number", and not "two". With "at most two", two columns would do.
- No signs for "one" and "many". Books and tools read them in two opposite ways, and the rows show the rule without them.

### Example data

The data is our own.

| trainee | name |
| --- | --- |
| 1 | Mira |
| 2 | Jonas |
| 3 | Elif |
| 4 | Timo |
| 5 | Nele |

| teacher | name |
| --- | --- |
| 70 | Falk |
| 80 | Greta |
| 90 | Igor |

The lines are 1 and 70, 2 and 80, 3 and 80, 5 and 80. Later comes 2 and 70, the second teacher of Jonas. The ids of the two
tables are far from each other, so no one confuses them. No two lines cross.

| Where the lines go | With four lines | With the second line of Jonas |
| --- | --- | --- |
| a column at the trainees | 70, 80, 80, null, 80 | Jonas needs two ids in one cell |
| a column at the teachers | Greta needs three ids in one cell | Falk needs two ids, Greta three |
| a table of its own | four rows | five rows |

With 5 trainees and 3 teachers there are 15 lines and 32,768 sets of lines (calculated):

| The lines fit | Sets | Count |
| --- | --- | --- |
| at the trainees | 1,024 | each trainee has one of three teachers, or none: 4 × 4 × 4 × 4 × 4 |
| at the teachers | 216 | each teacher has one of five trainees, or none: 6 × 6 × 6 |
| at both sides | 136 | 1 + 15 + 60 + 60 |
| in a table of their own | 32,768 | all of them |

Chance can hide the rule. Of the 1,365 sets with four lines, 405 fit at the trainees, although nothing asks for it.

### How to read this file

- The sources were read with a tool that gives text and quotes, not the pictures of a page. So we do not know all that they
  draw. "(part)" means that only a part was read.
- "Calculated" means a proof, or a program of ours. It shows that the rows of a picture are right. It does not show that the
  picture is clear.

## Idea 1: A line becomes a column, or a table of its own

**Idea.** A table has no lines, only values. A line can be written as two ids. Where these ids can go follows from the
largest number of lines that one row can have.

**Structure.** Two sets, and a set of pairs. If each member of one set is in at most one pair, the pairs can be stored as one
value beside each member, or as nothing. Else they need a list. In this list, each row has exactly one member of each set.
So it is one rule, and it is used two times: a value can stand beside a thing only if the thing has at most one (argument).
Category theory draws the same structure: a relation that is not a function gets its own box, and two arrows leave this box
([the paper](https://arxiv.org/html/1102.1889), practice, part). What stays the same: the pairs. No way of writing them may lose
one or add one.

**Usual errors.**

- The id of each side goes into the table of the other side. This was reported for beginners who write tables directly,
  without a count ([Batra and others 1990](https://sceweb.sce.uhcl.edu/yang/teaching/csci5333Fall04/p126-batra.pdf), measured, part).
- The key points the wrong way. In 200 exam papers, 40 students (20%) made an error in the step from the drawing to the
  tables. The example of the authors is a table that points to itself, and the subordinate is stored in place of the
  supervisor ([the study](https://www.frontiersin.org/articles/10.3389/feduc.2025.1554089/full), measured, part).
- Several ids with commas in one cell. It starts from a right column and comes with the second partner. Then a look-up, a
  change and a check of the ids fail ([a text for programmers](https://dev.to/pi3o1416/sql-antipatterns-jaywalking-4ijd),
  practice, part). Two ids can be one value, a list. In a test with a machine that gives two cans for one button, 8 of 36 students
  said that this is never a function ([the study](https://par.nsf.gov//servlets/purl/10113944), measured, part, indirect). So
  the reason is not that a cell is too small. The reason is that no number in the list finds its row.
- "Two are fine, but not three." One of nine pupils said this about arrows between two sets ([the
  interviews](https://bsrlm.org.uk/wp-content/uploads/2016/02/BSRLM-IP-23-1-1.pdf), measured, part, indirect). In tables, this
  thought gives the columns "teacher 1" and "teacher 2" (argument).
- A row without a line is forgotten. In four drawings with arrows, 52% to 80% of 342 pupils were right. With a right reason
  it was only 33% to 61%. In the hardest drawing they forgot that each element needs a partner ([the
  study](https://ojs.lib.unideb.hu/tmcs/article/download/10982/9741/21913), measured, part, indirect). In our data this is
  Timo.
- A table of its own where a column is enough. A known tool for programmers makes it by default ([a
  text](https://vladmihalcea.com/the-best-way-to-map-a-onetomany-association-with-jpa-and-hibernate/), practice, part). It is not
  wrong, only more.

**Candidates.**

- Before the search: the lines, and beside them the table with its new column. Passes for "which id is in which cell".
  It does not show why the other side fails, and the table of the lines comes as a second rule.
- **A. The line is a small row, and it moves** ([sketch](rows-of-lines.svg), the teachers are tried). Passes. A small row is
  one pair, and a cell has a place for one of them. Two rows that want one cell are the reason for the rule. It breaks with many
  lines, because the table in the middle gets high. It has a place for all 15 lines only with small letters.
- B. A grid with one mark for each line ([sketch](grid.svg)). If each row has at most one mark, the grid folds to one
  column. Passes for "which side fits", and both sides are equal in it. But the teachers are heads of columns and not
  rows, so "80 finds Greta" cannot be seen.
- C. Two boxes, one line, and signs for "one" and "many". This is the most common picture ([one
  example](https://www.cs.purdue.edu/homes/bb/cs448_Fall2017/lpdf/Chapter09.pdf), practice, part). Fails: it has no rows, so it
  gives a rule and no reason. And the signs have two opposite readings ([an
  article](https://arxiv.org/pdf/2610.02603), argument, part).
- D. Two ovals with names, and arrows between them, as in school. Fails alone: it ends at "yes" or "no" and never becomes a
  cell. Its lines are the start of A.
- E. Employees, departments, and a mark for each relationship between them ([lecture
  notes](https://cs.ulb.ac.be/public/_media/teaching/infoh303/ernotes2p.pdf), practice, part). Passes for the table of its
  own: the marks are its rows already. But they do not move, and the column is not in it. A is this picture with the motion.

**Evidence.** Calculated: the counts above, and a run on SQLite for each wrong way. Measured, but indirect:

- 47 students in four small groups wrote tables for each kind of relationship ([Yang and Cao
  2016](https://www.westga.edu/share/documents/pubs/000302_1250.pdf), measured, part). "At most one" on both sides was the
  weakest in each group, and "many" on both sides was about as good as "at most one" on one side, or better. So the case with
  two right sides is the hard one. The scene has it only in the last step, as "these lines fit on either side".
- 42 beginners, 21 in each group. One group only drew, and the other one only wrote tables. With "one" on one side, 84.9% of
  the drawn relationships and 54.4% of the written ones were right. With "many" on both sides it was 92.9% against 57.1%. For
  a line from a table to itself, the drawing was not better (55.2% against 68.3%, not significant) (Batra 1990, see
  above). Nobody did the step from the one to the other, so this study says nothing about the step. It is also old.
- 257 students used a tool with text, images and moving pictures, and 425 students of another half-year used
  textbooks. The first group was better in the step to tables, but the effect is small (Cliff's delta 0.23), and the groups were
  not chosen by chance (the study with the 200 exam papers, see above). The article shows pictures with example rows
  only for relationships between three things. So the wrong side as a first try is an argument, not a result.
- Four experiments, with 24, 17, 17 and 66 students, put pictures of single things beside a class diagram. In one of them, with
  24 master students, this helped by about 35%. In the other three there was no significant difference ([the
  paper](https://iris.polito.it/retrieve/handle/11583/2645071/159446/VLC_final.pdf), measured, part). This is a warning for each
  picture with example rows, also for A.
- 200 students checked the numbers at the lines of a design. With all relationships in one drawing they made 3.0 mistakes,
  and with one relationship at a time 1.8 to 2.0 ([the paper](https://core.ac.uk/download/301382268.pdf), measured, part). So the
  scene has one relationship only.
- 864 people answered questions about networks with more than 250 members. Lines were better than a grid for questions about
  connections and ways. The grid was better for common neighbours and for most questions about groups ([the
  paper](https://smsf.cs.arizona.edu/~kobourov/NL-AM-TVCG18.pdf), measured, part). "Who has the same teacher" is a question
  about common neighbours. So this study does not decide between A and B.
- For and against the column: 46 people wrote queries on two designs with the same content. The design without empty values gave
  fewer errors in all (3.53 against 4.33), but more errors in the joins (1.52 against 1.04), because it has more tables ([the
  paper](https://scispace.com/pdf/analysis-of-competing-data-structures-does-ontological-1783yflfpu.pdf), measured, part). It
  took out all optional properties, not only one relationship. So the scene must not say that one of the two is always better.

None of them compares A with B.

**Recommendation.** A. It is one motion for both ends, and the collision is the reason. B is the second choice for the question
"which side fits". It loses the rows of the teachers, and these are the goal of the id. The evidence for A against B is mostly
an argument.

At the end, the person draws the lines, and not the rule. This is easier to do, but it can teach that the rows of today
decide. So the sentences say "these lines fit", and one sentence before says that the rule decides.

### What the scene must not say

- "The column goes to exactly one side." If both sides have at most one line in each row, both are right.
- "At most one, so the lines must be a column." A table of its own is also right ([the
  slides](https://www.cs.purdue.edu/homes/bb/cs448_Fall2017/lpdf/Chapter09.pdf), practice, part).
- "A cell cannot hold two ids." Some databases can store a list. But then the check of a foreign key does not look at each id in
  it. So the scene says "a cell is for one id only": this is our rule for a good table, and not a limit of the machine.
- "Two teachers are fine, so a table is needed." With at most two, the columns "teacher 1" and "teacher 2" would do. The rule
  must say "any number".
- "A column with ids is a foreign key." It is one only after the designer says so.
- "Null is always needed." It is needed only if a trainee can be without a teacher.
- "A teacher with a line can never be deleted." To refuse it is the default. The designer can also choose to write null, or to
  delete the trainees too ([the manual of
  PostgreSQL](https://www.postgresql.org/docs/current/ddl-constraints.html), practice, part).
- "Two tables are always enough" for a line with a date. A fact about the line goes where the line goes.
- Lines between three things are another idea. The scene has only two.
