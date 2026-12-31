---
section: Advanced Topics in Types and Programming Languages, section 5.3 (pages 188 to 192)
scenes: [same-value-graph]
date: 2026-12-31
---

# Symbolic run: another order, the same values: how to draw it

**Question.** How can a compiler check a new order of the code for all numbers?
**Answer.** It runs both orders with names in place of numbers. Then each register holds an expression. If both
orders end with the same expressions, they end with the same numbers, for all numbers at the start.

This is one small idea, so one maker did the three parts of the research, with one limit for all of them.
Programs opened the pages and gave quotes. The conditions of the idea come from notes that another reader made
with the book. Later, another reader compared the sentences of the scene with the
pages 189 to 192, and found no error. Page 188 is not compared yet.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. What a register holds has no order any more | Two orders of the same lines, side by side, each with the graph of its values. A column is one register. Two orders are equal if the two graphs fit on each other | That equal expressions give equal numbers: a proof, and a calculation for all orders of the example. That the graph teaches better than text: argument | Chosen: the two graphs. The owner left the choice to the recommendation, and can still change it |

**No study was found that tests a picture of a symbolic run with learners.** What was measured is near to it: how
learners decide if two pieces of code do the same, and what they get wrong about `=`.

What the research changed:

- The first plan was one graph for both orders, with two sets of register names. It is the best end picture. But
  while the two orders are different, it has up to 12 values, and lines that cross. The comparison is the idea, so
  the scene has two graphs, and one motion puts one of them on the other.
- New is a wrong order that a test with numbers does not find. Without it, a person can ask: why not simply run it?
- New is the last limit: another graph with equal values. All three papers about such checks name these false
  alarms. Without this step, "the graphs are not the same" sounds like "the code is wrong".

### Example data

The code is our own. It has five lines and three registers.

| Line | Code | Reads | Writes |
| --- | --- | --- | --- |
| 1 | `r1 = r1 + r2` | r1, r2 | r1 |
| 2 | `r1 = r1 + 4` | r1 | r1 |
| 3 | `r3 = r3 × 2` | r3 | r3 |
| 4 | `r2 = r2 − r3` | r2, r3 | r2 |
| 5 | `r1 = r1 × r2` | r1, r2 | r1 |

| Order | Its result | What it is for |
| --- | --- | --- |
| 1, 2, 4, 3, 5 | Other values in r1 and r2 | A test with 1, 9 and 0 does not find it, because 0 × 2 is 0. With 1, 9 and 2, r1 is 70 in the first order and 98 in the new one |
| 3, 1, 4, 2, 5 | The same graph | The question to the person |
| 2, 1, 3, 4, 5 | Another graph with equal values | `a + 4 + b` and `a + b + 4` |

Of the 120 orders, 5 give the same graph, 3 give another graph with equal values, and 112 give other values.

## Idea 1: What a register holds has no order any more

**Idea.** Run the code with names in place of numbers. Then each register holds an expression: what was calculated
from what. The order of the lines is not in it. So two orders with the same expressions give the same numbers.

**Structure.** Without the words of the topic: a list of steps that change a few named places. Each step makes a new
thing from things that are there. The history of each thing is a graph without rings. Two lists are equal if the last
thing in each place has the same history. Objects: the steps, the places, the things. Operations: change the places of
two steps, make all things again, put one graph on the other. The same: a thing knows only what it was made from, not
when. This is the same as the partial order of the steps in a recipe, with one difference: here, the check does not
ask which steps can change places. It only looks at the end.

**Usual errors.**

- `r1 = r1 + r2` is read as an equation, or from left to right. In a study with pupils this was the most common wrong
  idea (below). So the picture makes a new value for each line, and the old one stays.
- "It worked in a test, so it is right." The first wrong order of the example passes a test.
- "Two lines can always change places if they are different registers." Lines 3 and 4 write different registers, but
  line 4 reads what line 3 writes.
- "The graphs are not the same, so the values are not the same." The other direction is true, this one is not.
- A register is one thing in the picture. It is not: it is a name that goes from value to value.

**Candidates.**

- Before the search: one graph for both orders. Each order puts its names of the registers on it. This is
  `one-graph-two-labels.svg`. Passes for the question "are they equal". For all 120 orders it needs 8 to 12 values,
  and in the example with the wrong order its lines cross. A person cannot see which line of which order made a value,
  because one value has two makers.
- Two graphs side by side, each next to its lines: `two-graphs.svg`. Passes.
  - The operation of the idea is an operation of the picture: a line goes up, the run starts again, and the graph is
    the same or not.
  - A register has a column, and a value stands one row below the values that it reads. So equal graphs have equal
    places. Then a person compares only the signs and the wires, box by box.
  - No two wires cross, for all 120 orders. Each place has only one value.
  - A swap of two lines that do not need each other changes the list and nothing in the graph. This is the idea.
- The expressions as text: `(a + b + 4) × (b − c × 2)`. Passes for the question "what is in r1". It is what the check
  compares. But a value that is used two times is written two times, and long lines are hard to compare. The scene has
  it one time, below the graph.
- A table of what each register has after each line, with numbers. Fails for the question of all numbers: it has the
  order in it, so two equal orders have two different tables.
- A lane for each register, with the lines as marks from left to right. Fails: the time stays in the picture. It shows
  which lines touch each other, so it is good for the question which lines can change places. That is another check.

