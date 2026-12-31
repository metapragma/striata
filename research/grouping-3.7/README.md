---
section: Database System Concepts, 7th edition, sections 3.7.2 and 3.7.3, pages 92 to 96
scenes: [one-row-per-group]
date: 2026-12-30
---

# Grouping: how to draw each idea

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. One row for each group, one value in each place | The rows of one group come together and the equal ids melt into one id. Then the group is only one row high, and its other cells must share this room. A function makes one value from them | Steps with table rows, and melting is one of them: indirect, measured. The shared room: argument | **Open: the shared room is new.** Chosen by the maker of the scene, not by the owner |
| 2. No row, no group | The same picture. The only flight of one id goes away, and its group and its row of the result go with it | Argument, and an indirect, measured result that people must be told what is missing | **Open: new.** Chosen by the maker of the scene, not by the owner |
| 3. A filter before the groups, and a filter after them | The same six rows two times, with the same number in both filters. The two results stand side by side | Calculated that the example shows the difference. Argument that it is clear | **Open: new.** For a later scene |

**No study was found that compares two pictures of grouping with learners.** Also none was
found about the group without rows, and none about a picture for the two filters. The
recommendations are reasons with indirect evidence, not proof.

What the research changed:

- The first plan was a box that stands ready for each id. A box can be empty, and an empty
  box looks like a row with 0. In the example, 5 boxes stand there, and the result has 4 rows.
- A later plan showed that the other cells do not melt, but not why this is a problem. Now they
  must also fit into one row. This shows the reason: the result has one place, and there are two
  codes.
