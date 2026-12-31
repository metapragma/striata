---
section: Advanced Topics in Types and Programming Languages, section 1.2, with the start of chapter 1, pages 3 to 4 and 6 to 16
scenes: [one-use-then-free]
date: 2026-12-31
---

# Linear types: how to draw that the only use is the last use

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. The only use is the last use | The lines of a program from top to bottom, and beside them one bar for each box in memory. A bar goes from the line that makes the box to the line that frees it. The same start of a program has two different ends. Then the rule "one use" takes one of the ends away | Argument from the structure, and a calculation: "each use frees the box" is right for a program exactly if each name has one use. A tool draws a similar line for each variable beside the code, but not for wrong programs. No test against another picture | Open, because no source that we opened draws the two ends. Sketch: [sketch.svg](sketch.svg). The maker of the scene took the recommendation |

**No study was found that compares this picture with another one.** The recommendation is a reason, not
proof.

**Question of the scene.** How can a program know that a use is the last one?
**Answer.** If each name is used exactly once, its only use is also its last use. So this use can free
the box.

What the research changed:

- The first plan was a time axis from left to right. Now time goes down, because the lines of a program
  already stand in this order. Each bar has its line of code beside it. It also makes the difference to
  the scene before clear: there, the way from top to bottom is not time.
- The two errors are the start and not the end. Students often use memory that is not theirs, and they often
  lose a box. The rule has two halves, and each half forbids one of the errors.
- The reason for the errors is that a running program does not know its next lines. So the scene asks the
  person at this moment, before the next line is visible.
- "The memory is never leaked" is not true for Rust. Its types say "at most one use", and the program may
  forget a value. The scene says "linear types" and not "Rust" for this half.

### Example data

Our own data. A program makes two boxes and prints numbers. Each `print` opens a box, reads its number and
frees the box.

| Line | The program | Another end |
| --- | --- | --- |
| 1 | `a = box(5)` | the same |
| 2 | `b = box(2)` | the same |
| 3 | `print(a)` | the same |
| 4 | `print(b)` | `print(a)` |
| 5 | (empty) | `print(b)` |

The left end is right: 2 boxes made, 2 boxes freed. In the right end, line 4 finds no box of `a`. If line 3
keeps the box and does not free it, the right end is good, but at the left the box of `a` stays for ever:
no later line has its name. So no choice at line 3 is right for both ends.

At the end, a person sets four lines on or off: `print(a)`, `print(b)`, `print(a)`, `print(b)`. This gives
16 programs. Each use frees its box.

| Uses of `a` | Uses of `b` | Programs | Boxes that stay | Uses without a box | Linear types |
| --- | --- | --- | --- | --- | --- |
| 1 | 1 | 4 | 0 | 0 | allow it |
| 0 | 0 | 1 | 2 | 0 | refuse it |
| 0 | 1 | 2 | 1 | 0 | refuse it |
| 1 | 0 | 2 | 1 | 0 | refuse it |
| 0 | 2 | 1 | 1 | 1 | refuse it |
| 2 | 0 | 1 | 1 | 1 | refuse it |
| 1 | 2 | 2 | 0 | 1 | refuse it |
| 2 | 1 | 2 | 0 | 1 | refuse it |
| 2 | 2 | 1 | 0 | 2 | refuse it |

A function that holds a box: `a = box(5)`, `f = () => print(a)`, `f()`, `f()`. The second call finds no
box. A file: `f1 = open("log")`, `f2 = write(f1, "hi")`, `close(f2)`. One file, two names, and each name has
one use.

## Idea 1: the only use is the last use

**Idea.** The memory of a value can go after its last use. A program that runs does not know its later
lines, so it does not know which use is the last one. If the types say that each name is used exactly
once, the only use is the last use. So each use can free its box, and nobody asks for the box later.

**Structure.** Objects: moments in an order (the lines), boxes, and for each box the moment when it comes
and the moments when it is used. Operation: end the life of a box at a use. What must be true: no use comes
after the end, and each life has an end. The decision at a use needs the future. The rule takes away all
futures but one. So the picture needs a time axis, a bar for each box, and two possible ends of the same
start.

**Usual errors.**

