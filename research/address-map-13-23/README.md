---
section: Operating Systems, Three Easy Pieces, version 1.10, sections 13.3, 15.3, 15.5, 16.4, 16.6, 18.1, 18.3, 19.5, 21.1 to 21.5, 22.10, 22.11, 23.1 and 23.2 and the start of chapter 26, pages 152 to 154, 175 to 181, 192 to 194, 216 to 222, 239 to 240, 262 to 268, 286, 293 to 298, 304 and 317 to 318 of the PDF
scenes: [one-address-two-places, first-touch]
date: 2026-12-31
---

# Memory of programs: how to draw a table of pages

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. One address, two places | The memory between the pages of two programs, with a line from each row of a table to its frame | Argument, and practice for the lines. Indirect: a paper reports that lines are better only for small and sparse networks | **Chosen: the lines to the frames**, as recommended. The maker of the scene chose this, not the owner. The owner can still change it |
| 2. A frame comes at the first touch | The same picture with the disk on the other side. A row says "later" until the first touch | Argument. Measured on our own computer: what a request, a first touch and a copy cost | **Chosen: the row that says "later"**, as recommended. The maker of the scene chose this, not the owner. The owner can still change it |

**No study was found that tests a picture of a page table with learners.** The recommendation is a
reason, not proof.

What the research changed:

- The usual picture shows one program. Then the most important fact is not visible: two programs can
  use the same address for two places. So the scene starts with two programs and one address.
- In the one small study that we found, the wrong ideas were about the disk: the "virtual memory" is the
  disk, or the computer uses it only when the memory is full. The study did not ask for the arithmetic
  of an address. So the second scene shows a table at work while the memory still has free frames, and
  the disk comes later.
- "The program cannot name the frame" does not say enough. The reason is the table: no row of this program
  has the frame. The system, or a row in another table, can still reach it. The caption says only that
  no row of the mail has it.
- A row has three states, not two: a frame, "later", and "none". The first scene has only a frame and
  "none", because a third state there hides the idea. The second scene needs all three, because "later"
  and "none" end in two different ways.
- The first touch is not expensive because of the disk. With new memory there is no disk in it. On our
  computer it took about 1,200 ns, and a page from a file took about 40 times as long. So the second
  scene shows the two one after the other.
- With a new page, the other program does not get a copy too after the first write. On our computer it
  stopped one more time, and no new frame came. So the scene must not say "each writer gets a copy". For
  a page from a file, each writer does get one.
- Two rows of our first table were the same as in an example of the book, by accident. The check of the
  facts found it. The scene now has other frames.

### Example data

The data is our own. A page has 100 places, so the first digit of an address is the page and the last
two digits are the place in it. The memory has 10 frames. The system has frame 0. Each word stands at
the place 30 of its page. A real page is larger, often 4,096 bytes. The scenes say so.

Idea 1:

| Page | Clock: word | Clock: frame | Mail: word | Mail: frame |
| --- | --- | --- | --- | --- |
| 0 | alarm | 4 | Kim | 2 |
| 1 | noon | 5 | hello | 9 |
| 2 | hand | 6 | cake | 3 |
| 3 | bell | 7 | bye | 8 |

| Read | Page | Frame | Place in the memory | Result |
| --- | --- | --- | --- | --- |
| the clock reads 130 | 1 | 5 | 530 | noon |
| the mail reads 130 | 1 | 9 | 930 | hello |
| the mail reads 530 | 5 | none | none | it is stopped |

Before the mail comes, the clock lies in one piece from 400 on, so one number is enough: 130 + 400 is
530. The free parts are 300 places (100 to 399) and 200 places (800 to 999). The mail needs 400 places
in one piece. 500 are free, but no part is large enough.

Idea 2: the clock starts with four pages. Frames 3 and 5 are free, and other programs have the others.

| Page | Where its content is before the first touch | Frame at the first touch |
| --- | --- | --- |
| 0 | the program file: alarm | 5 |
| 1 | the program file: hand | none is free, so page 2 leaves frame 3 |
| 2 | nowhere: it is new, so it starts with zeros. The clock writes noon there, and then tea | 3. It leaves, and it comes back to frame 6 |
| 3 | nowhere: it is new | not touched |

The clock touches page 2 first, then page 0, then page 1, and then page 2 again. Now other programs have
ended, so frames 6 to 9 are free. Then the clock starts a copy of itself. The copy writes to its page 2
and gets frame 7.

What a touch costs, measured by us on one computer (Linux 6.18, a virtual machine with a virtual disk,
three or more runs for each test). The pages are new pages, if the line does not say that they are from
a file:

