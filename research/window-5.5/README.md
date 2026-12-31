---
section: Database System Concepts, 7th edition, sections 5.5.1 and 5.5.2 (pages 219 to 226)
scenes: [own-rows-for-each]
date: 2026-12-31
---

# A window gives each row its own set of rows: how to draw it

This is one small idea, so one maker did the three parts of the research, with one limit for all of
them. Programs opened the pages and gave quotes. The conditions of the idea come from notes that
another reader made with the book. The sentences of the scene are not compared with the pages yet.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. Each row has its own set of rows | The table stays. Beside each row stands a line with the hours of all rows in its set, and each flight has its own column. At the end of the line is one value. The form of all lines together is the kind of the window. "Group by" melts the equal lines into one | Calculated: all numbers, also with a database program. That it teaches better: argument | **Open: a line of rows for each row, or a frame that goes down.** Chosen: the lines. The owner left the choice to the recommendation, and can still change it |

**No study was found about learners and window functions.** One study about the errors of students in SQL
was opened (Poulsen and others), and it has no window function. The recommendation is a reason, not a proof.

What the research changed:

- The first picture was a frame that goes down the table. It shows one set at a time, so nobody sees that the
  sets overlap. It also needs the rows in the order of each window. In the order of this table, the flights of
  one pilot do not stand together, so the frame has a gap.
- The word "frame" is not the idea. The idea is that each row has a set. A partition, an order and a frame are
  three ways to choose it.
- "Group by" and a window are not two different machines. With the same pilots, both have the same sets. The
  group keeps one line for each different set, and the window keeps one line for each row.
- Equal days are the point where people get a result that they do not expect. So the scene asks about it.

What a new reader changed. The reader saw only the pictures of the scene, and not the code:

- The scene had four words for one thing: set, rows, window and rule. Now it is "a window" in each sentence.
- The rank came without a reason for "plus one". Now the longest flight comes first: no flight is longer, so its
  rank is 1.
- The picture gave the answer to the question, because both rows of Monday were bright. Now they are quiet until
  the answer.
- The SQL came only at the end. Now two windows have their line of SQL in the film.
- "Friday has no fixed order" had no picture. Now the sentence stands at the two flights on Monday, which show 7
  and 7 before, and 3 and 7 after.

### Example data

The data is our own: the table `flies` of the scene `one-row-per-group`, with the same rows in the same order.
The rows are in the order of the days. Each day is a date in one week.

| id | code | day | hours |
| --- | --- | --- | --- |
| 10 | OS1 | Mon | 3 |
| 20 | LM7 | Mon | 4 |
| 50 | KV3 | Tue | 6 |
| 10 | OS2 | Fri | 5 |
| 40 | OS1 | Fri | 3 |
| 50 | KV4 | Fri | 3 |

| Rule | Window | Values from the first row to the last one |
| --- | --- | --- |
| same pilot | `sum(hours) over (partition by id)` | 8, 4, 9, 8, 3, 9 |
| up to its day | `sum(hours) over (order by day)` | 7, 7, 13, 24, 24, 24 |
| pilot, up to day | `sum(hours) over (partition by id order by day)` | 3, 4, 6, 8, 3, 9 |
| up to its row | `sum(hours) over (order by day rows unbounded preceding)` | 3, 7, 13, 18, 21, 24 |
| two rows | `sum(hours) over (order by day rows 1 preceding)` | 3, 7, 10, 11, 8, 6 |
| longer flights | `rank() over (order by hours desc)` | 4, 3, 1, 2, 4, 4 |

The day is a date in the database. As the words Mon, Tue and Fri, the order would be Fri, Mon, Tue.

"Up to its row" and "two rows" need one fixed order of the rows with equal days. The scene takes the order of
the table. A real database can take another one, and then these values change. `Group by id` gives 8, 4, 9, 3 for
the pilots 10, 20, 50, 40.

## Idea 1: Each row has its own set of rows

**Idea.** "Group by" puts each row into one group, and gives one row for each group. A window keeps every row,
and calculates a value for it from the row's own set of rows.

**Structure.** Without the words of the topic: there is a list of things, and a rule that says which things
belong to which thing. This is a relation of the list with itself. Objects: the rows, and for each row its set.
Operation: a function takes one set and gives one value. The same: the rows themselves, their number and their
order. With a group, the sets do not overlap, and all members of a set have the same set. So equal sets can
melt. With an order, the sets grow and overlap, and one row is in many sets.

The order of the rows and the form of the lines: "same pilot" gives blocks with gaps, "up to its day" gives a
staircase with one step for each day, "up to its row" gives a triangle, "two rows" gives a band. The rank has a
set too: all rows with a better value. Their number plus one is the rank.

**Usual errors.**

