---
section: Database System Concepts, 7th edition, chapter 14, sections 14.2 and 14.3.2, pages 625 to 633 and 640, and chapter 15, sections 15.2, 15.3.1 and 15.3.2, pages 692 to 693 and 695 to 699
scenes: [crossing-lines]
date: 2026-12-31
---

# Indexes: how to draw what an index costs

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. When an index is slower | The file between its two indexes, with a line from each entry to its block. Beside each index, the list of the blocks that it reads. Then the time for a large table | Calculated that the list is exact. Practice for the lines, and argument that both together are clear. Measured, indirect, against the lines: crossings make a line hard to follow | **Chosen: the file between two indexes, with the lists**, as recommended. The owner can still change it |

**No study was found that tests a picture of an index with learners.** The recommendation is a
reason, not proof.

What the research changed:

- The number of crossing lines is not the cost. A file in the opposite order has the most crossings,
  and it needs no extra block. The cost is how often the next line ends in another block. So the
  scene counts blocks, never crossings, and at the end the person can turn the file backwards.
- "Slower when many rows match" is not exact enough. For a file with 10,000 blocks on the disk of the
  scene about disks, the index loses from 245 of 1,000,000 rows on. In a poll among readers of an
  expert blog, most people did not find the right range for a question like this. So the scene asks
  for this number.
- A small memory is not necessary for the problem. With memory for all blocks, 1% of the rows still
  takes 26 s in place of 41 s, and the whole file takes 1 s.
- To sort the places first repairs the bad case, but only if the disk reads on over small gaps. With a
  jump for each gap, 1% of the rows takes 9.9 s. With the faster way for each gap, it takes 1.0 s, as
  the whole file. The first version of the scene had the 9.9 s, and the check of the facts found it.
- "A database skips the index" is not always true. In our test, PostgreSQL 16 with its normal values
  took the index with sorted places for 1% of the rows. With the prices of this disk, it read the
  whole table. So the scene says only that a database compares the ways.
- Milliseconds in a small file are false. With 4 blocks, the index loses from the second jump on. So
  the small file counts blocks, and only the large table has a time.

### Example data

The data is our own: 12 people in 4 blocks of 3. The file has the order of the ids.

| Block | Rows |
| --- | --- |
| 1 | 1 Eli, 2 Ida, 3 Cal |
| 2 | 4 Kim, 5 Ada, 6 Hana |
| 3 | 7 Bo, 8 Lena, 9 Finn |
| 4 | 10 Jon, 11 Dara, 12 Gus |

Both questions want six rows. The memory keeps one block.

| Question | File by id | File by name | File by name, backwards |
| --- | --- | --- | --- |
| ids 4 to 9 | blocks 2 3, so 2 | blocks 4 1 3 1 4 2, so 6 | blocks 1 4 2 4 1 3, so 6 |
| names Bo to Gus | blocks 3 1 4 1 3 4, so 6 | blocks 1 2 3, so 3 | blocks 4 3 2, so 3 |
| names Bo to Gus, places sorted first | blocks 1 3 4, so 3 | blocks 1 2 3, so 3 | blocks 2 3 4, so 3 |
| the whole file | 4 | 4 | 4 |

The large table has 1,000,000 rows, 100 in a block, so 10,000 blocks. A jump takes 4 ms and a block
0.1 ms, as in [the research about the disk](../disk-12.3/README.md). The rows of the question are at
random places. The reads of the index itself are not counted: they make the index a little slower.

| Way to read | 245 rows | 10,000 rows (1%) |
| --- | --- | --- |
| the whole file: 1 jump, 10,000 blocks | 1,004 ms | 1,004 ms |
| by the index: a jump and a block for each row | 1,004.5 ms | 41 s |
| by the index, with memory for all blocks: 6,340 jumps and blocks | not in the scene | 26 s |
| places sorted first, a jump for each gap: 2,321 jumps, 6,340 blocks | not in the scene | 9.9 s, not in the scene |
| places sorted first, the faster way for each gap: 1 jump, 9,999 blocks | not in the scene | 1.0 s |

