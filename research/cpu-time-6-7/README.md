---
section: Operating Systems, Three Easy Pieces, version 1.10, sections 2.1 and 6.1 to 6.3, pages 29 to 30 and 78 to 86 of the PDF, and sections 7.2 to 7.7 and 7.9, pages 95 to 103 of the PDF
scenes: [who-stops-it, short-first]
date: 2026-12-31
---

# The time of a CPU: who has it, and who gets it next

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. The kernel does not run while a program runs | One row for the kernel and one for each program. Time goes to the right, and exactly one row has a piece at each time | Calculated that it is exact. Argument that it is clear | **Chosen: one row for each holder**, as recommended. The owner can still change it |
| 2. A long job in front makes all others wait | One row for each job, in the order of the queue: first the waiting, cut into the jobs in front, and then its own work | Calculated that it is a full proof. Argument that it is clear | **Chosen: rows in the order of the queue**, as recommended. The owner can still change it |

**No study was found that tests a picture of one of these two ideas with learners.** Both
recommendations are a reason, not proof.

What the research changed:

- The kernel had its own row before the search, too. New is that the empty place in this row is the
  answer to the question.
- The first scene does not show how the CPU changes its mode, or how the registers are saved. This is a
  different idea: how the switch is done.
- The timer of the scene rings one time, and the kernel sets it again before each program. In the book, and on
  many systems, it rings again and again. The scene says "here", because it shows only the first way. With a timer that rings one time, each program
  gets at most 10 ms, and the picture is regular.
- "Nobody can stop it" is true only if no device rings. A key brings the kernel back, and the scene shows this
  one step before. So the condition stands beside the question and in the answer. The book says that only a
  restart helps on a system where programs must give the CPU back (section 6.3).
- An error brings the kernel back only if the CPU sees it, for example a division by zero. An endless loop is a
  bug, but for the CPU it is not an error. The scene says both, because the words are easy to confuse.
- A real kernel needs microseconds. In the picture it needs 2 ms, because a true piece is thinner
  than a pixel. A text says so.
- For the second idea, the book has the averages and an everyday reason (the fast line in a shop), but not the
  proof. The second scene shows the proof: a swap of two neighbours changes only one waiting block.
- "Short first" is the best order only with conditions. The jobs are all there at the start, their
  lengths are known, and they only use the CPU. If a job comes later, compare the time that is **left**.
  With turns, or if a running job is stopped, the price of a change also counts.
- The best order for the average can be unfair: with an endless row of short jobs, a long one never
  runs. The chapter says that a schedule can be fast and unfair, but it does not name this case for short first.

### Example data

The data is our own.

**Idea 1.** Two programs and the kernel. The kernel needs 2 ms for each decision. The music calls
after each 5 ms of its own work, and the game after each 7 ms. The timer rings after 10 ms.

| Run | Pieces, in ms |
| --- | --- |
| The game loops, no timer | kernel 0 to 2, music 2 to 7, kernel 7 to 9 (call), game 9 to the end of time |
| The game loops, with a timer | the same, but the game ends at 19, kernel 19 to 21 (timer), music 21 to 26, kernel 26 to 28 (call), game 28 to 38, kernel 38 to 40 (timer), and then the music again |

**Idea 2.** Three jobs that are all there at the start. The numbers are minutes.

| Job | Video | Photo | Mail |
| --- | --- | --- | --- |
| Work | 7 | 4 | 1 |

| Order | Done after | Average |
| --- | --- | --- |
| Video, Photo, Mail | 7, 11, 12 | 10 |
| Video, Mail, Photo | 7, 8, 12 | 9 |
| Photo, Video, Mail | 4, 11, 12 | 9 |
| Photo, Mail, Video | 4, 5, 12 | 7 |
| Mail, Video, Photo | 1, 8, 12 | 7 |
| Mail, Photo, Video | 1, 5, 12 | 6 |

The last job is always done after 12 minutes. One job comes after 4 minutes, while the video runs and
has 3 minutes left. The times are measured from the moment when a job comes.

| The new job | It goes first | The video goes on |
| --- | --- | --- |
| Mail, 1 minute | video 8, mail 1, average 4.5 | video 7, mail 4, average 5.5 |
| Photo, 4 minutes | video 11, photo 4, average 7.5 | video 7, photo 7, average 7 |

In turns of one minute, in the order Video, Photo, Mail: they start after 0, 1 and 2 minutes, and they are
done after 12, 9 and 3. The average is 8. Without turns, the same order gives 10, and short first gives 6. So
turns help here. With three jobs of equal length, turns make the average larger.

## Idea 1: The kernel does not run while a program runs

**Idea.** The kernel is code, and it needs the same CPU as the programs. So while a program runs, the
kernel can do nothing, and something must bring it back: a call, an error, or a device that rings. The
timer is the device that always rings.

