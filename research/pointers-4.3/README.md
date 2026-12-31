---
section: Advanced Topics in Types and Programming Languages, sections 4.3, 4.4 and 4.7, pages 155 to 164 and 174
scenes: [one-pointer-may-change]
date: 2026-12-31
---

# Pointers and types: how to draw a type that becomes false

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. One pointer may change the type, two may not | Names at the left, a box at the right, and an arrow from each name to its box. On each arrow sits a note with the type that the program finds there. A write through one arrow changes the box and the note on this arrow, but no other note | Argument from the structure, and a calculation: with a number of pointers to one box, a write of another type leaves all notes false but one. One paper draws boxes and arrows, with the type at the box, and in its system the type belongs to the place (see the evidence). No test with learners | Open, because no source that we opened draws the note on the arrow or the moment when it is false. Sketch: [sketch.svg](sketch.svg). The maker of the scene took the recommendation |

**No study was found that tests a picture of this rule with learners.** The recommendation is a reason,
not proof.

**Question of the scene.** Why can the type of a box change only if one pointer leads to it?
**Answer.** Each pointer has its own note about the box. A write through one pointer changes only the note of
this pointer, so each other note becomes false.

What the research changed:

- The question to the person is not about types. It is: what does the other pointer find in the box after the
  write? In one course, about 30 percent of the students were wrong on questions about two names for one object. A
  person who thinks that each name has its own value cannot see why the rule is necessary.
- A step was added for the question that each programmer asks: why does the check not change both notes? The
  answer is a function that gets two pointers. Its code does not say if they lead to one box or to two.
- The same step gives the price of the rule for free: with two boxes, the function is safe, and the rule
  refuses it too, if `q` is shared.
- The last step counts. With three pointers and one write of a text, two notes are false. With one pointer,
  the number is 0.

### Example data

Our own data. A box has a number, and later a text.

| Line | The box | Note of `p` | Note of `q` |
| --- | --- | --- | --- |
| `p = new(7)` | 7 | number | (no `q`) |
| `q = p` | 7 | number | number |
| `*q = "cat"` | "cat" | number, and this is false | text |
| `*p + 1` | "cat" | the program adds 1 to a text | |

The function `f(p, q)` has two lines: `*q = "cat"` and then `*p + 1`.

| Call | Boxes | Note of `p` after the write | Safe | The rule, if `q` is shared |
| --- | --- | --- | --- | --- |
| with two boxes | 7 and 5 | number, and this is true | yes | refuses `f` |
| with one box | 7 | number, and this is false | no | refuses `f` |

With one pointer: `p = new(7)`, `*p = "cat"`, `*p = 8`, `free(p)`. The note goes from number to text, to
number, and to empty. It is true after each line.

With `share`: `p = new(7)`, `share(p)`, `q = p`, `*q = 8`, `*q = "cat"`. The write of 8 keeps both notes true.
The type system refuses the last line.

At the end, a person sets the number of pointers (1 to 3), and what one of them writes.

| Pointers | False notes after a write of 8 | False notes after a write of "cat" |
| --- | --- | --- |
| 1 | 0 | 0 |
| 2 | 0 | 1 |
| 3 | 0 | 2 |

## Idea 1: one pointer may change the type, two may not

**Idea.** A type says what a program finds at the end of a pointer. A write can put a value of another type
into the box. If only one pointer leads to the box, its type can change together with the box. If a second
pointer can exist, nobody changes its type, and it becomes false. So the type of a shared box must stay
the same.

**Structure.** Objects: names, boxes, an arrow from each name to one box, and a note on each arrow.
Operations: make a box, copy an arrow with its note, write through an arrow, free a box, share. A write
changes one box and one note. What must be true: each note agrees with its box. With one arrow, "one box and
one note" is all there is. With more arrows, a write of the same type is the only write that keeps all notes
true. So the picture needs one note for each arrow, and not one for each box.

**Usual errors.**

