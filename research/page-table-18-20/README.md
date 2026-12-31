---
section: Operating Systems, Three Easy Pieces, version 1.10, sections 18.2, 18.4, 19.1 to 19.3, 19.6, 19.8, 20.1, 20.3 and 23.2 and the homework of chapter 19, pages 220 to 221, 223 to 224, 231 to 238, 241 to 243, 245 to 248, 251 to 258 and 300 to 302 of the PDF
scenes: [few-pages-in-reach, empty-part-no-table]
date: 2026-12-31
---

# The cost of the table of pages: how to draw it

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. Few pages in reach | The numbers on their pages, the short list and the table side by side. A number stays bright if its read needed the table | Argument. Calculated: 8, 56 and 4 look-ups. Measured on our own computer: the same reads on few and on many pages | **Chosen: the numbers, the list and the table**, as recommended. The maker of the scene chose this, not the owner. The owner can still change it |
| 2. An empty part needs no table | The table as ten parts of ten entries, with a directory at the left. A part that nobody needs leaves a gap | Argument. Calculated: 100, 30 and 110 entries. Measured on our own computer: the size of the real tables | **Chosen: the ten parts**, as recommended. The maker of the scene chose this, not the owner. The owner can still change it |

**No study was found that tests one of these pictures with learners.** The recommendation is a reason,
not proof.

What the research changed:

- The strongest fact is not "one way is slower". It is the jump. In our example, four weeks need 4
  look-ups day by day, and five weeks need 35. So the last step gives the number of weeks to the person.
- The time can come from two causes: the list of the pages, and the caches for the data. A web page
  that we read counts both in the same runs and cannot separate them. So we measured the same number of
  reads on few pages, on many pages, and on many pages again with large pages. See below.
- In the sources that we opened, nobody shows a case in which the cut table is larger than the flat one.
  It follows from the structure, and it is the best answer to "why does the cut help?". So the second
  scene has this case.
- The pages have two digits in the second scene. Then the first digit is the part and the second digit is
  the place in it. The person reads the way of the look-up in the address, as in the scenes before.

### Example data

The data is our own. A real page is larger, often 4,096 bytes, and a real list is longer.

Idea 1: the steps of 8 weeks in thousands, one number for each day, 56 numbers. Each week lies on one
page. The list has room for 4 rows. The row that was not used for the longest time goes first.

| Page | Mo | Tu | We | Th | Fr | Sa | Su | Frame |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | 6 | 8 | 5 | 9 | 7 | 3 | 4 | 41 |
| 1 | 7 | 5 | 8 | 6 | 9 | 2 | 3 | 17 |
| 2 | 5 | 9 | 6 | 7 | 8 | 4 | 2 | 63 |
| 3 | 8 | 6 | 7 | 5 | 9 | 3 | 5 | 28 |
| 4 | 4 | 7 | 9 | 8 | 6 | 5 | 3 | 90 |
| 5 | 9 | 5 | 6 | 8 | 7 | 2 | 4 | 35 |
| 6 | 6 | 7 | 8 | 4 | 9 | 5 | 2 | 72 |
| 7 | 7 | 8 | 5 | 9 | 6 | 4 | 3 | 84 |

The sum is 332 in both orders.

| Weeks | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Week by week: look-ups | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| Day by day: look-ups | 1 | 2 | 3 | 4 | 35 | 42 | 49 | 56 |
| Two weeks on each page, both orders | 1 | 1 | 2 | 2 | 3 | 3 | 4 | 4 |

What this costs, measured by us on one computer (Linux 6.18, a virtual machine, an Intel Xeon with 2.3
GHz, several runs). The program reads 4,096 pieces of data again and
again, in a random order. Each piece has 64 bytes, so all of them together are 256 kB in each test. In the
second and in the third test, each piece lies at a random place in its 4,096 bytes. If all lie at the same
place, the caches for the data make both tests slow, and nobody sees the cost of the pages:

| Where the 4,096 pieces lie | Time for one read |
| --- | --- |
| 64 pieces on each page, 64 pages | 4.6 to 4.7 ns |
| One piece on each page, 4,096 pages | 12.4 to 13.8 ns |
| One piece for each 4,096 bytes, on 8 large pages of 2 MB | 4.6 to 4.7 ns |

