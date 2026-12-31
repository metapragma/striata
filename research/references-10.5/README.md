---
section: Advanced Topics in Types and Programming Languages, section 10.5, pages 436 to 437
scenes: [one-cell-two-types]
date: 2026-12-31
---

# References: how to draw that a type is copied and the cell is not

**The question of the scene.** When is it wrong to copy a type for each use?

**The answer.** When all uses share one thing that can change. If one use can put something into the list, and another use takes it out, both need the same type.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. Copy the type only if the list is copied, too | The program at the left, one line in each row. Beside it are two columns: the type, and the list in the memory. A thing that all lines share is one high tile over all rows. A thing that each use has for itself is one tile in each row. The rule: a high list tile must have only one type tile beside it. If the type has a tile in each row and the list has only one, the 5 goes in at the row with int and comes out at the row with text | Argument from the structure, and a calculation with small programs that supports the rule, not the picture. No test with learners | **Open: rows with two columns, or notes on arrows.** The maker of the scene chose the rows, not the owner |

**No study was found about learners and this rule**, and we know of no drawing of it. The recommendation is a reason, not proof.

What the research changed:

- The first plan had a cell with an empty list in it. In JavaScript, a list can change, so the list is the cell. The program has one part less, and a programmer writes such lines each day.
- The first plan had two doors to one cell. The columns came from the question what stays the same between the cases. Then the four cases are two switches: is the type copied, and is the list copied?
- The case "each use makes its own list" is now in the middle of the scene, and not only an extra. It shows that the copy of the type is not the error.
- Java has a rule with a similar reason at a place that many programmers know: a static field cannot have the type parameter of its class.
- An independent check found that "both columns have the same form" is not the rule. The rule goes in one direction: a shared list needs a shared type. One type for many lists is also safe, but it asks too much.

## Example data

Our own program. Its type error comes from two uses of one list:

```
list = []
list.push(5)
list.map((t) => t.trim())
```

The scene writes `list.map(trim)` in line 3, because this line is short enough for a phone. `push(5)` needs a list of ints. `trim` needs a list of texts. An empty list has no element, so any type fits for it. We call this type X.

The same with a function. Each call makes a new list:

```
list = () => []
list().push(5)
list().map((t) => t.trim())
```

| Line 1 | The type | The compiler says | The program |
| --- | --- | --- | --- |
| one list | a copy for each use | It fits | Line 3 finds the 5. A number has no `trim`, so the program crashes |
| one list | one type for all uses | Error: X must be int and text | It would crash, so the error is right |
| a new list for each use | a copy for each use | It fits | Line 2 has the list [5], and line 3 has an empty list. It runs well |
| a new list for each use | one type for all uses | Error: X must be int and text | It would run well, so the check asks too much |

**The rule of the compiler.** Languages like OCaml and Standard ML have this rule, with the name value restriction. The compiler looks only at the code of line 1. If this code is a function, each use copies the unknown types that belong to the function. If this code makes a list that can change, all uses have one type.

- The function gives a copy only of its own types. With `one = []` and `list = () => one`, the unknown type belongs to `one`, so it is not copied, and the wrong program is an error. The scene `copy-or-share` shows this.
- An empty list that nobody can change also gives a copy, and this is safe: no use can put something in.
- The rule looks at the form of the code, not at what the code does. So it also refuses some safe programs, for example if line 1 is a call that makes the list for one use only.

**The last step.** A person chooses line 1 (one list, or a function), the rule (one type, or a type for each use), and what line 2 puts in (5 or "a"). Line 3 always calls `trim()`. These are 8 cases. We ran all of them:

| Line 1 | The type | It fits | of these crash | Error | of these run well |
| --- | --- | --- | --- | --- | --- |
| one list | one for all | 1 | 0 | 1 | 0 |
| one list | a copy for each use | 2 | 1 | 0 | 0 |
| a new list for each use | one for all | 1 | 0 | 1 | 1 |
| a new list for each use | a copy for each use | 2 | 0 | 0 | 0 |

