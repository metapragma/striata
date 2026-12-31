---
section: Database System Concepts, 7th edition, section 13.5.2, pages 607 to 609. Operating Systems, Three Easy Pieces, version 1.10, sections 22.2, 22.3, 22.5 and 22.6, pages 274 to 283 of the PDF
scenes: [buffer-loop]
date: 2026-12-31
---

# The buffer: how to draw which block must go

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. LRU throws out the next one | One line for each block, and time goes to the right. A bar is the time that the block is in memory | Calculated: the numbers in the picture are exact. Argument that it is clear: one indirect study gives mixed support | **Chosen: the lines in time**. The owner left the choice to the recommendation, and can still change it |

**No study was found that tests a picture of this idea with learners.** The recommendation is a
reason, not proof.

What the research changed:

- The first picture was a circle of blocks with a hand. It gives the reason for a loop in one look.
  But it has no time in it, so a person cannot count the reads, and it works only for a list that is
  a loop.
- One picture can serve both books. The operating systems book asks what more memory changes, and
  what another rule changes. In the lines, with LRU, more places make the bars longer, and another
  rule ends other bars.
- "LRU is bad" is a false result of this scene. So the scene also shows a list with two favourites,
  where no rule has fewer reads than LRU with five places.
- "The next one" is exact only if one place is missing. If more places are missing, LRU still throws
  out the block that is needed soonest of all blocks in memory, but a block that is not there can be
  needed before it.
- A lecture on the web has five blocks and four places. Our data has six blocks and five places.

### Example data

The data is our own: a file with 6 blocks, and memory with 1 to 6 places. Each list has 18 uses. At
the start, the memory is empty. A use reads the disk if its block is not in memory.

| List | The uses |
| --- | --- |
| one loop | 1 2 3 4 5 6 1 2 3 4 5 6 1 2 3 4 5 6 |
| two favourites | 1 2 3 1 4 1 4 2 5 1 2 1 6 4 5 4 1 4 |
| two programs in turn | 1 4 2 5 3 6 1 4 2 5 3 6 1 4 2 5 3 6 |

In "two favourites", block 1 is used 6 times, block 4 is used 5 times, and the others 1 to 3 times.
In "two programs", one program reads the blocks 1, 2, 3 in a loop, and the other one 4, 5, 6.
Together they are again a loop of six blocks, only in another order. So its numbers are the same.

The rules say which block goes when a new one needs its place:

- LRU: the block that was used longest ago.
- MRU: the block that was used last. The new block itself is in use and cannot go.
- FIFO: the block that came first.
- best: the block whose next use is the furthest away. It must know the future.

The number of reads from the disk, for 1, 2, 3, 4, 5 and 6 places:

| List | LRU | MRU | FIFO | best |
| --- | --- | --- | --- | --- |
| one loop | 18 18 18 18 18 6 | 18 15 12 10 8 6 | 18 18 18 18 18 6 | 18 15 12 10 8 6 |
| two favourites | 18 13 11 8 6 6 | 18 17 15 10 8 6 | 18 14 10 11 7 6 | 18 11 7 6 6 6 |
| two programs in turn | 18 18 18 18 18 6 | 18 15 12 10 8 6 | 18 18 18 18 18 6 | 18 15 12 10 8 6 |

With FIFO and "two favourites", a fourth place gives one read more: 11 and not 10.

## Idea 1: LRU throws out the next one

**Idea.** LRU throws out the block that was used longest ago. In a loop, this is the block in memory
that is needed soonest. So while the loop does not fit in memory, no use finds its block there.

**Structure.** Without the words of the topic: a list of requests in time, and a store that holds at
most m things. A request is free if its thing is in the store, and has a price if not. Then the
thing comes in, and if the store is full, another one goes. Objects: the things, the requests in
time, the stay of a thing in the store. Operations: change the list, change the size of the store,
change the rule for who goes. The same: at each moment at most m things are in the store, and the
number of requests.

The reason in a loop of n blocks: from one use of a block to its next use, there are always n steps.
The steps since the last use and the steps to the next use are together n. So the block with the
most steps behind it has the fewest steps before it.

