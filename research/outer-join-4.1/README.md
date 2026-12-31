---
section: Database System Concepts, 7th edition, sections 4.1.2 and 4.1.3 (pages 130 to 136), with page 751
scenes: [empty-row-between]
date: 2026-12-31
---

# Outer join: how to draw "the empty row comes in between"

This is one small idea, so one maker did the three parts of the research, with one limit for all of
them. Programs opened the pages and gave quotes. Another reader compared the sentences of the scene
with page 751 of the book. Pages 130 to 136 are not compared yet.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. The empty row comes in between | Three stations, one below the other: on, left, where. Beside them the rows. The condition "day = Mon" is one tile, and it stands in the first station or in the last one | Calculated: all results. That the stations have the structure of the rule: argument, and the documentation of a database says the same order | **Open: the stations or the tree of a plan.** Chosen: the stations. The owner left the choice to the recommendation, and can still change it |

**No study was found that counts this error with learners, and none that tests a picture of it.** The
recommendation is a reason, not a proof.

What the research changed:

- The first picture was the look-up of the join scene, with a condition that moves. But the look-up has
  no place for the moment at which the empty row comes. This moment is the idea. So "left" is a station
  of its own, between the two others.
- The scene must not say "a condition in where makes an inner join". This is true only for a
  condition that is not true for an empty cell. "Day is null" in "where" keeps exactly the empty row.
- A known repair is wrong, or half right: "where day = Mon or day is null" brings back Chen, but not
  Dara and Eli. They have flights on other days. So the scene moves the condition, and does not make
  it longer.

### Example data

The data is our own. It is the data of the join scene.

| id | name | base | flights |
| --- | --- | --- | --- |
| 10 | Ada | Oslo | OS1 on Monday, OS2 on Friday |
| 20 | Bo | Lima | LM7 on Monday |
| 30 | Chen | Lima | no flight |
| 40 | Dara | Oslo | OS1 on Friday |
| 50 | Eli | Kyiv | KV3 on Tuesday, KV4 on Friday |

The query is `pilot left join flies on` the same id. The condition stands in "on" or in "where".

| Condition | In "on" | In "where" |
| --- | --- | --- |
| none | 7 rows: 6 flights and the empty row of Chen | the same |
| day = Mon | 5 rows: Ada OS1, Bo LM7, and an empty row for Chen, Dara and Eli | 2 rows: Ada OS1, Bo LM7 |
| day is null | 5 rows, all empty | 1 row: Chen |
| base = Oslo | 6 rows: the three flights of Ada and Dara, and an empty row for Bo, Chen and Eli | 3 rows: the three flights of Ada and Dara |

## Idea 1: The empty row comes in between

**Idea.** A left join first makes the pairs that pass "on". Then it adds each left row that has no pair,
with empty cells. Then comes "where". So "where" can take such a row away again, and "on" cannot.

**Structure.** Without the words of the topic: three machines stand in a line. The first one lets some
pairs through. The second one looks who is missing, and adds something for each missing one. The third
one lets some of the things through. A test can stand in the first machine or in the third one.
Objects: rows, three stations, one test. Operations: a test takes rows away; the middle station adds
rows; a test goes to another station. The same: after the middle station, each left row is there at
least one time, also if the test before it takes everything away.

**Usual errors.**

