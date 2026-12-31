---
section: Database System Concepts, 7th edition, sections 18.8.2, 18.9.3, 18.10.3 and 23.3.7, pages 874 to 875, 881 to 883, 888 and 1119 to 1120; Operating Systems, Three Easy Pieces, version 1.10, chapters 26, 28 and 50
scenes: [lost-update]
date: 2026-12-30
---

# Lost update: how to draw each idea

**The question of the scene.** Two people change one number at the same time. Why can one of the
changes disappear?

**The answer.** Two people read a value, and each writes a new one made from this old copy. If
nothing stops it, the second write erases the first. A version check in the write refuses it.
Then this person must read again.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. A change made from an old copy | The number over time as bars, and one loop for each person: down from the number that was read, through the work, and back to the new number. Ada is above the bars and Ben is below | Calculated that it is exact. Practice for the lanes. Argument that it is clear | **Loops at the bars.** The recommendation was taken without a separate answer of the owner, so it can still change |
| 2. The write checks that the copy is still the last one | The same loops. The way of Ben ends below the bar, because a newer bar is there. Then Ben makes a second loop | Calculated. Practice for the check | The loops of idea 1 |
| 3. One old copy can erase many changes | The same loops, five for each person. Two long loops, one after the other, each go over four short ones | Calculated, and practice for the example | The loops of idea 1 |

**No study was found that tests a picture of a lost update with learners.** The nearest measured
results are about threads, so they are indirect. The recommendations are reasons, not proof.

What the research changed:

- The plan was to draw the numbers as a chain, and a lost change as a fork. A fork shows from which
  number a new one was made, but not when. "Two loops overlap in time" is the reason for the fork,
  so the loops came in.
- Who reads first does not decide whose change is lost. With two people and one change each, it is
  always the first write that is lost, and it lies inside the loop of the other person. In 2 of the 4
  bad mixes, this is the write of Ben. With three people this simple rule fails in 12 of 90 mixes,
  so the scene uses the way back to the start: a change is lost if it is not on this way.
- A check of the number, and not of a version, misses a change there and back. For one number alone
  this does no harm, because the new number is made only from the number that was read: 10 − 1 + 1 − 2
  is 8 in each order. So the scene must not say that the result is wrong then. It can say that systems
  use a version number.
- If two people each sell five shirts, one by one, the stock can still say 8 at the end. Most people
  would guess 5. This is a known exercise with a counter, and the calculation agrees.

### Example data

The data is our own. A shop has 10 shirts. Ada sells 1 and Ben sells 2, so 7 must be left. Each
person reads the stock and later writes a new number, made from the number that was read.

All six mixes, without a check. R is a read and W is a write:

| Mix | Ada writes | Ben writes | End | Loops |
| --- | --- | --- | --- | --- |
| Ada R, Ada W, Ben R, Ben W | 9 | 7 | 7 | side by side |
| Ada R, Ben R, Ada W, Ben W | 9 | 8 | 8 | overlap |
| Ada R, Ben R, Ben W, Ada W | 9 | 8 | 9 | overlap |
| Ben R, Ada R, Ada W, Ben W | 9 | 8 | 8 | overlap |
| Ben R, Ada R, Ben W, Ada W | 9 | 8 | 9 | overlap |
| Ben R, Ben W, Ada R, Ada W | 7 | 8 | 7 | side by side |

With the check, in the second mix: Ben wants to write 8, but the last version is the 9 of Ada and
not the 10 that Ben read. The write is refused. Ben reads the 9 and writes 7.

The second example starts again with 10 shirts. Each person sells five, one by one, so nothing must
be left. A mix with the highest end, one of 8:

| Part | Ada | Ben | Stock |
| --- | --- | --- | --- |
| 1 | reads 10 | | 10 |
| 2 | | sells one, four times | 9, 8, 7, 6 |
| 3 | writes 10 − 1 | | 9 |
| 4 | | reads 9 | 9 |
| 5 | sells one, four times | | 8, 7, 6, 5 |
| 6 | | writes 9 − 1 | 8 |

### How to read this file

- The sources were read with a tool that gives text and quotes, not the pictures of a page.
  "(part)" means that only a part was read.
- "Calculated" means that a program of ours tried all cases of a small model. The counts are counts
  of cases, not chances.