In the case of the last column, line 1 is a function and all uses have one type. OCaml and Standard ML do not do this: a function gives a copy to each use. The scene says so in its caption.

The first plan also changed line 3: `trim()` for texts, or `toFixed()` for numbers. With it, there are 16 cases, and all numbers of the table are two times as large. It shows no new kind of case, so the scene leaves it out.

**A larger calculation.** We ran all programs with three uses of one list. A use puts in 5 or "a", calls `trim()` or `toFixed()` on each element, or reads the length. These are 125 programs.

| Line 1 | The type | It fits | of these crash | Error | of these run well |
| --- | --- | --- | --- | --- | --- |
| one list | one for all | 53 | 0 | 72 | 46 |
| one list | a copy for each use | 125 | 26 | 0 | 0 |
| a new list for each use | one for all | 53 | 0 | 72 | 72 |
| a new list for each use | a copy for each use | 125 | 0 | 0 | 0 |

So for these programs, "one type for one list" lets no program pass that crashes, but it also refuses 46 programs that run well. For example, a program that reads an empty list two times, as texts and as numbers, has no error when it runs. The scene shows this program: line 2 is `list.map(half)`, and `half` takes only a number.

**The order of the steps.** The list and its open type; two uses that need two types; each use gets a copy of the type, and it fits; the question what line 3 finds; the 5 goes in as an int and comes out as a text; the same with a function, and it is safe; the list with one type, and the error before the run; how the compiler sees the difference; a safe program that the compiler refuses; and the step in which a person tries it.

### The same in TypeScript and Java

We gave these forms to the compilers and ran the programs:

- TypeScript, `const list = []` with the two uses: the list has one type at line 3, `number[]`, and line 3 is an error. TypeScript does not look for one type that fits all uses. It collects what the program puts in: after a `push("a")`, the type is `(string | number)[]`.
- TypeScript has no way to write a letter for a type at a constant list. `const list: <X>X[] = []` is an error of the syntax. A letter needs a function: `const list = <X>(): X[] => []`. Then both uses fit if a person writes the type at the use, as in `list<string>()`. Without it, `t` has the type `unknown`, and `t.trim()` is an error.
- TypeScript can still let the wrong program pass: `const list: never[] = []; const numbers: number[] = list; const texts: string[] = list;`. The strict check has no error, and after `numbers.push(5)` the call of `trim` on `texts[0]` crashes. The reason is another rule of TypeScript: a list of `never` can be used as a list of any type.
- Java: `class Box<T> { static List<T> items = new ArrayList<>(); }` is an error: "non-static type variable T cannot be referenced from a static context". There is one static field for all types of boxes. The reason is similar, but the rule is stricter: it also forbids a field that nobody can change.
- Java, with a cast that the compiler does not check: one list for all calls of `<X> List<X> list()`. It compiles with a warning that we switched off, and it stops with a `ClassCastException`. The function `Collections.emptyList()` of Java also gives one list to all, and it is safe: nobody can change this list.

### What is left out

