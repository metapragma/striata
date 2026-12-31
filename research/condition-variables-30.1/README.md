---
section: Operating Systems, Three Easy Pieces, version 1.10, sections 26.6, 27.4, 28.14, 28.15 and 30.1, PDF pages 328, 339 to 341, 362 to 363 and 384 to 387
scenes: [lost-wakeup]
date: 2026-12-31
---

# Condition variables: how to draw the lost wakeup

**The question of the scene.** How can somebody sleep for ever, although another person came to wake them?

**The answer.** A signal wakes only a thread that sleeps already, and nothing stores it. If it comes between the last look
at the flag and the start of the sleep, nobody gets it. So for the thread that signals, the look and the start of the sleep must
be one step.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. A signal between the look and the sleep is lost | Two places over time: a table (the flag) and a bench (the sleepers). Ada looks at the table and then goes to the bench, so the way of Ada is a slanted line. Ben is one upright line: at one moment, Ben puts bread on the table and wakes who is on the bench. In the bad case, the line of Ben crosses the slanted way from the table to the bench | Calculated that it is exact. Argument that it is clear | **Two places over time.** The recommendation was taken without a separate answer of the owner, so it can still change |
| 2. The look and the start of the sleep must be one step | The same picture. A lock lies over the slanted part of the way, so the line of Ben can stand only on its left side or on its right side | Calculated. Practice for the rule | The picture of idea 1 |

**No study was found that tests a picture of a lost wakeup with learners.** The recommendations are reasons, not proof.

What the research changed:

- The plan was one row of time for the person who waits, with three zones, and a call that is a line. There, the reader must be told what each
  zone does. With two places, the picture shows it: the table keeps what Ben did, the bench does not, and nobody can be at both places
  at one time.
- The plan was a call that nobody hears. This story teaches the wrong thing: a person who is awake hears a call better than a person who sleeps.
  A signal does not travel through the air. It takes one thread from the list of sleepers. So Ben wakes who is on the bench, and an
  empty bench is an empty list.
- "One moment" and "it stays" are two different forms: a line without a width, and a bar.

### Example data

The data is our own. Ada wants bread, and looks at the table at 9:03. If there is no bread, Ada goes to the bench, and sleeps
there from 9:05. Ben comes one time. At this moment, Ben puts bread on the table and wakes who is on the bench. A person who
is woken looks at the table again.

| Ben comes at | The table at 9:03 | The bench when Ben comes | Ada at the end |
| --- | --- | --- | --- |
| 9:02 | bread | nobody | eats |
| 9:04 | no bread | nobody | sleeps |
| 9:06 | no bread | Ada | eats |

With a lock that Ada takes before the look and gives back at the moment when the sleep starts: if Ben wants to come at 9:04, Ben
must wait until 9:05. Then Ada is on the bench, wakes up, and eats. The two other rows do not change.

With a note that Ben leaves on an empty bench: at 9:02 the note is not needed, and at 9:04 Ada finds the note at 9:05, looks again and eats.

### How to read this file

- The sources were read with a tool that gives text and quotes, not the pictures of a page. "(part)" means that only a part was
  read.
- "Calculated" means that a program of ours tried all orders of the steps in a small model. The counts are counts of orders, not chances.
- In the whole file there is one person who waits and one who wakes. What happens if another person takes the bread first is the idea of the
  scene `woken-not-served`.

## Idea 1: A signal between the look and the sleep is lost

**Idea.** The flag stays until somebody changes it. The signal lasts one moment, and only a thread that sleeps gets it. If the signal comes
after the last look and before the sleep, the look was too early to see the flag, and the sleep is too late for the signal.

**Structure.** Without the words of the topic: a state that stays, and an event that has no duration. An observer first looks at the state and
then starts to listen. What happens between the two is missed. Objects: two places, a person who goes from the first one to the second
one, and one moment that touches both. Operation: move this moment in time. The same: each case has the same steps, only the order changes.

**Usual errors.**

