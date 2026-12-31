---
section: Operating Systems, Three Easy Pieces, version 1.10, sections 30.2 (more places), 31.1 to 31.4 and 31.7, and one point from 31.8, pages 394 to 396, 402 to 412 and 417 to 419 of the PDF
scenes: [start-value]
date: 2026-12-31
---

# Semaphores: how to draw what the start value means

**The question of the scene.** How do you find the start value of a semaphore?

**The answer.** Ask how far the waits may be ahead of the posts. Zero ahead: a wait passes only after a post, so it is an order. One ahead: only one person is inside, so it is a lock. Three ahead: there is room for three.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. The start value is the greatest lead | One row of numbered cells, one for each loaf, and two people who go along it. A celadon cell is taken, a coral cell is on the shelf, a dim cell is a free place, and an empty cell must wait. Each semaphore is the number of cells with one look | Practice for the window on a line of numbers, from one book about networks. Calculated that the numbers and the cells agree for all choices of the last step. Argument that it is clear | **Open: one row with two people, two rows, or two staircases over time.** Taken for the scene: the one row |

**No study was found that tests a picture of a semaphore with learners.** The recommendation is a reason, not proof.

The owner asked for work without a stop. So the scene uses the recommendation, and the owner can still change it.

What the research changed:

- The first plan had two runners on a line, with a leash between them. The runners stay. The leash is gone, because the cells between the two people are the lead: they are the loaves on the shelf.
- For some time, the recommendation was two rows: one for what Ada has baked, and one for what Ben has taken. The second reader of this file found that one row is enough. It shows each loaf one time and not two times, and it needs half of the cells. The free places and the loaves together are always as many cells as the shelf has places. So the start value of the free places stays visible.
- The first sketch had 8 cells. Then the number says 3 free places, and the row has room for only 2 of them. Now the row has a cell for each loaf and one more cell for each place on the shelf.
- The book has four uses: a lock, an order, a shelf, and a limit for the number of threads. One row can show them all. For an order alone, only the second person can wait, so all cells may be done. So the lock is the test for the reader: a new case for a rule that the reader has seen two times.

## Example data

Our own data. Ada bakes loaves, and Ben takes them from a shelf. The shelf has room for 3 loaves, and it is empty at the start.

There are two semaphores. One counts the loaves on the shelf, and Ben waits for it. It starts at 0. The other one counts the free places, and Ada waits for it. It starts at 3. After each loaf that Ada bakes, there is a post to the loaves. After each loaf that Ben takes, there is a post to the free places.

| What happens | Baked | Taken | Loaves | Free places |
| --- | --- | --- | --- | --- |
| Start: Ben comes, and must wait | 0 | 0 | 0 | 3 |
| Ada bakes 1, Ben takes 1 | 1 | 1 | 0 | 3 |
| Ada bakes 2 while Ben is away | 2 | 1 | 1 | 2 |
| Ben comes back and takes 2 at once | 2 | 2 | 0 | 3 |
| Ada bakes 3, 4 and 5, and must wait | 5 | 2 | 3 | 0 |
| Ben takes 3, and Ada bakes 6 | 6 | 3 | 3 | 0 |
| Ada rests. Ben takes 4, 5 and 6, and must wait | 6 | 6 | 0 | 3 |

In our model, one loaf is one step for Ada (wait, bake, post), and one step for Ben (wait, take, post). So between two steps, loaves = 0 + baked − taken, and free places = 3 + taken − baked. In real code, the three parts are separate. While somebody is in the middle of a loaf, the two numbers together are less than 3.

Now a room. Going in waits, and coming out posts. Nine people want to go in.

| Start | Most people inside at one time | What happens |
| --- | --- | --- |
| 0 | 0 | nobody goes in, so nobody comes out and posts |
| 1 | 1 | one person at a time: a lock |
| 3 | 3 | three people at a time |
| 1, and one post too many | 2 | the semaphore does not know who posts |

In the last step, a person clicks for Ada to bake one more loaf, or for Ben to take one more, and chooses how many places the shelf has. Ada has flour for 6 loaves, and Ben wants 6 at most. The table has the end, first the loaves that Ada has baked, and then the loaves that Ben has taken.

| Places | 6 clicks for Ada, 2 for Ben | 2 clicks for Ada, 6 for Ben | 6 clicks for Ada, 0 for Ben |
| --- | --- | --- | --- |
| 0 | 0 and 0: both wait | 0 and 0: both wait | 0 and 0: Ada waits |
| 1 | 3 and 2 | 2 and 2 | 1 and 0 |
| 2 | 4 and 2 | 2 and 2 | 2 and 0 |
| 3 | 5 and 2 | 2 and 2 | 3 and 0 |

If there is at least one place, Ada ends at the smaller one of two numbers: the clicks for Ada, and the clicks for Ben plus the places. Ben ends at the smaller one of the two numbers of clicks. The order of the steps does not change the end.

### What is left out

