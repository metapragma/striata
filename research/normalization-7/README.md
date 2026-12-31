---
section: Database System Concepts, 7th edition, chapter 7, pages 303 to 351
scenes: [write-it-once, cut-and-join, when-to-cut, price-of-a-cut, two-lists]
date: 2026-12-30
---

# Normalization: how to draw each idea

## Result

The chapter needs four scenes, and a fifth one for a different kind of rule.

| Scene | Ideas |
| --- | --- |
| 1. `write-it-once` | 1. One fact in two places |
| 2. `cut-and-join` | 2. A cut must join back |
| 3. `when-to-cut` | 3. A table cannot prove a rule. 4. When to cut |
| 4. `price-of-a-cut` | 5. The price of a cut |
| 5. `two-lists` | 6. Two lists |

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. One fact in two places | The table of the join scene. Cover a cell and read it from another row. Change it in one row. Add a pilot without a flight. Then equal neighbours melt into one tall cell, and the melted part becomes its own table | Calculated that the cover test is exact. Argument that it is clear | **Chosen: the melted cells** |
| 2. A cut must join back | The look-up of the join scene. After a bad cut, one flight finds two pilots | Calculated that it is exact. Argument that it is clear | **Chosen: the look-up alone** |
| 3. A table cannot prove a rule | Two new rows that differ only in the id. One is allowed and one is refused | Practice, and indirect, measured results | Not open |
| 4. When to cut | Two rows that are equal in some columns. What else must be equal melts, too | Calculated that it is exact. Argument that it is clear | **Chosen: two rows**, as recommended. The owner can still change it |
| 5. The price of a cut | The look-up again: two rows of one trainee find the same base. Before it, the one table in which a teacher stands two times | Calculated that it is exact. Argument that it is clear | **Chosen: the look-up**, as recommended. The owner can still change it |
| 6. Two lists | One box for each pilot, and the box must be full | Calculated that it is exact. Argument that it is clear | **Chosen: one box for each pilot**, as recommended. The owner can still change it |

**No study was found that compares two pictures of a bad cut, of a normal form, or of a
multivalued dependency with learners.** One small study compared a diagram of the rules with
a text method (idea 4). The recommendations are reasons, not proof.

What the research changed:

- The chapter does not start with rules. It starts with the table that the scene
  `join-look-up` made at its end. The rules come in scene 3, when they are necessary.
- Two pictures carry four ideas. Equal cells that melt are the cure in idea 1 and the test in
  idea 4. The look-up of the join scene is the test of a cut in idea 2 and the price in
  idea 5.
- The question "what do these columns decide?" becomes "two rows are equal here: what else
  must be equal?". Before the search, the picture was light that goes from column to column.
  The light shows what is decided. The two rows also show why it matters: if something
  melts, but not everything, the melted part is the copy.
- "The same word stands two times" is not the problem. Ada and Dara are both in Oslo, and
  these are two facts. Ada is in Oslo in two rows, and this is one fact with a copy.
- Some bad cuts look good on one small table: 12 of 54 in the example. So the scene needs data
  in which the bad cut fails, and a sentence that the rule decides, not the table.
- Each design of idea 5 has a price. It makes one rule impossible to break, and cannot see the
  other one. The book prefers the two tables, and the scene can say why.

No scene for these parts of the chapter: the axioms, the canonical cover and the algorithms
(they are procedures, and the picture of idea 4 shows what the closure calculates), first
normal form, names, denormalization, the normal forms after the fourth one, and data that
changes in time. The third normal form has no picture of its own: the one table of idea 5 is
an example of it.

### Example data

The data is our own. It is the table that the scene `join-look-up` makes at its end, without
the column `hours`, with the id only one time, and with one more flight: Bo flies OS1 on
Tuesday.

| id | name | base | code | day |
| --- | --- | --- | --- | --- |
| 10 | Ada | Oslo | OS1 | Mon |
| 10 | Ada | Oslo | OS2 | Fri |
| 20 | Bo | Lima | LM7 | Mon |
| 20 | Bo | Lima | OS1 | Tue |
| 40 | Dara | Oslo | OS1 | Fri |
| 50 | Eli | Kyiv | KV3 | Tue |
| 50 | Eli | Kyiv | KV4 | Fri |

