---
section: Advanced Topics in Types and Programming Languages, sections 2.1 and 2.3 and sections 6.1 to 6.3 (pages 45 to 46, 55 to 56, 224 to 228)
scenes: [same-end]
date: 2026-12-31
---

# Equal terms: go down to the end: how to draw it

**Question.** How can a type checker decide if two terms are equal?
**Answer.** It calculates both terms until no step is left, and compares the two ends. This is enough if each
calculation stops, and if all orders of the steps come to the same end.

This is one small idea, so one maker did the three parts of the research, with one limit for all of them.
Programs opened the pages and gave quotes. The conditions of the idea come from notes that another reader made
with the book. Later, another reader compared the sentences of the scene with the
pages 45 to 46, 55 to 56 and 224 to 228, and found no error.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. Two terms are equal if they have the same end | Terms in rows, with a line for each step. A step always goes one row down. Two terms are equal if a way leads from one to the other, up and down. The way can fold down to the end of both | That the ends are enough: a theorem, and a calculation for the picture. That this picture teaches better than two calculations as text: argument | Chosen: the rows. The owner left the choice to the recommendation, and can still change it |

**No study was found that tests such a picture with learners.** What was measured is near to it: what pupils think
that `=` says, and how students calculate terms by hand.

What the research changed:

- The first plan was two groups of terms with one lowest point each. It shows the result of the theorem, and not why
  it is one: a group with one lowest point looks like a lucky drawing. So the scene first draws a way with steps up,
  and then folds each peak of it down.
- New is the last part: one more rule, with equal values on both sides, and each group has two ends. Without it, "all
  orders come to the same end" looks like a thing that is always true. The slides about the search for rules below have
  this same rule in their example.
- New is the sentence about types. The first plan said that all type checkers work in this way. A paper below says
  that this does not work well with some types.

### Example data

The terms are our own. Each is a sum of two parts and `x`, an unknown number. One step calculates one product or one
sum of two numbers.

| Group | Its tops | Terms | Its end | With the new rule, also |
| --- | --- | --- | --- | --- |
| first | `2×3 + 2×2 + x`, `1×6 + 2×2 + x` | 7 | `10 + x` | `6 + (4 + x)` |
| second | `2×3 + 1×5 + x` | 5 | `11 + x` | `6 + (5 + x)` |

The new rule: `a + b + x` becomes `a + (b + x)`, for two numbers a and b. With it, the picture has 14 terms.

## Idea 1: Two terms are equal if they have the same end

**Idea.** Two terms are equal if steps lead from one to the other, down and up. To search for such a way is hard,
because the steps up never stop. But if each way down stops, and all ways down from a term come to one end, then two
terms are equal exactly if they have the same end.

**Structure.** Without the words of the topic: points, and arrows that always go down. Two points belong to one group if
a way joins them, in any direction. If each way down is finite, and two arrows from one point always come together
again, each group has exactly one lowest point. So the lowest point is the name of the group. Objects: the terms, the
steps, the groups. Operations: one step down, one step back up, go down to the end, compare two ends. The same: a
step never changes the end. The structure is the same in rivers and their valleys, and in fractions: 2/4 and 3/6 are
equal, because both become 1/2 when nothing more can be divided out.

**Usual errors.**

- `=` is read as "calculate, and the answer comes here", and not as "both sides are the same" (measured, below).
- "Two terms are equal if one becomes the other." `2×3 + 4 + x` never becomes `1×6 + 4 + x`: no way goes only down.
- "The order of the steps changes the result." In the example, all orders come to the same end.
- "All orders always come to the same end." This is a property of the rules, and one more rule can break it.
- "Different ends, so the values are different." This is not true: `10 + x` and `6 + (4 + x)` have the same value for
  each x. The check compares only the form of the ends.
- "The check of each language works like this." In some languages, the type of the two terms also counts.
- "The new rule works on every sum." It is for two numbers a and b. If a or b can be any term, then the example has 22
  terms, and more terms with two ends.

**Candidates.**

- Before the search: two groups with one lowest point each. This is a part of the first candidate below.
- Terms in rows, with a line for each step: `go-down.svg`. Passes.
  - The operations of the idea are operations of the picture: a step is a line down, equal is a way, the check is
    to go down. A person can find a way with the eyes, and see that it goes up.
  - A term is as many rows above the end as it has steps left. So the height has a meaning, and each line goes down by
    exactly one row.
  - The reason of the theorem is a motion: a peak of the way folds down to the term below it. After the last fold, the
    way has only one lowest point.
- Two calculations as text, line after line, with the ends next to each other: `line-after-line.svg`. Passes for the
  question "what does the check do". It is the shortest picture. But it takes the order of the steps for granted, and
  it cannot show what "equal" means before the check.
- A landscape with valleys, where a term is a ball. Fails: a ball takes one way down, and the hills between two valleys
  have a height that means nothing. A term with two possible steps has no picture there.
- The tree of each term, with the part that is calculated next. Fails for this question: it shows one step very well,
  and the group of equal terms not at all.
- One circle around each group, with the terms as points in it. Fails: it shows which terms are equal, and hides how
  somebody can find it.

Attack on the rows:

- Two terms in the same row can look related, because of their height. The height only says how many steps are left. The
  two groups have the same rows, and nothing joins them.
- The picture has only the terms below three tops. The steps up have no end, so it can never be whole. Three short lines
  above each top say this, for one moment.
- In the example, the two ways of a fold always meet again after one step. In general, they can need more steps. The
  theorem below only needs that they meet at some place.
- The second end also comes from a peak: `6 + 4 + x` has two steps, and nothing below them joins them again. So the
  same picture shows why the theorem works, and what breaks it.
- With the new rule, the check says no to terms that are equal. It never says yes to terms that are not: the same end
  always gives a way.
- Fewer than 15 terms are possible because the terms are small. Real terms are too large for this picture.

**Evidence.**

- The theorem: if all orders come together again and each calculation stops, "is decidable" is what follows for the
  equality, and the proof is the check of this scene: "To decide a =R b, just rewrite a and b until you find their
  normal forms" ([slides of a summer school](https://cs.ru.nl/~herman/ISR2024/ISR_slides9.pdf), whole text). In other
  notes: "If x and y are R-normal, then x = y iff R≡xy" ([lecture notes](https://www.ps.uni-saarland.de/courses/sem-ws15/ars.pdf),
  whole text). A normal form is what the scene calls an end.
- One end only: "In a confluent system, if a term has a normal form then it is unique"
  ([slides](https://ocw.mit.edu/courses/6-827-multithreaded-parallelism-languages-and-compilers-fall-2002/195639c5099584e2ff165576f18829e9_L23ConfluencePrint.pdf),
  whole text).
- The picture: systems of steps "can be seen as directed graphs, a view providing for strong intuitions and graphical
  proof sketches" (the lecture notes above). This is the opinion of a teacher, not a test.
- A new rule can break it, and the rule of the example is a known one:
  [these slides](https://www.doc.ic.ac.uk/~kb/MACTHINGS/SLIDES/2013Notes/16LKB4up13.pdf) (whole text) start with three
  rules, one of them `(x+y)+z => x+(y+z)`, for which not all orders come together. The repair is to add rules.
- The limit: "Most studies of definitional equality are based on a confluent, strongly-normalizing notion of reduction."
  The authors look at this way and at one more, and write: "Neither approach appears to scale well to richer languages
  with unit types or subtyping." A unit type is a type with only one value: "if x and y are two variables of unit type,
  they are definitionally equal, but structurally distinct." So they give "a new, type-directed equivalence algorithm"
  ([Harper and Pfenning](https://arxiv.org/pdf/cs/0110028), read in part). This is the example of the scene.
- A check can also stop earlier than the end, if it sees a difference. A small language for teaching "uses an
  alternative approach based on weak-head-normalization"
  ([pi-forall](https://ar5iv.labs.arxiv.org/html/2207.02129), read in part).
- Another field: two texts can have the same letters and other bytes. "If strings are transformed into their normalized
  forms, then canonical-equivalent ones will also have precisely the same binary representation"
  ([Unicode](https://www.unicode.org/faq/normalization.html), whole text). It is the same check: go to the end, and
  compare.
- Learners and `=`: of 177 pupils in grades 6 to 8, 32%, 43% and 31% said that it means "the same". The authors:
  "relatively few middle school students hold a relational view of the equal sign"
  ([Knuth and others](https://alibali.psych.wisc.edu/wp-content/uploads/sites/371/2018/02/KnuthStephensMcNeilAlibali2006.pdf),
  measured, whole text). They were children, so it is indirect here. It is the reason for the second step of the scene:
  first what equal means, then how to check it.
- Learners who calculate terms by hand: 73 of 125 pieces of homework (58%) had one of five problems with the steps
  ([LambdaLab](https://www.cs.cornell.edu/~asampson/media/papers/lambdalab-splashe2018-preprint.pdf), measured, whole
  text). The authors made a tool that shows each step. They have no test of it with a second group. So the terms of the
  scene are sums and products, which need no new rule to read.
- Calculated: all orders of all 12 terms, with and without the new rule. A test of the scene calculates them again, with
  a second set of rules that changes texts and knows no trees. It also takes random numbers in place of the four factors.

**Check.** A second reader, a program, calculated all terms, steps and ends again with its own code. As a new reader
of the scene, it understood the idea from the pictures. It found one wrong text and one word with two meanings. The
rule stood there as "a + b + x becomes a + (b + x)", without "for any two numbers", and then the picture misses 8
terms. "Two ends" meant "not equal" in one step, and "equal, but the check says no" in another one. It also missed
what a box is, what the check does, a reason for the fold, the direction of the error with the new rule, and an
example for the limit about types. All of this is changed. Nine changes on purpose in the drawing were not found by
the tests. Now the tests find them.

**Recommendation.** The rows. Coral and celadon are the two terms with their ways, and cream is only for the end that
both have. First one term goes down, in both orders of its steps. Then a second top gives a term beside it, and the
way between the two goes over two peaks. The steps up never stop. Then the peaks fold down, and the end is enough. The
second group is a question to the person: does a way connect these two? Then the new rule gives two ends, and the
check says no to terms that are equal. One sentence names the limit: a type can also make two terms equal. At the end,
the person clicks two of the 12 terms.
