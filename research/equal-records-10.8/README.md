---
section: Advanced Topics in Types and Programming Languages, section 10.8, pages 474 to 477
scenes: [fill-the-gaps]
date: 2026-12-31
---

# Rows: how to draw two types that must be equal, if each one has a rest

**The question of the scene.** How can two types be equal if each one names a different field?

**The answer.** The rest of each type holds what only the other type names. For all fields that nobody names, both types get one new rest.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. Each rest holds what only the other side names | The cards of the scene `the-rest`: one row for each name, one column for each type. The fields that no type names are in the middle row. So the rest R of the left type and the rest S of the right type are each one closed tile. The tiles open. The field `city` goes to the left, and the field `id` goes to the right. In the middle row, one tile T lies over both columns | Argument from the structure, and a calculation with all 64 pairs of types. No test with learners | **Open: the cards, or two cards with holes, one over the other.** The maker of the scene chose the cards, not the owner |

**No study was found about learners and this idea**, and we know of no drawing of it on the pages that we read. The recommendation is a reason, not proof.

What the research changed:

- The names have no order. So we can put the row for all other names in the middle, between `id` and `city`. Then each rest is one tile without a gap. In the order `id`, `city`, "others", the rest S would be in two parts.
- The first plan started with an equation between two types. A programmer never writes this equation. The scene now starts with a program that makes it: one `x` goes to two functions.
- At the end, the two cards can become one card, the type of `x`. This was the proposal of the reader who checked this file.
- The case "one type has no rest" is a step of its own. People confuse a type with a rest and a type without one (see "Usual errors").

## Example data

Our own program. One value goes to two functions, and each of them reads another field:

```
nextId = (x) => x.id + 1
loud   = (x) => x.city.toUpperCase()

pair   = (x) => [nextId(x), loud(x)]
```

`nextId` needs a record with `id: int`, and all others are the rest R. `loud` needs a record with `city: text`, and all others are the rest S. In `pair`, there is only one `x`. In a language with this kind of rest and without subtypes, the two types must then be equal. TypeScript asks less: `x` must only fit both.

| Name | Type for `nextId` | Type for `loud` | So |
| --- | --- | --- | --- |
| `id` | int | in S | S holds `id: int` |
| `city` | in R | text | R holds `city: text` |
| all others | in R | in S | R and S hold the same: one new rest T |

The result: `x` has an `id`, a `city`, and a rest T. With the record `{ id: 7, city: "Rio", size: 3 }`, T is `size: int`, and all others are absent.

**Without a rest.** If `nextId` takes only a record with `id` and nothing else, `city` is absent at the left and a text at the right. No type is both. This is an error only because the field is absent there. It is not an error that the left type does not name the field.

**All pairs of types.** A type names `id` or not, names `city` or not, and has a rest or not. These are 8 types for each side, and 64 pairs. We calculated them in two ways: with the rule "each rest takes what only the other side names", and with a list of all records with three names (each name is absent, an int or a text: 27 records). The two ways agree for each pair.

| Rests | Pairs | They can be equal | Error |
| --- | --- | --- | --- |
| Both have a rest | 16 | 16 | 0 |
| One has a rest | 32 | 18 | 14 |
| None has a rest | 16 | 4 | 12 |

For the pair of the program, 9 of the 27 records are in the left type, 9 are in the right type, and 3 are in both. These 3 are the records of the type with T. So the new rest loses nothing: it says neither more nor less than the two types together.

In the 18 pairs with only one rest, no rest is left at the end. All other fields are absent then.

**The last step.** Each function needs the field that it reads. So the left type always names `id`, and the right type always names `city`. A person changes the other two parts of each type: the other field, and the rest. These are 4 types for each side, and 16 of the 64 pairs:

| Rests | Pairs | They can be equal | Error |
| --- | --- | --- | --- |
| Both have a rest | 4 | 4 | 0 |
| One has a rest | 8 | 4 | 4 |
| None has a rest | 4 | 1 | 3 |

**The order of the steps.** The program, and its two types; why they must be equal; the question what S must hold; the two fields go to the other side; one new rest T; a record goes in, and T opens; the same with a type without a rest; and the step in which a person tries it.

### The same in TypeScript

We gave these forms to the TypeScript compiler with its strict checks:

