---
section: Advanced Topics in Types and Programming Languages, sections 3.2 (labels as regions) and 3.3, pages 98 to 100 and 102 to 104
scenes: [the-function-remembers]
date: 2026-12-31
---

# Effects: how to draw a pointer that the type does not show

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. The type of a function must say which memory it reads | A frame for the block, with a box in it. A value leaves through the border as a card. Under the card stands its type, and that is all that the check sees. A line from the card back to the box is the real pointer. An effect writes the name of the block into the type | Argument from the structure, and a calculation: of 36 small functions, 15 read the box, and the type "number to number" says this for none of them. No test of this picture with learners | Open, because no source that we opened draws the line and the type side by side. Sketch: [sketch.svg](sketch.svg). The maker of the scene took the recommendation |

**No study was found that tests a picture of effects with learners.** The recommendation is a reason, not proof.

**Question of the scene.** How does a type say that a function still needs a box?
**Answer.** The type of the input and of the output does not say it. An effect on the arrow does: it names the memory
that a call may read. So the check can see that the function must not live longer than this memory.

What the research changed:

- The type stands at the value that leaves, as text under its card. Before the search, the only text was the name of
  the block on its border. Now a person can compare what a value holds (a line) with what its type says.
- One more value came into the last step: a function that holds the pointer and never uses it. The system of our
  section allows it, but Rust refuses it, because Rust looks at what a function holds. A paper of 2023 shows why that
  matters if a garbage collector also runs.
- The scene must say that the block frees its box. In most languages that people know, the box stays as long as a
  function can reach it. So the same program is right there, and the scene must not say that it is always an error.

### Example data

Our own data. A block has the name `m`. In the block, `p = new(7)` makes one box. At the end of the block, the box is
freed. One value leaves the block, and after the block somebody uses it.

| The value | Its type without an effect | Its type with an effect | The use after the block | The check without effects | The check with effects |
| --- | --- | --- | --- | --- | --- |
| `*p + 1` | number | number | 8 | allows it | allows it |
| `p` | pointer to `m` | pointer to `m` | `*p` goes wrong | refuses it | refuses it |
| `x => x + *p` | number → number | number → number, reads `m` | `f(1)` goes wrong | allows it, and this is the error | refuses it |
| `x => x > 0 ? x : *p` | number → number | number → number, reads `m` | `f(1)` gives 1, `f(0)` goes wrong | allows it, and this is an error | refuses it |
| `x => { q = p; return x }` | number → number | number → number | `f(1)` gives 1 | allows it | allows it |

The repair: call the function before the block ends. `f(1)` is 8 in the block, and 8 is only a number, so it may
leave.

## Idea 1: the type of a function must say which memory it reads

**Idea.** A function can use a value from the place where somebody made it. The type of its input and of its output
does not name this value. If the function lives longer than the memory of the value, a call can read memory that is
freed. An effect writes the read into the type of the function. Then the check can compare the type with the end of
the block.

**Structure.** Objects: a block with a name, a box in it, a value that leaves, its type, and a pointer from the value
into the block. Operations: make a value, let it leave, end the block, use the value. What stays the same: a type does
not change when a value leaves. The check reads only the type. So two values with the same type get the same answer,
also if one of them has a line into the block and the other one has none. This is the reason for the effect: the type
must differ where the use differs. The picture needs both, the line and the text, and it must be possible to compare
them.

**Usual errors.**

