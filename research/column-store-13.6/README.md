---
section: Database System Concepts, 7th edition, section 13.6, pages 611 to 615. Operating Systems, Three Easy Pieces, version 1.10, sections 55.2 to 55.4, pages 729 to 738 of the PDF
scenes: [rows-or-columns]
date: 2026-12-31
---

# Column storage: how to draw the two cuts of a table

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. The cut decides which question is cheap | The table is one sheet. A strip of the sheet is one block. The sheet is cut across or down, and a question colors its cells | Calculated: the numbers in the picture are exact. Argument that it is clear: no test with learners was found | **Chosen: the sheet with two cuts**. The owner left the choice to the recommendation, and can still change it |

**No study was found that tests a picture of this idea with learners.** The recommendation is a
reason, not proof.

What the research changed:

- The first picture was already a table with two kinds of strips. The sources describe a horizontal
  and a vertical cut in words, and a course describes the same small table stored in both ways. In
  our picture, both are strips of the same sheet, so the person sees that only the cut changes.
- The question and the block are both shapes on the sheet. So the count of the cells that come for
  nothing can be seen, not only read.
- "Column storage is faster" is a false result of this scene. So the scene also shows one whole
  row, and a question that needs all columns.
- The access rights of the operating systems book have the same two directions. One step of the
  scene is enough for them.

### Example data

The data is our own: 12 sales with 6 columns. All cells have the same size, and a block has room
for 12 cells. So a block has 2 sales if the sheet is cut across, and one column if it is cut down.
Both cuts give 6 blocks. At the start of each question, no block is in memory.

| Sale | day | shop | item | size | count | price |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Mon | Rome | tea | S | 2 | 4 |
| 2 | Mon | Oslo | milk | L | 1 | 2 |
| 3 | Mon | Rome | bread | M | 3 | 3 |
| 4 | Tue | Oslo | tea | S | 1 | 4 |
| 5 | Tue | Rome | rice | L | 2 | 5 |
| 6 | Tue | Rome | milk | S | 1 | 2 |
| 7 | Tue | Oslo | tea | M | 4 | 4 |
| 8 | Wed | Oslo | bread | M | 1 | 3 |
| 9 | Wed | Rome | rice | S | 2 | 5 |
| 10 | Thu | Oslo | tea | L | 1 | 4 |
| 11 | Thu | Rome | milk | L | 3 | 2 |
| 12 | Thu | Oslo | rice | M | 1 | 5 |

The blocks that each question reads, and the cells that come with them for nothing:

| Question | Cells | Cut across | For nothing | Cut down | For nothing |
| --- | --- | --- | --- | --- | --- |
| the sum of all prices | 12 | 6 blocks | 60 | 1 block | 0 |
| the sum of the prices for each day (day and price) | 24 | 6 blocks | 48 | 2 blocks | 0 |
| all columns of all sales | 72 | 6 blocks | 0 | 6 blocks | 0 |
| all of sale 7 | 6 | 1 block | 6 | 6 blocks | 66 |
| the price of sale 7 | 1 | 1 block | 11 | 1 block | 11 |

The sales are in the order of the days. So the column of the days has 4 groups of equal neighbours:
3 times Mon, 4 times Tue, 2 times Wed, 3 times Thu. The column of the shops has 10 groups. If the
sheet is read row after row, its 72 cells have 70 groups. The two pairs are chance: a count next to
an equal price.

## Idea 1: The cut decides which question is cheap

**Idea.** A disk gives whole blocks. If each block has some rows, a question about one column reads
all blocks. If each block has values of one column, this question reads only the blocks of this
column, but one whole row needs a block of each column.

**Structure.** Without the words of the topic: a grid of cells is put into boxes of the same size,
and a question is a set of cells. The price is the number of boxes that the set touches. Objects:
the cells, the boxes, the question. Operations: cut the grid in the other direction, ask for a row,
ask for a column, ask for more columns. The same: the cells, their values, the size of a box, and
the number of boxes. Value number 7 of each column belongs to row 7.

**Usual errors.**

- "Column storage is simply faster." It is a good fit for few columns of many rows. For one whole
  row it reads 6 blocks, and the other cut reads 1 (calculated). No measurement of this error was
  found.
- "The table is turned, so the rows are columns now." The sheet does not turn. Each cell keeps its
  place, and only the cut changes.
- "The values of a row lose each other." The place of a value joins them.
- "The database reads only the cells that it needs." It reads blocks.

**Candidates.**

- **Before the search: one sheet with two cuts.** The table is a grid, and the strips between the
  cuts are the blocks. A question colors its cells, and each block with such a cell must be read.
  The other cells of this block come for nothing. What breaks: the sheet does not show where the
  blocks are on the disk, so the price of a jump is not in the picture. In a large table, the
  blocks of one whole row are at 6 places, and a disk also pays for the jumps. The sheet is small,
  so a person can think that both cuts are equally good in practice. With 1,200,000 sales and 1,200
  cells for each block, the sum reads 6,000 blocks or 1,000, and one sale reads 1 block or 6. The
  factor is 6 both times, but the difference is 5,000 blocks or 5 (calculated). Sketches:
  [sheet-column.svg](sheet-column.svg) and [sheet-row.svg](sheet-row.svg). Passes.
- **The disk as a line, with the cells in one of two orders.** It is true for the disk: the blocks
  are neighbours on a line. What breaks: in the line for "row after row", the prices are 12 marks
  at the same distance, and nobody can see that they are one column. The question is not one thing
  any more. Sketch: [disk-line.svg](disk-line.svg). Passes for the question "Where on the disk are
  the cells?".
