---
section: Database System Concepts, 7th edition, sections 11.3.1 and 11.3.2 (pages 529 to 533)
scenes: [all-is-a-place]
date: 2026-12-31
---

# Data cube: "all" is one more place: how to draw it

**Question.** What does "all" mean in a data cube?
**Answer.** "All" is one more place in each direction, and the number there is the sum along this direction.

This is one small idea, so one maker did the three parts of the research, with one limit for all of them.
Programs opened the pages and gave quotes. The conditions of the idea come from notes that another reader made
with the book. The sentences of the scene are not compared with the pages yet.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. "All" is one more place | A sheet with rows and columns for each day. For each direction, the numbers slide one after the other into one more place, and the sum there grows: one more column, one more row, one more sheet | The size of the cube and the value "all": a paper. That layers help with a block: observations with pupils. That this picture teaches better: argument | Chosen: the sheets, and not a block in 3D. The owner left the choice to the recommendation, and can still change it |

**No study was found that compares two pictures of a data cube.** One teaching report says that students did not
understand the empty values in the total rows. It gives no numbers.

What the research changed:

- The first plan was a stack of sheets, and only the front one is visible. But the three directions are equal: "all"
  comes in the same way in each one. So all sheets are visible side by side, and the same motion comes three times.
- New is the question about one cup. It is in 8 of the 36 places. This shows the structure, and also the error of
  a person who adds the whole result.

### Example data

The data is our own: the cups that a small shop sold.

| | Monday, hot | Monday, cold | Tuesday, hot | Tuesday, cold |
| --- | --- | --- | --- | --- |
| tea | 3 | 1 | 2 | 1 |
| coffee | 5 | 9 | 8 | 2 |
| milk | 4 | 5 | 6 | 2 |

With "all" in each direction:

| | Mon hot | Mon cold | Mon all | Tue hot | Tue cold | Tue all | all hot | all cold | all all |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tea | 3 | 1 | **4** | 2 | 1 | **3** | **5** | **2** | **7** |
| coffee | 5 | 9 | **14** | 8 | 2 | **10** | **13** | **11** | **24** |
| milk | 4 | 5 | **9** | 6 | 2 | **8** | **10** | **7** | **17** |
| all | **12** | **15** | **27** | **16** | **5** | **21** | **28** | **20** | **48** |

3 x 2 x 2 = 12 numbers become 4 x 3 x 3 = 36. Of the 24 new ones, 16 have one "all", 7 have two, and one has three.
All 36 numbers together give 384 = 8 x 48.

## Idea 1: "All" is one more place

**Idea.** In a data cube, each dimension gets one more value: "all". In a cube of sums, a place with "all" holds
the sum along that dimension. So each total has an address of the same form as each detail.

**Structure.** Without the words of the topic: a product of small lists, and one number for each address. Each list
gets one more entry. The number at this entry is the sum over the other entries of the list. Objects: the lists, the
addresses, the numbers. Operations: add up along one list; take an address; go from one entry to "all" and back.
The same: the total, and the result of two sums in the other order. Each first number is in all addresses that have
its own entry or "all" at each list: 2 x 2 x 2 = 8 for three lists.

**Usual errors.**

