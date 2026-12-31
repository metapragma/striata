---
section: Database System Concepts, 7th edition, sections 15.4.1 (pages 701 to 703), 14.8.1 (pages 666 to 668) and 24.2 (pages 1176 to 1181)
scenes: [sort-in-runs, collect-and-merge]
date: 2026-12-31
---

# Sorted runs: how to draw a sort on disk, and an LSM tree

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. The smallest row is at a front | Each row stands at its number, from left to right. A line holds one page or one sorted run | Calculated: the numbers are exact. Argument that it is clear, with one indirect result about positions | **Chosen: the lines over the numbers**. The owner left the choice to the recommendation, and can still change it |
| 2. Collect, then merge | The same lines. The top one is the memory, and each line below is a sorted run on the disk | Calculated and argument | **Chosen: the same lines**. The owner left the choice to the recommendation, and can still change it |

**No study was found that tests a picture of these ideas with learners.** The recommendations are
reasons, not proof.

What the research changed:

- The first picture for the sort was three columns with bright fronts. It shows what the merge does.
  It does not show why the memory loads must be sorted first. With the rows at their numbers, a page
  of the table is wide and a page of a sorted run is narrow, on average, and this is the reason.
- The two ideas can have one picture. In the sort, the lines come from one table. In the LSM tree,
  they come one after the other in time.
- Students who had no course yet were asked how to sort numbers. The second most frequent answer was
  to look for the smallest number. The most frequent one was to make groups by the number of digits.
  The scene starts with the second one, because a person can count what it costs on a disk.
- "Twice as many rows need twice as many passes" is false. The scene must show a second merge pass
  one time, and say when it is needed.
- An LSM tree does not write each row one time only. Each merge writes it again: 2 to 2.5 times on
  average in our small example. But it writes in long pieces. A B+-tree can write a whole page for
  one small row, so an LSM tree often writes fewer bytes, and the scene must not say the opposite.

### Example data

The data is our own. For idea 1: 12 pages with 2 rows on each page, and the numbers 1 to 24.

| Page | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Rows | 5, 13 | 23, 2 | 21, 8 | 11, 14 | 10, 16 | 9, 20 | 24, 12 | 19, 1 | 6, 18 | 17, 3 | 4, 22 | 15, 7 |

The memory has 4 places, and each place holds one page. So one memory load is 4 pages. The three
sorted runs, with a line between two pages:

| Run | Rows |
| --- | --- |
| 1 | 2 5 / 8 11 / 13 14 / 21 23 |
| 2 | 1 9 / 10 12 / 16 19 / 20 24 |
| 3 | 3 4 / 6 7 / 15 17 / 18 22 |

The merge has one page of each run in memory, and one page for the output: 3 + 1 = 4 places. A
script did the merge row by row. The next row was at a front each time.

The page reads for other sizes of the memory. Each pass reads all 12 pages one time:

| Places | Runs, from pass to pass | Page reads |
| --- | --- | --- |
| 3 | 4, 2, 1 | 36 |
| 4 or 5 | 3, 1 | 24 |
| 6 to 11 | 2, 1 | 24 |
| 12 | 1 | 12 |

With 2 places, a merge is not possible: one place is for the output, and one run is left. The simple
way reads all 12 pages for each of the 24 rows: 288 page reads. It is the simplest way, not the best
one without runs. All these numbers are reads. The sort also writes each page of the runs.

For idea 2: the rows come in this order, and the memory is full after 4 rows.

| Load | 1 | 2 | 3 | 4 |
| --- | --- | --- | --- | --- |
| Rows | 14, 3, 20, 9 | 6, 17, 2, 22 | 11, 5, 19, 15 | 8, 23, 1, 12 |

If each load is merged at once with the run on the disk, the disk gets 4 + 8 + 12 + 16 = 40 rows, so
each row is written 2.5 times on average. If each load is first written as a run of its own, it is
12 rows more: 52. The log is not counted. If the 4 runs stay side by side and are merged one time at
the end, the disk gets 16 + 16 = 32 rows, 2 for each row. But until then a search looks at up to 4
runs. The data of idea 2 can change with the storyboard.

## Idea 1: The smallest row is at a front

**Idea.** If each memory load is sorted, the smallest row that is left is always at the front of one
of the sorted runs. So a merge needs only one page of each run in memory.

**Structure.** Without the words of the topic: some lists, each one in order, become one list in
order. Objects: the rows with their numbers, the pages, the lists, a store that holds a small number
of pages. Operations: fill the store and sort what is in it; take the smallest front; bring the next
page of a list. The same: the rows and their numbers, the size of a page and of the store. After each
step, the output has the smallest rows, in order. With M places, one merge takes at most M − 1 lists.

**Usual errors.** No study was found about the sort on a disk. What comes near:

