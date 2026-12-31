---
section: Advanced Topics in Types and Programming Languages, section 1.1, pages 4 to 6
scenes: [cross-stop-fork]
date: 2026-12-31
---

# Structural rules: how to draw what a type system lets you do with a name

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. Cross, stop, fork | Names at the left, the places of one result at the right, and a line from each name to each of its uses. A line can cross another one, stop, or fork. Count the functions that stay when one of the three moves is forbidden | Argument from the structure, and a calculation: the lines and the rules allow the same functions. Papers draw it with wires. No test with learners | Not open |

**No study was found that tests a picture of these rules with learners.** The recommendation is a
reason, not proof.

**Question of the scene.** How can a type say that each value is used exactly once?
**Answer.** The type system forbids two of three moves of the line from a name to its uses: the line
must not stop and must not fork.

What the research changed:

- The first plan was a picture of five systems. Now the three moves come first, and the systems are
  settings of three switches. Eight settings are possible, and five of them have a common name.
- The question to the person is about a surprise in the count: with two names and two places, "no
  stop" leaves the same two functions as "no fork". If one name takes both places, the other one has
  none.
- An "if" gets its own step. One course counts the uses on each way through the program, so a name in
  both branches of an if counts one time. Without this step, the picture suggests that two branches are a fork.
- The values are coins. Then a fork and a stop are clearly wrong for a person who knows no types: one
  coin becomes two, or a coin is lost. A cross does no harm to a coin.

### Example data

Our own data. A function gets two coins with the names `a` and `b`, and returns a list with one, two or
three places. The table shows how many functions stay. "Allowed" names the moves that a line may make.

| Allowed | Name | Uses of a name | 1 place | 2 places | 3 places |
| --- | --- | --- | --- | --- | --- |
| cross, stop, fork | ordinary | any number | 2 | 4 | 8 |
| cross, stop | affine | at most one | 2 | 2 | 0 |
| cross, fork | relevant | at least one | 0 | 2 | 6 |
| cross | linear | exactly one | 0 | 2 | 0 |
| nothing | ordered | exactly one, in order | 0 | 1 | 0 |
| stop, fork | no common name | any number, in order | 2 | 3 | 4 |
| stop | no common name | at most one, in order | 2 | 1 | 0 |
| fork | no common name | at least one, in order | 0 | 1 | 2 |

The four functions with two places: `[a, b]` has no move, `[b, a]` has a cross, and `[a, a]` and `[b, b]`
have a fork and a stop.

## Idea 1: cross, stop, fork

**Idea.** Draw a line from each name to each place where the name is used. In ordinary code, lines can
cross, a line can stop, and a line can fork. A substructural type system forbids at least one of these
moves, and so it promises how often, or in which order, a name is used.

**Structure.** Objects: names in an order, places in an order, and for each place one name. So the
picture is a function from places to names. Three things can be true of it: it changes the order (cross),
it leaves out a name (stop), or it takes a name two times (fork). Each one is seen in the lines. The three
rules are independent: each one can be forbidden alone. In one picture, the number of places can link a
stop and a fork. The books write three rules for the list of names: exchange, weakening and
contraction. Each rule is one of the moves.

**Usual errors.**

- "An if with the name in both branches uses it two times." Only one branch runs. A course says that a
  linear variable is used exactly once "on each control flow path"
  ([Harvard course](https://groups.seas.harvard.edu/courses/cs152/2026sp/lectures/sld17-substructural.pdf),
  practice). No study was found that counts this error.
- "Exactly once" and "at most once" are the same. The words are near each other. A text about Rust makes
  the difference with care: a value "must be used at most once", not exactly once
  ([Ferdowsi](https://arxiv.org/pdf/2301.02308), practice). No study was found that counts this error.
- "Used only once" means "used in the order in which it came". A linear system allows a cross. Only the
  ordered one forbids it ([Wikipedia](https://en.wikipedia.org/wiki/Substructural_type_system), practice).
- The places look like time. Then the ordered system looks like a queue. The places are parts of one
  result, so the scene says it.

**Candidates.**

- Before the search: names above, places below, and lines between them. Passes. We turn it by 90 degrees,
  because the scene about generic functions has its inputs at the left and its results at the right.
- A table with the five systems, the three rules and the uses. Passes for the question which system has
  which name. Fails for the question why: a table does not show what a rule does. The scene has it as the
  fourth step, after the moves.
- The three rules as rules of a proof. Fails: a person who does not read such rules sees only letters. It
  also shows the list of names and not the program.
- One number for each name: how often it is used. Passes for stop and fork. Fails for cross: the order is
  not in the number.
- The program as text with arrows from each use to its name. Fails for two branches of an if: they stand
  one after the other in the text, and so they look like two uses.

**Evidence.**

- Calculated: for one to three names and one to three places, we applied the allowed rules again and again
  to the list of names, and compared the result with the lines without the forbidden moves. Both ways give
  the same functions for all eight settings.
- Practice: papers draw a program as wires. The order of two wires changes with a crossing, and two
  crossings are the same as none ([Piedeleu and Zanasi](https://arxiv.org/pdf/2305.08768); we read the first
  third, and a summary of the rest says that a copy is a wire that splits and a value that nobody needs is
  a wire that ends).
- Practice: courses name the systems with a table of rules. One has five rows
  ([Wikipedia](https://en.wikipedia.org/wiki/Substructural_type_system)). Another one has four rows, no
  ordered system, and the name "strict" for "relevant"
  ([Carnegie Mellon course](https://www.cs.cmu.edu/~janh/courses/714/25/lectures/lecture06.pdf)). None of
  the pages that we opened gives a name to the other three settings.
- Measured, indirect: 54 students of 16 to 18 years learned quantum processes with pictures of wires and
  boxes. 82 percent passed the test at the end. We saw no other group in the part that we read, so
  this does not show that wires help more than something else
  ([Dündar-Coecke and others](https://arxiv.org/pdf/2504.01013)).
- Measured, negative for our plan to teach rules alone: 36 people learned Rust. 64 percent of their answers
  said correctly why the compiler refuses a program. Only 31 percent were correct about a use that would go
  wrong, or that there is none ([Crichton and others 2023](https://arxiv.org/pdf/2309.04134); the programs
  were about loans, and these 36 people had no other group). So the scene shows what goes wrong with a coin
  before it says a rule.
- Argument against lines: in wire pictures, the copy and the end are parts of their own, drawn as a point
  where a wire splits or ends. A plain wire does neither. Our lines start at a name, so a fork is only a
  second use of the name. The scene shows it at the name and not in the middle of a line.

The pages were read through a tool that gives a part of the text and a summary. A second reader opened
the seven linked pages again and compared the sentences. Three sentences changed after that.

**Recommendation.** The function with names at the left and places at the right. First one function with a
cross, then three small ones with one move each, then all four functions with two places, and count. After
that, the five systems as settings of the three switches, and the if as two runs side by side. At the end,
a person sets the three switches and the number of places.

**What the scene must not say.** That the places are moments in time. That each type system of a real
language is exactly one of the five: Rust also has loans, and it lets a program copy some values. That a
name with one use has a value with one owner in memory: this is the next idea.