Attack on the two graphs:

- The columns are possible because each line writes one register and reads at most two. With writes to memory, a value
  has no column. The scene says that it is only for straight code, and that nothing is written to memory.
- The example has only one subtraction, and no division. With a division, equal expressions do not mean equal
  behavior: a new order can stop at an error earlier. The source below says this, too. The scene says "no line that can fail".
- The numbers of a real machine have an end: a sum can be too large. The expressions are the same, so this changes
  nothing for the same graph. But `a + 4 + b` and `a + b + 4` can be different if a machine stops at a sum that is too
  large, or rounds. The scene calculates with whole numbers without an end.
- "Same place" can suggest that the place is what the check compares. This is false: 46 of the 120 orders have all
  values in the same places as the first order, and 41 of these have another graph. The check compares the sign and
  the wires. So the copy that goes to the first graph has its signs, its wires and its names, and the scene says so.
- 5 of 120 orders give the same graph. The numbers are true only for this code.

**Evidence.**

- Equal graphs are enough. A check for a compiler works in this way: "If they are syntactically equivalent, the
  validator returns true"
  ([Tristan, Govereau and Morrisett](https://dash.harvard.edu/bitstream/1/4762396/1/pldi84-tristan.pdf), read in
  part). For a new order of lines, "it suffices to compare symbolic expressions by structure"
  ([Tristan and Leroy](https://salsa.lezzo.org/bparodi/UniTO/raw/branch/master/tesi/referenze/validation-scheduling.pdf),
  read in part). The same paper says that equal expressions do not find a new error at run time, such as a division by
  zero.
- Different graphs are not enough for "wrong". The first paper calls each such alarm of its own check a false one, and
  its check accepts 80% of the changed functions. Another check had a "false alarm in about 10% of the compiled
  functions" for some changes
  ([Necula](https://www.cse.iitd.ac.in/~sbansal/csl862-soft/readings/translation_validation.pdf), read in part).
- The order goes away: a run with names abstracts from "a permutation of independent instructions" (Necula, as above).
- Practice draws the graph of one block of code. In [these slides](https://suif.stanford.edu/~courses/cs243/lectures/L7.pdf)
  (whole text), a point is an operation, and a line says that one operation needs the result of another.
  In [this course](https://ebooks.inflibnet.ac.in/csp10/chapter/dag-construction-reordering-and-labeling) (whole
  text), each point also has a list of names, and a new order of the code comes out of the graph. No page was found
  that draws two orders with two graphs that fit on each other.
- The name is not the value: "keeping track of values separately from memory locations (variable names)", and "we get
  in trouble when a name is reused"
  ([slides about value numbering](https://courses.cs.washington.edu/courses/csep501/23au/lectures/S-valuenumbering.pdf),
  practice, whole text).
- Learners and `=`: "'Primitive assignment works in opposite direction' was the number one misconception, held by 56%
  of the participants". They were 64 pupils of 12 to 14 years
  ([thesis](https://repository.tudelft.nl/file/File_5a5bc37c-43ae-4a1a-b6bb-48c552e0bcfe), measured, read in part).
  They were children at the start, so it is indirect here.
- Learners and equal code: of 151 students, "73.5% of students were able to identify correctly the four options". Most
  errors came with parts that had changed places. The authors warn that one example "is no guarantee that this should
  be the case also with other input instances"
  ([Izu and Mirolo](https://air.uniud.it/retrieve/handle/11390/1188015/553047/izu_mirolo_20_preprint.pdf), measured,
  whole text). There was no picture in this test.
- Pictures of what data comes from what: a small study with 26 people had one picture that helped most and one that
  "harms comprehension"
  ([Dearman and others](https://www.dgp.toronto.edu/~dearman/papers/2005-ControlFlow-IWPC.pdf), measured, whole text).
  So the form of such a graph matters. It had other data, so it is indirect.
- Two cases side by side are better for learning than one after the other: this is in the learning rules.
- Calculated for all 120 orders: 5 same graphs, 3 other graphs with equal values, 112 with other values. In 60 of
  these, r1 and r2 are wrong, and in 52 only r1. With 1, 9 and 0 at the start, 40 orders pass the test, and 32 of them
  are wrong. With 1, 9 and 2, exactly the 8 right orders pass. A test of the scene calculates the first sentence again,
  with a second run that reads the lines as text.

**Check.** A second reader, a program, calculated all numbers again with its own code. As a new reader of the scene, it
understood the idea from the pictures. It found three errors. The caption "Now swap lines 1 and 2" did not fit the order
on the screen, and that swap gives other values. The lines that went to the first graph had no signs and no wires, so
they showed only equal places, and this proves nothing. The cream boxes of the names came before their values. It also
missed the reason why the first test finds nothing, the limit to lines that cannot fail, and the safe side of the check: it
never accepts a wrong order. All of this is changed.

**Recommendation.** The two graphs side by side. Coral is the first order, celadon the new one, and cream is only for a
register that ends equal in both orders. First the code runs with numbers. Then lines 3 and 4 change places. The same
test does not see it, another test does. Then names come in place of the numbers, and the graph shows where the two
orders part. The next order is a question to the person: all lines but the last have another place, and the graph is
the same. A copy of the new graph goes to the first one, and there all signs and wires fit. Then the limit: two sums in
another order. At the end, a click moves a line up, and the check answers for each of the 120 orders.
