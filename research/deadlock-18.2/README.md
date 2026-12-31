---
section: Database System Concepts, 7th edition, section 18.2, pages 849 to 853; Operating Systems, Three Easy Pieces, version 1.10, sections 31.6 and 32.3
scenes: [waiting-ring]
date: 2026-12-31
---

# Deadlock: how to draw each idea

**The question of the scene.** Why can people wait for each other without an end?

**The answer.** If waiting arrows make a ring, nobody in the ring can ever go on. So one member must
give up, or all take their locks in one fixed order, and no ring can form.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. A ring of waiting never ends | Each thing is a place. A person stands between the two things that they need: one hand holds the first thing, and the other one reaches for the second. A line of waiting ends from its free end. A ring has no free end | Calculated that it is exact. Argument that it is clear | **People with two hands.** The recommendation was taken without a separate answer of the owner, so it can still change |
| 2. One of the ring must give up | The same picture. A person outside the ring gives up, and the ring stays. A person in the ring gives up, and the ring opens | Calculated. Practice for the rule | The picture of idea 1 |
| 3. One order for all things makes a ring impossible | The same things move onto levels, and the arrow of each person goes from the lower thing to the higher one. A ring needs an arrow that goes down | Calculated, and a short proof | The picture of idea 1 |

**No study was found that compares pictures of a deadlock.** One study with 22 people tested pictures
and motion for three problems together, and one of them was a deadlock. It found no clear difference in
what people learned. So the recommendations are reasons, not proof.

What the research changed:

- The usual picture has the people as points, and an arrow means "waits for". It shows the ring well. But
  the things are only words at its arrows, so it shows an order of the things only as numbers that rise
  from arrow to arrow. In our picture, the things are the points. Then the rule is a direction, up, and the proof is one look: a way
  that only goes up does not come back.
- The usual picture also has the same form as the precedence graph in the scene `who-comes-first`:
  people as points, arrows between them, and a ring is bad. There, a ring means that no order fits. Here,
  it means that nobody can go on. Two different meanings need two different pictures.
- A person who waits is not always in the ring. If a person outside gives up, the ring stays. Most
  texts that we read do not show this case, so the scene has a fourth person.
- One order allows less than what is safe. With three people around three things, 6 of the 8 choices are
  safe. For each of them there is some order that fits, but the order 1, 2, 3 allows only one of them. In
  general, a mix of plans can also be safe without any order: this is so for 6 of the 225 pairs of plans
  in idea 3.

### Example data

The data is our own. A shop has a lock on the price of each thing. Each person needs two locks, takes
them one after the other, and lets go of both at the end.

| Person | Holds | Needs too |
| --- | --- | --- |
| Ada | hat | shirt |
| Ben | shirt | shoes |
| Cem | shoes | hat |
| Dan | bag | hat |

- Without Cem and Dan, the shoes are free. Ben goes on and is done, then Ada.
- With Cem, there is a ring: Ada, Ben, Cem. Dan waits for Ada, and is not in the ring.
- If one of the four gives up, these people can go on:

| Gives up | Can go on then |
| --- | --- |
| Ada | Cem, Ben and Dan |
| Ben | Ada, Cem and Dan |
| Cem | Ben, Ada and Dan |
| Dan | nobody |

The rule: shirt is 1, shoes are 2, hat is 3, and each person takes the lower number first. Of the three
people of the ring, only Ada must change: the shirt first, then the hat. Dan and the bag are not in this
part of the example. With 0 for the bag, Dan follows the rule already.

All choices of Ada, Ben and Cem. All start at the same time. If two want the same thing first, the first
one in the alphabet gets it. After that, if more than one can go on, the person with the highest number
does. These two rules are our choice. In this example they change only the order of the people, and not who
gets stuck:

| Ada | Ben | Cem | Who is done, in this order |
| --- | --- | --- | --- |
| hat, shirt | shirt, shoes | shoes, hat | nobody: a ring |
| hat, shirt | shirt, shoes | hat, shoes | Ben, Ada, Cem |
| hat, shirt | shoes, shirt | shoes, hat | Ada, Ben, Cem |
| hat, shirt | shoes, shirt | hat, shoes | Ada, Ben, Cem |
| shirt, hat | shirt, shoes | shoes, hat | Cem, Ada, Ben |
| shirt, hat | shirt, shoes | hat, shoes | Cem, Ada, Ben |
| shirt, hat | shoes, shirt | shoes, hat | Ada, Ben, Cem |
| shirt, hat | shoes, shirt | hat, shoes | nobody: a ring |

### How to read this file

- The sources were read with a tool that gives text and quotes, not the pictures of a page. "(part)"
  means that only a part was read, or that a part was read as a summary.
