---
section: Database System Concepts, 7th edition, sections 3.5.3 and 3.8, pages 88 to 89 and 98 to 102, and section 2.6.6, pages 53 to 55
scenes: [one-row-cannot-tell]
date: 2026-12-30
---

# Never: how to draw each idea

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. One row cannot say "never" | One line for each pilot, with all flights of this pilot. First the filter goes over single rows, then the question goes to the whole line. The pilot without a flight has a place with the words "no flight" | The error: measured. That the picture helps: argument | **Open: new.** Chosen by the maker of the scene, not by the owner |
| 2. Find who did, and keep the others | The same lines. The rows that prove "did" get the light, their pilots go away, and the others stay in the light | Argument from the structure, with an indirect, measured result about marks | **Open: new.** Chosen by the maker of the scene, not by the owner |

**No study was found that tests a picture of the rows for "never" with learners.** The pictures
that were tested show the query, and not the rows. All results about pictures below are indirect.

What the research changed:

- An earlier file of this project
  ([relational algebra, idea 6](../relational-algebra-2.6/README.md)) recommended two results
  beside each other: the names of the filter and the right names. That shows that the filter is
  wrong. It does not show why. So the flights now go to the line of their pilot.
- The pilot without a flight had only an empty line. People do not see well what a picture
  leaves out, so the place now says "no flight".
- The wrong answer and the right answer both have three names. A number of rows would hide the
  error. So the scene shows the names.

### Example data

The data is our own: the pilots and the flights of the join scenes.

| id | name | flights |
| --- | --- | --- |
| 10 | Ada | OS1 on Monday, OS2 on Friday |
| 20 | Bo | LM7 on Monday |
| 30 | Chen | no flight |
| 40 | Dara | OS1 on Friday |
| 50 | Eli | KV3 on Tuesday, KV4 on Friday |

| Question | Names |
| --- | --- |
| Which pilots never flew OS1? | Bo, Chen, Eli |
| The filter: which pilots have a flight that is not OS1? | Ada, Bo, Eli |

The data needs a pilot like Ada, with OS1 and another code, and a pilot like Chen, without a
flight. Without the two, the filter gives the right names, and the error does not show. This
happens easily. If each pilot has at least one flight, the filter gives the right names in 47 of
the 63 parts of this data (calculated).

## Idea 1: One row cannot say "never"

**Idea.** A plain filter sees one row at a time. One row can prove that a pilot flew OS1. No row can
prove that a pilot never did, because this is a fact about all rows of the pilot.

**Structure.** Objects: pilots, and the rows of each pilot, which can be none. Operations: a test
on one row, and a question to all rows of one pilot. The same: the rows. The test and the question
give different answers for two kinds of pilots: for a pilot with both kinds of rows, and for a
pilot without rows.

**Usual errors.**