**Usual errors.**

- "The block that nobody used for the longest time is the best one to throw out." It is a guess
  about the future, and in a loop that does not fit in memory, it is the worst guess.
- "If a little memory is missing, it costs a little." With 5 of 6 places, all 18 uses read the disk
  (calculated). No measurement of this error was found.
- "What was read once stays in memory." In interviews with 10 students about the cache of a
  processor, some thought this, some ignored the replacement completely, and some thought that the
  places are replaced in turn. The authors looked for errors and did not count them. [Mahmood and
  others](https://peer.asee.org/work-in-progress-exploring-students-misconceptions-of-cache-memories.pdf)
- "LRU is a bad rule." For the list with two favourites, no rule is better than LRU with 5 places
  (calculated).
- "More memory never makes it worse." It is true for LRU, and false for FIFO.

**Candidates.**

- **Before the search: the blocks in a circle, with a hand.** The bright blocks are in memory. With
  LRU and one place too few, the dark block is always directly in front of the hand. What breaks:
  the circle shows one moment. A person cannot see how many reads there were, and with a list that
  is not a loop, the place on the circle says nothing. Sketch: [circle.svg](circle.svg). Passes for
  the question "Why does LRU fail in a loop?".
- **One line for each block, and time to the right.** Each use is the number of its block, in the
  line of this block. A bar shows how long the block stays in memory, and a bar starts with a read
  from the disk. The number of the starts is the number of the reads. In each column, at most as
  many bars as there are places. With LRU and 5 places in the loop, each bar ends one step before
  the next use. With fewer places it ends earlier. No bar reaches the next use until all blocks fit,
  and then all of them do at once. What breaks: with some hundred blocks there are too many lines,
  so the scene must have few. A bar that ends does not say who took the place, so the scene must
  show one such moment slowly. Sketch: [lines-in-time.svg](lines-in-time.svg). Passes.
- **A table with one line for each place and one column for each use.** What breaks: a block has no
  line of its own. In our loop with LRU and 5 places, block 1 stands in place 1, then in place 2,
  then in place 3 (calculated). So nobody can see how long a block stays, and when it is needed
  next. Fails: the next use is the point of the idea, and it is not in the picture.
- **Arcs back to the last use, with a line for the size of the memory.** The height of an arc is the
  number of other blocks used since then. An arc below the line finds its block. One picture shows
  every size of the memory. What breaks: it is true only for LRU. In the loop all arcs have the
  height 5, but with MRU and 5 places, 10 of the 12 uses after the first round find their block and
  2 do not (calculated). Passes for the question "What does more memory change with LRU?".
- **A curve: the reads for each size of the memory.** It shows the sudden fall at the size where the
  whole loop fits. What breaks: it is the result without its reason. Fails: no block and no moment
  is in the picture.

**Evidence.**

- Calculated: with LRU and m places, a block is still there exactly if fewer than m other blocks
  were used since its last use. In a loop of n blocks, there are always n - 1. So for each m below
  n, no use finds its block. A program made the table above for all lists, rules and sizes. The best
  rule was compared with the MRU rule in the loop: the same number for each size.
- Argument, from a paper that compares rules for databases: in a loop, the block that was used last
  is the one that is not needed for the longest time. So MRU is the rule for this pattern if the
  file does not fit in memory, for example for the inner table of a join in a loop. The scan is old
  and was read by a program, so the words can have errors. [Chou and DeWitt
  1985](https://www.vldb.org/conf/1985/P127.PDF)
- Practice: a lecture shows a loop over 5 blocks with a memory of 4 places, as boxes, step by step.
  It says that each use replaces the block that is needed next, that all uses miss with LRU, and
  that 25% miss with MRU. This is the number after many rounds. Our scene has 8 of 18, because the
  first round must read all blocks. [CS 764, lecture
  3](https://pages.cs.wisc.edu/~yxy/cs764-f20/slides/L3.pdf)
- Practice: the operating systems book has a table with one line for each access, and a curve for
  the hit rate. For a loop over 50 pages and a memory of 49, it gives 0% for LRU. [Chapter
  22](https://www.ece.villanova.edu/~rperry/os/ostep/Chapters/22-vm-beyondphys-policy.pdf), an older
  version of the book.
- Practice: a web page for learners has a list of frames and a table with the uses and the faults.
  It gives a list where FIFO has 9 faults with 3 frames and 10 with 4.
  [PAGE//FAULT](https://yss207.github.io/VIZIT-OS-PAGE-REPLACEMENT-FINAL/). Only the text was read,
  not the motion.
- Practice: a circle with a hand exists for another rule, the clock. There, the circle has the 8
  frames, and not the blocks of the loop. [Khuri and Hsu
  1999](https://www.cs.sjsu.edu/~khuri/cse99_b.pdf). Only the text was read. It has no test with
  students.
- Practice: a paper about caches in processors has the closest picture. From its text, a figure has
  one row for each piece of data and time to the right, and the paper counts the stays that lie over
  each moment. With the best rule, a use finds its data if this number never reaches the size of the
  cache. This was found with the search for the structure, "intervals with a limit". The figure
  itself could not be opened. [Jain and Lin
  2016](https://www.cs.cmu.edu/~18742/papers/Jain2016.pdf), read in part.
- Practice: a paper draws the misses for each size of the cache, and calls the sudden fall a cliff.
  Its example, not a measurement: for a loop over 32 MB, LRU has 0% hits with 31 MB and 100% with 32
  MB. [Beckmann and Sanchez
  2015](https://dspace.mit.edu/bitstream/1721.1/101043/1/Sanchez_Talus.pdf), read in part.
- Argument: one list of all data in the order of the last use gives the result of LRU for every size
  at once. [Byrne, a survey](https://arxiv.org/pdf/1804.01972), newest version, read in part.
- Measured, but indirect: two experiments with 93 people compared bars on lines of time with two
  other charts of events. Bars were faster than a chart with slanted lines for comparing times. With
  many types of events, the slanted lines gave fewer errors, and they were faster for patterns over
  many lines of points. The people did not learn anything about memory. Abstract only, it gives no
  numbers: [Tang and others
  2024](https://xjtlu.globalimpact.cn/en/publications/a-comparative-study-on-fixed-order-event-sequence-visualizations-/)
- No study was found that tests pictures of these rules with learners, after four searches. One tool
  for virtual memory planned quizzes and a survey about the whole tool, and its paper has no result.
  [Nestor and
  Yin](https://peer.asee.org/work-in-progress-a-visualization-aid-for-learning-virtual-memory-concepts.pdf)

**Recommendation.** One line for each block, with time to the right. The stay of a block is one
object, and the question "does it stay until its next use?" is the question if a bar reaches a
number. The three things that a person can change (the list, the size, the rule) all change the same
bars. The circle is the best picture for the loop alone, but the last step of the scene needs other
lists. No source that was opened uses this picture to compare rules for learners, so it counts as
new. The closest one is the figure of Jain and Lin.

The colors: a bar has the color of the blocks in "you pay for the jump", and a read from the disk
has the color of the jump. Cream is only for the number of the reads.

Stay correct:

- The same order in each round, one reader, and an empty memory at the start.
- In a join, the outer table also needs a place and reads. The scene counts only the inner table.
- The new block is in use, so MRU takes the block that was used directly before it.
- MRU is as good as the best rule in this loop. It is not good for every list: with 5 places and the
  two favourites, it has 8 reads, and the best rule has 6.
- With 5 places and the two favourites, only one block must go in the whole list, at use 13. LRU
  takes block 3, which nobody needs again. MRU takes block 1. With 3 places, FIFO has fewer reads
  than LRU.
- "Best" needs the future. A database often knows its plan. An operating system sees only the past.

**Check.** A second reader, a program, opened all links again and calculated all numbers again, the
best rule also with a search over all choices. All 72 numbers were right. 17 sentences were too
strong or not exact, and they are corrected above. The page numbers of the two books were not
checked again.
