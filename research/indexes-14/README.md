---
section: Database System Concepts, 7th edition, chapter 14, sections 14.2, 14.3.1 and 14.3.2, pages 625 to 640, and section 14.6.2, pages 662 to 663, and chapter 15, sections 15.2, 15.3.1 and 15.3.2, pages 692 to 693 and 695 to 699
scenes: [crossing-lines, hundred-ways, two-column-index]
date: 2026-12-31
---

# Indexes: how to draw what an index costs

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. When an index is slower | The file between its two indexes, with a line from each entry to its block. Beside each index, the list of the blocks that it reads. Then the time for a large table | Calculated that the list is exact. Practice for the lines, and argument that both together are clear. Measured, indirect, against the lines: crossings make a line hard to follow | **Chosen: the file between two indexes, with the lists**, as recommended. The owner can still change it |
| 2. Why a few pages are enough | A row for each question that halves the keys, first with one question on a page. Then the questions come together in three pages, and each page becomes one strip that is cut into 100 parts | Calculated that the number of the questions stays and the number of the pages falls. Measured, indirect, for the strips, for the falling numbers and for a guess first. For the zoom, the result is mixed. Argument for the twenty questions | **Chosen: the twenty questions, and then strip under strip**, as recommended. The owner can still change it |
| 3. One piece or many | A week as the table, and below it the index as one line. The rows fall from the table into the line. The wanted rows are one box in the week, and one or more pieces in the line | Calculated that the pieces and the rule are exact. Measured, indirect, for the question: in a web quiz with volunteers, two questions about the order of the columns had answers a little better than a guess, or worse. Argument that the pieces are easy to count | **Chosen: the week and the line**, as recommended. The owner can still change it |

**No study was found that tests a picture of an index with learners.** Also no study was found that
tests a picture of the height of a B+-tree. The recommendations are reasons, not proof.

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
- A B+-tree does not save questions. In a full tree with 990,000 keys, a search asks 13 to 21 questions,
  about 19 on average, and halving a sorted list of a million keys asks 20 at most. Only the number of the
  pages is smaller. So the scene shows the same questions two times, and only the pages change.
- "A million, ten thousand, one hundred, one" is not a tree with four levels. Three levels with 100 ways
  hold at most 990,000 keys, because a page of the last level has 99. So the film starts with 990,000 keys
  and 3 pages. A million keys always need 4, with full pages and with pages that are half full.
- "An index on two columns does not help the second column alone" is too strong. Some databases jump from
  piece to piece, and this is fast if the jumps leave out most of the index. So the scene counts the
  pieces, and it never says "no help".
- The other order of the columns does not repair each question. In the table of the scene, 150 questions
  ask for more than one day and more than one hour, and 126 of them are many pieces in both orders. So the
  scene shows such a question in both.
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

## Idea 2: Why a few pages are enough

**Idea.** A full page divides the keys that are left by a hundred, and not by two. So three pages lead to
one key in 990,000, and four pages to one in a million.

The question of the scene: "How does a database find one key in a million so fast?" The answer: one page
has many signs and answers about seven questions, so three or four pages answer all twenty questions, and
only a new page is slow.

**Structure.** Without the words of the topic: a long list in order, and a way to one element. Each step
cuts what is left into equal parts and keeps one of them. Objects: the list, the parts, the signs between
the parts, the pages. Operations: ask a question, keep a part, put questions together on one page. The
same: the questions. What changes: how many pages they need.

**The tree of the film** (calculated, from us). A page has at most 99 signs, so 100 ways, and a page of
the last level has at most 99 keys.

| Keys | Pages on each level | Keys that are left | Pages for one key |
| --- | --- | --- | --- |
| 990,000 | 1, 100, 10,000 | 990,000, then 9,900, then 99, then 1 | 3 |
| 1,000,000 | 1, 2, 102, 10,102 | 1,000,000, then 500,000, then about 9,800, then 99, then 1 | 4 |
| 99,000,000 | 1, 100, 10,000, 1,000,000 | 99,000,000, then 990,000, then 9,900, then 99, then 1 | 4 |
| 990,000 with one sign on a page | not in the scene | a half after each page | 20 for the key of the film |

