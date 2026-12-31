---
section: Advanced Topics in Types and Programming Languages, sections 10.1, 10.2 and 10.4 (pages 402, 405 to 406, 413 to 415, 421 to 422, 429 to 430)
scenes: [one-template]
date: 2026-12-31
---

# Principal type: one type with holes for all types that fit: how to draw it

**Question.** How can a compiler answer with one type, if many types fit?
**Answer.** It answers with a type with holes. The types that fit are the types that fill the holes. Two demands
together leave the types of one type with holes again, or no type.

This is one small idea, so one maker did the three parts of the research, with one limit for all of them.
Programs opened the pages and gave quotes. The conditions of the idea come from notes that another reader made
with the book. The sentences of the scene are not compared with the pages yet.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. One type with holes covers all types that fit | A table of tiles. Each tile is one function type with two halves: what goes in, and what comes out. A line of the code leaves a column, a row or the diagonal bright. Beside it is one large tile with holes | That the set and the type with holes always agree: a theorem for the core of the language ML, and a calculation for the picture. That this picture teaches better: argument | Chosen: the tiles. The owner left the choice to the recommendation, and can still change it |

**No study was found that tests a picture of a principal type with learners.** One study compared colored pictures
of types with text. The difference was small.

What the research changed:

- The first plan was only the type with letters, as text, and the list of its examples. A text cannot show that
  *no* other type fits, and it cannot show a set that has no such type.
- New is the mix of two types that no type with holes covers alone. Without it, "one type for all answers" looks
  like a rule that must be true. It is a property of this kind of type.
- Machine learning has the same structure: a guess with "any value" for some properties covers a set of examples,
  and an "or" of two values has no such guess. So the picture needs a table of all examples, and not only the guess.

### Example data

The data is our own: a function `f` with one input `x`. Its code has some of three lines.

| Line | What it asks for | Tiles that fit | Type with holes |
| --- | --- | --- | --- |
| none | nothing | all 16 | X in, Y out |
| `x + 1` | the input is int | the column int: 4 | int in, Y out |
| `return true` | the result is bool | the row bool: 4 | X in, bool out |
| `return x` | the result is the input | the diagonal: 4 | X in, X out |
| `x + 1`, `return true` | both | 1 | int in, bool out |
| `x + 1`, `return x` | both | 1 | int in, int out |
| `return true`, `return x` | both | 1 | bool in, bool out |
| all three | the result is int and bool | none | none |

The first types are int, bool, text and date, in the same order for the input and for the result. So the diagonal
has the types with two equal halves. The table goes on without end: there are lists, and functions too.

The mix that no type with holes covers alone: int in and bool out, and bool in and int out.

## Idea 1: One type with holes covers all types that fit

**Idea.** A type with holes stands for all types that fill its holes. Two demands together leave the types of one
type with holes again, or no type. So a compiler needs only one type for its answer.

**Structure.** Without the words of the topic: a set of pairs, and a small family of its subsets: all pairs, a
column, a row, the diagonal, one pair. The family is closed: what two of its sets share is in the family again, or
it is empty. Each set of the family has a short name, the pair with holes. Objects: the pairs, the sets, the short
names. Operations: take what two sets share; fill a hole; make two holes one. The same: the short name always says
exactly which pairs are left. The family is not closed for "or": two pairs together have no name.

**Usual errors.**

- "X" in two places can be two different types. It cannot: a hole has one type at each of its places. No study was
  found that counts this error for types. The earlier file about unification has an indirect source for letters in
  algebra.
- "X" means that the compiler does not know the type. But with `return x`, it knows all that can be known.
- The compiler tries one type after the other. Tiles that get quiet can suggest this. The large tile shows what the
  compiler has: one type, and each line fills a hole of it.
- Two examples are enough to say the type. From int in, int out alone, nobody can say if the result is always int.

**Candidates.**

- Before the search: the type as text, `X -> Y`, and below it a list of types that fit. Passes for "what does a
  hole mean". It does not show which types are out, and nobody sees that two demands share a set.
- A table of tiles, and one large tile with holes: `dominoes.svg`. Passes.
  - The set that the question asks about is visible as one thing: the bright tiles.
  - A demand is an operation on the table: it makes tiles quiet. Two demands are both operations, in any order.
  - The three forms are clear at once: a column, a row, the diagonal.
  - The mix is visible, and also that no column, no row and no diagonal has only these two tiles.
- The types with holes as points, with a line from each one to its special cases: `order-of-templates.svg`. Passes
  for "which type with holes comes out of two others". It has no single types, so the mix has no place in it.
