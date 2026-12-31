---
section: Operating Systems, Three Easy Pieces, version 1.10, sections 49.8 to 49.10, 50.2, 50.4, the first part of 50.5, and 50.6, pages 671 to 673 and 681 to 686 of the PDF
scenes: [ask-or-be-told]
date: 2026-12-31
---

# Old copies: how to draw how long nobody knows

**The question of the scene.** How long can a copy be old?

**The answer.** Until news arrives that left after the change. If the copy asks again and again, and each question is answered at once, it is old for less than the time between two questions. If the original calls after a change, the copy is old only for a moment. But if this call is lost, there is no limit: silence looks the same as "nothing has changed". So a call makes the time short, and questions that are answered give it a limit.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. A question gives the limit, a call makes it short | Twelve rows. Each row is the same hour, and the change comes at another time. The piece in which the copy is old is bright. A question is a line through all rows. A call ends the piece of one row only | Calculated for all changes in one hour. Argument that it is clear. Practice for lines of time with one row for each machine | **Open: twelve rows or teeth. The rows are new.** Chosen by the maker of the scene, not by the owner. The two strips of one hour pass for one change, and the scene begins with them |

**No study was found that tests a picture of this idea with learners**, or that counts what learners get wrong about it. The recommendation is a reason, not proof.

The owner can still change the picture.

What the research changed:

- The first plan was one hour with a line for the original and lines for the copies. It shows how long the copy is old for one change. But the question asks for the longest time, and this is a sentence about all changes. With many changes below each other, a person sees that no piece is longer than the space between two questions.
- In this picture, the two ways are two different things. A question does not depend on the change. So it is one line through all rows, and it ends the pieces of all earlier changes. A call depends on the change, so it stands in one row. If it is lost, only this row gets its long piece back.
- The first plan had three designs: ask, be told, and a promise with an end. In the picture, there are two switches for the design, how often the copy asks and if the original calls, and one for the accident: a call is lost. Both together is similar to a promise with an end.
- The book calls the two designs by the names of two file systems. The idea is older and wider than that. So the scene has an airline and a phone, because each person knows both ways there. A note names the file systems.

## Example data

Our own data. An airline has the gate of a flight. The phone of Ada has a copy of it. At 9:00, both say gate 5. Then the airline changes the gate to 8. The change is at one of twelve times: 9:01, 9:06, 9:11, and so on up to 9:56. Each hour has one change. Each question gets its answer at once. A call takes 1 minute, and it brings the new gate.

For the change at 9:26:

| The phone asks | The airline calls | The phone has the old gate | How long |
| --- | --- | --- | --- |
| every 10 minutes | no | 9:26 to 9:30 | 4 minutes |
| every 20 minutes | no | 9:26 to 9:40 | 14 minutes |
| never | yes | 9:26 to 9:27 | 1 minute |
| never | yes, but the call is lost | from 9:26 on | no limit |
| every 20 minutes | yes, but the call is lost | 9:26 to 9:40 | 14 minutes |
| every 20 minutes | yes | 9:26 to 9:27 | 1 minute |

For all twelve changes, without a call:

| The phone asks every | Questions in one hour | The longest time with the old gate | All twelve rows together |
| --- | --- | --- | --- |
| 5 minutes | 12 | 4 minutes | 48 minutes |
| 10 minutes | 6 | 9 minutes | 78 minutes |
| 20 minutes | 3 | 19 minutes | 138 minutes |
| 30 minutes | 2 | 29 minutes | 198 minutes |

The number of questions includes the one at 10:00. If each answer comes at once, the longest time is less than the time between two questions. The table has the longest time of our twelve changes: if the change comes one second after a question, the copy is old for nearly the whole time. Half of the time between two questions costs two times as many questions.

A call costs one message for each change and each phone. This is cheap only if changes are rare: with twelve changes in one hour, there are twelve calls to one phone, and a phone that asks every 20 minutes needs only three questions and three answers.

### What is left out

