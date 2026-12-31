---
section: Advanced Topics in Types and Programming Languages, section 4.6, pages 170 to 172, with section 5.3, pages 189 to 192, and section 2.8, pages 78 to 80
scenes: [tests-cut-the-plane]
date: 2026-12-31
---

# Bounds check: how to draw why a read is safe

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. Each test cuts away a part | A grid of all pairs of an index and a length. Each row is one array with its cells. Each run is a number on its place, and a test takes numbers away | Argument from the structure. One paper draws the same two axes for the same question. No test with learners | Not open |

**No study was found that tests a picture of a bounds check with learners.** The recommendation is a
reason, not proof.

**Question of the scene.** How can a compiler know that a read is safe?
**Answer.** The tests before the read let only some pairs of index and length go on. The read is
safe if each pair that is left has a cell.

What the research changed:

- The first plan had a grid with the allowed part as an outline. Now the allowed part is the arrays
  themselves: the row for the length 3 is an array with 3 cells. So "outside" is a number without a
  cell, and nobody must learn what a border means.
- A paper about teaching inequalities says that a sample point gives only a recipe. It sees such a
  graph as many rays, one for each fixed number. Our rows are these rays: one length, and all
  indexes that pass.
- The question of the scene is about "at most" in place of "less than". This is the usual error,
  and the grid shows it as one more number in each row.
- The grid has an end and the rule has none. So the scene says it two times, and a test compares
  the rule with real arrays for other numbers.

### Example data

Our own data. The index goes from −2 to 5 and the length from 0 to 4, so there are 40 pairs.

| Tests before the read | Pairs that go on | Of these, without a cell |
| --- | --- | --- |
| none | 40 | 30 |
| index ≥ 0 | 30 | 20 |
| index < length | 20 | 10 |
| index ≤ length | 25 | 15 |
| index ≥ 0 and index < length | 10 | 0 |
| index ≥ 0 and index ≤ length | 15 | 5, one for each length |

## Idea 1: each test cuts away a part

**Idea.** Each test on the way to a read removes some pairs of index and length. The read is safe if
all pairs that are left have a cell.

**Structure.** Objects: all pairs of two whole numbers, a fixed part of them ("there is a cell"), and
a second part that gets smaller ("this run can still come here"). Operation: a test removes the pairs
for which it is false. The same: the part with cells never changes. Two tests one after the other
remove the same pairs in each order. The claim "safe" is that one part lies in the other one. It is
not a claim about one pair.

**Usual errors.**

- One step too far at the end of a list. A review of 47 papers about errors of beginners names
  "off by 1" and "for loop is not inclusive" among the common errors of logic, and marks both as
  errors that cost time
  ([Alzahrani and Vahid 2021](https://par.nsf.gov/servlets/purl/10329375), practice, a summary of
  other studies, read through a tool). We did not open the studies that it counts.
- "I tried some inputs, so it is right." 394 pupils of the grades 6 to 8 saw arguments for a general
  statement. About 40% chose the one that had only three examples
  ([Knuth and Sutherland 2004](https://labweb.education.wisc.edu/knuth/mathproject/papers/Knuth_PMENA04.pdf),
  measured). They are children and the topic was mathematics, so it is indirect.
- The test comes after the read. 125 students read code that looks at a place of a list before it
  tests the index. With both conditions in one line, 35% saw that the code was wrong
  ([Wiese and others](https://par.nsf.gov/servlets/purl/10223173), measured). The scene does not show
  this error. In its program, the read is always the last line.

**Candidates.**

- Before the search: a grid of index and length with the allowed part in outline, and two tests that
  cut lines through it. The set that the question asks about, all runs that are left, is visible as
  one thing. Passes. The version with the arrays as rows is better, because the allowed part needs
  no explanation.
- A line of numbers for one length: the index is a point, and the two tests cut the left and the right
  end. Passes for one array. Fails for our question, because "index < length" compares two unknown
  numbers, and the line has a fixed length.
- The code with a note at each line that says what is known there. This is how a checker works, and a
  reader sees the order. Fails for the usual error: with "at most", the notes look as right as before.
- A flow chart with a "no" branch at each test. It shows where a run goes. Fails: no set is visible, so
  nobody sees what is left.
- Two circles, "passes the tests" and "has a cell". Fails: a circle has no index and no length, so a
  person cannot find the pair that breaks the rule.
- The same grid in 3D with a third axis. Fails: there is no third number.

**Evidence.**

- Practice: a paper about a checker for array reads draws the values of `index` and `a.Length` as
  points in the plane of these two variables, and compares which forms can hold them. It needs a range
  for one variable and also "x < y" for two variables. With ranges alone, it could validate about 73%
  of the reads in one large library, and with both about 83%
  ([Logozzo and Fähndrich](https://microsoft.com/en-us/research/wp-content/uploads/2009/01/pentagons.pdf),
  read through a tool). For us: a rule for one number is not enough, so the picture needs two axes.
- Practice: a language with such types gives a read the type "a size n, and an index a with a < n"
  ([Xi 2007](https://www.cs.bu.edu/~hwxi/atslangweb/MYDATA/DML-jfp07.pdf), a part of the paper). This is
  the sentence "a type can keep what the tests say".
- Measured, indirect: 15 future teachers drew three inequalities with two variables, and 2 drew all of
  them correctly. Most gave a sample point or "less means below" as the reason. The author proposes to
  see the graph as a collection of rays
  ([Moon 2019](https://core.ac.uk/download/267592727.pdf)). The group is small, and the proposal was not
  tested. For us: a half plane is not an easy picture, so the scene starts with one row.
- Calculated: the numbers of the table above, and the rule for each index from −300 to 300 and each
  length up to 300 that the test tries. The rule itself is the definition of an array: its cells have
  the numbers from 0 on, and all of them are below the length.

The pages were read through a tool that gives a summary with short quotes. The check of the sources
was done by the writer of this file, so it was not independent.

**Recommendation.** The grid, with one array in each row and one number for each run. A test is a line,
and the numbers on its wrong side go. The arrays never change. The answer is the number of the runs
that find no cell. At the end, a person chooses the tests and runs one pair.
