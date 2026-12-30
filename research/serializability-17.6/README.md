---
section: Database System Concepts, 7th edition, section 17.6, pages 812 to 819
scenes: [serializable-mix, who-comes-first]
date: 2026-12-28
---

# Serializability: how to draw each idea

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. A mix can go wrong | One shirt with two prices that must agree. After the mix they do not agree | Argument | Not open |
| 2. What "correct" means | The two orders "one after the other", with two different results, and both are right | Argument, and calculated | Not open |
| 3. Conflict, and sliding apart | Two grooves, one for each price. A step fills its groove, and a number lies between two steps | Calculated that it is exact. Argument that it is clear | **Chosen: grooves** |
| 4. The precedence graph | Each price says who is first. Each of these becomes an arrow between two people | Calculated that it is exact. Argument that it is clear | **From grooves to arrows.** The recommendation was taken without a separate answer of the owner, so it can still change |
| 5. The test is careful | The same stuck mix, with one word changed on two steps. Now the prices agree | Calculated, and one indirect, measured result | Not open |

**No study was found that compares two pictures of a schedule with learners**, and none
about the usual errors with conflicts or precedence graphs. One study measured a teaching
tool for this topic: the learners liked it, but their test was not clearly better (idea 3).
The recommendations are reasons, not proof.

The scene `serializable-mix` shows the ideas 1, 2, 3 and 5. The scene `who-comes-first` shows
idea 4.

What the research changed:

- The row of cards that change places is out. It shows that two steps change places, but not
  why two other steps cannot.
- The columns are the prices, not the people. The usual table has one column for each
  person. Then two steps on the same data stand in different columns, and the eye does not
  see that they meet.
- The numbers decide if the scene is true. If both people only add, a crossed order between
  two accounts still gives the right money. So one person adds and the other one halves the
  price.
- The question is not "is it safe?". It is "which swap changes no number?" and "who can be
  first?".
- The scene must say that a stuck mix is not always wrong, and it must show one.

### Example data

The data is our own. One shirt costs 60, in the shop and on the web. The two prices must
agree at the end. Ada adds 20 to both prices. Ben halves both prices. One step reads a price
and writes a new one, and nobody comes between the two. Both people start in the shop.

| Mix | 9:01 | 9:02 | 9:03 | 9:04 | Shop | Web | Slides apart |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Ada first | Ada shop | Ada web | Ben shop | Ben web | 60, 80, 40 | 60, 80, 40 | It is apart |
| Ben first | Ben shop | Ben web | Ada shop | Ada web | 60, 30, 50 | 60, 30, 50 | It is apart |
| The first mix | Ben shop | Ada shop | Ada web | Ben web | 60, 30, 50 | 60, 80, 40 | No |
| A good mix | Ada shop | Ben shop | Ada web | Ben web | 60, 80, 40 | 60, 80, 40 | Yes: Ada, then Ben |
| A stuck mix | Ada shop | Ben shop | Ben web | Ada web | 60, 80, 40 | 60, 30, 50 | No |

If Ben adds 10 and does not halve, the stuck mix gives 60, 80, 90 in the shop and 60, 70, 90
on the web. Both orders "one after the other" give 90 and 90, too.

This makes 6 mixes. 4 of them slide apart, and these are exactly the 4 in which the prices
agree at the end. The other 2 are the first mix and the stuck mix. If Ben adds 10, still
only 4 slide apart, but the prices agree in all 6.

For idea 4 there are three people and three prices: in the shop, on the web and in the app.
Each two people meet at one price. A step still reads a price and writes a new one. The work
has no numbers, because the arrows are the same for any work.

| Mix | 9:01 | 9:02 | 9:03 | 9:04 | 9:05 | 9:06 | Arrows | Order |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A good mix | Ada shop | Cem web | Ben shop | Cem app | Ada web | Ben app | Ada to Ben, Cem to Ada, Cem to Ben | Cem, Ada, Ben |
| A ring | Ada shop | Cem web | Ben shop | Ben app | Ada web | Cem app | Ada to Ben, Cem to Ada, Ben to Cem | None |

The two mixes differ only in the two steps in the app. In the good mix Ada starts first, but
Cem comes first in the order. So the start does not decide the order. If each price can have
either person first, there are 8 ways to set the arrows, and 2 of them are a ring. 14 of the 90
mixes of this work have a ring.

### How to read this file

- The sources were read with a tool that gives text and quotes, not the pictures of a page.
  "(part)" means that only a part was read, and "(abstract)" only the abstract.