The limit follows the number of the blocks, and not the number of the rows: it is about the blocks
divided by 41. For 1,000 blocks it is 26 rows, and for 100,000 blocks it is 2,441 rows. On the SSD of
the scene about disks, with one request at a time, it is 1,001 rows for our file.

## Idea 1: When an index is slower

**Idea.** An index is slower than the whole table when the file has another order than the index, and
the rows of the question lie in many different places.

The question of the scene: "When is an index slower than reading the whole table?" The answer: when
the file has another order than the index, nearly each row costs a jump to another block. In our
file of 10,000 blocks on a disk, a few hundred such rows cost more time than all blocks in a row.

**Structure.** Without the words of the topic: one set in two orders. In one of the orders, the
elements lie in boxes. A walk goes through the other order, and it pays each time it goes to another
box. Objects: the elements, the two orders, the boxes, the walk. Operations: choose a part of the
walk, sort this part by box, change the order in the boxes. The same: the elements that the walk
brings.

**Usual errors.**

- Most people do not know where the index loses. In a poll on a blog about SQL Server, only 28% chose
  the right range for a table with 20 rows on a page, and only 22% for a table with 100 rows on a page.
  In these two, the right range was the first answer or shared the first place. For a table with 2 rows
  on a page, it was not the most frequent answer
  ([Tripp](https://www.sqlskills.com/blogs/kimberly/?p=533), measured, parts read, volunteers; the number
  of people is not known to us, and the right answers are a rule of the author).
- One more condition cannot make a query much slower. In a quiz, a filter was added to a query. The
  result became smaller, but now each candidate row had to come from the table. Only 38.8% saw that the
  query becomes much slower. About 25% said "about the same", about 25% "it depends on the data", and
  10.9% "much faster"
  ([Winand 2014](https://use-the-index-luke.com/blog/2014-02/results-three-minutes-sql-performance-quiz),
  measured, parts read, volunteers; one person can count more than once, and users of PostgreSQL got
  another question, so the number of answers is not known to us).
- One fixed percentage is a law. One author shows a server that still takes the index above the limit
  that this rule gives
  ([Ozar 2020](https://www.brentozar.com/archive/2020/05/no-you-cant-calculate-the-tipping-point-with-simple-percentages/),
  argument, whole text).

**Candidates.**

- Before the search: the sorted entries above, the blocks of the file below, a line for each entry. A
  counter goes up with each block. Passes for the question "why does one block come two times".
- Lines from an index to the file, the usual picture, as in [these
  slides](https://15445.courses.cs.cmu.edu/fall2022/slides/10-sorting.pdf) (practice, only the text
  read). Passes for "does the file have the order of the index". Fails for the cost. For our 12 rows
  (calculated):

  | Order of the file against the index | Crossings | Blocks for all 12 rows |
  | --- | --- | --- |
  | the same | 0 | 4 |
  | opposite inside each block | 12 | 4 |
  | opposite | 66, the most that are possible | 4 |
  | three neighbours exchanged at the edges of the blocks | 3 | 10 |
  | our names against our ids | 31 | 12 |

- The file between its two indexes, with the lists. The lines show the order. Beside each index, the
  list has one piece for each block that comes, and pieces of the same block that follow each other
  are one piece. So the length of the list is the cost. To sort the places, the entries move, and
  their lines do not cross any more. Passes. It is new: no opened source draws the two indexes and
  the lists together. Limits: about 12 rows. With more crossing lines from one index, a person
  cannot follow a single line (argument, from us). The crossings still look like the cost, so the
  caption and the large number speak only about blocks.
- The place in the index to the right, the block of the file down, one mark for each row. The same
  order gives stairs, and another order gives a cloud. Passes. It is new: no opened source draws an
  index so. In one test, people could tell apart two times as many levels of a relation with points as
  with lines ([Li and others 2010](https://www.sci.utah.edu/~kpotter/Library/Papers/li:2010:JCSP/index.html),
  measured, 25 people, abstract only, not about indexes). Weakness: a person must first learn that a row of the
  picture is a block, and that an empty place in it is not an empty place in the file.
- Three lists of block numbers without lines: by the index, sorted, and the whole file. Passes for
  "which blocks come, how often, in which order". Fails for "why": the two orders are not visible. The
  recommended picture has these lists beside the indexes.
- Two curves: the part of the rows to the right, the time up. Passes only for "when does the index
  lose". With our numbers the curves meet at 0.0245% of the rows. This is in the first pixel of the
  picture, and the cause is not visible. The scene uses two bars in place of the curves.
- A histogram with a band from 25% to 33% of the number of the pages, as in
  [this tool](https://sqlperformance.com/2020/05/t-sql-queries/visualizing-the-tipping-point-with-plan-explorer)
  (practice). Fails: it shows a rule and not the cause.

![The file between its two indexes, with the list of the blocks that each question reads](file-between-two-indexes.svg)

![The place in the index to the right, and the block in the file down](index-against-file.svg)

2D is enough. A third axis would carry no information.

**Evidence.**

- Calculated, from us: the length of the list is the number of the blocks that come. The unit test of
  the scene takes random ranges in each order of the file, reads them one more time as a person with
  one block on the table, and compares the results.
- Calculated, from us: a new order of the file moves the crossings from one index to the other. Both
  indexes together never have fewer crossings than the two indexes have against each other, which are
  31 for our data. This is the triangle inequality for the number of exchanged pairs. So one file can
  follow only one order.
- Practice: lines from the entries to the rows are the usual picture of a clustering and a secondary
  index, see "Candidates". This shows that it exists, not that it works.
- Argument, from us: the two orders, the cause and the cost each have their own mark, so the person can
  see one of them change while the others stay.
- Measured, indirect, against the lines: crossings make a drawing harder to read. 55 students answered
  questions about ways and connections in one graph, and the crossings had the strongest effect of five
  properties ([Purchase 1997](https://link.springer.com/content/pdf/10.1007/3-540-63938-1_67.pdf),
  parts read). So only the lines of the question are bright, and they come one after the other.
- Measured, indirect: to find a way, 16 people needed a median of about 29 s with crossings at small
  angles, about 15 s with crossings near 90 degrees, and about 7 s without crossings
  ([Huang](https://arxiv.org/pdf/0810.4431), parts read, few drawings). A wider space between the index
  and the file makes the angles smaller. So the space is not wider than the picture needs.
- Practice: the same 300 rows were in 3 blocks of a table in order and in 300 blocks of a shuffled table
  ([Column correlation explained](https://cybertec-postgresql.com/en/column-correlation-explained), whole
  text; the way with sorted places was turned off). This is a test of a machine, not of people.
- Practice, against "sorted places repair it": in one test with an empty cache, the sorted places were
  slower than the whole file at 1% of the rows, 1.27 s against 255 ms. From 2% to 10% they were faster.
  The author does not know the cause for sure
  ([HackerNoon](https://hackernoon.com/postgres-not-using-your-index-its-counting-pages-not-rows), whole
  text, one small machine).
- Rules from `references/learning-rules.md`: ask for a guess before the answer, and show two cases
  side by side.

**Recommendation.** The file between its two indexes, with the lists. The person sees the two orders,
the cause, and the cost at the same time, and each has its own mark: the lines, the blocks, and the
list. Order: the index in the order of the file, with six ids; the index by name, with six names, and
the question "how many blocks does it read?"; the same block again; the places sorted first; a million
rows, with the question "when is the index slower?"; the file in the other order, which makes the other
index slow; and then the person
asks an index and changes the order of the file.

**Check.** Three programs that did not write this file or the scene read them: one opened the sources
again, one compared the scene with the slides of the authors of the book, and one watched the scene
without any plan. The book itself was not open for this check. The points that they found are corrected.
