---
section: Database System Concepts, 7th edition, section 18.8.3, pages 875 to 877
scenes: [write-skew]
date: 2026-12-31
---

# Write skew: how to draw each idea

**The question of the scene.** How can two good changes break a rule together?

**The answer.** Each person checks the rule in the same old picture and then changes a different row. Each
change alone keeps the rule, but together they can break it. A check of the changed row alone does not see this.
A check must also look at the rows that were only read.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. Two good changes break a rule | A plane. Each row is one axis, each place is one pair of numbers, and the rule is an edge. Each person moves along the own axis from the same old place and stays on the good side. Both moves together cross the edge | Calculated that it is exact. Argument that it is clear. Practice for a plane with a rule as a region | **The plane with an edge.** The recommendation was taken without a separate answer of the owner, so it can still change |
| 2. A check of the own row does not see it | The two rows as they are now, and a frame around the rows that the check looks at. The frame of a narrow check has one row, and the frame of a wide check has both | Calculated for the example. Practice for the rule | Not open |

**No study was found** that compares pictures of write skew, or that asks learners about a rule over two rows.
So the recommendations are reasons, not proof.

What the research changed:

- A common form is two columns with the steps of the two people as text. It shows the order of the steps, and the rule is only a
  sentence beside it. But the order alone is not the reason. With the same order and other numbers, nothing breaks.
  In the plane, the rule is one object, and the reader sees how much room there is.
- "Different rows" has a form in the plane: two different directions. "The same row" is the same direction.
- "The same old picture" has a form too: both arrows start at the same place. "One after the other" is a second
  arrow that starts at the end of the first one.
- The example is not always broken. From a start with four guards in all, it breaks. From a start with five or six, both changes fit.
  The scene must not say that two such changes always break a rule.

### Example data

The data is our own. A house has a north door and a south door. Each door is one row with a number of guards.
The rule: at least three guards in all. Ada takes care of the north door, and Ben of the south door. Each one
sends one guard home if the rule allows it.

| Moment | North | South | In all |
| --- | --- | --- | --- |
| Both look | 2 | 2 | 4 |
| Only Ada changes something | 1 | 2 | 3 |
| Only Ben changes something | 2 | 1 | 3 |
| Both change something | 1 | 1 | 2 |

Each door has 0 to 3 guards, so there are 16 places. In 10 of them the rule is kept. Both look at the same time,
and then both write:

| In all at the start | Places | What happens |
| --- | --- | --- |
| 3 | 4 | Nobody may send a guard home |
| 4 | 3 | Each one may, and together they break the rule |
| 5 | 2 | Each one may, and three guards stay |
| 6 | 1 | Each one may, and four guards stay |

### How to read this file

- The sources were read with a tool that gives text and quotes, not the pictures of a page. "(part)" means
  that only a part was read.
- "Calculated" means that a program of ours tried all cases of a small model. The counts are counts of cases,
  not chances.

## Idea 1: Two good changes break a rule

**Idea.** Two people check a rule about two rows. Both look at the same old picture, and each one changes a
different row. Each change alone keeps the rule. Together they can break it.

**Structure.** Without the words of the topic: a place in a plane, a region of allowed places, and moves along one
axis. Two moves start at the same place, and each one ends inside. The place with both moves is the fourth corner of
a rectangle, and it can be outside. Objects: two numbers, a rule, two people. Operation: change one number. The same:
each person decides with the numbers of the start.

**Usual errors.** Our guesses, not tested:

- "If each change keeps the rule, all changes together keep it."
- "A snapshot shows correct data, so a decision from it is correct." The data was correct, but it is old when the person
  writes.
- "Two people who change different rows cannot disturb each other."

