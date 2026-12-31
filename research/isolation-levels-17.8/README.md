---
section: Database System Concepts, 7th edition, sections 17.8, 17.9.3, 18.4.3, 18.8.3 and 18.9.1, pages 821 to 822, 826, 859 and 879 to 881
scenes: [what-a-level-lets-in]
date: 2026-12-31
---

# Isolation levels: how to draw what a reader can see of other people

**The question of the scene.** What can change between two looks at the same data?

**The answer.** The level decides it. The strongest level lets nothing change. By the SQL standard, each weaker level may let in one more kind of change: first new rows, then changed
values, then values that are not committed.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. Each weaker level may let in one more kind of change | A wall between the shop and the second look. Three changes stand before it, one below the other. The level is the upper edge of the wall, and each weaker level makes the wall lower by one row | Calculated that one edge is enough. Argument that it is clear. No measured result about the picture | **The wall with one edge.** The picture is new: no page that we opened draws it. The recommendation was taken without a separate answer of the owner, so it can still change |

**No study was found that compares pictures of the isolation levels with learners.** One study measured where learners make errors. The recommendation is a reason, not proof.

What the research changed:

- Before the search, the three changes went through three gates, and a level opened some of them. Now the wall has one edge. Three gates can be opened in 8 ways, but only 4 of them are levels. One edge has exactly these 4 places.
- In the study, most errors are at the places where something **can** come in. So the scene asks its question there. This is a weak sign, not a proof.
- The case with the open change had the lowest rate of right answers. So the word "not committed" stands at the price from the first moment, and later the price is taken back.
- The first sketch had the wall hanging from the top, and "read uncommitted" was the highest name. That looks as if it is the highest level. Now the wall stands on the ground: a stronger level is a higher wall.
- In the first story, one transaction added the book and changed the cap. Then "a new row, but the old price of the cap" shows one half of a committed transaction. The critique calls this "read skew", and its repeatable read, the one with locks, does not
  permit it. Now Ben makes three transactions, one for each change.
- A level says what *may* come in. PostgreSQL lets in less than the standard permits at two of the four levels. So the edge of the wall and the name of the level are two objects, and the person can choose the database.

### Example data

The data is our own. A shop has two things. Ada looks two times in one transaction. Between the two looks, Ben works in the shop, in three transactions. The first one adds the book and commits. The second one changes the price of the cap and commits. The third one changes the price of the mug and is still open.

| Thing | First look | In the shop at the second look | Kind of change |
| --- | --- | --- | --- |
| book | not there | 19, committed | a new row |
| cap | 12 | 14, committed | a changed value |
| mug | 17 | 21, not committed | an open change |

| Level | Second look, if all that may come in comes in | The same level in PostgreSQL | Different second looks that the standard permits |
| --- | --- | --- | --- |
| Serializable | mug 17, cap 12 | mug 17, cap 12 | 1 |
| Repeatable read | mug 17, cap 12, book 19 | mug 17, cap 12 | 2 |
| Read committed | mug 17, cap 14, book 19 | mug 17, cap 14, book 19 | 4 |
| Read uncommitted | mug 21, cap 14, book 19 | mug 17, cap 14, book 19 | 8 |

The column of PostgreSQL was also tested: the story ran in PostgreSQL 16 at all four levels, with these results.

After this, Ben takes the open change back, and the mug costs 17 again. So nobody ever sold a mug for 21.

### How to read this file

- The sources were read with a tool that gives text and quotes, not the pictures of a page. "(part)" means that only a part was read.
- An "open change" is a value that another transaction wrote and did not commit. To read it is a "dirty read". To see a changed value in a second look is a "non-repeatable read", and to see
  a new row is a "phantom".
- The statements of the scene were compared with these pages of the book. The book does not say what PostgreSQL does at repeatable read, and not which level it uses if nobody chooses. For this, the source is the manual of PostgreSQL.
- "Calculated" means that a small program of ours counted the cases.

## Idea 1: Each weaker level may let in one more kind of change

**Idea.** A reader looks two times, and other people work in between. The level of the reader says which kinds of their changes the second look may show. The four levels are in one line: each weaker one permits all
that the stronger one permits, and one more kind.

**Structure.** Without the words of the topic: three kinds of things, in one fixed order, and four sets, each inside of the next one. So a set is one cut in the order: all things on one side of the cut are in it. Operation: move the
cut by one place. The same: the things and their order. What changes is only what arrives on the other side.

**Usual errors.**