- Two other readers opened each source again and corrected the claims.
- "Calculated" means that a program of ours tried all mixes, and that a second program,
  written without a look at the first one, gave the same numbers. The mixes with "read,
  write, read, write" have two people who both go from the first price to the second one.
- A "dirty read" is a read of a value that another transaction wrote and did not commit yet.
  An "anomaly" is a wrong result that a mix can give. An "isolation level" says which
  anomalies a database permits. "View serializable" is a weaker test than conflict
  serializable: each read finds the same writer as in some order of one after the other, and
  the last writer is the same.

## Idea 1: A mix can go wrong

**Idea.** Two transactions are right alone. If their steps mix, the result can be wrong.

**Structure.** Objects: people, prices, steps. Operation: do the next step of one person.
The same: each person does their own steps in their own order.

**Usual errors.**

- Beginners see the coarse danger. 64 of 66 said that two sellers can sell one seat to two
  people. But only 6 of 66 described how the single steps mix
  ([Lewandowski and others](https://cacm.acm.org/?p=31195), measured, part, beginners in the
  first week of a course, compared only with an earlier study). So "can this go wrong?" is
  too easy as a question.
- What the other person did is hard to see. In a practice system for two transactions, 72.1%
  of all answers were right. At the weakest isolation level only 38.8% were right about a
  dirty read
  ([IPSJ report](https://ipsj.ixsq.nii.ac.jp/record/224128/files/IPSJ-CE23168004.pdf),
  measured, 53 students, part, no control group). The learners had already seen the steps of
  the other person. The authors think that they did not notice the missing commit. So to
  show both people is not enough: the picture must point to the step that matters.

**Candidates.**

- Before the search: one bank account, both people read 100, and one deposit is lost. It is
  the strongest picture of a lost update. Fails for this scene: with one account and two
  people who write, no two steps of different people can change places, except two reads. So
  it cannot lead to idea 3. It can be a scene of its own.
- Two prices of one shirt that must agree. The error is visible without a sum: 40 and 50.
  Passes.
- A transfer between two accounts, and the sum at the end. It is the usual example. Fails:
  the learner must add before the error is visible. A sum can also be right in a wrong mix.
  Take the two transfers that the book uses, 50 and 10 percent, from an account with 1000 to
  an account with 2000. Each person reads, writes, reads, writes. Then 26 of 70 mixes keep
  the sum, and only 14 of them give the balances of one after the other (calculated).

**Evidence.** Argument, our own. The two results above are indirect: seats and isolation
levels, not schedules.

**Recommendation.** Two prices that must agree. A line joins the two last prices when they
are equal, as in the scene `join-look-up`. The lost update, in which a step is split into
its read and its write, is a different error and gets its own scene.

## Idea 2: What "correct" means

**Idea.** A mix is correct if it does the same as some order of one after the other. Any of
these orders is good.

**Structure.** Objects: mixes and results. Operation: do all steps of one person, then all
steps of the other one. The same: what each person does.

**Usual errors.** No study was found. A risk that we see: a learner can think that the
person who starts first must be first in the order. In an example of
[CMU](https://15445.courses.cs.cmu.edu/fall2025/slides/17-concurrencycontrol.pdf) (practice,
part), a transaction comes after another one in the order although it started before it.

**Candidates.**

- Before the search: both orders give the same right answer, 170. Fails: then the word
  "some" is not visible.
- Two orders with two different results: 40 and 40, or 50 and 50. Both are right, because
  the prices agree. Passes.
- A row of states, with one whole transaction between two states
  ([Crooks and others](https://www.cs.cornell.edu/~youerpu/papers/2017-podc-seeing.pdf),
  argument, part). An application sees some of these states. Fails here: the single steps
  are not visible, and idea 3 is about single steps.

**Evidence.** Calculated: with two fixed amounts the two orders always give the same
balances, so the idea cannot be seen. With one amount and one percentage they differ. The
rest is argument.

**Recommendation.** Show both orders one after the other in the same picture. The words "Ada
first, then Ben" stand below them. The same words come back in cream when a mix slides
apart, with the sentence "As if Ada went first, then Ben." This is what "safe" means. "The
prices agree" is only its sign.

## Idea 3: Conflict, and sliding apart

**Idea.** Two neighbours in time, from two different people, can change places if they work
on different data, or if both only read. If such swaps bring a mix to one after the other,
it is safe.

**Structure.** Without the words of the topic: a list of things, where some pairs of
neighbours can change places and others cannot. Objects: steps. Operation: swap two
neighbours. The same: the order of each pair in conflict, and so each number that a person
finds. Mathematics knows this as words in which some neighbours can swap, also called
traces. A heap of pieces is a known picture of it
([Krattenthaler](https://www.mat.univie.ac.at/~kratt/artikel/heaps.pdf), argument, part).

**Usual errors.** No study was found about the usual errors with conflicts or swaps.

**Candidates.**

- Before the search, picture A: one row of cards in time order. Neighbours change places,
  and some pairs refuse. Fails: the row does not show why a pair refuses, because the reason
  is the data and the numbers. A failed try also proves nothing: other swaps could still
  help. If each person has "read, write, read, write", up to 6 mixes belong to one unsafe
  group, in which each mix can become each other one, and none of them is one after the
  other (calculated).
- Before the search, picture B: one column for each account, with one row for each read and
  each write. This is the picture "pages" below.
- **Grooves.** One groove for each price, and time goes along it. A step fills its groove,
  so two steps on the same price cannot pass. The number that the first step made lies
  between them, and the second step needs it. So the thing that stops the hand is the
  reason. Two steps in different grooves slide past each other, and no number changes. Safe
  is visible: all steps of one person are on one side. "Stuck" has a short proof in the
  picture: in one groove Ada is first, and in the other one Ben is first. Passes. Limits:
  nothing in the picture says that the steps of one person keep their order. A step is a
  read and a write together, so a lost update is not visible. Two steps that only read could
  pass in the same groove, and the picture needs a thinner step for this. For three people
  see idea 4.
- **Pages.** One column for each price, time goes down, one row for each read and each
  write. It is nearer to the book, and it shows a lost update. Passes. Weakness: 8 rows and
  not 4 steps. And the short rule "the same person is first on each page" is wrong here. If
  "first" means the top row of a page, the rule accepts mixes that are not safe: 32 of 70
  (calculated). The rule is right for the grooves, because there a step is closed.
- The usual table with one column for each person
  ([CMU](https://15445.courses.cs.cmu.edu/fall2025/slides/17-concurrencycontrol.pdf),
  practice, part). Fails as the first picture: it is exact, but steps on the same data stand
  in different columns, and the numbers between the steps are not in it. The reason must be
  believed.
- Rope and nails. The steps of Ada go to the right and the steps of Ben go up, so a mix is a
  path in a grid. A conflict is a nail, and a swap moves the path over one free square. A
  mix is safe if all nails are on one side. The grid is known from proofs about locks
  ([Yannakakis and others 1979](https://www.eecs.harvard.edu/~htk/publication/1979-focs-yannakakis-papadimitriou-kung.pdf),
  argument, part). The nails are ours. It is exact for two people: no error in the 106,400
  mixes in which each person has one to three steps, and each step reads or writes one of
  two things (calculated). Fails as the first picture: no axis is time, no number is
  visible, and the learner must first learn to read it.

![Grooves, three moments](grooves.svg)

![Pages, three moments with the same data](pages.svg)

2D is enough. No third axis was found that carries information for two people.

**Evidence.**

- Calculated: in the grooves, the same person is first at both prices exactly when allowed
  swaps can bring the mix to one after the other. It is true for all 24 orders of the four
  steps. No allowed swap changes a number, whatever the two people do with a price. The
  tests of the scene check this.
- Indirect and measured: people who drew sequence diagrams reasoned better about what a
  concurrent program can do than people who drew nothing
  ([Memphis](https://digitalcommons.memphis.edu/facpubs/2675), abstract, number of people
  not given). It speaks for a learner who acts in the picture. It does not test our picture.
- No effect found, two times. Live animations of three classic problems gave 9.9 in a quiz
  and a textbook section gave 10.5, no significant difference, but learners called the
  animations more engaging, 4.2 against 2.8 of 5
  ([Calvin College and Illinois](https://par.nsf.gov/servlets/purl/10113207), measured, 22
  people, part). A tool that teaches conflict serializability and related properties gave
  8.38 of 12 in a test, against 6.52 without it, which is not significant, and learners
  rated it better than the text
  ([Barker and Douglas](https://core.ac.uk/download/161113092.pdf), measured, 29 and 47
  people, part). It shows a schedule as a list of text. So "I like it" is not a proof that a
  scene teaches.

**Recommendation.** Grooves. The reason is the structure: what cannot move in the picture
cannot move in the idea, and for the same cause. Ask two questions in the picture: "Which
swap changes no number?" and "Can this one slide apart?".

## Idea 4: The precedence graph

**Idea.** Draw an arrow from the person who comes first to the person who comes second, for
each conflict. The mix is safe if no way along the arrows comes back to its start.

**Structure.** Objects: people, and an order for each pair in conflict. Operation: put the
people in one line so that all arrows go forward. The same: the arrows, because no allowed
swap can turn one around.

**Usual errors.** No study was found.

**Candidates.**

- Before the search: no picture was planned.
- From grooves to arrows. Each groove says who is first. This becomes an arrow with the name
  of the price, and all steps of a person shrink to one circle. Then three people and three
  prices: each pair alone looks fine, and the arrows make a ring. Passes. A tool draws the
  arrows between the single steps ([IsoBugView](https://par.nsf.gov/servlets/purl/10402624),
  practice, part). The way from the steps to the circles is ours.
- The graph alone. It is the usual picture, and it is exact. Passes. Weakness: it does not
  say which step made an arrow. Two mixes that no swaps join can have the same graph
  ([Stanford](https://web.stanford.edu/class/cs245/win2020/slides/12-Concurrency-p2.pdf),
  practice, part), but only if the graph has a cycle.

![From "who is first" to the graph](who-is-first.svg)

**Evidence.** Calculated: with two people who are in conflict, the graph has only three
forms, so it adds little. With three people and three prices, where each price has two of
the people and all three go around in the same direction, 48 of 90 mixes have a ring that no
pair shows. In the other cases it is 14 of 90.

Calculated for the scene: in all 90 mixes, swaps can bring the steps to one after the other
exactly when the arrows make no ring, and then the order is the one of the arrows. A ring does
not prove a wrong result: if all three people only add, the mix with the ring gives the right
prices.

**The question of the scene.** How do you see if a mix is as good as taking turns?
**The answer.** Each conflict puts one person before another, and an order of turns that keeps
all of these arrows exists exactly when the arrows make no ring.

**Recommendation.** From grooves to arrows, in a second scene with three people. There is no
third partner color, so the people have names and one color, and the arrows have the other one.
An arrow grows in its groove, from the first step to the second one. Then a copy of the two
steps goes to the circles of the people, and equal names lie on each other. Without a ring, the
people can stand in a row so that each arrow goes forward, and the steps slide apart in the same
order. Ask the same question two times: "Who can be first?" At the end, the person turns the
arrows.

## Idea 5: The test is careful

**Idea.** A mix that slides apart is always safe. A mix that is stuck can still be right.

**Structure.** Objects: mixes, and two sets of mixes: "slides apart" and "right". The first
one is inside the second one. The same: the order of the steps. Only the work changes.

**Usual errors.** Many learners take a rule and its reverse as the same. 71% of 2,663 good
13-year-old pupils said that "if P then Q" and "if Q then P" say the same thing
([Hoyles and Küchemann](https://discovery.ucl.ac.uk/id/eprint/1515594/1/Hoyles2002students193%28text%29.pdf),
measured, part). It is a statement about numbers, so it is indirect. We expect the same
here: "slides apart, so safe" becomes "stuck, so wrong".

**Candidates.**

- Before the search: a mix of two people who only add. Its order is crossed, and the money
  is right. The candidate below is the same idea in the same picture.
- The same stuck mix, and "half" becomes "+ 10". The order stays, the steps stay stuck, and
  now both prices are 90. Passes. CMU has the same idea for a teacher: change only the work,
  a sum into a count, and the result becomes right
  ([CMU](https://15445.courses.cs.cmu.edu/fall2025/slides/17-concurrencycontrol.pdf),
  practice, part).
- Rings inside each other: serial, conflict serializable, view serializable, all mixes
  ([CMU](https://15445.courses.cs.cmu.edu/fall2025/slides/17-concurrencycontrol.pdf),
  practice, part). Fails: it has no place for "the result is right". Our example is outside
  of the ring "view serializable", and it is still right.

**Evidence.** Calculated: if Ben adds 10, 2 of 6 mixes are stuck, and both are right. No mix
that slides apart is wrong. The result about the reverse of a rule is measured, but
indirect.

**Recommendation.** One changed word on the two steps of Ben, directly after the stuck mix.
The sentence is "Stuck is not always wrong.", and a note says that the mix is still stuck.

## What the first test readers changed

Two readers without knowledge of the topic looked at stills of the scene. They were
programs, not people, so this is weak evidence. Both answered the two questions right, and
both explained the name in the end. These points were not clear, and the scene has changed:

- The title of a step gave the answer to the second question away.
- "The 80 is in the way" did not say what would happen without it. Now a note says "Before
  Ada, Ben would find 60, not 80."
- "In conflict" stood only beside the stuck mix, so it looked like the reason. The reason is
  that the two prices ask for two different orders. Now the scene says this, and it explains
  "conflict" at the first pair that cannot swap.
- "Safe" had no meaning before its first use.

A check of the facts found one real error: in the first mix, Ben had changed the order of
their own steps, so it was not a mix of the same work.
