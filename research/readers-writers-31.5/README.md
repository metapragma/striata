---
section: Operating Systems, Three Easy Pieces, version 1.10, sections 28.11 and 31.5, pages 356 to 357 and 412 to 414 of the PDF
scenes: [queue-without-overtaking]
date: 2026-12-31
---

# Readers and a writer: how to draw the gap that a writer needs

**The question of the scene.** How does a writer get in if readers never stop coming?

**The answer.** New readers must wait behind the writer. Then the readers inside leave one by one, nobody takes their place, and there is a moment when nobody is inside.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. A writer needs a gap, and only a rule makes it for sure | One row for each person, in the order in which they come. Time goes to the right. A bright bar is a stay inside, and an empty bar is a time of waiting (a thin line in the sketch) | Practice for rows over time, from a paper about locks for real-time systems. Calculated for each choice of the last step. Measured only for another picture, without a clear gain. Argument that it is clear | Not open: the rows over time. The other sketch, a line of people and a room, answers another question |

**No study was found that tests a picture of this idea alone.** One study tested a moving picture of the readers and writers with learners. It found no clear gain in recall. The recommendation is a reason, not proof.

The owner can still change the picture.

What the research changed:

- The first plan had the writer in the first row. Now the rows are in the order in which the people come. So "to pass somebody" has a look: a lower row has its bar more to the left. With the rule, no bar starts more to the left than a bar above it.
- The plan said that the writer never gets in. The book says that readers can starve the writer. It is possible, and not certain. In our data the readers stop, so Ada gets in at the end. So the scene says "if this goes on", and then it shows the end.
- The plan had the price as a small remark. A team with a large website reports it as a surprise: one change of the database waited for one long query, and then all new queries waited, too. The website was down for one minute. So the price gets its own step.
- Two real locks differ. The usual lock of threads on Linux lets readers pass a writer who waits. In the language Go, new readers do not pass a writer who waits. With one writer, this gives the same result as our rule. So a note of the scene names both.
- "The writer goes first" and "nobody passes" are two rules. With the first one, writers can starve the readers. The scene shows the second one.

## Example data

Our own data. Ada wants to write, and the others want to read. Each reader needs 3 minutes, and Ada needs 2 minutes. The times are minutes after the first one comes.

| Person | Comes at | Inside, readers may pass Ada | Inside, nobody passes |
| --- | --- | --- | --- |
| Ben | 0 | 0 to 3 | 0 to 3 |
| Ada | 1 | 9 to 11 | 3 to 5 |
| Cid | 2 | 2 to 5 | 5 to 8 |
| Dan | 4 | 4 to 7 | 5 to 8 |
| Eve | 6 | 6 to 9 | 6 to 9 |

If the readers may pass, Ada waits 8 minutes, and no reader waits. Each new reader comes before the last one has left. If a reader comes every 2 minutes, and Ben is the first of them, then Ada waits 16 minutes with 8 readers and 32 minutes with 16 readers. If nobody passes, Ada waits 2 minutes, however many readers come. Cid waits 3 minutes and Dan waits 1 minute. Eve does not wait.

Now one reader stays for 7 minutes. The other readers stay for 3 minutes.

| Who stays long | Ada waits, readers may pass | Ada waits, nobody passes | The readers wait together, nobody passes |
| --- | --- | --- | --- |
| nobody | 8 | 2 | 4 |
| Ben | 8 | 6 | 15 |
| Cid | 8 | 2 | 4 |
| Dan | 10 | 2 | 4 |
| Eve | 12 | 2 | 4 |

So with the rule, only those who came before Ada can make her wait. And one long stay before her makes all the others wait.

### What is left out

