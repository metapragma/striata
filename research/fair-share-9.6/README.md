---
section: Operating Systems, Three Easy Pieces, version 1.10, sections 9.6 and 9.7, pages 124 to 129 of the PDF
scenes: [furthest-behind]
date: 2026-12-31
---

# How each job gets its share of the CPU

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. The job with the smallest count goes next | One bar for each job. A bar has one piece for each turn, and the length of a piece is what this turn counts | Calculated that the numbers are right. Argument that it is clear | **Chosen: bars of counted time**, as recommended. The owner can still change it |

**No study was found that tests a picture of this idea with learners.** The recommendation is a reason, not
proof.

What the research changed:

- Before the search, the picture had runners that jump on a track. A runner has a place, but nobody sees how it came there. In a bar, the
  turns stay: equal bars with 3, 2 and 1 pieces are the whole idea in one look.
- The scene first counts each minute as one minute, for all jobs. Then the smallest count goes next too, and the result is wrong: all jobs get the
  same. So the reason for a different count can be seen before the rule.
- The bars also show what goes wrong after a pause, and what the repair does: it skips a part of the bar, and nobody gets CPU time for it.

### Example data

The data is our own. Three jobs share one CPU, and a turn is one minute. Real turns are only milliseconds long. One minute counts 6 divided by the share.

| Job | Share | One minute counts | CPU time after 6 minutes | Count after 6 minutes |
| --- | --- | --- | --- | --- |
| Game | 3 | 2 | 3 min | 6 |
| Video | 2 | 3 | 2 min | 6 |
| Backup | 1 | 6 | 1 min | 6 |

If two counts are equal, the upper job goes first. The counts minute by minute:

| After | Who had the minute | Game | Video | Backup |
| --- | --- | --- | --- | --- |
| 1 min | Game | 2 | 0 | 0 |
| 2 min | Video | 2 | 3 | 0 |
| 3 min | Backup | 2 | 3 | 6 |
| 4 min | Game | 4 | 3 | 6 |
| 5 min | Video | 4 | 6 | 6 |
| 6 min | Game | 6 | 6 | 6 |

After 5 minutes, the game had 2 minutes already, and the backup only 1. But the game goes next, because its count is the smallest one. This is the question
of the scene.

After 12 minutes, all are at 12, and the game makes a pause of 6 minutes. The video gets 4 of them and the backup 2, so both are at 24.

| After the pause | Without a repair | The game moves up |
| --- | --- | --- |
| Count of the game when it comes back | 12 | 24 |
| Who gets the next 6 minutes | Only the game | Game 3, video 2, backup 1 |
| CPU time after 24 minutes | 12, 8 and 4 min | 9, 10 and 5 min |

## Idea 1: The job with the smallest count goes next

**Idea.** Each job has a count of its CPU time. A minute counts less if the share of the job is larger. The job with the smallest count always goes next. So
the counts stay close together, and each job gets nearly its share of the CPU. If a job makes a pause, its count stands still. When it comes back, its count must move up
to the others. If not, it has the CPU alone until it is no longer behind.

**Structure.** Without the words of the topic: there are some sums, and each one grows in steps of its own size. The smallest sum always makes the next step.
Objects: the jobs, their steps, their sums. Operations: the smallest one makes a step; one sum stands still; one sum jumps up to the others. The
same: if all start together and none stands still, the largest sum is never more than one largest step ahead of the smallest one. So the number of the steps of a job is nearly its share. In
mathematics, seats in a parliament are given in this way: the party with the smallest quotient gets the next seat.

**Usual errors.**

- "The job with the largest share goes first until it is done." We expect it, because the scenes before had jobs that go first. No study found.
- "The job with the least CPU time goes next." This is true only if all shares are equal. We expect it, because the count starts as CPU time. No study found.
- "A large share means a large count." It is the other way round for one minute: a larger share, a smaller step. In one study, 160 pupils from 11 to 13 years solved fewer
  tasks with an inverse proportion than with a direct one: 65 to 68 percent against 82 to 87 percent in the usual tasks, and 46 to 47 percent against 62 to 66 percent in changed tasks
  ([Yanishevskaya, 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10659227), measured, but with school tasks and not with a CPU. There were only 3 tasks with an inverse proportion).
- "A job that slept must get its time back." It sounds fair, but then all others wait. No study found.

**Candidates.**

- Before the search: runners on a track. The last one makes the next jump, and the length of the jump is the step. Fails: the place shows the count, but not the
  number of the jumps, and this number is the CPU time.
- Bars of counted time, one for each job. A turn is a piece, and its length is what it counts. Passes. The end of a bar is the count, and the number of the pieces is the CPU time, so
  equal ends with different numbers of pieces are the share. A pause is a place without pieces. Limits: the order of the turns
  is only in the motion, and a person can read the bar as CPU time. So the CPU time is a number beside the bar, and each piece has its own number.
