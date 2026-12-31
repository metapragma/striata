---
section: Advanced Topics in Types and Programming Languages, sections 2.2, 2.4 and 2.6, pages 53 to 54, 56 to 57 and 67 to 69
scenes: [covered-number]
date: 2026-12-31
---

# Type equality, a number without a value: how to draw the idea

**The question of the scene.** When does a compiler see that two types are the same?

**The answer.** It calculates both types and compares the results. An addition that looks at its first number can finish 0 + n, but at
n + 0 it has to wait, because n has no value before the run. So it sees that 0 + n is n, and it does not see that n + 0 is n. For the
second one, somebody must give a proof.

**Pages not compared yet.** The book was not available on the day of this file. The rules below come from open sources and from our
own calculation. A comparison with the pages above is still open.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. The addition stops at a number without a value | Each length is a row of blank tiles. A machine looks at the front of the first row. A tile goes out, and it looks again. If the row is empty, the second row goes out as one piece. The number n is a cover without a visible end. If the machine stands in front of the cover, the sum stays as it is | Calculated that the picture is right for each sum. Practice that this is a usual question. Argument that the picture is clear | **Two rows and a machine.** The recommendation was taken without a separate answer of the owner, so it can still change |

**No study was found** that counts how many people are wrong about n + 0, or that tests a picture of a calculation that stops (about eight
searches: learners of Lean, Rocq and Agda, equality in types, lazy evaluation). So the recommendation is a reason, not a proof.

What the research changed:

- The first picture had two piles. Piles have gravity: the tile that goes out first lies at the bottom, and then n lies on top. This is wrong
  in 6 of the 18 sums that finish. In a row, the tile that goes out first stands in front, and this is always right.
- A cover with a height says a false number. If the cover is as high as one tile, n and 1 look the same. So the cover fades out and has no
  end.
- "The compiler may not look at n" is wrong. There is nothing to look at: the program does not run yet, so n has no value.
- "The machine stops, so the types are different" is wrong. The sum that waits is a result, too, and n + 0 is the same as n + 0.
- "Somebody must write the proof" is too strong. Tools can find this proof. But somebody must ask for it at this place.
- "0 + n is easy and n + 0 is hard" is not a law. In Lean it is the opposite. So the scene has a step with Lean.
- The tiles have nothing on them. If a tile has the item of a list on it, the picture looks like a program that runs and hangs. The
  program never hangs.

### Example data

The data is our own.

| Sum | The addition looks at | Comes out | Promised | The compiler sees it |
| --- | --- | --- | --- | --- |
| 2 + 1 | first | 3 | 3 | yes |
| 0 + n | first | n | n | yes |
| n + 0 | first | n + 0 | n | no |
| (1 + n) + 0 | first | 1 tile, then n + 0 | 1 tile, then n | no |
| n + 0 | second | n | n | yes |
| 0 + n | second | 0 + n | n | no |

At the end, the person puts 0, 1 or 2 tiles in each row, puts n behind the first row, behind the second one or in no row, and selects
the row that the addition looks at. These are 54 states. In 36 of them, the compiler sees that both sides are the same. In the other 18,
n is in the row that the addition looks at.

### How to read this file

- The sources were read with a tool that gives text and quotes, not the pictures of a page. "(part)" means that only a part was
  read.
- "Calculated" means a program of ours, or a proof in a source. It shows that the rule is right. It does not show that the picture is
  clear.

## Idea 1: The addition stops at a number without a value

**Idea.** A type can have a length, and a length can be a sum. The compiler calculates the sum and compares the two results. The
addition looks at one of its two numbers. If this number is only a name, the calculation stops there.

**Structure.** There are two rows. Before each move, a worker needs one fact about the first row: is it empty, or is there one piece and
a rest? With a piece, this piece goes out. If the row is empty, the second row goes out unopened. If the fact is missing, the work ends
there, and what is left is itself the result. Two tasks count as the same only if both leave the same thing. What stays the same: the
number, for each value of n. What can be different: the form in which the work ends.

**Usual errors.**

