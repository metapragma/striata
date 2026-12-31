---
section: Operating Systems, Three Easy Pieces, version 1.10, sections 28.8, 28.12 to 28.14 and 28.16, pages 353 to 354 and 357 to 364 of the PDF
scenes: [spin-or-sleep]
date: 2026-12-31
---

# How to wait for a lock

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. A spin costs as much as the wait, and a sleep has a fixed price | Rows of time. Below the row of the thread that has the lock, one row for each way to wait, all at the same time | Calculated that the numbers are right. Argument that it is clear | **Chosen: rows of time**, as recommended. The owner can still change it |

**No study was found that tests a picture of this idea with learners.** The recommendation is a reason, not
proof.

What the research changed:

- Before the search, the scene had only two ways: spin or sleep. New is the third one: spin for as long as a sleep costs, and
  then sleep. It is the answer to the real problem: nobody knows how long the wait will be.
- The chapter of the book has this mix (section 28.16), but it gives no number for how good it is. The number "never more than 2 times the
  best" comes from the theory of "rent or buy", and we calculated it again.
- "Do not spin on one CPU" is not a rule about the length of the wait. It is another reason: the one who waits keeps the CPU from the one
  who could end the wait. So this has its own step.
- The plan for this scene also had a slow disk and a fast device. They are the same choice with other objects. The scene
  leaves them out, so that one object, the lock, stays the same from the start to the end.

### Example data

The data is our own. Ada has the lock, and Ben needs it, too. With two CPUs, Ben asks for it at the time 0 for the first time. The kernel needs 2 ms for one change on a CPU.
Real kernels need only microseconds, but then nobody could see a change next to a turn. The scene says that they are faster.

With two CPUs, Ada works on CPU 1, and Ben waits on CPU 2. Lost is the time in which CPU 2 spins or changes:

| Ada still needs | Ben spins | Ben sleeps | Spin 4 ms, then sleep | The best |
| --- | --- | --- | --- | --- |
| 1 ms | 1 ms | 4 ms | 1 ms | 1 ms |
| 2 ms | 2 ms | 4 ms | 2 ms | 2 ms |
| 4 ms | 4 ms | 4 ms | 4 ms | 4 ms |
| 5 ms | 5 ms | 4 ms | 8 ms | 4 ms |
| 10 ms | 10 ms | 4 ms | 8 ms | 4 ms |

If Ada needs 10 ms, Ben has the lock at 10 ms after a spin, and at 12 ms after a sleep. But with the sleep, the music gets 8 ms on
CPU 2.

With one CPU, the timer stops Ada at the time 0, and Ada needs 2 ms more. A turn takes 10 ms.

| Time | Ben spins | Ben sleeps |
| --- | --- | --- |
| 0 to 2 | Timer | Timer |
| 2 to 4 | Ben spins | Ben goes to sleep |
| 4 to 6 | Ben spins | Ada, and lets go at 6 |
| 6 to 12 | Ben spins | Ada works on |
| 12 to 14 | Timer | Ada works on |
| 14 to 16 | Ada, and lets go at 16 | Timer |

The difference is 10 ms: exactly the turn that Ben spins away.

## Idea 1: A spin costs as much as the wait, and a sleep has a fixed price

**Idea.** A thread that waits for a lock can ask again and again, or it can sleep. To ask costs the CPU for the whole wait. To sleep
costs two changes, also if the wait is long. So the length of the wait decides. If the length is not known, spin for as long as a sleep
costs, and then sleep. And if the thread with the lock needs this CPU, do not spin at all.