- To get lost with two names for one object. In a course in Java for older students, 32 people took a test two times.
  21 of 32 were right both times on a task where a field changes through one of two names, and 22 of 32 on a task with
  a nested object. In the first test, about 30 percent were wrong on each question. The test does not say which wrong
  idea each student had. In a second course with 42 people and another language, 35 and 31 were right both times
  ([Wilson and others 2017](https://world.cs.brown.edu/~sk/Publications/Papers/Published/tfk-stu-underst-alias-proc-calls/paper.pdf),
  measured, no other group).
- Another study with another test, with 90 students of a first year, found only 17 percent with a model of an
  assignment between two references that works
  ([Ma and others](https://strathprints.strath.ac.uk/32280/1/10.1.1.105.1767_1_.pdf), measured; we read the number
  in a later paper of the same authors, not in the study).
- To think that the error comes only from two threads. One program with one thread is enough
  ([Goregaokar 2015](https://manishearth.github.io/blog/2015/05/17/the-problem-with-shared-mutability/),
  argument with two programs in Rust).
- To think that the type belongs to the box. The box does not know its type. In many languages nothing in memory
  says what the box holds, and the program uses the type of the pointer (argument).

**Candidates.**

- Before the search: registers with arrows to one box and a note on each arrow. Passes. We write names and not
  registers, because the scene needs no processor.
- The type at the box. Fails for this rule: after the write, the type at the box is right, so the picture shows no
  error. The false information is at the other pointer. It passes for a stronger system that knows which pointers lead
  to one box (see the evidence).
- The type beside the name of each pointer, without arrows, as a table with one line for each step. Passes for the
  question which note is false. Fails for the reason: it does not show that both names lead to the same box.
- Time from top to bottom with one line for each name, as in the scene before. Fails for the moment of the write: the
  one box has no single place, and the reader must compare two lines far away from each other.
- Two people with a paper map, and one of them moves a shop. Passes for the false note. Fails for the rule: a person
  can look at the place and see that the map is wrong, but the program does not look.

**Evidence.**

- Calculated: one box, a second pointer that can be made at any line, writes of a number or a text through each
  pointer, and uses. Safe means: no line uses a false note. Of all 486 programs with four lines, the rule allows
  256, and 454 are safe. No allowed program
  is unsafe. 198 safe programs are refused. In all programs up to five lines, the rule allows a program exactly if
  no note is false at any moment.
- Practice, a related rule, and an argument against our picture: a type system for low-level languages gives the
  type to the
  place in memory and not to the pointer. If the program knows that two pointers lead to one place, a write changes the
  type for both. A function that gets two pointers and frees both is refused if they lead to the same place. The system
  also has a second kind of memory, where nobody knows how many pointers there are. It cannot be freed and cannot change
  its type, and the change from the first kind to the second goes one way
  ([Smith, Walker and Morrisett 1999](https://www.cs.cornell.edu/talc/papers/alias-tr.pdf); we read less than half of
  the text, and the pictures only as text). So "only one pointer" is the simple rule of our section, and not the only
  possible one.
- Practice: a value in Rust that can be a text or a number. A reference leads to the inside of the text. Then another
  reference writes a number, and the first one leads to something that is not there any more
  ([Goregaokar 2015](https://manishearth.github.io/blog/2015/05/17/the-problem-with-shared-mutability/)). The
  post shows it as the reason for the rule of Rust. It has no picture. We read it on the page with all
  posts of that time.
- Practice, a real language without the rule: TypeScript lets a function see a list of cats as a list of animals, and
  the function can add a dog. There is no error message, and the list of cats can now have a dog
  ([Vanderkam 2021](https://effectivetypescript.com/2021/05/06/unsoundness)).
- Practice, a limit of the word "wrong": two names for one place are no problem if nobody writes. The page is
  about compilers and not about types
  ([The Rustonomicon](https://web.mit.edu/rust-lang_v1.25/arch/amd64_ubuntu1404/share/doc/rust/html/nomicon/aliasing.html)).
- Measured, against memory pictures as a test: in the same course in Java, one task had six diagrams of the memory. Only
  half of the students chose a diagram that works, also many who had the right answers in the test. About 25 percent
  chose a wrong one. The authors found the diagrams not good enough to tell the ideas of the students apart, but good for
  teaching (Wilson and others 2017). So the scene says in words what a pointer is.
- Measured, weak: an animation with a task that first shows the student the own error gave 9 of 10 students a model that
  works, and the animation alone 5 of 8. For a second subject it was 3 of 5 and 3 of 7. The authors saw no major
  difference between the groups. The subject was the assignment of a value, not of a reference (Ma and others). That the
  scene asks before it shows the box is our choice, not a result.

**Recommendation.** Names, arrows with notes, and boxes. First one pointer and its note. Then a second pointer, and
the question what `p` finds after a write through `q`. Then the function that does not know if it has one box or
two. Then the rule in its two halves: one pointer with free writes, and after `share` many pointers with one type.
At the end, a person sets the number of pointers and the write.

**What the scene must not say.** That a false note always leads to an error: it does only if somebody uses it. That the
type system finds out how many pointers exist: it must know it from the start. That `share` can be taken back in this
system. That this is the only possible rule: a stronger system can know that two
pointers lead to one box. That Rust has the same rule: Rust also lends a pointer for some time. That each
language refuses such a write.
