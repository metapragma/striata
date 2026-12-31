---
section: Database System Concepts, 7th edition, sections 18.1.1 and 18.1.3, pages 836 to 837 and 841 to 843
scenes: [all-locks-held]
date: 2026-12-30
---

# Two-phase locking: how to draw each idea

**The question of the scene.** Each step has its lock. Why can the mix still be wrong, and what
repairs it?

**The answer.** If each person uses an item only under its lock, and takes all locks before the
first one goes back, the mix does the same as one person after the other.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. A lock for each step is not enough | One row for each price, and time goes to the right. A lock is a bar on the price, as long as a person holds it. The other person comes in between two short bars | Calculated that the idea is true. Argument that the picture is clear | The bars of idea 2 |
| 2. One moment with all locks | The same bars. One upright line goes through all bars of a person | Calculated that it is exact. Argument that it is clear | **Bars and an upright line.** The recommendation was taken without a separate answer of the owner, so it can still change |
| 3. The order of these moments is the order of the turns | The steps of a person slide along their bars to the line. A person who starts first can have the second line | Calculated that it is exact. Argument that it is clear | **Slide to the line.** Also taken without a separate answer |
| 4. Real systems keep the locks to the end | The same bars. All bars of a person end at the same time | Practice, and calculated | The bars of idea 2 |

**No study was found that tests a picture of two-phase locking with learners.** The nearest
measured results are about locks in programs, sequence diagrams and time lines, so they are
indirect. The recommendations are reasons, not proof.

What the research changed:

- The usual picture is a hill: the number of locks of one person, up and then down. It is out. It
  shows the rule, but not the reason: it does not say which price is locked, and it shows no
  other person. If the two people can start at different prices, a right mix and a wrong one can
  have the same two hills (calculated).
- With two people who both change the same two prices, the person who starts first is always first
  in the order. Then the picture teaches a wrong rule: "who starts first is first". So the scene
  needs a third price that only one person changes.
- "No upright line" does not mean "wrong". In a small model, 32 of 42 runs that break the rule are
  still right.
- The rule does not mean "one after the other". In 4 of the 12 runs that keep the rule, both
  people hold a lock at the same time.
- The rule must hold for both people. If only one keeps it, 8 of 28 runs are wrong.

### Example data

The data is our own, and it is the work of the scene `serializable-mix`. A shirt costs 60, in the
shop and on the web, and the two prices must agree at the end. Ada adds 20 to both. Ben halves
both. Both start in the shop.

The tables have one column for each minute. A name means: this person holds the lock of the price.
The sign ● is the minute of the step that changes the price.

A lock for each step:

| | 9:01 | 9:02 | 9:03 | 9:04 | Price |
| --- | --- | --- | --- | --- | --- |
| Shop | Ada ● | Ben ● | | | 60, 80, 40 |
| Web | | | Ben ● | Ada ● | 60, 30, 50 |

All locks before the first one goes back:

| | 9:01 | 9:02 | 9:03 | 9:04 | 9:05 | Price |
| --- | --- | --- | --- | --- | --- | --- |
| Shop | Ada ● | Ada | Ben ● | Ben | | 60, 80, 40 |
| Web | | Ada | Ada ● | Ben | Ben ● | 60, 80, 40 |

Ada holds both at 9:02, and Ben holds both at 9:04.

Ben starts first and is second. The hat costs 30, and only Ben changes its price:

| | 9:01 | 9:02 | 9:03 | 9:04 | 9:05 | 9:06 | Price |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Hat | Ben ● | Ben | Ben | Ben | Ben | | 30, 15 |
| Shop | | Ada ● | Ada | Ben ● | Ben | | 60, 80, 40 |
| Web | | | Ada | Ada ● | Ben | Ben ● | 60, 80, 40 |

Ada holds both of the prices that Ada needs at 9:03, and Ben holds all three at 9:05.

The last step of the scene asks who keeps the first lock until they have the second one:

| Who keeps it | The mix | Shop | Web |
| --- | --- | --- | --- |
| Nobody | Ada shop, Ben shop, Ben web, Ada web | 40 | 50 |
| Only Ada | Ben shop, Ada shop, Ada web, Ben web | 50 | 40 |
| Only Ben | Ada shop, Ben shop, Ben web, Ada web | 40 | 50 |
| Both | Ada shop, Ada web, Ben shop, Ben web | 40 | 40 |

If Ben is first, both prices are 50, and they still agree.

### How to read this file

- The sources were read with a tool that gives text and quotes, not the pictures of a page.
  "(part)" means that only a part was read, and "(abstract)" only the abstract.
- "Calculated" means that a program of ours tried all cases of a small model. The counts are
  counts of cases, not chances.
- A "run" is an order of events. For the counts 12, 28, 42 and 224, each lock has two events: take
  the lock and do the step, then give the lock back. The runs with 12, 28 and 42 have two people who
  both take the shop lock first. In two of the three cases behind 23,436, the step is an event of
  its own.