- The studies do not agree about "grouping is hard". In one course, exercises about grouping
  alone went well, and the hard ones joined it with another idea
  ([thesis, 114 students](https://core.ac.uk/download/231901294.pdf), measured, part). Another
  study says that "group by" and correlated subqueries are the hardest for students
  ([286 students](https://par.nsf.gov/servlets/purl/10277331), measured, part). Its questions
  about "group by" also had a join or a subquery. So the scene has one table and one query.
- The filter after the groups is its own idea, and learners mix it up with the filter before
  them. It gets its own scene, not a last step in this one.

### Example data

The data is our own: the table `flies` of the join scenes, with `hours` of each flight. The
rows stand in the order in which they come in. The rows of one pilot are not together.

| id | code | day | hours |
| --- | --- | --- | --- |
| 10 | OS1 | Mon | 3 |
| 20 | LM7 | Mon | 4 |
| 50 | KV3 | Tue | 6 |
| 10 | OS2 | Fri | 5 |
| 40 | OS1 | Fri | 3 |
| 50 | KV4 | Fri | 3 |

The pilots are 10, 20, 30, 40 and 50. Pilot 30 has no flight.

| Group by | Groups | Sum of hours | Count |
| --- | --- | --- | --- |
| id | 10, 20, 50, 40 | 8, 4, 9, 3 | 2, 1, 2, 1 |
| code | OS1, LM7, KV3, OS2, KV4 | 6, 4, 6, 5, 3 | 2, 1, 1, 1, 1 |
| day | Mon, Tue, Fri | 7, 6, 11 | 2, 1, 3 |

## Idea 1: One row for each group, one value in each place

**Idea.** "Group by" makes one row for each group. A row has one place for each column. So a
column can stand in the result only if the whole group has one value for it: the column of the
group itself, or a function of all its rows.

**Structure.** Objects: rows, a key, and groups. Each row is in exactly one group. Operation:
a function takes the whole group and gives one value. The same: which rows are together, for
each function. Mathematics has a similar rule. A function of a member is a function of its
class only if all members give the same value
([Paulson](https://arxiv.org/pdf/1907.07591), argument, part). The step from there to table
cells is our argument.

**Usual errors.**

- A column in the result that is not in the group, a missing one, or "having" without "group
  by". In all attempts of 237 students, 62.2% of the queries for one grouping exercise and 67.3%
  for the exercise with "having" had an error of this kind. Two exercises that need no "group
  by" had 47.3% and 15.1%
  ([Taipalus and others](https://jyx.jyu.fi/bitstream/123456789/59322/1/a1accepted20171221.pdf),
  measured, part). These are queries, not students.
- The error can stay unseen, because some systems take a value of any row. In one exercise,
  about 59% of 158 students wrote a plain column beside a function, without "group by". SQLite
  gave a table and no error (the same study).
- Most answers are right at the end. In homework with quick feedback and no limit of attempts,
  282 of 283, 264 of 276 and 508 of 535 were right
  ([286 students](https://par.nsf.gov/servlets/purl/10277331), measured, part). These numbers
  count all who tried, not only those who made this error. The same paper says that errors with
  "group by" are among the hardest to overcome.
- The result looks sorted. MySQL sorted the groups for years, and version 8.0 stopped it
  ([MySQL](https://dev.mysql.com/blog-archive/removal-of-implicit-and-explicit-sorting-for-group-by/),
  practice). SQL does not promise an order.

**Candidates.**

- Before the search: a box stands ready for each id, and the rows fall into the boxes. Fails: a
  box can be empty, so the group of pilot 30 seems to exist. A tutorial says something near to
  it in words: one bucket for each value
  ([tutorial](https://dev.to/uttej_i/group-by-explained-by-following-the-rows-30d), practice). It
  explains the rule for the columns with words. The bucket does not show that the result has
  only one place.
- Split, apply, combine: one table, then a small table for each group, then one value for each,
  then the result
  ([handbook](https://nbviewer.org/github/donnemartin/data-science-ipython-notebooks/blob/master/pandas/03.08-Aggregation-and-Grouping.ipynb),
  practice, part). Passes for the question "from which rows does this value come?". The function
  removes the other columns before anybody can ask about them. The handbook itself says that the
  small tables do not have to exist.
- Equal cells melt, and then all cells of the group must share the room of one row. The id has
  one value, so it fits. The two codes are two cells in one place. A function makes one value
  from many. Passes. It has two weak points. In 2 of the 4 groups, there is only one flight, so
  the code looks allowed there: the scene must say that this is luck. And two equal hours must
  not melt: on Friday, the hours are 5, 3 and 3. The sum is 11, but with one melted 3 it would
  be 8. So only the cells of the group column melt.
- Choose the row that speaks for the group: the person clicks a row of the group, and its code
  goes into the result. Another click gives another result. Passes for the question "why is the
  table wrong that the system gave me?". The example has 2 x 1 x 2 x 1 = 4 such tables. It
  shows the damage, but not the rule. It is the second sketch
  ([choose-row.svg](choose-row.svg)).
- The key once, with all its rows beside it: a nested table, or a stem-and-leaf plot. Passes for
  the question "what is in the group?". But the rule for a stem-and-leaf plot is to show an
  empty stem too
  ([course text](https://math.libretexts.org/Courses/Orange_Coast_College/Math_in_Plain_Sight/06:_Statistics/6.03:_Stem-and-Leaf_Plots),
  practice, part, and its own examples do not always do this). A group is never empty.
- Dots that run together into one dot. Passes for the question "what does the average do?". It
  cannot show the rule about the columns, because a dot has no columns.
- A list in which the first row of each id makes a line, and each other row adds to it. Fails
  for the rule: the next code would write over the last one, so the last value seems to win.
- A cross table with sums at the edge, pilots down and days across. Fails: 5 pilots and 3 days
  make 15 places, and only 6 have a flight.

**Evidence.** One test is near to the recommended picture. In steps drawn with table rows, the
rows of a group move together and their equal cells become one cell. 100 online workers were in
two groups of 50. The people with the steps made smaller errors in the number of rows of a group
than the people who saw only the first and the last table. The size of the gain is not reported,
and we do not know how well these people knew SQL ([Khan and others](https://www.vldb.org/pvldb/vol10/p661-khan.pdf),
measured, part). The test compared all steps together with no steps, so it does not say what
the melting alone does. It tested reading, not learning.

One result speaks against too much hope. Animated steps "group, then summarize" were compared
with only the final picture. With dots, 68% against 47% chose the right reason (702 people).
With table cells, there was no gain for the same question: 49% against 51% (560 people). For a
second question, the cells helped a little: 60% against 52%, but this is at the limit of chance
(one-sided p = 0.05) ([Pu and others](https://xiaoyingpu.github.io/files/pu2021datamation.pdf),
measured, part). The people could not stop the animation, and the task was not SQL.

For count and sum, people were as often right without motion as with it. They liked the motion
in steps better (data of 77 people, dots and not tables,
[Kim and others](https://idl.cs.washington.edu/files/2019-AnimatedAggregates-EuroVis.pdf),
measured, part). So we do not expect much from the motion of the functions.

The definition counts the different values of a column in a group, but the picture shows cells. For
the groups by id, both numbers are the same: no two cells of a group are equal outside of the id
(calculated). For the groups by code they are not: OS1 has the hours 3 and 3. This is one value,
and it stays two cells. That a learner sees the rule in the shared room is an argument.

The rule is about each table that is possible, not about the rows of today. The book wants each
column of the result in "group by" or in a function. MySQL also takes a column that the columns in
"group by" decide, for example because they are the key of its table
([MySQL](https://dev.mysql.com/doc/refman/en/group-by-handling.html), practice, part). The
scene has no such column, so it does not speak about this. SQLite takes each column. The value
comes from one row of the group, and usually nobody knows from which one. With exactly one `min`
or `max`, it is a row that has this value
([SQLite](https://www.sqlite.org/lang_select.html), practice, part). So the scene speaks about
the rule, and not about each system.

**Recommendation.** The cells that must share one row ([one-row.svg](one-row.svg)). The place in
the result is a real place in the picture, and the conflict is visible in it. The melted id is
the same object and the same motion as in the scene `write-it-once`. The scene asks two
questions: at the start, how many rows come out, and after the groups, which code can stand in
the row. The groups stay
in the order in which their first row came in, so the result does not look sorted.

## Idea 2: No row, no group

**Idea.** Rows make a group. An id without rows makes no group, so the result does not have it.
It does not have it with a 0.

**Structure.** The groups are the values that the key has in the rows. The list of all pilots
is another table, and "group by" does not read it. A row with 0 needs this other table: an outer
join, and a count of a column from `flies`.

**Usual errors.** A person expects a row with 0. No study was found that counts this. Courses
teach against it, for example with "a group is never empty"
([Washington](https://courses.cs.washington.edu/courses/cse344/24au/lectures/lec05_aggregates.pdf),
practice, part). After the outer join, `count(*)` gives 1 for pilot 30, and `count(code)` gives
0 (calculated with SQLite).

**Candidates.**

- Before the search: an empty box that goes away. Fails: first the box says that the group
  exists.
- The same picture, played for pilot 30: there is no row, so nothing melts and no id appears.
  Fails: nothing happens, so there is nothing to see.
- The same picture, and the only flight of pilot 20 goes away. The id was made of this row, so
  the id goes too, and the result has 3 rows and not 4. Passes.
- A list of all pilots at the left, with a line from each pilot to the group. Pilot 30 has no
  line. Passes for the question "which pilots are not in the result?". It needs a second table,
  and the reader can think that "group by" reads it.

**Evidence.** Indirect. People often do not name what is missing. 100 people described bar
charts of shares. Without a hint, they named the missing part in 31% of the cases when the chart
compared with the whole world, and in 50% when it compared with two or three regions. With a
direct question, it was 88% and 91%. The direct question always came second, on the same charts
([preprint](https://arxiv.org/html/2601.07234v1), measured, part). So the scene shows how the row
goes away, and says that no row has a 0. That an empty group does not exist is a decision of
"group by", and not a law: pandas can show such a row with 0
([pandas](https://pandas.pydata.org/docs/user_guide/groupby.html), practice, part).

**Recommendation.** The only flight of pilot 20 goes away, as one short step of the scene
`one-row-per-group`. In the last step, the person can take away any one row.

## Idea 3: A filter before the groups, and a filter after them

**Idea.** "Where" looks at one row and removes rows before the groups exist. "Having" looks at
one group and removes groups. The same number in both gives two different results.

**Structure.** Two operations on two kinds of objects. A filter on rows can make a group
smaller or remove its last row. A filter on groups leaves each other group as it is. They give
the same result for each table if the test looks only at the key of the group.

**Usual errors.** They are mixed up. 63 students wrote SQL. In the hard tasks, which needed
"having" and no "where", 24% to 38% wrongly added "where", and 27% to 46% left out "having"
([JISE](https://www.jise.org/Volume30/n3/JISEv30n3p178.pdf), measured, part).

**Candidates.**

- Before the search: two filters on the same groups. "Where" takes a row out of a group, and
  "having" takes out a whole group. Fails: the groups are there before "where" works.
- One animation for both filters
  ([SAVI](https://www.academia.edu/4387759/SAVI_A_new_System_for_Advanced_SQL_Visualization),
  practice, part). Fails: it hides the difference.
- Two lanes with the same six rows and the same number. In the first lane, the rows go first and
  then the groups form. In the second lane, the groups form first. Passes. The number must be
  good: for "hours > h" against "sum of hours > h", the results differ for h from 3 to 8, and
  they are equal for the other 7 values from 0 to 12. The number of rows differs only for h from
  5 to 8 (calculated).
- One chain with two gates, one before the groups and one after them. Passes for the question
  "when does this filter work?". Only one result is visible at a time, so the difference must be
  remembered. It also looks as if the machine works in this order. It has no sketch, because it
  passes only for another question.

**Evidence.** Calculated for the example. With h = 5, the first lane gives one row (50 with 6)
and the second lane gives two rows (10 with 8, 50 with 9). A test on the id gives the same result
in both lanes for each of the 32 sets of ids. Use the sum and not the maximum: "the maximum is
more than h" keeps the same groups as "a row has more than h". If the result shows the maximum,
the two results are equal for each h (calculated). That two lanes are clear is an argument.

**Recommendation.** Two lanes with one number ([filter.svg](filter.svg)), as its own scene. The
scene is not planned now.