- Two regions that share a part, as in a Venn diagram. Fails: the regions have no names, so the picture shows that
  two sets share something, but not that this shared part has a type with holes.
- No picture of the set, only one tile with two halves that get their color. Passes for "what does the compiler
  know now", and it is a part of the recommendation: the large tile.

Attack on the table:

- It shows 16 of endlessly many types. The scene says so, and "…" stands at both ends. The question "how many types
  fit" has the option "Endlessly many", so a person must think of the full table.
- It has only one input and one result, so two directions. A function with three parts needs a third direction. The
  rule stays the same, but the table does not show it.
- The diagonal is a line only because both sides have the same order of types. The scene never changes the order.
- The table has no function types as input. There, the ring of the scene `weld-down` can come: a type that is a
  part of itself.
- The mix is an answer in other languages: with overloading, one name can have two types. The note says it. Some
  languages also have a type for "an int or a bool", and there `return true` and `return x` can stand together.
- The scene needs one more rule: `+` takes only ints. In Standard ML, `+` also takes other numbers. The scene says
  "The language is like OCaml. For example, + takes only ints". It does not say "ML", because many people read
  that as machine learning.
- "One type covers all" is a theorem for the core of ML, and not a result of 16 tiles. The scene says "Proved for the
  core of such a language".
- "All" of the scene `all-is-a-place` is like a hole, but the scene does not say it. That scene is about another
  book, so a new person does not know it. Also, "all" is a place with a sum, and a hole that stands two times has
  no partner there.

**Evidence.**

- The theorem: a principal type is "a type such that all other types for this term in this environment are an
  instance of the principal type" ([Wikipedia](https://en.wikipedia.org/wiki/Principal_type), whole text). The
  paper about the language ML: "any other type-scheme for the declaration is a generic instance of it"
  ([Damas and Milner](https://classes.cs.uchicago.edu/archive/2012/spring/22300-1/papers/Damas-Milner.pdf), whole
  text).
- The closed family: "if t is the meet of t1 and t2, then Gnd(t) = Gnd(t1) ∩ Gnd(t2)", and for the other direction
  only "Gnd(t) ⊇ Gnd(t1) ∪ Gnd(t2)"
  ([Subsumption lattice](https://en.wikipedia.org/wiki/Subsumption_lattice), whole text). Gnd(t) is the set of the
  terms without holes that come from t.
- A type with holes as a set is a usual idea in teaching: "we want to think about type schemes as denoting families
  of (or sets of) types" ([course notes](https://homepage.cs.uiowa.edu/~jgmorrs/eecs662s19/notes/day19.pdf),
  practice, whole text). The notes have no picture of the set.
- The same structure in another field: guesses with "?" for any value and "∅" for no value, and the warning that the
  family has no "or": "it cannot include disjunctive target concepts"
  ([slides about machine learning](https://people.engr.tamu.edu/choe/choe/courses/09spring/633/lectures/slide02.pdf),
  practice, whole text).
- Pictures of types against text: with 714 people, 96.88% were right with a colored picture and 94.62% with text.
  No difference in time was found (p = 0.457)
  ([GeckoGraph](https://arxiv.org/html/2405.12699v1), measured, read in part). It drew one type, and not a set, so it
  is indirect here.
- Calculated for the first four types: 26 types with holes make 26 different sets, one with 16 tiles, 9 with 4 tiles
  and 16 with one tile. Each two of these sets share one of the 26 sets, or nothing. The 16 tiles have 65,535 sets
  that are not empty. So only very few sets have such a type, and no pair of tiles has one. A test of the scene
  calculates the first two sentences again.
- No page was found that draws the types that fit as a table with a column, a row and a diagonal. This was a small
  search, so it does not show that none exists.

**Check.** A second reader, a program, calculated all numbers again and opened the page with the measured result. As a
new reader of the scene, it answered all questions from the pictures. It found that the principal type is not "a type
that covers all that fit", because two holes always do this: it is the type for exactly those. It also found that the
scene never named the language, that "another function" had the same name as the first one, and that the large tile said
"for all that fit" over a mix of two tiles. All of this is changed.

**Recommendation.** The table of tiles with the large tile beside it. Coral is what goes in, celadon is what comes
out, and cream is only for the answer: the holes, the edge and the words of the large tile. First one type grows into
a table that goes on without end. With no line, all types fit: two holes. `x + 1` leaves a column, `return true` a
row, both one tile. `return x` leaves the diagonal: one hole in two places. The scene asks how many types fit
`return x` and `x + 1` together. With all three lines, no tile is left, and this is a type error. Then the mix of two tiles:
one type for both needs two holes, and then all others fit, too. At the end, the person chooses the lines and asks for
a type.