The second and the third test have the same data at the same places in the same order. Only the size of the
pages is different. So the longer time comes from the way to the frame, and not from the data.

The time grows over a range, and not at one page more. One piece on each page, the same program, the middle of three runs:

| Pages | 1,024 | 1,536 | 2,048 | 2,560 | 3,072 | 4,096 | 8,192 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Time for one read | 5.7 ns | 6.1 ns | 7.3 ns | 12.0 ns | 13.2 ns | 13.8 ns | 15.0 ns |

With large pages, 8,192 pieces need 4.7 ns for one read.

Idea 2: the clock can have 100 pages, from 00 to 99, and uses six of them. The table has 100 entries.
Cut into 10 parts of 10, it needs the directory and two parts.

| Page | 00 | 01 | 02 | 03 | 98 | 99 |
| --- | --- | --- | --- | --- | --- | --- |
| Frame | 41 | 17 | 63 | 28 | 90 | 35 |

| Table | Entries |
| --- | --- |
| One table for all pages | 100 |
| The directory and the parts 0 and 9 | 10 + 2 × 10 = 30 |
| One more page, in the part 4 | 10 + 3 × 10 = 40 |
| Ten pages, one in each part | 10 + 10 × 10 = 110 |

The read of the address 9830: the entry 9 of the directory says frame 74, the entry 8 of the part there
says frame 90, and the place is 9030.

The size of real tables, measured by us on the same computer (the line "VmPTE" that Linux gives for a
program; pages of 4,096 bytes, two runs with the same result):

| What the program does | Memory for its tables |
| --- | --- |
| It asks for 2 GB and touches nothing | 0 more |
| It touches 1,000 pages that lie together | 12 kB more |
| It touches 1,000 pages, each 2 MB after the one before | 4,008 kB more, and the pages have 4,000 kB |

Calculated: an address of 48 bits with pages of 4,096 bytes gives 2^36 pages, about 69 billion. With 8
bytes for each entry, one flat table has about 550 GB (512 GB in units of 1,024), for each program.

## Idea 1: Few pages in reach

**Idea.** The processor remembers the frames of the last few pages. A walk that stays on a page pays one
time for the page. A walk that changes among too many pages can pay at each step.

The question of the scene: "Why can the same sum need 8 look-ups or 56?" The answer: the list has room
for a few pages only, so the order of the reads decides if a page is still in it.

**Structure.** Without the words of the topic: a sequence of names, and a small set that keeps the last
different names. A name that is not in the set costs one, and the oldest name leaves. Objects: the
reads in their order, the names, the set, the full list of the names. Operations: read, find, bring in,
push out, change the order, put two names together. The same: the numbers and their sum. The cost
depends only on the number of different names since the last read of the same name.

**Usual errors.**