- **The way of a question.** A question and its answer also need time, and the answer can be old when it arrives. The scene gives them no time, so that the end of a piece stands on the line. With 1 minute for each way, the limit is 11 minutes and not 10.
- **A question that is lost.** Then the copy is old until the next question that is answered. But the copy can see that no answer came, and ask again.
- **Two changes near each other.** If the second call overtakes the first one, the copy can end with the older gate, and no call was lost. Each of our hours has only one change.
- **Other ways to a limit.** The original can send a short message again and again: "I am still here". Then the copy sees the silence. A promise with an end gives a limit too, because after its end the copy must ask. So a question is not the only way, but it is the simplest one.
- **When a copy asks.** Our phone asks by the clock. In the book, a client of NFS asks when a program uses the file and its last answer is too old. Linux also asks each time that a program opens the file. So a copy that nobody uses costs no questions. It can be old without a limit, but nobody reads it.
- **What a call brings.** Our call brings the new gate. A call of AFS only says that the copy is no longer good, and the next open gets the file again.
- **The memory of the airline.** To call, it must keep a list of the phones. After a restart, the list can be empty, and then no call comes for any later change. In the picture, all later rows then lose their call. A note says that the list is needed.
- **More about the two file systems.** In AFS, the server calls when a file is closed, not at each write. In Linux, the 3 to 60 seconds are for files. Folders have other limits.
- **An airline that waits.** In one well-known design, the promise to call has an end, and it is named a lease. The original then does not change before each copy has answered or its promise is over. So no copy is old while its promise holds, but a change can wait. After the promise, the copy must ask before it is used. The end of a lease comes by the clock, so it also needs clocks that do not differ much. Our airline does not wait.
- **A change that a person does not send yet.** In the two file systems of the book, the server gets a change only when the file is closed. The scene begins when the original has changed.
- **Two people who change the same thing.** This is the scene `lost-update`.
- **A copy that cannot reach the others at all.** Then it must refuse or risk an old answer. This is the scene `network-split`.

### How to read this file

- The sources were read with a tool that gives text and quotes, not the pictures of a page. If a page has a drawing, we know only its labels and the words about it. "(part)" means that only a part was read.
- "Calculated" means that a small program of ours found the end of each old piece in two ways: with a formula, and minute by minute with messages. The two agree for 1,260 cases: 60 changes, 7 times between questions, and 3 kinds of call.

## Idea 1: A question gives the limit, a call makes it short

**Idea.** A copy does not know that the original has changed. News must come to it. The copy can ask again and again, or the original can remember who has a copy and call. A call is quick, and it costs nothing while nothing changes. But a copy cannot see that a call is lost. So the time without news has a limit only if the copy asks at some time.

**Structure.** There are two lines of time, one for the original and one for the copy. The copy is old from a change to the first message that arrives and that left the original after this change. For each possible change there is one such piece of time. A question stands at a fixed time, so it ends the pieces of all changes before it. A call belongs to one change, so it ends one piece. What stays the same: a message that does not arrive ends nothing. In a square with the time to the right and the time of the change down, all old pieces together fill everything to the right of a slanted edge, without an end. A question ends the pieces of all earlier changes: there is a small triangle before the line, and the pieces of later changes go on after it. A call leaves only a narrow band along the edge.

**Usual errors.**

