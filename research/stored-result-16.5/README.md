---
section: Database System Concepts, 7th edition, sections 4.2.3, 9.7.1, 10.1.2, 11.2.1, 16.5.1 and 16.5.2 (pages 140, 436 to 437, 471, 523, 778 to 781)
scenes: [stored-answer]
date: 2026-12-31
---

# A stored result moves work from the read to the write: how to draw it

This is one small idea, so one maker did the three parts of the research, with one limit for all of them.
Programs opened the pages and gave quotes. The conditions of the idea come from notes that another reader made
with the book. The sentences of the scene are not compared with the pages yet.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. The write pays for the read | Writers on the left, readers on the right, and a line for each reader who wants the posts of a writer. Work is a trip along a line. A celadon line is paid by the read, a coral line by the write, because the reader has a copy. The line is as thick as its number of trips in one day | The rule for each line: a theorem of a paper. The numbers of the example: calculated. That the picture teaches better: argument | **Open: lines, or a table with a row for each writer.** Chosen: the lines. The owner left the choice to the recommendation, and can still change it |

**No study was found about learners and stored results.** One study about errors in database design was opened,
and the part that was read has nothing about it. The recommendation is a reason, not a proof.

What the research changed:

- The first plan was: "a popular writer makes the write expensive, so the better way changes". This is right for
  one post. For a whole day it is wrong, if all people are equally active. A popular writer has more lines, and
  each line has work in both ways. If a trip of a write and a trip of a read cost the same, two numbers
  decide a line: how often its writer posts, and how often its reader reads.
- So the scene does not switch the whole system. Each line can have a copy or not.
- The thick lines come from this: the work of a day is the sum of the numbers on the lines.

### Example data

The data is our own.

| Writer | Posts in one day | Readers |
| --- | --- | --- |
| Ada | 1 | Dee, Eli |
| Bo | 2 | Dee, Eli, Fay |
| Cy | 6 | Dee, Fay |

Dee reads the feed 8 times in one day, Eli 4 times, Fay one time. There are seven lines.

| Line | A copy: trips of the writes | No copy: trips of the reads | Fewer |
| --- | --- | --- | --- |
| Ada, Dee | 1 | 8 | copy |
| Ada, Eli | 1 | 4 | copy |
| Bo, Dee | 2 | 8 | copy |
| Bo, Eli | 2 | 4 | copy |
| Bo, Fay | 2 | 1 | no copy |
| Cy, Dee | 6 | 8 | copy |
| Cy, Fay | 6 | 1 | no copy |
| **All** | **20** | **34** | **14** |

With a copy on each line but the last one, there are 15 trips. A program that plays the 9 posts and the 13 reads
of the day in a random order counts the same numbers.

## Idea 1: The write pays for the read

**Idea.** A stored result makes a read short. To stay right, it must take in each change of its data. So the work
does not go away: it moves from the read to the write, or to a later update.

**Structure.** Without the words of the topic: there are sources and results, and each result needs some sources.
This is a set of lines between two groups. Work can be done along a line at two moments: when the source changes,
or when the result is used. Objects: the sources, the results, the lines, the copies. Operations: change a source,
use a result, and choose one of the two moments for a line. The same: the lines, and what a reader sees, if the
copies are up to date.

A step that is there in both ways does not count: a post is always stored at its writer, and a reader always
opens the own feed. Only the trips along the lines are different.

**Usual errors.** No measured error was found. These come from practice and from reasons:

- "A stored result is free." A vendor of such a system writes that it moves "the computation work from read to
  write-side of your database"
  ([Materialize](https://materialize.com/blog/why-use-a-materialized-view/), practice, whole text).
- "A stored result is always right." It is "only accurate until the underlying base relations are modified" (the
  same page).
- "A popular writer needs the other way." One practice page chooses by the number of followers: "a user with 10
  million followers generates 10 million writes from a single post"
  ([Stream](https://getstream.io/blog/fan-out-activities-followers/), practice, a vendor, whole text). The reason
  is the size of one write, and many followers who do not read. The number of followers alone does not decide the
  work of a day.
- A copy for a reader who does not come: "their pre-built feed is being updated for no one" (the same page).

**Candidates.**

- Before the search: writers and readers with lines, and one switch for the whole system. Passes for "one post,
  many copies". With equal people, both ways differ only by reads against posts, and nobody sees where the work
  comes from.
- Lines with a thickness, and a copy for each line: `lines.svg`. Passes.
  - The color says who pays. The thickness says how often. So the picture has as much color as work.
  - A person can change one line and sees that the others do not change. This is true for the idea, too.
  - The number of trips stands at the end that pays.
- A table with a row for each writer and a column for each reader: `table.svg`. Passes. A post goes along a row, a
  read goes down a column. It is better if there are very many lines. But a copy has no place at its reader, and
  "a trip" is not visible.
- Two bars: the work of the reads and the work of the writes. Passes only for the result. It hides that the work
  is the same work at another moment.
- A clock with posts and reads in their order. Passes for an old copy. For seven lines and 22 events it is too
  full.

Attack on the lines:

- A trip of a write and a trip of a read do not cost the same. The paper below has two different costs in its
  rule. The scene counts each trip as one and says "trips", not "time".
- Lines cross. A line in the color of the ground lies around each line, so a crossing stays clear.
- One post can go to many copies at a later moment, in one piece of work. Then a reader sees an old post in the
  meantime. The scene shows the old copies for one moment and says so.
- Copies need space. The scene says it one time: seven copies.
- "Post" and "feed" are one example. A stored sum has the same form: each row is a source, and the sum is the
  result. A new row changes one number, and no old row is read. This is a part of the scene `sums-of-sums`, and
  also the case that needs the old rows: a minimum that is lost.
- Only a read that asks for this stored result gets short.

**Evidence.**

- Calculated: all numbers above. The best choice is the smaller one of the two numbers for each line. A program
  tried all 128 ways: 14 is the lowest number, and only one way has it.
- Proved in a paper, with a cost for each push and each pull: "making local push/pull decisions on a
  producer/consumer basis minimizes total global cost"
  ([Silberstein and others 2010](https://sns.cs.princeton.edu/assets/papers/2010-sigmod-silberstein.pdf), read in
  part; the rule and its proof are in the part that was read). The rule compares how often the consumer asks with
  how often the producer has an event.
- In the same paper, only-push needed more work with many events, and only-pull with many questions. These
  numbers were in a part that was read only as a short version, so they are not in this file.
- It was not checked if other texts draw these lines. No picture of the pages was seen. A line whose thickness is
  the number of trips was not described in any text that was read, so this picture counts as new.

**Check.** A second reader, a program, calculated all numbers again with an own simulation, and compared the quotes
with the web pages. It corrected three sentences of this file. As a new reader of the scene, it did not find what
"this copy" is, and it saw the rule only at the end. Now the question names Cy and Fay, and the note asks for the
comparison of posts and reads after the first click.

**Recommendation.** The lines. First, one read without a copy: three trips. Then each reader keeps a copy, and the
same read needs no trip. Bo writes a post, and three copies are old. The write brings them the new post with three
trips. Then one whole day: 34 trips if the reads pay, 20 if the writes pay. The scene asks about one line: Cy posts
6 times, and Fay reads one time. Without this copy there are 15 trips. The person changes other lines, and can
find the lowest number.
