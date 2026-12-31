---
section: Operating Systems, Three Easy Pieces, version 1.10, sections 10.1 and 10.2, and two points from 29.1, pages 134 to 137 and 367 to 372 of the PDF
scenes: [one-writer-many-readers]
date: 2026-12-31
---

# Copies in caches: how to draw what a write does to the other copies

**The question of the scene.** What happens to the other copies when one CPU writes?

**The answer.** In the usual design, they go away before the CPU changes its own copy. So no cache keeps an old number: one CPU writes and is alone, or many CPUs have a copy and only read. If two CPUs write in turns, the one good copy goes back and forth, also if they use two different variables that lie in the same piece of memory.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. One writes, or many read | One row for each CPU, and one column for each step. A cell is a copy, with its number. Celadon is a copy to read, coral is the copy of the one who writes, and an empty cell means "no copy" | Practice for a table with one column for each CPU and letters for the states, from two courses. Calculated that the rule of the picture gives the same trips as a real protocol for all short lists of steps. Argument that it is clear | **Open: the rows are new.** Chosen by the maker of the scene, not by the owner. The map passes for one moment. The table needs letters, and the strip of time does not show each copy. The rows with a line for each trip have more marks for the same answer |

**No study was found that tests a picture of this idea with learners.** One team made a moving picture and planned to ask students for feedback. The paper has no result. The recommendation is a reason, not proof.

The owner can still change the picture.

What a first reader of the scene changed. This was a program, not a person:

- With all eight columns on the screen from the start, a row looked like a cache with eight places. Now a column comes with its step.
- An old number that stands next to the new one looked like a fact. Now the scene says "What if", then the other copies go away, and then the number changes.
- Two counters in one piece now touch, and in two pieces there is a gap between them. Before, one counter alone looked like half of a copy.

What the research changed:

- The first plan was a map: the memory below, and three CPUs above, each with a place for one copy. The copies move. But the main result is a number of trips over time, and a map shows only one moment. The person must remember all pictures before. In the rows, the copy that goes back and forth is one shape that the person sees at once.
- The plan had two variables as a small step. The measured times say that this case is important. In one test, two threads on two CPUs were 4 to 7 times slower than one thread. In another test, different variables in one piece were as slow as one shared variable. So the scene asks its last question about two variables. It is also a new case for the rule.
- The plan had "count at home" as the last step. It is now a note next to the counters that lie apart, because it is the same picture. The plan also names many small locks from section 29.4. They have the same reason, and the scene does not show them.
- The book speaks of copies, but the text of the chapter does not have the words "cache line" or "false sharing". So this part comes from other sources.
- A CPU that is alone with its copy can write without a trip, also for the first time. Older and simpler protocols need a trip there. We take the protocol that most lectures call MESI. Then the rule is visible in the picture: a write needs no trip if the column has only this one copy.
- The scene `queue-without-overtaking` has the same rule for a lock: one writer, or many readers. It has coral for the writer and celadon for the readers, and time goes to the right. This scene uses the same colors and the same direction.

## Example data

Our own data. Three CPUs, A, B and C, use one piece of memory. At the start, it has the number 5, and no CPU has a copy. Each write adds 1. A trip is one request to the memory or to the other caches, with all its answers.

| Step | What happens | Copy of A | Copy of B | Copy of C | Trip |
| --- | --- | --- | --- | --- | --- |
| 1 | A reads | 5 | | | yes |
| 2 | B reads | 5 | 5 | | yes |
| 3 | C reads | 5 | 5 | 5 | yes |
| 4 | B reads again | 5 | 5 | 5 | no |
| 5 | A writes | 6 | | | yes: the other copies go away |
| 6 | A writes | 7 | | | no |
| 7 | A writes | 8 | | | no |
| 8 | B reads | 8 | 8 | | yes |

Together 5 trips for 8 steps. Without the rule, B and C would still have the 5 after step 5, and if B reads then, it gets an old number.

Now two counters, x and y. They start at 0. A adds 1 to x four times, and B adds 1 to y four times.

| Where x and y lie | Order of the writes | Trips |
| --- | --- | --- |
| in one piece | in turns: A, B, A, B, ... | 8 |
| in one piece | A four times, then B four times | 2 |
| in two pieces | in any order | 2 |

Here, each "add 1" is one atomic step. If a program first reads and then writes, MESI needs 15, 3 and 2 trips in the three rows. The scene counts writes, and so it says "8 writes" in its question.

In the last step, the person makes a list of up to 8 steps. Each step is one of six: A, B or C, and read or write.

### The rule for a trip

- A read needs a trip only if this CPU has no copy.
- A write needs a trip if this CPU has no copy, or if another CPU has one.
- After a write, only this CPU has a copy. After a read, this CPU has a copy, too, and all others keep theirs.

The rule is exact as long as no copy leaves its cache for another reason. See the next part.

### What is left out