- Measured, indirect: 409 students at three institutions wrote in words how they would sort a list of
  numbers. Of the 118 beginners, 69% described a correct way for the given list. The most
  frequent way was to make groups by the number of digits. The second one was to look for the
  smallest number ([Commonsense computing](https://www.academia.edu/18305398/Commonsense_computing),
  read in part).
  This is a list on paper, so it says nothing about pages.
- Argument: "to know the smallest row, all rows must be in memory". True for a table without order,
  false for sorted runs.
- Argument: "the memory needs one row of each run". It holds one page of each run, because the disk
  gives pages. When the last row of this page is out, the next page must come before the next choice.
- Argument: "twice as many rows need twice as many passes". Calculated: with 1000 places, one merge
  is enough for 999,000 pages.

**Candidates.**

- Before the search: three sorted runs as columns, only the pages at the front are bright, and the
  smallest front goes to the output: `columns.svg`. Three of the four courses that we opened
  describe the merge in this way: input buffers, one for each run, and an output buffer. The text of
  TUM has only a merge of k runs
  ([Stanford](https://web.stanford.edu/class/cs346/2014/External_Sorting.pdf),
  [Berkeley](https://dsf.berkeley.edu/dbcourse/lecs/6Sorting.pdf),
  [Buffalo](https://cse.buffalo.edu/adblab/people/zzhao35/teaching/cse350_spring26/files/15-extsort.pdf),
  [TUM](https://db.in.tum.de/teaching/ss19/moderndbs/external-sort.pdf); practice, only the text of
  the slides). Passes for the question "what does a merge do". It does not answer "why sort the loads
  first". A person must read and compare three numbers at each step.
- Each row stands at its number, from left to right, and a line holds one page or one run:
  `lanes.svg`. Passes.
  - A sort in memory is a motion up and down: the rows keep their numbers and change their pages.
    So the pages get narrow.
  - Pages of one run do not overlap. So they fit on one line, and 12 lines become 3 lines.
  - The next row is the one nearest to the border of the finished rows. All fronts are to the
    right of this border, and the nearest one is next, so nobody must compare numbers.
  - The merge is a motion straight down, and the output is a line without holes.
- The runs as bars on levels, 4 short ones, then 2, then 1. Passes for the question "how many
  passes". It has no rows, so the reason is not in the picture. In the picture with the lines, the
  number of lines falls in the same way, so a second picture is not needed.
- A tree or a heap that finds the smallest front, as in the lecture from Buffalo. Fails: it is a
  better way to compare, and not the idea.
- Rows as bars with a height, as in many animations of a sort. Fails: the height is the number, but
  the place is the place on the disk. So the picture shows the motion of each row, and not which rows
  must be in memory.

Attack on the lines over the numbers:

- The picture knows the order of all rows at the start, and the computer does not. This can hide the
  problem. So only a page in memory is bright, and the scene first reads all pages to find row 1.
- Equal numbers would lie on each other. The example has each number one time. If two fronts are
  equal, any one of them can go first. A sort that must keep the order of equal rows, and an LSM tree,
  need a rule for this.
- A line of a run has holes between its rows. On the disk there are no holes.
- With 2 rows on a page, a page of the table covers only a part of the numbers. Calculated: the
  expected width is (r − 1) / (r + 1) of the line for r random rows: 33% for 2 rows, 98% for 100
  rows. The pages of our example are wider than random pages of 2 rows: 52% on average. A real page
  has many more rows, so there the case is stronger than in the example.
- It works for about 24 rows, not for 100.

**Evidence.**

- Practice, near: the documentation of Snowflake looks at a table with a related measure. It counts
  the parts whose ranges of values overlap. A second number, the depth, says how many overlap on
  average ([Snowflake](https://docs.snowflake.com/en/user-guide/tables-clustering-micropartitions),
  the text, not the figure). We found no source that draws an external sort in this way, so the
  picture may be new.
- Practice, indirect: a list of codes for numbers, from the most exact to the least exact, begins
  with the position on a common scale
  ([slides of Heer](https://homes.cs.washington.edu/~jheer/files/jheer-crowdflower.pdf), which quote
  Cleveland and McGill 1984). Those tests are about sizes, not about an order.
- Measured, no clear result: 24 students saw programs with a sort in four versions, with and without
  sound and pictures. After one week, the test scores had no significant difference. Only the pictures
  were more engaging ([Calvin 2020](https://experiments-in-sorting.github.io/Experiments%20in%20sorting%20-%20Final%20Report.pdf)).
  The groups had 5 to 7 people, so a small effect could not be seen.
- Practice: "merge B-1 runs" with B buffer pages (Stanford, Berkeley), and one page of each run in
  memory (Buffalo). [Algorithmica](https://en.algorithmica.org/hpc/external-memory/sorting/) says
  that two passes are enough with 1 GB of memory and blocks of 1 MB, up to about a terabyte.
- Practice: Buffalo reads more than one page of a run at a time, because the reads of the merge jump
  between the runs. The scene counts pages and not time, so it must not say that the merge reads
  in one piece.
- Calculated: the numbers of the example data above.

**Recommendation.** The lines over the numbers, with the memory as four small places. First the simple
way and its 288 reads, then the three loads, then the question how many pages are needed now, then
the merge, and a smaller memory that needs a second merge. At the end, the person changes the memory
and goes to any row of the merge.

## Idea 2: Collect, then merge

**Idea.** New rows collect in memory, in sorted order. When the memory is full, they go to the disk as
one sorted run in one long write. Later, a merge makes one run out of some runs. So an insert needs
no jump to a page of its own. The price: a search may have to look at each run, and a merge writes old
rows again. A search stops at the first find, and a filter can let it skip runs.

**Structure.** Without the words of the topic: things come in any order, and a store must keep them in
order, but a small write at any place is expensive. So the store keeps some lists, each one in order.
Objects: the new rows, the memory, the sorted runs with an age. Operations: put a row in, write the
memory as a run, merge runs, search. The same: each run is in order, and a run on the disk never
changes. A search goes from the newest run to the oldest one, and the first find counts.

**Usual errors.** No study was found. What comes near, all from texts:

- "A delete makes room at once." A delete is a new entry that hides the old one. "Obsolete data cannot
  be removed instantly" ([Acheron](https://par.nsf.gov/servlets/purl/10503449), practice). LevelDB
  drops the marker only "if there are no higher numbered levels that contain a file whose range
  overlaps the current key"
  ([LevelDB](https://android.googlesource.com/platform/external/leveldb/+/HEAD/doc/impl.md), practice).
- "Writes are almost free." An entry is written again by each merge. One paper quotes up to
  40 times from another paper ([Sarkar 2022](https://arxiv.org/pdf/2202.04522), practice, read in part).
- "It is one tree." It is a set of sorted runs, and a search can need each of them
  ([tutorial 2023](https://par.nsf.gov/servlets/purl/10503448), practice).

**Candidates.**

- Before the search: the levels as sorted rows of numbers, a small one above larger ones, which run
  together like a zip, and a B+-tree beside them. A zip has pairs, and a merge has no pairs: 2 rows of
  one run can follow each other. Fails for the zip. The levels alone are the next candidate.
- The lines over the numbers: `levels.svg`. The memory is the top line, and the runs are below it,
  from the newest to the oldest one. The sketch shows the moment after 14 rows: loads 1 and 2 are
  merged, load 3 is a run alone, and the first 2 rows of load 4 are in the memory. Passes.
  - A new row falls to its number, so the memory is in order at each moment.
  - A search is one upright line. It touches each run one time, from the newest to the oldest one.
  - Two entries with the same number stand one above the other, and the upper one hides the lower one.
    No sketch shows this yet.
  - The pages of a B+-tree are the same line, cut into pages. The 4 rows of one load fall on 4
    different pages.
- The levels as rows of boxes, each row longer than the one above: `triangle.svg`. Acheron draws
  each file as a box, and the length of a box is the size of the file. Passes only for the
  question "how large is each level". It has no numbers, so nobody sees why a run is in order, or
  where a search looks.
- Time to the right, and a bar for the life of each run. Passes only for the question "how often is a
  row written again".

Attack on the lines: the run gets no longer when it gets more rows, only more dense. So the growth of
the levels is a number of rows, and the picture must say it. 24 numbers give 3 small levels at most.

**Evidence.**

- Practice: two tools move files between levels, for users and researchers
  ([Compactionary](https://disc-projects.bu.edu/compactionary/background.html), Acheron). Both were read
  as text, without the figures. Neither page reports a test with learners.
- Practice: "files in other levels have distinct non-overlapping key ranges" (LevelDB). This is a fact
  about ranges of numbers, and an axis of numbers shows it. We did not see the
  figures of the sources, so we do not know if one has such an axis.
- Practice: with leveling each level has one run, with tiering it has more than one (Sarkar 2022).
- Calculated: the rows that are written in the example data above. In the example, each load of 4 rows
  touches 4 different pages, if each page of the B+-tree has two neighbours such as 1 and 2.

**Recommendation.** The same lines as in idea 1. First the pages of a B+-tree with new rows in any
order: the 4 rows of a load need 4 different pages. Then the memory line that fills, the run, and
the merge. Then a search through all runs, and a delete as a marker that hides an older row. At the
end, the person chooses how many runs wait for a merge, and searches a number.

**Check.** A second reader, a program, opened all links again and calculated all numbers again. The
numbers were right. 16 sentences were wrong, too strong or without their condition, and they are
corrected above. The figures of the sources and the page numbers of the book were not checked.
