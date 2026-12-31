---
section: Advanced Topics in Types and Programming Languages, section 7.7, pages 286 to 287, with section 4.2, pages 151 to 152, and section 4.5, pages 164 to 166
scenes: [wires-only]
date: 2026-12-31
---

# Generic functions: how to draw what a function can do with a value that it does not know

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. Only wires | Two covered values go into a box, and two places wait for a result. Each place has one wire back to an input. Then a closed box is tested one time, and the person says what it does with other values | Argument from the structure, a proof with all functions of a small type, and a paper that tests generic functions in the same way. No test with learners | Not open |

**No study was found that tests a picture of this rule with learners.** The recommendation is a
reason, not proof.

**Question of the scene.** What can a function do with a value if it does not know its type?
**Answer.** It can only drop it, copy it and move it. So a few wires from the results back to the
inputs say everything that the function does, for all values.

What the research changed:

- The first plan was to count the functions. The count stays, but the question to the person is now a
  closed box: "for 1 and 2 it gives 2 and 2, so what does it give for cat and dog?" A paper about
  tests uses exactly this: numbers that name the places are the only test that is necessary.
- The rule is not true for each language with generics. A course gives a function of the generic type
  that prints, one that stops with an error, and one that runs for ever. It also shows that the "="
  of its language breaks the rule. A function with a memory or with random numbers can also change its
  wires from call to call. So a note names these conditions, and the scene says that a function in Java
  can look at a value.
- A function for numbers comes beside the generic one. It sorts, so its wires change with the values.
  Without this step, a person can think that all functions are wires.

### Example data

Our own data. The function has two inputs and two results, and all four have the type T.

| Wires of the two results | For 1 and 2 | For cat and dog | For 5 and 5 |
| --- | --- | --- | --- |
| first, second | 1, 2 | cat, dog | 5, 5 |
| second, first | 2, 1 | dog, cat | 5, 5 |
| first, first | 1, 1 | cat, cat | 5, 5 |
| second, second | 2, 2 | dog, dog | 5, 5 |

Two different values tell which of the four functions it is. Two equal values tell nothing.

## Idea 1: only wires

**Idea.** A generic function does not know the type of its values. If it returns, each result is one
of its inputs. Which input it is can never depend on the values.

**Structure.** Objects: a few places at the start, a few places at the end, and for each place at the
end exactly one place at the start. A place at the start can have no line, one line or many. Operation:
values go in, and each result takes the value at the other end of its line. The same: the lines. They
do not change if the values change. So it is the same to rename the values before the function or
after it.

**Usual errors.**

- "The function can ask for the type at run time." 214 error reports from a Java course were put into
  groups. The largest group, 74 of them, was about types that the student expected to exist at run
  time, for example in `instanceof`
  ([Liu 2026](https://www.preprints.org/manuscript/202610.2801), measured, one course, a preprint).
- "Without the code, one test says nothing about other values." This is our own guess of an error. No
  study was found. The question of the scene asks for it.
- "The same connections in another form are another thing." Ten students drew circuits again in
  another form. The hard part was to see that two points are the same point
  ([Ridgway and Cox](https://doras.dcu.ie/30120/1/Ridgway_Cox-RearrangingCircuitDiagrams-AuthorAcceptedManuscript.pdf),
  measured, small, another field). For us: each wire has the color of its input, and no wire has a
  branch in the middle.

**Candidates.**

- Before the search: two covered cards, two empty places, and a wire from each place back to a card.
  Passes. It shows why there is no fifth function: a place has only two cards to choose from.
- A table with inputs and results. Passes for one test. Fails for the idea: the table never ends, and
  the rule that makes all its lines is not in it.
- The four functions as code. Fails: a person sees four pieces of code, but not that a fifth one is
  not possible.
- Cards that move over a table without wires. Fails for two equal values: nobody sees which card came
  from where.
- A square with four corners: rename and run, or run and rename. This is how papers draw the rule.
  Passes for a reader who knows such squares. The scene has the same thing as two runs, one after the
  other.
- Lines between two worlds, as for hidden data. It is the general rule, and the scene about hidden data
  has this picture. For two values it is more than necessary.

**Evidence.**

- Calculated: a type with two values has 256 functions from a pair to a pair. For only 4 of them it is
  the same to rename before and to rename after, for each way to rename. These are the four functions
  with wires. "Each way to rename" includes a way that gives two values the same name. A test of the
  scene counts this.
- Calculated by others: a function that makes one T from one T returns its input, "if such a function
  returns a value". Printing, errors and endless loops are the exceptions
  ([Cambridge course, 2016](https://www.cl.cam.ac.uk/teaching/1617/L28/parametricity.pdf)). Another
  course says "or else hangs" at the same place
  ([Toronto course](https://www.cs.utoronto.ca/~trebla/CSCC24-latest/abs-type-param.html)).
- Practice: a paper about tests gives each input its own number as its value. For a function that
  turns a list around, one test for each length is then enough
  ([Bernardy and others 2010](https://www.cs.tufts.edu/~nr/cs257/archive/koen-claessen/testing-poly.pdf)).
- Practice: a text for programmers says that such a function can only put its values into another
  order, copy them or leave them out
  ([Milewski 2014](https://bartoszmilewski.com/2014/09/22/parametricity-money-for-nothing-and-theorems-for-free/)).

The pages were read through a tool that gives a summary with short quotes. The check of the sources
was done by the writer of this file, so it was not independent.

**Recommendation.** The box with two inputs and two places. Outside of the box, a value shows its face.
Inside, it is only a T. The four functions stand side by side one time. Then one of them is closed, and
one test opens it. At the end, a person connects the wires and changes the values.

**What the scene must not say.** That each language with generics keeps this rule. In Java or
TypeScript, a generic function can look at a value, for example with `instanceof` or `typeof`. It cannot
look at T: these languages remove T before the program runs.