**Structure.** Without the words of the topic: one token and several holders. Only the holder can act,
and only the holder can give the token away. One of the holders is the only one that may choose. So the
one who chooses must first order an alarm that takes the token from anybody. Objects: the holders, the
token, the time. Operations: give the token, order the alarm, ring. The same: at each time there is
exactly one holder. In mathematics, this is a cut of a line into pieces, with a holder for each piece.

**Usual errors.**

- "The kernel watches the programs all the time and stops a bad one." We expect this error, because
  many drawings put the kernel below or above the programs, as a layer that is always there. After three
  searches: no study found that measures it.
- "The kernel asks the devices again and again." In one class, the correct answers to a question about a disk
  fell from 41% to 29% after a discussion, and most students chose that the kernel asks. In the final exam of
  the course, 81% chose the ring for a disk, and 62% could say why
  ([Webb and Taylor 2014](https://www.cs.oberlin.edu/~ctaylor/pubs/OSCI14.pdf), measured, parts read). The
  question is about disks and not about a loop, so this is indirect.

**Candidates.**

- Before the search: three rows, for the kernel, the music and the game. Time goes to the right, and a
  dot is the CPU. It goes from row to row and leaves a piece behind it. Passes. Limits: a real piece of
  the kernel is too thin to see, and the picture shows one CPU only. With more CPUs, the kernel can run
  on another one. A text must say both.
- One strip of time, cut into pieces, with the name in each piece. It shows better than the rows that
  there is always exactly one holder. Passes for the question "who has the CPU now?". The time without
  the kernel is not visible as one thing: in the strip it is only a long piece of the game.
- One chair, and a token that goes from one to the other. Passes for the question "who can do something
  now?". It has no time, so "after 10 ms" and "never" look the same.
- A table with one column for each of the operating system, the hardware and the program, and time from
  the top to the bottom. The book does it so (section 6.3), and
  [slides of a course](https://www.cs.virginia.edu/~cr4bd/4414/S2022/slides/20220127-slides.pdf) have two
  columns for a switch from program A to program B (practice, parts read). Good for the steps of one
  switch. Fails for this question: each line is an event and has no length, so a loop without an end
  looks like one short line.
- Layers, with the programs at the top and the kernel below them. Fails: it shows the usual error. In
  this picture the kernel is always there.
- From another field: a web page has one thread, and one long task blocks all clicks
  ([The event loop](https://javascript.info/event-loop), practice, parts read). The structure is the
  same up to the loop. The page has no timer that can take the thread back, but the browser has something
  similar: after some time, it offers to end the page. Good for people who write web pages. Fails for our
  question: the event loop picks the next task, as the kernel does, but it cannot come back while a task runs.
- From lectures: the text of a slide names three columns, for two programs and the operating system between
  them, and has the word "idle" three times
  ([slides of a course](https://www.cs.colostate.edu/~cs370/Fall23/lectures/CS370-L3-Processes.pdf), practice,
  text of one slide read). We did not see the drawing. It is probably close to our picture before the search,
  turned by a quarter. Passes. In our other scenes time goes to the right, so it does here, too.

![One row for each holder of the CPU, without and with a timer](row-for-each-holder.svg)

![One strip of time, cut into the pieces of each holder](one-strip.svg)

2D is enough. A third axis would carry no information.

**Evidence.**

- Calculated, from us: the rows are exact. The unit test of the scene runs a second machine, one
  millisecond after the other, and compares the holder at each time for many rules.
- Calculated, from us: with a timer of 10 ms, the kernel is away for at most 10 ms, for all habits of
  the programs that the test tries. Without a timer and without a ring, a loop keeps the CPU.
- Argument, from us: the question "who can stop it?" has the answer "nobody", and an empty place in
  the row of the kernel shows a nobody. In the strip and in the layers there is no empty place.
- Practice: a course says it in words only. A program can attack with a loop, and the defence is a timer that
  the kernel can set to ring again and again
  ([CS 61, Kernel](https://cs61.seas.harvard.edu/site/2020/Kernel), parts read, no drawing found).
- Practice: the rows themselves are probably not new, see the lecture above. We did not find a source that uses the empty
  row of the kernel as the answer to "who can stop a program without an end?".
- Rules from `references/learning-rules.md`: ask for a guess before the answer, and show the wrong
  case first.

**Recommendation.** One row for each holder. The empty place in the row of the kernel is the idea. Order:
the kernel needs the CPU, too; a call and a key bring it back; the game loops, with the question "who can
take the CPU back?"; then the timer; then the game tries to stop the timer and is ended. At the end, the
person lets a program loop and stops the timer.

## Idea 2: A long job in front makes all others wait

**Idea.** The time until a job is done is its waiting plus its own work. The work is the same in each
order. A job that goes first adds its length to the waiting of each job behind it, so the short job goes
first.

**Structure.** Without the words of the topic: numbers in a row, and the sum of all their partial sums.
The first number is in each partial sum, and the last number is only in one. The best order is the sorted
one. Objects: the jobs, their lengths, the order. Operation: swap two neighbours. The same: the work, and
the end of the last job. A swap of two neighbours changes exactly one block of waiting: before the swap the
second one waits for the first one, and after it the first one waits for the second one. No other job sees it.
So each swap that puts the shorter one first makes the sum smaller, and if no such swap is left, the row is
sorted.

**Usual errors.**

- "The work is the same, so the order is not important." We expect this error. After three searches: no
  study found that measures it.
- "Short first is always the best." In one experiment, 89 of 136 people (65%) started with a smaller
  task. There the goal was points, and the larger tasks gave more points for the same work, so the small ones
  were the wrong choice. In the other experiment of the same paper it was 54% (22 of 41), and this can be chance
  ([The smaller tasks trap, 2020](https://www.cambridge.org/core/services/aop-cambridge-core/content/view/71EC8D2356D1313AB5E7D788BBEBAA93/S1930297500007518a.pdf/the-psychology-of-task-management-the-smaller-tasks-trap.pdf),
  measured, parts read). Not a CPU and not an average, so indirect. It is a reason to say the conditions.
- "A new short job always goes first." It is the time that is left which counts, and not the full length.
  No study found.

**Candidates.**

- Before the search: a line of time with one piece for each job, and a table with the averages. The book
  draws such a line (chapter 7). Fails: the line has the same length in each order, and the waiting, which is the reason, is
  only empty space.
- One row for each job, in the order of the queue. The waiting is cut into the lengths of the jobs in
  front, with their numbers, so a row reads as a sum. Passes. The waiting behind the long job is visible as
  a column of long blocks. Limit: with many jobs there are many blocks, so it is good for about 6 jobs.
- An area below a staircase: time to the right, and up the number of jobs that are not done. The area is the
  sum of all times. Researchers use a drawing with rectangles for the form of this problem with weights:
  the length of a job by its weight, and the area is the sum that must be small
  ([Two-dimensional Gantt charts, 2000](https://klein.mit.edu/~goemans/PAPERS/GoemansWilliamson-2000-TwoDimensionalGanttCharts.pdf),
  practice, parts read). They say that a paper of 1964 introduced it. Passes for the question "which order
  is the best?". The time of one job is not one thing in it: a person must add the steps.
- A row of people in a shop, with the last one far away. Passes for the question "who waits for whom?". It
  has no exact lengths.

![One row for each job in the order of the queue: the waiting and then the own work](rows-in-the-queue.svg)

![The area under a staircase: the number of jobs that are not done, over the time](staircase.svg)

2D is enough. A third axis would carry no information.

**Evidence.**

- Calculated, from us: the averages of all six orders are in the table above. For random jobs, a script tried
  all orders, and the sorted one was always the best. The unit test of the second scene does the same.
- Argument, from a source: slides of a course prove the best order with the swap of two neighbours
  ([Greedy algorithms](https://courses.physics.illinois.edu/cs374/fa2020/lec_prerec/19/19_3_0_0.pdf),
  practice, parts read). One slide has the title "Proof by picture". We could not see its picture, so we
  do not know if it is the same as ours, or if ours is new.
- Measured, weak: 20 students, 10 with a game about scheduling and 10 with a lecture. In a test they had 7
  and 3.5 points of 10. The authors give no test of significance
  ([a game for CPU scheduling](https://eprints.gla.ac.uk/358319/2/358319.pdf), parts read). It compares a
  game with a lecture, and not two pictures.
- Practice: a simulator shows queues and blocks and no line of time. It has no test against another method
  ([CPU simulator](https://arxiv.org/pdf/1812.05160), parts read).
- Rules from `references/learning-rules.md`: show two cases on the same data, and ask for a guess before the
  answer.

**Recommendation.** One row for each job, in the order of the queue. Order: the long job first; the blocks
that it makes; then three swaps, and the average falls from 10 to 6. Then a job comes late, with the question
"who gets the CPU now?". Then turns of one minute, for jobs whose lengths nobody knows: all start soon, and
the average is between the other two, but each change costs time. At the end, the person
changes the order.

The two ideas use the same grammar: rows, and time to the right. A coral piece is always the
own work of a program. Celadon is the other partner: the kernel in the first scene, and the waiting in the second
one.

## Check of this file

A second reader, who did not write this file, opened each linked source again and calculated all numbers
of the example data. The reader found 13 faults: 4 in the scene and 9 in this file. The same reader checked the
corrected sentences one more time and found 9 more, and these are corrected, too. Not checked: the table
in section 6.3, and the drawings inside of the PDFs.

The chapters of the book were read in copies on the web that say version 1.01, as quotes and summaries. After
that, another reader compared the sentences of the two scenes and the page numbers with version 1.10.
