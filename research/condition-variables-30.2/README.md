---
section: Operating Systems, Three Easy Pieces, version 1.10, sections 30.2 and 30.3 and appendix D, sections D.2 to D.5, PDF pages 388 to 398 and 800 to 806
scenes: [woken-not-served]
date: 2026-12-31
---

# Condition variables: how to draw a thread that is awake, but too late

**The question of the scene.** Why can somebody be woken for bread, and find none?

**The answer.** A signal moves a sleeping thread to the line for the lock. It does not give the thread the lock, and not the item. Another
thread can go in first and take the item. So the woken thread must look again. And if threads with different wishes sleep in one place, the signal
can wake one that can do nothing with it.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. Awake is not inside | A map of four places: the bench (asleep), the line (awake), a room for one person (with the lock), and out. A call moves a person from the bench to the end of the line, and not into the room | Calculated that it is exact. Argument that it is clear | **The map.** The recommendation was taken without a separate answer of the owner, so it can still change |
| 2. On a mixed bench, a call can wake the wrong sleeper | The same map. Customers and bakers sleep on one bench. Then two benches, or a call to all | Calculated that the story is exact. Argument that the picture is clear | The picture of idea 1 |

**No study was found that tests a map like this, or the woken thread that comes too late.** One small study tested moving pictures of three
thread problems, see idea 1. The recommendations are reasons, not proof.

What the research changed:

- The plan had one baker. With one baker who comes again and again, and a line in which the first one goes in first, the wrong call does no harm: we tried all orders. The
  harm needs a baker who comes to a full table before the woken customer goes in. For this, there must be a second baker, or the lock must take people in another
  order. So the story has two bakers. Each person comes one time, with two breads for two customers, so all could be served. In the bad end, two people sleep for ever.
- The plan had people who go away when they are ready. Now they go to the place "out". So no person disappears, and the reader can count who is served.
- The scene `lost-wakeup` has the places as rows, and time to the right. This cannot be used here: two people in the line at one time are
  two lines on top of each other, see the second sketch.

### Example data

The data is our own. The table has room for one bread. A customer (Ada, Cid) wants one bread. A baker (Ben, Dan) brings one bread. Each person who goes in looks
at the table first. A person who can do nothing goes to the bench. Otherwise, the person takes or puts the bread, calls one sleeper if there is one, and goes out.

First story. Ada sleeps on the bench, and Ben goes in.

| Cid comes | The line after the call | Who gets the bread | Ada |
| --- | --- | --- | --- |
| before the call | Cid, Ada | Cid | looks again, and sleeps again |
| after the call | Ada, Cid | Ada | eats |

Second story. Ada and Cid sleep. Ben goes in, and Dan comes to the line. Ben puts a bread on the table, and the call wakes Ada. Dan looks: the table is full, so Dan goes
to the bench. Ada takes the bread, and calls. Cid and Dan are on the bench.

| The call wakes | What happens | At the end |
| --- | --- | --- |
| Cid | Cid finds no bread, and goes back to the bench | Cid and Dan sleep for ever. Dan has a bread, and Cid wants one |
| Dan | Dan puts the bread on the table, and calls Cid | all are served |
| both | Cid finds no bread, and goes back to the bench. Dan puts the bread on the table, and calls Cid | all are served |
| the bench of the bakers | only Dan is there, so it is the same as "Dan" | all are served |

### How to read this file

- The sources were read with a tool that gives text and quotes, not the pictures of a page. "(part)" means that only a part was
  read.
- "Calculated" means that a program of ours tried all orders of the steps in a small model. An order is one sequence of two kinds of events: a person comes to the line, or the lock takes a person from the line, who then does all steps. Each choice of who is woken
  gives another order. The counts are not chances.
- In the model, a person who is inside does all steps in one piece, because nobody else can be inside. After a call to all, the woken people go to the line in the order in which
  they sat down.
- "Mesa" is the rule that a call only wakes. Nearly all systems have it (section 30.2 says the same). "Hoare" is the older rule: the call also gives the lock to the
  woken thread, and it runs at once.

## Idea 1: Awake is not inside

**Idea.** A thread that sleeps on a condition variable has no lock. A signal ends its sleep, but to go on, it must get the lock again. Before that, another
thread can get the lock and change the state. So the signal says "look again". It does not say "it is yours".