- **Two writers.** With the rule, they stand in the same line, one after the other. A lock that gives all writers the first place lets writers starve readers.
- **The loss at each change.** If readers and writers come one after the other, a strict line lets in only one reader at a time. The paper about real-time systems names this fault. It gives another rule: groups of readers and single writers take turns. For one writer, both rules give the same result in our data.
- **A reader who asks two times.** Ben is inside, Ada waits, and Ben asks for a second place as a reader. With the rule, Ben waits behind Ada, and Ada waits for Ben. This is a deadlock. The manual pages of Linux and of Go warn of it. A note of the scene names it, and the picture does not show it.
- **How the lock is made.** The book builds it from two semaphores and a counter. Its first reader takes the lock of the writer, and its last reader gives it back. The picture shows only who is inside.
- **The cost of the lock.** The book says that such a lock often has more overhead, and so it is not always faster than a simple one.
- **A short moment without readers.** Without the rule, a gap can come by luck, for example if one reader leaves early.

### How to read this file

- The sources were read with a tool that gives text and quotes, not the pictures of a page. If a page has a drawing, we know only its labels and the words about it. "(part)" means that only a part was read.
- "Calculated" means that a small program of ours let the people in, minute by minute. The tests of the scene calculate it in a second way, too.
- "Inside" means that a person holds the lock. "Line" means the people who wait for it.

## Idea 1: A writer needs a gap, and only a rule makes it for sure

**Idea.** Readers can be inside together, but a writer must be alone. If a new reader may go in while a writer waits, the stays of the readers can overlap without an end. Then there is no moment when nobody is inside. If each new reader stands behind the writer, the readers inside leave, and the moment comes.

**Structure.** There are intervals on a line of time. Intervals of the first kind may overlap. An interval of the second kind must not overlap any other one. So it needs a gap in the union of the first kind. One operation adds an interval of the first kind. Without a rule, it goes where the person comes, and it can close the gap. With the rule, it moves to the right, behind the interval of the second kind. What stays the same: the length of each stay, and the order in which the people come.

**Usual errors.**