Beginners do see a problem of the kind "both sell the same seat". 66 beginners from five schools looked at a plan to sell
tickets by phone with more than one seller, and 64 of them named this problem
([Common sense about tickets, 2010](https://cacmb4.acm.org/magazines/2010/7/95044-commonsense-understanding-of-concurrency-computing-students-and-concert-tickets),
measured, no control group). The question asked for problems, so it told them that there are some. There, both sellers change the same thing. So the scene must show the harder case: different things.

**Candidates.**

- Before the search: two guards in two lanes, and both see the same old picture. See "Two columns with steps".
- **The plane with an edge.** One axis for each row, and a line that separates the good places from the bad ones. Ada
  goes left, Ben goes down, and both start at the same place. Passes. The rule is one object, and both people see it. Limits: it
  shows two rows, not three, and the reader must learn first that a place means two numbers. So the scene builds the
  place in two moves, with the numbers beside it, and each place shows its sum. The edge is then a stair between the sums
  2 and 3. A paper about rules in distributed databases draws the
  allowed and the reachable places of two numbers in a plane ([Whittaker and Hellerstein 2020](https://mwhittaker.github.io/publications/iconfluence_vldbj2020.pdf),
  practice, part). Its example is about other
  things: there, each pair differs from the start in both numbers, and the paper shows that the bad place cannot be reached. The same picture is known for robots, where the place in a space says how far each robot has gone, and a region stands for a
  collision ([Gregoire 2014](https://arxiv.org/pdf/1410.0879), practice, part).
- Two columns with steps, one for each person ([t7y](https://t7y.github.io/pg_isolation_levels/demos/03-write-skew/) and
  figure 1 of [Ports and Grittner 2012](https://arxiv.org/pdf/1208.4179), practice). It
  shows that both looks come before both changes. Fails: the rule is only a sentence, so the reader must do the sum in the
  head, and cannot see why five guards would be enough.
- One row with the guards of both doors. Ada takes one away at the left end and Ben at the right end, and a line shows the length of three.
  Passes for the question "why is it too few?", and it is easier to read than a plane. Weak: it works only for a rule about a sum.
  The start, the two results and the result of both cannot be seen at one time, so the reader must keep them in the head.
- An arrow from each person to the other one, because each one has read what the other one changes. The two arrows
  make a ring ([Jaffray](https://www.cockroachlabs.com/blog/what-write-skew-looks-like/), practice; the page has such graphs in general).
  Passes for the question "why does no order fit?". Fails for this question: the rule is not in the picture. It also has the look of
  the scene `who-comes-first`, which has this idea already.

![The plane with an edge: each change alone, both together, and one after the other](edge.svg)

![The guards of both doors in one row](row.svg)

2D is enough. Two rows are two axes, and nothing is left for a third one.

**Evidence.**

- Calculated: on a field of 3 by 3 places there are 512 rules, if a rule is any set of allowed places. The start keeps the
  rule, and a change may set any other number. For 384 of them there is a start from which two good changes of different rows break
  the rule. (With steps of one, it is 304. With "one less" as in our example, it is 124.) In each of these cases, three corners of a rectangle are
  allowed and the fourth corner is not. This is the same statement in other words, so the picture is exact.
- Calculated: 50 of the 512 rules are a separate rule for each row. None of them can break this way. So the rule must be about
  both rows together. The other 78 rules cannot break either.
- Practice: an early paper about write skew says that a rule between x and y can break. In its example, a bank lets one account
  go below zero as long as the sum of both does not
  ([Berenson and others 1995](https://arxiv.org/pdf/cs/0701157), part). The paper about PostgreSQL has two doctors on call and says that
  the locks for changes do not help, because the two people change different rows
  ([Ports and Grittner 2012](https://arxiv.org/pdf/1208.4179), part).
- Practice for a plane with a rule as a region: two papers from other fields, see the candidates. Neither of them draws write skew.
- Argument that the plane is clear: "different rows", "the same old picture" and "the rule" are each one thing that the eye can see.
- Argument: 2 guards at each door are enough to show the case, and small numbers can be counted.

**Recommendation.** The plane with an edge. The reason is the structure: what a person can do in the idea, change one row, is what
one can do in the picture, move along one axis. Show the numbers of the two rows beside it, because no learner was tested with the plane alone.

## Idea 2: A check of the own row does not see it

**Idea.** A database can refuse a change if another person has changed the same row since the start. This check does not see
write skew, because the rows are different. If the check also looks at the rows that were only read, the second person is
stopped, looks again, and decides with the new numbers.

**Structure.** A list of rows, and a set of rows that a check compares. Operation: make the set larger. The same: the check
compares the row now with the row in the old picture.

**Usual errors.** Our guess, not tested: "The database refuses a change from an old copy, so nothing can go wrong." This is the check of
the scene `lost-update`. It is right for one row.

**Candidates.**

- Before the search: the words "for update" at the rows that were read. Fails: the words do not show which rows the check compares.
- **The two rows as they are now, with a frame around the rows that the check looks at.** The scene `lost-update` has the
  case in which both people change the same row, and this check stops the second one. Here they change different rows, and the
  frame has only the row without a change. Then the frame grows. Passes. The set that the question asks about is one object: the frame.
- The arrows between the two people, and the rule that two such arrows in a row are dangerous. PostgreSQL looks for this
  ([Ports and Grittner 2012](https://arxiv.org/pdf/1208.4179), practice, part). Fails here: it is a third idea, and it also
  stops some people who do no harm.

**Evidence.**

- Calculated: 10 allowed starts, two people, and the 6 orders of "look" and "write". Of these 60 courses, 12 break the rule with the
  narrow check: the three starts with four guards, and the four orders in which both look before one of them writes. If both
  change the same row, the narrow check lets no course break the rule. With the wide check, none of the 60 courses breaks it.
- Calculated: the wide check has a price. It stops somebody in 24 of the 60 courses, and in 12 of them the end is the same as
  without it, so the person did the work twice for nothing.
- Practice: PostgreSQL has two ways. The level "serializable" looks for the danger and stops one person, and the program must
  start this person again ([PostgreSQL 15](https://www.postgresql.org/docs/15/transaction-iso.html)). Or the program reads with "for update". A row
  that was only locked, and not changed, does not stop the other person later
  ([PostgreSQL 15](https://www.postgresql.org/docs/15/transaction-iso.html),
  [PostgreSQL 18](https://www.postgresql.org/docs/18/applevel-consistency.html)). In our example, both people read
  both rows "for update". The second one waits at this read. At the level "repeatable read" it then fails, because the first one has
  changed a row. At the usual level, "read committed", there is no error: the read gives the new number. If only one of the
  two reads "for update", the rule can still break. This is our conclusion from the two pages. We did not run it.
- Practice: both ways must be asked for. So a small note must say that not each database does this by itself.
- A limit: a rule that the database itself checks on the data of now, such as a key, does not break this way. The book says so (page 875). The
  scene does not show it.

**Recommendation.** The frame around the rows. It is the smallest picture of "what the check looks at", and the same frame can
stand around one row or around two.