- "To be told is simply better than to ask." It needs memory at the original, and it has no limit if a call is lost. A course says that the copies are "suspect" after a restart of the client, because it can have missed a call ([British Columbia](https://www.cs.ubc.ca/~bestchai/teaching/cs416_2021w2/lectures/lecture-jan25.pdf), practice). No study was found that counts this error.
- "No message means that nothing has changed." This is ours, from the structure. The book says it only for one case: a client can miss a call while it starts again ([copy of the chapter](https://www.ece.villanova.edu/~rperry/os/ostep/Chapters/50-dist-afs.pdf), section 50.6, practice).
- "The number of seconds is a rule." The book says 3 seconds as an example. The manual of Linux says at least 3 and at most 60 seconds for a file ([manual](https://manpages.debian.org/testing/nfs-common/nfs.5.en.html), part, practice).

**Candidates.**

- Before the search: one hour, with a strip for the original and a strip for the copy below it. See the sketch `one-hour.svg`. The strip of the copy is bright while it is old. Lines between the strips are the messages. It shows the cause of an old piece and its end. But it has one change only, so a person can take the length of this one piece for the limit. Passes for the question "Why is the copy old, and what ends this?".
- Twelve rows. Each row is the strip of the copy from the first candidate, with the change at another time. See the sketch `all-changes.svg`. Without any message, each bright piece goes on to the edge of the picture. A question is a line through all rows, and it ends all bright pieces that it meets. A call leaves a short piece in each row. A lost call gives one row its long piece back, up to the next question. The space between two lines is the limit, and no piece reaches it. The number of lines is the price of asking. A weak point: a person must first learn that a row is a possible hour and not another phone. So the scene must start with one row and then add the others, and each row has the time of its change. The rows go on after 10:00, so that a piece without an end does not look as if it ends there. Passes.
- A diagram with two vertical lines, one for each machine, and arrows for the messages. It is common for messages. A course uses arrows between a client and a server for reads ([Carnegie Mellon](https://www.cs.cmu.edu/~srini/15-440/2015.Fall/lectures/07-dfs1.pdf), practice, only the labels). It shows the way of each message, but the time in which the copy is old is an empty part of a line. Fails: the main thing of the question is not drawn.
- A table with one line for each step, with the content of each cache in its columns, as in figure 50.3 of the book. It answers what each program reads after which step. It has no time, so it has no length. Fails for this question.
- A line of time with one row for each client, with words such as "Read: gets A" ([Carnegie Mellon](https://www.cs.cmu.edu/~srini/15-440/2015.Fall/lectures/07-dfs1.pdf), practice, only the labels). It is the first candidate without a row for the server and without lengths. Fails: the first candidate shows the same and more.
- Teeth: the time of the change to the right, and how long the copy is then old as a height. The height is zero at each question, and just after it starts again at the top. The top is the time between two questions. It is exact for each change, not only for twelve. Passes. We prefer the rows, because there the old time is a piece of the hour, and a question is a line that ends it. A lost call is then a piece without an end, and among the teeth it is a point higher than the picture (argument, ours).
- A curve: the cost against the time between two questions, or against the length of a promise. Two papers have such curves ([Gray and Cheriton 1989](https://www.andrew.cmu.edu/course/15-440/assets/READINGS/gray1989.pdf), [Yin and others 1998](https://cs.utexas.edu/~lin/papers/icdcs98.pdf), part). It shows the cost for all choices at once. But how long a copy is old is only a word next to a curve. Passes for the question "How much does it cost to ask more often?".

**Evidence.**

- Practice: the book tells both stories. In the first one, the clients ask so often that the server is full of questions, and an answer is then good for some time, "say 3 seconds" ([copy of the chapter](https://www.ece.villanova.edu/~rperry/os/ostep/Chapters/49-dist-nfs.pdf), section 49.9). In the second one, the server promises to call, and it keeps these promises in memory ([copy of the chapter](https://www.ece.villanova.edu/~rperry/os/ostep/Chapters/50-dist-afs.pdf), sections 50.4 and 50.6).
- Practice: a real system uses both ways together. In the later Andrew file system, the server calls, and each client also asks every ten minutes, so that a lost call has a limit (Gray and Cheriton 1989, section 6). This is the last picture of the scene.
- Practice: after a restart of the client, it must ask about each copy. After a restart of the server, each client must do this (section 50.6).
- Calculated in a paper: with questions, a copy can be old for as long as the time between two questions. If the server waits with the change until each copy has answered its call, a copy is not old after the change. But if a copy cannot be reached, the change can wait without a limit (Yin and others 1998, section 2.3).
- Simulated, with real reads and invented changes of web pages: about 1 in 100 reads was old if a copy asked after 100,000 seconds, and about 5 in 100 after 1,000,000 seconds (Yin and others 1998, section 5.1). The longest time alone does not tell how often a person sees an old copy.
- Calculated in a paper, with numbers from one system: for files that no other client shares, a promise of 10 seconds needs a tenth of the messages for checking that asking at each read needs (Gray and Cheriton 1989, section 3.2). So in that system, a short promise saved most questions.
- Practice: a course calls a promise with an end a mix of the two ways. With the length zero it is asking, and with no end it is calling ([Massachusetts](https://lass.cs.umass.edu/~shenoy/courses/677content/notes/spring23/Lec22_notes.pdf)). This is the reason for two switches in the last step.
- Calculated, ours: the two tables above, and the 1,260 cases.
- Argument, ours: a question ends the pieces of all earlier changes, and a call ends one row. So the picture shows why a lost call needs a question. No source that we opened draws it in this way.

**Recommendation.** The twelve rows, with the two strips of one hour as the way into them. The question "How long can a copy be old?" is about the longest possible time, so many changes must be on the screen, not one. The morph is the explanation: the strip of the phone gets thin, and becomes one row of twelve.