- The count as a line over the time, one line for each job. The paper on stride scheduling draws its "pass value", which is our count, with marks for each client
  ([Waldspurger and Weihl, 1995](https://web.eecs.umich.edu/~prabal/teaching/eecs582-w13/readings/stride.pdf), figure 2, practice, sections 1 to 5.2 read). Passes for the question "who goes next, and
  when?": time is an axis. Fails for the shares: a person must count the steps of three lines that cross.
- A search tree with the jobs, sorted by their virtual run time, which is our count. A page about Linux draws it ([an example](https://unseel.pages.dev/cs/cfs-scheduler), practice). Fails: it shows how to find the smallest count
  quickly, not why the smallest one is fair.
- A row for the CPU with the names of the jobs, as in the scene "Scheduling: who goes first?". Fails for the reason: it shows who had each turn, but the count is not there.

![Bars of counted time: the ends are the counts, and the pieces are the turns](bars-of-counted-time.svg)

![The count of each job over the time](counts-over-time.svg)

2D is enough. A third axis would carry no information.

**Evidence.**

- From the [book](https://pages.cs.wisc.edu/~remzi/Classes/537/Fall2021/Book/cpu-sched-lottery.pdf), in our words: the step is a large number divided by the share. The lowest count runs
  next, and any job can go if the counts are equal. The shares are exact at the end of each full round. A new job that starts at 0 would keep the CPU for itself. Linux counts the run time, too, and a large weight makes the count slower.
  A job that wakes gets the lowest count of the jobs that are ready. The price: jobs that often sleep for a short time do not always get their full share.
- Calculated: the gap is at most the largest step, if all start together, are always ready and use full turns. The job that goes next is the smallest one, so
  after its step it is at most its own step above the smallest count of before. The other counts do not move, and the smallest count never goes down. The unit test of the scene tries it for all
  shares of the last step and for random ones.
- Argument, from the paper above: for two jobs, the error is never more than one turn. With many jobs, one of them can be further from its share: the authors have
  an example with 101 clients, where it is 50 turns.
- Measured, about another picture: students used a simulator in which they fill a grid with the turns of each job. No significant change in the exam was found. 45 students without it and 46 with it, from two years: for
  turns in a circle, 56 percent against 46 percent were right (p = 0.34), and the groups are small
  ([Bennett-Manke and Ebling, 2025](https://nemo.asee.org/public/conferences/365/papers/48619/download)). It has no fair share, and the two classes also had other lessons. So we cannot expect much from a picture with turns alone. A question before the answer has better evidence.
- Practice: the documents of Linux say that the older scheduler always tried to run the task with the smallest virtual run time
  ([CFS](https://docs.kernel.org/7.1/_sources/scheduler/sched-design-CFS.rst.txt)). In version 6.6, Linux began to change to a newer rule. It still compares each task with its fair part: among the tasks that did not get too much, the
  earliest deadline goes first ([EEVDF](https://docs.kernel.org/7.1/_sources/scheduler/sched-eevdf.rst.txt)).
- Practice, from another field: a network can share a line in the same way. The start of a new packet is the later one of two virtual times: the end of the packet before it in the same queue, and now
  ([Fair queuing](https://en.wikipedia.org/wiki/Fair_queuing)). This is the same repair: move up, and never back.
- Rules from `references/learning-rules.md`: ask for a guess before the answer, show the wrong case first, and use motion where the speed of a change is the thing to learn: the bar of the backup
  grows three times as fast as the bar of the game.

**Recommendation.** Bars of counted time. Order: three jobs with their shares; each minute counts the same, and the result is wrong; now a minute counts less for a
larger share; the question "who goes next?" at the moment when the smallest count is not the least CPU time; a pause without the repair, and then with it. At the end, the person changes the shares and goes on minute by minute.

The colors are the same as in the two scenes about scheduling before: coral is the work of a job.

**Stay correct.**

- The bound for the gap needs a common start, jobs that are always ready, and full turns of the same length.
- Without a pause, the shares are exact when all counts are equal, and only then. In between, they are nearly right. After a count has moved up, equal counts do not mean
  exact shares: in the scene, all are at 30 at the end, with 9, 10 and 5 minutes.
- The 6 is a free choice. We take it because 3, 2 and 1 divide it.
- A longer pause means a longer wait for the others, but only in whole turns: after 6 minutes and after 7 minutes, the game is 12 behind.
- A share is a part of the jobs that are ready. During the pause, the video gets 2 of 3 minutes.
- The repair moves a count up, never back: if the job is already ahead of the smallest count, its count stays.
- The older scheduler of Linux gives longer turns to a larger weight, not more turns of the same length. The rule for the next job is the same.
- The scene does not say how to choose the shares. The book says that this is an open problem.

## Check of this file

Readers who did not write this file checked it and the scene. One opened each linked source again. One compared the sentences of the scene with the chapter. One calculated the tables
and all choices of the last step with an own simulation. One looked for faults in the code. Two others saw only the pictures, one time each, and answered questions with new
data: all answers were right.

All tables were right. Some sentences here and in the scene were not exact or not clear, and they are corrected. The most important one: "equal counts mean exact shares" is not
true after a pause. The readers of the pictures were not sure why a count never goes down, and how a person sees that the time goes back. So the scene does not say the first one
any more, and it shows the second one without a motion backwards.

The readers are programs. They saw the sources partly as summaries of the pages.

The chapter of the book was read in a copy on the web from 2021. After that, another reader compared the sentences of the scene and the page numbers with version 1.10 of the
book, and found no fault. The rule for two equal counts is our own: the book says that any of these jobs can go first.