- The empty value in a total row is read as "not known". In a report about teaching with real tools, "the majority
  of the students were surprised at all the null values" and "could not understand why the null values were there"
  ([Byrne and Ansari 2012](https://uhra.herts.ac.uk/id/eprint/13789/1/ROLAPBMB.pdf), practice, whole text; no
  number of students). An article for programmers says the same: the empty values "are intended to mean 'all' rather
  than 'unknown'"
  ([Simple Talk](https://www.red-gate.com/simple-talk/sql/t-sql-programming/questions-about-cube,-rollup-and-grouping-sets-that-you-were-too-shy-to-ask),
  practice, whole text).
- The total rows are added again. The same article warns of "seriously inflated results".
- `rollup` is taken for `cube`: "ROLLUP gives me all possible totals"
  ([a programmer about the own error](https://dev.to/mazinocodes/rollup-vs-cube-how-i-finally-understood-sql-subtotals-4a49),
  practice, one person). `rollup` with n columns gives n + 1 kinds of rows, and `cube` gives 2^n.
- A sum is split back. From 7 cups of tea, nobody can know the four numbers.
- An average with "all" is made from the averages. It needs the sums and the counts. The scene `sums-of-sums` shows
  this.

**Candidates.**

- Before the search: a stack of sheets, one for each day, with one sheet in front. Passes for "the last sheet is
  the sum of the sheets before". The other sheets are hidden, so nobody sees the eight places of one cup.
- Sheets side by side: `sheets.svg`. Passes.
  - Each number is visible, and its address is a sheet, a row and a column.
  - The same motion comes three times: along the columns, along the rows, along the sheets.
  - The parts of a total light up together. The eight places of one cup make the same small pattern two times.
- A block in 3D: `block.svg`. Passes for "three equal directions". From one side, 12 of the 36 cells have no visible
  face, and only 12 show their number. To read it, a person must open it into layers, and this is the first picture.
- One flat table with a row for each place, as a database gives it. Passes for the form of the result. 36 rows are
  too many, and nobody sees which rows a total adds.
- The eight kinds of groups as points, with a line where one "all" is new. Passes for "which totals exist". It has
  no cells and no numbers.

Attack on the sheets:

- The three directions do not look equal: two are inside a sheet, and one goes from sheet to sheet. The motion and
  the words are the same for all three.
- A fourth dimension has no place. The rule 2 x 2 x 2 goes on, but the picture does not.
- The example has a number at each place. In real data, many places are empty, and the cube has only the rows that
  exist. The size 4 x 3 x 3 is then the largest possible one.
- A null in the data itself looks the same as the null for "all". SQL has the function `grouping()` for this. The
  scene has no such null.
- "All" means: all of the values in the data, not all possible values.
- Order of the entries: tea, coffee and milk have no order. Only "all" has a fixed place at the end.

**Evidence.**

- Calculated: all numbers above, also with a database program that makes the eight groups. 36 places, 384 = 8 x 48.
- The paper that made this operation adds one value: "The extra value in each domain is ALL". The size of the result
  is the product of (Ci + 1), and "Each ALL value really represents a set"
  ([Gray and others](https://arxiv.org/pdf/cs/0701155), read in part). It also describes the full picture: "The 3D
  data cube is a cube with three intersecting 2D cross tabs".
- Layers help with a block of cubes: pupils who understand the block as a whole "use layering strategies", and others
  see "an uncoordinated set of faces"
  ([Battista and Clements 1996](https://researchconnect.suny.edu/en/publications/students-understanding-of-three-dimensional-rectangular-arrays-of/),
  measured, abstract only, no numbers there).
- In a study with 13 pupils from 11 to 15 years, all gave a wrong number of cubes for a solid block at first. With
  questions about its layers, six of them found the number
  ([Finesilver 2017](https://kclpure.kcl.ac.uk/ws/files/67257027/Finesilver_2017_3DArrays_MTL_acceptedauthormanuscript.pdf),
  measured, read in part; pupils and real blocks, so indirect for this picture).
- Flat tables with a total row and a total column are usual. In a small search, no page showed three directions as
  sheets side by side with the same motion for each one.

**Check.** A second reader, a program, made all 36 numbers again with a database program, and compared the quotes with
the web pages. As a new reader of the scene, it answered all questions from the pictures. It found that the scene
never said the address of its main example, that the third motion looked broken, because empty boxes moved over the
numbers, and that a click on a first number shows no parts. Now the note says "tea, all, all", the numbers move with
their boxes, one after the other, and the last step names both kinds of clicks.

**Recommendation.** The sheets. First 12 numbers on two sheets. Then "all" comes three times: hot and cold slide
into one more column, the three drinks into one more row, Monday and Tuesday into one more sheet. Each number comes
alone, and the sum at the new place grows. Now a total has an address, too: tea, all, all. The scene asks how many of
the 36 numbers grow with one more hot tea on Monday: 8. So nobody must add the whole result: it gives 384 cups and not
48. The person clicks a total and sees its parts, or one of the first numbers and sees its totals.
