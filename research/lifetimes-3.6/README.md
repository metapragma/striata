---
section: Advanced Topics in Types and Programming Languages, sections 1.4, 3.6 and 3.7, pages 30 to 36, 124 to 125 and 127 to 132
scenes: [old-and-new-overlap]
date: 2026-12-31
---

# Lifetimes: how to draw blocks that nest and values that overlap

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. In a loop, the old state must stay until the new one is ready, so their lives overlap. Two blocks nest or are separate, so each old state stays to the end | Bars over time. The height of a bar is the place of the box in memory. The part in which the box is needed is bright, the part in which it only waits is dark | Argument from the structure, and a calculation: with a box in each round, 5 rounds need 6 boxes with blocks and 2 without. One tool draws memory in this way, but no test with learners was found | Open: two pictures pass for the question "do they overlap?". Sketch: [sketch.svg](sketch.svg). The maker of the scene took the recommendation |

**No study was found that asks learners about lives in memory.** One test about intervals of time is indirect
evidence: for the question if two intervals overlap, a picture that we did not take was better than bars (see "Points
in a triangle" below). The recommendation is a reason, not proof.

**Question of the scene.** Why does a loop need more and more memory if each block frees its box?
**Answer.** The new state is made while the old one is still needed. So the block of the new box starts inside the
block of the old box. A block cannot end before the blocks in it, so each old box waits until the loop ends.

What the research changed:

- Before the search, the plan had three pictures: arcs over a time line, a staircase with one row for each state, and
  a stack. Now they are one picture: the height is the place in memory. A place that is used again is then one row
  with many bars, and the most boxes at one moment is the height of the pile.
- The sentence "blocks always need one box for each round" is not true in general. It is true if each round makes its
  own box and starts the next round in this block. The section below has the exact limits.
- There are two repairs: free the old box after its last read, or copy the new state into the old box. The copy
  has a cheaper form: two boxes that change their roles need no copy.

### Example data

Our own data. A program adds the numbers 3, 4, 2, 5 and 1. Each total has its own box, as if a total were a large
table. The first box has 0. Round `i` makes a new box, reads the old total, and writes the new one.

| Box | Total | Made in | Last read in | Place with blocks | Place, freed after the last read |
| --- | --- | --- | --- | --- | --- |
| 0 | 0 | before the loop | round 1 | 0 | 0 |
| 1 | 3 | round 1 | round 2 | 1 | 1 |
| 2 | 7 | round 2 | round 3 | 2 | 0 |
| 3 | 9 | round 3 | round 4 | 3 | 1 |
| 4 | 14 | round 4 | round 5 | 4 | 0 |
| 5 | 15 | round 5 | after the loop | 5 | 1 |

A new box always takes the lowest place that is free.

| Way | Boxes at one moment, 5 rounds | n rounds | Copies |
| --- | --- | --- | --- |
| A block for each new box, and the next round runs in it | 6 | n + 1 | 0 |
| Free each box after its last read | 2 | 2 | 0 |
| A block for the new box that ends in the round, and before its end the new total is copied into the old box | 2 | 2 | n |

## Idea 1: blocks nest, but old and new overlap

**Idea.** A block frees its box when it ends, and a block ends after all blocks in it. So the lives of two boxes nest,
or they are separate. In a loop, the new state is made from the old one. For a moment both are needed, and after it
only the new one. These two lives overlap, and none is in the other. If each round makes its own box in a block, the
old box must stay until the new one goes. Then the same is true for the next round, and so on.

**Structure.** Objects: boxes with a start, a last read and an end, and places in memory. Operations: make a box, read
it, free it. What stays the same: a box never changes its place while it is alive, and at each moment a place has at
most one box. Never more than two states are needed at the same moment. With blocks, a box can go only if no box is
above it. So the picture needs both the time and the place: the time shows the overlap, and the place shows the hole
that blocks never leave.

**Usual errors.**

- To think that a box goes when nobody needs it. The end of a block is not the last read. No study was found about
  this.
- To think that the old state can be changed in its place. If one cell of the new state needs many cells of the old
  one, a cell that is changed too early gives a wrong result. The text of one course assignment about a grid says that
  all births and deaths happen at the same moment, so it uses two versions of the grid and copies the new one into the
  old one ([Stanford CS 106X,
  2012](https://web.stanford.edu/class/archive/cs/cs106x/cs106x.1132/handouts/07-Assignment-1-Life.pdf), practice). It
  does not say how often students get this wrong.
- Near to this: in interviews with 11 students at one university, 10 of them analyzed, some thought that a new object
  gets no memory, or that a variable without an object has the memory already ([Kaczmarczyk and others
  2010](https://www.academia.edu/503262/Identifying_student_misconceptions_of_programming), measured, without the
  number of students for each error; we read the first two thirds). This is about the start of a life. The part that
  we read has nothing about its end.

**Candidates.**

- Before the search: arcs over a time line for two uses of each value. Arcs that cross are lives that overlap, and a
  stack is a set of arcs that do not cross. Then the loop as a staircase, and then blocks. Passes for the question if
  two lives nest. Fails for the number of boxes: a person must count the arcs over one moment, and no place in memory
  is visible.
- Bars over time, the height is the place in memory. Passes. The overlap is where two bright parts stand above each
  other. A block cannot end before the blocks in it, and in the picture this means: no hole under a bar. A repair
  makes such a hole, and the next box uses it.
- Bars over time, one row for each box. Passes for the question if two lives overlap. Fails for the repair: a place
  that is used again looks the same as a new place, so the number of boxes is not visible as one thing.
- A pile of boxes that moves, one moment after the other. Passes for the rule "only the top can go". Fails for the
  question of the scene: one moment shows that both boxes are there. It does not show that the old one is done first
  and the new one goes on.
- Points in a triangle: each life is a point, and its start and its length give the place of the point. In one test
  with about 258 first-year students and general intervals of time, the scores with the triangle were better in 7 of
  12 questions about one relation of two intervals, and "overlaps" was one of them. Bars were better in one of the 12,
  and for the start and the end of an interval ([Qiang and others 2014](https://qiang-yi.github.io/pubs/QY_JVLC.pdf),
  measured; there was a training first; we read the first two thirds). This speaks for the triangle. But it fails for
  our question: the place in memory has no room in it, and a person must learn the triangle first.
- A line of the memory in use over time, as a curve. Passes for the growth. Fails for the reason: it does not show
  which box waits.

**Evidence.**

- Calculated: we stretched the lives until all of them nest, and tried each way to do this for 1 to 5 rounds. If only
  the end of a life can move, the best is n + 1 boxes for n rounds. The reason: each end must wait for the next one.
- Calculated, a limit: if the start of a life can also move to an earlier time, 5 rounds need only 3 boxes, and the
  number grows like the logarithm of the rounds. But then a box is made long before its round, and the rounds do not
  run the same code. So the scene must say "if each round makes its box".
- Practice, the same problem in papers: a system with regions frees memory in the order of a stack, because the lives
  are the same as the blocks in the text. A later system lets lives overlap freely, and it makes a box as late and
  frees it as early as possible ([Aiken and others
  1995](https://www.microsoft.com/en-us/research/wp-content/uploads/1995/06/afl-pldi95.pdf); we read sections 1 to 4).
- Practice, the second repair: a report on a compiler for ML uses a game on a grid with many generations. All
  generations in one region waste memory, it says, and one region for each generation on the stack is no better: this
  is our pile. So it uses two regions, resets the old one, and copies the new content into it ([Tofte and others
  1997](https://di.ku.dk/forskning/Publikationer/tekniske_rapporter/tekniske-rapporter-1997/97-12.pdf); we read the
  first third).
- Practice, in a language like C with safe memory: in a loop that never ends, for example in a server, the order of a
  stack can need memory without a limit. One repair is a pointer with only one owner, which can be freed at any point
  ([Swamy and others, the journal version of a paper of 2004](https://www.cs.umd.edu/projects/PL/cyclone/scp.pdf); we
  read sections 1 to 3).
- Practice, a language of today: in Rust, the variables of a block are dropped in the reverse order of their creation,
  and a call can drop one of them earlier ([The Rust Book, chapter
  15.3](https://doc.rust-lang.org/book/ch15-03-drop.html)).
- Practice, the recommended picture: a tool for the memory of programs draws each block as a rectangle. The time goes
  to the right and the address goes up ([Moreta and Telea
  2007](https://webspace.science.uu.nl/~telea001/uploads/PAPERS/VisSoft07/paper.pdf)). It names one fault: if small
  blocks are not visible, others seem to hang in the air. In our picture, a bar over a hole is the thing to see, so no
  small box may be missing. Its test with 20 to 25 people was only about the shade of the rectangles.
- Practice, a near picture: a tool for the memory of graphics processors draws the amount over the time, with one
  color for each allocation ([PyTorch 2023](https://pytorch.org/blog/understanding-gpu-memory-1/)). There, the height
  is an amount and not a place.
- Calculated, from the definitions of a paper: if each value is an arc from its start to its end, one stack can hold
  all values if, and only if, no two arcs cross. One queue can hold them if, and only if, no arc lies inside of
  another one, and arcs with a common end do not count as inside ([Heath and Rosenberg
  1992](https://courses.cs.vt.edu/cs5974/Fall2022/Resources/HeathPapers/HeathRosenberg_SIAMJComput_1992.pdf); we read
  the first half). Without blocks, each box of a loop overlaps the next one, and none is inside of another. So they
  fit a queue: the first in is the first out.

**Recommendation.** The bars with the place as the height. First two blocks: the last to start is the first to end,
and a box under another one cannot go. Then one round of the loop, up to the moment where the old box is done and the
new one stands on it. Then the question how many boxes five rounds need, and the pile grows to 6. Then the two repairs
on the same bars: the dark parts go away, and in a second run each new box takes the lowest free place; or the new
total goes down into the old box. At the end, a person chooses the way and the number of rounds.

**What the scene must not say.** That blocks need n + 1 boxes for each program: a program that makes two boxes before
the loop needs only two. That a copy is always necessary: two boxes of the same size can change their roles. That a
box can always be freed after its last read: somebody must know which read is the last one, and this is what linear
types are for. That a total in a small number needs a box in memory: the example stands for a large state.