- Another reader, a program, opened each source again and calculated the numbers again. The text has
  its corrections. It could not see the book, the figures of a page, or the raw files. It could not
  repeat the 43,168 random runs of idea 3.
- All locks in the scene are exclusive: only one person holds them. Two people who only read could
  share a lock.
- Two-phase locking is not two-phase commit. The names sound the same, and learners ask about it
  ([MIT 6.824](https://pdos.csail.mit.edu/6.824/papers/chapter9-faq.txt), practice, part). So the
  scene shows the idea first and the name after it.

## Idea 1: A lock for each step is not enough

**Idea.** If a person gives a lock back after each step, the other person can come in between two
steps. Each step is protected, but the mix is not.

**Structure.** Objects: prices, people, and the time in which a person holds a price. Operation:
take a lock, give it back. The same: two people never hold one price at the same time.

**Usual errors.**

- Learners see that two parts need a lock, but they lock them as two parts with a gap. It is an
  own group of errors in 137 exam answers about programs. 61 of the 137 answers were wrong in some
  way ([Strömbäck and others 2021](https://infedu.vu.lt/journal/INFEDU/article/722/file/pdf),
  measured, part, no control group). It is about threads in C, so it is indirect.
- A result against this: in 180 programs of students, 1 gave a lock back too early. In 3 more, the
  lock was taken before a loop and given back inside it
  ([Choi and Lewis](https://faculty.kutztown.edu/frye/secure/CSC552/papers/Common%20Pitfalls%20in%20Multi-threaded%20Programs2000.pdf),
  measured, indirect).

**Candidates.**

- Before the search: one bar for each lock, in the row of its price. The next candidate is the
  same.
- Bars in the rows. Ada has a short bar in the shop and a short bar on the web. The two bars of
  Ben lie between them in time. The result is 40 and 50. Passes. Limits: it can look as if a gap
  is always wrong. If Ben comes in at both prices after Ada, the same gap does no harm.
- The usual table: one column for each person, time goes down, and "lock" and "unlock" are lines of
  text ([Waterloo](https://cs.uwaterloo.ca/~smaiyya/cs348/slides/18-txns-2.pdf),
  [Washington](https://courses.cs.washington.edu/courses/cse444/25wi/lectures/lecture15-transactions-locking.pdf),
  practice, part). Fails: the time in which a lock is held is not a thing in the picture, so the
  gap is not one, too.

**Evidence.** Calculated: with a lock for each step alone, all 6 orders of the four steps are
possible, and 2 of them give two prices that do not agree. So this lock changes nothing.

**Recommendation.** Bars in the rows. The first paper on the rule already compares two forms of the
same work: a lock around each step, and a second lock that is taken before the first one goes back
([Eswaran and others 1976](https://www.csd.uoc.gr/~hy460/pdf/p624-eswaran.pdf), practice, part).

## Idea 2: One moment with all locks

**Idea.** Take all locks before you give the first one back. Then there is one moment at which you
hold everything that you need.

**Structure.** Some bars on parallel lines, and one line across them. Bars that overlap in pairs
all share one moment. This is Helly's theorem for a line
([lecture notes](https://pillowmath.github.io/Math%20206A/Lec2.pdf), a proof, part). Operation: pull
the end of a bar to the right. The same: the steps.

**Usual errors.** No study was found with numbers. Some learners read "blocked on a lock" as "holds
the lock": 6 of 13 students in a study about threads
([Li and others](https://www.ppig.org/files/2010-PPIG-22nd-Li.pdf), measured, part, indirect). So
waiting must look different from holding, and the scene says "waits", not "blocked".

**Candidates.**

- Before the search: one upright line through all bars of a person. The next candidate is the
  same.
- **Bars and an upright line.** If the rule is kept, one line goes through all bars of Ada. If it is
  broken, there is no such line. Passes. The nearest source is a table with one row for each item
  and one upright dashed line for each transaction at the moment when it holds all locks
  ([arXiv 2501.06978](https://arxiv.org/html/2501.06978v1), practice, part, no test with people).
  It has arrows for "take" and "give back", so the time of holding is not one thing. The bars for
  each price are ours. Limits: the line must go through the inside of the
  bars. A line on an edge that two bars share allows a wrong order in 208 of 2,214 cases
  (calculated).
- The hill: the number of locks over time, for one person
  ([CMU](https://15445.courses.cs.cmu.edu/fall2025/slides/18-twophaselocking.pdf), practice, part).
  Passes for the question "does this person keep the rule?", if the picture shows the moment with no
  lock. In our example, Ben gives one lock back and takes the next one at once, so the hill of Ben
  looks like one top. Fails for
  "why does the rule help?": the names of the prices and the other person are not in it.
- A plane: the progress of Ada to the right, the progress of Ben up, and a block for each price.
  The rule means that all blocks share a point, so no path goes between them
  ([Yannakakis and others 1979](https://www.eecs.harvard.edu/~htk/publication/1979-focs-yannakakis-papadimitriou-kung.pdf),
  a proof, part). Fails as the first picture: no axis is time, and it is for two people only.

![Bars and an upright line](one-line.svg)

![The hill for the same two runs](hill.svg)

2D is enough: time is one axis and the prices are the other one.

**Evidence.**

- Calculated: a person with one, two or three locks keeps the rule exactly when one upright line
  goes through the inside of all bars.
- Measured, indirect: in one question, students had to find the bars that overlap a given bar. The
  score was 0.52 of 1 with bars and 0.84 with a picture of points. For the start and the end of a
  bar, the bars were better, 0.85 against 0.70 and 0.71
  ([Qiang and others](https://qiang-yi.github.io/pubs/QY_JVLC.pdf), about 258 students, part). So
  the overlap must be marked, and the line does this.
- Measured, indirect: a sequence diagram that shows the state of the lock was better on questions
  about taking and giving back (p = 0.024), but not in all questions together
  ([Xie](https://getd.libs.uga.edu/pdfs/xie_shaohua_200808_phd.pdf), 24 students, part). Two later
  experiments with a new diagram that also shows the state of the lock: no clear difference with 24
  students, and a clear one with 38.

**Recommendation.** Bars and an upright line. The reason is the structure: "at one moment, Ada holds
everything" is one line.

## Idea 3: The order of these moments is the order of the turns

**Idea.** Put the people in the order of their moments. The mix does the same as if they took turns
in this order.

**Structure.** Objects: the moments of the people. Operation: move all steps of a person to the
moment of this person. The same: at each price, who comes before whom.

**Usual errors.** No study was found. The risk is "who starts first is first". It is wrong in 40 of
the 224 runs that keep the rule and in which each person changes one shared price and one other
price (calculated).

**Candidates.**

- Before the search: the order of the lines is the order of the turns. The next candidate adds the
  motion.
- **Slide to the line.** Each step slides along its own bar to the line of its person. Nobody else
  holds the price there, so no step passes another step at the same price. At the end, all work of
  Ada stands at one moment and all work of Ben at a later one. The words are "As if Ada went first,
  then Ben." Passes. It is the motion of the scene `serializable-mix`. The idea is known from the
  check of programs, where a "take" can move later and a "give back" can move earlier
  ([Flanagan, after Lipton](https://www.cs.uoregon.edu/research/summerschool/summer06/lectures/oregon-atomicity-flanagan2.pdf),
  practice, part). A lecture on the rule also puts the whole work of a transaction at one moment
  ([Washington](https://courses.cs.washington.edu/courses/cse444/25wi/lectures/lecture15-transactions-locking.pdf),
  slide 12, practice, part). Limit: it can look as if the database moves the steps. Only we move them, to
  compare.
- The proof by contradiction: a ring of arrows, so somebody takes a lock after giving one back
  ([MIT 6.1800](https://web.mit.edu/6.1800/2025/wwwdocs/lectures/s18.pdf), practice, part). Fails:
  the learner sees that a ring is impossible, but not the order that exists.

**Evidence.**

- A proof from lectures: if Ada is before Ben at a price, Ben can take this lock only after Ada
  gives it back. So the moment of Ben is later
  ([Harvey Mudd College](https://www.cs.hmc.edu/courses/2004/spring/cs133/conc.pdf), part). All
  arrows of the precedence graph go forward in time, so they make no ring.
- Calculated: to slide each step to the line never changes the order at a price, in all 23,436 runs
  of three small cases.
- Calculated: in 43,168 random runs that keep the rule, the order of the lines was always right. The
  order of the starts was wrong in 23% of them.

**Recommendation.** Slide to the line. Then show the run in which Ben starts first and is second, and
ask who is first.

## Idea 4: Real systems keep the locks to the end

**Idea.** A database usually gives the locks back only when the change is finished. Then nobody uses
a price that can still be taken back.

**Structure.** The same bars. Operation: pull the end of each bar to the end of the transaction. The
same: the upright line, which still goes through all bars.

**Usual errors.** No study was found.

**Candidates.**

- Before the search: no picture was planned.
- The same bars with one common end. Passes.

**Evidence.** Practice: courses give a crash or a cancelled change as the reason
([MIT 6.824](https://pdos.csail.mit.edu/6.824/papers/chapter9-faq.txt), part). Calculated: with two
people and two prices, locks to the end leave only 2 of the 6 orders, the two in which one person
goes after the other. The rule of idea 2 leaves the 4 right ones.

**Recommendation.** One short step at the end. Say also what the rule does not prevent: two people can
wait for each other for ever. This is a scene of its own.
