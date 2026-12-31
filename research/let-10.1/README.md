---
section: Advanced Topics in Types and Programming Languages, sections 10.1, 10.2 and 10.3, pages 403 to 405, 419 to 420 and 424 to 425
scenes: [copy-or-share]
date: 2026-12-31
---

# Let: how to draw what each use of a function copies

**The question of the scene.** Which types does each use of a function get for itself?

**The answer.** The unknown types that belong only to the function. An unknown type that the code around the function also has stays one type for all uses.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. Copy the own types, share the others | The program as rows of code. At its right, each row has its types as tiles. The own types of the function are in a box, and a line goes from the box to the one type outside. Each use copies the box into its own row, and the line still ends at the same type. The first step shows the calls with their values | Argument from the structure. A paper draws the same rule with other marks. No test with learners | **Open: rows beside the code, or small trees.** The maker of the scene chose the rows, not the owner |

**No study was found about learners and this rule**, and no study that tests a picture of it. The recommendation is a reason, not proof.

What the research changed:

- The first plan was a function that makes a pair, `y => (x, y)`, drawn as trees. The pair needs one more kind of tile, and the type of `y` is then at two places. A function that prints `y` and gives `x` back needs only one arrow. And an error with `x` can be seen at once, because the result is `x` itself.
- The rows of the code were not in the first plan. With them, "belongs to" is a place that a person can see: the type of `x` is in the row where `x` begins, and the type of `y` is in the row where `y` begins.
- Two other rules are main steps now. "One type for all uses" is safe, but it refuses a program that runs well. "Copy everything" is not safe: it lets a program pass that crashes. Both are in the sources.
- The code looks like TypeScript, but TypeScript does not find these types by itself. There, a person writes the letters. So the scene says this in a step of its own. There, the place of a letter shows which function gets a new type at each use.

## Example data

Our own program. `print` takes one value, and its type can be any type.

```
f = (x) => {
  log = (y) => { print(y); return x }
  log(1)
  log("a")
}
```

`log` takes a value of the type Y and gives a value of the type X. X is the type of `x`, and Y is the type of `y`.

| Rule | log(1) | log("a") | The compiler says |
| --- | --- | --- | --- |
| One Y for all uses | Y is int | Y is text | No type is both: refused |
| A new Y for each use, and one X | Y is int | another Y is text | It fits |
| A new Y and a new X for each use | Y is int | another Y is text | It fits |

The third rule looks as good as the second one here. A second program shows the difference. `trim` takes only a text, and the call after `f` gives an int. Nobody writes the type of `x`:

```
f = (x) => {
  log = (y) => { print(y); return x }
  trim(log(1))
  log("a")
}
f(5)
```

| Rule | X | The compiler says | What happens with x = 5 |
| --- | --- | --- | --- |
| A new Y for each use, and one X | It must be text for `trim`, and `f(5)` gives an int | Refused | |
| A new Y and a new X for each use | The X of the use is text. The X of `f` stays open, so `f(5)` fits | It fits | `trim` gets the number 5, and the program crashes |

The first version of this program had `f = (x: int)`. This was an error. With this type, no unknown X is left that a use could copy, so the third rule also refuses the program. The error of "copy everything" needs an `x` with an unknown type.

In the last step, a person chooses the rule and changes three things in the second program: the input of the first use, the input of the second use (each 1 or "a"), and if `trim` is there. These are 8 programs. 4 of them run well, and the 4 with `trim` crash.

| Rule | Passes | of these crash | Refused | of these run well |
| --- | --- | --- | --- | --- |
| One type for all uses | 2 | 0 | 6 | 2 |
| Copy only Y | 4 | 0 | 4 | 0 |
| Copy X and Y | 8 | 4 | 0 | 0 |

"Copy only Y" has no error in either direction for these 8 programs. This is not true for each program: a type check also refuses some programs that would run well.

### The same in TypeScript

```
function f<X>(x: X) {
  const log = <Y>(y: Y): X => { print(y); return x };
  log(1);
  log("a");
}
```

`<Y>` stands at `log`, so each use of `log` has its own Y. `<X>` stands at `f`, so there is one X in all of `f`. We gave this program to the TypeScript compiler with its strict checks and with a `print` that takes a value of any type. It passes. With `<X, Y>` at `log`, it is refused: the compiler says that two different types have the name X. Without a type for `y`, it asks for one and does not find the general type itself.

