---
section: Database System Concepts, 7th edition, section 3.6 (pages 89 to 90)
scenes: [null-unknown]
date: 2026-12-31
---

# Null: how to draw "neither yes nor no"

This is one small idea, so one maker did the three parts of the research, with one limit for all of
them. Programs opened the pages and gave quotes. Another reader compared the sentences of the scene
with the pages of the book.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. Neither yes nor no | Three places in one line: no, unknown, yes. Each row goes to the place of its answer. "Not" changes the two sides, and the middle stays | The errors: one survey asked what people want to get. That the picture has the structure of the rule: calculated. That it teaches better: argument | **Open: the three places or the line with a limit.** Chosen: the three places. The owner left the choice to the recommendation, and can still change it |

**No study was found that tests a picture of null with learners.** The studies count queries and
answers. The recommendation is a reason, not a proof.

What the research changed:

- The first picture had two answers at the sides, and Chen between them, without a name for the
  place between. But "unknown" is a real result of the comparison, and "not" works on it. So the
  middle is a place with a name.
- The last step was planned as a second story: a null in a list, and "not in" gives nobody. In the
  picture it is the same story. One empty cell in the list pulls all rows out of "yes" and into the
  middle. So the scene can ask a person to say this before it happens.
- In the survey, most people wanted another answer for "not in" than SQL gives. So the scene must not
  say "of course". It says what the empty cell does not tell.

### Example data

The data is our own. The pilots and their hours are the ones of the join scene. Only the cell of Chen
is empty here.

| id | name | hours |
| --- | --- | --- |
| 10 | Ada | 5200 |
| 20 | Bo | 3100 |
| 30 | Chen | empty |
| 40 | Dara | 4400 |
| 50 | Eli | 6100 |

| Condition | Yes | No | Unknown |
| --- | --- | --- | --- |
| hours < 5000 | Bo, Dara | Ada, Eli | Chen |
| not hours < 5000 | Ada, Eli | Bo, Dara | Chen |
| hours is null | Chen | Ada, Bo, Dara, Eli | nobody |
| id not in (10, 40) | Bo, Chen, Eli | Ada, Dara | nobody |
| id not in (10, 40, empty) | nobody | Ada, Dara | Bo, Chen, Eli |

The list has the pilots of the flight OS1. The empty cell is one more flight OS1 without a pilot.

## Idea 1: Neither yes nor no

**Idea.** A comparison with an empty cell gives neither yes nor no. An answer takes only the rows
with a yes. So the row is missing in an answer and also in the opposite answer.

**Structure.** Without the words of the topic: things get one of three marks, and the marks are in a
line. One operation turns the line round, and the mark in the middle stays where it is. A filter
takes one end of the line. Objects: rows, three places. Operations: a test puts each row on a place;
"not" changes the two ends; "and" takes the place that is nearest to "no", "or" takes the place that
is nearest to "yes"; the answer takes the rows at "yes". The same: the rows. No row goes away. Yes,
no and unknown together always have all rows.

**Usual errors.**

