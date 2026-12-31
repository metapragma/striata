---
section: Database System Concepts, 7th edition, sections 16.2.3 (pages 754 to 755) and 16.3.1 to 16.3.2 (pages 757 to 762)
scenes: [smaller-middle, multiply-the-shares]
date: 2026-12-31
---

# Join order, and the guess of a row count: how to draw each idea

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. A small or a huge middle | Three tables side by side, with lines between equal numbers. The rows of the first join are strips beside them | Calculated: the rows are the same, and the numbers are exact. Argument that it is clear, with two indirect results. One of them is against lines | **Chosen: the lines and the strips**. The owner left the choice to the recommendation, and can still change it |
| 2. Two shares do not always multiply | A square with 100 rows as dots. The two shares are its edges, the guess is an area, and the truth is the number of dots in it | Calculated: the area is exactly the guess. Argument that it is clear, with one indirect result about a 2 × 2 table | **Chosen: the square**. The owner left the choice to the recommendation, and can still change it |

**No study was found in which learners choose the order of joins, or guess the number of rows for two
conditions.** The recommendations are reasons, not proof.

What the research changed:

- The first plan for idea 1 showed only the size of the middle. Then "the same rows in each order" is
  a sentence that a person must believe. With lines between equal numbers, a row of the answer is one
  way through all three tables. The order only says which line comes first, so the ways are the same.
- "A product of two tables is always the worst middle" is false. In 5,838 of the 32,768 parts of our
  small example, another middle is larger than the product. The scene must say "here".
- The first plan for idea 2 had 10 bases, 10 languages, and one tenth for each. In a square with
  unequal parts, the guess is still an area. Then too low and too high are both visible.
- The guess is not foolish. If only the two shares are known, it is the average over all ways to
  give the languages to the pilots, if each way is equally likely. The scene must not say that the system calculates it wrongly.

### Example data

The data is our own. For idea 1, `speaks` and `flies` are the tables of the scene `rows-per-id`. A row of
`stops` says that a flight with this code stops in a city on its way.

| speaks: language | id |
| --- | --- |
| Danish | 10 |
| English | 10 |
| Polish | 10 |
| Spanish | 20 |
| Spanish | 30 |
| English | 50 |

| flies: id | code | day |
| --- | --- | --- |
| 10 | OS1 | Mon |
| 10 | OS2 | Fri |
| 20 | LM7 | Mon |
| 40 | OS1 | Fri |
| 50 | KV3 | Tue |
| 50 | KV4 | Fri |

| stops: code | city |
| --- | --- |
| OS2 | Riga |
| LM7 | Quito |
| KV4 | Rome |

`speaks` and `flies` share only the id, `flies` and `stops` share only the code, and `speaks` and `stops`
share no column.

| First join | Rows in the middle | Rows of the answer |
| --- | --- | --- |
| speaks and flies | 9 | 5 |
| flies and stops | 3 | the same 5 |
| speaks and stops, all pairs | 18 | the same 5 |

For idea 2: 100 pilots, each with one base and one first language. Both tables have the same sums.

| No link | Oslo | Lima | Kyiv | Sum |
| --- | --- | --- | --- | --- |
| Norwegian | 4 | 6 | 10 | 20 |
| Spanish | 6 | 9 | 15 | 30 |
| Ukrainian | 10 | 15 | 25 | 50 |
| Sum | 20 | 30 | 50 | 100 |

| They go together | Oslo | Lima | Kyiv | Sum |
| --- | --- | --- | --- | --- |
| Norwegian | 20 | 0 | 0 | 20 |
| Spanish | 0 | 27 | 3 | 30 |
| Ukrainian | 0 | 3 | 47 | 50 |
| Sum | 20 | 30 | 50 | 100 |

The guess for each crossing is the number in the first table. The guess for Oslo and Norwegian is
0.2 × 0.2 × 100 = 4 rows, and the second table has 20. The guess for Oslo and Spanish is 6, and the
second table has 0. So the two tables show the smallest and the largest number that these shares allow.
The first plan had 18 in place of 20. It changed when the first reader did not see why 20 is the limit.
It also had Polish in place of Ukrainian, and the sketches still show both.

## Idea 1: A small or a huge middle

**Idea.** Inner joins of three tables give the same rows in each order. But the table in the middle, the
result of the first join, can be small or huge.

