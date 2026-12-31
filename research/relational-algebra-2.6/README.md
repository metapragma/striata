---
section: Database System Concepts, 7th edition, section 2.6, pages 48 to 58
scenes: [product-and-join, join-look-up, rows-per-id]
date: 2026-12-25
---

# Relational algebra: how to draw each idea

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. Relation in, relation out | A table with free order. Each operator is a box with the same kind of table at each opening | Argument | Not open |
| 2. Select | One flat table. Rows that fail go dim and stay visible | Indirect, measured | Not open |
| 3. Project | The same table. Columns leave, then equal rows meet and become one. Then dots that fall onto one axis, as the reason | Table: argument (in one test, animated tables did not help). Dots: indirect, measured | Not open |
| 4. Product | A flat grid, values at the edges, no heights | Argument and practice. The grid was not tested | Not open |
| 5. Join | Lines for "who is the partner", grid for "which pairs pass". New: one box for each id | Lines and grid: indirect, measured. Boxes: argument, one indirect, measured result that a third picture helps only a little, and indirect results with children about arrays | **Chosen: add the boxes.** The first scene shows a look-up (see the candidates) |
| 6. Set operators | Two lines on one shared axis | Indirect, measured: tests with 3 to 7 sets, not with two sets or the difference. One result against it | **Chosen: lines** |
| 7. Rename and self-join | One table on both edges of the grid. The diagonal is a row with itself | Argument for the grid. The error is measured | **Chosen: grid** |
| 8. Composition and equivalence | A tree of operators with the number of rows on each edge, and one pair that breaks | Argument and practice | Not open |

**No study was found that compares two pictures of a join with learners.** The
same is true for the product, for select and for project. The recommendations for
these ideas are reasons with indirect evidence, not proof.

What the research changed:

- Select: one flat table, not a cut through points. The rows that fail stay visible.
- Project: the table comes first. The planned shadow comes second, as the reason.
- Join: the picture with one box for each id. It explains the number of rows.
- Set operators: "Which pilots never flew OS1?" is a usual error and gets its own
  picture.
- Self-join: many errors, and no picture was planned for the rename.
- Equivalence: a tree of operators in place of two grids. Also a pair of expressions
  that is almost equivalent, and one changed value that breaks it.

What stays, because the research found reasons for it and nothing strong against it
(this is not a proof): lines for partners, the grid for all pairs, no circles for
joins. The heights on the grid go out.

Common, and rejected: circles for a join, animations that jump from two tables to
the result, a tree of choices for a product. Common, and good: the operator tree
and the flat grid.

### Example data

The data is our own.

`pilot`

| id | name | base | hours |
| --- | --- | --- | --- |
| 10 | Ada | Oslo | 5200 |
| 20 | Bo | Lima | 3100 |
| 30 | Chen | Lima | 2800 |
| 40 | Dara | Oslo | 4400 |
| 50 | Eli | Kyiv | 6100 |

`flies`, where `id` is the id of the pilot

| id | code | day |
| --- | --- | --- |
| 10 | OS1 | Mon |
| 10 | OS2 | Fri |
| 20 | LM7 | Mon |
| 40 | OS1 | Fri |
| 50 | KV3 | Tue |
| 50 | KV4 | Fri |

`speaks`, for idea 5, where `id` is the id of the pilot

| language | id |
| --- | --- |
| Danish | 10 |
| English | 10 |
| Polish | 10 |
| Spanish | 20 |
| Spanish | 30 |
| English | 50 |

### How to read this file

- Two draft scenes existed before this research: `product-and-join`, a grid with posts
  that show the ids as heights, and `join-with-lines`. "Before the search" is the
  picture in these drafts or in the first plan. For a new section, the research comes
  first.
- The sources were read with a tool that gives text and quotes, not the pictures of a
  page. "(part)" means that only a part was read.
- A second reader opened the sources again and corrected the claims.

## Idea 1: Relation in, relation out