The rules: the id decides the name and the base. The code and the day together decide the
id. So the code and the day are the key. Chen (30, Lima) has no flight, so there is no row.

In the first two scenes, the column at which the table is cut stands beside the flights: name,
base, id, code, day. Then both parts keep it at the cut, as in the scene `join-look-up`. The
sketches below have the id first.

Without the added flight, each code would have only one base, by luck. Then a reader could
work out a covered base from the code.

| Cut | Parts | Rows after the join | False rows |
| --- | --- | --- | --- |
| At the id | (id, name, base) with 4 rows, and (id, code, day) with 7 rows | 7 | 0 |
| At the base | (id, name, base) with 4 rows, and (base, code, day) with 7 rows | 10 | 3: Ada OS1 Fri, Dara OS1 Mon, Dara OS2 Fri |
| At the name | (id, name, base) with 4 rows, and (name, code, day) with 7 rows | 7 | 0, but only by luck |

If a second Ada comes (60, Ada, Lima, LM7, Fri), the cut at the name makes 11 rows from 8.

For idea 5: the trainees Finn and Gil learn from pilots. A teacher has one base. A trainee has
at most one teacher at each base.

| trainee | teacher | base |
| --- | --- | --- |
| Finn | Ada | Oslo |
| Finn | Bo | Lima |
| Gil | Dara | Oslo |
| Gil | Bo | Lima |

Eli (Kyiv) has no trainee. The new row is Finn with Dara.

For the counts in idea 1, a second small table. The rule is: an advisor has one department.

| student | advisor | department |
| --- | --- | --- |
| Ana | Kim | Physics |
| Ben | Kim | Physics |
| Cem | Kim | Physics |
| Ana | Roy | Math |
| Dia | Roy | Math |
| Ben | Sol | Physics |

For idea 6: Ada flies the A320 and the B737, and speaks English and Norsk. That is 4 facts in
4 rows. With the ATR it is 5 facts in 6 rows. After the split it is 5 facts in 5 rows. This is the
data of the sketch. The scene has one language more, and the languages have the color of the
languages in the scene "Join: count the rows", so its two colors are the other way round:

| Ada speaks | Ada flies |
| --- | --- |
| English | A320 |
| Polish | B737 |
| Danish | ATR |

These two lists are 6 rows, and one table for both needs 9. For the other case, the lessons that
Ada gives. For each plane, Ada chose one language:

| language of the lesson | plane |
| --- | --- |
| English | A320 |
| Polish | B737 |
| Danish | ATR |

A cut of this table into its two columns, each with the pilot, and a join give 9 rows. So 6 of them
are false (calculated).

### How to read this file

- The sources were read with a tool that gives text and quotes, not the pictures of a page.
  "(part)" means that only a part was read.
- Other readers opened each source again and corrected the claims.
- "Calculated" means a proof in a source, or a program of ours that tried many cases. The
  program shows that a picture is exact. It does not show that it is clear.
- "X decides Y" means the functional dependency from X to Y: two rows with the same X must have
  the same Y. A "key" here decides all columns. The book calls this a superkey. A candidate key
  is a superkey from which no column can be removed. "BCNF" and "3NF" are the normal forms of
  Boyce and Codd, and the third normal form.

## Idea 1: One fact in two places

**Idea.** If one fact stands in many rows, the rows can disagree. And a fact without a
partner has no row at all.

**Structure.** Objects: rows, and facts about one pilot. Operations: change one cell, add a
pilot, delete a flight. The same: one pilot has one base. The cause is one thing: a pilot has
one row for each flight, and not one row for each pilot.

**Usual errors.** No study was found about learners and copies in a table. A risk that we see:
"the same word stands two times" is taken for the damage. In the example, Oslo stands in
three rows, but only the two rows of Ada say the same fact.

**Candidates.**