- **The number below zero.** The book lets the number go below zero, and then it says how many threads wait. The book also says that its own version, in section 31.8, does not do this. In our picture, the number stops at zero, as in an early text of Dijkstra. A note of the scene names the difference.
- **More than one baker or customer.** Then two bakers can take the same place. The use of the shelf needs a lock, too. A note of the scene says this. The book shows a wrong order: with the lock outside, a customer has the lock and waits for a loaf, and the baker waits for the lock. This is a deadlock. The lock must be inside, around the use of the shelf only.
- **What a post does for a person who waits.** If somebody waits, the next post lets this wait pass. In a real system, the number can be 1 for a very short moment, or it can stay at 0. The picture shows the post first and the wait after it, so the person can see both. When Ada rests, she has not called wait again. If she had, her wait would pass with the next loaf that Ben takes.
- **Who posts.** A semaphore does not know who has waited. So a start of 1 is a lock only if each person posts one time, after their own visit. A note of the scene says this.
- **Who is woken first.** If many wait, a post lets one more wait pass. It can be the wait of a person who has just come. The picture shows that somebody waits, but not how many.
- **Which place on the shelf.** Loaf 4 goes to the place that loaf 1 has left, and so on.

### How to read this file

- The sources were read with a tool that gives text and quotes, not the pictures of a page. If a page has a drawing, we know only its labels and the words about it. "(part)" means that only a part was read.
- "Calculated" means that a small program of ours tried all orders of the steps. The tests of the scene calculate it in a second way, too.
- "Wait" and "post" are the two calls of a semaphore. "A wait has passed" means that the call has returned without an error.

## Idea 1: The start value is the greatest lead

**Idea.** A semaphore counts. The waits that have passed are never more than the start value plus the posts. So the start value says how far the waits may be ahead of the posts.

**Structure.** There are two counts that only grow: the posts, and the waits that have passed. One operation adds one to the posts. The other one adds one to the waits, but only if the waits are less than the start plus the posts. What stays the same: the lead of the waits is never more than the start. With two semaphores in opposite directions, the distance of two runners stays between two limits. Here it stays between 0 and 3.

**Usual errors.**

