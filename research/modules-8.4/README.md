---
section: Advanced Topics in Types and Programming Languages, sections 8.4, 8.9 and 9.3, pages 305 to 307, 312 to 314, 338 to 339 and 378 to 384
scenes: [types-above-values]
date: 2026-12-31
---

# Modules, types above and values below: how to draw the idea

**The question of the scene.** How can a compiler know the types before the program runs?

**The answer.** A module has a type and a value. In languages like ML, a function on modules has two halves. The type half gets
only the type. So this half works alone, before the program runs. If a value from the run picks the type,
each new type that uses it stays open.

**Pages not compared yet.** The book was not available on the day of this file. The rules below come from open sources and from our
own calculation. A comparison with the pages above is still open.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. No line goes from a value to a type | A module is two tiles: the type above, the value below. A function is a box with two halves, and one line goes through each half. No line goes up, so the box can be cut between the halves: the upper half works before the run, the lower half in the run. If a file picks the module, a line goes up, and the upper result of "list of" stays open. A table and its pivot show the same rule | Calculated that the counts are right. The split is a rule of one calculus, with a proof that the rule is safe to add. Argument that the picture is clear | **Two halves of a box, and a cut.** The recommendation was taken without a separate answer of the owner, so it can still change |

**No study was found** that tests a picture of this split with learners (about eight searches: modules, the time of the compiler and
the time of the run, generics, templates, programs in stages). No study was found about how people read a line that is missing.
So the recommendation is a reason, not a proof.

What the research changed:

- The first picture had a third line, from the type down to the value. This line is false for "list of": the rule "put it in a list" is
  the same for each type. In TypeScript, the types are gone in the run. So the picture has two lines, and a note says that a
  value may use a type.
- "The type changes, so both halves change" is not true for each function. "as text" always gives a text. The person can select this
  function at the end.
- "Every choice in the run is bad" is false. If the last type does not use the chosen type, it is known. "as text" shows this, too.
- To refuse is one answer of three. Standard ML refuses. OCaml can hide the type. TypeScript gives "int or text". And some
  languages allow the line up. The scene has two sentences and two notes about this. OCaml is only in this file.
- A new reader did not know where to look in these moments. So the line that goes up is now wide, and the other lines are quiet.
- In the two runs of the scene, the upper half has the words "in the run". The first form had "before the run", and this was false:
  only the run knows the type there.
- The scene shows two runs with two results. With one run only, the question mark looks like a weak compiler.
- The step with the table is new. A person who knows SQL has the rule already: the columns of a result are known before the rows.

### Example data

The data is our own.

| Function | Module | Type of the result | Value of the result |
| --- | --- | --- | --- |
| list of | int, 7 | int[] | [7] |
| list of | int, 9 | int[] | [9] |
| list of | text, “hi” | text[] | [“hi”] |
| list of | text, “yo” | text[] | [“yo”] |
| as text | int, 7 | text | “7” |
| as text | int, 9 | text | “9” |
| as text | text, “hi” | text | “hi” |
| as text | text, “yo” | text | “yo” |

If a file picks the module:

| Function | Types that are possible | Known before the run |
| --- | --- | --- |
| list of | int[] or text[] | no |
| as text | text | yes, text |

The table has one column `size` and three rows: S, L, S. Its pivot has the columns S and L, with the counts 2 and 1.

### How to read this file

- The sources were read with a tool that gives text and quotes, not the pictures of a page. "(part)" means that only a part was
  read.
- "Calculated" means a program of ours, or a proof in a source. It shows that the rule is right. It does not show that the picture is
  clear.

## Idea 1: No line goes from a value to a type

**Idea.** In a module, a type stands beside a value. A function on modules makes the new type only from the old type. So all types are
known before the run, and values can come late.

