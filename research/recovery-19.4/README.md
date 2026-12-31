---
section: Database System Concepts, 7th edition, section 19.4, pages 922 to 925
scenes: [play-it-again]
date: 2026-12-31
---

# What the repair repeats after a crash

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. Repeat all, then take back what is still open | The log as a list. Beside each line, the price of the page after this line, one column for the way down and one for the way back up. Two ways to repair stand side by side | Calculated that it is exact. Argument that it is clear, with indirect results | **Open: the log with two ways, or the price as a line.** Taken for the scene: the log with two ways |

**No study was found that tests a picture of this idea with learners.** The recommendation is a reason, not proof.

The owner asked for work without a stop. So the scene uses the recommendation, and the owner can still change it.

**Question of the scene.** After a crash, which changes in the log does the repair write again?
**Answer.** All changes after the last checkpoint, in their order, also those of a person who gave up. Then the repair takes back only the changes of the people who are still open, the newest first.

What the research changed:

- The plan said: "repeat only what is finished" is wrong. This is too simple. It is wrong in one order: first repeat the finished changes, then take back all others. The other order, first take back and then repeat the finished changes, gave the right price in all of our cases. A course teaches it ([Purdue](https://www.cs.purdue.edu/homes/clifton/cs44800/Checkpoint.pdf), practice, part). So the scene must not say that "repeat all" is the only good way, and its question does not have the word "must". A note about the other order was in the first film. A new reader took it as "this works only here", which is not what we calculated, so the film does not have it any more.
- The reason is not "the failed changes are important". The reason is the place in the order. A step back is right at the place where it happened. Later, somebody else has changed the price.
- The column that the repair fills has the same numbers as the column in the memory before the crash. So the scene shows the memory first. Then the person sees that "repeat all" makes the lost memory again.
- The line "Ada gave up" is important. Without it, nobody knows that Ada has ended, and the repair takes her change back one more time.

### Example data

The data is our own. It is the shirt of the scenes `log-first` and `one-line-decides`: one page with one price. The price is 60. Ada writes 80 and gives up. Then Ben writes 70 and is done. Then Cem writes 90 and 50, and has no last line. A person can change the price only when the person before has ended.

| Line | Log | Price in the memory after it |
| --- | --- | --- |
| 1 | Ada: was 60, now 80 | 80 |
| 2 | Ada: back to 60 | 60 |
| 3 | Ada gave up | 60 |
| 4 | Ben: was 60, now 70 | 70 |
| 5 | Ben is done | 70 |
| 6 | Cem: was 70, now 90 | 90 |
| 7 | Cem: was 90, now 50 | 50 |
| 8 | Cem: back to 90 (the repair writes it) | 90 |

The short way: repeat the changes of the people who are done, then take back all changes of the others, the newest first. "Right" is the price of the last person who is done, or 60.

| The crash comes after line | Still open | Right | Short way | Repeat all |
| --- | --- | --- | --- | --- |
| 0 | nobody | 60 | 60 | 60 |
| 1 | Ada | 60 | 60 | 60 |
| 2 | Ada | 60 | 60 | 60 |
| 3 | nobody | 60 | 60 | 60 |
| 4 | Ben | 60 | 60 | 60 |
| 5 | nobody | 70 | 60 | 70 |
| 6 | Cem | 70 | 60 | 70 |
| 7 | Cem | 70 | 60 | 70 |
| 8 | Cem | 70 | 60 | 70 |

The price of the page on the disk does not change these results. It can be each price that the page had before the crash.

### How to read this file

- The pages of the book were not read for this file. The rules come from the slides and the solved exercises that the authors of the book give on their page. The page numbers come from the plan of the project.
- The sources were read with a tool that gives text and quotes, not the pictures of a page. So a drawing is known only by the words in it. "(part)" means that only a part was read.
- "Calculated" means that a program of ours tried all short logs. A log here has one page and up to 8 lines, or two pages and up to 6 lines, and up to 3 people. A person can write only if no open person has written to the same page. A person who gives up takes the own changes back, the newest first. Each page on the disk can have each value that it had before. A person ends only after at least one change. All changes, all steps back and all last lines go to the log. There is no checkpoint in the program: the log starts when all pages are on the disk. This is a full count for these sizes. It is not a proof for longer logs.
- The words: "gave up" is a rollback, "is done" is a commit, and "open" means that there is no last line.

## Idea 1: Repeat all, then take back what is still open

**Idea.** After a crash, the repair first writes all changes of the log again, in their order, also the changes and the steps back of the people who gave up. Then it takes back only the changes of the people who have no last line, the newest first.

**Structure.** Without the words of the topic: a list of steps, where each step writes over the same place. Some steps are the opposite of an earlier step. A step back writes an old value, and this value is right only at one place in the list. Objects: the log, the page, the people with and without a last line. Operations: go down the list and write each new value; go up the list and write the old values of the open people. The same: after the way down, the page has the value that it had in the memory at the crash.

This structure is known from programs in which several people edit one text. A step cannot be taken back if a later step is in conflict with it, unless the later step is taken back first ([Prakash and Knister 1992](https://web.eecs.umich.edu/~aprakash/papers/prakash-knister-cscw92.pdf), argument).

The rule is the basic one. A system such as ARIES does more: it starts the way down at another place, and it jumps over a line if the page has a newer number. Locks that open early need another kind of step back. The conditions of the basic rule, from the [slides of the authors](https://db-book.com/slides-dir/PDF-dir/ch19.pdf) (part):

- The way down starts at the last checkpoint. At this moment, all changed pages were on the disk.
- No other person can change what an open person has changed. Locks until the end do this.
- Each step back writes its own line, and at the end a line that says "ended". The repair does the same.
- The way back up ends when nobody is open any more. It can go higher than the checkpoint.
- A line reaches the disk before its page, and the lines reach it in their order. The way back needs only the old value from this line.
- The way down also writes the values of the steps back. Without them, the price of Ada stays after her last line.

**Usual errors.**

- No study was found about learners and the repair with a log. The error that we expect is: "repeat what is done, take back all the rest". Courses give this sentence as a summary, before the details ([CMU](https://15445.courses.cs.cmu.edu/spring2023/slides/20-recovery.pdf), slide 7, practice, part). It is also the rule that a person can take from our scene `one-line-decides`, which has only one person.
- To say if a step can be reversed is hard for beginners. In a test with 205 pupils, 74% of the answers were right, and 42% were right with a good reason ([Mirolo and others 2020](https://air.uniud.it/retrieve/handle/11390/1193263/553055/mirolo_et_al_20_preprint.pdf), measured, part, indirect: small programs, and no control group).
- People do not agree on what "take back an older step" means. In interviews with 9 people, the expected result depended on the kind of the step ([Myers and others 2015](https://core.ac.uk/download/357621637.pdf), measured, part, indirect: a program for painting).

**Candidates.**

- Before the search: the log as a strip with a mark that moves along it, and one price beside it. The price changes when the mark goes over a line. Passes for the question "what does the repair do now?". Weakness: only the last price is visible, so a person must remember the way, and two ways cannot be compared.
- **The log with two ways.** The log is a list. Beside each line stands the price after this line, in the column "repeat". A second column has the prices of the way back up. The short way and "repeat all" stand side by side, and under each of them is the price after the repair. Passes. The two ways differ in cells that a person can point at: the 60 of Ada stands in the first column in one way, before the 70, and in the last column in the other way, after the 70. Limits: with more than about 8 lines the text gets small, and it has one page only.
- **The price as a line.** The time goes to the right and the price goes up and down in steps. After the crash, "repeat all" draws the same line again, and then it goes some steps back. Passes. It shows best that the past is repeated. Weakness: a person must first learn two axes, the names stand at small steps, and the log itself is not in the picture. So "which lines have an end?" cannot be answered from it.
- A picture in several courses: a time line of the log and an arrow for each pass, to the right for "redo" and to the left for "undo" ([CMU](https://15445.courses.cs.cmu.edu/spring2023/slides/20-recovery.pdf), slides 11 and 37, and [the authors](https://db-book.com/slides-dir/PDF-dir/ch19.pdf), slide 19.68, practice, part). The arrows are known only from the words around them. Fails: it shows how far each pass goes, but no price, so the usual error is not visible.
- A table with all fields of the log and of the lists of the system ([Washington](https://courses.cs.washington.edu/courses/cse444/24sp/lectures/lecture19-transactions-recovery-part3.pdf), practice, part). Fails as the first picture: it shows how the lists change, and not why all lines are repeated.
- A pile of cards. Each change lies on the older one, and only the top card can be taken away. Passes for the question "why the newest first?". Fails for the main question: a card that Ada took away is not in the pile any more, but her two lines are still in the log.

![The log with two ways](two-ways.svg)

![The price as a line](price-line.svg)

2D is enough. No third axis was found that carries information.

**Evidence.**

- Calculated, with one page: 201 logs and 1,064 cases, where a case is a log and a price on the disk. "Repeat all, then take back the open ones, the newest first" is right in all of them. The short way is wrong in 114 cases, in 24 of the logs. With two pages: 2,975 logs and 25,121 cases, 0 wrong for "repeat all" and 154 wrong for the short way.
- Calculated: the shortest log that breaks the short way has the 5 lines of Ada and Ben in our example.
- Calculated: two other short ways. To repeat the finished changes, take back the open ones, and do nothing for the people who gave up is wrong in 14 of the 1,064 cases: the price of Ada can be on the disk, and nobody takes it away. To take back first and then to repeat the finished changes is right in all cases, for lines with whole old and new values and with locks until the end.
- Calculated: to take back the oldest first is wrong in 521 of the 1,064 cases.
- Calculated: in our example, the repair was stopped up to three times at any step, for each crash place up to line 7 and for each price on the disk. The next repair ended with the right price each time.
- Practice: a solved exercise of the authors has the same kind of error. The step back has no lines in the log, a second transaction writes the same value and commits, and the repair destroys this value ([solutions, 19.7](https://www.db-book.com/Practice-Exercises/PDF-practice-solu-dir/19.pdf)). So the surprise is known. Another one says why the way back needs the newest first (19.1).
- Argument, from the slides of the authors: to repeat also the failed changes looks like wasted work, but it makes the repair much simpler ([slides](https://db-book.com/slides-dir/PDF-dir/ch19.pdf), part). The slides show no case that goes wrong without it.
- Practice: apart from this solved exercise, no wrong repair that destroys a finished change was found in 10 opened courses, papers and pages about this topic. One page lets the reader go through the steps, and its text names no control that moves the crash ([a blog](https://yashagw.github.io/blog/db-recovery), part).
- Indirect and measured, from the general rules of this project: to compare two cases side by side helps more than one after the other, and a wrong and a right example together were better in 9 of 12 comparisons. Both are in `.claude/skills/research-pictures/references/learning-rules.md`.

**Recommendation.** The log with two ways. The reason is the structure: the idea is about the place of a step in the order, and in this picture the place of a step is a place on the screen. First show the memory, then the crash. Then the short way, with the question "which price is left?". Then "repeat all" beside it. After that, one open person with two changes, and a crash during the repair. At the end, the person moves the crash and changes the price on the disk.
