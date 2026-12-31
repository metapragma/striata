---
section: Operating Systems, Three Easy Pieces, version 1.10, sections 43.1, 43.4 to 43.6, 44.2, 44.3, 44.6 and 44.7, pages 587 to 588, 590 to 592, 603 to 605 and 608 to 611 of the PDF
scenes: [new-place-each-write]
date: 2026-12-31
---

# Why an SSD writes each time to a new place

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. Each write goes to a new place, and a map says where the newest version is | One row of pages in blocks, and above it the map with one line for each address | Indirect: one measured result about names as labels, and it is mixed. The rest is argument and practice | **Chosen: blocks and a map with lines**, as recommended. The owner can still change it |

**No study was found that tests a picture of this idea with learners.** The recommendation is a reason, not proof.

**Question of the scene.** What does an SSD do if a program writes one address three times?
**Answer.** It writes three new pages, and its map says which page has the newest word.

What the research changed:

- Before the search, the map stood above the blocks, and the picture did not say where it is. Now it lies in the memory of the SSD, where the copies of a block also lie when a word is changed in its place. A note says that this is not the memory of the computer.
- Each word also shows its address in a small letter. With it, a person can make the lost map again with the eyes: for each address, the last page in the row counts, because this small SSD fills its pages from left to right.
- The first step now has the two rules of flash alone, before any map. [A course with a simulator](https://www.cs.hmc.edu/courses/2024/fall/cs134/lessons/w13/l02/ssds/) does the same: first the bare flash, then the map (practice).
- The guess is about the place after two more writes, and not about the first new place. So a person must use the rule and cannot only repeat what is there.

### Example data

The data is our own. An SSD is a disk of flash chips. A page is the smallest piece that it can write, and a block is a group of pages. A program uses four addresses: A, B, C and D. The flash has 3 blocks with 4 pages each. The pages have the numbers 1 to 12.

| Write | Address | Word | Page | Block |
| --- | --- | --- | --- | --- |
| 1 | A | sun | 1 | 1 |
| 2 | B | sea | 2 | 1 |
| 3 | C | cat | 3 | 1 |
| 4 | D | ice | 4 | 1 |
| 5 | C | dog | 5 | 2 |
| 6 | C | fox | 6 | 2 |
| 7 | C | owl | 7 | 2 |
| 8 | D | fog | 8 | 2 |
| 9 | A | sky | 9 | 3 |
| 10 | B | bay | 10 | 3 |

The question of the scene is about the writes 5, 6 and 7: the same address three times. The scene shows write 5, and asks where the word is after 6 and 7.

| After write | Map: A | B | C | D | Old pages |
| --- | --- | --- | --- | --- | --- |
| 4 | 1 | 2 | 3 | 4 | none |
| 5 | 1 | 2 | 5 | 4 | 3 |
| 6 | 1 | 2 | 6 | 4 | 3, 5 |
| 7 | 1 | 2 | 7 | 4 | 3, 5, 6 |
| 10 | 9 | 10 | 7 | 8 | 1 to 6 |

What the three writes to C cost. In its place means: read the 4 pages of the block, empty the block, write 4 pages.

| | Pages read | Blocks emptied | Pages written |
| --- | --- | --- | --- |
| Each time in its place, in page 3 | 12 | 3 | 12 |
| Each time in a new place | 0 | 0 | 3 |

## Idea 1: Each write goes to a new place, and a map says where the newest version is

**Idea.** Flash can only write an empty page, and it can only empty a whole block. So a new version goes to the next empty page, and the old version stays where it is. The program
always uses the same address. A map in the SSD says in which page the newest version is.

**Structure.** Without the words of the topic: some names are fixed, and the things behind them move. Between them is a table with one place for each name. Each change adds one thing to the end of a row and
changes one place in the table. Objects: the names, the places, the table. Operations: write a name again, read a name, empty a group of places. The same: the names do not change; each name has exactly one
place that counts; a place is filled one time at most between two times that it is emptied. The table holds nothing new: it is the newest place of each name. As long as no group is emptied and filled again, this is the last one in the row, so a person can make the table again from the row.

The same structure is in other scenes: a folder has a name and a number of a file, and a page table has a page and a frame. In both, one thing between the name and the place makes it
possible to move the thing.

**Usual errors.**

- "The same address is always the same place, so a write replaces the old data." We expect it, because a variable and the pages of a magnetic disk behave so. No study found about flash. It matters:
  in a test with 1,000 small files, one SSD had up to 16 old copies of some of them
  ([Wei and others, 2011](https://static.usenix.org/event/fast11/tech/full_papers/Wei.pdf), measured on a device that the paper does not name).
- "An SSD can empty one page." We expect it, because it can write one page. No study found.
- "A write to many addresses here and there must be slow." This is true for a disk with an arm. We expect that people carry it over. No study found.
- The topic was hard in one course: only 40 percent of the students got points for the question about this map in the exam
  ([a paper of 2025](https://nemo.asee.org/public/conferences/365/papers/48840/download), measured, 37 students, read in part).

**Candidates.**

- Before the search: a row of erase blocks with a few pages, above it a small map with addresses, and a line from each address to its page. Passes, with the changes above.
- Blocks and a map with lines, where the map lies in the memory of the SSD. Passes. The flash is one row, an address is one thing at one place, and a new version moves exactly one line. An old version is a page with a word and without a
  line. Limits: four lines already cross, 4 times after the last write, and more addresses would make it worse. In the example of the book, the map of an SSD with 1 TB needs 1 GB: 4 bytes for each 4 KB.
- One row for each address and one column for each page. A word stands where the two meet, and the last word in a row is the newest one. Passes for the question "which version is the newest, and why can the map be made again?".
  Fails for the question "where is it?": each column looks like four places, but it is one page, and the map is not a thing that can be lost.
- Page boxes with a letter for their state, and beside them a table. Two courses with such pictures: [slides of Cornell](https://www.cs.cornell.edu/courses/cs4410/2020sp/schedule/slides/7b.PStorage.pdf), with
  letters for the state, and
  [slides of Seoul National University](https://csl.snu.ac.kr/courses/4190.568/2026-1/9-ftl.pdf) , with a table of the pages (practice, the drawings were read only as text). Fails: a person must compare numbers in two places to find the newest version, and
  a letter for a state is a code.
- Pages with a color for a property, for example how often the data changes, and a cross on an old page ([SSDPlayer](https://gala.cswp.cs.technion.ac.il/ssdplayerexperiencemsst17), practice, read in part). It shows many blocks and their wear. Each page can show its address. Fails
  for this idea: in the part that we read, no map shows which page counts now. The good part: an old page keeps its color until it is erased.
- A chain from each version to the version before. Fails: a page has its address, but not the place of the version before. And to find the start of the chain, a person needs the map again.

![Three blocks with four pages, and a map with one line for each address](blocks-and-a-map.svg)

![One row for each address, one column for each page](a-row-for-each-address.svg)

2D is enough. A third axis would carry no information.

**Evidence.**

- From the [chapter about SSDs](https://www.ece.villanova.edu/~rperry/os/ostep/Chapters/44-file-ssd.pdf), in our words: a page that was written can only change after its whole block is emptied, and this destroys the other pages. A write in
  its place must read the block, empty it, and write old and new pages. In the better way, a write goes to the next free page of the block that is being filled, and a table in the memory of the SSD
  has the place. Each page also holds a part of the map, so the SSD can make the table again after a loss of power by reading all of them. This is slow on a large SSD, so some better devices also save parts of the
  table. Rough times: tens of µs for a read, hundreds of µs for a write, and a few ms to empty a block.
- From the [chapter about file systems that write a log](https://pages.cs.wisc.edu/~remzi/Classes/537/Fall2021/Book/file-lfs.pdf), in our words: the same way helps a file system on a magnetic disk. It never writes over old files, all goes to free places, and a map
  gives the newest place of the record of each file. The map moves too, so one small fixed place on the disk says where its newest parts are.
- Measured, about another topic: 496 visitors of a museum learned what a variable is, as a box that holds a value or as a label. For "set a to b" after both had a value, 26.6 percent were right with the label and 16 percent with the
  box (p = 0.004). In three of the simple questions with one value, the box was better
  ([Thinking out of the box, 2018](https://www.felienne.com/wp-content/uploads/2018/08/box-label-vars.pdf)). This speaks for a name that points to a place when the same name gets a second value. It is about variables, and the test came directly after
  one short lesson.
- Real devices: a page often has 8 to 16 KB, and a block has hundreds of pages ([Luo, 2018](https://arxiv.org/pdf/1808.04016), read in part). In one chip, a block has 1,024 pages of 16 KB
  ([a paper of 2024](https://par.nsf.gov/servlets/purl/10544089)). So one write in its place would write hundreds of pages and not four.
- Real devices: the pages of a block are written in order, because a write disturbs its neighbours. The data sheets ask for it, say Wei and others.
- Practice, from another field: a small database can keep a file to which it only adds, and in memory a table with the last place of each key. The newest value is the last one with this key
  ([notes on a book about databases](https://github.com/shichao-an/notes/blob/master/docs/dda/ch3.md)). It is the same structure, and the same way to make the table again.
- Rules from `references/learning-rules.md`: show the usual error next to the correct result, ask for a guess before the answer, and put two cases side by side. The two changes themselves are too large for one
  picture, so they come one after the other. Their prices stand together, in two rows.

**Recommendation.** Blocks and a map with lines. Order: the two rules of flash; a change in its place, with its price; the same change in a new place, and the map that this needs; the question "two more times: which page
then?"; other addresses in any order; the map is lost, and the pages make it again. At the end, the person writes the addresses in any order until no empty page is left.

The colors: coral is a word in the flash, like a block in the scenes about disks. Celadon is the map. A page that the map does not need is quiet. Cream is only for the word that a read gives back.

**Stay correct.**

- This SSD writes always to the end of what is written, and its one map has an entry for each page. Some SSDs have one entry for a whole group of pages, to make the map smaller. Then some writes must copy more.
- Each write in the scene reaches the flash. A real SSD first keeps a write in its own memory, and some writes to the same address can become one.
- A block has 4 pages here, and hundreds in a real SSD. So the price of a change in its place is much higher than in the picture.
- The last page in the row is the newest only because this SSD fills the blocks from left to right. A real SSD takes the blocks in any order, and only the pages in one block are filled in order. So it must also know which version is newer.
- The scene stops when no empty page is left. A real SSD empties old blocks before that, and must first move the words that still count. This is another scene.
- Writes to addresses in any order can be as fast as writes to addresses in order. But later the SSD must empty old blocks, and this can cost more after writes in any order.
- A write in its place also reads the block first. The table above counts these pages. The scene says it in a note, and its two rows of prices have only the pages written and the blocks emptied.

## Check of this file

Three readers who did not write this file checked it. Two opened the linked sources again, and one calculated the tables with an own script. All tables were right. Of the sentences, about half
needed a correction: some were stronger than their source, one named the wrong test, and one reason against a picture was wrong. They are corrected here. The readers are programs, and they saw some sources only in
part.

Later, four readers checked the finished scene, and one new reader saw it again after the corrections. All are programs. They found sentences with a hidden condition, a button that did not start again, and
short moments with a wrong picture. These are corrected. Both new readers answered the questions with new data correctly. What stays unclear for them: the picture shows no time, so they must believe that writes in any order can be fast, and
the scene stops before the SSD makes room.

The chapters of the book were read in copies on the web, and the chapter about SSDs not up to its end.
