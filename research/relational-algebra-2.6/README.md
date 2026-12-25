---
section: Database System Concepts, 7th edition, section 2.6, pages 48 to 58
scenes: [product-and-join, join-with-lines]
date: 2026-12-25
---

# Relational algebra: how to draw each idea

The example data is our own: `pilot(id, name, base, hours)` with 5 rows and
`flies(id, code, day)` with 6 rows. Only one pilot, Chen, has no flight.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. Relation in, relation out | A table with free order. Each operator is a box with the same kind of table at each opening | Argument | Not open |
| 2. Select | One flat table. Rows that fail go dim and stay visible | Indirect, measured | Not open |
| 3. Project | The same table. Columns leave, then equal rows meet and become one | Indirect, measured | Not open |
| 4. Product | A flat grid, values at the edges, no heights | Indirect, measured | Not open |
| 5. Join | Lines for "who is the partner", grid for "which pairs pass". New: one box for each id | Indirect, measured | **Open: add the boxes or not** |
| 6. Set operators | Two lines on one shared axis | Measured, for sets | **Open: lines or circles** |
| 7. Rename and self-join | One table on both edges of the grid. The diagonal is a row with itself | Argument, but the error is measured | **Open: grid or lines** |
| 8. Composition and equivalence | A tree of operators with the number of rows on each edge, and one pair that breaks | Practice and argument | Not open |

**No study was found that compares two pictures of a join with learners.** The
same is true for the product, for select and for project. The recommendations for
these ideas are reasons with indirect evidence, not proof.

What the research found that the first plan did not have:

- "Which pilots never flew OS1?" is a usual error with its own picture (idea 6).
- The self-join is the hardest query type in the largest data set. The first
  plan gave rename "no picture of its own" (idea 7).
- The picture with one box for each id. It explains the number of rows (idea 5).
- A pair of expressions that is almost equivalent, and the smallest change that
  breaks it (idea 8).

What the research confirmed: no posts or heights for a join, lines for partners,
the grid for all pairs, no circles for joins.

Common, and rejected: circles for a join, animations that jump from two tables to
the result, a tree of choices for a product. Common, and good: the operator tree
and the flat grid.

## Idea 1: Relation in, relation out

**Idea.** An operator takes one or two relations and gives a relation, so its
result can go into the next operator. A relation is a set: no order, no equal rows.

**Structure.** Objects: relations. Operation: any operator. The same: the kind of
thing at each opening of an operator.

