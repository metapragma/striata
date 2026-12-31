---
section: Operating Systems, Three Easy Pieces, version 1.10, sections 8.1 to 8.4, pages 108 to 114 of the PDF
scenes: [level-is-time-used]
date: 2026-12-31
---

# Short jobs first, when nobody knows which job is short

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. The level of a job is the CPU time that it has used | One column for each job. The way down is the CPU time that counts, and the levels are parts of this way | Calculated that it is exact, if all minutes since the last lift count. Argument that it is clear | **Chosen: one column for each job**, as recommended. The owner can still change it |

**No study was found that tests a picture of this idea with learners.** The recommendation is a reason, not
proof.

What the research changed:

- Before the search, the levels were rows, and the jobs moved between them. New is that the way down has a
  scale: it is the used time. So the level is not a second thing that a person must remember.
- "Priority" is a word that misleads here. The scene says "level", and one text says that the level does not
  say how important a job is.
- The rule "a new job is treated as a short one" is a guess. It is good if many jobs are short. If all jobs have
  the same length, it is bad: see the example data.
- The lift of all jobs does not stop the trick with the breaks. The new way to count stops it. The scene keeps the two
  repairs apart, and in the last step a person can switch each of them on alone.
- The chapter of the book does not say that the counts start again with the lift. Another source does
  ([Multilevel queues](https://algomaster.io/learn/operating-systems/multilevel-queues-and-mlfq)). The scene does so, because
  then the level still has a meaning: the CPU time since the last lift.
- The levels do not know which jobs wait for a person. With the new way to count, the rule sees only the CPU time.

### Example data

The data is our own. A job gets one minute at a time. The top is for the first 2 minutes of CPU time, the middle
for the next 3, and the bottom for all others. A break takes no time, so no other job gets a minute in it. If a job comes at the moment when
the minute of another job ends, the new job goes behind this job.

| Job | Comes at | Work |
| --- | --- | --- |
| Video | 0 | no end in the picture |
| Mail | 5 | 1 minute |
| Photo | 6 | 4 minutes |
| Game | 10 | no end in the picture, a break after each minute |
| Four more mails | 17, 18, 19, 20 | 1 minute each |

| Minutes | Who has the CPU | Why |
| --- | --- | --- |
| 0 to 5 | Video | It is alone. It uses up the top and the middle |
| 5 to 6 | Mail | It is at the top, the video at the bottom |
| 6 to 10 | Photo | 2 minutes at the top, then 2 in the middle. The video is still below it |
| 10 to 15 | Game, five times | A break sets its count to zero, so it stays at the top |
| 15 to 17 | Video, Game | From now on all minutes count. Both are at the bottom and take turns |
| 17 to 20 | Mails | One new mail each minute |
| 20 to 23 | Video, Game, Mail | At 20, all go to the top, and all counts are zero |

If the video needs 12 minutes and there is no game, the times from the moment when a job comes are:

| Rule | Video | Mail | Photo | Average |
| --- | --- | --- | --- | --- |
| In the order in which they come | 12 | 8 | 11 | 10.3 |
| Turns of one minute | 17 | 2 | 9 | 9.3 |
| Levels | 17 | 1 | 4 | 7.3 |
| Least time left first (needs the lengths) | 17 | 1 | 4 | 7.3 |

The levels are as good as the best rule here, and they do not need the lengths. This is not always true. If the video (7),
the photo (4) and the mail (1) all come at the start, in this order, the levels give 12, 9 and 3, the same as turns. With three
jobs of 6 minutes, the levels give the average 17, and one after the other gives 12.

In the last step, the video and the game come at the same time, and the game makes a break after each minute. Of 10
minutes, the video gets:

| | No lift | A lift after 5 minutes |
| --- | --- | --- |
| A break sets the count to zero | 2 | 4 |
| All minutes count | 5 | 5 |

## Idea 1: The level of a job is the CPU time that it has used

**Idea.** Nobody knows how long a new job is. So it starts at the top, as if it were short, and it sinks while it uses
the CPU. The level says how much CPU time a job has used. The highest level goes first.

**Structure.** Without the words of the topic: each object has a number that only grows while the object is served. The
one with the smallest number is served next. The number is rounded to a few classes, so that the server does not
change at each moment. Objects: the jobs, their count, the borders of the classes. Operations: serve (the count grows),
set all counts to zero (the lift). A fault is an operation that sets only one count to zero (the break). The same: the
count of a job that waits. In mathematics, this is a map from the count to a class, and it never goes down between two
lifts.

**Usual errors.**

- "A high level means an important job." We expect this error, because the usual word is "priority". No study found.
- "The computer knows which jobs are short." We expect it after a lesson on short first. No study found.
- "A job that makes breaks is a good one and should stay up." This was the first rule of the book's chapter, too
  (section 8.2), and it opens the door for the trick.
- In one test, 45 students without and 46 students with a simulator answered exam questions about scheduling. For the
  question about these levels, 51.1% and 45.7% were right, and the difference can be chance (p = 0.60)
  ([an operating system simulator](https://nemo.asee.org/public/conferences/365/papers/48619/download), measured,
  parts read). So about half of the students missed the question, and no clear difference was found for the group that had
  access to the simulator. The groups are small and had different lessons, so this is weak.

**Candidates.**

- Before the search: three rows for the levels, with the jobs as blocks in them. A block moves down when its time is
  used up. Fails: a person sees that a job is down, but not why. The used time is a number that must stand beside the
  block.
- One column for each job. The way down is the CPU time that counts, minute below minute, and the levels are parts of
  this way. Passes. A job sinks only while it works, the level is never a separate fact, and the trick is visible:
  the block goes up again, but the total above the column does not. Limits: it has no line of time, so the order of the
  minutes shows only in the motion. It is good for about 5 jobs and 8 minutes.
- One row for each level, with time to the right, and a color or a letter for each job. The
  [book](https://pages.cs.wisc.edu/~remzi/Classes/537/Fall2021/Book/cpu-sched-mlfq.pdf) does it so (chapter 8, practice). Passes for
  the question "who worked when?", and it shows well that a job at the bottom gets nothing. The used time of a job
  is only a sum of pieces in different rows.
- A stack of queues, with an arrow down for a job that has used up its time
  ([Multilevel queues](https://algomaster.io/learn/operating-systems/multilevel-queues-and-mlfq), practice). Good for the names of the
  rules. Fails for our question: it is a map of the rules, and nothing in it has a size.
- From another field: a line over the age of a job, where "age" is the time that it was served. A theory of scheduling
  uses it: the rank of a job is a function of its age, and the lowest rank is served
  ([SOAP, 2018](https://arxiv.org/pdf/1712.00790), practice, parts read). For "least served first", the rank is the age. This is the
  structure of our picture, with one line for all jobs. Our columns turn it by a quarter and give each job its own line.
- The rows of the scene before this one, with the pieces colored by level. Fails: the rows need the end of each job, and here
  nobody knows it.

![One column for each job: the way down is the CPU time that counts](way-down.svg)

![One row for each level, with time to the right](row-for-each-level.svg)

2D is enough. A third axis would carry no information.

**Evidence.**

- Calculated, from us: if all minutes count, the level depends only on the CPU time since the last lift, and breaks
  change nothing. The unit test of the scene tries this for many random jobs, breaks and lifts.
- Calculated, from a source: the smooth form of this rule serves the job that was served least. Among the rules that do not
  know the lengths, it gives the shortest queue if a job that has already run for long will probably run for longer.
  A shorter queue also means a shorter average time: this step is ours. If all jobs have the same length, the rule can be the worst one
  ([a survey of foreground-background scheduling](https://arxiv.org/pdf/math/0412182), read in full). So "as if it were short" is a bet
  on the jobs that come.
- Argument, from us: the level and the used time are one line in the picture. So a person can answer "where is a job after 4
  minutes?" without a rule.
- Practice: a paper of 1999 has a simulation in Java with four queues
  ([a paper about packages for teaching](https://www.cs.sjsu.edu/~khuri/cse99_b.pdf), parts read). No students were measured there.
- Rules from `references/learning-rules.md`: ask for a guess before the answer, and show the wrong case first.

**Recommendation.** One column for each job. Order: one job sinks through all levels; a short job comes and is done at the top; a
longer job comes, with the question "where does it start?"; a job plays the trick, and the new way to count stops it; many short jobs
stop the ones at the bottom, and the lift helps them. At the end, the person switches the two repairs on and off.

The colors are the same as in the scene before: coral is the own work, celadon is the waiting.

## Check of this file

A second reader, who did not write this file, opened each linked source again and calculated the example data with an own
script. A reader of the code compared the rules here with the rules of the scene. They found 10 faults here and 8 in the words of the
scene, and all are corrected. The sources were read as summaries of
the pages and not as the files themselves. After that, another reader compared the sentences of the
scene and the page numbers with version 1.10 of the book.

The chapter of the book was read in a copy on the web from 2021.
