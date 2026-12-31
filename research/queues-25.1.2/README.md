---
section: Database System Concepts, 7th edition, section 25.1.2, pages 1212 to 1213
scenes: [idle-is-lost]
date: 2026-12-31
---

# Almost full means long waiting: how to draw the idea

**The question of the scene.** Why do requests wait if the disk still has free time?

**The answer.** Requests come at uneven times. A free time before a rush is gone when the rush comes: the
disk cannot start before the requests are there. The busier the disk is, the less free time is between two
rushes. So one rush runs into the next one, and the waiting grows much faster than the work.

**Pages not compared yet.** The book was not available on the day of this file. The rules below come from
our own calculation and from open sources. A comparison with the pages above is still open.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. Free time cannot be saved | One row of time for the disk, with its work and its free places. Below it, one row for each request: from its arrival to its start, and then its work. The arrivals stay, and the work gets longer | Calculated that the numbers are right. Argument that the picture is clear. Measured, indirect: people add up flows badly | **The disk and its requests on one time line.** The recommendation was taken without a separate answer of the owner, so it can still change |
| 2. How much longer with many requests | Four bars, one for each load, from the formula for a long line | Calculated. Argument against a curve | Not open: it is the last part of the same picture |

**No study was found** that compares pictures of a waiting line with learners (three searches). One study
asks people to judge the waiting from the load (see "Usual errors"), but it does not compare pictures. So the
recommendations are reasons, not proof.

What the research changed:

- The first picture was a curve: the waiting over the load, steep near 100%. It shows how much, and not
  why. The free time is not in it. With even gaps, nobody waits up to 100%, so the curve is even wrong
  for one of the cases of the scene.
- "Busy" is not the reason alone. With even gaps and equal work, a disk that is busy for 95% of the time
  makes nobody wait. So the scene begins with even gaps and comes back to them at the high load.
- The free time must be a thing in the picture. In a picture with dots that move, the past is gone, and with it
  the reason.
- A short list shows too little. With our 12 requests at 95%, a request waits 25 ms on average. In a long
  line with random gaps, it is 181 ms. So the scene says that 12 requests are few, and shows the
  numbers of the long line.
