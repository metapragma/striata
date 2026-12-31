---
section: Advanced Topics in Types and Programming Languages, sections 2.1 and 2.2, pages 45 to 49, and section 2.5, pages 61 to 62
scenes: [one-in-each-column]
date: 2026-12-31
---

# Dependent types: how to draw a type that depends on a value

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. One in each column, or one in all | One column of allowed values for each input. A function has one pick in each column. A pair has one pick in all columns. Below the columns stands the count: times for functions, plus for pairs | Argument from the structure, and the count is a calculation. No test with learners | Not open |

**No study was found that tests a picture of dependent types with learners.** The recommendation is a
reason, not proof.

**Question of the scene.** How can the type of a result depend on the input?
**Answer.** Each input has its own column of allowed values. A function picks one in each column, and
a pair is one value together with the name of its column.

What the research changed:

- The usual first example is a list with its length. Our example is three settings of a program with
  their allowed values. A programmer knows it, and two columns can have the same words, so a person
  sees that "on" for wifi and "on" for sound are not the same pair.
- The scene starts with what goes wrong: one type for all results. Then "size" can be "on".
- An empty column comes into the last step before the person gets the picture. It shows in one moment
  why "for all" and "there is" are different: 1 × 0 × 1 is 0, but 1 + 0 + 1 is 2.
- The names "dependent product" and "dependent sum" stay out. A writer says that they seem made to
  confuse. The signs × and + below the columns say the same without the names.

### Example data

Our own data. All numbers below come from the sizes of the columns.

| Column | Its values |
| --- | --- |
| wifi | on, off |
| size | S, M, L |
| sound | on, off |

- Functions: 2 × 3 × 2 = 12. Pairs: 2 + 3 + 2 = 7.
- With one type of all five words for each setting: 5 × 5 × 5 = 125 functions, and 12 of them are right.
- Statements "4 is even", "5 is even", "6 is even". A proof is a way to write the number as 2 times
  a number: 2 × 2, nothing, 2 × 3. Proofs for all three: 1 × 0 × 1 = 0. Proofs that one of them is
  even: 1 + 0 + 1 = 2.
- Statements "1 + 1 is even", "2 + 2 is even", "3 + 3 is even", and so on without an end. One rule picks
  in each column: the proof for n + n is 2 × n.

## Idea 1: one in each column, or one in all

**Idea.** The type of the result depends on the value of the input. So a function must give, for each
input, a value of the column of this input. A pair of an input and a value has only one value, and it
is from the column of its own input.

**Structure.** Objects: inputs, and for each input its own set of values. Operation 1: pick one value
in each set. Operation 2: pick one input, and one value in its set. The same: a value always belongs
to one input. Two sets can have the same words, but the picks are different.

**Usual errors.**

- "The magic happens during type checking." In a study with 35 answers from students after an Agda
  course, 9 of 99 reported problems were concepts that they did not know, and dependent types were
  one of them. 12 were theory, for example dependent pairs
  ([Juhošová and others 2025](https://azaidman.github.io/publications/juhosovaICPC2025.pdf),
  measured, small, a report of the learners about themselves).
- Four students in interviews wrote programs, but mostly they did not use the dependent types
  ([Backx and others 2026](https://webspace.science.uu.nl/~swier004/publications/2026-tyde.pdf),
  measured, very small).
- "For all" is read as one pick for the whole set at the same time, not one pick for each member.
  Two students in a teaching experiment did this
  ([Vroom 2022](https://par.nsf.gov/servlets/purl/10485533), measured, two persons). For us: the
  picture has one line for each column, so nobody can read one pick for all.
- "A pair is counted with times, as a pair of two normal types." This is our own guess. The question
  of the scene asks for it.

**Candidates.**

- Before the search: columns with allowed values. Marks in each column are a function, and one mark in
  all columns is a pair. Passes.
- Fibers above a line, with a section that goes through them. This is the picture of mathematics
  ([nLab](https://ncatlab.org/nlab/show/Pi-types)). It is the same picture as our columns, but with
  smooth curves. Three small columns are easier to count.
- A tree: first the input, then its values. Passes for the pair, because a pair is one way through the
  tree. Fails for the function: it needs a way in each branch at the same time.
- A table with a type in each row. Passes, but it shows the types as words, and a person cannot count
  or pick.
- Code with a type parameter. A programmer can read `get(name: K): T[K]`. Fails as the only picture:
  it does not show why there are 12 functions and 7 pairs. It stays as a note.
- A list with its length. Fails for the pair of ideas: each length has endless lists, so nobody can
  count, and the function is hard to see.

**Evidence.**

- Calculated: a test of the scene makes all tables from names to words, and counts those that are
  right. It gives 12 and 7, and 125 and 15 for one common type.
- Calculated: a blog post counts the values of types in the same way: plus over the alternatives for
  the pair, and it says that the names with "sum" and "product" confuse
  ([Finch](https://fanf.dreamwidth.org/152716.html)).
- Practice: the page of nLab says that "for all" is the type of dependent functions, and "there is"
  is the dependent pair. The scene uses this in its last step before the end.

The pages were read through a tool that gives a summary with short quotes. The check of the sources
was done by the writer of this file, so it was not independent.

**Recommendation.** Columns with a line from each name to its pick, and the count below. At the right
stand all functions, or all pairs, as small pictures. At the end, a person picks values: with a pick in
each column it is a function, and with only one pick it is a pair.

**What the scene must not say.** That a person can pick by hand if the inputs never end. Then a rule
must pick. Also, that each program without this check fails: the check refuses a function that has no
value for a setting, even if no run asks for it. And not that TypeScript has dependent types: K is a
type. If the program knows the name only while it runs, the result is again one of all five values.