- The condition is turned round. 73 students wrote a query for "customers who did not place an
  order on" one day. 15 of them were right (20.55%). For "customers who placed an order on" a day,
  38 were right (52.05%). The text says that the most common errors come from a join with "not"
  in its condition ([Harvey and others](https://core.ac.uk/download/268106001.pdf), measured,
  part). About 58% of all answers have the label "negation" there. No picture was tested.
- A result on the other side: three exercises with the concept "does not exist" had 76%, 78% and
  82% right answers at the end (744 students,
  [Taipalus](https://jyx.jyu.fi/bitstream/handle/123456789/63057/1/a2persistentfinaldraft.pdf),
  measured, part). The three were among the easier ones of 15 exercises. These students had about
  one week, unlimited tries, and saw the right result while they wrote.
- "All" is written as "at least one". 11 of 13 people who know SQL began this way, often only as a
  first step. After 10 minutes, 4 of the 13 had a right query
  ([Abouzied and others](https://scispace.com/pdf/dataplay-interactive-tweaking-and-example-driven-correction-24rd03z5b3.pdf),
  measured, part, another question).
- A left join is added to save the pilot without a flight, but the filter stays "the code is not
  OS1". The names are still Ada, Bo and Eli (calculated).

The word alone does not explain the error. 768 children in 31 languages understood "none" better
than "some are not" in 29 of the languages, but "all" was easier than both
([Katsos and others](https://pmc.ncbi.nlm.nih.gov/articles/PMC4995931), measured, part, spoken
sentences about five things that were all visible). For questions on tables, an old report found
that "not" together with groups was hard
([Thomas](https://apps.dtic.mil/sti/pdfs/ADA043032.pdf), measured, part, 3 to 7 people for each
question).

**Candidates.**

- Before the search: the names of the filter beside the right names. Passes for the question "is
  the filter right?". It does not show why.
- One line for each pilot, with all own flights beside it. Passes. The filter goes over single
  rows, and then the light is on a whole line. With many flights for each pilot, nobody can see
  that something is missing, so it needs a small example. It suggests that the flights are stored
  with their pilot, which is false ([lines.svg](lines.svg)).
- One list that starts empty and one list that starts full. The rows are read one after the other.
  A row that is not OS1 writes its pilot into the first list. An OS1 row takes its pilot out of the
  second list. Passes, and it shows both ideas with one motion. A list that starts empty can never
  get Chen. But the person must watch two lists at the same time, and it suggests that the order of
  the rows matters.
- A person keeps or drops single flights and tries to get the right names. Passes for the question
  "is there a better filter?". None of the 64 choices gives the right names (calculated), so the
  task has no end.
- A board with four places: has an OS1 flight or not, and has another flight or not. The filter
  takes a column, and "never" takes a row. Passes for the question "for which pilots is the filter
  wrong?". It hides that Eli has two rows, and the person must first learn the board.
- The pilots down, the codes across, with a mark for each flight. Fails: 19 of the 25 places are
  empty, and no table of the database has these places. The work is already done in the picture.

**Evidence.** Calculated, with SQLite and a small script:

- 0 of the 64 ways to keep some of the six flights give the right names, because no flight has the
  id of Chen.
- In the 450 parts of the data that the keys allow, the filter gives the right names in 48. If all
  five pilots are there, it never does.
- One more flight with OS1 never changes the names of the filter. It changes the right names for 3
  of the 5 pilots. One more flight with a new code changes the names of the filter for 2 pilots, and
  the right names for nobody. So the filter does not see the rows that decide.

The last point is also the proof. A filter can only get more rows when the table grows. "Never"
must be able to lose a name when the table grows. So no filter on single rows can be "never"
([lecture](https://courses.cs.duke.edu/spring20/compsci316/Lectures/02-relational-notes.pdf),
argument, with another question).

That the picture helps is an argument. In tables that people made themselves, rows under a common
heading were the most common form: 58% of the tables of groups with 162 people
([study](https://www.academia.edu/105934941/Modeling_as_a_Core_Component_of_Structuring_Data),
measured, part, cars on roads, no question about "none"). People notice too little of what a picture
leaves out. When branches of a tree of causes were missing, the share for "all other problems" went
from .078 to .140, and it should have gone to .468
([Fischhoff and others](https://www.gwern.net/doc/statistics/prediction/1978-fischhoff.pdf), 93
people with the whole tree and 55 with a cut tree, measured, part). That the place of Chen has words
is our own conclusion.

**Recommendation.** One line for each pilot ([lines.svg](lines.svg)). It is the only candidate that
starts from the two plain tables and ends with the thing that the question asks about: all rows of
one pilot. The scene first asks the person for the names, then the filter gives a wrong answer,
and then the lines show the two reasons: Ada and Chen.

## Idea 2: Find who did, and keep the others

**Idea.** "Never" is all pilots without the pilots who did. Each pilot is in exactly one of the two
parts, one time.

**Structure.** Objects: one set, and a part of it. Operation: take the part away. The same: the
pilots. One proof is enough to take a pilot away, and a second proof changes nothing.

**Usual errors.**

- The set that starts the query is not the pilots, but the flights. Then a pilot without a flight
  is lost.
- "Not in" with an empty id among the flights gives no name at all (calculated). This is an idea of
  its own, for a scene about empty values.

**Candidates.**

- Before the search: a line of all pilots, and the pilots who did go away. This is the
  recommendation, on the lines of idea 1.
- Two circles. A popular post says that circles are wrong for joins and right for the set
  operations ([post](https://blog.jooq.org/say-no-to-venn-diagrams-when-explaining-joins/),
  argument). But the drawing does not say what one thing in a circle is. With flights, "all without
  OS1" is 6 - 2 = 4 rows, and this is the wrong filter. With pilots, it is 5 - 2 = 3, and this is
  right. Fails for this idea, because it does not show the step from rows to pilots.
- A line from each OS1 row to its pilot in the other table. Passes. In the join scenes, a row with a
  line stays. Here it would go away, so the same line would have two meanings.
- A dashed box around the part of the query that must not exist. Fails for this scene: it shows the
  query and no rows, so the two errors are not visible. For reading a finished query it was tested:
  42 people were about 20% faster than with SQL
  ([QueryVis](https://arxiv.org/pdf/2004.11375), measured, part), and in another study 50 people
  were right more often, by 21 points
  ([Relational Diagrams](https://arxiv.org/pdf/2401.04758), measured, part).

**Evidence.** Other pages keep the rows without a partner in the same way: a prime sieve crosses out
numbers and asks about the others ([page](https://nrich.maths.org/7520), practice, part), and a
course crosses out the ratings that fail and keeps the people who are left
([page](https://cs145.web.app/Module1-SQL/subqueries-correlated.html), practice, part). A mark that
is missing is hard to see: 8 people found a circle with an extra line fast, and a circle without it
slowly, 4.0 against 19.7 ms for each circle
([Treisman and Souther](https://moodle2.units.it/pluginfile.php/379169/mod_resource/content/0/TreismanSouther1985.pdf),
measured, part, simple forms). With colors, this was not so in the same paper. So it is a weak reason
for the light on the pilots who stay.

**Recommendation.** The same lines ([lines.svg](lines.svg)). The rows that prove "did" get the
light, then their pilots go away and leave an empty place, and the others are the answer. At the
end, a person takes one flight away and sees which answer changes.