| Test | Stops of the program | Time for one page | New frames |
| --- | --- | --- | --- |
| Ask for 4,096 pages | not counted | not measured | 0 |
| Write to each page for the first time | 1 for each page | 1,020 to 1,300 ns | 1 for each page |
| Write to each page again | 0 | 11 to 42 ns | 0 |
| Read a page of a file that is not in the memory, with early loading switched off | 1 for each page | 39,000 to 59,000 ns | not counted |
| Read it again | 0 | 10 to 31 ns | 0 |
| After a program starts a copy of itself: the copy reads each page | 0 | not measured | not counted |
| The copy writes to each page | 1 for each page | 1,700 to 2,600 ns | 1 for each page |
| Then the first program writes to each page | 1 for each page | 560 to 820 ns | 0 |
| The same, but the pages are from a file, and the programs only read them before | 1 for each page | not measured | 1 for each page |

The scene shows 1,100 ns, 25 ns and 53,000 ns, and it says that this is one virtual machine. The order of
the numbers is the point, not their exact size.

## Idea 1: One address, two places

**Idea.** An address names a place only together with the table of its program. The table says which
frame has each page.

The question of the scene: "How can two programs use one address for two places?" The answer: each
program has its own table, and the computer looks into the table of the program that runs. A page
without a row leads to no place, so a program cannot reach what no row of it has.

**Structure.** Without the words of the topic: two functions with the same names as inputs, into one
set of places. Each function goes in blocks of the same size. No two inputs of our example have the
same block. Objects: the names, the blocks, the places, the two functions. Operations: look up a name,
change one row, add a row. The same: the place inside the block, and all other rows.

**Usual errors.**