- To think that a function cannot use a value from outside at all. In a course on programming languages at one
  university, 17 percent of the students thought so. 21 percent thought that a change of a variable outside can never
  change what the function does ([Lu and Krishnamurthi 2024](https://par.nsf.gov/servlets/purl/10642217), measured;
  the class has about 70 to 75 students each year; we did not find how many answered; we read only the first half of
  the text, and not the part about the tutor).
- To think that the value from outside is gone when the outer call ends. The authors of one study saw this explanation
  from some students, and give no number. In their test before the lesson, over a third of the students at one
  university and more than a half at another one thought that a program with a returned function gives an error. For
  this the authors give another reason: a function name without a call looked like an error
  ([Clements and Krishnamurthi 2022](https://cs.brown.edu/people/sk/Publications/Papers/Published/ck-nm-stacks/paper.pdf),
  measured; the second university had 27 students in the course). The authors argue that the usual drawing of a stack
  misleads here.
- To think that the type of a function says all that a call needs. This is the point of our section. We found no study
  about it.

**Candidates.**

- Before the search: a box in a frame, the name of the block as text on its border, and a line from a function outside
  to the box. Fails: it shows the problem, but not why the check does not see it. With the type at the function, it is
  the recommendation.
- The frame, the line and the type. Passes. The person can compare the text with the line in one look. When the block
  ends, the line leads to an empty box, and the type stands there unchanged.
- Bars of time, as in the scene about linear types: one bar for the box, one for the function. Passes for the question
  when it goes wrong. Fails for the question why the check does not see it, because the bars show the use and not the
  type.
- A table of the values, with their types and their results. Passes for the comparison of the five values. Fails for
  the reason: it does not show where the function has the pointer. It is a good list of cases for the last step.
- A function as a box with a socket on a short line for each thing that it needs from outside, as in diagrams of
  software parts. Passes for "the type says what the function needs". Fails for the error: without the effect there is
  no socket, and the picture then says that the function needs nothing. So it hides the real pointer.
- The drawing of environments from courses: a function as two circles, with an arrow to a table of names. Passes for
  "the function remembers". Fails for the check: it has no place for a type, and the table of names is one more object
  that a person must learn first.

**Evidence.**

- Calculated: all functions of one number with a body of at most one plus or one choice, made of the parts `x`, `1`, a
  read of the box, and a copy of the pointer without a read. A choice is `x > 0 ? a : b`, and a body that comes two
  times counts once. These are 36 bodies. 15 of them read the box, and each of these goes wrong for the argument 0 or
  for the argument 1. The effect refuses exactly these 15. The type without the effect is the same for all 36. Of the
  15, 6 go wrong only for one of the two arguments, so the effect must say "may read". 11 more hold the pointer and
  never read it. The effect allows them, and a rule that asks what a function holds refuses 26.
- Calculated, a limit of the word "exactly": with one more level, there are 2,596 bodies. The effect refuses 1,711 of
  them, and 135 of these never go wrong for 0 or 1, because a choice in a choice can never take the way with the read.
  No body that it allows goes wrong.
- Practice, the same idea in an old and in a new system: in a system with regions, the arrow of a function type has
  the set of the regions that a call uses. A function can hold a pointer to memory that is already freed, if no call
  follows it. If a garbage collector also runs, it follows this pointer and fails, so the newer version asks that the
  type names the memory of the held value too ([Elsman 2023](https://elsman.com/pdf/gcsafe-pldi23.pdf); we read the
  first 12 pages).
- Practice, an argument for the effect: in Cyclone, a safe language like C, the type of a function has the set of the
  regions that must be alive before a call. The paper says why a type that hides a pointer needs this: without it,
  nothing shows that the memory is still there. Its example hides a pointer to a local variable in a record with a
  function ([Grossman and others 2001, technical report](https://www.cs.umd.edu/~mwh/papers/cyclone_regions_tr.pdf);
  we read the first third).
- Practice, a language of today: Scala has an experimental check that writes a set on the arrow. A function that
  writes into a file has the file in its type, and the check refuses it if it leaves the part of the program in which
  the file is open. The set has the things that the body refers to. We conclude: also a thing that a call never uses
  ([Scala, capture checking](https://www.scala-lang.org/api/3.7.2/docs/experimental/cc.html)).
- Practice, languages with such functions: in Rust, a function that is returned and still refers to a local variable
  is refused, and the usual repair is to move the value into the function
  ([Rust, error E0373](https://doc.rust-lang.org/error_codes/E0373.html)). In C++ the type does not show it. There is
  a rule for people, and separate tools look for the error: a function must not outlive the things that it holds by
  reference. The example is a function that still changes a local variable
  ([SEI CERT, EXP61-CPP](https://cmu-sei.github.io/secure-coding-standards/sei-cert-cpp-coding-standard/rules/expressions-exp/exp61-cpp)).
- Calculated, with the Rust compiler 1.100.1: a returned function that adds a borrowed local value is refused. A
  returned function that only copies the borrowed pointer and never reads it is refused too, with the same error
  (E0597). So Rust looks at what a function holds, and not only at what a call reads.
- Argument, from research about notations: a link is hidden if one part depends on another one and this is not fully
  visible. A change is then risky. A remedy is a cue in the notation, and the price is that the notation is harder to
  change ([Green and Blackwell 1998](https://www.cl.cam.ac.uk/~afb21/CognitiveDimensions/CDtutorial.pdf), pages 17 to
  21). An effect is such a cue: when a function in the middle begins to read, the types of its callers change too, up
  to the end of the block.
- Practice, the picture with the socket: the standard drawing of software parts has a socket, a half circle on a short
  line, for a thing that the part needs
  ([uml-diagrams.org](https://uml-diagrams.org/component-diagrams-reference.html)).

**Recommendation.** The frame, the line and the type. First a number leaves: no line, no name in the type. Then the
pointer: its type names the block, so the check refuses it. Then the function: a line, but no name in the type. The
person must say what the call finds after the block. Then the effect writes the name on the arrow, in the color of the
block. Then the repair: call it in the block. Then the two cases at the edge: a function that may read, and a function
that only holds. At the end, a person chooses the value and switches the effect on and off.

**What the scene must not say.** That each language frees the box at the end of a block: with a garbage collector the
box stays. That a call always goes wrong if the effect names the block: "may read" is not "reads". That a held pointer
is always harmless: if blocks free memory and a garbage collector also runs, it is not. That all systems count what a
call reads: Rust and Scala look at what a function holds. That the person must write the effect: in many systems, the
compiler finds it.
