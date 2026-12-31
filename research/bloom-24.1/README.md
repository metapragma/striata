---
section: Database System Concepts, 7th edition, section 24.1 (pages 1175 to 1176), with 24.2.4.2 (page 1181)
scenes: [surely-not]
date: 2026-12-31
---

# Bloom filter: how to draw "surely not, or perhaps"

This is one small idea, so one maker did the three parts of the research, with one limit for all of
them. Programs opened the pages and gave quotes.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. Surely not, or perhaps | The three numbers of each name stand in a line, each one over the cell with the same number. The row of cells is below all lines | Calculated: the rule has no exception, and the numbers are exact. Argument that it is clear, with one indirect result about reasoning | **Chosen: the numbers over the cells**. The owner left the choice to the recommendation, and can still change it |

**No study was found in which learners use a Bloom filter.** Three searches found lectures, blog
posts and demos, and no test with people. The recommendation is a reason, not a proof.

What the research changed:

- The first picture had three lines from each name to its cells. With four names, 27 pairs of these
  lines cross. If the numbers of a name stand over the cells, no line is needed to add a name.
- The usual picture shows that all three cells are full. It often does not show who filled them.
  This is the reason for the word "perhaps", so the scene must show it, but only after the question:
  the row itself does not know it.
- The hard part is not the row. It is the conclusion. From "a name in the list has three full
  cells", many people conclude that three full cells mean "in the list". Some people do not see that
  one empty cell is a proof. So the scene asks about the three full cells, and it says the reason
  for the empty cell in words.
- The often used formula for the false alarms is a little too low for a short row like ours. So the
  scene counts in its own row, and names a rate only for a long row.

### Example data

The data is our own. A fixed calculation with the letters gives each name three numbers from 1 to
16. It is the hash function FNV-1a with 32 bits, for the text "1Ada", "2Ada" and "3Ada". Then the
upper half is mixed into the lower half, and the last 4 bits give the number.

| Name | Three numbers | Full cells after it is added | Names not in the list with three full cells |
| --- | --- | --- | --- |
| Ada | 3, 6, 10 | 3 | none |
| Bo | 2, 9, 12 | 6 | none |
| Ida | 4, 11, 14 | 9 | Lin |
| Kai | 1, 4, 10 | 10 | Lin |
| Mia | 7, 8, 11 | 12 | Nora, Otto, Lin |
| Nora | 3, 8, 9 | 12 | Otto, Lin |
| Omar | 2, 5, 16 | 14 | Otto, Lin |

| Name that is never added in the story | Three numbers | With the first four names |
| --- | --- | --- |
| Otto | 6, 7, 14 | Cell 7 is empty: surely not |
| Lin | 6, 9, 11 | Full, from Ada, Bo and Ida: perhaps, and it is a false alarm |
| Rosa | 3, 13, 15 | Cells 13 and 15 are empty: surely not |

Kai finds cell 4 full from Ida and cell 10 full from Ada. Mia fills cell 7, so Otto becomes a false
alarm too.

A strange name has three numbers without a pattern. If 10 of 16 cells are full, all three hit a full
cell in (10 / 16)³ = 24% of the cases. If 14 of 16 are full, it is 67%.

## Idea 1: Surely not, or perhaps

**Idea.** A few bits can say "surely not in the set", and they are never wrong about it. "Yes" only
means "perhaps".

**Structure.** Without the words of the topic: each thing has a few fixed places in a row. The marks
of all things lie over each other, and the row does not remember who made a mark. Objects: the
things, their places, one row. Operations: lay the marks of a thing on the row; compare the places
of another thing with the row. The same: a mark never goes away. So the marks of each thing in the
set are always a part of the row. If a place of a thing has no mark, the thing is not in the set.
The other direction is not true, because marks of different things can cover the places of a thing.

**Usual errors.**

- "All three cells are full, so the name is in the list." This is the step from "if p then q" and
  "q" to "p". No study about Bloom filters was found. For everyday sentences, "about 70% of
  participants" make this step ([Byrne](https://oecs.mit.edu/pub/8tkz4eis/release/1), an
  encyclopedia that names a review; the number of people is not there; measured, indirect).