**Idea.** An operator takes one or two relations and gives a relation, so its
result can go into the next operator. A relation is a set: no order, no equal rows.

**Structure.** Objects: relations. Operation: any operator. The same: the kind of
thing at each opening of an operator.

**Usual errors.** People think of a set as a pile of things, also after they know
the definition ([Fischbein 1998](https://link.springer.com/article/10.1023/A:1003421206945),
measured, abstract only, number of people not found). The place in a picture can
support a wrong belief: students called humans "most highly evolved" more often at the
end of a tree diagram than in the center, 52% against 20%. For a honeybee at the same
places almost nobody did
([Phillips 2010](https://escholarship.org/content/qt74g030v7/qt74g030v7.pdf?t=op2lmi),
measured, 112 students, not about tables). No study was found about closure itself.

**Candidates.**

- Before the search: the result of an operator goes onto the stage as a table again.
- A table whose rows can be shuffled. An equal row falls onto the row that is
  there. Passes.
- Points in a space, one axis for each attribute. Exact, but distance and order
  suggest a meaning that names do not have, and it stops at three attributes. Fails as
  the general picture. Codd ([1970](https://web.eecs.umich.edu/~michjc/eecs584/Papers/codd_1970.pdf),
  part) and Date ([2011](https://www.oreilly.com/library/view/sql-and-relational/9781449319724/ch03s05.html),
  part) both warn that the table is only a picture of a relation.

**Evidence.** Argument, our own: the shuffle does the one thing that must change
nothing.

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

- Before the search: a horizontal cut through points, with hours as the height.
- One table. A row meets the condition with its real values, such as
  `5200 > 4000`. Rows that fail go dim. Passes.
- The cut through points. Correct for `<` and `>`. Fails for a condition on names,
  such as `base = "Oslo"`: names have no order.
- Water through filters. It was better than SQL text (Young 1993), but in another
  test plain "and" and "or" text was better than this picture
  ([Chui 1999](https://cdn.aaai.org/MAICS/1999/MAICS99-008.pdf), 24 students). Fails
  as the picture of a select: it shows what "and" and "or" do, but not the row and its
  values.

**Evidence.**

- Measured, indirect: marking the rows first, then removing them, helped people to see
  what changed ([Khan 2017](http://www.vldb.org/pvldb/vol10/p661-khan.pdf), 50 people in
  each group). The comparison was with no middle step at all.
- Measured, a rating and not a test of learning: people found a display that also shows
  the rows that are *not* in the answer very useful, mean 4.6. The paper does not give
  the maximum of the scale
  ([Abouzied 2012](https://scispace.com/pdf/dataplay-interactive-tweaking-and-example-driven-correction-24rd03z5b3.pdf),
  13 people).
- Practice: one course repeats that select deletes nothing from the stored table
  ([Duke](https://courses.cs.duke.edu/spring20/compsci316/Lectures/02-relational-notes.pdf), part).

**Recommendation.** The table. Copies of the rows that pass form the new relation.
The old table stays, with its failed rows dim. For "and" and "or", show the truth
of each part. Use the same table for idea 3, and show the two results next to each
other at the end.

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

- Before the search: a shadow. Points in space fall along the dropped axis.
- The table: columns leave, equal rows come together, are equal for a moment, then
  become one. Passes for the question "what happens".
- The shadow, with two axes. It shows *why* rows become equal. But nobody can see how
  many points lie under one shadow
  ([Wilke](https://clauswilke.com/dataviz/overlapping-points.html), argument, part).
  Passes for the question "why do rows become one".

**Evidence.**

- Measured, indirect, for the dots: rows as dots that move and collapse helped people
  to explain a surprising result, 68% against 47%
  ([Pu 2021](https://xiaoyingpu.github.io/files/pu2021datamation.pdf), 702 people, 100
  rows, one example).
- Measured, indirect, against the table: the same steps with animated tables did not
  help, 49% against 51% (the same paper, 560 people). With 5 rows the result can be
  different. That is a guess.
- Argument, our own, for the table: the person has just seen select on it, and the two
  must be compared.

**Recommendation.** First the table, with a label such as "5 rows, 3 values". Then
the shadow as the reason: dots for name and base fall onto the axis of base. Do not
leave out the second part, because the evidence is for the dots. Ask "how many rows?"
before the merge.

## Idea 4: Product

**Idea.** × puts every row of one relation together with every row of the other.

**Structure.** Objects: rows, pairs. Operation: make all pairs. The same: each row,
copied.

**Usual errors.**

- "Every one with every one" is hard. 21% of children solved a word problem of this
  kind. 54% solved a problem with equal groups, and 53% a problem about lines of
  chairs. No grid was shown, so this does not test the grid. Of the 19 children who
  solved it with a drawing, 18 drew an array or lines of groups
  ([Outhred 1995](https://www2.merga.net.au/documents/RP_Outhred_1995.pdf),
  measured, 115 children).
- A missing join condition leaves pairs in the result that do not belong together:
  21% of the semantic errors that were found in four exams
  ([Brass 2004](https://users.informatik.uni-halle.de/~brass/sem04_2/semerr3.pdf),
  measured, 18 to 153 people in each exam, some took more than one, SQL).

**Candidates.**

- Before the search: the grid, and later the same grid with posts for the two ids.
- A flat grid. The rows are at the edges, a cell is a pair. Passes.
- A tree of choices. Fails: the pairs of one flight are spread over all branches. For
  counting combinations, trees gave the lowest learning result of five formats
  ([Kolloffel 2008](https://ris.utwente.nl/ws/portalfiles/portal/6813460/Kolloffel08effects.pdf),
  measured, 120 students).
- All lines between two lists. Correct, but fails for 30 lines: nobody can read them.
- Posts on the grid that show the two ids as heights. Fails: the height repeats a value
  that is already at the edge, and it suggests that an id is an amount.

**Evidence.**

- Argument, our own: one cell is one pair, and each pair has exactly one cell. A new
  row adds a full line. So the picture has the structure of the product.
- Practice: three sources use the flat grid, [R for Data Science](https://r4ds.hadley.nz/joins),
  [Okcan and Riedewald 2011](https://www.khoury.northeastern.edu/home/mirek/papers/2011-SIGMOD-ParallelJoins.pdf),
  and [Jach 2011](https://www.thejach.com/view/2011/10/joins_as_matrices), who writes
  about the algorithm of the second. None of them uses heights. This shows only that
  the picture exists.
- No study was found that tests the grid for a product of tables.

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
  "didn't quite match" and that a cross join cannot be drawn with it, but he used it for
  the other joins ([Atwood 2007](https://blog.codinghorror.com/a-visual-explanation-of-sql-joins/)).
  Nobody can say what one point in the overlap is
  ([Makhotkin](https://kb.databasedesignbook.com/posts/sql-joins/), argument, part).

**Candidates.**

- Before the search: the grid with posts and a test in each cell, and the lines.
- Lines from row to row. Passes for the questions "who is the partner of this row" and
  "who has no partner". Weak for all pairs.
- The flat grid. Passes for the question "which pairs pass", for any condition, also
  `<`.
- One box for each id: pilots on the left, flights on the right, every left with
  every right inside. Passes for the question "why this many rows": 1 × 2, 1 × 1,
  1 × 0. It works only for `=`. The paper about
  [Pig Latin](https://www.csd.uwo.ca/~hlutfiyy/610/papers/piglatin-sigmod08.pdf)
  defines a join in this way, in words: group both tables by the key, then make all
  pairs in each group (part). No source was opened that draws it with boxes. The boxes are the blocks of the sorted grid without the empty area,
  so the pictures can change into each other.
- A look-up, added later with the scene `join-look-up`: a flight has only the number of its
  pilot. A line goes to the same number in `pilot`, and a copy of that row comes to the
  flight. Passes for the question "who is the partner of this row". It is exact when each
  flight has one pilot. It does not show that a join is a product with a condition, and it
  does not fit a condition such as `<`.
- Two circles. Fails: a join makes pairs, it does not cut a set.
- A direct move from two tables to the result, as in
  [tidyexplain](https://github.com/gadenbuie/tidyexplain) (its text and code were read,
  the animations were not seen). Fails: the pairs that do not pass are not shown.
- A row as a point in space, see below. Fails as the main picture.

![Lines, grid, and one box for each id](join.svg)

**Evidence.**

- Measured, indirect: the question decides. In graphs, a grid was better to find
  the node with the most partners (85% against 63%), and lines were better to follow
  a path (99% against 70%)
  ([Ghoniem 2004](https://datavis2020.github.io/pdfs/ghoniem2004.pdf), 36 people, 20
  nodes). These are networks, not tables.
- Measured, indirect: people counted the marked parts of an image faster when lines
  also connected them (4.0 to 4.2 s) than with marks alone (4.9 s). The errors did not
  clearly differ ([Steinberger 2011](https://sci.utah.edu/~vdl/papers/2011_infovis_context-preserving-links.pdf),
  18 people).
- Measured, no difference found: with a step-by-step animation of SQL, students had 90%
  correct answers on the test, with an online tutorial (text and exercises) 89%
  ([Folland 2016](https://ntnu.no/ojs/index.php/nikt/article/download/5477/4950/20870),
  9 and 8 students, no pre-test, no significance test reported).
- Argument, our own, for the boxes: in a box, every left goes with every right. So a box
  gives left × right rows, and the sum over the boxes is the number of rows of the join:
  2 + 1 + 0 + 1 + 2 = 6.
- Measured, indirect, against a third picture: more than two representations were only
  a little better than two, g = 0.118 (see `learning-rules.md` in the skill). Here the
  boxes come after the grid and not next to it.
- No study was found that compares circles, lines, a grid or boxes for a join.

**Recommendation.** Keep the lines and the grid, and change one into the other. Take
the posts out of the draft. Add the boxes at the end, as the answer to "why 6 rows?".
Two gaps in the draft scenes: show the join once without its condition (30 rows), and
once with a condition that is not `=`.

### The number of rows

The scene `rows-per-id` shows the boxes. A second search was made for it on 2026-12-30.

**What the search changed.** In `pilot`, each id stands one time. So no box has two rows
on both sides, and "multiply" looks the same as "count the flights". The scene uses
`speaks` and `flies`: id 10 stands 3 times in the one table and 2 times in the other one,
so its box has 6 rows. The join has 3 × 2 + 1 × 1 + 1 × 0 + 0 × 1 + 1 × 2 = 9 rows out of
36 pairs. A box with a 0 stays in the picture, because it answers what happens to an id
without a partner.

- Calculated: the sum over all ids of left × right, against a count of all pairs with equal
  ids, for 20,000 random pairs of small tables: no difference. It is true for an inner join
  with `=`. A full outer join adds one row for each row without a partner. A left or a right
  outer join does this only for the rows of one table. A null id meets nothing.
- Calculated: the sizes of the tables give only an upper limit. Tables with 5 and 6 rows can
  give from 0 to 30 rows if ids repeat on both sides, and at most 6 rows if each id stands
  one time in the first table.
- Calculated with the data of the scene: after the join, each flight of id 10 stands 3
  times, each flight of ids 20 and 50 stands one time, and the flight of id 40 is gone. So a
  sum over the flights is wrong by a different factor for each id, and one division at the
  end does not repair it. The scene shows one part of this: a count for id 10 gives 6 flights
  and not 2.
- Argument: draw each row as a point and each pair as a line. For `=`, each id that is on
  both sides is one connected part, and in it every left row has a line to every right row
  ([a paper about joins as graphs](https://microsoft.com/en-us/research/wp-content/uploads/2016/02/pebble.pdf),
  part). Our own conclusion: a box is this part, drawn as a grid, so it is exact for `=`. For
  `<` a connected part can miss some lines. Then a box shows pairs that are not in the join.
- Practice: the R package
  [joinspy](https://archive.linux.duke.edu/cran/web/packages/joinspy/vignettes/quickstart.html)
  calculates the rows in this way, also with 2 × 3 = 6. Its only picture is two circles of
  ids, and the circles do not show how often an id stands on a side (part).
- Measured, indirect: a problem with all combinations of 4 flavours and 3 sizes was much
  harder for 115 children than 3 lines of 7 chairs: 3, 13, 15 and 57% correct in Years 1 to 4,
  against 13, 42, 73 and 93%
  ([Outhred 1995](https://merga.net.au/wp-content/uploads/DOCS/common/Uploaded%20files/Annual%20Conference%20Proceedings/1995%20Annual%20Conference%20Proceedings/RP_Outhred_1995.pdf),
  part). So "each with each" is not clear by itself. The source does not show that lines and
  columns help: a problem with equal groups was as easy as the lines of chairs (54 and 53%
  correct, see idea 4). Children, and no picture was compared.
- Measured, indirect: 54 children of Grades 2 to 5 learned about area in three groups of 18.
  The group that drew all rows and columns grew fastest. The group that only saw two sides
  measured and then heard the area had no significant growth in understanding, but its
  correct answers also rose, only more slowly
  ([Cullen 2018](https://par.nsf.gov/servlets/purl/10122861), part). So a box shows its rows
  and not only its size.
- Measured, indirect, a warning: 6 of 10 pairs of children of age 8 to 9 had a problem to
  connect a multiplication with the two sides of an array. None of the 7 pairs of age 10 to 11
  had it. All were from upper ability classes, so the numbers are not general
  ([report](https://durham-repository.worktribe.com/OutputFile/1530366), part). So the two
  numbers in a box have the colors of its two sides.
- No study was found in which learners say how many rows a join has, and none that measures
  the double count after a join.

### Tested: a row as a point in space

The idea: use only id, name and code, and leave out base, hours and day. The axes are
name, id and code. `pilot` does not know the code, so each pilot is a rod along the
code axis. Each flight is a rod along the name axis. Where two rods meet is a row of
the join.

It is exact. This is a known result ([Laštovička 2026](https://arxiv.org/pdf/2603.15099v1),
part). Calculated: a script made 20,000 random pairs of small tables and compared the
natural join with the points where the rods meet. They were equal each time. The idea is
also not new: [Jaffray 2024](https://buttondown.com/jaffray/archive/the-geometry-of-sql/)
describes it in words and says that he cannot draw it.

It fails as the main picture:

- On a flat screen, rods cross that do not meet. The turned view below has 6 real and 8
  false crossings. From above, 24 pairs of rods cross and do not meet, and the picture is
  almost the grid again. Without false crossings, the box must be tall and seen from the
  side. Then it is a stack of floors, one for each id: the boxes above, but harder to
  read.
- It works for the natural join. The section defines ⋈ with any condition on a
  product. Also with these short tables the product needs four axes: name, code and two
  ids.
- It stops at three attributes.
- The step "a missing value is free, so the point becomes a line" can be hard. In a
  similar task, five of five calculus students first drew y = x in space as a line and
  not as a plane. But four of the five drew z = 4 correctly at once
  ([Dorko 2019](https://files.eric.ed.gov/fulltext/EJ1239071.pdf), measured, part).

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
  students, relational algebra, part).
- Difference is described without its direction: 9 of 79 future teachers gave a wrong
  definition, typically the difference in both directions
  ([Doruk 2020](https://dergipark.org.tr/tr/download/article-file/1335593), measured,
  part).

**Candidates.**

- Before the search: two shadows on one shared axis, the axis of the flight codes.
- Two parallel lines above one axis of rows, in the order "only first, both, only
  second". The three operators are three ways to read the same picture. Passes.
- Two circles with the rows inside. The area has no meaning, and many readers know the
  circles from joins, where they are wrong. Passes for two sets.
- Two stacked tables that slide onto each other. Passes for the question "what is a
  union". The part that is in only one set is not visible as one thing.

![Two lines on one axis, and two circles](sets.svg)

**Evidence.**

- Measured, indirect: lines on one axis were faster and had fewer errors than all three kinds of
  closed curves: 16.8 s and 10.6%, against 19.8 s and 13.5% for the best kind (Euler
  diagrams without shading) and 24.5 s and 20.3% for the worst kind (Venn diagrams)
  ([Chapman 2014](https://kar.kent.ac.uk/38993/1/diagrams2014%20Visualizing%20DataREVISED.pdf),
  424 people, 3 to 7 sets, questions about intersection, subset and no overlap). Two
  sets and the difference were not tested.
- Measured, indirect: students who drew the sets finished more examples with lines, 11.9 against
  9.2 ([Gottfried 2015](https://josis.org/index.php/josis/article/download/58/58), 26
  students).
- Measured, indirect, against: for "how many are in exactly this combination of sets", circles
  *with printed numbers* were more accurate than lines without numbers, 76.6% against
  71.3%. For the size of one set the accuracy did not clearly differ, and the lines were
  faster, 24.1 s against 31.0 s
  ([Stapleton 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6438608), 185 people). So
  print the count next to the lines.

**Recommendation.** The two lines, with whole rows on the axis and the count next to
each result. Then give the difference its own step: "Which pilots never flew OS1?" The
filter gives Ada, Bo and Eli. The correct answer is Bo, Chen and Eli. Let the person
answer first.

![The wrong filter and the correct difference](never.svg)

## Idea 7: Rename and self-join

**Idea.** To compare the rows of one relation with each other, the relation is used
two times, and each use needs a name.

**Structure.** Objects: one relation, two names p and q, pairs of its rows.
Operations: name, make pairs, test. The same: the relation. A row meets itself, and
each pair of two rows comes two times.

**Usual errors.**

- The self-join had the most failed attempts of seven query types, 98%, and the
  smallest part of syntax errors among them ([Ahadi 2016](https://opus.cloud1.lib.uts.edu.au/bitstream/10453/41087/1/SIGCSE2016.pdf),
  measured, about 2,300 students, SQL). The spread is small: the simplest type
  had 89%.
- 65% of the wrong final answers miss a condition
  ([Taipalus 2020](https://jyx.jyu.fi/bitstreams/c64cad6d-9c84-439e-b2ff-4fb16c545481/download),
  measured, 987 students, 750 self-join queries, SQL).
- Students use the table one time and then cannot make pairs of its rows
  ([Miedema 2021](https://scholarlypublications.universiteitleiden.nl/access/item%3A3250273/view),
  measured, 21 students who thought aloud).

**Candidates.**

- Before the search: no picture for the rename. The product of pilot with itself was a
  grid with the hours as heights, without a word about the diagonal.
- The grid with the same table on both edges. The diagonal is a row with itself. The
  two sides of the diagonal are the same pairs. `p.id <> q.id` clears the diagonal,
  `p.id < q.id` also clears one side. Passes.
- Two copies of the table with lines. "With itself" and "two times" are only lines
  among other lines. Passes for the question "who has the same base".
- One table with lines from row to row. Fails: it hides that there are two uses,
  which is the error.

![The grid with its diagonal, and the same as lines](self-join.svg)

**Evidence.**

- Argument, our own: the grid shows each of the 25 pairs one time, so the two extra
  groups, the diagonal and the second half, are visible as areas.
- Measured, indirect: when a query used one thing two times, a system with a different
  icon for each use scored 10, and a system with numbered copies of the same form
  scored 7.5 ([Badre 1996](https://www.academia.edu/2746961/Interfaces_to_Databases_IDS_3_),
  32 students, the maximum score is not stated). The authors say that most users were
  still confused by the copies, in spite of the numbers. Two complete systems were
  compared.
- Measured, indirect: copies that are marked only with a color were bad. A clear line
  between the copies helped for some questions
  ([Henry 2008](https://www.lri.fr/~anab/publications/Henry-InfoVis2008.pdf), 12
  experts).
- Practice: the Stanford course repairs the result in the same two steps, first
  "not equal", then "less than"
  ([Widom, transcript](https://people.inf.elte.hu/branyi/ab_anyagok_video/Stanford%20Dbclass/05-02-relational-algebra-2.srt),
  part).
- No study was found that tests the grid for a self-join.

**Recommendation.** The grid, as its own part of a scene. Show that the two copies come
out of one table, and keep a visible link between them. The names p and q are not
enough: the two edges must also look different, for example filled cards for p and
outlined cards for q, in the same color. Ask for the number of rows of `p.base = q.base`
first. The answer is 9, and most people will not count the diagonal (this is a guess).

## Idea 8: Composition and equivalent expressions

**Idea.** Operators make a tree. Two different trees are equivalent if they give the
same relation on *every* database.

**Structure.** Objects: trees, relations on the edges. Operation: move an operator to
another place. The same: the result, if the move is allowed.

**Usual errors.**

- Three operators together: 61% correct, one or two: about 81% (Silva 2022, measured,
  one task).
- A wrong expression can look right on the example data. Of 170 wrong answers, 59
  looked right on 1,000 rows. The smallest data that shows the error had 3.5 rows on
  average (Miao 2019, measured, 141 students).
- Some mathematics students decide "equivalent" after one value
  ([Aziza 2026](https://www.igpme.org/pub/RR_PME49/pdf/PME49_RR_206_Aziza_M.pdf),
  measured, 13 students, algebra).

**Candidates.**

- Before the search: the grid two times, with 30 pairs and with 12 pairs, and the same 3
  rows as the result. Fails: it shows the pairs of the join, but not the operators and
  their order, and the order is what changes.
- A tree with the number of rows on each edge. Passes.
- Two formulas below each other. Fails: the structure is not visible.
- Two result tables side by side. Fails alone: it shows that they are the same here. It
  does not show why, and not "on every database".

![Two equivalent trees, and a pair that breaks](equivalence.svg)

**Evidence.**

- Argument, our own: a node is an operator and an edge is a relation. To move a node is
  to rewrite the expression, so the picture has the structure of the idea.
- Practice: the five courses that were opened for this idea use the operator tree
  (Stanford, SDU, Duke, Virginia, CMU). The picture of a select that moves below a join
  is also standard
  ([CMU 15-445](https://15445.courses.cs.cmu.edu/fall2020/notes/14-optimization1.pdf),
  part). This shows only that the picture exists.
- Measured, indirect: a game in which pupils move the parts of an expression gave a
  little more understanding of equivalence, g = 0.16
  ([Chan 2021](https://files.eric.ed.gov/fulltext/ED618090.pdf), 475 pupils, school
  algebra).
- Measured, weak: students who could see a very small database that breaks their query
  scored higher on hard problems (Miao 2019). They chose the tool freely.
- Calculated: a script compared "σ after ⋈" with "σ before ⋈" on 20,000 random pairs of
  small tables. They were equal each time.

**Recommendation.** The tree. σ slides below ⋈, the work goes from 30 pairs to 12, and
the 3 rows at the top do not change. Then the pair that is almost equivalent, with
high = σ hours > 4000 (pilot): Π base (pilot − high), and Π base (pilot) − Π base (high).
On our data both give Lima. Change the hours of Dara from 4400 to 3900: the first gives
Lima and Oslo, the second only Lima. Let the person find such a change.