**Structure.** Without the words of the topic: things move between places, and one place has room for one thing only. A message moves a thing
from the place where nothing happens to the end of a line. It does not move it into the place with one room. Objects: people, four places, one bread. Operations: join the line,
go in, sit down, wake somebody, go out. The same at each moment: each person is at one place, at most one person is inside, and only the person inside can change the table.

**Usual errors.**

- To write `if` and not `while`. The authors of Mesa name both forms: `if` is for the rule of Hoare, and `while` is for their rule, because another process can enter before
  the woken one ([Lampson and Redell 1980](https://research.cs.wisc.edu/areas/os/Qual/papers/mesa.pdf), practice, part). A course page makes the
  same change in its example, and marks it ([Michigan Tech](https://pages.mtu.edu/~shene/NSF-3/e-Book/MONITOR/monitor-types.html), practice).
- To think that the loop is there only for wake-ups without a reason. The text of one tool that checks Java code gives only this reason
  ([Error Prone](https://chromium.googlesource.com/external/github.com/google/error-prone/+show/59ab20811fb05aefbad052d1280a12ea70626569/docs/bugpattern/WaitNotInLoop.md), practice).
  But a system in which each wake-up has a reason needs the loop too, because another thread can take the thing first (calculated, see below). One engineer calls this a stolen wake-up, and
  counts it as one kind of wake-up without a reason
  ([Chen 2018](https://devblogs.microsoft.com/oldnewthing/20180201-00/?p=97946), practice).
- How often students make these errors: no study found. In a study with 15 students, wrong ideas about the lock were the most frequent, and wrong ideas about condition variables came second. The
  text does not name this one ([Li and others 2010](https://www.ppig.org/files/2010-PPIG-22nd-Li.pdf), measured, small).

**Candidates.**

- Before the search: a map with a room, a line at the door and a bench. Passes, see the next point.
- **A map of four places.** The places are the states of a thread: bench, line, inside, out. A call is a move from the bench to the end of the line, so the reader sees
  that Ada is awake and not inside, and sees who stands before Ada. Passes. We found no source with all four places. Teachers use parts of this form: slides with a room for the lock and a
  "waiting room" ([New York University](https://cs.nyu.edu/wies/teaching/cso-fa19/class26_concurrency.pdf), practice), and slides with one line for the lock and one for the condition, with a story
  about burgers ([Cornell](https://cs.cornell.edu/courses/cs4410/2022fa/schedule/slides/05-Concurrency8.pdf), practice). Limits: a map shows one moment, so the order of the moments is in the motion and in the
  captions. And the map suggests that the first one in the line goes in first. A real lock can take another one.
- The places as rows, and time to the right, as in the scene `lost-wakeup`. Fails: two people in the line at one time are two lines on top of
  each other. With a lane for each of them, the order of the line is hard to see, and here the question is who is first.
- One column of steps for each thread
  ([University of Virginia](https://www.cs.virginia.edu/~cr4bd/3130/S2026/slides/sync-monitors.html), practice: three threads, and the third one takes the item before the woken one has the lock). Passes for the question "is this order
  possible?". Fails here: the reader must keep in mind who has the lock and who sleeps.
- A circle of three states: sleeping, ready, running. Fails: it shows one thread, and the error comes from another one.

![The map: Ben calls and Ada wakes up, Ada is too late, one bench for all, both sleep, two benches](map.svg)

![The places as rows, and time to the right: the lines of Ada and Cid are on top of each other](rows-over-time.svg)

2D is enough. The places are only names. The order in the line has a meaning, but distances have none.

**Evidence.**

- Calculated, with one bread, Ada on the bench, and Ben and Cid who come. If the first one in the line goes in first, there are 7 orders. In 3 of them Cid has the bread, and in 4 of them Ada has it. If the lock can take anybody from
  the line, there are 13 orders. In 6 of them Cid has the bread.
- Calculated: with `if`, a woken person takes from an empty table in 5 of the 7 orders, and in 9 of the 13.
- Calculated: with the rule of Hoare, a customer whom Ben wakes always finds the bread. But a loop is still useful: in our model a customer calls too, because a baker can sleep, and
  this call can wake another customer.
- Practice: a signal is "a hint", and nothing stops another process from going in before the woken one ([Lampson and Redell 1980](https://research.cs.wisc.edu/areas/os/Qual/papers/mesa.pdf), part). The price of the
  Mesa rule is one more look after a wait. The rule of Hoare costs more process switches (the same source).
- Practice: the first one in the line does not always go in first. The usual lock of Java promises no order at all, and only its "fair" form prefers the thread that waits longest
  ([ReentrantLock](https://cr.openjdk.org/~alanb/sc/api/java.base/java/util/concurrent/locks/ReentrantLock.html)). So to be first in the line is no proof, and a note in the scene says this.
- Practice: POSIX asks for a loop too, and it allows wake-ups without a reason
  ([POSIX](https://man7.org/linux/man-pages/man3/pthread_cond_broadcast.3p.html)).
- Measured, for moving pictures of three classic problems with threads, one of them with a monitor: 34 students volunteered, and 22 took part. In a test two weeks later there was no clear difference to a textbook
  (9.9 points with the pictures, 10.5 without, p = 0.34), but the pictures were more engaging ([Adams and others 2019](https://par.nsf.gov/servlets/purl/10113207)). The group was small, and the textbook group was stronger before the test. So we
  cannot say that a picture alone is better than a text. The scene also asks for a guess, for the reason in the
  [general results](../../.claude/skills/research-pictures/references/learning-rules.md).

**Recommendation.** The map. The reason is the structure: the idea says "at the end of this line, and not in this room", and on a map this is one move that the reader sees.

## Idea 2: On a mixed bench, a call can wake the wrong sleeper

**Idea.** A signal wakes one sleeper, and it does not know what this sleeper waits for. If customers and bakers sleep on one bench, a customer can wake another customer. This one
can do nothing, and sleeps again. The call is used up, and nobody is left to call. Two benches repair it, or a call to all.

**Structure.** One message for two kinds of receivers. It goes to exactly one of them, and it is lost if this one cannot use it. Two repairs: one address for each kind, or a message
to all.

**Usual errors.**

- To think that the loop is enough. With the loop nothing wrong is taken, but all can sleep (calculated).
- To call one where all must be called. One such program of a student is in the report about a course in Java. There, all sleepers waited for the same thing
  ([a course report](https://par.nsf.gov/servlets/purl/10293284), practice, part).
- How often: no study found. A study of 180 programs of students does not count this error
  ([Choi and Lewis 2000](https://faculty.kutztown.edu/frye/secure/CSC552/papers/Common%20Pitfalls%20in%20Multi-threaded%20Programs2000.pdf), measured).

**Candidates.**

- Before the search: the same map with a mixed bench. Passes, see the next point.
- **The same map with four people.** The color says the kind: customers and bakers. Dan sleeps with a bread, and Cid sleeps and wants one. For the repair, the bench is cut into two. Passes.
- A graph of all states, as a tool for checking models gives it
  ([BlockingQueue](https://github.com/lemmy/BlockingQueue), practice, part). Passes for the question "is there any other way into it?". Fails here: our story has 52 states, and 4 bad ends.

**Evidence.**

- Calculated, for the second story: Ada and Cid sleep, Ben and Dan come. With one bench and a call to one, there are 20 orders, and two people sleep for ever in 4 of them. With two benches: 0 of 12. With a call to
  all: 0 of 8. If the lock can take anybody from the line: 12 of 60, 0 of 28 and 0 of 60.
- Calculated, for people who come again and again, if the lock can take anybody from the line: with one bench and a call to one, all can sleep if, and only if, there are more people
  than two times the number of places on the table, with at least one customer and one baker. We tried 2 to 7 people and 1 to 3 places. The same limit is in a known example for model checking
  ([BlockingQueue](https://github.com/lemmy/BlockingQueue), practice, part).
- Practice: the authors of Mesa have both calls, to one and to all ([Lampson and Redell 1980](https://research.cs.wisc.edu/areas/os/Qual/papers/mesa.pdf), part).
- Argument: a call to all wakes people for nothing. Here Cid goes in, finds no bread, and sleeps again.

**Recommendation.** The same map, so the reader must learn no new picture. In the last step, the reader chooses who wakes up, because the
  whole difference between the good and the bad end is this one choice.
