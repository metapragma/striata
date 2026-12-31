---
section: Operating Systems, Three Easy Pieces, version 1.10, sections 42.1, 42.2 and 42.4, and sections 39.7 and 40.7, pages 515, 546 to 548, 565 to 571 and 581 of the PDF
scenes: [crash-corners]
date: 2026-12-31
---

# A crash between the writes: how to draw each stop

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. Every stop between the writes | All eight disks that a crash can leave, in four columns by the number of finished writes. A line is one write, and its direction says which one. So each order is a way from left to right | Calculated that it is exact. Argument that it is clear | **Open: the flat cube, or six orders in rows.** Taken for the scene: the flat cube |

**No study was found that tests a picture of this idea with learners.** The recommendation is a
reason, not proof.

The owner asked for work without a stop. So the scene uses the recommendation, and the owner can
still change it.

**Question of the scene.** Is there a safe order for three writes?
**Answer.** No. In each order, there is a stop that leaves a wrong disk. If the file is written
last, the fault is only a lost free block.

What the research changed:

- The book and two courses give the cases as a list of texts. A list does not show the orders. So
  nobody can see in it that each order meets a fault.
- The third column of the picture is the proof. Each way goes through one of its three disks, and
  all three are wrong. Nobody has to try the six orders.
- The first plan was a cube in space. The flat cube has the same corners and the same lines, and the
  words on it stay readable.
- The stop with the file and the map, but without block 5, is the most dangerous one. A check of
  the disk compares the map with the files, and both agree. So the check finds nothing.
- After a check, only one kind of fault is left: a file without its words. Then the eight disks are
  four, and one of them is bad. This is the square of the scene `log-first`.

### Example data

Our own data. It has the files of the scene `name-is-a-line`: file 7 is the plan of Ada, and block 5
still has the words of file 4, which Ada has removed.

| Part of the disk | Before | The write |
| --- | --- | --- |
| File 7, its list of blocks | 3 | 3, 5 |
| Block 5, its words | visa, keys | Kyiv to Lviv |
| Map, the entry for block 5 | free | taken |

The eight disks that a crash can leave:

| Finished writes | Ada reads in her plan | The map about block 5 | Result | After a check of the disk |
| --- | --- | --- | --- | --- |
| none | Oslo to Kyiv | free | the old plan | the old plan |
| block | Oslo to Kyiv | free | the old plan | the old plan |
| map | Oslo to Kyiv | taken, but no file has it | block 5 is lost | the old plan |
| file | Oslo to Kyiv; visa, keys | free, but file 7 has it | words of another file, and block 5 looks free | words of another file |
| block, map | Oslo to Kyiv | taken, but no file has it | block 5 is lost | the old plan |
| block, file | Oslo to Kyiv; Kyiv to Lviv | free, but file 7 has it | block 5 looks free | the new plan |
| map, file | Oslo to Kyiv; visa, keys | taken | words of another file | words of another file |
| block, map, file | Oslo to Kyiv; Kyiv to Lviv | taken | the new plan | the new plan |

The six orders, with the wrong stops:

| Order | After one write | After two writes |
| --- | --- | --- |
| block, map, file | fine | lost |
| block, file, map | fine | looks free |
| map, block, file | lost | lost |
| map, file, block | lost | words of another file |
| file, block, map | words of another file | looks free |
| file, map, block | words of another file | words of another file |

## Idea 1: every stop between the writes

**Idea.** To add a block to a file, three parts of the disk must change. A crash can come between the
writes. In each order, some stop leaves the disk wrong. The best order only loses a free block.

**Structure.** Three switches, and each of them goes from "no" to "yes" one time. A state is the set
of the switches that are on, so there are eight states. An operation adds one switch. The states with
these operations are the corners and the edges of a cube. An order of the three operations is a way
of three edges from the empty set to the full set. The same in each state: a rule says which sets are
good. The statement "each order is bad somewhere" means: the good sets do not connect the first
corner with the last one.

**Usual errors.**

- No study was found about learners and the order of writes. The error that we expect is: "there must
  be a right order". It comes from daily life, where most tasks have one.
- "A write that returned is on the disk." The book and the paper below say that it is not: memory and
  the drive keep writes back, and can change their order.
