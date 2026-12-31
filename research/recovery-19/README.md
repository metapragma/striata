---
section: Database System Concepts, 7th edition, sections 19.3 and 19.5, pages 912 to 928; the same ideas in Operating Systems, Three Easy Pieces, chapter 42
scenes: [log-first, one-line-decides]
date: 2026-12-30
---

# Recovery after a crash: how to draw each idea

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. The note goes first | Two places, memory and disk. The person says which one goes down first, the page or the note. The crash comes in the gap. Then the four disks that a crash can leave stand in a square | Calculated that it is exact. Argument that it is clear, with indirect, measured results | **Open: the four disks, or ribbons in time.** Taken for the scene: the four disks |
| 2. One line decides | Two disks: all pages new without the last line, and all pages old with it. Then every crash place of one log, with the result beside it | Calculated that it is exact. Argument that it is clear, with weak, indirect results | **Open: every crash place, or ribbons in time.** Taken for the scene: every crash place |

**No study was found that tests a picture of crash recovery with learners**, and none about
the errors of learners with a log or a commit. The recommendations are reasons, not proof.

The owner asked for work without a stop. So the scenes use the recommendations, and the owner
can still change them.

What the research changed:

- The crash place is not left to chance. In the wrong order, only 1 of 3 crash places does
  damage. A person who tries one crash at random mostly sees that nothing is wrong, and learns
  the opposite of the idea.
- Both orders start with the same disk and end with the same disk. This is why the order looks
  harmless. A picture with memory, disk and two arrows cannot show the difference. The square
  of the four disks shows it: two ways join the same two corners, and one way goes through the
  bad corner.
- The reason for the damage is not only that the 60 is gone. Two different pasts leave the same
  disk. So no program can find the right price, also a very clever one.
- The question of idea 2 is not "when is it done?". It is "what does the repair make of these
  two disks?". The pages say the opposite of the result, so a person who looks at the pages
  gives the wrong answer.
- The axis is the log on the disk, not the clock.
- One scene has one open change, and the other one has many changes that begin to count
  together. The two questions stay apart.

### Example data

The data is our own. It is the shirt of the scene `serializable-mix`. It costs 60, and Ada adds
20.

Scene 1: one page with one price. Ada is not finished, so after a crash the price must be 60.

| On the disk after the crash | Page | Note | The repair gives | Right |
| --- | --- | --- | --- | --- |
| Nothing went down | 60 | none | 60 | Yes |
| Only the page | 80 | none | 80 | No, and nobody can see it |
| Only the note | 60 | was 60, now 80 | 60 | Yes: 60 over 60 |
| Both | 80 | was 60, now 80 | 60 | Yes |

Scene 2: two pages, the price in the shop and the price on the web. The two must agree. Ada adds
20 to both. The log has three lines: `Shop: was 60, now 80`, `Web: was 60, now 80`, and
`Ada is done`.

| The crash comes | Pages at the crash (example) | After the repair |
| --- | --- | --- |
| Before the first line | 60 and 60 | 60 and 60 |
| After the line of the shop | 80 and 60 | 60 and 60 |
| After the line of the web | 80 and 60 | 60 and 60 |
| After the line "Ada is done" | 80 and 60 | 80 and 80 |

If the last line goes down before the line of the web, there is a crash place in which the repair
gives 80 and 60: one shirt, two prices.

Both pages have the same old value. So in a wrong order, a reader could copy a lost 60 from the
other page. Therefore scene 1, which is about the lost 60, has only one page. In scene 2 the
equal values are useful: half of a transaction is visible without a sum.

### How to read this file

- The sources were read with a tool that gives text and quotes, not the pictures of a page. So a
  drawing is known only by the words in it. "(part)" means that only a part was read, and
  "(abstract)" only the abstract.
- Another reader opened the sources again and corrected the claims.
- "Calculated" means that a program of ours tried all orders and all crash places, and that a
  second program, written without a look at the first one, gave the same numbers. A crash keeps
  the first part of the writes. Each write is there or not there, never half. The repair knows
  only the disk. If the last line is on the disk, it writes each new value of the log, from the
  first note to the last one. If not, it writes each old value, from the last note to the first
  one. "Two changes" means one change on each of two pages, with the two notes in any order. The
  tests of the scenes check the main counts again.
