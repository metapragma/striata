---
section: Advanced Topics in Types and Programming Languages, section 7.3, pages 247 to 253, section 7.7, pages 279 to 285, and section 8.5, pages 307 to 315
scenes: [lines-to-lines]
date: 2026-12-31
---

# Hidden data: how to draw that no user can tell two modules apart

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. Lines go to lines | All small states of both modules in two rows, and a line between two states with the same meaning. A button moves both ends of each line. The modules look equal to a user if each line lands on a line, and if both ends of each line give the same read | Argument from the structure, a course with the same proof on the same example, and a paper that proves the rule. No test with learners | Not open |

**No study was found that tests a picture of this rule with learners.** The recommendation is a
reason, not proof.

**Question of the scene.** When can no user tell two modules with hidden data apart?
**Answer.** When we can join their hidden states with lines, so that both start on a line, each button
takes each line to a line, and both ends of each line give the same read.

What the research changed:

- The first plan showed one run on both modules. Now the picture has all small states and all lines
  at the same time. A run tests one path. The lines test each step from each state, and this is the
  proof for all runs.
- A job is in the queue one time at most, and there are only two jobs. So there are 5 states with one
  list and 11 states with two lists, and all of them fit on a phone. With queues of two places for any
  letters, there would be 7 and 17.
- The two lists stand in the order of the queue with a bar between them: "x|y". Then the partner is
  easy to find: remove the bar. A real program often keeps the back list in the other order. This does
  not change the rule.

### Example data

Our own data: a queue for the jobs x and y.

| One list | Front list and back list |
| --- | --- |
| empty | `\|` |
| x | `x\|`, `\|x` |
| y | `y\|`, `\|y` |
| xy | `xy\|`, `x\|y`, `\|xy` |
| yx | `yx\|`, `y\|x`, `\|yx` |

- add: puts a job at the end, or at the end of the back list. If the job is there already, nothing
  changes.
- take: removes the first job. With two lists, it removes the first job of the front list. If the
  front list is empty, the back list becomes the front list first.
- first: says which job is the first one.
- The wrong take does not move the back list. It removes the last job of it. Then 2 of the 11 lines do
  not land on a line: those of `|xy` and `|yx`.

## Idea 1: lines go to lines

**Idea.** Users of a module see only the results of its operations, not its data. So two modules with
different data can be equal for each user. To prove it, join their states with lines, and look at one
step from each line.

**Structure.** Objects: two sets of states, one start in each, and a set of lines between them.
Operations: each button maps each state to a state, in both sets. A read maps a state to a value that
the user sees. The same: a pair of states that is joined stays joined, and joined states give equal
reads. The number of the lines at one state is free.

**Usual errors.**

- "The two modules must have the same data inside." This is our own guess of an error. The scene shows
  it first and removes it: "yx" and "y|x" are not equal.
- "Each state has one partner." The queue is the smallest usual example against it: a course writes
  that two pairs of lists are not the same value, but that they stand for the same queue
  ([Cornell textbook](https://courses.cs.cornell.edu/courses/cs3110/2021sp/textbook/fm/alg_spec_tlqueue.html)).
- "Private" is understood in more than one way. A survey with new and experienced developers found
  that the border of private data in C# and Java, the class, is not where most of them expect it
  ([Biddle and others, Canterbury](https://ir.canterbury.ac.nz/handle/10092/3962), measured, only the
  short text was read, and it gives no numbers). For us: the picture shows the inside and the part for
  the user as two separate places.
- Three searches for learner studies about hidden data, about states that stand for the same value, and
  about lessons with this proof gave no study found.

**Candidates.**

- Before the search: a queue as one list at the left and as two lists at the right, and one run that
  moves both. Passes for the first step. Fails for the idea: one run does not show all runs.
- All small states in two rows with lines. Passes. The set of the lines is one visible thing, a button
  moves all of it, and an error is a line that does not land on a line.
- A square with four corners: step and compare, or compare and step. Papers and slides use it. Passes
  for a reader who knows such squares. It shows one step for one pair, and not that all pairs work.
- A table with a row for each state of one module and a column for each state of the other. Passes for
  the set of the lines. Fails for the motion: a step moves a cell in two directions at the same time.
- A game: one player moves in one system, and the other one must answer in the second system. Tools for
  students use it ([Aalborg tool](https://homes.cs.aau.dk/~srba/files/AAEHLOSW:ICTAC:15.pdf), practice,
  no result for learners given). Fails here: a user has no opponent, and our modules have only one
  possible move for each button.

**Evidence.**

- Practice: a course proves that one list and two lists give the same reads. It joins the states where
  the front list and the turned back list together are the one list. Then it shows that the empty queues
  are joined, that each operation keeps this, and that joined queues give the same reads. Its picture is
  a table of one run
  ([Northeastern course, lecture 26](https://khoury.northeastern.edu/~riccardo/courses/csu290-sp09/lect26-obs-equivalence.pdf)).
- Calculated by others: for a language with hidden types, a paper proves both directions. Joined
  modules look equal in each program, and modules that look equal have such a set of pairs
  ([Sumii and Pierce 2005](https://www.kb.ecei.tohoku.ac.jp/~sumii/pub/POPL2005.pdf)). So no set of
  lines found means only that nobody has found it.
- Calculated: a test of the scene runs all sequences of up to seven buttons on both modules and
  compares the reads. It also makes the largest possible set of lines from the reads, without our
  choice, and finds the same 11 lines.
- Measured, indirect: 150 people read large networks. With two columns and lines between them, they
  were worse at the general form of the network than with a table of cells, for example 54% against 86%
  ([Abdelaal and others 2022](https://arxiv.org/pdf/2208.04458)). Those networks had up to 500 points.
  Ours has 16 points and 11 lines without a crossing. So the scene must not get more states.

The pages were read through a tool that gives a summary with short quotes. The check of the sources
was done by the writer of this file, so it was not independent.

**Recommendation.** Two rows of states with lines. Beside them stands the part for the user: four
buttons and the last read of each module. The scene starts with this part alone.

**What the scene must not say.** That no set of lines found is a proof of a difference. Only a run with
two different reads is. Also, that the check of these small queues is the full proof for long queues:
the rule is the same, but the number of the states is not.