- Programs of experts have this kind of error. A test of 11 applications found 60 weak places, and 7
  of the 11 did not come back correctly from a crash when the order of the writes was not kept
  ([Pillai and others 2014](https://cs.uwaterloo.ca/~alkiswan/papers/alice-osdi14.pdf), practice,
  part). This is about programs and not about people.

**Candidates.**

- Before the search: a cube in space. Each axis is one write, not done or done. A person clicks an
  edge to do a write, or stops at a corner. It has the structure of the idea. But each corner is a
  disk with words on it, and the disks at the back are behind the lines and smaller. The third axis
  carries nothing that a flat picture cannot show. Fails: the flat cube has the same corners and
  lines, and all of its words can be read.
- **The flat cube.** The eight disks stand in four columns: no write, one, two, three. A line up
  writes the block, a level line writes the map, and a line down writes the file. So equal lines are
  the same write. The question "is there a safe order?" becomes "is there a way without a wrong
  disk?", and the third column answers it. Passes. Limits: it does not grow. Four writes give 16
  disks, and the columns get 4 and 6 high. It also suggests that all stops are equally probable,
  and nobody knows this.
- **Six orders in rows.** Each order is a row with the four disks that it goes through. It is easy to
  read, and an order is one object. Passes. Weakness: 24 places for 8 disks, so the same disk is in
  up to 6 rows. The person sees six stories and not that they go through the same three disks.
- A list of the cases with a sentence for each one. This is what the book and the courses do. It is
  exact for "what is wrong after this crash?". Fails for the question about the orders: no order is
  in the list.
- Two lines of time, "sent" and "arrived", with bars. The book has such figures for the journal.
  Passes for the question when a write may start. Fails for our question: one picture has one order.
- The square of `log-first`, with four disks. Two of the three writes only. It is the same picture for
  a smaller problem, so the scene uses the same form: a disk is a corner, and a line is a write.

**Evidence.**

- Calculated: a program listed the 8 sets and the 6 orders with the rules of the table above. 5 of the
  8 disks are wrong. Each order has one or two wrong stops. In the two orders with the file last, the
  only fault is the lost block. The tests of the scene calculate this again in a second way.
- Practice: the book and the courses give the cases as text, without a figure.
  [Copy of the chapter](https://www.ece.villanova.edu/~rperry/os/ostep/Chapters/42-file-journaling.pdf),
  [Bridgeman, course at Hobart and William Smith](https://math.hws.edu/bridgeman/courses/331/s26/inclass/0429-crash-consistency.pdf),
  [CSE 451, Washington](https://courses.cs.washington.edu/courses/cse451/24sp/lectures/notes/cc.html).
  The last one asks only about the three disks with one write.
- Practice: the paper of Pillai and others draws single states after a crash as boxes with the content
  of two files. It does not join them with lines.
- Practice: tools that test file systems use the same structure. With n writes on their way, there are
  2^n − 1 states to test ([paper about FlyTrap](https://www.arxiv.org/pdf/2204.06066), part). The paper
  has no figure of the states.
- Practice: an order that keeps the file last is in real use. With the method "soft updates", the only
  faults after a crash are free blocks that the map does not show as free, and counts of names that
  are too high. Its first rule is never to point to a thing before it is ready
  ([McKusick and Ganger 1999](https://pdos.csail.mit.edu/6.1810/2004/readings/mckusick99softupdates.pdf),
  part).
- Practice, other field: a biology paper about five changes in one gene draws all states as a flat net
  of nodes and lines, and asks which of the 120 orders never pass a worse state. This is the same
  question in the same structure ([Weinreich and others 2006](https://www.brown.edu/Research/Weinreich/WeinreichPublications/Weinreich_etal2006.pdf),
  part).
- Argument: the words on a corner must be readable, and a third axis must carry something new. Both
  are in the general rules of the skill.

The pages were read through a tool that gives a summary with short quotes. The check of the sources
was done by the writer of this file, so it was not independent.

**Recommendation.** The flat cube. First the scene shows one disk in large: the file, block 5 and the
map in one row, and the three writes that wait in the memory. One write goes down, the power fails,
and the person says what Ada reads in her plan. Then this row becomes one small disk, and the other
seven come beside it. The person looks for a way without a wrong disk. At the end, a click on a disk
shows what is wrong there and what a check of the disk can do.

Conditions that the scene must say or keep:

- Each single write is there or not there, never half. The list of file 7 has the numbers of its
  blocks itself, without a block between them.
- "Only the block" is fine for the disk, and the new line of Ada is lost.
- The words in block 5 are old words of any file. They can be from a file of another person.