- **Pages with their slots and their heads.** Many courses draw it so. What breaks: the picture is
  about the parts of a page. Fails: the question has no shape in it, so the count of the blocks
  must be told.
- **Two bars: how much each cut reads.** Fails: it is the result without its reason.
- **A block of cells in space, which turns by 90 degrees.** Fails: it shows the usual error, that
  the table is turned. The third axis has no information.

**Evidence.**

- Calculated: with the same size for all cells and 6 columns, a question about all sales reads all
  6 blocks of the cut across, and as many blocks of the cut down as it needs columns. A question
  about one sale reads 1 block of the cut across, and one block of the cut down for each column
  that it needs. A program made the table above from the cells.
- Practice: a page of a course draws a small table with 4 columns two times: as pages with rows and
  as one file for each column. For the average of one column, it says that the row layout wastes
  about 75% of the reads, and far more for a wide table. It does not count blocks. [CS 145, storage
  layout](https://cs145.web.app/Module3-nanoDB/storage-layout.html). Only the text was read.
- Practice: the slides of a course draw the pages with their slots, and write "useless data" at the
  columns that come with a row page and are not needed. [CS 15-445,
  slides](https://15445.courses.cs.cmu.edu/spring2026/slides/06-storage3.pdf). Only the text was
  read, in part.
- Practice: the notes of the same course say that a column store wastes less, because it reads only
  the needed columns, and is slow for single rows and for changes, because a row must be split and
  put together again. A row finds its values most often by the place: all values of a column have
  the same length. They also say that most systems with the name column store first take a group of
  rows and then store its columns side by side. So real files are often cut two times. [CS 15-445,
  notes](https://15445.courses.cs.cmu.edu/spring2026/notes/06-storage3.pdf)
- Practice: the slides for the book name these gains (fewer reads if only some columns are needed,
  better compression, better use of the processor) and these prices (put a row together, delete and
  change, undo the compression). [Slides for chapter
  13](https://www.db-book.com/slides-dir/PDF-dir/ch13.pdf)
- Practice: a file format has groups of rows, and in each group one piece for each column, which is
  without a gap in the file. [Parquet](https://parquet.apache.org/docs/concepts/)
- Measured, but with machines and not with learners: a paper compared a column store with a row
  store that only imitates columns. With the table cut into columns, the row store was as good or a
  little better than before for a question with few columns. In the column
  store, to put the rows together as late as possible gave about a factor of 3. So fewer blocks are
  not the whole reason for the speed. [Abadi and others
  2008](https://users.cs.utah.edu/~pandey/courses/cs6530/fall22/papers/rowvcolumn/abadi-sigmod08.pdf),
  read in part.
- Measured, in the same paper: compression made the column store almost 2 times faster on average,
  and about 10 times on data in order. Its reason: neighbours in a column are more alike than
  neighbours in a row.
- Measured, but with machines: the same waste exists for a processor. A paper says that a row
  layout fills the cache with data that the question does not use. Its own layout groups the values
  of each column inside a page, and saves at least 75% of the time that the processor waits for
  data. [Ailamaki and others
  2001](https://courses.cs.washington.edu/courses/cse444/21wi/papers/ailamaki-2001.pdf), read in
  part.
- Practice, from another field: a table of access rights is stored by column as one list for each
  file, or by row as one list for each user. These are the same two directions. But a real list
  leaves out the empty cells, and writes a name at each right. [A lecture about
  security](https://homepage.divms.uiowa.edu/~jones/security/notes/18.shtml)
- No study was found that tests pictures of row and column storage with learners, after three
  searches. A paper about errors in the design of databases, from 200 papers of an examination,
  does not speak about it. It compares a tool with pictures and books, and the group with the tool
  had better results. But its subject is not storage. [Frontiers in Education
  2025](https://www.frontiersin.org/articles/10.3389/feduc.2025.1554089/full), read in part.

**Recommendation.** One sheet with two cuts. The cells of the question stay at their places, and
only the shape of the blocks changes. The person sees the fit of the two shapes, and can count. The
line of the disk is true too, but there the question falls into pieces. The figures of the sources
were not seen, only their text. So we do not know if this picture is new.

An outline is a stronger sign for "these belong together" than a color, see the learning rules. So
the cells of a block are on one strip, and the color only says if the strip was read.

The colors: a cell that the question needs has the color of the rows in the scenes about the index.
A block that was read has the color of a read from the disk, as in "one place too few". Cream is
only for the number of the blocks.

Stay correct:

- All cells have the same size here. In practice they do not, and then the columns do not need the
  same number of blocks.
- A column that is only in the condition of a question must be read too.
- If all columns are needed, the gain is gone.
- One block for each column is the case of a small table. A large column has many blocks, and one
  row still needs one block of each column.
- Real files are often cut two times: into groups of rows, and then into columns.
- Compression needs equal neighbours. The days are in order here. Without this order, the column of
  the days usually has more groups.
- A change of one value in a compressed block can change the length of the block, so in general the
  block is written again.
- The access rights: a list at each file is a column, and a list of keys for each user is a row.
  Real lists have no empty cells. And a key can also be copied and given away, and the sheet does
  not show this.

**Check.** A second reader, a program, opened all links again and calculated all numbers again. The
numbers were right. 15 sentences were too strong, not exact or not clear, and they are corrected
above. The figures of the sources and the page numbers of the two books were not checked.