- Before the search: the finished table of the join scene. Cover one cell and read it from
  another row. Then change it in one row. Passes for the questions "what is a copy?" and
  "what goes wrong?". Course slides from
  [UC Davis](https://www.cs.ucdavis.edu/~green/courses/ecs165a/5-fds.pdf) (practice, part)
  put question marks into three cells that the reader can fill in.
- A color on each value that repeats. Fails: it marks equal words and not copies. In the
  second table above, 15 of 18 cells repeat a value, 5 can be worked out, and only 3 are too
  many (calculated).
- A heat map, in which a cell gets a deeper blue if the others tell more about it
  ([plaque test](https://arxiv.org/pdf/2306.02890), practice, part). Fails: the shade is a
  code that a person must learn first, and the reason for the shade is not visible.
- One box for each pilot, with the base one time on its lid. Passes for the question "where
  does Chen stand?": an empty box can keep its lid. But the rows must first move into
  boxes, and after the split the table of the pilots shows the same thing.
- Equal neighbours melt into one tall cell. The table stays in its place. A table has no tall
  cells, so the melted part must become a table of its own. Passes for the question "where
  does the second table come from?".

**Evidence.** Calculated: a cell is a copy if each other value in it, also a value that is not
in the table, would break a rule. If all rules are functional dependencies, a table never has
such a cell exactly when it is in BCNF ([Arenas and Libkin, Theorem
4.22](https://marceloarenas.cl/publications/jacm05.pdf), part, with a measure of information in
place of our cover). In the example 12 cells are copies in this sense: the names and the bases
of Ada, Bo and Eli. The rest is argument. No source that we opened draws the melted cells.

**Recommendation.** Cover, change, Chen, melt, in this order ([damage.svg](damage.svg),
[once.svg](once.svg)). Cover only names and bases: a covered id can be guessed from the name,
but the name does not decide it. Cover only one cell at a time: if both cells are covered, the
fact is gone. The scene ends with the two tables: Ada moves with one change, and Chen has a row.
It must not say that a split ends all damage. A flight can still name a pilot who does not
exist, and idea 5 shows a rule that gets lost.

## Idea 2: A cut must join back

**Idea.** You can cut a table in many places, but not every cut gives the same rows back.
More rows after the join mean less information.

**Structure.** Objects: a table, its two parts, and the columns that both parts keep.
Operations: cut, and join back. The same: the rows, if in one of the parts each value of the
shared columns can stand only one time.

**Usual errors.** No study was found. Two risks that we see. The reader can think that more
rows are more information. And the reader can think that one shared column is enough: a course
([CS348, Waterloo](https://student.cs.uwaterloo.ca/~cs348/slides-w25/10-11-db-design-theory.pdf),
practice, part) shows as its bad cut one in which no two parts share a column.

**Candidates.**

- Before the search, first picture: the look-up of the join scene. After the cut at the id,
  each flight finds one pilot. After the cut at the base, OS2 finds two: Ada or Dara?
  Passes. It must say which side counts: Ada also has two lines, and this is no error,
  because each flight still finds one pilot.
- Before the search, second picture: one box for each shared value, with the pilots on one
  edge and the flights on the other edge. The join fills the box, and each empty place is a
  false row. Passes. The number of false rows and their reason are one object.
- The usual one: two small tables and a third one, in which the false rows have a mark
  ([CS348 handout](https://cs.uwaterloo.ca/~gweddell/cs348/lect-FD-handout.pdf), practice,
  part). Passes for the question "which rows are false?". But the marks need the old table.
  It does not show why these rows appear.
- Which table was it? The reader has only the two parts and must find the old table. Passes
  for the question "why are more rows less information?". For the cut at the base, 25
  tables fit the two parts, and 6 of them keep all rules (calculated). It is a game with
  many answers, so the scene can only say the sentence "Ada or Dara? The two tables do not
  know."
- Rows as cubes in a room, and the two parts as shadows on two walls. Fails: both shadows
  share an axis, so the room is only a row of flat boxes, and cubes hide other cubes.

**Evidence.** Calculated: the join of two parts gives the rows back exactly when each box is
full ([Maier, chapter 7](https://www2.informatik.hu-berlin.de/logik/lehre/fm-lehre/regularly/logdb/maier/C07.pdf),
part; and 200,000 random tables of ours, in which the number of empty places was always the
number of false rows). One table can come back by luck. The example has 75 cuts into two
parts that share a column. 33 of them give the same rows back, but the rules protect only
21 of these. That the look-up is clear is an argument: the owner approved it for the join.

**Recommendation.** The look-up alone ([split-lookup.svg](split-lookup.svg)). It is the
picture of the scene `join-look-up`, run backwards, so nothing new must be learned. The
question "Ada or Dara?" is the loss of information in three words. The boxes
([split-boxes.svg](split-boxes.svg)) answer one more question, "why 3 false rows?", but
they are a second picture for the same idea. They are necessary in idea 6, where both sides
have two lines and the cut is still good.

## Idea 3: A table cannot prove a rule

**Idea.** A table can break a rule, but it can never prove one. A rule is a promise about all
rows that can come.

**Structure.** Objects: rows, and a rule about two rows. Operation: add a row. The same: the
rule, and not the pattern that the rows have today. Two rows are enough to break a rule.

**Usual errors.**

- Examples are taken for a proof. About 100 future teachers saw four proofs that were only
  examples, and fewer than 10% rejected all four
  ([a review of studies](https://opencourses.uoa.gr/modules/document/file.php/MATH128/%CE%94%CE%B9%CE%B4%CE%B1%CE%BA%CF%84%CE%B9%CE%BA%CF%8C%20%CF%80%CE%B1%CE%BA%CE%AD%CF%84%CE%BF/%CE%86%CF%81%CE%B8%CF%81%CE%B1%20%CE%B3%CE%B9%CE%B1%20%CE%BC%CE%B5%CE%BB%CE%AD%CF%84%CE%B7/Do%20Theorems%20Admit%20Exceptions.%20Solid%20Findings%20in%20Mathematics%20Education%20on.pdf),
  measured, part, second hand). This is indirect: mathematics, not tables.
- A rule is turned around. At least 10 of 249 students (4%) wrote that products with a
  different id also have a different name. The paper also counts 17 instances in which
  the rule itself was denied: products with different names may have the same id
  ([Koli Calling 2023](https://repository.tudelft.nl/file/File_c26cfab0-036c-44f6-8b27-49fccf020be4),
  measured, part, counted in free answers about SQL, so these are lower
  limits, and the 4% is our division). In another
  study, 71% of 2,663 pupils from the highest classes said that a rule about numbers and its
  reverse say the same thing. Of the 1,078 pupils
  who were asked again one year later, 69% had said this before, and 62% still said it
  ([Hoyles and Küchemann](https://discovery.ucl.ac.uk/id/eprint/1515594/1/Hoyles2002students193%28text%29.pdf),
  measured, part, indirect).

**Candidates.**

- Before the search: two rows with the same id, and a line between the two ids. Then the
  bases must be equal. Passes for the question "what does the rule say?".
- One small table, from which the reader reads the rules. An open textbook does this
  ([BCcampus](https://opentextbc.ca/dbdesign01/chapter/chapter-11-functional-dependencies/),
  practice, part). Fails: it teaches the error. In the example, 45 rules hold, but only 24
  of them follow from the real rules (calculated; each rule has one column on the right that
  is not on the left).
- An arrow between two names of columns. Fails: no row is visible, so nothing can break.
- Names with lines: each id on the left, each base on the right, and a rule is broken when a
  line forks. Passes for the question "which two rows break the rule?". But the two rows of
  Ada are one line, so a copy is not visible.
- A new row that tests the rule. In the table, the name and the id both decide the base.
  Then (60, Ada, Lima) comes, and it is allowed: two people can have the same name. Then
  (10, Ada, Lima) comes, and it is refused. Passes for the question "rule or luck?".

**Evidence.** Practice: the tool
[FDepHunter](https://www.vldb.org/pvldb/vol18/p5227-koupil.pdf) (part) shows an expert an
artificial row that breaks a rule, and asks if this row can happen. Indirect, measured: 50
teams of students saw a sample table that broke each rule that does not follow from the
rules they had named. For functional dependencies, it helped them to find missing rules (+11
points on average), but not to drop wrong ones (0 points). For keys, it was +24 and +4
([CDMTCS report 451](https://cs.auckland.ac.nz/research/groups/CDMTCS/researchreports/451Sebastian.pdf),
part, no control group, no test of significance, and the teams could ask experts). So a table
that obeys a wrong rule does not warn the reader. That a row which breaks the rule warns the reader is our
argument, not a result.

**Recommendation.** The two new rows ([rule.svg](rule.svg)). They differ in one number, 60 or
10. The name and the id look the same in the table of today: the name decides the id and the
base, and these are the only two rules with one column on the left that hold by luck
(calculated). The scene asks "can this row ever happen?". One "no" does not prove the rule: the
knowledge comes from the world. This is the first step of the scene `when-to-cut`.

## Idea 4: When to split

**Idea.** Take two rows that are equal in some columns. If nothing else must be equal, this
start shows no copy. If everything must be equal, it is one row, and the columns are a key. If
something must be equal, but not everything, this part is a copy: split here. The table has no
copies if no start gives this third result.

**Structure.** Objects: columns, and rules between them. Operation: use a rule whose left side is
already equal. The same: what is equal stays equal, and the order of the steps does not
matter. The book calls the result the closure of the columns. The test is BCNF.

**Usual errors.**

- It is hard to say why some columns are a key. In a tutor for normalization, only 23 of 132
  answers to this question were correct (17%)
  ([NORMIT](https://www.csse.canterbury.ac.nz/tanja.mitrovic/NORMIT-AIED05.pdf), measured,
  part, 22 students in this version, a menu with six options, asked at the first try and after
  errors, not compared with the procedure).
- "Both together" is read as "each one alone". A teacher of argument maps reports this as
  the most common error with reasons that are needed together
  ([Twardy](https://philarchive.org/archive/TWAAMIv1), argument, part, no numbers, indirect).

**Candidates.**

- Before the search: light goes from column to column, over the real table. Then the lit part
  is the part to cut off. Passes ([light.svg](light.svg)). But it shows only that the base is
  decided, and not why this is bad. It also needs lines with arrows above the table.
- Two rows that are equal in the start columns. Each rule makes more cells equal, and equal
  cells melt, as in idea 1. Passes ([two-rows.svg](two-rows.svg)). The three results look
  different: two rows that share one cell, one single row, and two rows that share a part.
- A diagram with the columns as boxes and the rules as arrows. In one course of 37 students it
  gave 5.4 of 7 points, and the text method gave 4.6
  ([arXiv 1405.1912](https://arxiv.org/pdf/1405.1912), measured, part; the same students used
  both methods, but each method had a different task, so the task can explain the difference;
  only 2NF and 3NF; in two smaller courses the difference was not significant).
  Passes for the question "which rules are there?". It has no rows, so the copy is not
  visible.
- One separate arrow from each column on the left. Fails: for "code and day decide the id",
  the arrows say that the code alone decides the id.
- A gate for each rule, which opens when all its columns are there. Passes for the question
  "which rule can I use now?". It adds a sign that a person must learn, and it hides the
  rows.
- A ladder of normal forms: 1NF, 2NF, 3NF, BCNF. Fails: it is a list of names and does not
  show the one reason, which is a copy.

**Evidence.** Calculated: two rows that are equal in the start columns must also be equal in
the closure of these columns, and in no other column. This follows from Theorem 14.1 in
[Maier](https://www2.informatik.hu-berlin.de/logik/lehre/fm-lehre/regularly/logdb/maier/C14.pdf)
(part), and we found no error in 96,000 cases. A table is not in BCNF exactly when some start
gives "something, but not everything" (3,000 random sets of rules, no error). A cut at this
border always joins back (20,192 cuts, no error; also in
[slides from Simon Fraser University](https://www2.cs.sfu.ca/CourseCentral/354/jim/slides/11.DesignTheory.pdf),
part). In the example, the id is the only smallest start with this result. That the two rows
are clearer than the light is an argument.

**Recommendation.** Two rows. The question is the definition of a rule, the motion is known from
idea 1, and the result shows the cause: what melts is written again for each flight. Four
conditions. Say "must be equal", not "is equal": Ada and Dara are both in Oslo, but only by
chance. Start with the smallest set of columns that works, because a larger one can leave a copy
in the part that is cut off. Keep the id on both sides of the cut. And test each part again
after a cut, because a part can still hold a copy. In the example, one cut is enough.

## Idea 5: The price of a split

**Idea.** Sometimes a split removes all copies, and one rule no longer lies in one table. Then
each table alone looks right, and only the join shows the error.

**Structure.** Objects: trainees, teachers, bases, and two rules. "A teacher has one base." "A
trainee has at most one teacher at each base." Operation: add or change a row. The same: each
design makes one rule impossible to break, and cannot see the other one.

**Usual errors.** No study was found about learners. A risk that we see: "BCNF is better than
3NF" or "3NF is enough" is learned as a slogan. The book prefers BCNF, because SQL can check
only keys well. In the one table, the rule "a teacher has one base" is not a key, so SQL does
not check it.

**Candidates.**

- Before the search: two ways from one trainee to one base. The left lines are one table, and
  the right lines are the other table. If Finn also gets Dara, two ways go to Oslo
  ([price-ways.svg](price-ways.svg)). But here a line is a row of a table, and in the join
  scene a line joins two equal values. This is a new meaning for a known mark. Passes.
- The look-up again. Each row (trainee, teacher) looks for its teacher in the table (teacher,
  base). If Finn also gets Dara, two rows of Finn find Oslo. Passes
  ([price-look-up.svg](price-look-up.svg)). Each mark is known
  from idea 2, but the error looks different. There, one row finds two partners. Here, each row
  finds one, and two rows of Finn find the same base. The scene must say this.
- Two forms. In the first form a place for one trainee and one base holds one name. In the
  second form each teacher is a column under one base. Fails: the forms do not
  show the two tables, so the reader cannot see that each table alone looks right.
- Two tables, and then the join as a third table with two marked rows. Passes for the question
  "what must the machine calculate?". The error appears far from the row that caused it.
- A figure that is right in each corner and impossible as a whole. Fails: it needs three
  parts in a ring. Here the two tables fit, and a rule breaks.

**Evidence.** Calculated: in all 256 sets of lines between the two trainees and the four
teachers, two ways exist,
and two rows of one trainee find the same base, exactly when the rule is broken. The rule is broken in 112 of
them, and the two tables accept all 112. We tested the designs in SQLite. The one table with
its two keys, (trainee, base) and (trainee, teacher), refuses Finn with Dara in Oslo, but it
accepts Bo in Kyiv in one row and in Lima in the other row. The two tables refuse a second base
for Bo, but they accept Finn with Dara. No split of this table is in BCNF, joins back, and
keeps each rule inside one table
([Kolahi and Libkin](https://core.ac.uk/download/28962483.pdf), part, name it the smallest
example). That the picture is clear is an argument.

**Recommendation.** The look-up, after the one table. First, "Bo, Lima" stands two times in the
one table, and one of them changes: this is the damage of idea 1. Then the two tables, and Finn
gets Dara: two rows of Finn find Oslo. So both prices are visible, with pictures that the reader
knows. The one table has a second price: Eli has no trainee, so there is no row for Eli. The
scene can say why the book prefers the two tables. A last sentence can say that there is a third
design: keep the base in both tables and let a foreign key with two columns compare them. In our
test it refused both errors, if no cell can be empty (NOT NULL). The copies stay, but they can no
longer disagree. This scene can wait until the first three are finished, and so can the choice.

## Idea 6: Two lists

**Idea.** Two lists that have nothing to do with each other need two tables. A row of one table for
both says: Ada speaks this language and flies this plane. So each language stands with each plane, and
a new value on one list costs as many rows as the other list has values.

**Structure.** Objects: a pilot, planes, languages. Operation: add a plane. The same: for each
pilot, every plane stands with every language. No column decides another one, so the test of
idea 4 finds nothing. The book calls this a multivalued dependency, and the test is the fourth
normal form.

**Usual errors.** In one course with 54 students, 43% reported trouble with this kind of
dependency, about as many as with functional dependencies (44%), and fewer than with normal forms
(69%). The seven other topics in the list had 2 to 22%. So this is one of the three hard topics, but
the students did not report more trouble with it than with the other kind of rule ([arXiv
1505.04033](https://arxiv.org/pdf/1505.04033), measured, part, students about themselves). No study
was found that says what they get wrong. Two risks:

- A row with A320 and Norsk is read as "Ada speaks Norsk on the A320". Two texts for practice warn
  of this, too: the two words are only in the same row ([Kent](https://www.bkent.net/Doc/simple5.htm),
  [Makhotkin](https://minimalmodeling.substack.com/p/historically-4nf-explanations-are), argument,
  part).
- "Then write fewer rows." Three rows can hold three languages and three planes. But then a pair looks
  like a fact of its own, and nobody knows which pairs must be there. Kent calls this the main problem
  (argument).

**Candidates.**

- Before the search: one box for each pilot, with the planes on one edge and the languages on
  the other edge. A new plane opens a line of empty places. Passes ([lists.svg](lists.svg)).
- The usual one: two rows above a line, and below the line the two rows that must also be
  there ([Harvey Mudd College](https://www.cs.hmc.edu/courses/2004/spring/cs133/mvds.pdf),
  practice, part). Passes for the question "what does the definition say?". With three
  planes there are six rows, and the picture does not show that they are one block (argument).
- Start with the two tables, and show the one table as the error. Makhotkin says that it is
  confusing to start with one strange table and then to cut it (argument, no test with learners). Passes
  for "why two tables?". But then the price of a new value has no picture, and a person who has such a
  table does not see how to repair it.
- The look-up of idea 2. Fails: a plane finds two languages, and a language finds two planes,
  but the cut is good. Two lines do not mean an error here.
- One grid for all pilots together. Fails: it looks full of holes, although nothing is
  wrong, because the rule holds for each pilot alone.

**Evidence.** Calculated: the table is the join of its two parts exactly when each box is full
([Fagin](https://www.comp.nus.edu.sg/~lingtw/papers/fagin.pdf), part, Theorem 1). Indirect: a
report on interviews with 11 pupils says that not all of them saw one point in their grid as
one pair ([Tillema](https://scholarworks.indianapolis.iu.edu/server/api/core/bitstreams/43d57de8-bd21-42d3-aa4f-20914c7c7d42/content),
part, no numbers). So each place must show its two values. In a study of the tables of 40 organizations, 9 had this
error ([Wu 1992](https://ftp.math.utah.edu/pub/tex/bib/idx/sigcse1990/24/1/19_23.html), measured, only
the abstract). No source that we opened draws the box. The rest is argument.

**Recommendation.** The box for each pilot. It is a different kind of rule, so it is a scene of
its own, and it comes last. One condition: the scene says before its first question that the two
lists are independent. If Ada spoke Norsk only on the A320, the empty places would be true.

**What the scene adds** (2026-12-31). The box starts as rows of the usual table, so a place in the
box is a row that the person saw before. After the cut, the names at the two edges are the two
tables. The scene also shows the other case: Ada gives lessons, and Ada chose one language for each
plane. Another pilot can choose another one. So the pilot and the plane together are the key, and
this table is in fourth normal form already. An empty place is true here, and a cut and a join add
six false rows. At the end the person writes the rows, and the picture shows each row that a join
would add.

The scene leaves out a pilot with planes and no language. This pilot has no place in the box, which is
the damage of idea 1 again.

With 3 languages and 3 planes there are 512 sets of rows for one pilot (calculated). In 50 of
them a join adds nothing: 7 sets of languages, each with 7 sets of planes, and the empty table.

**What the scene must not say.**

- "Two lists in one table are always an error." It is only true if the lists are independent. The
  lessons are the counterexample.
- "No row is false today, so cut the table." 50 of the 512 sets look good. The rule decides, and
  not the rows of today. So the sentence of the last step is about these rows only.
- "An empty place is a mistake." It is one only if the lists are independent.
- "Each plane has its own language", as a rule for all pilots. Then the plane alone decides the
  language, and another cut is good: pilot and plane, and plane and language. The scene speaks only about
  the choice of Ada.
- "Two tables are the fourth normal form." A normal form belongs to each table. The one table of the
  lessons has it, too.
- "Each language must always stand with each plane." With empty cells or with fewer rows the pairs can
  be avoided, but then nobody knows what a row means. If one of the two lists has at most one value, there
  is no cross. And the pairs are made for each pilot alone.
- "The cut saves space." With one language and one plane it needs two rows and not one.