- Two marks as in the table above, R and W, are only for this file. The scene has no codes.

## Idea 1: A change made from an old copy

**Idea.** Each new number is made from the number that the person read. If another person wrote in
the meantime, the new number does not contain this change, and it takes its place.

**Structure.** Without the words of the topic: a line of states, and for each worker one interval
from "take a copy" to "put a result back". Objects: numbers, people, and the way from the number
that was read to the number that was written. Operation: read, write. The same: a number does not
change after it is written. The last number contains exactly the changes on its own way back to the
start.

**Usual errors.**

- In 137 exam answers of students about threads, 61 were wrong in some way. A usual error was a
  protected part that is too small. The authors say that their numbers do not show which error is the
  most common one. One question had a check and a change of a stock with a gap between them
  ([Strömbäck and others 2021](https://infedu.vu.lt/journal/INFEDU/article/722/file/pdf), measured,
  part, no control group). It is about threads in C, so it is indirect.
- 184 students worked in teams on programs with sound. In the first year, 60% of the teams answered
  the first question about shared data right, and 48% did the second task right
  ([Traversaro and others 2024](https://infedu.vu.lt/journal/INFEDU/article/785/file/pdf), measured,
  part, no control group). The text that we read has no question about a lost change, so it is
  indirect.
- A result against this: 64 of 66 beginners saw that two sellers can sell one seat to two people
  ([Lewandowski and others](https://cacm.acm.org/?p=31195), measured, part). So the case itself is
  easy to understand. The scene must show the reason, and not only that something is wrong.
- In real programs the error is not rare. A study of 93 errors from 46 projects has a group of 52
  errors with a read and a write that depends on it. 42 of them are of a kind that the authors first
  called "lost update". Later they gave it another name, because some of them do not fit ([Cheng and others 2023](https://par.nsf.gov/servlets/purl/10431671),
  a count of errors and not a test with learners, part).

**Candidates.**

- Before the search: a chain of numbers, and a fork where a change is lost. See the third candidate.
- **Loops at the bars.** The stock is a row of bars over time, as in the scene `one-moment`. Ada has a
  lane above it and Ben a lane below it. A line goes from the bar that the person reads to the work,
  "10 − 1", and from the work to the new bar. The bars on the way to the last number are bright, and a
  lost one is quiet. Passes. In the case without a loss, the two loops lie side by side. No source that
  we opened draws it this way. Limits: with three people, a third lane must cross another one. Loops
  that only touch need a rule, so two steps never have the same time.
- A chain with a fork: points for the numbers, and an arrow from each number to the one that was made
  from it. The documentation of Git draws two histories from one commit like this, and says that the
  changes of the other person will be lost
  ([git push](https://git-scm.com/docs/git-push/2.7.6), practice, part). Passes for the question "which
  number was it made from?". Fails for "why did it happen?": it has no time and no person at work.
- Two lanes with lines of text, and the state in the head of the learner ([dev.to](https://dev.to/tl77/two-users-saved-one-edit-vanished-1l30), practice, part). This
  is the usual picture. Fails: both reads give the same number in the text, but nothing in the picture
  connects a new number with the number that it was made from.
- The program text with comments at the lines, "both read" and "both write"
  ([dev.to](https://dev.to/gabrielanhaia/read-modify-write-the-optimistic-concurrency-pattern-most-orms-get-wrong-4o2a),
  practice, part). Fails for the same reason.

![Two loops that overlap, and two loops side by side](loops.svg)

![The same two mixes as a fork and as a chain](fork.svg)

2D is enough: one axis is time, and the other one only separates the people.

**Evidence.** Calculated: with two people, 2 of the 6 mixes are right, and these are the ones in which
the loops lie side by side. With three people and one sale each, 6 of the 90 mixes are right, and again
these are exactly the ones without an overlap. In all 90 mixes, the last number contains exactly the
sales on its way back to the start.

**Recommendation.** Loops at the bars. The reason is the structure: "made from an old copy" is a line
that starts at an old bar.

## Idea 2: The write checks that the copy is still the last one

**Idea.** The write goes in only if nobody wrote since the read. If not, it is refused. The person must
read again and calculate again.

**Structure.** The same objects. Operation: compare two bars, the one at the start of the loop and the
last one. The same: the row of numbers is one chain, because each new number is made from the last one.

**Usual errors.**

- To try again with the old result. An article warns against it: the second try makes sense only after a
  new read
  ([dev.to](https://dev.to/gabrielanhaia/read-modify-write-the-optimistic-concurrency-pattern-most-orms-get-wrong-4o2a),
  practice, part). No study was found with numbers.
- To check first and to write later, as two steps. If read, check and write are three steps, 12 of the 20
  mixes still lose a sale, also with a new try after each refusal (calculated).
- To think that a transaction alone is enough. At the usual level of PostgreSQL, the second command works
  on the new row ([PostgreSQL](https://www.postgresql.org/docs/14/transaction-iso.html), practice, part). A
  program that has read the number before and writes "8" then writes 8. If the command has a condition that
  the new row does not meet, it changes no row and gives no error, so the program must look at the count.

**Candidates.**

- Before the search: the loops, and the way back of Ben stops below the row.
- The same loops with a check. The new number of Ben stays below the row, and the picture says
  "refused". Then a second loop starts at the 9. Passes.
- Numbers for the versions in the bars, as "version 3" and "version 4"
  ([dev.to](https://dev.to/tl77/two-users-saved-one-edit-vanished-1l30), practice, part). Fails: it is one
  more number beside the stock, and the learner must keep the two apart. The bar itself is the version,
  so the picture needs no second number.
- A lock from the read to the write, which only one person can hold. With a lock that both can hold for the
  read, both then wait at the write. It is the picture of the scene `all-locks-held`. Passes for "another
  way", so it is one sentence in this scene.
- One command that reads and writes, "stock = stock − 2". Then, at the usual level, no old copy exists.
  PostgreSQL uses an
  example like this and says that the second command starts with the new version of the row
  ([PostgreSQL](https://www.postgresql.org/docs/14/transaction-iso.html), practice, part). It is one
  sentence too.

**Evidence.**

- Calculated: with a check in the write and a new try after each refusal, each order of the steps ends at
  the right number, in both examples.
- Practice: at the level "repeatable read", PostgreSQL stops the second person with an error if the first
  one commits the change, and the whole transaction must start again from the beginning
  ([PostgreSQL](https://www.postgresql.org/docs/14/transaction-iso.html), part). The rule has the name
  "first updater wins" ([Suzuki](https://www.interdb.jp/pg/pgsql05/08.html), practice, part).
- The check protects this one number. It does not make each mix as good as taking turns. This is the idea
  of the scene `write-skew`.

**Recommendation.** The same loops. Ask what Ben must write now, because "8 again" is the usual error.

## Idea 3: One old copy can erase many changes

**Idea.** A write from an old copy erases each change since this copy, and not only one.

**Structure.** The same objects. A long loop, and many short ones that lie in it. The last number contains
only the changes on its way back.

**Usual errors.** Our guess, not tested: people think that the stock can be 5 at most, because each person
sells five. No study was found.

**Candidates.**

- Before the search: no picture was planned.
- The same loops, with two long loops, each over four short ones. Passes. Limit: 20 steps are narrow on a phone,
  so the short loops have no words.
- A table with all steps. Fails: nobody follows 20 lines.

**Evidence.**

- A solution of a university course gives the range from 2 to 10 for two programs that each add 1 five
  times, and the mix in the table above
  ([DTU](https://www2.compute.dtu.dk/courses/02158/sol_class2.pdf), practice, part). It says that 2 is the
  smallest one, without the proof. With ten shirts and five sales for each person, the stock is 10 minus
  this counter, so it can be 8.
- Calculated: over all 184,756 mixes, the end is between 0 and 8. It is 8 in 8 mixes, and 0 in the 252
  mixes in which no two loops overlap. The number of sales that stay is also 2 in the worst case for each
  number of sales from 2 to 20.
- The reason: each write takes away at least one shirt. The last writer has written before, so the last read
  gives 9 at most, and the last write 8 at most. The mix in the table reaches 8.

**Recommendation.** One step of the scene, before the check, because it shows how bad the error can be. Ask
how high the last number can be, and then show the mix. It also serves the chapters about threads, where
the two people are two threads.