- The words fit both books: page, log, disk. "Note" is a line of the log about one change. The
  book calls the rule of idea 1 "write-ahead logging" and the last line "commit record".
- The journal in the chapter about file systems has only new values. In its first method, a page
  goes to its place only after the last line. In its second method, the data of a file goes to its
  place first, and only the other blocks go through the journal. In both, nothing must be taken
  back with the journal, so idea 1 in this form is about databases. Idea 2 is the same in both
  books: there, the last line is the end block.
- The page numbers of the database book come from the plan of the project. The reader who checked
  this file did not have the book.

## Idea 1: The note goes first

**Idea.** The note with the old value must reach the disk before the changed page. If not, a
crash can leave a change that nobody can take back.

**Structure.** Without the words of the topic: two things go over a border, one after the other.
Everything on the near side can vanish at any time. The second thing writes over the last copy of
a number, and the first thing is the new copy of it. Objects: memory, disk, one page, one note.
Operations: send the page down, send the note down, crash, repair. The same: each change that is
on the disk has its note on the disk. So "no note" means "nothing to take back". Without the
rule, "no note" means nothing.

Distributed systems know this structure as a consistent cut: if an effect is inside the cut, its
cause is inside, too ([Cornell](https://www.cs.cornell.edu/courses/cs514/2003fa/CS514-fa03-lec11v3.pdf),
practice, part). Records of laboratories have a similar rule: a change must not hide the first
entry ([US rule 21 CFR 58.130](https://www.law.cornell.edu/cfr/text/21/58.130), practice, part). The
rule gives no reason, and it says nothing about an order.

**Usual errors.**

- No study was found about learners and the log. The error that we expect is: "the order is not
  important, because both are written in the end".
- Programs of experts have this kind of error. A test of 11 applications found 60 weak places. 27 of
  them exist because two writes can reach the disk in another order
  ([Pillai and others 2014](https://pages.cs.wisc.edu/~remzi/Classes/739/Fall2016/Papers/alice-osdi14.pdf),
  practice, part). This is about programs, not about people, and about all orders, not only about
  the note and the page.
- Memory and disk are not always two different places for a beginner. Students had to judge the
  sentence that a computer may run with the hard disk when the main memory is missing. 57% of one
  group and 23% of another one said that the disk can replace the memory
  ([Kyriakou and others 2022](https://www.scitepress.org/Papers/2022/110840/110840.pdf),
  measured, 360 students, part, indirect: the question was not about a crash). The paper took the
  right answers out before it counted, so the shares of all students can be smaller. No test
  between the groups was found.

**Candidates.**

- Before the search: memory above, disk below. The page and the note wait above. The person
  selects what goes down first and then removes the memory. Passes for the question "what is left
  after the crash?". Weakness: one free crash is mostly harmless, and when both are down, both
  orders look the same.
- **Two places, and then the four disks.** The first part is the picture above, but the crash
  comes in the gap between the two writes. After the crash in the wrong order, two pasts lead to
  the same disk: "it was 60, and Ada changed it", and "it was 80 all the time". Then the four
  disks stand in a square: with the note or without it, with 60 or with 80. The person clicks the
  one that nobody can repair. Two ways go from the first disk to the last one, and one of them
  goes through the bad disk. Passes. Limits: it does not grow. With two pages there are 16 disks
  before the last line, and 7 of them are bad (calculated).
- **Ribbons in time.** Time goes to the right. The page on the disk is a ribbon with 60 and then
  80, and the log is a ribbon that is empty and then says 60. The crash is an upright line. In the
  wrong order there is a gap without a 60. Passes. It shows all crash places as one thing.
  Weakness: a learner must first learn to read it, the memory is not visible, and a short gap
  looks like a small danger. If one price changes two times, and the notes and the pages each go
  down in their order, the rule is broken at 7 of 30 crash places, but the 60 is missing at only 4
  (calculated).
- The usual picture: a box for memory, a box for the disk, and two arrows with the numbers 1 and 2.
  Fails: it shows the rule and not the reason. Both orders have the same disk at 2 of 3 crash
  places. Our impression, not counted: many pictures of the subject show no wrong order. One slide
  deck shows the bad state as a still ([Duke](https://courses.cs.duke.edu/fall12/cps216/Lectures/notes10_small.pdf),
  practice, part).
- A gate that opens for the page only if its note is on the disk. Fails: it hides the usual error.
  The person can never see the damage, and must believe the rule.

![Two places, and then the four disks](rooms.svg)

![Ribbons in time, for both ideas](ribbons.svg)

2D is enough. No third axis was found that carries information.

**Evidence.**

- Calculated: with one change there are 2 orders and 3 crash places. 1 of the 6 cases has damage:
  the page first, and the crash in the gap. With two changes, the 18 orders that break the rule have
  damage in 36 of 90 cases, and the 6 orders that keep it in 0 of 30.
- Calculated: take the two pasts of the example. If the rule can be broken, 1 of the 4 disks fits
  both of them: 80 without a note. With the rule, none of the 3 disks fits both. (If the old price can
  be any number, 60 without a note is not clear either: 2 of the 4.)
- Indirect and measured, for a learner who sees the result of the own wrong answer. In lessons about
  forces, a class with such a simulation had better scores than a class with the usual lesson, also
  later ([Horiguchi and others 2014](https://eric.ed.gov/?id=EJ1039015), abstract, no number of
  students in it). In a second study, the wrong answers that come from one wrong idea fell from 3.50
  to 1.14 of 6. About one month later they were at 1.53, and this rise was not significant. In the
  class of the next year they fell from 3.54 to 0.86 and went up again to 1.77, and this rise was
  significant ([Horiguchi and others 2023](https://da.lib.kobe-u.ac.jp/da/kernel/0100482634/0100482634.pdf),
  part, 37 and 35 students, no control group). Our conclusion, not tested there: ask again later in
  the scene.
- Practice: in an old exercise of MIT, the student changes accounts, stops the system, and must say
  what the repair will do before it runs
  ([MIT 6.033](https://web.mit.edu/6.033/2007/wwwdocs/assignments/handson-6-logging.html), part). No
  result with learners is given.
- No source was opened that lets the person take the wrong order and then crash. That nobody has
  tested our picture is not a point against it.

**Recommendation.** Two places, and then the four disks. The reason is the structure: the bad case is
one object that a person can point at, and the usual error has its own explanation in the picture,
because both ways end in the same corner. First ask "which one must go first?". Then show the wrong
order, whatever the person says. Later ask which disk nobody can repair. At the end, the person sends
the page and the note and makes the crash.

## Idea 2: One line decides

**Idea.** A transaction counts from the moment when its last line reaches the disk. A crash before
this moment takes all of its changes away, and a crash after it takes none.

**Structure.** Without the words of the topic: a list grows at its end, and it can be cut at any place.
One item decides the class of the whole list. Objects: the lines of the log, the pages on the disk,
the crash. Operations: add a line, write a page early or late, crash, repair. The same: after the
repair, all changes are there or none.

**Usual errors.** No study was found. Two errors that we expect: "at the commit, the pages are written",
and "a crash during the commit leaves a half". The first one has support in the pictures of the subject:
in the rollback journal of SQLite, the changed pages are on the disk first, and then the journal is
deleted. This is the moment of the commit
([SQLite](https://www.sqlite.org/atomiccommit.html), practice, part). It is a true picture of another
method, and it shows the opposite of our surprise.

**Candidates.**

- Before the search: the log and the pages. The person moves the crash along the log, and the result
  changes at one place. This is the picture "every crash place" below.
- **Every crash place.** The log stands as a list. At each place between two lines, the picture shows the
  pages at this crash and the pages after the repair. The pages at the crash look half done. The
  repaired ones never do. Equal results melt, as the equal cells in the scene `write-it-once`, and one
  edge stays: at the last line. Then a hundred lines come, and there is still one edge. Passes.
  Condition: the list must show what has reached the disk. If the last line goes down too early, a third
  result appears between the two, and this is the picture of the error.
- **Two disks.** Left: both pages are new, and the last line is missing. Right: both pages are old, and
  the last line is there. The person says which one gets the new prices. Passes for the question "what
  decides?". Alone it is not enough: a reader can learn "always the opposite". So it is the question
  before "every crash place".
- **Ribbons in time**, as in idea 1. Before the last line the old number must be on the disk, and after
  it the new one. Passes. It joins both ideas in one picture. Weakness: the same as in idea 1, and the
  result after the repair is a third ribbon.
- One pointer that turns from the old pages to the new ones. The book has it as a note on page 914.
  Fails here: there the new pages must be complete before the turn. So the surprise of this idea is false
  in that picture.
- A list with columns for memory, disk and log, and a crash between two rows
  ([Washington](https://courses.cs.washington.edu/courses/cse444/21sp/lectures/lecture17-transactions-recovery.pdf),
  practice, part). Fails as the first picture: the line that decides is one cell among about 60. In the
  first part of this deck the pages are on the disk before the commit, because that log has only old
  values. A later part has the commit before the pages. It shows the same table with several crashes and
  asks each time if this is bad. This crash between two rows is in our picture.
- The point of no return. Fails: it says that the pages have come as far as the transaction. In 36 of 96
  cases with two changes, the pages at the crash are not equal to the result (calculated, both rules
  kept).

![Two disks, every crash place, and a hundred changes](every-crash.svg)

**Evidence.**

- Calculated for two changes. 16 orders keep both rules: each note before its page, and all notes before
  the last line. In each of them, the result changes at exactly 1 crash place, and it is the last line. In
  10 of the 16, a page is still missing on the disk when the last line arrives. If only the second rule is
  broken, all 14 orders have damage somewhere, 24 of 84 cases together. In 18 of them the result is half,
  and in 6 both prices stay old although the last line is there.
- Calculated: with the lines in the order of the log, and each note before its page, a crash can leave 11
  different disks. 7 of them end with the old prices and 4 with the new ones. Each of the 4 possible pairs of pages is in both groups. So the pages
  cannot tell the result.
- Practice: a course asks the same question about a file system. The student prints each write to the disk
  and marks the first one after which a crash keeps the change
  ([MIT 6.828](https://pdos.csail.mit.edu/6.828/2018/homework/xv6-log.html), part). No result with learners
  is given.
- Practice: a slide deck shows old pages on the disk at the moment when the transaction is safe
  ([Utah, a copy of slides from CMU](https://users.cs.utah.edu/~pandey/courses/cs6530/fall24/slides/Lecture12.pdf),
  part). So the surprise is known. The MIT exercise and the Washington slides come near to our picture. No
  opened source shows the result at every crash place, and in none can the reader move the crash.
- Indirect and measured: people read data about countries. They made fewer errors with small pictures side by
  side than with a film. The film was the fastest way to present a known pattern
  ([Robertson and others 2008](https://faculty.cc.gatech.edu/~stasko/papers/infovis08-anim.pdf), 36 people in
  both parts together, part). Each small picture there is one country, not one moment. So this is only weak
  support for all crash places in one picture.
- Indirect, no effect: moving pictures of three problems with processes gave 9.9 in a quiz and a textbook gave
  10.5, not significant
  ([Adams and others 2019](https://par.nsf.gov/servlets/purl/10113207), measured, 22 people, part). So a
  film alone gave no clear gain. The study did not test questions.
- Argument, from a paper: the end of a write in the program is not the moment at which the data is safe
  ([Borrill 2026](https://arxiv.org/html/2603.01384), part). Our conclusion: the axis is the log on the disk.
  The paper goes further and says that to be safe is not one moment at all. The scene leaves this out: it
  counts a line only when it is on the disk.
- Argument, from the two books: the write of the last line must be one step. The chapter about file systems says
  that a disk writes 512 bytes completely or not at all. SQLite does not count on this by default
  ([SQLite](https://www.sqlite.org/atomiccommit.html), practice, part). The scene shows half of
  the last line, and the result stays old.

**Recommendation.** The two disks as the question, and then every crash place. The reason is the structure: the
result is a class of the whole list, and the picture shows each class as one surface with one edge. At the end,
the person changes the pages at each crash place and finds no half result. Then the person lets the last line go
too early and finds one.
