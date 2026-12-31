---
section: Database System Concepts, 7th edition, section 16.4.1 (pages 767 to 770)
scenes: [best-plan-per-set]
date: 2026-12-31
---

# One best plan for each set of tables: how to draw it

This is one small idea, so one maker did the three parts of the research, with one limit for all of
them. Programs opened the pages and gave quotes. The conditions of the idea come from notes that
another reader made with the book. The sentences of the scene are not compared with the pages yet.
A second reader calculated all numbers again and looked for contradictions, but did not open the sources.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. One best plan for each set | One card for each set of tables, in rows by size. A card has one number: the fewest rows that all its joins can make. Beside the cards is a list with all cuts of one card. A cut adds the numbers of two smaller cards and the rows of the last join. The best order is boxes in boxes | Calculated: all numbers, with all 15 orders as a check. That it teaches better: argument. One remark of other makers speaks against lines between such cards | **Open: the cards with a list of cuts, or all orders with their equal parts.** Chosen: the cards. The owner left the choice to the recommendation, and can still change it |

**No study was found in which learners search for a join order.** The recommendation is a reason, not a
proof.

What the research changed:

- The first picture had a line from each card to its two parts. With 11 cards these are 22 lines, and lines to
  single tables pass behind other cards. The authors of a tool for teachers say that such a drawing in another
  tool "often became cluttered". Now the parts of a cut are marked, and the order is shown as boxes in boxes.
- With four tables, the search saves little. There are 15 orders with 3 joins each, and 25 cuts with one join
  each. The gain comes with more tables: with ten, 34,459,425 orders and 28,501 cuts. The scene must say both.
- The best order for speaks, flies and stops is not a part of the best order for four in the example. So the
  reason to keep a card is not that it is good. Only the end shows which cards were needed.
- The scene must answer more than "how does the search run". The hard part is "why is one order for each set
  enough". The answer: the rows of the set are the same, so all later joins cost the same.

### Example data

The data is our own. `speaks`, `flies` and `stops` are the tables of the scene `smaller-middle`. The new table
is `hotels`: a city, and the number of a hotel in it. In the first week it has 2 hotels in Quito, 2 in Rome and
1 in Oslo. No flight stops in Oslo, and Riga has no hotel.

`speaks` and `flies` share the id, `flies` and `stops` the code, and `stops` and `hotels` the city. The other
pairs share no column, so each row meets each row.

The cost of an order is the number of rows that its joins make, with the rows of the answer. So the cost of
one join depends only on the set of the tables, and not on the way to it.

| Set | Rows of the set | Fewest rows for it | Best cut |
| --- | --- | --- | --- |
| speaks flies | 9 | 9 | |
| speaks stops | 18 | 18 | |
| speaks hotels | 30 | 30 | |
| flies stops | 3 | 3 | |
| flies hotels | 30 | 30 | |
| stops hotels | 4 | 4 | |
| speaks flies stops | 5 | 8 | speaks, and flies stops |
| speaks flies hotels | 45 | 54 | speaks flies, and hotels |
| speaks stops hotels | 24 | 28 | speaks, and stops hotels |
| flies stops hotels | 4 | 7 | flies stops, and hotels |
| all four | 4 | 11 | speaks, and flies stops hotels |

| Cut of all four | Rows of the parts, and of the last join |
| --- | --- |
| speaks, and flies stops hotels | 0 + 7 + 4 = 11 |
| speaks flies stops, and hotels | 8 + 0 + 4 = 12 |
| speaks flies, and stops hotels | 9 + 4 + 4 = 17 |
| speaks stops hotels, and flies | 28 + 0 + 4 = 32 |
| speaks hotels, and flies stops | 30 + 3 + 4 = 37 |
| speaks stops, and flies hotels | 18 + 30 + 4 = 52 |
| speaks flies hotels, and stops | 54 + 0 + 4 = 58 |

The person can take two other weeks. The tables have the same names there and other rows. These are all rows of
the three weeks:

| Table | Week 1 | Week 2 | Week 3 |
| --- | --- | --- | --- |
| speaks: languages of each id | 10: Danish, English, Polish. 20: Spanish. 30: Spanish. 50: English | 10: Danish, English, Polish, Spanish. 20: Danish, English. 40: English | 10: Danish. 20: Danish, English, Polish, Spanish. 30: English |
| flies: codes of each id | 10: OS1, OS2. 20: LM7. 40: OS1. 50: KV3, KV4 | 10: OS1. 20: OS1. 30: OS1, LM7. 40: LM7, KV3 | 10: LM7, OS1. 20: OS1 |
| stops: city of each code | OS2: Riga. LM7: Quito. KV4: Rome | LM7: Quito, Riga | LM7: Riga. OS1: Quito, Riga |
| hotels: how many in each city | Quito 2, Rome 2, Oslo 1 | Riga 3 | Riga 2, Quito 2 |

For each set, the next table shows the rows of the set and the fewest rows for it.

| Set | Week 2 | Week 3 |
| --- | --- | --- |
| speaks flies | 8, 8 | 6, 6 |
| speaks stops | 14, 14 | 18, 18 |
| speaks hotels | 21, 21 | 24, 24 |
| flies stops | 4, 4 | 5, 5 |
| flies hotels | 18, 18 | 12, 12 |
| stops hotels | 3, 3 | 6, 6 |
| speaks flies stops | 2, 6 | 11, 16 |
| speaks flies hotels | 24, 32 | 24, 30 |
| speaks stops hotels | 21, 24 | 36, 42 |
| flies stops hotels | 6, 9 | 10, 15 |
| all four | 3, 9 | 22, 34 |

| Week | Best cut of all four | Rows | Always the smallest join next |
| --- | --- | --- | --- |
| 1 | speaks, and flies stops hotels | 11 | 11 |
| 2 | speaks flies stops, and hotels | 9 | 12 |
| 3 | speaks flies, and stops hotels | 34 | 37 |

| Tables | Cards | Cuts | Orders |
| --- | --- | --- | --- |
| 4 | 15 | 25 | 15 |
| 6 | 63 | 301 | 945 |
| 8 | 255 | 3,025 | 135,135 |
| 10 | 1,023 | 28,501 | 34,459,425 |

Here, "speaks with flies" and "flies with speaks" are the same. If left and right are different, four tables
have 120 orders and 50 cuts, and ten tables have 17,643,225,600 orders and 57,002 cuts. The book counts in
this way.

## Idea 1: One best plan for each set

**Idea.** The best plan for a set of tables joins the best plans of two smaller sets. So the search keeps one
plan for each set, and does not try all orders.

**Structure.** Without the words of the topic: things are put together, two groups at a time, until all are in
one group. Each step costs a number that depends only on the new group. Wanted is the cheapest way.
Objects: the groups, their cuts into two groups, the ways. Operations: cut a group into two; add the best
numbers of the two parts and the cost of the last step; keep the smallest sum. The same: the cost of the last
step, for each cut of a group. So a better way inside a part is always a better way for the whole. A group is
in many ways, but it is solved one time.

**Usual errors.**

- "Always make the smallest join next." In the first week this finds the best order too, and a person can
  think that it is enough. In week 2 it makes 12 rows and the best order 9, because the smallest pair, stops
  and hotels, does not lead to the smallest set of three. The example of the first week does not show this
  error, so the other weeks have other rows.