- To think that a signal waits until somebody comes. It "shall have no effect" if nobody waits
  ([POSIX](https://man7.org/linux/man-pages/man3/pthread_cond_broadcast.3p.html), practice). In one course, 180 programs of students were
  checked, and 56 of them had errors. 23 programs could stop for ever. In 2 of them signals were lost, and in 11 more the unlock and the
  start of the sleep were not one step, which is the gap of this file
  ([Choi and Lewis 2000](https://faculty.kutztown.edu/frye/secure/CSC552/papers/Common%20Pitfalls%20in%20Multi-threaded%20Programs2000.pdf),
  measured, no comparison of pictures).
- To mix up what wait and signal do. In a study with 15 students, wrong ideas about condition variables and about wait and signal were very
  frequent ([Li and others 2010](https://www.ppig.org/files/2010-PPIG-22nd-Li.pdf), measured, small, and it compared two kinds of UML diagrams for
  another problem).
- To think that the flag is not needed, because the signal says the same. Our guess, not tested. Without the flag, the case at 9:02 is bad too.

**Candidates.**

- Before the search: one row of time with three zones (before the look, the gap, asleep), and a line for the call. Passes for the question
  "when is it lost?". Weak: the picture does not show why. The zones have names, and the reader must believe them.
- **Two places over time.** The table is a bar with its state, the bench is a bar with its sleepers, and the way of Ada goes between them. Ben is an upright
  line through both. Passes. It shows in one look why the case at 9:04 is bad: the line crosses the way from the table to the bench, so Ada has left the table and is not on the
  bench. No source that we opened draws it this way. The form is known from old plans of trains, with stations as rows and time to the right. We opened no
  source about that. Limit: it is for one person who waits and one who wakes. For more of them, the lines cross.
- The story as text, or versions of the code one after the other
  ([Harvard](https://cs61.seas.harvard.edu/site/2021/Synch2), [Northeastern](https://course.ccs.neu.edu/cs5600f25/parent/homework/hw7/3-REVIEW-condvar.pdf),
  practice). Fails for this question: the reader finds the bad order only by going through the lines in the head.
- A map with a room, a line at the door and a bench ([New York University](https://cs.nyu.edu/wies/teaching/cso-fa19/class26_concurrency.pdf), practice: slides with a
  "waiting room"). Passes for the question "who gets it next?", which is the scene `woken-not-served`. Fails here: a map has no time, and the gap is a time.
- A person who sleeps and a person who calls. Fails: see "What the research changed".

![Two places over time: after the sleep, before the look, in between, and with a lock](two-places.svg)

![One row of time with three zones](zones.svg)

2D is enough: one axis is time, and the other one has only two places. Their distance means nothing.

**Evidence.**

- Calculated: Ada looks and then sleeps, and Ben brings bread and then wakes. These four steps have 6 orders. In one of them Ada sleeps for ever: look, bread,
  wake, sleep. In our picture, bread and wake are one moment, so there are 3 cases, and one of them is bad.
- Calculated: without the look at the table, only bread, wake and sleep are left. Ada sleeps for ever in 1 of these 3 orders: when Ben comes
  first. With the look, this case is good. So the flag is
  necessary, and it is not enough.
- Practice, from another field: the same structure is there when a program reads a state and then listens for changes. The advice is to listen first and to read
  after that ([one report](https://advancedweb.hu/shorts/appsync-subscriptions-waiting-for-start_ack-can-still-result-in-missing-events/)). With the wait of a condition variable alone, a thread cannot do it in
  this order, because it cannot say "I sleep now" before the look. Other calls can: the futex below, and the calls with "park" in section 28.14.
- Argument: the gap is a time in which Ada is at none of the two places. In the picture this is the part of the line that touches no bar.

**Recommendation.** Two places over time. The reason is the structure: the look and the sleep are at two places, so there must be a way between them, and one moment
can fall into this way. The clock, the row with the state and the two people are the same as in the scene `lost-update`.

## Idea 2: The look and the start of the sleep must be one step

**Idea.** Ada takes a lock before the look. The wait lets go of the lock and starts the sleep in one step. Ben needs the same lock to put bread on the table. So Ben can
come before the look or after the start of the sleep, and not in between.

**Structure.** A piece of time that no other moment can enter. Operation: a moment that falls into the piece goes to its end. The same: the steps of Ada take as long as
before. They are one step only for somebody who takes the same lock.

**Usual errors.** The second one was found in 11 programs of students (see idea 1). The others are our guesses, not tested:

- "The lock is there only to protect the flag, so the wait could work without it."
- "If the wait gives the lock back, it does so before the sleep starts." Then the gap is back, only shorter.
- "It is enough if Ada uses the lock." If Ben changes the table without the lock, the gap is back.

**Candidates.**

- Before the search: the line of Ben jumps out of the gap. Fails without the lock in the picture: the jump has no reason.
- **The same picture with a lock over the way.** The lock starts just before the look and ends exactly where the sleep starts. After the sleep,
  Ada takes the lock again before the second look, because the wait does this before it comes back. The line of Ben waits at its right side.
  Passes.
- Make the way shorter and shorter, until it is upright. Fails: it suggests that a fast computer does not have the problem.
- A signal that is kept: Ben leaves a note on the empty bench. Passes for the question "is there another repair?". It is like a semaphore that counts only to one. It is the second repair, for the
  last step of the scene. A note that nobody needed stays on the bench, so a person must look at the table again after they take it.

**Evidence.**

- Calculated: if bread comes to the table only outside the lock of Ada, 4 of the 6 orders are left, and Ada eats in each of them. In one of them, Ben wakes inside the lock, and
  this does no harm, because Ada has seen the bread. So the flag must change under the lock, and the signal can come after the unlock.
- Calculated: a signal outside the lock and before the bread is wrong. Ada sleeps for ever in 3 of the 4 orders of this
  program.
- Argument: a signal inside the lock of Ben can also come before the bread, because Ada looks only after Ben gives the lock back.
- Calculated: with a kept signal, Ada eats in all 6 orders.
- Practice: POSIX lets a thread signal without the lock, and it asks for a loop around the wait, because a wait can also end without a reason
  ([POSIX](https://man7.org/linux/man-pages/man3/pthread_cond_broadcast.3p.html)). The scene does not show this loop, and Ada looks again after each sleep.
- Practice: Linux has a call that compares a number and starts the sleep in one step, and its page gives the reason: "to prevent lost wake-ups"
  ([futex](https://man7.org/linux/man-pages/man2/FUTEX_WAIT.2const.html)).
- Practice: a course says that the wait must unlock and block in one step, so that the next person with the lock always finds the thread blocked
  ([Harvard](https://cs61.seas.harvard.edu/site/2021/Synch2)).

**Recommendation.** The lock over the way. Let the person move Ben to 9:04 and switch between no lock, a lock and a note.