- `pair = (x: { id: number } & { city: string }) => [nextId(x), loud(x)]` passes. The sign `&` puts the two demands together. TypeScript has no name for the rest here: a variable with more fields goes in. A record that is written in the call itself does not go in: there, TypeScript refuses names that the type does not have. So the scene puts the record in a variable first.
- If the type of `x` in `nextId` is `{ id: number }`, `pair` passes, too. A type of TypeScript permits more fields, so it is not a type without a rest. The scene says this in a note, because its error does not exist in TypeScript.
- Without a type for `x`, the strict check refuses `pair`. TypeScript does not find the type of a parameter from its uses. Languages with this kind of rest can find it: PureScript for records ([documentation](https://github.com/purescript/documentation/blob/master/language/Types.md), practice, part) and OCaml for objects ([manual](https://ocaml.org/manual/objectexamples.html), practice, part). There, a list has only values of one type, so `pair` must give a tuple.

### What is left out

- **The same field on both sides.** Its two types must be equal, too. This is the scene `weld-down`.
- **The same rest on both sides.** One branch adds a new `id` to a record, and the other branch adds a new `city` to the same record. The types are `{ id: int | R }` and `{ city: text | R }`. R would need a `city`, because the right type has one. But R is also the rest of the right type, and there it must have no `city`. So no R is right. A paper shows that a simple algorithm does not stop here, and gives the check that stops it ([Leijen](https://microsoft.com/en-us/research/wp-content/uploads/2016/02/scopedlabels.pdf), practice, part). This is one more idea, so it is not in the scene.
- **Records in which one name can be there two times.** The same paper has them. In our picture, each name has one place.
- **What the rest stands for at a call.** This is the scene `the-rest`.

### How to read this file

- The pages were read with a tool that gives the text or a part of it. The tool reports no drawing on these pages, but we did not see the pages themselves. "Part" means that we did not read each line.
- "Calculated" means that a small program of ours compared the two ways for all 64 pairs.

## Idea 1: Each rest holds what only the other side names

**Idea.** Two record types with a rest can be equal if each rest holds the fields that only the other type names. For all fields that no type names, both get one new rest.

**Structure.** A type with a rest is a function from names to entries that is known at a few names and has one unknown part for all others. Two such functions must be equal at each name. There are four kinds of names: only the left type names it, only the right type names it, both name it, or none names it. For the first two kinds, the known entry goes to the other side. For the third kind, the two entries must be equal. For the last kind, both unknown parts must be the same, and this is one new unknown part. If a side has no rest, "absent" is a known entry for all names that it does not name.

What stays the same: the entry that a type names itself does not change. Only the rests get smaller. The order of the names has no meaning.

**Usual errors.**

- People expect that a type without a rest takes a larger record. In a forum of the language Elm, a person wrote a parameter as a record without a rest, gave it a record with one more field, and asked why the compiler does not permit a "bigger record". The answer was a parameter with a rest ([forum](https://discourse.elm-lang.org/t/understanding-extensible-records/4709), practice).
- People read a type with a rest as "adds a field". Another person in this forum thought so, and got the answer that the type does not add the field, but only fits records that have it ([forum](https://discourse.elm-lang.org/t/compiler-trips-up-on-extensible-records/5623), practice, part). These are two persons, not a count.
- "The two types name different fields, so they cannot be equal." This is our own guess of an error (argument). It is right only if one type has no rest. The question of the scene starts here.

**Candidates.**

- Before the search: two strips, one above the other, with a column for each name. Passes. It is the next one, turned by a quarter. The scene `the-rest` uses the cards, so this one has no sketch.
- The cards: one row for each name, one column for each type, and all other names in the middle row. Each rest is one closed tile. The tile opens, and the field of the other side goes in along its row. At the end, T is one tile over both columns: one object with one name, and not two that look alike. Against it: with three names, no single order of the rows is good for all types (calculated). So the last step stays with two names. Passes.
- Two cards with holes, one over the other: where one card has a hole, a person sees the other card. What is a hole in both stays open. It is short, and the result comes in one motion. Against it: a hole looks like an absent field, but it means "not known". The scene `the-rest` has a dark place for an absent field, so the same mark would have the opposite meaning. Also, the upper card covers the hole of the other rest, and T has no object of its own. Passes for the question "Which fields does `x` have at the end?".
- The two types as text with an equation, and each step as a new line. This is how the pages that we read do it. Passes for the question "How do I calculate it?". It hides that the names have no order, and that T is the same thing on both sides.
- Two sets of records that overlap. The records in both sets are the right ones, and the calculation uses this. Fails: the picture shows no field, so it cannot show what a rest holds.
- The graph of `weld-down`, with a node for each field. Fails: T is in neither of the two graphs. The picture would need a new tile, but in `weld-down` tiles only join.

**Evidence.**

- Practice: a text for programmers divides the work into four cases, by which side misses a field. For the case "both miss a field", it makes new rows with the missing fields, and they share a rest ([Bernstein](https://bernsteinbear.com/blog/row-poly/)). This is our rule. 
- Practice: a paper about records takes one name at a time. It makes the rest of the other side longer by this name and a new unknown rest ([Leijen](https://microsoft.com/en-us/research/wp-content/uploads/2016/02/scopedlabels.pdf), part). At the end it is the same. For a person, all names at once is shorter.
- Practice: notes of a university course write a record type as a part with names and one variable for all others ([Cambridge](https://www.cl.cam.ac.uk/teaching/1415/L28/rows.pdf)). They say that a variation of the usual algorithm finds the types, but they do not show how it works for two types with a rest.
- Measured, indirect: 16 students had 34.4% wrong answers with colored pictures of types, and 34.2% with text. 714 people had 96.9% right answers with a picture and 94.6% without it, and the gain was clear only for beginners. The sources are in `research/unification-10.6/README.md`. We found no records in the pictures of the second study.
- Calculated, ours: the table of the 64 pairs, and the forms for the TypeScript compiler.

**Recommendation.** The cards. They continue the picture of `the-rest`, the operation is one motion along a row, and the end has one object for "the same rest". If a type has no rest, each name that it does not name is an empty place, as in `the-rest`. An error is a row with a type on one side and an empty place on the other side. The picture is flat: one direction has the names, and the other one has the two types.

The two sketches use the data of this file:

![One row for each name, one column for each type. Each rest opens and takes the field of the other side, and one tile T lies over both columns](gaps.svg)

![Two cards with holes, one over the other. A hole shows what the other card has](holes.svg)