- **Another way to repair the copies.** The book names two ways: the other caches throw their copy away, or they get the new number. The scene shows the first one.
- **A copy that leaves because the cache is full.** Then a read needs a trip again. A write can need one, too: the last CPU with a copy does not know that it is alone now. The scene has at most two pieces of memory, and there is always room for them.
- **Other designs.** A [patent](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/7143245) describes a design that moves a changed copy to the reader and keeps none. The scene shows the usual design, in which both have a copy after the read.
- **The number in the memory.** After a write, the memory can keep the old number for some time. The CPU that has the new number gives it away when another CPU asks. The picture shows only the copies.
- **A write that waits inside its CPU.** A CPU can put a write into its own small buffer first and go on. The other copies go away a little later. So two threads can see the steps of each other in a strange order. The rule is about the copies, not about this buffer.
- **A copy that goes away a little later.** Some CPUs confirm the message first and remove the copy a moment later ([a lecture in Utah](https://users.cs.utah.edu/~aburtsev/cs5460/lectures/lecture13-memory-ordering/lecture13-memory-barriers.pdf), [a summary of a paper](https://dannas.name/2020/06/19/memory-barriers)). In this moment, a CPU can still read the old number. Locks, or barriers, make a program correct here.
- **A lock is still necessary.** To add 1, a CPU reads, adds, and writes. Two CPUs can both read the 5, and then both write a 6. All copies are right, and one step is lost. This is the scene `lost-update`. Our scene says it with its own last column, in which A and B both have the 8. In our scene, each write adds 1 as one step, as an atomic instruction does.
- **Count at home.** The book has a counter in which each CPU counts in its own place, and brings the sum to the shared one from time to time. In our table, this is the row "in two pieces", and at most one more trip each time a CPU brings its sum. In the code of the book, the home counters are neighbours, so they can still lie in one piece. In the scene, x and y are such counters as soon as they lie in two pieces, and a note says that somebody adds them now and then.
- **How long a trip takes.** It depends on the machine. The scene counts trips and does not give a time. A note has one measured result.

### How to read this file

- The sources were read with a tool that gives text and quotes, not the pictures of a page. If a page has a drawing, we know only its labels and the words about it. "(part)" means that only a part was read.
- "Calculated" means that a small program of ours went through the steps in two ways: with the rule above, and with the four states of the protocol MESI. The tests of the scene do it again.
- "Piece of memory" is a cache line. On the machines in our sources it has 64 bytes.

## Idea 1: One writes, or many read

**Idea.** Each CPU can keep its own copy of a small piece of memory. In the usual design, all other copies go away before one CPU changes its own copy. So no cache keeps an old number, and CPUs that write in turns must send the piece back and forth.

**Structure.** There is a set of CPUs that have a copy. A read adds one CPU to the set. A write makes the set as small as it can be: only the writer is in it. What stays the same: all copies in the set have the same number, and nobody writes while two are in the set. The cost is the number of changes of the set. A set that changes over time is a table of rows and steps, and a change is an edge between two columns.

**Usual errors.**

- "If two threads use different variables, they do not disturb each other." The unit is the piece and not the variable. A course says that caches do not know variables at all ([Virginia Tech](https://courses.cs.vt.edu/cs3214/fall2024/questions/falsesharing), practice). No study was found that counts this error with learners.
- "To share is slow." Each reader pays one trip. Then it reads without a trip until somebody writes. This follows from the rule. [A tutorial](https://coffeebeforearch.github.io/2019/12/28/false-sharing-tutorial.html) says that reading together should not be slow, but it did not measure it (practice).
- "If the caches agree, no lock is needed." The book shows two CPUs that take the same element of a list, and says that programs still need locks (practice).
- "A lock repairs old copies." A course asks if a lock would solve the problem, and answers "no": it comes from the copies ([Stanford 2025](https://gfxcourses.stanford.edu/cs149/fall25content/media/cachecoherence/14_coherence.pdf), practice).

**Candidates.**

- Before the search: a map with the memory below and three CPUs above, each with a place for one copy. A read brings a copy, and a write makes the others go away. A number counts the trips. See the sketch `map.svg`. It is easy to learn, because it looks like the machine. But it shows one moment. Whether a write needs a trip can be seen, but how the copy goes back and forth is only in the memory of the person. Passes for the question "Who has a copy now?".
- One row for each CPU, and one column for each step. See the sketch `rows-over-time.svg`. A cell is a copy, with its number. The rule is a look: for each piece of memory, a column has one coral cell alone, or only celadon cells, all with the same number. A read adds a cell to the column. A write leaves one cell. A copy that stays is a line of cells, and each change of these lines costs a trip. Two writers in turns make a zigzag, and this is the shape to remember. Three weak points. A trip itself is not drawn, only its result, so in the scene, the word "trip" stands below the column, and a number counts these words. All steps look equally long, but a trip takes much more time than a read of the own copy. And the memory is not drawn, so the first number comes from nowhere. Passes.
- The same rows, with a line for each trip: from the CPU that gives the number to the CPU that gets it. It shows where a number comes from. But a write of a CPU that has a copy already gets no number. It only sends the other copies away, so this trip needs a second kind of line. The word "trip" is the same for both. It has more marks for the same answer. Passes.
- A table with one line for each step, and one column for each CPU, with letters for the states: M, S and I. Two courses use it ([Stanford 2020](https://gfxcourses.stanford.edu/cs149/fall20content/media/cachecoherence/10_coherence.pdf), [Cornell](https://www.cs.cornell.edu/courses/cs3410/2025sp/lectures/22-cachecoherency.pdf), practice). It has the same structure as the rows. But a person must first learn the letters, and nothing is visible as a shape. Fails: the rows show the same without codes.
- A diagram of the states of one copy, with arrows for reads and writes. Stanford and Cornell have it. It is the rule of one cache, and the other caches are only labels on the arrows. The rule "alone, or only readers" is about all caches together, and it is not in the picture. Passes for the question "What does one cache do when a message comes?".
- A line of time that is cut into parts: in one part one CPU writes, in the next part some CPUs read. Two courses have it, with the names of the CPUs in each part ([Stanford 2020](https://gfxcourses.stanford.edu/cs149/fall20content/media/cachecoherence/10_coherence.pdf), [Wisconsin](https://pages.cs.wisc.edu/~david/courses/cs752/Fall2015/private/Notes/CS757Spr12/11coherence1.txt), practice, only the labels). It shows the rule as one row. But who has a copy is a list of names, so a copy that stays over two parts is not one thing. Fails: the rows show the same, and also each copy.
- One token for each CPU. To read, a CPU needs one token. To write, it needs all of them. The rule is then a sum that never changes. This is ours, and we did not search for it. It explains well why a write must wait for all others. But the tokens are one more thing that the idea does not have in most machines. Passes for the question "Why can nobody read while one writes?".

**Evidence.**

- Practice: up to 60 students used a simulator with up to three levels of caches and the four states. The paper counts the runs, and it has no test of what the students learned ([Córdoba](https://scispace.com/pdf/teaching-the-cache-memory-coherence-with-the-mesi-protocol-38j3pc744r.pdf)).
- Practice: a team made an animation with three processors, a small table for each cache, and letters for the states. A person can go forward and back. They planned to ask students for feedback, and the paper has no result ([Jaume I University 2011](https://lorca.act.uji.es/project/ccp/inted2011_coherence.pdf)).
- Measured, but for another idea: 10 students thought aloud about one cache. They had errors about which bytes are in a piece, for example that a piece always starts at the address that was asked for ([ASEE, work in progress](https://peer.asee.org/work-in-progress-exploring-students-misconceptions-of-cache-memories.pdf)). So the scene says this before its question: a cache copies whole pieces.
- Practice: courses teach the rule with these words: one processor may read and write, or some processors may only read ([Stanford 2025](https://gfxcourses.stanford.edu/cs149/fall25content/media/cachecoherence/14_coherence.pdf), [Wisconsin](https://pages.cs.wisc.edu/~david/courses/cs752/Fall2015/private/Notes/CS757Spr12/11coherence1.txt)).
- Practice: a write to a copy that nobody else has needs no message. Stanford says it for the state "modified", and for the state "exclusive" of MESI.
- Measured on machines, not with people: two threads that add in two variables of one piece needed 22 to 40 seconds on two cores. One thread needed 5.5 seconds. With the variables apart, two threads needed 2.9 seconds ([Zhao and others 2011](https://commit.csail.mit.edu/papers/2011/zhao-vee11-cache-contention.pdf), table 1, two processors with 4 cores each). A lecture has 14.2 seconds against 4.7 seconds for 8 threads on 4 cores (Stanford 2025). A tutorial has 7.8 against 1.8 milliseconds for 4 threads, and the machine is not named. So the size of the loss depends on the machine, but all three show a loss. In the tutorial, one shared variable needs 7.7 milliseconds, so different variables in one piece are not better. On one core, the two threads of the first test needed about 5.8 seconds, close to one thread.
- Practice: the book measures one counter with a lock. One thread needs about 0.03 seconds for a million steps, and two threads with a million steps each need more than 5 seconds ([copy of the chapter](https://www.ece.villanova.edu/~rperry/os/ostep/Chapters/29-threads-locks-usage.pdf), part). It does not say why.
- Practice: the book names the two ways to repair the copies, and says that programs still need locks ([copy of the chapter](https://www.ece.villanova.edu/~rperry/os/ostep/Chapters/10-cpu-sched-multi.pdf), sections 10.1 and 10.2).
- Calculated: for all 55,986 lists of 1 to 6 steps, the rule above and the protocol MESI need the same trips and leave the same copies. In no list is there a writer together with another copy, or two copies with different numbers. The independent check wrote its own MESI and got the same.
- Argument, ours: the rows are clear because the rule is a look of one column, and the cost is the number of changes between the columns.

**Recommendation.** The rows over time. The reason is the structure: the question asks what happens to the set of copies when one CPU writes. In this picture, the set is one column, and what a write does is the difference between two columns. The map shows the set, too, but the difference is gone after the move. For two counters in one piece, the result is about 8 steps together, so the picture must show 8 steps together.