- "What was read one time stays." In an interview study about caches, some students assumed that
  everything that was used stays in the cache, some left out the rule that says what is removed, and many did
  not note at each read which row was used last
  ([Exploring students' misconceptions of cache memories](https://peer.asee.org/work-in-progress-exploring-students-misconceptions-of-cache-memories.pdf),
  measured, 10 volunteers of one course, no numbers for the errors, and it is about caches for data, not
  about this list). The scene shows the moment at which page 0 leaves.
- "A miss in the list is a page fault." No study found. The two scenes before it make this easy: there, a
  row says "later". A note says that all numbers are in the memory and nothing comes from the disk.
- "One page more costs a little more." No study found that people make this error. But it is false when the
  oldest row leaves first: 4 look-ups become 35. The book has this case in section 19.6, and its slides have a
  list with 4 rows and a walk over 5 pages
  ([lecture 6](https://pages.cs.wisc.edu/~remzi/OSTEP/Educators-Slides/Andrea/lecture6-TLB.pdf)).

**Candidates.**

- Before the search: a grid of numbers, each row is one page, beside a list with 4 rows, and a count.
  Passes. The table is the third part, because the row in the list is a copy of a row there.
- Each read as a point: the time to the right, and the page down. A full point needed a look-up. Passes
  for the question "why does the row leave?": between two points of a page lie seven other pages. Fails
  for "what is in the list": the list is not there. And a person must learn two axes first.
- A table with one line for each read: address, page, found or not. The slides for the book list the reads
  as lines, and mark some of them as found
  ([lecture 6](https://pages.cs.wisc.edu/~remzi/OSTEP/Educators-Slides/Andrea/lecture6-TLB.pdf),
  practice, only the text read). Passes for 10 reads. Fails for 56: the cost is not visible as one thing.
- A curve of the time against the distance of the reads
  ([Slotin](https://en.algorithmica.org/hpc/cpu-cache/paging/), practice, the pictures not seen). Passes
  for "how large is the list of my processor?". Fails for the idea: it has no page and no list.
- The two orders as two lists of numbers, one below the other
  ([a post about matrices](https://pstorozenko.github.io/posts/speed-of-traversing-matrix), practice).
  Passes for "what is near in the memory". Fails for the list, for the same reason.

![The numbers on their pages, the short list and the table](numbers-and-list.svg)

![Each read as a point, with the time to the right and the page down](page-against-time.svg)

**Evidence.**

- Calculated: the table of the look-ups in the example data. The test of the scene does it again with
  another method, from the number of different pages between two reads of the same page.
- Measured on our computer: see the example data. A source with another processor sees the same effect: the
  time grows when the walk has more pages than the 2,048 rows of its second list
  ([Slotin](https://en.algorithmica.org/hpc/cpu-cache/paging/), one computer).
- Not usable: a comparison of the two orders of a matrix with counters for the list and for the caches
  ([row and column](https://randombits.neocities.org/micro/2025/03/row-col-tlb-cache)). Both counts are
  much higher day by day, so it does not show which one costs the time.
- Several of our general rules agree: the set that the question asks about is visible as one object, here
  the bright numbers. The two orders stand on the same data. The person guesses before the answer.
- No study was found that tests one of these pictures.

**Recommendation.** The numbers, the list and the table. The cost stays in the picture: 8 bright
numbers or 56. The reason is visible at one moment: Tuesday starts at page 0, and page 0 is not in the
list any more. The points in time show the same reason, but only after the axes are learned.

Limits: the list of a real processor has tens of rows, for example 64, and often there is a second list with a
thousand or more. The manual of Intel has such a table for older processors: 64 rows for data and 1,024 in the
second list for Haswell, and 64 and 1,536 for Broadwell
([volume 2](https://cdrdv2-public.intel.com/930022/356477-051-optimization-reference-manual-vol2.pdf), tables
1-5 and 1-7, read by a program as a summary). Each number in our example would be much smaller than a page. On a real processor, the
time grows over a range of pages, on ours from about 2,000 to 3,000, and not at one page more. The jump in
our example is so hard because the oldest row always leaves first. If a row by chance leaves, five weeks day
by day need about 17 look-ups in place of 35. A look-up reads the table, and the row that it needs can be in
a cache, so the scene promises no fixed time. We measured in a virtual machine. There, a look-up can cost
more, because it can go through two tables. If the program changes, the rows of the old
one are not valid for the new one. The scene leaves this out.

Interactive: the person clicks a week, and the numbers end there. Two other clicks change the order and
the size of a page. The scene counts the look-ups for each of the 32 states.

## Idea 2: An empty part needs no table

**Idea.** A table with one entry for each page is as long as all pages that a program could have. If the
table is cut into parts, a part without a used page is not stored, and a directory says so.

The question of the scene: "How can a table leave out the pages that nobody uses?" The answer: it is cut
into parts, and a directory with one entry for each part says "none" for a part without a used page.

**Structure.** Without the words of the topic: a function from numbers to values that is defined at few
numbers, and most of these lie together. The place in a list is the number itself, so a gap in the
numbers is a gap in the list. The number is cut into two digits: the first one selects a small list, and
the second one the place in it. Objects: the digits, the small lists, the list of the lists. Operations:
look up a digit, then the next one; add a number; put numbers together or apart. The same: the answer for
each number.

**Usual errors.**

- "The table has an entry only for the used pages." No study found. The scene asks exactly this before it
  shows the table. The entry has no page number in it: its place is the number. Without the empty
  entries, the place would be wrong.
- "Without the steps, the space is wasted for the large ones." In a test for courses about operating
  systems, one question asks what happens if a file has no pointers to pointers. The right answer is that
  small files waste space. 44% were right after the course, and 31% said large files. The authors write
  that the same idea is behind tables of pages with several levels
  ([Webb and Taylor 2014](https://www.cs.oberlin.edu/~ctaylor/pubs/OSCI14.pdf), measured, 296 people
  enrolled in four courses, no picture tested). This is indirect, because the question is about files.
- "More levels are always smaller." No study found. The case with one page in each part is the answer.

**Candidates.**

- Before the search: a strip of 64 pages, and below it 8 places for parts with 8 rows each. A part that
  is not needed is a gap. Passes. The strip and the table show the same facts two times, so the scene
  keeps only the table. With 100 pages in place of 64, the digits of the address show the way.
- The table as a square of ten parts with ten entries each, the directory at the left, and a line from
  each entry of the directory to its part. Passes. Only the parts that are stored are boxes, so the memory
  for the table is a number of boxes that a person can count.
- A tree of boxes with arrows, the usual picture. Passes for "how does the look-up go?". Fails for the idea: the missing parts are not in the picture, so nobody
  sees what is saved, and the two sizes are not visible.
- The flat table at the left and the cut one at the right
  ([slides for the book](https://pages.cs.wisc.edu/~remzi/OSTEP/Educators-Slides/Youjip/Part1.Virtualization/pdf/20.Advanced_Page_Tables.pdf),
  practice, only the text read). Passes: it compares the two sizes. It needs two pictures of the same
  entries. In our picture the first one becomes the second one, and its entries only move apart
  and to the side.
- A tree map or rings, where the size of a field is a number of pages. Fails: the fields are as large as
  the pages that a program could have, and not as the memory for the table.

![Ten parts of ten entries, with the directory at the left](ten-parts-of-ten.svg)

![The usual tree of boxes](tree-of-boxes.svg)

**Evidence.**

- Calculated: the table of the entries in the example data. In general, the cut table has 10 entries for
  the directory and 10 for each part with a used page. So it is smaller only if at most 8 of the 10 parts
  have a used page. With 9 parts it has 100, as many as the flat table.
- Measured on our computer: 1,000 pages that lie far from each other need more memory for the tables than
  for the pages. Together, they need 12 kB for the tables.
- Practice: the document of Linux gives the same reason: a flat table would have many empty places, and a
  higher level can say for a large area that nothing is there
  ([page tables](https://www.kernel.org/doc/html/latest/mm/page_tables.html), read).
- No study was found that tests one of these pictures.

**Recommendation.** The ten parts of ten. What the cut saves is a gap in the picture, and the person can
fill the gap with one click: one page in an empty part brings ten entries. The tree shows the way of a
look-up, and our picture shows this way too: from the entry of the directory to the right, to the entry of
the part.

Limits: a real processor has parts with 512 entries and four or five levels, and each part is as large as
a page, so it needs one frame. The scene has two levels. After a miss in the short list, the processor can
read one entry in each level, but it also remembers some entries of the upper levels, so the price is up to
one read for each level and not always all of them. "Used" means here that the page belongs to the
program. Linux makes a part only when the program touches a page in it, as our measurement shows. The scene
does not say when a part is made. Other tables, for example one with one entry for each frame, solve the
same problem in another way, and the scene leaves them out.

Interactive: first a question. The clock uses 6 of 100 pages. How many entries has its table? At the end, a
click on any page gives it to the clock, and the person sees if a new part comes.

## Check

A second reader, a program, opened all eight links and tried to refute each claim about both ideas. It
calculated the numbers of the example data again, and it repeated both measurements with our programs.
The results agree. All points that it had are corrected above. It got the sources as text and as short
quotes, so nobody checked their figures. It also searched for studies, but only for a short time.

A third reader, also a program, checked the sentences and the numbers of the scene about the empty part.
It opened no links. It found that the first text said a program is stopped at once for a page that it does
not use. The hardware stops only this read, and then the system normally ends the program. This is
corrected in the scene.

Two more readers, also programs, came for each scene. One reads the scene as a person who does not know
the topic, and one reads the code.

At the end, another program compared the two scenes with the pages of the PDF. No sentence of the scenes
was wrong. The source line of the first scene now also has the section about who does the look-up, the
section about programs with more pages than the list can reach, and the homework, which measures two lists.
The book does not say as a sentence that the parts help most if the used pages are close. This is our own
conclusion from the example.

No person has done this comparison or tested the pictures.