- "What is not in the answer is in the opposite answer." In a survey, 175 people started and 94
  answered to the end. About three quarters of the 175 work with databases. For "not equal to a
  constant" with a null in the data, 48.7% (strings) and 43.0% (whole numbers) wanted another answer
  than SQL gives. Around 40% wanted this comparison to be false, and not unknown. For "equal", only
  about 2 to 5% wanted another answer. The parts that were read have no "less than" ([Toussaint and
  others 2022](https://www.vldb.org/pvldb/vol15/p2613-guagliardo.pdf), measured, read in part). The
  people said what they want to get. It was not a test of what SQL does, and the people came from
  blogs, mailing lists and forums.
- "A null in the list of 'not in' changes nothing." Only 15.4% of the answers were the same as in
  SQL. 84.5% wanted more rows. For the same question with "not exists", 78.3% were the same as in
  SQL (the same survey, measured).
- "Null is a value, so I can write hours = null." This condition is unknown for each row, so it
  gives nobody (calculated with SQLite). A list of the errors in SQL has "comparison with NULL" as a
  type of error of its own. It comes from earlier work, and the part that was read gives no number
  for it ([Taipalus and others
  2018](https://jyx.jyu.fi/bitstream/123456789/59322/1/a1accepted20171221.pdf), read in part).

**Candidates.**

- Before the search: a table in the middle and two answers at its sides, "under 5000" and "not under
  5000". Rows go to their side, and Chen stays between. Passes for the question "who is missing". The
  middle has no name, so it looks as if nobody tested Chen.
- Three places in one line: no, unknown, yes. `places.svg`. Passes.
  - The place for the answer does not move. "Not" moves the rows, and each row goes to the other side
    of the middle. A row in the middle has no other side.
  - "Is null" is another test. It never gives unknown, so the middle is empty, and Chen goes to yes.
  - "Not in" asks each item of the list "are you another one?", and takes the worst answer. One empty
    cell in the list is one "unknown" for each row, so no row can get to yes.
- A line with all numbers of hours, and a limit at 5000. `limit.svg`. Passes for the question "why is
  there no answer": Chen has no number, so there is no place on the line. It works only for a
  comparison of numbers. It does not show "not in", "is null" or a comparison of names.
- A table of truth values with three rows and three columns, for "and" and "or". Fails: it shows the
  rule and not the rows. The person must learn it by heart and then use it for each row.
- Two boxes, "yes" and "no", and a null that falls to "no". Fails: this is the usual error. If "not"
  changes the two boxes, Chen comes to "yes". Calculated for all 32 ways to have empty cells here:
  with two boxes, the two answers always have 5 names together. In SQL they have 5 less the empty
  cells.
- Two circles in a rectangle, one for each answer. Chen is outside of both, so the picture shows who
  is missing. Fails for the operation: "not" has nothing to do in it, and nothing says what the outside
  is. With one circle, each point is inside or outside, and there is no third place.

Attack on the three places:

- The places look like a scale from small to large. The names of the places are words, not numbers.
  And the order is a true part of the structure: "and" takes the lowest of the three, "or" the
  highest.
- The middle can look like "not tested yet". So the rows start in the middle, but the word "unknown"
  comes only after the test of all others, and the row of Chen is bright at this moment.
- The picture says "nobody knows". A null can also mean that there is no such value, for example no
  hours because the person is not a pilot. The comparison gives "unknown" in both cases. The scene
  says that the hours "are not recorded", so in the example the word "unknown" is right.
- The scene must not say "a row with a null is always lost". "Hours under 5000, or name is Chen"
  gives Chen, because unknown or yes is yes (calculated with SQLite).
- The opposite must be the exact "not". Another question, such as "hours is null or hours is 5000 or
  more", finds Chen.
- Not each part of SQL takes only the yes. A check rule on a table refuses only the no, so unknown
  passes. The scene speaks only about the answer of a query.

**Evidence.**

- Calculated: the five answers of the example with SQLite, and again with the rule "lowest and
  highest of three places".
- Calculated: for all 32 lists of the five pilots, "id not in" the list with one more empty cell
  gives nobody. "Id in" the list gives the same names with and without the empty cell.
- The book, pages 89 and 90: a comparison with a null is unknown, "not unknown" is unknown, an answer
  takes only the rows with a yes, and "is null" is a test of its own. These pages have no "not in".
  Pages 98 to 100 show "not in", but they do not speak about a null in the list. So the last part of
  the film is calculated by us, from the rules of pages 89 and 90.
- Practice: a page about the logic of three values writes "and" as the smallest value, "or" as the
  largest value, and "not" as a table from −1 to +1, from 0 to 0 and from +1 to −1. It has no picture
  with a line or a mirror ([Wikipedia](https://en.wikipedia.org/wiki/Three-valued_logic)).
- Practice: a page about null in SQL says that the condition acts on "only those rows for which the
  predicate evaluates to True". A check rule succeeds if the result is "either True or Unknown". It
  calls null "the absence of a value" ([Wikipedia](https://en.wikipedia.org/wiki/Null_(SQL))).
- Practice: one page about the three values gives the advice not to allow a null in a list for "not
  in" ([Winand](https://modern-sql.com/concept/three-valued-logic)).
- Practice, from another field: a theory of decisions divides things in three regions, positive,
  boundary and negative, with two limits ([Lang 2019](https://arxiv.org/abs/1903.03205), read in part).
  Things in the middle wait for a later decision. It has no picture in the part that was read.

**Recommendation.** The three places. First the rows get tested one after the other, and Chen gets
stuck in the middle. The answer takes the yes. Then "not" changes the sides, and Chen is still not in
the answer. Then "hours is null" finds Chen. Then the list: a flight without a pilot comes in, the
scene asks how many names the answer has, and all rows leave the yes. At the end, the person makes
cells empty and changes the condition.

## Check

- The scene must not say "a null is never equal to a null". A comparison with "=" is unknown, but
  "distinct", "union", "intersect" and "except" treat two nulls as the same (page 90).
- "Id not in" is also unknown for each row with a null as its own id, if the list is not empty. In the
  example, each pilot has an id.
- All questions of the scene ran in SQLite with the same table. The answers are the same as in the
  tables above.
- A new reader answered four questions about other data right. The reader was a program, not a person.
  So it is not proved that a person learns from it.