- "One cell is empty, but perhaps the name is in the list." This is the valid step from "not q" to
  "not p". On the same page, 60% to 70% of the people make it, and 30% to 40% say that nothing
  follows (measured, indirect, without a source). Another paper says that with letters in place of
  sentences, this step "is not endorsed as often" as the simple one ([Evans and others
  2015](https://pmc.ncbi.nlm.nih.gov/articles/PMC4389288), read in part, a remark about earlier
  work).
- "A filter that makes errors loses results." It does not: after "perhaps", the system looks at the
  real data. An argument from the structure. No study was found.
- "To take a name out, make its cells empty." One page warns about this: it "could easily lead us to
  accidentally delete other elements"
  ([Nielsen](https://michaelnielsen.org/ddi/why-bloom-filters-work-the-way-they-do/), practice). In
  the example, Ida and Kai share cell 4.
- A study with 249 students about the difficulties with data structures has no question about
  hashing ([Zingaro and others
  2018](https://www.cs.swarthmore.edu/~kwebb/papers/DataStructuresDifficulties.pdf), read in part).

**Candidates.**

- Before the search: a row of cells. Each name has three lines to its cells: `lines.svg`. A tested
  name has three lines from the other side. Passes for the question "which cells belong to this
  name", for one name at a time. With four names, 12 lines come from above, and 27 pairs of them
  cross. To see who filled a cell, a person must follow a line backwards through the others.
- The numbers over the cells: `columns.svg`. Passes.
  - Each name is a line, and its three numbers stand in the columns with these numbers. The row of
    cells is the last line. A cell is full if a number stands over it. So the row is the sum of all
    lines, and a person can check each cell with one look up.
  - A tested name is one more line. An empty cell in one of its columns means that no name has a
    number there.
  - A false alarm is visible as a thing: three full cells, and above them three numbers in three
    different lines. A name of the list has its three numbers in one line.
  - The lines are on the disk, and only the last line is in the memory. If the lines go away, the
    person sees what the database sees.
- Two areas, one inside of the other: "in the list" inside of "perhaps". Passes for the question
  "which error is possible". It does not show why.
- Cards with holes, one over the other, and light behind them. Fails: light comes through only where
  all cards have a hole. This is "and", and the row needs "or".
- Clear sheets with three dark points each, one over the other. Passes for "or", but in depth. A
  sheet hides the ones below it, and the third axis has only the name on it. The flat lines have the
  same information.
- A grid of cells where a cell names its makers if a person points at it, as in one demo. Passes for
  the question "who filled this cell". The information is there one cell at a time, so the three
  makers are not in one picture.

Attack on the numbers over the cells:

- With many names, the lines do not fit. For a picture of the idea, ten names are enough. The scene
  must say that a real row is much longer.
- The three numbers have an order from left to right that means nothing. The caption says "three
  numbers", and not "first, second, third".
- The lines above the row can look as if the filter stores them. The scene takes them away before it
  asks, and says that they are on the disk.
- 16 cells for four names give many more false alarms than a real row. Calculated for three numbers
  and names without a pattern: 16% on average with four names, and 42% with seven. The scene must
  say this.
- Two of the three numbers of a name can be equal. In the example, no name has this. Of 20,000
  random names, 18% have it.

**Evidence.**

- Calculated: for all 1,023 ways to choose some of the ten names, and for each chosen name, all
  three cells are full: 5,120 checks, no exception. This is a check. The proof is the structure: no
  step makes a cell empty.
- Calculated: 20,000 random names give each of the 16 numbers between 3,614 and 3,825 times. 3,750
  is the average. So the numbers have no visible pattern.
- Calculated: with 10 cells for each name and 7 numbers, about 0.8% of the strange names get a false
  alarm. The book says about 1% (page 1176). The rate counts only the names that are not in the
  list. The scene uses 3 numbers. With 3 numbers and 10 cells for each name, it is 1.7%, so the
  scene says "about 2 of 100 other names".
- Calculated: a longer row does not help if the list grows in the same way. With 3 numbers, 7 names
  on 16 cells and 70 names on 160 cells both give about 40%. So the scene says "more cells for each
  name".
- The book (page 1181) gives a filter to each tree of one variant of the LSM tree, and says that
  most systems use such filters. It does not say that a filter is always in the memory. So the scene
  says "a small row in the memory" for its own example only.
- The usual formula is a little too low for a short row. Example of the paper: one element, 2
  numbers and 2 cells give 5/8, and the formula gives 9/16. For a long row with few numbers the
  difference is very small ([Bose and
  others](https://www.cglab.ca/~morin/publications/ds/bloom-ipl.pdf), calculated, read in part).
- Practice, against our picture: most pages that were opened draw one row and connect an element
  with its cells, for example [Your basic](https://yourbasic.org/algorithms/bloom-filter/) with
  arrows, and [Davies](https://www.jasondavies.com/bloomfilter) with two boxes for "add" and "test".
  The pages were read as text, so the drawings were not seen.
- Practice: one page asks the reader to add two names and then to look up a third one, as an example
  of a false alarm ([Programming.Guide](https://programming.guide/bloom-filter.html)). Another demo
  shows which keys made a full cell when a person points at it, and it warns that a real filter does
  not store this ([selfboot](https://gallery.selfboot.cn/en/algorithms/bloomfilter)).
- Practice, for our picture: a chapter about search in texts writes the bits of each word in one
  line and the combined bits in the last line. It says that this test "never gives a false
  dismissal" ([Faloutsos](https://undcemcs01.und.edu/~wen.chen.hu/book/IR/book5/chap04.html)). It
  has no example of a false alarm.
- Practice, from another field: in the time around 1950, cards for a library had notches at the
  edge. Several topics had random places, and their patterns were "superimposed in the single coding
  field". So a search gave "a slight percentage of 'extra' unwanted material"
  ([Mooers](https://courses.grainger.illinois.edu/cs473/fa2013/misc/zatocoding.pdf), read in part).
  It is the same structure with the same error on one side.
- Practice: a database engine has, in its usual form, one filter for each sorted file. If one bit is
  0, the key is not in the file. With 9.9 bits for each key, the rate is 1%
  ([RocksDB](https://github-wiki-see.page/m/cz2h/rocksdb/wiki/RocksDB-Bloom-Filter), a copy of the
  documentation from 2021).

**Recommendation.** The numbers over the cells. Four names are added, and each one drops its numbers
on the row. Then a closed box stands at the place of the list, and only the row stays. Otto has an
empty cell, and the scene says why this is a proof. Lin has three full cells, and the scene asks
what the row can say. Then the list comes back, and the three makers show. After that: a name of the
list can never get "surely not". Then more names, and the row gets full. At the end, the person puts
names in the list and takes them out, and sees the answer for each other name.

**Check.** Two programs checked this file, and none of them made it.

- One opened the 11 linked pages again and tried to refute each claim. Six sentences were too strong
  or not exact, and are corrected. One date could not be checked, so it is a time now and not a
  year. Pictures on the pages were not seen, only their text.
- One calculated all names, cells, false alarms and rates again with its own script. The numbers of
  the example were right. It found the wrong sentence "a longer row has few false alarms".
- Page 1175 was not checked again, because the text of the book was not at hand. Pages 1176 and 1181
  were compared.