- The same number must be the same place. A person starts a copy of a program, prints the address of
  a variable in both, and sees the same number. The person expected a variable of its own in each copy
  ([Stack Overflow](https://kiwix.lema.org/stackoverflow.com_en_all_2023-11/questions/5365580/fork-same-memory-addresses),
  practice, one question, a copy of the page read; the search showed at least five questions of this
  kind, and we opened only this one). We got the same result: both programs print one address, and
  the values there are 7 and 8 (measured on our computer).
- One more step between a name and a place can be hard. In a test for courses about operating systems,
  one question asks why a file has a second level of pointers to its blocks. 19% were right before the
  course and 44% after it. After the course, 31% still chose the same wrong answer
  ([Webb and Taylor 2014](https://www.cs.oberlin.edu/~ctaylor/pubs/OSCI14.pdf), measured, 296 people
  enrolled in four courses, no picture tested). This is indirect: the authors compare this question with
  tables of pages in more than one level, and not with the step from a page to a frame.
- "Virtual memory is the disk." In written tests with seven people of an online course, some
  said that the virtual memory is the second memory, or a part of it. The authors left out all questions
  that ask for a calculation, so the study says nothing about these
  ([Pamplona, Bravo-Agapito and Seoane 2024](https://pubman.e-ucm.es/drafts/e-UCM_draft_405.pdf),
  measured, 7 people, tests before and after a course, no picture tested; two tables of the paper do
  not fully agree on the numbers, so we give none here).

**Candidates.**

- Before the search: the pages of two programs at the two sides, the memory in the middle, a line from
  each page to its frame. The row of the table lies on the line. Passes.
- One program, a box with "table" and an arrow to the memory. This is the usual picture, and tools for
  courses animate it
  ([a tool](https://peer.asee.org/work-in-progress-a-visualization-aid-for-learning-virtual-memory-concepts.pdf),
  practice, no result with learners, one program only). Passes for the question "how does the computer
  make the place from the address". Fails for the idea: with one program, the address and the place
  could still be the same thing with another number.
- Two programs beside one memory, where both have a row for the same frame. The
  [slides for the book](https://pages.cs.wisc.edu/~remzi/OSTEP/Educators-Slides/Youjip/Part1.Virtualization/pdf/19.Translation_Lookaside_Buffers.pdf)
  have this case as a table of two rows, without a picture of the memory (practice, only the text
  read). Passes for "can two programs share a place". The last step uses this state: a click writes the frame of the
  other program into a row.
- One strip for the memory, with a large piece for each program and one shift for each. Passes for the
  first half: the same address plus another number. Fails when a program is cut: 400 places do not fit
  into parts of 300 and 200. The system could move the clock first, but a copy of all its places takes
  time. So the scene starts here and then cuts the strip.
- A field with one column for each page and one row for each frame, with a mark where a table has both.
  Passes. A frame that nobody else has is a row with one mark, and this is easy to see. Weaknesses: the
  read of an address is not a way in it, only a cell. For our data, 8 of 120 cells have a mark, so most
  of the picture is empty. And a real table has the same form as the left part of the first picture, a
  list with a number for each page.
- A comic with the same address and two different words in two programs
  ([Evans 2016](https://jvns.ca/blog/2016/12/03/how-much-memory-is-my-process-using-/), practice).
  Passes for the first question. The scene starts in the same way, with its own data: two cards, one
  number, two words.

![The memory between the pages of two programs, with a line from each row to its frame](lines-to-frames.svg)

![One column for each page and one row for each frame](pages-against-frames.svg)

**Evidence.**

- Measured, indirect: 557 people worked with one network of 258 points, as lines or as a field with
  marks. Lines were more exact in 5 of 10 tasks about connections, and less exact in 2. The field was
  better in one of the four tasks about groups. The same paper reports an earlier test in which lines
  were better only for small and sparse networks
  ([Okoe and others 2017](https://arxiv.org/pdf/1709.00293), parts read, people from the internet, not
  about tables of pages; we did not open the earlier test). Our picture has 8 lines, so it is small and
  sparse.
- Calculated: the lines of the clock do not cross, because it lies in one piece. The lines of the mail
  cross each other 2 times. So the difference between one shift and a table is visible as a form.
- Calculated: at a rest of the film, at most two of the 8 lines are bright.
- No study was found that tests one of these pictures.

**Recommendation.** The memory between the two programs, with the lines. A read is a way in this
picture: from the page, to the row, to the frame, to the word. The person can do in the picture what
the system can do: write another number into a row. "No row" is then a way that ends. The field with
the marks shows the same facts, but not the way.

Limits: about 10 frames and 8 lines. The place inside a page is not drawn as a height. It is only in
the numbers, because each word stands at the same place 30. The scene leaves out that a row can also
forbid a write, that a page can be without a frame for a while (this is idea 2), the size of the table, and the
small store for the last rows. Also, a real system uses numbers with two as the base, and the picture
uses ten so that the digits show the page.

Interactive: the person clicks a page to read there, and a frame to write it into the row. The first
question is "Can the mail read noon?". It can, when the system writes frame 5 into a row of the mail.

## Idea 2: A frame comes at the first touch

**Idea.** A page can belong to a program and have no frame. The first touch stops the program, the
system finds a frame and fills it, and then the same instruction runs again.

The question of the scene: "Where is a page before a program touches it?" The answer: often nowhere in
the memory. The row says only that the page is allowed. The content is still on the disk, or it is new
and starts with zeros.

**Structure.** Without the words of the topic: a promise and its delivery at the first use. A list of
names, each with one of three states: a value, a promise, or nothing. Objects: the names, the values,
the sources, a small set of boxes for the values. Operations: use a name, deliver a value, take a box
from another name, change a shared value. The same: the instruction. It is the same before and after
the stop, and the program does not see a difference, except the time.

**Usual errors.**

- "The computer uses virtual memory only when the memory is full." This is one of the wrong ideas in
  the study with seven people (Pamplona and others 2024, see idea 1). The same study says that some
  people never named a page fault when they explained the topic.
- "A program that shows a large size uses this much memory." One author writes about this confusion
  between the size that is asked for and the size that is there
  ([Evans 2016](https://jvns.ca/blog/2016/12/03/how-much-memory-is-my-process-using-/), argument).
- "A page fault is an error of the program." No study found. The word itself says it. The three states
  answer it: "later" goes on, and "none" ends the program.

**Candidates.**

- Before the search: the same columns as in idea 1. On the other side, three small sources: zeros, the
  program file, the disk. A time bar has one long stop and then short touches. After the search, zeros
  are not a source with a place, because no copy moves: the system only clears the frame. And the
  program file is on the disk, so both are one column with the name "disk". The time is a number and
  not a bar: 25, 1,100 and 53,000 ns do not fit on one bar. With these changes: passes.
- Six numbers with arrows between the program, the table, the system and the disk, the usual picture of
  a book (practice). Passes for "which part does what". Fails for the idea: all six arrows are there at
  the same time, so the state of the row before and after is not visible, and the second touch is not in
  the picture.
- Lanes in time: the program, the system, the memory, and time to the right. Passes for "why does the
  program not see the stop" and "is the second touch free". Fails for "where does the content come
  from", for the full memory and for the copy: these are about places.
- A diagram of the states of one page, with an arrow for each change. Passes for "what can happen to a
  page". Fails for the scarce frames: with one page, the frame that another page must leave is not
  there.
- A curve of the used memory against the time, below a line for the asked memory. Passes only for "when
  does the memory go away". It shows no cause.

![A row without a frame, and the system that fills it at the first touch](row-says-later.svg)

![The same first touch as lanes in time](lanes-in-time.svg)

**Evidence.**

- Measured on our computer: see the table in the example data. A request takes no frame for its pages. The
  first write to a page stops the program one time, and the second one does not. After a copy of a
  program, only a write makes a new frame, one for each page.
- Practice: course notes explain the first touch as one mechanism: the system changes the table so that
  the second attempt works, or it ends the program
  ([University of Virginia](https://www.cs.virginia.edu/~cr4bd/3130/F2023/readings/vm.html), parts
  read; no copy at the first write in it).
- Practice: a tool shows the real tables of a program under Linux, with a touched page beside one that
  was not touched ([Lens](https://www.cse.iitk.ac.in/users/kparun/lens.pdf), parts read, no result with
  learners).
- No study was found that tests one of these pictures.

**Recommendation.** The same picture as in idea 1, with a row that says "later". The three states of a
row are three words in the same place, so "allowed" and "in the memory" are two different things. The
stop, the frame, the content and the row come one after the other as motions that the person knows from
the first scene. For the copy, the disk goes away and the second program comes to its place, as in the
first scene. The lanes show the time better, so the scene gives the time as a number.

Limits: four pages and two free frames. A real system also loads pages before a touch, and it
often frees some frames before the last one is used. The scene says the first. Which page must leave is
another idea, so the scene does not give a rule for it. Linux often lets a page of a file leave first,
because it expects that such a page costs less to bring back
([Linux 6.17, mm/vmscan.c](https://raw.githubusercontent.com/torvalds/linux/v6.17/mm/vmscan.c), the
function that shares the work between the two kinds of pages, and
[the setting swappiness](https://raw.githubusercontent.com/torvalds/linux/v6.17/Documentation/admin-guide/sysctl/vm.rst),
read). The scene also leaves out the pages with the instructions of the clock.

In the scene, a page that comes back is no longer on the disk. After a read, Linux often keeps the copy on
the disk for a while. Then the page can leave again without a new write (mm/memory.c, see below, the
function `should_try_to_free_swap`).

A page of a file is simpler here than in Linux. There, its frame is also a part of the cache of files.
So the first write to such a page always makes a copy, also if only one program uses it, and a copy of a
program starts without the rows of these pages
([Linux 6.17, mm/memory.c](https://raw.githubusercontent.com/torvalds/linux/v6.17/mm/memory.c), the
functions `do_wp_page` and `vma_needs_copy`, read; the copy also measured by us). For this reason, the
scene follows page 2 in its last steps. Page 2 is a new page that the clock has written, and for such a
page the picture and Linux do the same.

The words "later" and "none" stand in the row. In Linux, both rows are empty, and a second list of the
system says which pages a program has
([Linux 6.17, process_addrs.rst](https://raw.githubusercontent.com/torvalds/linux/v6.17/Documentation/mm/process_addrs.rst),
parts read). A note of the scene names this list.

Interactive: first a question. The clock needs four pages, and two frames are free. Can it start? At
the end, a click on a page is a write there, and the person sees where the content comes from and how
many frames come.

## Check

A second reader, a program, opened each linked source again and tried to refute each claim. It
calculated all numbers of the example data again and repeated the measurements. It had 12 points about
this file and about the sentences of the first scene. All of them are corrected above. The reader saw
the sources only as text, so nobody checked their figures. Nobody searched a second time for studies.
The tests of the scenes calculate the places, the frames and the crossings again.

Another reader, also a program, did the same for the sentences of the second scene. It measured on the
same machine, and it read the source of Linux. It found that one sentence was false in Linux, because a
page from the program file always gets a copy at the first write. So the last steps of the scene now
follow a page that the clock has written. We measured this again. Its other points are corrected in the
scene and above. The machine has no disk space for pages that leave the memory, so nobody measured this
part. It is from the source and the documents of Linux, which have links above.

Three more readers, also programs, came after these corrections. One read the scene as a person who does
not know the topic, one checked the facts again, and one read the code. Their points are corrected too.

At the end, another program compared the two scenes with the pages of the PDF. No sentence of the scenes
was wrong. Five places in the book were missing in the source lines, and they are there now. A person has
not done this comparison.