**Usual errors.** People think of a set as a pile of things, also after they know
the definition ([Fischbein 1998](https://link.springer.com/article/10.1023/A:1003421206945),
measured, abstract only). People read a meaning into the last place of a list
([Phillips 2010](https://escholarship.org/content/qt74g030v7/qt74g030v7.pdf?t=op2lmi),
measured, evolutionary trees). No study was found about closure itself.

**Candidates.**

- A table whose rows can be shuffled. An equal row falls onto the row that is
  there. Passes.
- Points in a space, one axis for each attribute. Exact, but distance and order
  suggest a meaning that names do not have, and it stops at three attributes.
  Codd ([1970](https://web.eecs.umich.edu/~michjc/eecs584/Papers/codd_1970.pdf))
  and Date ([2011](https://www.oreilly.com/library/view/sql-and-relational/9781449319724/ch03s05.html))
  both warn that the table picture is only a picture.

**Evidence.** Argument only.

**Recommendation.** The table, with a "shuffle" that changes nothing. An operator
is a box with one or two openings below and one above, all of the same shape. The
box is the node of the tree in idea 8.

## Idea 2: Select

**Idea.** σ tests each row alone and keeps the rows that pass.

**Structure.** Objects: rows, a condition. Operation: test one row. The same: the
columns, and each row that stays.

**Usual errors.**

- Select and project are confused. Both feel like a filter ([Silva 2022](https://ecommons.luc.edu/cgi/viewcontent.cgi?article=1289&context=cs_facpubs),
  measured, 78 students, seen in logs).
- "and" is written where "or" is needed, 26 times against 5 the other way
  ([Young 1993](https://www.cs.umd.edu/users/ben/papers/Young1993graphical.pdf),
  measured, 20 adults).

**Candidates.**

- One table. A row meets the condition with its real values, such as
  `5200 > 4000`. Rows that fail go dim. Passes.
- A cut through points on an axis. Correct for `<` and `>`. Weak for a condition
  on names.
- Water through filters. It was better than SQL text (Young 1993), but in another
  test plain "and" and "or" text was better than this picture
  ([Chui 1999](https://cdn.aaai.org/MAICS/1999/MAICS99-008.pdf), 24 students).

**Evidence.**

- Measured: marking the rows first, then removing them, helped people to see what
  changed ([Khan 2017](http://www.vldb.org/pvldb/vol10/p661-khan.pdf), 50 people in
  each group). The comparison was with no middle step at all.
- Measured: students rated a display that also shows the rows that are _not_ in
  the answer 4.6 of 5 ([Abouzied 2012](https://scispace.com/pdf/dataplay-interactive-tweaking-and-example-driven-correction-24rd03z5b3.pdf),
  13 students, a rating and not a test of learning).
- Practice: some courses repeat that select deletes nothing from the stored table
  ([Duke](https://courses.cs.duke.edu/spring20/compsci316/Lectures/02-relational-notes.pdf)).

**Recommendation.** The table. Copies of the rows that pass form the new relation.
The old table stays, with its failed rows dim. For "and" and "or", show the truth
of each part. Play idea 3 directly after it, on the same table.

## Idea 3: Project

**Idea.** Π keeps some columns. Rows that are now equal are one row.

**Structure.** Objects: columns, rows. Operations: drop a column, merge equal rows.
The same: the values that stay.

**Usual errors.**

- Confused with select, see idea 2.
- Duplicates are expected where there are none: 24% of the answers removed duplicates
  from values that are all different
  ([Miedema 2023](https://daphnemiedema.nl/assets/documents/Koli_Calling2023.pdf),
  measured, 249 students, SQL).
- No measurement was found for "forgets the merge" in the algebra.

**Candidates.**

- The table: columns leave, equal rows come together, are equal for a moment, then
  become one. Passes.
- A shadow: points fall onto one axis. It shows _why_ rows become equal. But
  nobody can see how many points lie under one shadow
  ([Wilke](https://clauswilke.com/dataviz/overlapping-points.html), argument).

**Evidence.** Measured, indirect: rows as dots that move and collapse helped people
to explain a surprising result, 68% against 47%. The same steps with animated tables
did not, 49% against 51% ([Pu 2021](https://xiaoyingpu.github.io/files/pu2021datamation.pdf),
702 and 560 people, hundreds of rows, one example).

**Recommendation.** First the table, with a label such as "5 rows, 3 values". Then
the shadow as the reason: dots for name and base fall onto the axis of base. Ask
"how many rows?" before the merge.

## Idea 4: Product

**Idea.** × puts every row of one relation together with every row of the other.

**Structure.** Objects: rows, pairs. Operation: make all pairs. The same: each row,
copied.

**Usual errors.**

- "Every one with every one" is hard without an array. 21% of children solved a
  problem of this kind, and 53% solved a problem with visible rows and columns
  ([Outhred 1995](https://www2.merga.net.au/documents/RP_Outhred_1995.pdf),
  measured, 115 children).
- A missing join condition leaves pairs in the result that do not belong together:
  21% of the semantic errors that were found in four exams
  ([Brass 2004](https://users.informatik.uni-halle.de/~brass/sem04_2/semerr3.pdf),
  measured, SQL).

**Candidates.**

- A flat grid. The rows are at the edges, a cell is a pair. Passes.
- A tree of choices. The pairs of one flight are spread over all branches. For
  counting combinations, trees gave the lowest learning result of five formats
  ([Kolloffel 2008](https://ris.utwente.nl/ws/portalfiles/portal/6813460/Kolloffel08effects.pdf),
  measured, 120 students).
- All lines between two lists. Correct, but 30 lines are not readable.
- Posts on the grid that show the two ids as heights. The height repeats a value
  that is already at the edge, and it suggests that an id is an amount.

**Evidence.** Practice: three independent sources use the flat grid,
[R for Data Science](https://r4ds.hadley.nz/joins),
[Okcan and Riedewald 2011](https://www.khoury.northeastern.edu/home/mirek/papers/2011-SIGMOD-ParallelJoins.pdf),
and [Jach 2011](https://www.thejach.com/view/2011/10/joins_as_matrices). None of
them uses heights. No study was found that tests the grid for a product of tables.

**Recommendation.** The flat grid. First one pilot meets all flights, then all
pilots at the same time. Ask for the number of pairs before the grid fills.

## Idea 5: Join

**Idea.** ⋈ keeps the pairs that pass a condition. It is a select after a product.

**Structure.** Objects: rows, pairs, a condition. Operations: test a pair, keep it.
The same: the values in a kept pair. A row can be in no pair, one pair or many.

**Usual errors.**

- No join condition, see idea 4.
- A comparison of keys where it is not needed: 23% of the answers (Miedema 2023,
  measured, SQL).
- The picture of two circles. Its best-known author wrote in the same post that it
  does not fit ([Atwood 2007](https://blog.codinghorror.com/a-visual-explanation-of-sql-joins/)).
  Nobody can say what one point in the overlap is
  ([Makhotkin](https://kb.databasedesignbook.com/posts/sql-joins/), argument).

**Candidates.**

- Lines from row to row. Best for "who is the partner of this row" and "who has no
  partner". Weak for all pairs. Passes for one question.
- The flat grid. Best for "which pairs pass" and for any condition, also `<`.
  Passes for one question.
- One box for each id: pilots on the left, flights on the right, every left with
  every right inside. Best for "why this many rows": 1 × 2, 1 × 1, 1 × 0. It works
  only for `=`. Passes for one question. It is the definition of a join in
  [Pig Latin](https://www.csd.uwo.ca/~hlutfiyy/610/papers/piglatin-sigmod08.pdf)
  (practice). The boxes are the blocks of the sorted grid without the empty area,
  so the pictures can change into each other.
- Two circles. Fails: a join makes pairs, it does not cut a set.
- A direct move from two tables to the result, as in
  [tidyexplain](https://github.com/gadenbuie/tidyexplain). Fails: the pairs that do
  not pass are never seen.
- A row as a point in space, see below. Fails as the main picture.

![Lines, grid, and one box for each id](join.svg)

**Evidence.**

- Measured, indirect: the question decides. In graphs, a grid was better to find
  the node with the most partners (85% against 63%), and lines were better to follow
  a path (99% against 70%)
  ([Ghoniem 2004](https://datavis2020.github.io/pdfs/ghoniem2004.pdf), 36 people, 20
  nodes). These are networks, not tables.
- Measured, indirect: lines were faster than equal colors to find the parts that
  belong together ([Steinberger 2011](https://sci.utah.edu/~vdl/papers/2011_infovis_context-preserving-links.pdf),
  18 people).
- Measured, result of zero: a step-by-step animation of SQL gave the same test score
  as an ordinary course ([Folland 2016](https://ntnu.no/ojs/index.php/nikt/article/download/5477/4950/20870),
  17 students).
- No study compares circles, lines, a grid or boxes for a join.

**Recommendation.** Keep the lines and the grid, and change one into the other. Take
out the posts. Add the boxes at the end, as the answer to "why 6 rows?". Two gaps in
the scene: show the join once without its condition (30 rows), and once with a
condition that is not `=`.

### Tested: a row as a point in space

The idea: the axes are name, id and code. `pilot` does not know the code, so each
pilot is a rod along the code axis. Each flight is a rod along the name axis. Where
two rods meet is a row of the join.

It is exact. This is a known result ([Laštovička 2026](https://arxiv.org/pdf/2603.15099v1)),
and a check with 20,000 random pairs of small tables agrees. The idea is also not
new: [Jaffray 2024](https://buttondown.com/jaffray/archive/the-geometry-of-sql/)
describes it in words and says that he cannot draw it.

It fails as the main picture:

- On a flat screen, rods cross that do not meet. The view below has 6 real and 8
  false crossings. From above there are 24 false ones, and the picture is only the
  grid again. Without false crossings, the box must be tall and seen from the side.
  Then it is a stack of floors, one for each id: the boxes above, but harder to read.
- It works for the natural join. The section defines ⋈ with any condition on a
  product, and the product of these tables needs four axes, because each table has
  its own id.
- It stops at three attributes.
- The step "a missing value is free, so the point becomes a line" is hard. Five of
  five calculus students first drew it wrong
  ([Dorko 2019](https://files.eric.ed.gov/fulltext/EJ1239071.pdf), measured, small).

What stays from it: the shadow in idea 3.

![Rods from above, turned, and from the side](rods.svg)

## Idea 6: Union, intersection, difference

**Idea.** Two relations with the same columns are compared as sets of whole rows.

**Structure.** Objects: rows in the first set, in the second, in both. Operations:
keep the rows in at least one, in both, in the first only. The same: the rows.
Difference has a direction.

**Usual errors.**

- "Never did X" is written as "did something that is not X". This form was common in
  the answers of 237 students ([Taipalus 2018](https://jyx.jyu.fi/bitstream/123456789/59322/1/a1accepted20171221.pdf),
  measured, SQL, no separate number).
- Union where intersection is needed (Silva 2022, measured, logs).
- The problem with two uses of difference needed 7.5 attempts, the simple problems
  1.6 to 1.8 ([Miao 2019](https://arxiv.org/pdf/1904.04467), measured, about 170
  students, relational algebra).
- Difference is described without its direction: 9 of 79 future teachers gave a wrong
  definition, typically the difference in both directions
  ([Doruk 2020](https://dergipark.org.tr/tr/download/article-file/1335593), measured).

**Candidates.**

- Two parallel lines above one axis of rows, in the order "only first, both, only
  second". The three operators are three ways to read the same picture. Passes.
- Two circles with the rows inside. Correct for sets. But the area has no meaning,
  and the reader knows the circles from joins, where they are wrong.
- Two stacked tables that slide onto each other. Good for union. The part that is in
  only one set is not visible as one thing.

![Two lines on one axis, and two circles](sets.svg)

**Evidence.**

- Measured: lines on one axis were faster and had fewer errors than circles, 16.8 s
  and 10.6% against 24.5 s and 20.3% ([Chapman 2014](https://kar.kent.ac.uk/38993/1/diagrams2014%20Visualizing%20DataREVISED.pdf),
  424 people, 3 to 7 sets, questions about intersection, subset and no overlap). Two
  sets and the difference were not tested.
- Measured: students who drew the sets finished more examples with lines, 11.9 against
  9.2 ([Gottfried 2015](https://josis.org/index.php/josis/article/download/58/58), 26
  students).
- Measured, against: for "how many are in both", circles _with printed numbers_ were
  more accurate, 83.7% against 81.3% ([Stapleton 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6438608),
  185 people).

**Recommendation.** The two lines, with whole rows on the axis. Then give the
difference its own step: "Which pilots never flew OS1?" The filter gives Ada, Bo and
Eli. The correct answer is Bo, Chen and Eli. Let the person answer first.

![The wrong filter and the correct difference](never.svg)

## Idea 7: Rename and self-join

**Idea.** To compare the rows of one relation with each other, the relation is used
two times, and each use needs a name.

**Structure.** Objects: one relation, two names p and q, pairs of its rows.
Operations: name, make pairs, test. The same: the relation. A row meets itself, and
each pair of two rows comes two times.

**Usual errors.** This is the hardest idea of the section in the data.

- The self-join had the most failed attempts of seven query types, 98%, and the
  fewest syntax errors among them ([Ahadi 2016](https://opus.cloud1.lib.uts.edu.au/bitstream/10453/41087/1/SIGCSE2016.pdf),
  measured, about 2,300 students, SQL). The spread is small: the simplest type
  had 89%.
- 65% of the wrong final answers miss a condition
  ([Taipalus 2020](https://jyx.jyu.fi/bitstreams/c64cad6d-9c84-439e-b2ff-4fb16c545481/download),
  measured, SQL).
- Students use the table one time and then cannot make pairs of its rows
  ([Miedema 2021](https://scholarlypublications.universiteitleiden.nl/access/item%3A3250273/view),
  measured, 21 students who thought aloud).

**Candidates.**

- The grid with the same table on both edges. The diagonal is a row with itself. The
  two sides of the diagonal are the same pairs. `p.id <> q.id` clears the diagonal,
  `p.id < q.id` also clears one side. Passes.
- Two copies of the table with lines. It shows the partners, but "with itself" and
  "two times" are only lines among other lines.
- One table with lines from row to row. Fails: it hides that there are two uses,
  which is the error.

![The grid with its diagonal, and the same as lines](self-join.svg)

**Evidence.**

- Measured, indirect: when a query used one thing two times, two separate icons gave
  10 of 10 correct and one shared node 7.5 ([Badre 1996](https://www.academia.edu/2746961/Interfaces_to_Databases_IDS_3_),
  32 students). Two complete systems were compared.
- Measured, indirect: copies that are marked only with a color were bad. A clear line
  between the copies helped for some questions
  ([Henry 2008](https://www.lri.fr/~anab/publications/Henry-InfoVis2008.pdf), 12
  experts).
- Practice: the Stanford course repairs the result in the same two steps, first
  "not equal", then "less than" ([Widom, transcript](https://people.inf.elte.hu/branyi/ab_anyagok_video/Stanford%20Dbclass/05-02-relational-algebra-2.srt)).
- No study was found that tests the grid for a self-join.

**Recommendation.** The grid, as its own part of a scene. Show that the two copies come
out of one table, and keep a visible link between them. Ask for the number of rows of
`p.base = q.base` first. The answer is 9, and most people will not count the diagonal
(this is a guess).

## Idea 8: Composition and equivalent expressions

**Idea.** Operators make a tree. Two different trees are equivalent if they give the
same relation on _every_ database.

**Structure.** Objects: trees, relations on the edges. Operation: move an operator to
another place. The same: the result, if the move is allowed.

**Usual errors.**

- Three operators together: 61% correct, one or two: about 81% (Silva 2022, measured,
  one task).
- A wrong expression can look right on the example data. Of 170 wrong answers, 59
  looked right on 1,000 rows. The smallest data that shows the error had 3.5 rows on
  average (Miao 2019, measured).
- Some mathematics students decide "equivalent" after one value
  ([Aziza 2026](https://www.igpme.org/pub/RR_PME49/pdf/PME49_RR_206_Aziza_M.pdf),
  measured, 13 students, algebra).

**Candidates.**

- A tree with the number of rows on each edge. Passes.
- Two formulas below each other. The structure is not visible.
- Two result tables side by side. It shows that they are the same here. It does not
  show why, and not "on every database".

![Two equivalent trees, and a pair that breaks](equivalence.svg)

**Evidence.**

- Practice: the five courses that were opened for this idea use the operator tree. The picture of a
  select that moves below a join is also standard
  ([CMU 15-445](https://15445.courses.cs.cmu.edu/fall2020/notes/14-optimization1.pdf)).
- Measured, indirect: a game in which pupils move the parts of an expression gave a
  little more understanding of equivalence, g = 0.16
  ([Chan 2021](https://files.eric.ed.gov/fulltext/ED618090.pdf), 475 pupils, school
  algebra).
- Measured, weak: students who could see a very small database that breaks their query
  scored higher on hard problems (Miao 2019). They chose the tool freely.

**Recommendation.** The tree. σ slides below ⋈, the work goes from 30 pairs to 12, and
the 3 rows at the top do not change. Then the pair that is almost equivalent: Π base
of the difference, and the difference of the two Π base. On our data both give Lima.
Change the hours of Dara from 4400 to 3900 and they differ. Let the person find such a
change.