**Structure.** Without the words of the topic: there is a wait with an unknown length. One way to wait has a price for each moment, and the
other way has one fixed price. A person can change from the first way to the second at any moment. Objects: the one who has the
lock, the one who waits, the CPUs, the time. Operations: let go, spin, go to sleep, wake up. The same: the fixed price. In
mathematics, this is the question "rent or buy": rent skis for each day, or buy them one time
([Ski rental problem](https://en.wikipedia.org/wiki/Ski_rental_problem)).

**Usual errors.**

- "To spin is always a waste." We expect it after a first lesson on locks. It is false for a short wait on another CPU. No study found.
- "A thread that sleeps costs nothing." We expect it, because nothing seems to happen. The two changes cost CPU time. No study found.
- "The timer does not stop a thread that has a lock." In one study, 15 students answered yes-or-no questions and gave reasons. Some of them seemed to think so
  ([Li, Zhao and Kraemer, 2010](https://www.ppig.org/files/2010-PPIG-22nd-Li.pdf), observed, no count, parts read). The step with one CPU shows the opposite.

**Candidates.**

- Before the search: one CPU as a wheel that turns while Ben spins. Fails: a motion shows that Ben is busy, but not how much time it costs.
- Rows of time, one for each way to wait, all below the same row of the thread that has the lock. Passes. The cost is a length, the end
  of the wait is one line through all rows, and with one CPU the row shows why the spin itself makes the wait longer. Limits: it shows one length of the wait at a time, so a person
  must change the length to see the rule.
- The lost time as a line over the length of the wait: a line that rises for the spin, a flat line for the sleep, and a step for the mix.
  Passes for the rule "at most 2 times", because all lengths are there at once. Fails for the reason: nobody sees a CPU, a lock or a
  change in it, and it has no place for the case with one CPU.
- Rules in words and code, as in courses: spin if the wait is shorter than the changes
  ([slides of a course](https://donporter.github.io/courses/comp630/s24/slides/sync.pdf),
  [a handout of another course](https://cs.nyu.edu/~mwalfish/classes/24fa/lectures/handout06.pdf), practice). Fails for our question: a person must believe the rule.
- From another field: rent or buy ([lecture notes](https://www.cs.cmu.edu/~15850/notes/lec26.pdf), practice). The notes have the rule and the proof, and no drawing of it.
  We take the structure, not the skis: a second story would need its own names.

![Rows of time: one row for each way to wait](ways-to-wait.svg)

![The lost time over the length of the wait](cost-of-the-wait.svg)

2D is enough. A third axis would carry no information.

**Evidence.**

- From the [book](https://pages.cs.wisc.edu/~remzi/Classes/537/Fall2021/Book/threads-locks.pdf): with one CPU, a thread that waits
  can spin for a whole turn while the thread with the lock does not run. With more CPUs, a spin works well enough if the lock is held only for a short time
  and there are about as many threads as CPUs. A lock can spin first and then sleep. The book does not promise that this is
  faster: each system must try it.
- Calculated: if a sleep costs P, then "spin for P, then sleep" costs at most 2P, and it costs more than the best choice only if the wait is longer than P.
  The best choice then costs P. So it is never more than 2 times as much. If the wait can have any length, no other fixed
  limit has a better guarantee: a limit L costs up to (L + P)/L times the best if L is below P, and up to (L + P)/P times if it is above. The
  [notes above](https://www.cs.cmu.edu/~15850/notes/lec26.pdf) prove a similar rule for whole days: buy one day earlier, and the factor is a little less than 2.
  The unit test of the scene tries our rule for many lengths.
- Measured, by others: a study of 1991 compared seven ways to wait. To sleep at once, the usual way, was poor compared to the ways that mix a spin and a
  sleep ([Karlin and others](https://www.cs.princeton.edu/research/techreps/24), only the summary read, and it gives no numbers).
- Practice: the mutex of Linux spins only while the thread with the lock runs and no more important task needs the CPU. If not, it sleeps
  ([the documents of the kernel](https://docs.kernel.org/7.1/_sources/locking/mutex-design.rst.txt)). So "do not spin on one CPU" is a case of a wider rule: do not spin if Ada does not run.
- Rules from `references/learning-rules.md`: ask for a guess before the answer, and show the wrong case next to the right one.

**Recommendation.** Rows of time. Order: a short wait, first with a spin and then with a sleep; a long wait, with the question "should Ben spin, or
sleep?"; only one CPU, where the spin keeps Ada away from the CPU; a wait of unknown length, with the mix, first for a short wait, then for a long one, and
then for the worst one. At the end, the person changes the length of
the wait and sees which way is the best.

The colors are the same as in the scenes before: coral has the lock first, celadon waits for it, and a bright color means "has the lock".

**Stay correct.**

- For waits of any length, "never more than 2 times the best" is true only if the spin is as long as the price of a sleep. The scene says that the
  4 ms are this price.
- "The best" is the best choice of a person who knows the future. No real lock can do it each time.
- With more threads than CPUs, a spin also keeps other work away from the CPU, even if Ada has a CPU. The scene shows this with the music, but only
  one thread waits for the lock.
- To wake Ben up, the CPU of Ada also has some work. The scene counts only CPU 2.
- A lock with two phases is not the "two-phase locking" of databases.

## Check of this file

A second reader, who did not write this file, opened each linked source again and calculated the example data with an own script. The tables were
right. Eight sentences here and in the scene were not exact or had no source, and all are corrected. A third reader checked the corrected text and found seven smaller faults. They are
corrected, too, except that two short captions still have no verb. The reader saw the sources mostly as summaries of
the pages. After that, another reader compared the sentences of the scene and the page numbers with
version 1.10 of the book.

The chapter of the book was read in a copy on the web from 2021.