- To use a box that is gone, and never to free a box. In one year, 139 students of a second course made
  2,765 pointer errors in three tasks in C++. Of these students, 70 percent used a pointer to memory that
  was freed or was never theirs, and 19 percent freed such a pointer. 74 percent lost a box because its last
  pointer went away, and 61 percent because they wrote over the pointer
  ([Adcock and others 2007](https://www.academia.edu/19815894/Which_pointer_errors_do_students_make),
  measured, no comparison with other students).
- To use a name after its value went to another name. In a study with 6 students in a Rust course, this error
  was repaired 16 times, in 39 seconds on average. It was rare: an unknown name came 363 times. One error
  about loans, a value that goes away while it is lent, came 7 times and cost 119 seconds
  ([REVIS](https://arxiv.org/pdf/2309.06640), measured, very few people). So this rule is not what makes such
  a language hard. The loans are.
- "At most once" and "exactly once" are the same. With "at most once", a box can stay for ever, if no other
  rule frees it. Rust says that a program may forget a value and that this is safe
  ([Rust, `forget`](https://doc.rust-lang.org/stable/std/mem/fn.forget.html), practice).

**Candidates.**

- Before the search: time from left to right, the boxes below, one line from each box to its use, and two
  equal numbers. Passes for the question if all boxes go. We turn it by 90 degrees, so that each moment is a
  line of the program.
- The lines of the program from top to bottom, with a bar for each box beside them, and two ends of the same
  start. Passes.
- Arcs in the text from a name to its uses. Passes for the number of uses. Fails for the question when the
  box goes: an arc has no box and no moment without a use.
- A diagram of states: made, used, freed. Fails: it has no later lines, and the later lines are the reason
  for the question.
- A table with the number of uses and the result. Passes for the last step, where a person changes the
  program. Fails for the reason: it does not show that a use looks into the future.
- A person with a ticket that is torn at the door. Passes for "one use". Fails for the box that stays: a
  ticket that nobody uses costs nothing, and memory that nobody frees does.

**Evidence.**

- Calculated: for all programs with one to three names and up to five uses (433 programs), "each use frees
  its box" makes no error exactly if each name has one use.
- Practice, near to our picture: RustViz puts a time line for each variable beside the lines of the code. After
  a variable gives its value away, its line stops. The tool does not draw programs with an error
  ([Almeida and others 2022](https://web.eecs.umich.edu/~comar/rustviz-vlhcc22.pdf); we read two thirds of
  the text).
- Measured, weak: this tool was used in one course for four semesters. The students had 5.46 of 6 points on
  average, and 93 percent said that the pictures were helpful or very helpful. There was no other group, and
  no test before the lesson. About 30 percent failed the question that is nearest to ours: a loan that ends
  at its last use (the same source).
- Measured, weak: 190 people judged another tool with colored time lines for Rust, and 73 percent gave it 8
  points or more out of 10 for the understanding of ownership. We read only the list of figures, so we do not
  know if there was another group
  ([Stephens 2024](https://openscholar.uga.edu/record/26592/files/StephensDianePHD.pdf)).
- Measured, against a claim that types make it easy: 36 people learned Rust. 64 percent of their answers said
  correctly why the compiler refuses a program. Only 31 percent were correct about a use that would go wrong,
  or that there is none. The programs were about loans
  ([Crichton and others 2023](https://arxiv.org/pdf/2309.04134)). So the scene shows the use that goes wrong
  before it says the rule. In the same paper, a new chapter with pictures of the memory beside the code gave
  57 percent (165 people), and the old chapter 48 percent (177 people). The groups were not random.
- Practice: a paper about linear types uses files as its example. To read a line takes the file and gives it
  back, and this is a new file for the types. After it is closed, no name for it is left
  ([Bernardy and others 2017](https://arxiv.org/pdf/1710.09756); we read the first third).
- Practice: in Rust, a function that uses up a value that it holds can be called only once
  ([Rust, `FnOnce`](https://doc.rust-lang.org/std/ops/trait.FnOnce.html)).
- Practice, a limit: to use a value two times, Rust offers a loan, a copy, or a shared box with a counter
  ([Rust, error E0382](https://doc.rust-lang.org/error_codes/E0382.html)). So "one use" is not the full story
  of a real language. The scene names the loan in one sentence.

The pages were read through a tool that gives a part of the text and a summary. A second reader opened the
nine linked pages again and calculated the tables again. Seven sentences changed after that.

**Recommendation.** The bars beside the code. First the program runs down to line 3, and the person must
say if the box of `a` can go. Then both ends stand side by side. Then the rule takes one end away. After
that: what happens without a use, a function that holds a box, and a file with a new name after each step.
At the end, a person sets four lines on or off.

**What the scene must not say.** That Rust never leaks. That each use in a real language takes the value
away: a loan does not. That a type system finds the last use in any program: it refuses the programs where
the only use is not the last one. That one use inside of one
function is enough: the box must have only one name from the start. Nothing about garbage collection.
