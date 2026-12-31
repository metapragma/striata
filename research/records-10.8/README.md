---
section: Advanced Topics in Types and Programming Languages, section 10.8, pages 460 to 465 and 478 to 482
scenes: [the-rest]
date: 2026-12-31
---

# Rows: how to draw a type with one name for all other fields

**The question of the scene.** How can the type of a function keep fields that it does not know?

**The answer.** It names one field, and gives one name to all other fields. The same name is in the input and in the output, so the compiler knows that the other fields stay as they are.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. One field, and a name for the rest | Two cards, one for the input and one for the output, with one row for each name of a field. A present field is a tile with its type. An absent field is an empty place. A place that can be both has its own mark. All other fields together are one closed tile with a name, on both cards, and a line goes from one to the other. At a use, the closed tile opens, and its fields stay in one frame | Argument from the structure. A paper describes a record as a box with a place for each name. No test with learners | **Open: the cards, a strip with columns, or a cable.** The maker of the scene chose the cards, not the owner |

**No study was found about learners and this idea**, and no study that tests a picture of it. The recommendation is a reason, not proof.

What the research changed:

- The first plan had the names side by side, as a strip with columns. The cards have the names one below the other. A person reads "name, type" in each row, as in real data, and the input is at the left and the output at the right, as in the code (argument, ours). A stack also has the correct direction then.
- "Set a field" is a main example now, and not only "read a field". If a function only reads, a type that says "at least this field" is enough. The loss of the other fields shows only when the function gives a record back.
- The shortest way to write the function in TypeScript has a wrong type in one case (see Example data). So the scene shows the type that is right.
- The value has the same form as the type: `{ id, ...rest }` in the code, and "one field and the rest" in the type. A programmer knows the first one.

## Example data

Our own function. It sets one field and keeps the others:

```
setId = (x) => ({ ...x, id: 1 })

setId({ city: "Rio" })          gives { city: "Rio", id: 1 }
setId({ id: "a7", size: 3 })    gives { id: 1, size: 3 }
```

The order of the fields has no meaning. A record type says for each name: present with a type, or absent. The rows are `id`, `city`, `size` and one row for all names after that. In our two records, all of these are absent.

| Type of `setId` | The first record | The second record |
| --- | --- | --- |
| Exact: only `city` in, `id` and `city` out | It fits, and the type of the result is right | Refused |
| At least: any record in, a record with at least `id` out | It fits, but `city` is lost for the compiler | It fits, but `size` is lost |
| A name R for all other fields, in and out | R is `city: text`, and all others absent | R is `size: int`, and all others absent |

"Exact" is for a language that has exact record types. TypeScript has none: there, a type with `city` also takes a variable that has more fields.

In the last step, a person changes the fields of two records and chooses the type of the function. We counted what each type is worth. A program calls `setId` with one record and then reads one field of the result. A record has `id` (absent or text), `city` (absent or text) and `size` (absent or int): 8 records. With 3 fields to read, these are 24 programs. 16 of them run well. In the other 8, the field is not there. JavaScript then gives `undefined` and no error. We count this as "does not run well".

| Type of `setId` | Passes | of these fail | Refused | of these run well |
| --- | --- | --- | --- | --- |
| Exact, for the first record | 2 | 0 | 22 | 14 |
| At least | 8 | 0 | 16 | 8 |
| A name for the rest | 16 | 0 | 8 | 0 |

"A name for the rest" has no error in either direction for these 24 programs. This is not true for each program.