The last row is not a B+-tree, but a search tree with one key on each page. It needs 20 pages at most. A
B+-tree with one sign and one key on a page would need 21. A search stops when it asks for the key itself,
so some keys need fewer questions. For this reason the person cannot choose "one sign" in the last step.

With 100 ways, 4 levels hold at most 99,000,000 keys, and 5 levels need at least 12,500,000. So a million
keys never need 5. Of the 1,010,101 pages of the largest tree, 10,101 are above the last level, which is
1%. The time is 4.1 ms for each page, as in [the research about the disk](../disk-12.3/README.md). The
keys of the scene are spread equally over the pages. In a real tree, a page can be half full. Then 990,000
keys can need 4 pages, and the scene says so.

**Usual errors.**

- People guess too much for a logarithm. 178 adults estimated the values of seven functions, and the
  logarithm was the least exact of them. For most of the answers, a straight line was the best of the
  compared curves ([Marupudi, Bye and Varma
  2024](https://escholarship.org/content/qt3ww645qn/qt3ww645qn.pdf), measured, indirect, parts read:
  numbers and no trees).
- "The tree asks fewer questions than halving." It does not, see above. No study of this error was found
  (argument, from us).
- "A page has three or four ways, and the tree is high." This is what the usual figure shows. With 4 ways,
  a million keys need 11 levels or more (calculated, from us). That the figure causes the error is an
  argument.
- "A million" has no size for many people. About half of the adults in one study placed large numbers on a
  line in proportion. Nearly all others put one million about halfway between one thousand and one billion
  ([Landy, Silbert and Goldin 2013](https://eric.ed.gov/?id=EJ1014519), measured, abstract only, the
  number of the people is not known to us).

**Candidates.**

- Strip under strip: all keys in order are one strip, and a page cuts it into 100 parts. The part with the
  key opens to the full width, and it is the strip of the next page. Beside each strip is the number of
  the keys that are left. Passes for "how fast does the rest get small". The full number of ways fits on
  the screen. No opened source draws a B+-tree so. Limits: a part has no room for a name, and the strips
  have the same width, so the numbers must say how much smaller the rest is.
- Twenty questions in three pages: one row for each question. First each row lies on its own page, and
  then 6 or 7 rows lie on one page. Passes for "why is it fast, if it does not ask less". It is the only
  candidate that shows that the questions stay. It is new. Limits: 20 rows are thin. And after 7 rows, the
  part that is left opens to the full width again. Without a mark, this looks like a new start, so the
  scene draws how the part opens, and says it.
- Signs over signs, from the last level up, as in [these
  slides](https://courses.cs.duke.edu/fall22/compsci316d/Lectures/07b-index.pdf) (practice, only the text
  read). Passes for "where do the levels come from" and "why can the upper pages be in memory". Fails for
  the way of one search: at true length, the top is 0.1 pixel wide.
- The tree of boxes with 3 to 7 ways, as in [this tool](https://vkiou.github.io/BPlusTree) (practice).
  Fails: 100 ways cannot be drawn, and few ways show the opposite of the idea. It stays good for the split
  of a page.
- A mark that falls from level to level, with counters and a chart, as in [this
  page](https://vgrippa.github.io/myflames/teach/index/btree.html) (practice, read by a tool). Passes for
  "how many pages for my table". Fails for "why so few".
- A curve of the height with a logarithmic axis. Fails: the axis needs the knowledge that is missing. In a
  test with 2,000 people, 41% answered a basic question correctly with a logarithmic axis, and 84% with a
  linear one ([Romano and others
  2020](https://blogs.lse.ac.uk/covid19/2020/05/19/the-public-doesnt-understand-logarithmic-graphs-often-used-to-portray-covid-19),
  measured, indirect: deaths over time, general public).
- One line in true proportion, without a zoom. Fails after two pages: on 1,000 pixels, the rest is 10
  pixels wide and then 0.1.
- A flight from page to page in 3D. Fails: only one level is visible at a time, so nobody sees the number
  of the levels.
- Two digits of the place for each page, as in a postal code. Fails: it is true only for full pages.

![Strip under strip: one page for each strip, and the part with the key opens to the next page](strip-under-strip.svg)

![The same twenty questions: each on its own page, and in three pages](twenty-questions.svg)

2D is enough. A third axis could only carry the level, and the strips show it already.

**Evidence.**

- Calculated, from us: the tables above. The unit test of the scene builds small trees with all of their
  keys and compares the way to a random key.
- Measured, indirect, for the zoom: students drew ten time lines, each inside the next one. One month
  later they made fewer very large errors than a group with the usual lesson. Their exact answers were a
  little better on one question (37% against 30%), and not better on two others ([Resnick and others
  2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5357664/), 107 students, parts read, about the age of the
  earth). The two groups had different teachers. So the scene does not claim that the zoom makes a million
  exact.
- Measured, indirect, for a guess first: in the same paper, students who first chose one of four places
  and then saw the right one were more exact than an earlier class (74 and 80 students against 75).
  Students who only saw the finished picture were not. On 12 other questions there was no difference. The
  classes were from different semesters, so the groups were not random. The scene asks for the number of
  the pages before it shows them.
- Measured, indirect, for the numbers beside the strips: people judge a falling row of numbers better than
  a growing one ([Timmers and Wagenaar
  1977](https://research.tue.nl/en/publications/inverse-statistics-and-misperception-of-exponential-growth/),
  abstract only, the number of the people is not known to us). So the numbers beside the strips are the
  keys that are left. Only two captions say how many keys a tree can hold.
- Measured, indirect, for a strip below a strip: 12 people used this form on long line graphs. They found
  a repeated pattern more exactly than with one overview and one detail, but not clearly faster. When they
  compared marked parts, they were faster, and nearly all answers were right with both forms ([Javed and
  Elmqvist](https://cs.au.dk/~elm/pdf/stackzoom-journal.pdf), parts read, a test of the authors' own
  tool).
- Measured, indirect, against a search by the person: 19 people looked for one of 512 pages in a menu. Two
  levels were faster than three. The menu with 32 entries on its first page took 46 s, and the one with 16
  took 36 s, but this difference was not significant ([Larson and Czerwinski
  1998](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/12/chi98_webdesign.pdf), parts
  read). That a person needs time to read 100 entries, and a database needs nearly none, is an argument
  from us. So the person never searches in a page by eye.
- Rules from `references/learning-rules.md`: ask for a guess before the answer, and show two cases side by
  side.

**Recommendation.** The twenty questions, and then strip under strip. The first picture says why it is
fast: the same questions, on fewer pages. The second one says how: each page leaves one part of a hundred.
The rows of a page fall together into its strip, so the first picture becomes the second one before the
eyes of the person. Order: one question; one sign on each page, 20 pages; the question "how many pages if
a page has 99 signs?"; three pages; the strips; a million keys, with a new page on top that has 2 parts;
99 million keys, with four full levels; the pages that are already in memory; and then the person changes
the signs on a page and the number of the keys.

**Check.** Four programs that did not write this file or the scene read them: one calculated all numbers
again, one opened the sources again, one watched the scene without any plan, and one read the code. The
book itself was not open for this check. The points that they found are corrected.

## Idea 3: One piece or many

**Idea.** A B-tree index on two columns has its rows in one line: first in the order of the one column,
and for equal values in the order of the other one. One value of the first column with a range of the
second one is one piece of this line. A range of the first column is, in general, one piece for each of
its values.

The question of the scene: "Which questions does an index on two columns answer fast?" The answer: those
whose rows are one piece of the index. So the column with one value comes first, and the column with a
range comes after it.

**Structure.** Without the words of the topic: a set of pairs, and a line through all of them. Objects:
the pairs, the line, a set of wanted pairs, the pieces of the line in this set. Operations: put the pairs
in a line, choose a set with two ranges, count the pieces, exchange the two parts of each pair. The same:
the pairs and the wanted set. What changes: the line, and so the number of the pieces.

**The table of the film** (calculated, from us). Five days with six hours each, so 30 rows, and each pair
is there one time.

| Question | Rows | Pieces, day first | Pieces, hour first |
| --- | --- | --- | --- |
| Tuesday at 10, 11 and 12 | 3 | 1 | 3 |
| All of Tuesday | 6 | 1 | 6 |
| Each day at 10 | 5 | 5 | 1 |
| Tuesday and Wednesday at 10, 11 and 12 | 6 | 2 | 3 |

The last question has another number in each order, and this is on purpose: with three days and three
hours, both orders give 3, and it looks as if the order had no effect.

This table has 315 questions with neighbouring days and neighbouring hours, if one value is also a range.
With the day first, 115 of them are one piece. With the hour first, 105 are. In 150 questions, both ranges
have more than one value, and 126 of these are many pieces in both orders. So an exchange of the columns
helps only some questions.

To jump from piece to piece is not the only way. A database can also use only the range of the first
column as the limit ([PostgreSQL 18](https://www.postgresql.org/docs/18/indexes-multicolumn.html),
practice). For Tuesday and Wednesday at 10, 11 and 12, it then reads all 12 rows of the two days in the
index. The scene says this, and it says that it counts only the work in the index.

The rule is "at most one piece for each value of the first column". If the second range has all values,
the pieces join, and it is one piece again. If pairs are missing, pieces can join too. The unit test
checks the rule with random tables that have missing and double pairs.

**Usual errors.**

- "An index on (A, B) is enough for B alone." That people think so is our reading (argument).
  A web quiz showed an index on (a, b), one question for a and b, and one for b alone, and asked if a
  large improvement is possible. The answers were only 12.5 points better than a guess between two answers
  ([Winand 2014](https://use-the-index-luke.com/blog/2014-02/results-three-minutes-sql-performance-quiz),
  measured, parts read). People completed the quiz more than 28,000 times. They chose to take part, one
  person can count more than once, and the source does not give the number for this question alone.
- "The range can come first." The same quiz showed users of PostgreSQL an index with a range on its first
  column and one value for its second column. Fewer than half saw that a large improvement was possible
  (measured, the exact number is only in an image). The author himself calls the word "major" in the
  answers a problem, because his other order was only 70% faster. That people think the order has no
  effect is our reading (argument).
- "The index is no help at all for B alone." This is too strong. A database can jump from piece to piece.
  [PostgreSQL 18](https://www.postgresql.org/docs/18/indexes-multicolumn.html) does this if the first
  column has so few values that the jumps leave out most of the index (practice). On 20 million rows with
  2,000 values, one test took 15.6 ms with these jumps. In the version before, it took 492 ms with the
  index and 480 ms without it, so there the index was no help. A question for the first column took 3.8
  ms, so the jumps are still 4 times slower ([Wilson
  2026](https://huonw.github.io/blog/2026/03/multi-column-index), practice: a test of one machine with a
  warm memory, not of people). So the scene counts pieces and never says "no help".
- "Many pieces are always slow." The number of the pieces alone does not decide. In the test above, each
  value had about 10,000 rows, and 2,000 jumps were 30 times faster than the whole table. If each jump
  goes over only a few rows, the manual of PostgreSQL says that the planner mostly reads the whole table
  (practice). So the scene says that the table "can" be faster, and it names the condition.
- "The column that leaves the fewest rows must come first." An expert calls this a
  [myth](https://use-the-index-luke.com/sql/myth-directory/most-selective-first), with one exception: two
  ranges that do not depend on each other. His
  [rule](https://use-the-index-luke.com/sql/where-clause/searching-for-ranges/greater-less-between-tuning-sql-access-filter-predicates)
  is: first the columns with one value, then the ranges (argument).

**Candidates.**

- Before the search: one sorted list with the two columns. The wanted rows get bright, as one piece or as
  many strips. Passes for "why is B alone many pieces", and it is the lower half of the recommended
  picture. Alone, it does not show why the wanted rows belong together. The text of [these
  slides](https://15445.courses.cs.cmu.edu/spring2024/slides/08-trees.pdf) has the pairs in one sorted
  row, with a second row above it (practice, only the text read, so we did not see the figure).
- A week above, and the index as one line below: the table is a calendar, with the days side by side and
  the hours below each other. Each row of the table has a copy that falls into the line of the index. The
  wanted rows are always one bright box in the calendar. In the line, bright neighbours become one piece.
  For the other order, the copies go back and fall in another way. Passes: the set stays, only the line
  changes, and the pieces are things that a person can count. New in this form. Limits: about 30 rows, and
  each pair is there one time.
- The plane with the path of the index: the same calendar, and a thin line goes through all rows in the
  order of the index. The pieces are the parts of the path in the bright box. Passes, and it is the
  shortest way to show that the set stays. Limits: two rows side by side look like neighbours, which is
  the usual error itself. And the way from one day to the next also goes through the bright box, so a
  person counts 9 parts in the sketch and not 5. The text of one slide has two axes and the words "B+ tree
  order", so it seems to draw the plane like this ([Cornell
  2007](https://cs.cornell.edu/courses/cs432/2007fa/slides/20071128_spatial.pdf), practice, only the text
  read, so we did not see the figure).
- A tree with the part that is read, for both orders, as in [this
  reference](https://use-the-index-luke.com/sql/where-clause/searching-for-ranges/greater-less-between-tuning-sql-access-filter-predicates)
  (practice). Passes for "how much is read". Fails here: the tree looks like the cause, but the order of
  the last level is the cause.
- The telephone book, first the last name and then the first name. Passes as one sentence. Fails as the
  picture: nobody has a book in the other order.
- A table of rules: used, partly used, not used. Fails: the order and the pieces are not visible, and
  "used" is not yes or no.
- The two orders side by side with a line between equal rows. Fails: all 30 rows give 150 crossings.
- Two upright axes, one for each column, and a line for each row. Fails: the order of the index is not in
  it, and the exchange looks like no change.

![Each day at 10, in the two orders of the index](week-and-line.svg)

![The path of the index through the table, in its two orders](plane-with-path.svg)

2D is enough. The table needs two directions, one for each column, and the index needs one.

**Evidence.**

- Calculated, from us: the tables above. Also 200,000 random tables with missing and repeated pairs never
  had more pieces than values of the first column in the range.
- Measured, indirect, for the choice of the questions: the two results of the quiz above. So the scene
  shows the question for the second column alone, and asks for the number of its pieces before it shows
  them.
- Calculated, from the source, for the pieces as the cost: work on lines through a plane counts the same
  thing, groups of neighbours, as a measure of the separate reads from a disk ([Moon and others
  2001](https://aiichironakano.github.io/cs653/Moon-HilbertCurve-TKDE01.pdf), parts read). This is exact
  if each point has its own block. A page of an index has many rows, so there the number of the pieces is
  only the most jumps that can be necessary.
- Argument, from us: a piece is one box with one jump, so a person can count it. No study was found that
  tests this picture, or any picture of an index on two columns, with learners.
- Rules from `references/learning-rules.md`: ask for a guess before the answer. The set that the question
  asks about must be visible as one object, and here it is one box in the week. The rule "show two cases
  side by side" speaks against this picture: it shows the two orders one after the other, because there is
  no room for two lines. So the scene says the number of the first order again before the change, and the
  same rows stay bright.

**Recommendation.** A week above, and the index as one line below. It has the good part of the plane,
because the wanted rows are one box that never changes. And it has the good part of the list, because a
piece is one box with one jump. The fall from the table to the line shows where the pieces come from.
Order: the rows fall into the line; one day with three hours, 1 piece, and the whole day, also 1 piece;
the question "how many pieces for each day at 10?"; 5 pieces, and with 365 days the whole table can be
faster; two days with three hours, 2 pieces, or one jump and all rows of the two days; the other order
with the same bright rows, now 1 piece for each day at 10; the rule; the one day in this order, 3 pieces;
the two days in this order, also 3 pieces; and then the person asks for days and hours and exchanges the
columns.

The colors: a row is coral in the table and in the index, a jump is celadon as on the disk, and only the
number of the pieces is cream.

**Check.** Four programs that did not write this file or the scene read them: one calculated all numbers
again, one opened the sources again, one watched the scene without any plan, and one read the code. The
book itself was not open for this check. The points that they found are corrected.