- Students leave out parts that are needed. "Ignoring specific subproblems (and knowing which ones to solve)"
  is one of 15 wrong ideas in a test about dynamic programming with 172 students
  ([Ferland and others](https://arxiv.org/html/2411.14655v1), measured, read in part). How many chose it is not
  clear from the part that was read. The tasks were about other problems, not about tables.
- The search is hard to find without help. In a course with 110 answers before and 79 after, "solving a problem
  with dynamic programming with no hints had the lowest score after the course"
  ([Enström 2013](https://www.csc.kth.se/~emmaen/FIE13.pdf), measured, whole text). These are the students' own
  marks for themselves, and there was no other group.
- "Fewer cards means less work, always." Calculated: with four tables there are more cuts than orders, and only
  the joins of all orders together are more: 45 against 25.

**Candidates.**

- Before the search: one card for each set in rows by size, lines from a card to its parts, and a counter that
  compares the cards with the orders. Passes for the question "which smaller sets does a set use". The lines
  to single tables pass behind other cards.
- The cards with a list of cuts: `cards.svg`. Passes.
  - A set is one object, and it has one number. The one number is the idea: nothing else about the inside of a
    set is kept.
  - In the list, each cut is two small cards and a sum. The last number of each sum is the same, and a person
    can see this. So the parts decide.
  - A single card of three tables shows why the dearer orders go: whatever comes later adds the same number to
    each of them.
- All orders with their equal parts: `orders.svg`. The 15 orders are boxes in boxes, and the box "flies stops"
  is in three of them. Passes for the question "why do some orders share work". It does not show the search,
  and with ten tables nobody can draw it.
- A table with one line for each set: the set, the best cut, the number. One course does this
  ([University of Washington](https://courses.cs.washington.edu/courses/cse444/25wi/lectures/lecture13-optimization-part3.pdf),
  practice). Passes for the question "what is stored". It is the cards without their places, so a person
  cannot see that the parts of a set are always below it.
- A tree of decisions: first choose a table, then the next one. Fails: the same set is at many places in it, and
  this is the point that the idea is about.

Attack on the cards with a list:

- The rows of cards look like floors of the tree in the scenes about indexes. A card here is not a page. Its
  place says only how many tables it has.
- The number of a set is not its number of rows. For three tables they are 8 and 5. Both numbers are needed, so
  the sum must show both: 0 + 3 + 5 = 8.
- The cost is only a number of rows. A real system adds the time to read and to join, and an index join reads
  its inner table directly. The numbers of rows are estimates, because the search runs before the joins. The
  scene must say "here" and "estimate".
- One plan for each set is not always enough. If a plan gives its rows in a useful order, a later join can
  cost less. Then the system keeps one plan for each set and each useful order. The scene must say this.
- Many systems leave out the pairs that share no column. Here they are in, because each cut is tried.

**Evidence.**

- Calculated: a program joins the rows of the example and makes all 15 orders. For the three weeks,
  the search with cards finds the same smallest number. The tests of the scene do this again for many random
  tables. The proof is the structure: the last step costs the same
  for each cut, so the smallest sum has the smallest parts.
- Calculated: the numbers of cards, cuts and orders. The paper below has the same 28,501 cuts for ten tables.
- Practice: the sets come in an order in which "for every subset, all its subsets are generated before the
  subset itself" ([Moerkotte and Neumann 2006](https://www.vldb.org/conf/2006/p930-moerkotte.pdf), read in part).
- Practice: a system builds the best plan of a set "from the best plans of two smaller, disjoint subsets", and
  names "more than 17.6 billion join trees" for ten tables
  ([ClickHouse 2026](https://clickhouse.com/blog/the-new-cost-based-join-optimizer-with-reordering-support-for-non-inner-joins),
  whole text without the pictures).
- Practice, the reason: "every subtree S of T must be an optimal join tree for the relations contained in it"
  ([TU Munich](https://db.in.tum.de/teaching/ss14/queryopt/chapter3.pdf?lang=de), read in part). The same course
  seems to draw the sets as points in rows. The picture itself was not seen.
- Practice, the exception: "For each subset of relations, compute multiple optimal plans, one for each
  interesting order" (University of Washington, whole text without the pictures).
- Against the lines: the authors of a tool for dynamic programming say that in another tool the graph of the
  parts "often became cluttered". They show a table instead. Of 162 students, 24 answered their questions, and
  19 of them found it useful ([Lee and others 2025](https://arxiv.org/html/2411.07705v1), measured, whole text).
  The authors say that their numbers prove nothing.
- Against too much hope: with an animation of a table that fills, 15 of 21 students made the right design, and 11
  of 21 gave the right answer in the exam
  ([Ballard and Parsons 2021](https://par.nsf.gov/servlets/purl/10318137), measured, whole text). There was no
  other group.

**Recommendation.** The cards with a list of cuts. First one order of the four tables, and the rows that its
joins make. Then the six pairs. Then one card of three tables with its three cuts, and a question: the hotels
come later, can a dearer order still win? It cannot, because all three give the same 5 rows. Then the other
cards, and the card of all four with its seven cuts. The best order opens as boxes in boxes. Then the honest
count: little saved with four tables, and very much with ten. At the end, the person takes another week,
looks into each card, and compares the best order with the short way.