- "The writer gets a turn when the reader who is inside leaves." This is true only if no other reader has come. No study was found that counts this error. An argument.
- "Somebody who waits does not hold up others." With the rule, a writer who only waits stops all new readers. One team did not expect this: a change of a table waited, and its website was down for one minute ([Handshake](https://joinhandshake.com/blog/our-team/postgresql-and-lock-queue), practice, one case). A second article shows the same effect with an example ([Xata](https://xata.io/blog/migrations-and-exclusive-locks), practice).
- "It is fair, because each one gets in at last." A lock without the rule has no such promise. The manual page of the usual lock on Linux says that a writer starves as long as there are readers.

**Candidates.**

- Before the search: rows over time, with the writer in the first row. This is the next candidate, with another order of the rows, and it gets the same verdict.
- Rows over time, in the order in which the people come. See the sketch `time-lines.svg`. The set that the question asks about is a gap in time, and here it is a real place: a part of the line of time with no bar of a reader. The bar of Ada fits only there. A new reader is a new bar, and one sees how it covers the end of the bar before it. With the rule, the bars of the readers move to the right, and the gap opens. The usual errors are visible: the bar of Ben ends, and Ada still does not get in. The price is visible, too: each reader who waits has an empty bar. One rule from `learning-rules.md` speaks for it: the set that the question asks about must be visible as one object. One rule speaks against motion alone: abstract pictures have g = 0.006, so the scene needs a question before the answer. What it suggests and what is false: all times are known before. In truth, nobody knows when the next reader comes. So the picture must grow from left to right. Passes for the question "How does the writer get in?".
- A line of people and a room. See the sketch `line-and-room.svg`. It shows one moment. A new reader walks past the writer into the room, or stands behind the writer. The rule "nobody passes" is one look. But a gap is not in the picture: it is a moment, and one must remember the room before it and after it. The count of minutes needs a second picture. Passes for the question "Who may go in next?".
- One strip for the room: one color while readers are inside, another one while the writer is inside, and empty between them. It is the union of the bars. It shows the gap in the smallest form. But it hides why there is no gap, because the single stays are not visible. Fails: the reader does not see who closes the gap.
- A person on foot at a road with cars. A person can cross only if there is a gap between two cars that is long enough. This is an old problem about gaps in traffic, and it has the same structure on the first half. The rule is a traffic light. But the cars do not wait behind the person in a line, and the cars do not overlap. Fails: the overlap of the stays is the cause here.
- A table of calls: one column for each thread, one row for each call, and the counters of the lock. A course shows it. It is exact, and the reader can check the code with it. But the length of a stay and the gap are only in the numbers. Fails: one must run it in the head.
- Places in a building: columns for people who think, wait and work, and the database in the middle. This is the moving picture from the study below. It shows one moment, as the line and the room do. Passes for the question "Who may go in next?".
- A tree of who waits for whom. A report about a database draws it. It shows that many wait behind one. The time is not there. Passes for the question "Who waits for whom?".

**Evidence.**

- Measured: 34 people were recruited, and 22 of them came and finished a test. It had three moving pictures of classic problems, and one of them was the readers and writers. Compared with a textbook, the recall was not better: 9.9 against 10.5 points, p = 0.34. The interest was higher: 4.2 against 2.8, p = 0.009. Weakness: few people, the group with the textbook had better exam results before the test, and the result is for all three problems together ([Adams, Koning and Hazlett 2019](https://par.nsf.gov/servlets/purl/10113207)). So a moving picture alone is not a reason for a gain.
- Practice: a paper about locks for real-time systems draws one row for each task over time, with two writers and three readers. It shows three locks in four pictures, with two orders of arrival. It says that a strict line loses the reading in parallel when readers and writers come in turns. With its own rule, a reader waits for at most one group of readers and one writer ([Brandenburg and Anderson 2009](https://people.mpi-sws.org/~bbb/papers/pdf/ecrts09-long.pdf), part, labels of the figures only).
- Practice: the book says that readers can easily starve writers, and it gives only a hint for the rule: no more readers enter when a writer waits ([copy of the chapter](https://pages.cs.wisc.edu/~remzi/OSTEP/threads-sema.pdf)). In the chapter about locks, a lock with tickets lets each thread get its turn ([copy of the chapter](https://pages.cs.wisc.edu/~remzi/OSTEP/threads-locks.pdf)).
- Practice: the usual kind of the lock on Linux lets readers pass, and the writer starves as long as there are readers. The kind that prefers writers has a condition: a thread must not ask for a second place as a reader ([manual page](https://man7.org/linux/man-pages/man3/pthread_rwlockattr_setkind_np.3.html)). In Go, a writer who waits keeps new readers out, so that the lock becomes free at last. The page does not promise a strict line for many writers ([Go](https://pkg.go.dev/sync#RWMutex)).
- Practice: a course has two rules, "writers first" and "readers first", and shows a table with one column for each thread ([Virginia](https://www.cs.virginia.edu/~cr4bd/4414/S2020/slides/20200220--slides-1up.pdf)). A textbook on the web has a figure about an unfair time for the writer, and it uses a gate as the fair solution ([OpenCSF](https://w3.cs.jmu.edu/kirkpams/OpenCSF/Books/csf/html/ReadWrite.html), part, the figure was not seen).
- Practice: three forms of the problem have names. The first can starve writers, the second can starve readers, and in the third nobody starves. The solution for the third one there works only if its semaphores wake threads in the order in which they came ([Wikipedia](https://en.wikipedia.org/wiki/Readers%E2%80%93writers_problem)).
- Practice from another field: a person on foot crosses a road only when the gap between two cars is long enough ([Weiss 1963](https://nvlpubs.nist.gov/nistpubs/jres/67B/jresv67Bn4p229_A1b.pdf), part).
- Argument, ours: the picture is clear because the writer needs a gap in time, and here a gap is a place that one can see.
- Calculated: the two tables above, for one long stay each. All 16 combinations of long and short stays give the same: with the rule, only the length of the stay of Ben changes the time that Ada waits.

**Recommendation.** The rows over time. The reason is the structure: the writer needs a gap in time, and only this picture has a place for a gap. The order of the rows adds the second thing, who came first. The line and the room is better for "who goes in next", so the scene uses words for it: "Cid must wait behind Ada".
Ada is coral, and the readers are celadon. A person who waits has an empty bar without a partner color, so only the bars of the people inside are bright. Cream is only for the answer: the number of minutes that Ada waits.