- "A semaphore starts at 1, because it is a lock." Then an order cannot be made: the first wait passes before any post. No study was found that counts this error. An argument.
- "A post with nobody waiting is lost." This is true for a signal to a condition variable, as in the scene `lost-wakeup`. A post is counted, and it lets a later wait pass at once. The book shows this case for a child that is ready before its parent waits.
- "`sem_wait` always waits." A course page warns that the name can suggest this ([Harvey Mudd](https://www.cs.hmc.edu/courses/2024/fall/cs134/lessons/w03/l01/semaphores/), practice).
- Learners can use a semaphore as a pattern and have a wrong model of it. Two studies found this, see the evidence.

**Candidates.**

- Before the search: two runners on one line with numbers, with a leash between them. The lead is a length. The next candidate is this picture with cells, and there the cells do the work of the leash. Fails: the next candidate shows the same with fewer marks.
- One row of numbered cells with two people. See the sketch `one-row.svg`. Ada stands at the next cell to bake, and Ben stands at the next cell to take. The cells between them are the loaves. A step of Ada makes a dim cell coral, and this is a post for Ben. A step of Ben makes a coral cell celadon, and one more cell at the right gets dim: this is a post for Ada. The coral and the dim cells together are always 3, so the start value of the free places is visible all the time. A shelf behind these cells shows them as one thing, and it moves on when Ben takes a loaf. Ada must wait when there is no dim cell, and Ben must wait when there is no coral cell. A post with nobody waiting is visible, too: the cell gets coral, and it stays coral until Ben comes. A weak point: for an order, the start value is 0, and a group of 0 cells cannot be seen. There, one sees only that Ben stands below Ada and waits. A second weak point: one cell has the colors of two people, so one must learn that a taken cell was baked before. Passes for the question "How far may one be ahead?".
- Two rows of numbered cells, one for what Ada has baked and one for what Ben has taken. See the sketch `two-rows.svg`. The two people have their own rows, so it is easy to see who waits. But each loaf is there two times, and the lead needs a line between the rows. Passes for the question "How far may one be ahead?".
- Two staircases over time. Time goes to the right, and each count is a line that only goes up. The line of Ada stays in a band above the line of Ben, and the band is 3 high. It shows all moments at one time, and a wait is a flat part at the edge of the band. But one must read two axes, and a loaf is a height and not a thing. Passes for the question "How far may one be ahead?" and for the question "When does Ada wait?".
- Tokens that go around between two places: loaves and free places. The lead is the number of tokens at one place, and the start value is the number of all tokens. It is exact, and one post too many is one more token. But the tokens have no number and no order. So nobody sees that one person is some steps in front of the other one, and "ahead" is only a word. Passes for the question "How many may pass now?".
- A ring of places with two marks, one for the next place to fill and one for the next place to empty. With the loaves drawn, the full places are the lead. But the ring is only for a shelf. It has no form for an order or for a lock. Fails: it shows only one of the uses.
- A box with one number, and the line of the threads that wait. A tool for teaching shows the number, two traffic lights, and a list of the threads that wait. After the first call, the start value is not visible any more. Passes for the question "How many may pass now?".
- A table with one row for each call, and the number in a column. The book uses it. It is exact for one order of the calls, and the lead must be calculated in the head. Fails: the rule is not visible.

**Evidence.**

- Measured, only the summary read: pupils of a high school were followed for 2 months. Many had a way to solve the tasks with patterns, and wrong links to what they knew before were the source of their difficulties. The author proposes to show a semaphore as a complex data structure, and not as an integer variable ([Hebrew University, one study](https://cris.huji.ac.il/en/publications/learning-concurrency-evolution-of-students-understanding-of-synch/)). This speaks against a picture that shows only a number. Our picture has the number, and also the cells behind it. But it does not have the line of the threads that wait. The summary has no test of the proposal, and not the number of pupils.
- Measured, only the summary read: learners have models of a semaphore that are consistent but do not work, and use them in patterns. The paper proposes to define the semaphore with care, and to practice it outside of tasks ([a second study](https://cris.huji.ac.il/en/publications/anthropology-of-semaphores/)).
- Measured, for moving pictures of three thread problems, 22 people: no clear gain in recall against a textbook, 9.9 against 10.5 points, p = 0.34. The interest was higher, 4.2 against 2.8, p = 0.009. The group with the textbook was stronger before the test ([Adams, Koning and Hazlett 2019](https://par.nsf.gov/servlets/purl/10113207), read for an earlier research file). So a moving picture alone is not a reason for a gain.
- Practice: the book gives the start values. A lock starts at 1, an order at 0, the free places at the number of places, and a limit at the greatest number of threads. The sections have code and tables of the calls, and no figure of a semaphore. The book also gives a rule to find the start value: think how many things you are ready to give away directly after the start ([copy of the chapter](https://pages.cs.wisc.edu/~remzi/OSTEP/threads-sema.pdf), part).
- Practice: the rule is written in courses. One has a formula for it: the passed waits are at most the start plus the posts. It uses the rule to prove that two threads are never more than one step apart ([Technical University of Denmark](https://www2.compute.dtu.dk/courses/02158/sem_slides.pdf)). Another one has the value as the start plus the signals minus the waits ([Chalmers](https://www.cse.chalmers.se/edu/course.2017/TDA384_LP1/files/lectures/Lec3-4sep17-handout.pdf)).
- Practice from another field: one book about networks draws a line of numbers with a window. Left of the window, all is sent and confirmed. Right of the window, nothing can be sent until the window moves ([Comer, figure 11.6](https://www.cs.purdue.edu/homes/comer/downloads/TCP-IP_Books/TCPIP-vol1.figures/figure-11.6.pdf), part, only the labels). The rule there is almost the same: the sender may be at most one window ahead of the last confirmation. But this window can change its size, and the start value of a semaphore does not change ([Wikipedia](https://en.wikipedia.org/wiki/Sliding_window)).
- Practice: a course draws the shelf as places with the two marks "in" and "out" ([Cornell](https://www.cs.cornell.edu/courses/cs4410/2016su/slides/lecture06.pdf), part, only the labels). A tool for teaching shows a semaphore with two traffic lights and a number, and for each thread a bar that turns red while it waits ([ThreadMentor](https://pages.mtu.edu/~shene/NSF-3/e-Book/SEMA/VISUAL/VISUAL-sema.html)). A paper uses a graph with tokens on two arrows for a shelf ([Lamport 2015](https://lamport.azurewebsites.net/pubs/turing.pdf), part, only the words about it).
- Practice: an early text of Dijkstra says that semaphores are "essentially non-negative integers". It has a buffer with the start values 0 for the full places and N for the empty ones ([Dijkstra](https://www.cs.utexas.edu/%7EEWD/transcriptions/EWD01xx/EWD123.html), part, read as a summary).
- Calculated: for 0 to 3 places, and for 0 to 6 clicks for each person, all 196 choices have one end only, whatever the order of the steps. This is also true if wait, work and post are separate steps. At each end, the row of 9 cells has room for all free places, so each number is a number of cells. For the room with 9 people, all orders give the table above.
- Argument, ours: the one row is clear because the start value of the free places is the length of the shelf, and this length never changes.

In the words of the pages that we opened, no semaphore is described as a row with a window. Some pages have drawings that we did not see. One of them is a figure about two threads in step in the Danish slides. So it is not sure that the picture is new.

**Recommendation.** The one row with two people. The reason is the structure: the rule compares two counts on one line, and here both people are on this line, so the lead is a number of cells. The two rows show the same rule, but they need twice as many cells and one more line. The staircases show it for all moments, but one must first learn to read them. One rule from `learning-rules.md` speaks for the one row: the set that the question asks about must be visible as one object. Here it is the shelf: the coral and the dim cells together. It always has as many cells as the start value of the free places.
Ada, the loaves on the shelf, and the people inside are coral. Ben, the taken loaves, and the people who came out are celadon. A free place has the quiet form of coral. Cream is only for the answer: the start value.