- "Both are the same number, so the compiler must accept it." The manual of Agda says that this "usually pops up as the question why" one
  order calculates and the other one does not ([the manual](https://agda.readthedocs.io/en/latest/language/rewriting.html), practice, no
  count). One programmer asks why the compiler cannot solve it ([the
  question](https://kiwix.lema.org/stackoverflow.com_en_all_2023-11/questions/65773308/why-can-t-the-constraint-between-n-and-plus-n-0-be-solved),
  practice, one person).
- "n + 0 is easy and 0 + n is hard", learned as a law, or the opposite. That people learn it so is our own guess. A course with Lean says that
  it depends on the way in which the addition is written ([the
  course](https://www.ma.imperial.ac.uk/~buzzard/xena/formalising-mathematics-2024/Part_B/equality.html), practice).
- "The place of a value does not matter." 125 students saw code that looks at a value before it checks the bound. With one joined
  condition, 35% saw that the code is wrong. With the right order, 91% judged the code correctly. For a given input,
  46% saw the error ([the study](https://par.nsf.gov/servlets/purl/10223173), measured, part: a condition in the run, not a type).
- "The cover hides one number." In a class of 16 children, 4 gave a fixed number for an amount that nobody told them ([the
  study](https://web.cortland.edu/andersmd/psy501/early.pdf), measured, part: children, no comparison group). So the scene gives n four different
  values.
- "To try 0, 1, 2 and 3 is a proof." In a course with 38 students, 63% to 76% before the course and 61% to 92% after it said that examples
  with numbers show only some cases. These are four statements, and for one of them the number went down. A result against us: for
  examples in a picture, only 3% to 24% said so before the course, and 5% to 34% after it ([the
  study](https://eprints.soton.ac.uk/470599/1/IJMESTUnblindedITPStudentsBeliefsaboutProofFinalDraftMarch2022.pdf), measured, part: no
  comparison group). So the scene says that nobody can try each n.
- "The machine stops, so the types are different." This is our own guess.

**Candidates.**

- Before the search: two machines side by side, with a pile and a covered pile. Fails: gravity gives a wrong order in 6 of 18 sums, and a cover
  with a height is right for one value of n only.
- **A. Two rows of tiles, and a machine that looks at the front of one row** ([sketch](rows.svg)). Passes. Its weak points: a cover that
  fades can look endless, so the scene opens it in the run. And a stop can look like a crash. So the sum that waits
  stands in the row of the result, and a note says why the compiler refuses the code.
- B. A table with a row for each value of n ([sketch](table.svg)). Passes for the question "is it the same for some values of n". Fails
  for the question of the scene: in each row, both sides are the same, so a person asks why the compiler does not agree. The
  scene shows four values of n for a short time.
- C. Two lines of text: 0 + b is b, and (1 more than a) + b is 1 more than (a + b). This is the usual form in books and papers. Fails as the
  first picture: a reader knows that a + b is b + a, and the lines look like laws for both directions. The stop is not visible, because
  nothing happens.
- D. A wire and a switch: 0 + n is a wire, and n + 0 needs a value for its switch. Fails as the main picture: a sum with the first number a
  needs a switches, and for n nobody knows how many.
- E. The error message with two types. Fails: it shows the last moment, and it hides the reason. The book about Lean says that such messages are
  not always easy to understand ([the
  chapter](https://lean-lang.org/functional_programming_in_lean/Programming-with-Dependent-Types/Pitfalls-of-Programming-with-Dependent-Types/),
  argument, part).
- F. Two bars of the same length. Fails: it shows that both are equal, and then the compiler only looks wrong.
- G. `true || x` is done at once, and `x || true` waits for x. Passes for one sentence. Fails as the picture: there is only one move, and
  no proof by steps.

**Evidence.** Calculated, with two different programs for the same rule:

- We took 0, 1, 2, n, 1 + n and m for each side. These are 36 sums and 630 pairs of sums. 7 pairs are the same by calculation. 18 more are
  the same for each number, but not by calculation. 185 are never the same, and 420 only for some numbers.
- TypeScript 7.1.2 draws the same line if a number is a nested object, `{ more: N }`. We wrote an addition as a type that takes its first
  number apart. It accepted the same 7 pairs and refused the other 623, in both directions.
- With lists in TypeScript, the same 7 pairs are accepted in both directions, but 32 more in one direction. And no item comes out of
  `Join<[X, ...T], []>` before the rest is known: all of it waits. So there, step 5 of the scene is not the same.
- A type `Join` in TypeScript that takes its first list apart accepts `Join<[], T>` as `T` and refuses `Join<T, []>`. If it takes its second
  list apart, the two change places. A `Join` with the spread that is built in, `[...A, ...B]`, is accepted in both orders. So the note
  names the condition: "that takes the first list apart".
- With a value for each letter, 576 of 576 sums run to the end.

The rule is a decision of a language and not a law:

- Agda, Rocq and Idris 2 look at the first number ([Idris 2](https://idris2.readthedocs.io/en/latest/proofs/definitional.html), practice; [Agda](https://agda.readthedocs.io/en/latest/language/rewriting.html), practice;
  [a book with Rocq](https://softwarefoundations.cis.upenn.edu/lf-current/Induction.html), practice). Lean 4 looks at the second one ([the
  chapter](https://lean-lang.org/functional_programming_in_lean/Programming-with-Dependent-Types/Pitfalls-of-Programming-with-Dependent-Types/), practice). None of these languages was
  run here.
- A compiler can get more rules. In Agda, a person can prove n + 0 = n one time and add it as a rule ([the
  manual](https://agda.readthedocs.io/en/latest/language/rewriting.html), practice). F* also asks a solver when it compares types ([the
  book](https://fstar-lang.org/tutorial/book/part2/part2_equality.html), practice, part).
- Rust and C++ do not have this question. Stable Rust does not allow a sum with n in a type. C++ compares the types only when n has a value.
  Until then, it also accepts n + 1 as n (calculated, one version of each: rustc 1.100.1 and g++ 13.3). So "each language does this" is
  wrong.

The proof has a start and a step. The start is 0 + 0. In the step, one tile more stands in front of n: the tile goes out, and the same
question is left. Lean has tools that find such proofs ([the
manual](https://lean-lang.org/doc/api/Lean/Elab/Tactic/Omega/Frontend.html), practice: we did not run it for this sum).

Measured, but indirect:

- 12 people were watched while they worked with Agda, Lean or Rocq. Proofs about equality were one of the greatest sources of one kind of trouble.
  The authors explain it with 0 + n and n + 0 ([the
  paper](https://webspace.science.uu.nl/~swier004/publications/2026-oopsla-submitted.pdf), measured, part: no comparison, and no count for
  this pair).
- A result against us: 35 of 41 students named their problems after two weeks with Agda. Nobody is reported to name equality by calculation. The tools
  were the largest group ([the paper](https://azaidman.github.io/publications/juhosovaICPC2025.pdf), measured, part). So this is a question of people who
  go further, and not a proven problem of beginners.
- 17 of 18 students could follow a recursion on a list step by step ([the
  paper](https://cs.brown.edu/people/sk/Publications/Papers/Published/tfk-eval-trace-rec-subst-nm/paper.pdf), measured, part: normal
  programs, no unknown numbers). So a person can follow such steps in a short example. In the same course, only 1 of 15 students wrote
  all steps for a tree. This does not show that visible moves are better than another form.
- Future teachers gave points from 1 to 6 for a proof with dots. With a real number of dots, the proof got 4.38 for conviction. With a special
  sign for "any number", it got 2.96 ([the paper](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC7313546/), measured, part: they gave points, they
  did not solve a task). The proof with letters got the most, 5.35. So this speaks for a real number before a sign for "any number", and
  the scene starts with 2 + 1. It does not speak against candidate C.

**Recommendation.** A, with four values of n in the place of the table. In A, the machine can do only two things, and these are the
two rules of the addition. So a person can see why it stops: the fact that it needs is not there. The evidence is an argument and our own
counts.

The parts that must be in the scene: a sum of two known numbers first, then 0 + n and n + 0 as two separate moments, then the run, then the
proof with a start and a step, then the addition of Lean.

Two first readers of the film stopped at the same places. So the scene also says these three things: the run is only a thought, because the
compiler refused the code. The step of the proof uses the sentence for n. And with the proof, the code passes.

### What the scene must not say

- "n + 0 is not n." It is n for each n. The compiler does not see it by calculation.
- "The compiler may not look at n." n has no value before the run.
- "The program stops." Only the calculation of the compiler stops. In the run, each number has a value.
- "0 + n is always the easy one." In Lean, n + 0 is.
- "A name in the first number stops the machine at once." With 1 + n, one tile goes out first.
- "No compiler can do it." Some can add a rule, and some ask a solver.
- "TypeScript refuses it." Only for a type that takes the first list apart. The spread that is built in is accepted.
- "A person must write the proof by hand." A tool can find it.
- "If the compiler says no, a proof helps." It helps only if both sides are the same for each number.