- **The proof** that the rule is right. It is a method and not a picture.
- **The relaxed rule of OCaml.** It copies the type in more cases, if the type is only at a place where values come out. It does not help the safe program of the scene, because values can also go into this list.
- **Other effects than a write.** The same error comes from some control operations. One page shows it ([Timany](https://cs.au.dk/~timany/blog/value_restriction/)).
- **Two pointers to one box, and a write that changes the type.** This is the scene `one-pointer-may-change`. There, the type of the box changes. Here, nobody changes a type: the compiler gives two types to one list from the start.

### How to read this file

- The section of the book was not read: we have only its place and its idea from our own list of scenes. Its program has a cell with a function. The scene uses a program of its own.
- "Part" means that we did not read each line. "Calculated" means that a small program of ours ran all cases.

## Idea 1: Copy the type only if the list is copied, too

**Idea.** A type for each use is right if each use makes a new thing, or if nobody can change the thing. If all uses share one thing that can change, one use can put in a value of one type, and another use takes it out as another type.

**Structure.** There are uses, types and things. Each use has a type and a thing. If two uses have the same thing, and it can change, a value can go from the one use to the other through it. So these two uses must have the same type. "Has the same" is a relation between uses, and it is there two times: for the types and for the things. The rule goes in one direction: uses that share the list must share the type. Uses that share the type can have many lists; this is safe, but it asks for more than necessary. In the picture, "share" is one tile over many rows.

What stays the same: the lines 2 and 3, and what each line needs. Only the number of types and the number of lists change.

**Usual errors.**

- To get lost with two ways to one object. In a course in Java for older students, about 30 percent of 32 people were wrong on each question of this kind in the first test. The source is in `research/pointers-4.3/README.md` (measured, not about types).
- "A type is copied, so the value is copied, too." This is our own guess of an error (argument). The question of the scene asks for it: what does line 3 find?
- "The copy of the type is the error." This is also our own guess. The step with the function is there for this reason.

**Candidates.**

- Before the search: one cell with an empty list, and two doors with two signs, "list of numbers" and "list of texts". Passes for the question "What goes wrong?". It is almost the picture with the notes.
- Rows with two columns, type and list. A shared thing is one high tile, and an own thing is one tile in each row. Passes. In all four cases, both columns stay at their place, and only the height of their tiles changes. So a person compares two heights. It continues `copy-or-share`, where the copies of a type go down to their rows, and `fill-the-gaps`, where one shared rest is one tile over two columns. Against it: line 1 is not a use, but it has a tile, too.
- Notes on arrows: each line of code has an arrow to its list, and a note on the arrow says the type. This is the picture of `one-pointer-may-change`. Passes. Against it: "one type for all uses" would be the same note two times, and a person must compare the words. In the rows, it is one tile.
- One note with the type on the list itself, and not on the arrows. Passes for the question "What does the rule ask for?": one list, one note. Against it: in the wrong program, one list has two types at the same time, and the note has no place for them.
- The types as text with "for all X", and a new line for each copy. This is how the pages that we read do it. Passes for the question "How do I calculate it?". It has no list, so a person cannot see that there is only one.
- A table with two rows and two columns for the four cases. Passes for the question "Which cases are safe?". It does not show how the 5 goes from line 2 to line 3, so it can only be a summary.
- A box in the shop with a sign that changes for each person who looks at it. Fails: a sign that changes is not a copy of a type, and nothing in it stands for a function that makes a new box.

**Evidence.**

- Practice: the manual of OCaml calls the open type of one cell "a placeholder for a single type that is currently unknown", and the first use decides it ([manual](https://ocaml.org/manual/polymorphism.html)). This is our one high tile. The page has no drawing.
- Practice: the slides of a university course use an empty list in a cell, put in a `true`, and read a number. They also show the function that makes a new cell at each call, and say that this is fine ([Princeton](https://www.cs.princeton.edu/courses/archive/fall20/cos326/lec/17-04-type-inference-2.pdf)). These are our two programs. We read the text of the slides and could not see if they have a drawing.
- Practice: a tutorial for Java gives the reason for its rule with three objects of one class. They have one field together, and each object needs another type for it ([Oracle](https://docs.oracle.com/javase/tutorial/java/generics/restrictions.html)).
- Counted in code, not with people, for the price of the rule: a paper looked at over 250,000 lines of ML code. Most programs already followed the simple rule, or needed only a few small changes ([Wright 1995](https://www.cs.tufts.edu/~nr/cs257/archive/andrew-wright/imperative-poly.pdf)). It says nothing about learners. We could not read the numbers of its table.
- Calculated, ours: the 8 and the 16 cases of the last step, the 125 programs, and the programs in TypeScript and Java.

**Recommendation.** The rows with two columns. The rule is a relation between two columns, so the picture must have both of them, and "the same" must be one tile and not two equal ones. All four cases keep both columns at their place. The picture is flat: one direction has the lines of the program, and the other one has the code, the type and the list.

The two sketches use the data of this file:

![Four programs, each with a column for the type and a column for the list. One high tile is one thing for all lines](rows.svg)

![Each line of code has an arrow to its list, with the type as a note on the arrow](notes.svg)