**Set and read are different.** In this type system, `setId` works if `id` is present, also with another type, and if it is absent. The library for records of the language PureScript has one operation for a new field, `insert`, and another one for a field that is there, `set` ([PureScript](https://pursuit.purescript.org/packages/purescript-record/4.0.0/docs/Record), practice, part). A function that reads `id` needs it. The scene has such a function, `trimId = (x) => ({ ...x, id: x.id.trim() })`: 4 of the 8 records fit, because `id` must be a text. Without this check, the program stops with an error if there is no `id`. So the place of `id` in the input needs two different marks: "any type, or absent" for `setId`, and "text" for a function that reads it.

**The order of the steps.** The function and its two records; the types with a place for each name; the type "exact"; the type "at least"; the question what is missing; the name for the rest, and set against read; a stack; and the step in which a person tries it.

**A stack.** An operation `add` of a simple machine takes two numbers from the top of a stack and leaves one: `int, int, S` becomes `int, S`. S is one name for all that lies below. A stack is a list with an order, and a record has names and no order. What is equal is only the name for the rest.

### The same in TypeScript

We gave these forms to the TypeScript compiler with its strict checks:

- `(x: {}): { id: number } => ({ ...x, id: 1 })` is "at least". The compiler then refuses `.city` on the result: this field does not exist on the type.
- `<T extends object>(x: T) => ({ ...x, id: 1 })` gives the type "T and `{ id: number }`". T is the whole record here. For the first record this is right. For the second record, `id` must be a text and a number, so the type of `id` is `never`. The compiler then refuses `.id.toFixed()`, which runs well, and it accepts `.id` as a text, which is wrong. The authors of the compiler describe that the types of a generic spread are combined and not replaced ([TypeScript](https://github.com/microsoft/TypeScript/pull/28234), practice).
- `<T extends object>(x: T): Omit<T, "id"> & { id: number } => ({ ...x, id: 1 })` is right for both. `Omit<T, "id">` is the rest R of our picture.
- `{ id: 1, ...x }` is an error in the code: the old `id` wins. The compiler accepts this code, also with the right type.

### What is left out

- **How a compiler finds R.** Two records with a rest can be made equal: each rest then holds what only the other side names, and both get one new name for what is still not known. This is a scene of its own, "fill the gaps".
- **The place of the fields in memory.** If a function does not know the other fields, it also does not know where they are. Compilers have different answers. The scene says in one note that this is another question.
- **Records that are values of one of several kinds** (variants). They have the same types with rows, but another picture.
- **Subtypes.** "At least" is the only thing from this topic. Rows and subtypes can also be used together.

### How to read this file

- The pages were read with a tool that gives parts of the text, and not the pictures. "Part" means that we did not read each line. If a page has a drawing, we know only the words about it.
- "Calculated" means that a small program of ours ran the 24 programs and also checked them with the three types.

## Idea 1: One field, and a name for the rest

**Idea.** A function changes one field of a record and keeps all others. It does not know which others there are. A type can say this if it gives one name to all other fields, and uses this name for the input and for the output.

**Structure.** A record type is a function from names to "present with a type" or "absent". There are infinitely many names. In a record without R, only a finite number of them are present, and all others are absent. In a type with R, the others are not known. The operation changes the entry of one name. All other entries stay the same, and they stay the same together. So the picture needs three things: one place for each name, a place for "all others", and one closed object that stands for many places at the same time. Two marks look alike, but they are different. "All others are absent" is known. "The others are R" is not known. The names have no order.

What stays the same: the rest is the same object at the left and at the right, in each use.

**Usual errors.**

- "If the function takes each record, the result still has all fields." It has them when the program runs, but a type "at least" has lost them. A paper from 2025 has this in its first section: the type of one function from the logger of the language Elixir has three dots for the other fields, and the type does not say that the dots in the output are the same fields as in the input ([paper](https://www.irif.fr/~gc/papers/oopsla25.pdf), practice, part).
- The same error with values: a program reads data, changes one field and writes the data back, and the fields that it does not know are gone. A widely used data format did this at the start of its third version, and its makers changed it back later ([a text about it](https://kmcd.dev/posts/protobuf-unknown-fields/), practice). The makers of a browser describe the same problem with old programs, and the same solution: keep the unknown part and write it back ([Chromium](https://www.chromium.org/developers/design-documents/sync/old-sync-clients-data-override-protection), practice). No numbers were found.
- "Row types are the same as subtypes." Two texts for programmers were written against this ([one](https://dev.to/maxheiber/subtyping-loses-information-row-polymorphism-does-not-2mb9), [two](https://brianmckenna.org/blog/row_polymorphism_isnt_subtyping), practice). This shows that people ask it, not how many are wrong.

**Candidates.**

- Before the search: a strip with one column for each name, the input above and the output below, and straight lines for all columns that stay. Passes. The next one has the same structure and is easier to read (argument, ours), so this one has no sketch.
- Two cards with one row for each name, the input at the left and the output at the right. A present field is a tile, an absent field is an empty place, and the rest is one closed tile over all other rows. At a use, the closed tile opens into its rows. "All others absent" is one more empty place, so it does not look like R. "At least" has no tile for the others, but the words "not known". Against it: the rows have an order, and the names have none. So the order of the names must not have a meaning in the scene. And a closed tile beside the names `city` and `size` shows names that the function does not know. So these names are not there before a use. Passes.
- A cable: each field is a wire, and the function lets the cable with all other wires go through. It says "goes through" very well, and wires are in the scene `wires-only`. A function that reads `id` can have a socket for it. Against it: an absent field is no wire. So in the cable, "all others absent" and "not known" look the same, and this is a point where people make errors. The cable also shows how many wires are in it, but the function does not know this. Passes for the question "What happens to the other fields?".
- The type as text: `{ id: any | R } → { id: int | R }`. This is how it is written, and the two R are the idea. Here, "any" means: present with any type, or absent. It does not show what R is at a use, and the bar has another meaning in TypeScript. Passes for the question "How do I write it?".
- Sets of records, one in the other: all records with `id` in all records. Fails: this is the picture of "at least". The set does not say that the output has the same other fields as the input.
- Pieces of a puzzle, where the form of the edge is the type. A thesis draws lists, functions and pairs with such forms, but no records, and only its author and the advisor used it ([thesis](https://cs.wellesley.edu/~tinkerblocks/vasek-thesis.pdf), practice, part). Fails: each name would need its own form of the edge.

**Evidence.**

- Practice, near our picture: an early paper about these types, which builds on the row variables of Wand, gives each name a place in the record. A place that is not used is also described in the type, with a mark for absent. A row variable stands for all fields that the type does not name ([Rémy](https://www.cs.tufts.edu/~nr/cs257/archive/didier-remy/type-checking-records.pdf), the figures not seen). It has no closed object that opens.
- Practice: the notes of a university course have present and absent as marks at each name, and a table with the part that is named and the part with all others. They have no drawing ([Cambridge](https://www.cl.cam.ac.uk/teaching/1415/L28/rows.pdf)).
- Practice, for the step about the stack: a paper about types for machine code gives a name to the end of the type of the stack. In its first form, a function returns with the same stack as at its start. In a later form, the arguments are taken away, and only the rest must be the same. Our `add` is like the second form ([paper](https://www.cs.princeton.edu/~dpw/papers/stal-extended.pdf), part).
- Practice, against another simple way, "T and `{ id: int }`": in the type system of the paper from 2025, it fails if a field is added, removed or gets another type. In TypeScript, our test shows the error only for a field that had another type.
- Practice: one interface draws types and proofs as connectors with a form. Its page reports a user study of a puzzle game about proofs, compared with pen and paper, without numbers ([Polymorphic Blocks](https://www.cs.cornell.edu/~lerner/poly-blocks.html), the paper not read). It says nothing about records.
- Calculated, ours: the tables above, and the forms for the TypeScript compiler.

**Recommendation.** The two cards. Each name has a place, so "present", "absent" and "not known" look different, and this is the point where people make errors. The operation is one row that changes, and one closed tile that is the same on both cards. It is flat: one direction has the names, and the other one has the input and the output. The first steps show values, then types. The two weak types come before the good one: "exact" refuses good programs, and "at least" forgets fields. A stack is a short step near the end, because the same kind of name stands for all that lies below.

The two sketches use the data of this file:

![Two cards with one row for each name. The rest is one closed tile R, and it opens at each use](cards.svg)

![Each field is a wire. The function changes one wire, and a cable with all other wires goes through](cable.svg)