### What is left out

- **How the compiler finds which types belong only to the function.** A fast way gives each unknown type a number. The scene shows only the result.
- **A definition that makes a memory cell.** Then a copy of the type is not safe, because there is only one cell. This is the next scene of the topic, "one cell, two types". Here, a note says that `log` is a function and makes no cell.
- **One copy for each place in the code, not for each call.** A use in a loop has one copy. The scene says this in a note.
- **Languages that do not do this.** Some languages have one type for all uses in our case. A closure in Rust is an example: a compiler of Rust refuses the second use of `log` (our test). Haskell also does it with the language set GHC2024, if the function uses an input from outside and nobody writes its type ([GHC guide](https://ghc.gitlab.haskell.org/ghc/doc/users_guide/exts/let_generalisation.html)). This rule is safe, but it refuses programs that run well.
- **The copies of `f`.** `f` is a name with a definition too, so each use of `f` gets its own X. The program has one use of `f`, so the scene draws one X. The result is the same.
- **An input gets no copies.** Only a name with a definition is copied. In `g = (log) => { log(1); log("a") }`, `log` is an input, and it has one type for all its uses. A use of `log` inside its own definition also gets no copy.

### How to read this file

- The pages were read with a tool that gives parts of the text, and not the pictures. "Part" means that we did not read each line. If a page has a drawing, we know only its title and the words about it.
- "Calculated" means that a small program of ours ran the 8 programs and also checked them with the three rules.

## Idea 1: Copy the own types, share the others

**Idea.** A function is defined one time and used at many places. At each use, the compiler takes a new copy of the unknown types that belong only to this function. So one use can have int and another one text. But an unknown type that also belongs to the code around the function is not copied. All uses still speak about the same one.

**Structure.** The objects are unknown types, the arrow of a function type, known types, and the places in the code. There are two operations. One is to make two types equal, as in the scene `weld-down`. The other one is new: copy a part of the graph. The part is everything that belongs only to the definition. A line that leaves the part is copied too, but its end is not. So after the copy, two lines end at the same outside type. What stays the same: the outside type is one thing before and after each use, and what one use learns about it is true for all uses.

This is the structure of a function with a captured variable. Each call has its own `y`, and all calls see the same `x`. There is one difference: the types are copied for each place in the code, and not for each call.

**Usual errors.**

- "All uses share everything", or "each use has a copy of everything". No study was found about types. For values, there is one, about a program where a function uses an outside variable that changes later. In a tutor, 86% of the answers were right, and 10% used the old value, as if the function had a copy. In a quiz with the same program, 74% were right and 21% used the old value ([SMoL Tutor](https://par.nsf.gov/servlets/purl/10642217), measured, part. We could not find the number of answers). It is indirect: values, not types.
- "The same letter is the same thing everywhere." This is our guess, and no study was found. In one Haskell course with 88 registered students, an exercise with given types in the letters a, b and c was the leading cause of type errors ([Tirronen and others 2015](https://cambridge.org/core/services/aop-cambridge-core/content/view/244DB6807F3BD77E14CE7D627514D6D3/S0956796815000179a.pdf/understanding-beginners-mistakes-with-haskell.pdf), measured, one course, part). The paper does not say why.
- To know if two things are one object or two is hard also without types. In a first test, about 30% of the answers to each question about this were wrong (32 students took both tests) ([Tunnell Wilson and others](https://world.cs.brown.edu/~sk/Publications/Papers/Published/tfk-stu-underst-alias-proc-calls/paper.pdf), measured, one university, part). In a second course, the students did well in the first test, directly after the lesson.

**Candidates.**

- Before the search: trees of tiles, as in `weld-down`. The definition is in a box, and the tile of `x` lies outside, with one line into the box. Each use has a copy of the box. It shows the rule and both errors, and it looks like the earlier scene. Against it: the code is somewhere else, so a person must find which tree belongs to which use, and why X is outside is only said in words. Passes.
- Rows beside the code. Each row of the program has its types at its right, in one line: input, arrow, result. The type of `x` stands in the row of `f`, and the box of `log` in the row of `log`. A use copies the box down into its own row. The three lines to X run side by side and never cross. "Share everything" has no boxes at the uses, and "copy everything" has a second and a third X in the rows below. In both cases, the error is a thing that a person can point to. Against it: the arrow of a type lies on its side, and in `weld-down` it stands above its parts. Passes.
- The type as text, with the letters that are copied in front: "for each Y: Y → X", or `<Y>` in TypeScript. This is how it is written in practice, and the place of the letter is the rule. Passes for the question "Where does a person write it?". Fails for the question of the scene: the X of two uses is written two times. Only the equal letters say that it is one X. A person must compare them, and no line shows it.
- One color for each letter in the text. Fails: if a copy keeps its color, the error of "copy everything" cannot be seen. If each copy gets a new color, it can be seen, but then each use needs one more color, and the same color is a weak sign for a group.
- A number at each unknown type that says how deep its function is ([Kiselyov](https://docs.huihoo.com/okmij.org/ftp/ML/generalization.html), practice, part). Fails for our question: it is a fast way to find what belongs to the function, and not the reason to copy it.
- A spreadsheet: a copied formula with `A1` and `$A$1`. One part moves with the copy, and one part stays. The structure is near. Fails as the main picture: in a study in French schools, 12 of 43 students could use a reference that stays, and 30 of 43 could copy cells ([study](https://www.arxiv.org/pdf/0908.1580), measured, our sum of two groups, part). So it explains the new thing with another difficult thing.
- The calls of a function with their values: each call has its own `y`, and a line goes to the one `x`. Passes for the first step of the scene: a programmer has seen it, but not each programmer has it right (see the usual errors), so the step also says it in words. The types then have the same picture.

**Evidence.**

- Practice: a paper about types as graphs copies the inner nodes of a definition, and at the border the copy gets an empty node with an "equal" line to the original, so that all copies share it. It highlights the nodes that are copied ([Rémy and Yakobowski 2008](https://gallium.inria.fr/~remy/mlf/Remy-Yakobowski@icfp08@proceedings.pdf), part, the figures not seen). The picture is for experts and has several kinds of lines. It has no rows of code.
- Practice: a course book has the rule in words and without a picture: only the types that are in the function and not in the code around it become general, and each use takes new letters for them ([Cornell](https://courses.cs.cornell.edu/courses/cs3110/2021sp/textbook/interp/letpoly.html), part).
- Practice: "copy everything" is a known error. The text of Kiselyov (above) has a simpler case, a name that is only `x`: if the type of the outside variable becomes general too, the result can have any type.
- Counted in code, not with people: a team stopped the copies for functions inside a function if nobody writes the type. In the libraries of a Haskell compiler, 20 of 533 modules needed a change (0.13% of the lines). Of 793 public packages, 95 did not compile. The authors say that the feature is used very seldom. They propose to stop it, because it makes other parts of the language difficult ([Vytiniotis and others 2010](https://www.cs.tufts.edu/~nr/cs257/archive/simon-peyton-jones/let-not-generalized.pdf), part). They call our side condition the only difficult point of the type system. A repeat for OCaml found that about 6% of the files did not compile. Its most common reason was a function that uses something from outside and still has a general type. The author sees no reason to stop it in OCaml ([OCaml](https://gallium.inria.fr/blog/monomorphic_let), part). For us: the case is real, but it is not in each program.
- Measured, about pictures of types: two studies compared colored pictures with text. One found no difference (16 students), and the other one a small gain for beginners. They are in `research/unification-10.6`. So the scene does not promise that tiles are easier than text. The tiles are there because text shows a copy and one shared object only with letters.
- Practice, the same structure in another field: a calculation on graphs copies only the changed path and keeps lines to the rest, and draws the new parts in another way ([Shivers and Wand](https://khoury.northeastern.edu/~shivers/papers/bubs-brics-letter.pdf), part). There, sharing saves work. Here, sharing is needed so that the result is right.
- Calculated, ours: the tables above, and the three programs for the TypeScript compiler.

**Recommendation.** The rows beside the code, and the calls with their values as the first step. The rule is about "belongs to", and in the rows this is a place. The operation "copy" is a box that goes down into the row of the use, and the shared type is one tile with three lines. The two other rules are the same picture without the boxes at the uses, or with one more X at each use. It is flat, because the rows and the order in a type already use both directions. The trees have the same logic, but the reason why X is outside is not in the picture.

The two sketches use the data of this file:

![Rows of code, each with its types at the right, and three lines to one tile X](rows.svg)

![Three small trees with three lines to one tile X below](trees.svg)