- "Repeatable read" gives the same answer two times. The name says this, and the standard does not: a new row may come in. The authors of a well known critique write that the name is unfortunate
  ([Berenson and others 1995](https://arxiv.org/pdf/cs/0701157), argument from a source, part).
- "The database protects me if I choose nothing." In a list of 18 databases from 2013, only 3 gave the strongest level without a choice, and for 9 the author found none
  ([Bailis 2013](https://bailis.org/blog/when-is-acid-acid-rarely/), practice). PostgreSQL uses read committed if nobody chooses ([manual](https://www.postgresql.org/docs/16/transaction-iso.html), practice).
- What **can** come in is harder than what cannot. 53 students used a practice system and answered 839 questions. There were 12 questions: four levels and three kinds of change. In the 6 cases where the change cannot come in, 87.5% to 98.1% of
  the answers were right. In the 6 cases where it can, it was 38.8% to 73.9% ([IPSJ report 2023](https://ipsj.ixsq.nii.ac.jp/record/224128/files/IPSJ-CE23168004.pdf), measured, part, no control group; the grouping into two times 6 is ours).
  The rates are for answers, not for people. The authors think that the first group was easier because only one answer was left. So this does not show what learners know.
- The hardest case was the open change at read uncommitted, with 38.8%. The authors think that one reason is that the learners had to notice the missing commit (the same report). The second hardest was the new row, at repeatable read and at read uncommitted, both with
  61.7%.

**Candidates.**

- Before the search: a wall with three gates between the shop and the reader, and each level opens some gates. Fails: the gates can also be open in 4 other ways, and nothing in the picture says that these are not levels.
- A wall that hangs from the top, with one lower edge. Each weaker level pulls it up. Fails: the weakest level has the highest name, so it looks as if it is the strongest one.
- **A wall with one edge that stands on the ground.** The three changes stand one below the other, in the order in which they get in. The upper edge of the wall goes down by one row for each weaker level, and the changes come over it. The names of the
  levels stand at the 4 places of the edge. What gets in lands in the second look, with the color of Ben. Passes.
  Limits: the picture shows no time, so the columns must go from the first look to the second one. The shop is the same at all levels. This is what the standard permits, not a run of one database: with locks, Ben waits at the two strongest levels, and at read
  committed Ada waits for the open change. It can also look as if all three changes must come together, but each one alone is possible. And an open change needs only one look to be seen, not two.
- The same day over time: two looks of Ada, and the changes of Ben as bars that end with the commit or go on. This is the picture of the earlier scenes. Passes for the question "is this change committed before the second look?". Fails for the question of the scene:
  a new row and a changed value look the same, so the levels are no longer in one line.
- A table with the four levels, the three kinds and the words "possible" and "not possible"
  ([PostgreSQL](https://www.postgresql.org/docs/16/transaction-iso.html), [Wikipedia](https://en.wikipedia.org/wiki/Isolation_(database_systems)), practice). It is the usual form. Passes for the question "is this kind possible at this level?". Fails for
  the question of the scene: the reader must know the three kinds before, and nothing happens in the table. The wall is this table with the data in it: a row of the wall is a column of the table.
- Two columns with the steps of two transactions, one pair for each kind of change
  ([Wikipedia](https://en.wikipedia.org/wiki/Isolation_(database_systems)), practice) or for each level ([Solita 2026](https://dev.solita.fi/2026/02/13/postgresql-isolation-levels.html), practice, text only). Fails: each kind or each level has its own story, so nobody sees that the levels are in one line.
- Boxes inside of boxes, one for each level. Fails: the box of the weakest level is the largest one, and this looks as if it gives the most.

![A wall between the shop and the second look, at four levels, and one level of PostgreSQL](wall.svg)

![The same day over time: the changes of Ben as bars, and the two looks of Ada](over-time.svg)

2D is enough. The height is the order of the kinds of change, and the direction to the right is the way from the shop to the reader.

**Evidence.**

- Calculated: the four sets of the standard are each inside of the next one. Three kinds have 8 sets, and one edge has 4 places, which are exactly the four levels.
- Practice: the table of the standard, as the critique prints it: read uncommitted permits all three kinds, read committed permits changed values and new rows, repeatable read permits new rows, and the last level none
  ([Berenson and others 1995](https://arxiv.org/pdf/cs/0701157), part).
- Practice: "may" is not "must". The manual of PostgreSQL says that the standard gives only the least protection of each level. In PostgreSQL, repeatable read shows no new rows, and read uncommitted works as read committed
  ([manual](https://www.postgresql.org/docs/16/transaction-iso.html)).
- Practice: levels with the same name do not do the same in different databases, for example repeatable read in PostgreSQL, MySQL and SQL Server ([Kleppmann 2014](https://martin.kleppmann.com/2014/11/25/hermitage-testing-the-i-in-acid.html)). So the scene names one database, and does not say
  "databases".
- A limit: serializable promises more than a closed wall. The critique calls it a usual error to think that the three prohibitions are enough. A reader with a snapshot sees none of the three, and still two people can break a rule together (scene `write-skew`).
  So a note in the scene says this.
- A limit: in the standard, a phantom is a row that another transaction creates, and a row that was read and is then deleted counts as a non-repeatable read. The critique and PostgreSQL read "phantom" wider: also a change or a delete that changes which rows
  fit the search (part). The scene says in a note that a changed price can bring a new row, too.
- Rules from `references/learning-rules.md`: ask exactly about the point to learn, and show two cases on the same data. In the picture the data stays the same at all levels, and only the edge moves.

**Recommendation.** The wall with one edge. The reason is the structure: "each weaker level permits one more kind" is one motion of one edge, always in the same direction. The rows go from the top to the bottom: book, cap, mug.
