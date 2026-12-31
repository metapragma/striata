---
section: Advanced Topics in Types and Programming Languages, section 10.6, pages 439 to 442, with section 10.4, pages 431 to 433
scenes: [weld-down]
date: 2026-12-31
---

# Unification: how to draw what one equation between two types says

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. Equal parents, equal children | Each type is a small graph with one tile for each unknown type. Equal tiles join into one block. When two functions are in one block, their inputs must join, and their results too | Argument from the structure, and two papers that calculate with the same graph. No test with learners | Not open |

**No study was found that tests a picture of unification with learners.** Two studies tested pictures
of single types, and the pictures helped a little or not at all. The recommendation is a reason, not
proof.

**Question of the scene.** How does a compiler find a type that nobody wrote?
**Answer.** It knows that two types must be equal. Then their inputs must be equal, and their results
too. This goes down until each unknown type is in one block with a known one, or until something does
not fit.

What the research changed:

- The first plan showed two trees, and the unknown types were letters at the leaves. In the papers
  that calculate with it, each unknown is one node, and each use is a line to it. With copies, a
  person must also replace a letter everywhere, and this is a second rule.
- Two studies measured colored pictures of types against text. One found no difference, and the other
  found a small gain for beginners only. So the scene does not try to make a type "easy to see". It
  draws the operation, and the type stays there as text.
- The first example, `(X → Y) → X`, needs lines that cross. The new example says the same thing and
  has no crossing at rest: `(X → Y) → Y` and `(Z → Z) → int`.
- The two failures get no picture of their own. A conflict is a block with two known types. A ring is
  a line from a block back to the same block.

### Example data

Our own data. The left type is always `(X → Y) → Y`: a function that calls its input and gives the
result back. The right type is `(a → b) → c`, and the person chooses `a`, `b` and `c`.

| Right type | Blocks at the end | Result |
| --- | --- | --- |
| `(Z → Z) → int` | X, Z, Y and int | All unknown types are int |
| `(Z → bool) → int` | X and Z; Y, bool and int | A conflict: bool is not int |
| `(Z → Z) → (Z → Z)` | X, Z, Y and the function Z → Z | A ring: Z is a part of itself |
| `(Z → Z) → Z` | X, Z and Y | One type is still open, and each type fits |

With int, bool or Z for `a` and `b`, and also `Z → Z` for `c`, there are 36 right types: 16 end
with all types known, 5 with an open type, 12 with a conflict and 3 with a ring.

## Idea 1: equal parents, equal children

**Idea.** If two function types are equal, their inputs are equal and their results are equal. So one
equation at the top runs down to all parts. It ends when nothing is left to join, when two known
types that are not the same meet, or when a type becomes a part of itself.

**Structure.** Objects: nodes. A node is a function with two parts in a fixed order, a known type
without parts, or an unknown type. One node can be a part of many others. Operation: put two nodes
into one group. The rule: if a group has two functions, their first parts belong together, and their
second parts too. The same: no group ever opens again, and the lines from a node to its parts do not
change. The end does not depend on the order. It is the smallest grouping that has the first equation
and follows the rule.

**Usual errors.**