- "It does not matter where the condition stands." This is true for an inner join. For a left join it is
  false. A teacher of SQL courses writes that people in his courses often ask about the difference
  ([Eder](https://blog.jooq.org/the-difference-between-sqls-join-on-clause-and-the-where-clause),
  practice). He does not say how many get it wrong. No study was found that counts it.
- Errors with outer joins were rare in one count of errors. But in the tasks about "does not exist",
  most of the 237 students used another way, so the count says little about left joins ([Taipalus and
  others](https://jyx.jyu.fi/bitstream/123456789/59322/1/a1accepted20171221.pdf), measured, read in
  part).
- A study with 21 beginners has no finding about outer joins ([Miedema and
  others](https://scholarlypublications.universiteitleiden.nl/access/item%3A3250273/view), read in
  part).
- "In on, a condition about the pilot takes pilots away." It does not. It only takes their partners
  away (calculated: "base = Oslo" in "on" gives 6 rows with all five pilots).
- "One empty row is one flight." A count of rows after the join gives 1 for Chen, and Chen has no
  flight (see the research about [grouping](../grouping-3.7/README.md)).

**Candidates.**

- Before the search: the look-up from pilot to flight, and the condition moves from "on" to "where".
  Passes for the question "which partner does a pilot get". The moment when the empty row comes has no
  place in it.
- Three stations and one tile: `stages.svg`. Passes.
  - The place of the tile is the only thing that changes between the two queries. A person can move it,
    and this is the same step as in the query.
  - A row does not go out of the picture when "where" refuses it: it gets dark. The rows of a finished
    join have no gap, because a gap looks like an empty row.
  - "Where" gives each row an answer: yes, no or unknown. The empty row gets "unknown". This is the
    picture of the scene about null.
- A tree of a plan, as a database shows it: `tree.svg`. Passes for the question "where does the system
  test". The condition is in the node of the join or in a node over it. But the step "add the missing
  rows" is hidden inside the node of the join. This is the step that the scene is about.
- Two result tables beside each other. Passes for the question "what is different". It does not say why.
  All opened pages do this with tables of text.
- Two circles, and the left one is full. Fails: a circle has ids and not rows, so Ada has one point and
  two rows. And a condition in "on" and one in "where" give the same area.

Attack on the stations:

- They can look like the way in which a system works. The order gives the meaning only. A system can
  use another order if the result is the same (page 751). The scene must say this, or it must not say
  "first the database does".
- "On" stands after "left join" in the text of a query, and here it stands before "left". The words of
  the stations are short and are not a copy of the query. The scene shows the query text only as
  these words.
- "Day is null" in "where" finds the pilots without a flight only because no real flight has an empty
  day. In a real table, the id of the flight is a safer column for this test: it is never empty in a
  pair.
- With an inner join, the middle station adds nothing, and then the two places of the tile give the
  same rows. The scene can say this in one note.
- A right row without a partner gets nothing: a left join looks only for missing left rows. In the
  example, each flight has a pilot.

**Evidence.**

- Practice, for the order: the documentation of a database says that a left join is first an inner join,
  and then "for each row in T1 that does not satisfy the join condition with any row in T2, a joined row
  is added". It says that a restriction in "on" is processed before the join, and one in "where" after
  the join ([PostgreSQL](https://www.postgresql.org/docs/18/queries-table-expressions.html)).
- Practice: two other pages say the same with tables of text. "Filtering in the WHERE clause eliminates
  the unmatched rows, unlike filtering in the ON clause, which retains them"
  ([Baeldung](https://www.baeldung.com/sql/left-outer-join-where-clause)). In the example of a
  developer of PostgreSQL, a condition in "where" drops the row with the empty cell
  ([Momjian](https://www.enterprisedb.com/index.php/blog/outer-joins-and-where-clauses)). No diagram
  was found on the four pages.
- The book, page 751: a selection takes away a row with an empty cell from an outer join, because its
  test is unknown there. If a condition can never be true for the empty cells, an inner join gives the
  same answer. The system can then use another order.
- Calculated with SQLite: 12,000 small random joins, for the rule of "on", the rule of the added rows
  and the test "is null". No difference.
- Calculated with SQLite: all rows of the table above, and the wrong repair.
- Calculated: for each of the 64 parts of the six flights and each of the three conditions, a condition
  in "on" keeps all five pilots.

**Recommendation.** The stations. The question is: each pilot, with the flights on Monday. First the
condition stands in "where": the empty row of Chen comes in, and "where" takes it out again, together
with Dara and Eli. Then the tile goes up to "on", and the scene asks how many pilots the answer has. At
the end, the person moves the tile and chooses another condition.