- "Calculated" means that a program of ours tried all cases of a small model. The counts are counts of
  cases, not chances.
- In the whole file, a lock has one holder at a time. If many people can hold one lock to read, a person
  who wants to write waits for all of them, and has one arrow for each.

## Idea 1: A ring of waiting never ends

**Idea.** A person who waits goes on only when the holder is done. In a line of waiting, the last one can
go on, so all are done in the end. In a ring, each one waits for the next one, so nobody is ever done.

**Structure.** Without the words of the topic: places, and a link from a place that is taken to a place
that is wanted. Each place has at most one link that starts there. Objects: things, people. Operation:
take a thing, let go of all. The same: a person keeps what they have until they are done.

**Usual errors.**

- To think that it goes on after some time, or that only one of them must wait. In one task, teams of
  third-year students looked at a small program that stops in a deadlock. 50% of the teams saw the deadlock,
  30% thought that one thread gets everything in the end, and 10% called it starvation
  ([Traversaro and others 2024](https://infedu.vu.lt/journal/INFEDU/article/785/file/pdf), measured, part, about
  ten teams, no control group). The program has messages and no order of locks, so it is indirect.
- To call each endless wait a deadlock. If others always go first, a person can wait without an end, and
  without a ring. This is starvation. It is another idea, and the scene has no case of it.

**Candidates.**

- Before the search: people as points and an arrow to the person who has the thing. See the second candidate.
- **People with two hands.** Each thing is a card. A person is a name between two cards, with a thick line to
  the thing that they hold and an arrow to the thing that they want. The arrow stops before the card
  while another person holds it. When the person gets it, the arrow becomes a thick line too. The arrow
  always goes from the first thing to the second one, also while the person has nothing yet. A line is
  bright when the person has this thing or waits for it, and quiet before that. Passes. It
  shows what is held, what is wanted and who is free to go on. Limit: a person who needs three things
  needs a third hand. No source that we opened draws it this way for the locks of a database. The nearest one is
  the round table in which each person sits between two forks.
- People as points, and an arrow means "waits for". PostgreSQL looks for a ring in this graph
  ([source code](https://doxygen.postgresql.org/deadlock_8c_source.html), practice, part). Passes for the question
  "who is stuck?". Fails for idea 3: the things are not in the picture, only at the arrows.
- People and things as points, with one arrow from a thing to its holder and one from a person to the thing
  that they want ([lecture](https://courses.grainger.illinois.edu/cs241/sp2014/lecture/23-deadlock.pdf) and
  [course book](https://cs341.cs.illinois.edu/coursebook/Deadlock) of one university, practice;
  [MySQL](https://dev.mysql.com/blog-archive/innodb-data-locking-part-3-deadlocks/), practice, part). Passes for
  the same question. Weak: the two kinds of arrows look the same and mean different things, and the ring has
  twice as many points. Our picture is this one, with each person and their two arrows as one object.
- Bars over time with "waits", as in the scene `all-locks-held`. Fails: a person who waits for a long time
  and a person who waits without an end look the same, because the bar stops at the edge of the picture.
- A table: each line says what a thread holds and what it wants
  ([Oracle](https://docs.oracle.com/cd/E60778_01/html/E60750/gepeb.html), practice). Fails: the reader must follow the
  ring from line to line in the head.

![A person between two things: a line, a ring, and levels](hands.svg)

![The usual graph: only people are points](people.svg)

2D is enough. The places have no distance and no size that means something.

**Evidence.**

- Calculated: four people, and each one waits for one other person or for nobody. There are 256 cases, and in
  131 of them some people can never go on. These are exactly the cases with a ring. If a person can wait for more than one, and needs all of them, there are 4096 cases, and people
  are stuck in 3553 of them. Again, these are exactly the cases with a ring. If one of them is enough, a
  ring can be there and nobody is stuck, but this is not a case of locks.
- Measured, with no result for one picture alone: 22 people learned with a book or with a picture that moves. The
  topics were three problems of threads, and one was the round table with a deadlock. Two weeks later the
  group with the picture had 9.9 points and the other group 10.5, and this difference can be chance (p = 0.34). The
  group with the picture found the lesson more engaging, but it also had lower exam scores before
  ([Adams and others 2019](https://par.nsf.gov/servlets/purl/10113207)). This is no result for our picture and none against
  it.

**Recommendation.** People with two hands. The reason is the structure: the ring goes through things and people,
and idea 3 is about the things.

## Idea 2: One of the ring must give up

**Idea.** Time does not open a ring. One of its people must let go of what they have, and start again later.
It does not help if a person outside the ring gives up.

**Structure.** The same objects. Operation: take one link away. The same: a ring opens exactly if one of its
own links goes.

**Usual errors.** Our guess, not tested: people think that each person who is stuck can open the ring. No study was
found.

**Candidates.**

- Before the search: the ring, and one person lets go.
- The same picture with a fourth person who waits for one of the ring. First this person gives up, and nothing else
  changes. Then one of the ring gives up. Passes.
- A picture of cars at a crossing, where one car must go back. It is a common story, but we opened no source
  that draws it. Passes, also for a car behind the crossing, which is stuck and not in the ring. It shows no order for
  idea 3, so it would be a second picture.

**Evidence.**

- Calculated: in the 131 cases with stuck people, a ring opens for each choice of one of its own people, and for no
  choice of a person outside. Two rings without a common person
  need two people who give up.
- Practice: MySQL takes one of the people on the ring as the victim, and it prefers one with little work
  ([MySQL](https://dev.mysql.com/blog-archive/innodb-data-locking-part-3-deadlocks/), part). PostgreSQL ends the
  transaction that made the check, if another order of the people who wait does not open the ring. This can
  happen with locks that more than one person can hold
  ([source code](https://doxygen.postgresql.org/deadlock_8c_source.html), part). So the scene must not say that there is
  one right person.

**Recommendation.** The same picture, with the fourth person. Ask if it helps when this person gives up.

## Idea 3: One order for all things makes a ring impossible

**Idea.** Give each thing a number. Each person takes the lower number first. Then each person who waits wants a higher
number than all numbers that they have, so no ring can form.

**Structure.** The same links, but the places have an order, and each link goes up. A way that only goes up never comes
back to its start. The same: the order is one for all people, and nobody changes it.

**Usual errors.** Our guess, not tested. No study was found.

- To think that each person needs only some fixed order of their own. In the ring of our example, each person can keep
  their own order, and all of them are stuck. The order must be the same for all.
- To think that the rule finds a ring. It prevents one, and nobody must look for it.

**Candidates.**

- Before the search: numbers at the things, and the arrow of one person turns.
- **The same things on levels**, with number 1 at the bottom. The arrow of Ada goes down, and it is the only one. With the
  rule it must turn, and then all arrows go up. The numbers are chosen so that the ring only tilts, and no thing
  crosses another one on its way to its level. Passes. No source that we opened draws it this way.
- The round table, where one person takes the forks the other way round. With numbers at the forks, it is the
  same rule ([course book](https://cs341.cs.illinois.edu/coursebook/Deadlock), practice). Passes. Weak: the numbers have no
  direction in the picture, so the reader sees one person who turns, and not why a ring is impossible.
- The things in one line from left to right. Passes too, and it has the same structure. "Up" is stronger than
  "right", because the arrow that breaks the rule is then the only one that goes down.
- No picture, only the sentence "take the locks in one order". Fails: a university lecture gives the rule and then asks why it
  is enough ([lecture](https://courses.grainger.illinois.edu/cs241/sp2014/lecture/23-deadlock.pdf), practice). The reason
  is the part that needs the picture.

**Evidence.**

- A proof: look at the person who holds the thing with the highest number of all things that are taken. If this person
  waits, they want a still higher one, and nobody has it. So this person can go on. If nothing is taken, anybody can
  start. This is true at each moment, and people and plans have an end, so all are done, if a free thing goes to
  one of the people who want it. MySQL gives the same reason: with one order, all arrows go forward only
  ([MySQL](https://dev.mysql.com/blog-archive/innodb-data-locking-part-3-deadlocks/), practice, part).
- Calculated: three people, four things, and each person takes one to three of them in rising order. In all 2744 cases,
  each possible course ends with all people done. With any order, two people who each take one to
  three of three things have 225 pairs of plans, and 66 of them can get stuck.
- Calculated: three things in a ring, and a person between each two. In 2 of the 8 choices they can get stuck, the ones in
  which all turn the same way. With four things it is 2 of 16, and with five 2 of 32.
- Argument, and a very old one: Dijkstra put an arrow between two neighbours who both want to eat or do so, and showed
  that no way of arrows ever comes back to its start, because of the person at whom each new arrow starts
  ([EWD 625](https://www.cs.utexas.edu/~EWD/transcriptions/EWD06xx/EWD625.html)).
- A limit of the rule: a person who needs a lower thing later must first let go of the higher ones. In a database with the
  two phases of the scene `all-locks-held`, this person must let go of all and start again. So it is not
  always practical ([Wikipedia](https://en.wikipedia.org/wiki/Dining_philosophers), practice). A database usually does not know
  before what a person needs next, so it looks for rings. A program with threads usually has no way to take back the work of a thread, so it uses the
  rule. The last two sentences are our summary of the two books, not a measured result.

**Recommendation.** The things on levels. Ask if the arrows can still make a ring. In the last step, a person can turn the
arrow of each person, and make a ring again.