**Structure.** Without the words of the topic: three lists of things, and two rules. One rule says which
things of list 1 and list 2 fit, and the other one does so for list 2 and list 3. Wanted are all triples
in which both rules are true. Objects: the rows, the pairs that fit, the triples. Operations: make all
fitting pairs of two lists, then add the third list. The same: the set of the triples, because a triple
is in the answer if both rules are true, and "both" has no order. What changes: the number of pairs
that must be made and kept before the third list comes. Lists 1 and 3 have no rule, so all their pairs
fit.

**Usual errors.** No study was found. What comes near:

- "The order of the tables in the text of the query is the order of the joins." One page for learners
  has a question with this idea: write the query with another table first, and the join order changes
  ([Leyaa](https://leyaa.ai/codefly/learn/sql/part-2/sql-join-order-and-performance-impact/visualize),
  practice). In the example of an older page about SQL Server, the system changed the order, and a hint can keep it
  ([TechNet](https://learn.microsoft.com/en-us/archive/technet-wiki/25668.transact-sql-join-order),
  practice). So the scene says "join these two first", and shows no text of a query.
- "Start with the smallest table." Calculated in the example: `stops` is the smallest table, and it is in
  the best middle and in the worst one. The number of partners decides, not the size of one table.
- "A product is always the worst start." Two pages say that a plan with a product can be the best one
  ([Cockroach Labs](https://www.cockroachlabs.com/blog/join-ordering-pt1/),
  [Goncharuk](https://dev.to/agoncharuk/introduction-to-the-join-ordering-problem-3kdh), practice). In the example, the product is never the only best start. It can only share the first place, most times
  because a table is empty.
- "The middle is never larger than the answer." In the example, the best middle has 3 rows and the
  answer has 5, and another middle has 9.

**Candidates.**

- Before the search: three tables side by side. Two of them join, their result grows in the middle in
  its true size, and then the third table makes it into the same small answer. Passes for the question
  "how large is the middle". It does not show why the answer is the same.
- Lines between equal numbers, through all three tables, and the rows of the first join as strips:
  `ways.svg`. Passes.
  - A row of the answer is one way from the left table to the right one. A row of the middle is a line
    that is made already.
  - A row that does not reach the answer is a line that ends at a flight without a stop. A person can see
    the work for nothing.
  - Two tables that share no column have no line. So each row meets each row.
  - A strip has three places, one for each table. After the first join, one place is empty, and the
    third table fills it. For the product, the empty place is the one in the middle.
- Three grids, one for each pair of tables, laid out as three sides of a box: `grids.svg`. Passes for
  the question "how large are the three middles". All three are there at one time, and a full cell is a
  row. But a row of the answer is three cells in three grids, so the answer is not one object.
- The box itself, in space: one direction for each table, and a cell for each triple. The middle is one
  side of the box, and the answer is some cells inside. Fails for a small screen: with 108 cells, those
  in front hide the others. With four tables, a fourth direction is missing.
- A tree of joins with a number at each line, as in most plans. Cockroach Labs and Goncharuk draw it.
  Passes for the question "in which order does it run". If left and right do not count, all trees with three tables have the same form,
  so the difference is only a number.
- The graph with a point for each table and a line for each shared column
  ([Jaffray](https://buttondown.com/jaffray/archive/avoiding-cross-products-with-the-query-graph),
  Cockroach Labs, practice). Passes for the question "which pairs share a column". It has no rows, so it
  does not show a size.

Attack on the lines and the strips:

- Lines are good for a few rows only. With 6, 6 and 3 rows there are 9 and 3 lines.
- `speaks` and `stops` have the same color, because the look has two partner colors. Their names and
  their places tell them apart: one is always on the left, and one is always on the right.
- The lines are between the tables from the start, and a system does not know them. So a line comes only
  when its join runs.
- The size of the middle is not the full cost of a plan. The way to join counts too. The scene says
  "rows in the middle", and not "seconds". The book chooses the smaller middle in its example (pages
  754 to 755), but it does not say this as a rule. A system compares the cost of whole plans (pages
  766 to 768). So the scene must not say "always".

**Evidence.**

- Calculated: for each part of the example data (each of the 15 rows in or out, 32,768 parts), all three
  orders give the same rows. This is a check. The proof is the structure: a triple is in the answer if
  both rules are true.
- Calculated, for the same parts: `flies` and `stops` alone have the smallest middle in 19,148 parts,
  `speaks` and `flies` alone in 2,604, and the product alone in none. The product shares the first place in
  5,008 parts. In all other parts the first two share it.
- Practice: "The order in which we apply those joins doesn't matter, as long as all the necessary
  filtering happens at some point" (Cockroach Labs).
- Measured on machines, not on people: "The query runtimes of plans with different join orders often vary
  by many orders of magnitude" ([Leis and others 2015](https://courses.cs.washington.edu/courses/cse544/20wi/papers/how-good-vldb-2015.pdf),
  section 4.2, read in part). The same section says that most queries of the test ran almost as fast as
  with the true numbers of rows, if there were only a few indexes and no nested loops. So a bad guess is not
  always a bad plan.
- Practice: joins of many rows with many rows "frequently generate large intermediate results, even when
  the final query result is relatively small"
  ([Kalumin and Deshpande](https://arxiv.org/html/2412.16323v2), section 1, read in part).
- Measured, indirect: two online studies with 864 people compared lines between points with a grid of
  cells. Lines were better in more of the tasks about connections. The grid was better for common
  neighbors and for groups ([Okoe and others](https://smsf.cs.arizona.edu/~kobourov/NL-AM-TVCG18.pdf),
  read in part). The graphs had 258 and 332 points, and nobody saw a join.
- Measured, against the lines: 24 students searched for ways through graphs with layers, and our three
  tables are layers. They needed 58.3 seconds with lines, 71.2 seconds with a grid, and 46.6 seconds with
  a third form that puts small grids together
  ([Bae and Watson](https://arxiv.org/pdf/2507.10883), read in part). Lines also had the most errors: 92% correct, and 89% with 5 layers. The graphs had 50 to 200 points
  and 5 or 15 layers. For 15 rows and 3 layers this says little, but our lines must be few and clear.
- Practice: a paper about joins puts the rows of each table into a layer, and an answer "contains exactly
  1 node from each relation layer" ([Tziavelis and others](https://arxiv.org/pdf/2101.12158), section 3.1,
  read in part, without the figures).

**Recommendation.** The lines and the strips. First `speaks` and `flies`: 9 rows, and 4 of them end at a
flight without a stop. Then a question: does another pair make a smaller middle? Then `flies` and
`stops`: 3 rows. The answer is the same 5 ways, and the scene says why. Then the pair without a shared
column: 18 rows. At the end, the person takes rows away and sees which middle is the smallest now.

## Idea 2: Two shares do not always multiply

**Idea.** For two conditions joined by AND, many systems know only the share of each one. They multiply the
two shares, and this can be far wrong if the columns depend on each other.

**Structure.** Without the words of the topic: a set of things with two properties. For each property the
number of things is known. Wanted is the number of things that have both. Objects: the things, two parts
of the set, their crossing. Operation: give the properties to the things in another way, but keep both
numbers. The same: the two numbers, and so the guess. What changes: the crossing. It can be each number
from max(0, a + b − n) to min(a, b), for a set of n things with a and b of them in the two parts.

**Usual errors.** No study was found with learners and row counts. What comes near:

- Teachers may tell students to "assume independence", so students can use the rule too often. The author of
  a lesson says that they used the rule in this way too
  ([Eureka Math](https://medium.com/eureka-math/a-declaration-of-independence-how-exploring-probability-using-two-way-tables-clarifies-the-74a561b22f43),
  argument from a teacher).
- In interviews with 25 teachers of high schools, "most participants erroneously defined independent events"
  ([Molnar 2015](https://openscholar.uga.edu/record/17924/files/molnar_robert_a_201508_phd.pdf), measured,
  read in part). This is about a definition, not about a number.
- "The guess is always too low." Calculated: for Oslo and Spanish it is 6, and there are 0 rows.
- "A wrong guess gives a bad plan." It can give one, but a system can also choose the right plan with a wrong number (Leis and others 2015,
  section 4.2). The book says that the plan is still usually the best one or near it (page 757), and
  that wrong statistics sometimes give a very bad one (page 761). So the scene says only that it can cost much time.

**Candidates.**

- Before the search: a square with 100 dots, 10 bases across and 10 languages up. Two strips light up, and
  their crossing shows the guess of 1 row. Then the dots gather on the diagonal, the edges keep their
  counts, and 10 dots stand in the crossing. Passes. It shows only one kind of error at a time, and all
  parts are equal, so nobody sees that the guess is an area.
- The square with unequal parts: `square.svg`. Passes.
  - The width of a column is the share of a base, and the height of a line is the share of a language. So
    the area of the crossing is the product of the shares. This is the guess, by geometry.
  - A dot is a row. If the columns do not depend on each other, the dots are everywhere equally dense, and
    the area counts them. If they depend on each other, the dots are dense in one place and thin in
    another one.
  - The edges stay when the dots move. So a person sees that the two shares cannot tell the difference.
- Two filters, one after the other: `filters.svg`. First keep Oslo, then keep Norwegian. The guess takes the
  same share in Oslo as in the whole table. Passes for the question "what does the system assume". The
  second filter has no edge of its own, so the person must remember the share of Norwegian from before.
- A small table of numbers with the guess beside each number. The lesson of Eureka Math uses a table of
  counts, without the guess.
  Passes for the question "is the number right". It does not show why.
- Two circles. Fails: the crossing of two circles is not the product of their sizes, so the guess has no
  place in the picture.

Attack on the square:

- The order of the bases and of the languages has no meaning. A line of dots from corner to corner can look
  like "more gives more". The parts have names, and the scene does not speak of a line.
- 100 pilots with shares of exactly the area are a special case. Calculated: with these two shares and no
  link, chance gives exactly 4 rows in 24% of the cases, and 2 to 6 rows in 89%. So "no link" is not
  "exactly equal". So the scene says only that each base has the same mix here, and not that a guess is
  always right without a link.
- A real system has more than 100 rows, and its shares come from statistics, often made from a sample. So the shares
  are guesses too.

**Evidence.**

- The book: the share of rows that a condition keeps is its selectivity, and the shares of conditions
  with AND are multiplied, if the conditions are independent (page 762). It also says that estimates are
  not very accurate (page 757). It does not say that this guess can be too low or too high. That is our
  own example. The number of different values can also be kept for a set of columns (page 758).
- Calculated: if all ways to give the languages to the pilots are equally likely, the average number of
  Norwegian pilots in Oslo is 20 × 20 / 100 = 4. So the guess is the average over all these ways.
- Practice: the documentation of PostgreSQL has the same error with a small table. The guess is 1 row, and
  100 rows come, because the system "assumes that the conditions are independent, and so it multiplies their
  selectivities". Its example has no guess that is too high
  ([PostgreSQL 18](https://www.postgresql.org/docs/18/multivariate-statistics-examples.html)).
- Practice: PostgreSQL can keep counts for a set of columns, but only if somebody asks for it: "it's
  impractical to compute multivariate statistics automatically". The counts come from a sample of the rows
  ([PostgreSQL 19](https://www.postgresql.org/docs/19/planner-stats.html)).
- Measured on machines: in PostgreSQL, the guess was wrong by a factor of 10 or more for 32% of the results
  with 2 joins and for 52% with 3 joins (Leis and others 2015, section 3.2). The queries have many joins and
  linked data, but the authors did not try to trick the system. The errors come from joins too, not only
  from two conditions.
- Practice: a mosaic plot draws counts as tiles, and the area of a tile is its count
  ([Friendly](https://friendly.github.io/psy6136/VCDR/chapter05.pdf), read in part). Our square is the other way round: the area is the guess, and the dots are the count. The same chapter
  says that a sieve diagram also makes the tiles from the guess.
- Measured, indirect: for a crossing of two properties, a 2 × 2 table that shows the set was better than a
  tree that hides it. See the first line of "The picture" in `learning-rules.md`.

**Recommendation.** The square with unequal parts. First the two shares as two strips, then the guess as the
area of the crossing. Then the dots come: first with no link, and the area is right. Then pilots swap their
languages by two, both edges stay, and 20 dots stand on an area for 4. At the end, the person chooses a
crossing and says how many swaps there are.

**Check.** A second reader, a program, opened all links again and calculated all numbers again. The numbers
of the example data were right. 15 sentences were wrong, too strong or without their condition, and they are
corrected above. The figures of the sources were not checked. After that, another reader, also a program,
compared the page numbers and the main sentences with the book.