- "The same letter can be different things at different places." A study in Japan and the USA with
  questions and interviews reports exactly this for letters in algebra, in both countries
  ([Fujii 2001](https://www.jstage.jst.go.jp/article/jssej/25/3/25_KJ00003721391/_article/-char/en),
  measured. We read only the summary, and it has no numbers). It is indirect: numbers, not types.
- A value with the wrong type goes into a function. In 890 series of tries by 88 students of a first
  Haskell course, the error "types do not match" was in 178, and in 69% of these a function got an
  input of the wrong type
  ([Tirronen and others 2015](https://cambridge.org/core/services/aop-cambridge-core/content/view/244DB6807F3BD77E14CE7D627514D6D3/S0956796815000179a.pdf/understanding-beginners-mistakes-with-haskell.pdf),
  measured, one course). The message "infinite type", our ring, was in only 7 series. For us: the
  conflict comes first, and the ring is short.
- "X faces only Z, so X stays unknown." This is our own guess of an error. No study was found. The
  question of the scene asks for it.

**Candidates.**

- Before the search: two trees side by side. A weld at the top joins the two roots, and then the
  children must weld too. Passes, if each unknown is one node.
- The same with a copy of the letter at each place. This is what most people draw. Fails for our
  question: after X joins int, the other X is still a different leaf, so the picture needs a second
  rule, "replace each X".
- The two types as text, one above the other, with a line down at each place: X over Z, Y over Z, Y
  over int. Passes for the first step, and it is very short. Fails for the next one: the way from X to
  int goes through two letters at different places, and it is not visible.
- Boxes in boxes, or colored tiles like in the two studies below. They show the form of one type.
  Fails: a ring has no picture, because a box cannot lie in itself.
- A list of equations that gets shorter. This is how books and slides calculate it. Fails: a person
  sees each step, but not why the step is allowed.
- A zipper: two rows of teeth that close from the top. It shows that one closed place pulls the next
  one. Fails: a type has two parts below each function, and a zipper has one way.

**Evidence.**

- Calculated by others: a slide set defines the input of the algorithm as a graph with "unique, shared
  occurrences of all variables", and it looks for a ring at the end
  ([RISC 2020](https://www3.risc.jku.at/education/courses/ss2020/unification/slides/02_Syntactic_Unification_Improved_Algorithms.pdf)).
  A paper proves for a close problem that closing a question under "the parts are equal too" gives the
  smallest answer, if there is one
  ([Condoluci and others 2019](https://arxiv.org/pdf/1907.06101)). This is the reason why the order
  does not matter.
- Practice: a paper about types as graphs uses "a single node for all occurrences of the same
  variable", and its step is to merge two nodes
  ([Rémy and Yakobowski](https://gallium.inria.fr/~remy/mlf/mlf-graphic-types-tldi.pdf)). A book
  chapter for programmers draws unknown parts as square holes in a tree, and shows the ring as a hole
  that lies in itself
  ([Lippert](https://www.manning.com/preview/fabulous-adventures-in-data-structures-and-algorithms/chapter-10)).
- Measured, no gain: 16 students in two groups answered 20 questions about types with colored
  pictures or with text. The wrong answers were 34.4% and 34.2%
  ([Jung and Michaelson 2000](https://core-prod.cambridgecore.org/core/services/aop-cambridge-core/content/view/3234142DE64E7B8508F8C803012A4FFA/S0956796899003597a.pdf/visualisation_of_polymorphic_type_checking.pdf)).
- Measured, a small gain: 714 people solved puzzles with types, with text alone or with a picture
  beside it. Right answers: 96.9% with the picture and 94.6% without it. The difference was clear only
  for beginners, and nobody was faster
  ([GeckoGraph 2024](https://arxiv.org/pdf/2405.12699)).
- Measured, small: experts who find types by hand start at the types that they know, and go forward
  and back from there. They use a letter for an unknown type in about 5% of their steps
  ([Yang and others 2000](https://www.ppig.org:443/files/2000-PPIG-12th-yang.pdf), 8 people). For us:
  int is bright, and each block says if it has a known type.
- Calculated: all 36 right types, each with 20 different orders of the steps. The blocks at the end
  were the same in each order. A test of the scene does the same.

The pages were read through a tool that gives a summary with short quotes. The check of the sources
was done by the writer of this file, so it was not independent.

**Recommendation.** The graph with one tile for each unknown type. Equal tiles touch and lie in one
block, so nothing goes away and a person can count what became equal. The text of the two types stays
above, and at the end both texts are the same. In the last step, a person changes the right type and
sees which of the ends comes.

**What the scene must not say.** That this is fast, or that each language works like this. Many
languages also allow a value of a smaller type at the place of a larger one, and then the two types
need not be equal.