- For random gaps, the curve is a hyperbola. It is not exponential, and no point on it is a knee ([Mind your
  knees and queues](https://www.cmg.org/2023/06/measureit-issue-7-08-mind-your-knees-and-queues/),
  calculated, part). Its formula there is for the full time: 1 / (1 - load). The waiting has the type
  load / (1 - load). For even gaps, the same source does have a knee, at 100%. A fixed limit such as 85% is
  not a rule for all systems ([Bain and others
  2010](https://www.mja.com.au/journal/2010/192/1/myths-ideal-hospital-occupancy), argument, part). So the
  scene does not say "exponential", and it names no limit.
- We do not say that most people get this wrong. The reports about it differ (see "Usual errors").

### Example data

The data is our own. Twelve requests come to one disk in 240 ms. All of them need the same time. The first
one to come is the first one to be done.

| Gaps | The requests come at (ms) |
| --- | --- |
| even | 0, 20, 40, 60, 80, 100, 120, 140, 160, 180, 200, 220 |
| uneven | 0, 15, 25, 35, 70, 75, 80, 85, 110, 120, 155, 180 |
| all at once | 0 for each of them |

The load is the work in 240 ms: 12 requests of 10 ms are 120 ms, so the disk is busy for 50% of the time.

| Load | Each request needs | Waiting of all 12, even gaps | Uneven gaps | All at once |
| --- | --- | --- | --- | --- |
| 50% | 10 ms | 0 | 30 ms | 660 ms |
| 60% | 12 ms | 0 | 66 ms | 792 ms |
| 70% | 14 ms | 0 | 102 ms | 924 ms |
| 80% | 16 ms | 0 | 154 ms | 1056 ms |
| 90% | 18 ms | 0 | 238 ms | 1188 ms |
| 95% | 19 ms | 0 | 304 ms | 1254 ms |

At 50%, the disk is free from 45 to 70 ms. Then four requests come at 70, 75, 80 and 85 ms. They wait 0, 5,
10 and 15 ms, and no other request waits. At 90%, the disk has no free time before the last request is done,
and one request waits 20 ms on average.

For a very long line with random gaps (exponential gaps, 20 ms on average) and equal work, the average waiting of one request is work × load /
(2 × (1 - load)):

| Load | Each request needs | One request waits, on average |
| --- | --- | --- |
| 50% | 10 ms | 5 ms |
| 80% | 16 ms | 32 ms |
| 90% | 18 ms | 81 ms |
| 95% | 19 ms | 181 ms (180.5) |

### How to read this file

- The sources were read with a tool that gives text and quotes, not the pictures of a page. So we do
  not know all that they draw. "(part)" means that only a part was read.
- "Calculated" means a proof, or a program of ours. It shows that the numbers of a picture are right. It
  does not show that the picture is clear.

## Idea 1: Free time cannot be saved

**Idea.** A request waits if it comes before the work of the others is done. A free time that was there
before does not help it, because nobody can do work that has not come yet.

**Structure.** Objects: requests with a time of arrival, their work, and one disk that does one of them at a
time. Operations: come, wait, start, end, and to change the length of the work or the gaps. The rule: the
next waiting is this waiting, plus the work, minus the gap, and never less than 0 ([Lindley's
equation](https://en.wikipedia.org/wiki/Lindley_equation), calculated, part). What stays the same: at one load, the busy time
and the free time are the same for all kinds of gaps. "Never less than 0" is the full idea: what is below 0 is free time, and
it is lost.

**Usual errors.** "Below 100%, there is time enough, so nobody waits." The reports about it differ:

- Two teachers write that sometimes half of a class says that nobody waits at a load of 90%. They give no
  count ([Dobson and Shumsky 2006](https://pubsonline.informs.org/doi/pdf/10.1287/ited.7.1.106), argument,
  part). They also report that almost 10% of 74 students thought that more uneven gaps, or more uneven work,
  change the load (measured).
- In another class, 3 of 17 said before a discussion that no line is possible below 100%, and 1 of 17 after it.
  They had lessons on queues before. The teacher writes that in earlier years very few gave the right answer, but
  gives no count ([a class on queues](https://peer.asee.org/22640.pdf), measured, part).

Another error: the waiting grows in the same way as the load. In one test, 170 students each judged one case in
which the load goes from 60% to 85%, or to 95%. In most cases, the kind of the work or its groups changed too.
34% of the answers were right about the time in the system, and 43% about the length of the line. The students
did not expect more from 95% than from 85% ([Torres Júnior and others
2022](https://www.scielo.br/j/prod/a/4h9JD83GZtyFkTCtmFptvsN/?lang=en), measured, part). It was one
university. The test had a text with pictures of the work, and it did not compare pictures.

**Candidates.**

- Before the search: a curve of the waiting over the load. Fails alone: it has no reason in it, and it is
  wrong for even gaps. It is a very common picture ([one
  example](https://brooker.co.za/blog/2021/08/05/utilization.html), practice, part).
- **A. The disk and its requests on one time line** ([sketch](disk-and-requests.svg), at a load of 80%). The upper row is the
  disk, with its work and its free places. Each request has its own row: from its arrival to its start,
  and then its work. Passes: the waiting is a length, and the free time is a place that stays there on the
  left when the rush comes. It is also the picture of `short-first`, with the same two colors.
- **B. The open work over time.** It goes up by one work at each arrival and falls evenly to 0. The waiting is
  the height before a jump ([a talk with this
  picture](https://speakerdeck.com/emfree/queueing-theory?slide=23), practice, part). Passes as a second look. Weak
  as the first one: the free time is only a flat piece at 0 (argument). A related test: students who had to
  draw a level from its flows got 77% of the points for a simple flow, and 48% for a harder one ([Sweeney and
  Sterman 2000](https://proceedings.systemdynamics.org/2000/PDFs/sweeney4.pdf), measured, part).
- **C. Two rising lines: all that came, and all that is done.** The distance between them is the waiting and
  the own work. Fails as the first picture: the free time is not a thing in it (argument). A related test: from
  a graph of how many people enter and leave a shop in each minute, 33 to 41% found the moment with the most
  people ([Cronin and Gonzalez
  2007](https://www.cmu.edu/dietrich/sds/ddmlab/papers/CroninGonzalez2007.pdf), measured, part). Our lines would
  show totals, so this is weak evidence.
- **D. Dots that move and stand in a line** ([one example](https://encore.dev/blog/queueing), practice, part).
  Fails: the free time before the rush leaves no mark.
- **E. A purse for free time.** It shows what would happen if free time could be saved. Fails as the main
  picture: it draws what is not possible.
- A tank with a pump. Fails: one moment only, and a full tank looks like a good thing.

**Evidence.** Calculated for the 12 requests: with the same load, the waiting goes from 0 to 660 ms at 50%, only
from the gaps. From 50% to 90%, the work of a request is 1.8 times as long, and the waiting of all is 7.9
times as long. The reason is in the picture: the free places close, and the rush at 70 ms runs into the
requests at 110 and 120 ms. Measured, indirect: people add up flows badly. B and C themselves were not tested.

**Recommendation.** A. First even gaps, where nobody waits. Then uneven gaps with the same load, and a
question before the time runs. Then the work gets longer, and the arrivals stay. Then even gaps again
at the high load. At the end, the person changes the load and the gaps.

The scene says that each request needs the same time, and that uneven work makes waiting too, also with even
gaps. Its rows show that the first one to come is the first one to be done. Not in the scene: a disk can read a page before
somebody asks for it, if it guesses right. Then it does save some free time.

## Idea 2: How much longer with many requests

**Idea.** In a long line with random gaps, the waiting grows without a limit when the load comes near to 100%.

**Structure.** Objects: a load and the average waiting for it. Operation: compare. What stays the same: the
kind of the gaps and the work. Half of the free time gives more than two times the waiting: 2.5 times from 80%
to 90%, and 2.2 times from 90% to 95%.

**Usual errors.** The word "exponential", and one magic limit for all systems. A very popular picture has the
values busy / free: 1 at 50%, 9 at 90%. An author of the novel The Phoenix Project writes that he learned it in a course
([his page](https://itrevolution.com/?p=68061), practice, part). It holds for random gaps and
random work. For equal work it is half of that.

**Candidates.**

- Before the search: the curve. Fails: the place where it "bends" depends on the scale of the axes, so it
  suggests a limit that is not there.
- **F. Four bars with numbers**, for 50%, 80%, 90% and 95%. Passes: the lengths can be compared, and there is
  no bend to look for.
- A longer list with thousands of rows. Fails: no row can be seen.

**Evidence.** Calculated: 5, 32, 81 and 181 ms (table above). The formula is the one of Pollaczek and Khinchine
for equal work. Our simulation of long lines gave the same values. An approximation for other kinds of gaps
and work says that the waiting also grows with how uneven they are ([Harchol-Balter and
Scully](https://www.cs.cmu.edu/~harchol/Papers/tmp/TeaPACS21.pdf), argument, part).

**Recommendation.** F, directly after the 12 requests, with the words "on average" and "random gaps".

Say these limits in the scene: the numbers are for one disk, equal work and random gaps.