- A running total "suddenly jumps by multiple rows at once", without an error message
  ([Rozhnev](https://dev.to/rozhnev/why-sum-over-order-by-sometimes-feels-wrong-a-practical-guide-to-sql-window-frames-1iga),
  practice, whole text). The reason: with an order and no frame, rows with equal order values share one set.
- A person adds an order to get a fixed order of the result, and the values change
  ([MySQL manual](https://dev.mysql.com/doc/refman/8.4/en/window-functions-frames.html?ff=nopfpls), practice, whole
  text: "may change the results").
- "The last value" of an ordered window is not the last value of the partition. The default set ends at the
  last row with the same order value. This is often the row itself
  ([cheat sheet](https://learnsql.com/blog/sql-window-functions-cheat-sheet/Window_Functions_Cheat_Sheet.pdf),
  practice, text without the pictures).
- "Group by" is hard already: 286 students with 52,093 queries "struggle the most" with "group by" and with
  correlated subqueries
  ([Poulsen and others 2020](https://www.academia.edu/87506060/Insights_from_Student_Solutions_to_SQL_Homework_Problems),
  measured, read in part). It says nothing about windows.
- Three functions for a rank are easy to mix. A rank has equal places and a gap after them. "Better rows
  plus one" is `rank`, and not `dense_rank` or `row_number`. The table of the scene has its equal places at the
  end, so no gap follows, and `dense_rank` gives the same values here. The scene does not say more.

**Candidates.**

- Before the search: a frame around rows that goes down the table, and each stop writes one value: `frame.svg`.
  Tutorials show it ([Medium](https://medium.com/learning-sql/sql-window-function-visualized-fff1927f00f2),
  practice, captions only: "moving sum with window size 2"). Passes for the question "which rows count for this
  row now". Fails for a set with a gap, and nobody sees two sets at one time.
- A line of rows for each row: `own-line.svg`. Passes.
  - The set of a row is one visible thing, and the value stands at its end.
  - All sets are there together. So a person sees that they are equal, that they overlap, or that they grow.
  - "Group by" is a motion on the same picture: equal lines melt. This is the motion of the scene before.
  - The rule is the only thing that changes from one window to the next one.
- A table that gets one new column, with colors for the partitions. A picture from a paper:
  "the current (gray) row can access rows in its frame"
  ([Leis and others 2015](https://www.vldb.org/pvldb/vol8/p1058-leis.pdf), practice, caption only). Passes for
  "all rows stay". One set at a time, as with the frame.
- Curves from each row to the rows of its set. Fails: "up to its day" needs 25 lines for six rows, and the value
  has no place.
- Two tables side by side: the result of "group by" and the result of the window. Passes for the question "how
  many rows come out". It does not show where the values come from.

Attack on the lines:

- With 1,000 rows, the picture has a million places. It is a picture of the meaning, and not of the work. A real
  database does not make each set. It takes the set of the row before, and adds and takes away rows
  ([DuckDB](https://duckdb.org/2021/10/13/windowing), practice, whole text without the pictures: a running total
  that starts again for each row does the same additions many times).
- A person can read a line as a new table. So the cells have the color of the flights and stand in the column of
  their flight.
- An empty set: the longest flight has no longer flight. Its line is empty, and its rank is 1. A sum of an empty
  set is null and not 0. The scene shows no sum of an empty set.
- The first row of "two rows" has only one row in its set. The set gets shorter at the start, and no zero is
  added.
- The window sees only the rows that are left after "where", "group by" and "having". The scene has no query
  with a window and one of these, and does not say it.
- "Cube" and "rollup" can put one row into several groups. The sentence "group by puts each row into one group"
  is about the simple "group by".

**Evidence.**

- Calculated: a program makes each set from its rule and adds its hours. SQLite gives the same values for the six
  windows. All numbers are in the table above.
- Practice: "The default frame includes rows from the partition start through the current row, including all
  peers of the current row" (MySQL manual). Peers are the rows with equal order values.
- Practice: at the start of a partition the set is shorter: "there are only two values added together" where the
  rows inside have three (DuckDB).
- Practice: the difference to "group by" is the first thing that tutorials name: the group "combines then hides
  the individual rows" ([Toptal](https://www.toptal.com/developers/sql/intro-to-sql-windows-functions), read in
  part).
- Practice: a tool that shows the steps of a query does not name window functions
  ([Lau and others 2023](https://par.nsf.gov/servlets/purl/10485876), whole text).
- No source that was opened says that it draws all sets of a window at one time. The pictures themselves were not
  seen, only their captions. So the recommended picture counts as new.
- The set of the rank is not the frame of the window in SQL. `rank()` does not use the frame. The default frame
  has the row itself and all rows with equal hours, too. "All longer flights" is only a correct way to say what
  the rank is.

**Check.** A second reader, a program, calculated all numbers again with a database program. They were right. It
found six sentences that were wrong or too strong, and they are corrected above. It could not open the web
pages, so the quotes were read only one time.

**Recommendation.** The scene says "window" for what this file calls the set of a row. The lines. First, the
first flight gets its line: all flights of its pilot, and their sum. Then each flight gets one. Then "group
by": the equal lines melt, and the code and the day have no place any more. Back to the window. Then the
running total: the sets are now all flights up to the day. The scene asks for the total beside the first
flight, and the answer is 7 and not 3, because two flights have the same day. Then row by row, and two rows.
At the end, the rank: the set is all longer flights. The longest flight comes first, with an empty line and
rank 1. The person takes another rule, and clicks a row to see its set in the table.