**Structure.** Two layers, and things that go through a row of machines. Each line stays in its layer or goes down. So the
upper layer can be finished first, for any number of machines, and nothing that comes later can change it. What stays the same: the
type of the result, for each value of the same type. The paper of 1990 writes a function as two parts. The first part takes the type,
and the second part takes the type and the value ([the paper](https://www.cs.cmu.edu/~crary/819-f09/HarperEtal89.pdf), calculated, part,
a bad scan).

**Usual errors.**

- "The type is still there in the run." Of 214 records of errors with generics in Java, 74 were about types that are gone in the run.
  This was the largest group ([the study](https://www.preprints.org/manuscript/202610.2801), measured, part: a preprint, and it does
  not give the number of students).
- Most of 34 engineers and 17 students did not expect that a written type is not checked in the run, and they did not like it. With 90
  paid people from the web, the result was weaker: 30 liked it and 43 did not ([the
  survey](https://par.nsf.gov/servlets/purl/10106030), measured, part: it asks for wishes, not for understanding).
- "Code in a type runs." TypeScript does not permit a call there, because of the "trap of writing code you think is executing, but
  isn't" ([the manual](https://www.typescriptlang.org/docs/handbook/2/typeof-types.html), practice).
- "I can pick a type in the run." A person asked this for Zig. The answers were a branch for each type, or one value with a mark
  that says which type it has ([the question](https://ziggit.dev/t/can-you-select-between-a-set-of-comptime-types-at-runtime/4526),
  practice, one person).
- "The value is not known, so the type is not known." And "each choice in the run is bad". Both are our own guess. The two kinds of file in
  the scene separate them.
- "An arrow means that one thing becomes the other one." 20% of 128 answers of students read the arrow from DNA to RNA this way ([the
  study](https://pmc.ncbi.nlm.nih.gov/articles/PMC4041510), measured, part, another field). So a line goes into a tile with a name, and
  there is no arrow from a type to its value.

**Candidates.**

- Before the search: two rows and a box, with a line from type to type, from value to value, and from the type down to the value.
  Fails for "list of": the line down is not there.
- **A. Two rows and a box with two halves, two lines, and a cut** ([sketch](halves.svg)). Passes. Its weak point: the idea is a line that
  is not there. So the scene cuts the box where a line would be, and later it draws the wrong line. The picture can also suggest that the
  halves know nothing of each other. A note says that a value may use a type.
- B. A table with its columns above and its rows below ([sketch](table.svg)). Passes for a person who knows SQL. The columns of
  the result are known before the rows. Fails as the only picture: the names of the columns move, and not always the types. And a table has
  many rows, but a module has one value.
- C. One module becomes two files, one with types and one with values. TypeScript writes these files. We changed 7 into 8: the file with types
  stayed the same in each byte (calculated, TypeScript 7.1.2). Fails for a plain constant without a written type: then the file with types has the 7 in it. In
  an object, the type is `number`, and the file stays the same.
- D. A start line: "before the run" at the left, "in the run" at the right. Fails: it shows a time, not a reason. The 7 in the
  code is there before the run, too.
- E. A closed lid on the type: "some type". This is the way of OCaml. Passes for one of the three answers only. It is a note in the scene.
- F. Two runs side by side, with the same type and two values. In security, a picture with two runs shows that a secret does not change what
  everybody sees ([slides](https://www.cs.cornell.edu/courses/cs5430/2018sp/lectures/19-iflow/iflow.pdf), practice, only the text).
  Fails as a reason: it is a test. Of all 256 maps on the four modules, 192 break the rule. The step from 7 to 9 finds 128 of
  them (calculated). The scene has this test as one step.
- G. A pair of formulas, as in the papers. Passes for a reader of formulas only. The idea is one letter that is not there.

**Evidence.** Calculated: the eight cases above. A change of the value never changes the type of the result. All 256 maps from the four modules to
the four modules: 64 keep the rule. In the paper of 1990, added rules split each function. A theorem says that the calculus
with these rules only extends the calculus without them, by definitions (part, a bad scan).

The rule is a decision of a language and not a law:

- A module can look at the state of the world and become a different module for each result. Then its type part is not known before the
  run. The authors of a paper about ML modules keep such modules apart ([the paper](https://people.mpi-sws.org/%7Edreyer/papers/thoms/popl.pdf), argument, part).
- OCaml can pick a module in the run, for example by a word from the command line. The compiler must know the type of the module at this
  place: the person writes it, or the code around it says it ([the manual](https://ocaml.org/manual/5.5/firstclassmodules.html), practice). The type inside then has no name outside.
- 1ML picks a module with a normal "if". It needs a written type there. The same paper says that normal ML modules cannot do this ([the
  paper](https://www.cs.tufts.edu/~nr/cs257/archive/andreas-rossberg/1ml-jfp.pdf), argument, part).
- TypeScript gives the choice the type "one or the other". But a simple generic "list of" does not accept this choice, if nobody writes the type
  "int or text" (calculated, TypeScript 6.0.3 and 7.1.2). C++ and Rust refuse the choice (calculated, one form of each).
- With dependent types, a type may use a value. Zig allows it for values that are known before the run ([a
  guide](https://zig.guide/language-basics/comptime/), practice).
- For tables: "most SQL engines" must know the names and types of all columns "at the start of a query" ([the manual of
  DuckDB](https://duckdb.org/docs/2.0/internals/pivot), practice). In PostgreSQL, a person must write the names: in the query, in a view, or in a function ([the
  manual](https://www.postgresql.org/docs/15/tablefunc.html), practice). SQL Server shows only a written list ([the
  manual](https://learn.microsoft.com/en-us/sql/t-sql/queries/from-using-pivot-and-unpivot), practice). DuckDB can find them
  with a query of its own before the main query, but not in a view (calculated, version 2.0.1). Snowflake can do it, too ([the
  manual](https://docs.snowflake.com/en/sql-reference/constructs/pivot), practice).

Measured, but indirect:

- A new chapter about ownership in Rust, with pictures of what the compiler permits, moved the average result of a test from 48% to
  57% (177 people before, 165 after) ([the
  paper](https://cs.brown.edu/~sk/Publications/Papers/Published/cgk-grounded-model-rust-ownership/paper.pdf), measured, part). It tests
  the full chapter, not the picture, and the groups were not random. Of 36 learners before that, many knew why the compiler refuses, but not
  what goes wrong in the run. So the scene shows the two runs first and the refusal after them.
- 43 students looked for code that a preprocessor removes. With a color behind it, two search tasks were 43% and 25% faster. In four
  other tasks three had no difference, and one was 35% slower. The answers were not better ([the
  study](https://www.se.cs.uni-saarland.de/publications/docs/ESE2012.pdf), measured, part). So the two colors help to find the halves. They do
  not explain the rule.
- 22 people read code with and without types. They did not look more often at the lines with types ([the
  study](https://arxiv.org/pdf/2602.04824), measured, part). So something must happen to a type before a person looks at it.

**Recommendation.** A, with B as the last example. In A, the reason can be seen: the cut goes through no line. Then the wrong line comes, and
the upper half has a question mark. B shows the same rule in a language that the person uses each day. The evidence is an argument
and our own counts.

At the end, the person picks the module, its value and the function, or gives the choice to the file. The type of the result is cream only
if it is known before the run.

### What the scene must not say

- "The two halves know nothing of each other." The value half may use the type.
- "A type can never depend on a value." In some languages it can. The scene "one in each column" has such types.
- "Each language refuses." Standard ML does. OCaml can hide the type, and TypeScript says "int or text".
- "If the value is not known, the type is not known." The first file shows the opposite.
- "If the file picks, no type is known." With "as text" it is known.
- "The compiler finds a wrong value in the file." It checks the code. It does not see the file.
- "The 7 is known only in the run." It stands in the code. The value from the file is known only in the run.
- "A change of the type always changes both halves." It is true for "list of".
- "No database can do it." DuckDB and Snowflake can. They need to read the rows first.
- "A hidden type means that the run picked it." A person can also hide a type to protect a module.
