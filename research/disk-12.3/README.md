---
section: Database System Concepts, 7th edition, sections 12.3, 12.6 and 15.2, pages 563 to 567, 577 to 579, 692 to 693. Operating Systems, Three Easy Pieces, version 1.10, sections 37.2 to 37.4, 41.1, 43.2 and 43.3, pages 471 to 478, 551 to 552, 588 to 590 of the PDF
scenes: [pay-for-the-jump]
date: 2026-12-30
---

# The time of a disk: how to draw the price of a jump

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. You pay for the jump | The disk as a line of blocks, with an arc for each jump. Below it, the time as a bar that is true to scale | Calculated that it is exact. Argument, with indirect measured support, that it is clear | **Chosen: the disk and the bar**, as recommended. The owner can still change it |

**No study was found that tests a picture of this idea with learners.** The
recommendation is a reason, not proof.

What the research changed:

- The question is about twenty blocks in both cases. The error that we expect is that the same
  number of blocks takes the same time. No study was found that measures it. Both bars stay in the
  picture, one below the other, with the same start.
- The numbers of the book are round. A datasheet from 2018 gives about 760 blocks for one jump,
  not 40. The scene keeps 40, because a block is then still visible, and it says that on a modern
  disk a jump costs hundreds of blocks.
- "An SSD has the same problem, only smaller" is not the full truth. With the numbers of the book,
  a random block costs 10 times as much as the next block. In one test with one random block
  after the other, it was about 20 times. With many requests at the same time, the price is almost
  the same. The scene keeps the numbers of the book and says that an SSD can do many jumps at once.
  This helps only if many requests are sent together (section 12.4, page 569, and page 693).
  It does not say that a real SSD can be worse than the book.
- "In memory, the place is not important" is true only for whole blocks. For small reads, a miss in
  the cache of the processor costs much more than a hit (sections 14.4.7 and 15.2, pages 658 and 693).
  So the scene says it only for whole blocks.
- 4 ms is the value of a fast disk. For disks in general, the book gives 5 to 20 ms for the first
  block (section 12.3.2, page 566).
- After the bar with the jumps and the blocks in turn, all blocks go to its end. On a phone, a
  single block is thinner than a pixel, so only this step shows that the reading is the same.

### Example data

The data is our own: a file with 20 blocks of 4 KB. The times are in milliseconds.

| Device | One jump | One block | 1 piece | 20 pieces |
| --- | --- | --- | --- | --- |
| disk | 4 | 0.1 | 6 | 82 |
| SSD | 0.09 | 0.01 | 0.29 | 2 |
| memory | 0.0001 | 0.0004 | 0.0081 | 0.01 |

The times of the disk and of the SSD have the size of the numbers in the book. For memory the
book gives only an upper limit for each. The two numbers here are our assumption: 100 ns for the
way to a new place, and 4 KB at 10 GB/s.

On the disk, with 20 pieces:

| Blocks in each piece | All jumps | All blocks | Time | The jumps are |
| --- | --- | --- | --- | --- |
| 1 | 80 | 2 | 82 | 98% |
| 40 | 80 | 80 | 160 | a half |
| 360 | 80 | 720 | 800 | a tenth |
| 3,960 | 80 | 7,920 | 8,000 | a hundredth |

## Idea 1: You pay for the jump

**Idea.** The time to read is a high price for each new place and a small price for each block.
So the number of pieces decides, and not the number of blocks, while the pieces are short.

**Structure.** Without the words of the topic: a set on a line, cut into runs. The price is one
fixed part for each run and one small part for each element. Objects: places, runs, time.
Operations: cut a run, join two runs, make a run longer. The same: the number of elements, and the
time to read them.

Two causes are easy to confuse: more blocks, and more pieces. So the scene changes one of them at a
time. First the same 20 blocks in more pieces, and then the same 20 pieces with more blocks.

**Usual errors.**

- "1% of the blocks takes 1% of the time." No measurement was found for this error. For 100 random
  blocks of 10,000, each in its own place, the disk of the example needs 41% of the time of the
  full read (calculated: 410 ms and 1,004 ms).
- The fixed price is forgotten. 64 first-year students matched a description, such as a taxi with a
  start fee, to a graph, a table or a formula. They took the answer without a start fee in 17% of
  the cases with a graph, 41% with a table and 31% with a formula
  ([De Bock 2013](https://lirias.kuleuven.be/retrieve/250599), measured, parts read). Not a disk
  and not a bar, so indirect.
- In a line graph the start is harder than the slope. 180 pupils in grades 6 to 8 drew such graphs.
  On the graph without numbers, 34% started the new line at zero
  ([Hattikudur 2012](https://alibali.psych.wisc.edu/wp-content/uploads/sites/371/2018/02/HattikudurPratherAsquithAlibaliKnuthNathan2012.pdf),
  measured, parts read). Indirect.
- Few beginners name the moving parts without a hint. The question was if a computer can run without
  main memory. Among the wrong and the partly correct answers, 15% and 7% in two groups named the
  moving parts
  ([Kyriakou 2022](https://scitepress.org/PublishedPapers/2022/110840/pdf/index.html), measured,
  groups of 270 and 90 students, parts read). Nobody asked why a disk is slow, so this is weak and
  indirect.

**Candidates.**

- Before the search: a strip of numbered blocks, and below it one bar of the time. A click on a
  neighbour adds a thin part, and a click on a far block adds a long wait first. Passes.
- The disk above, the time below. The same as before the search, with two changes: the file starts
  as one piece and is then cut, and both bars stay. Each jump is an arc above and a long part below.
  Passes. Limits: a block is thinner than a pixel above about 35 single blocks on a wide
  screen (a bar of 1,400 pixels), and above about 8 on a phone (a bar of 360 pixels). The way
  between two pieces is not true to scale, and all jumps have the same price. A text must say both.
- A row for each piece, in small squares. One square is 0.1 ms. Each row starts with 40 squares for
  the jump, and then come the blocks. With more pieces, the picture gets more rows, and the blocks
  stay the same number. Passes. It is new: no opened source draws it so. Weakness: the place on the
  disk is not visible, so the cause of the jump is not visible. A person must first learn that a row
  is a time.
- A turning plate with an arm, as in
  [IO devices and latency](https://planetscale.com/blog/io-devices-and-latency) (practice). Fails:
  the number of pieces is not visible as one thing, and the picture ends with the disk, but the idea
  does not. At true speed the motion does not help: if a block takes one second to watch, a jump
  takes 40 seconds.
- A line graph: blocks to the right, time up, with a start at 4 ms. Fails: the axis is the number of
  blocks, and this is the usual error. Pupils often miss the start when they draw such a graph
  (Hattikudur 2012). Against this reason: when students only had to match a graph, they forgot the
  start less often than with a table or a formula (De Bock 2013).
- Place to the right and time down, like the plan of a railway. Fails: a long jump looks faster,
  because its line is flatter. Of 17 students, 6 read a graph of a train mainly as a picture, for
  example as a hill, and 3 more started correctly and then did the same
  ([Lingefjärd 2018](https://link.springer.com/article/10.1007/s10763-017-9811-9), measured, parts
  read, no other picture for comparison). That graph had the time to the right, so this is indirect.
- One axis with steps of ten, from memory to disk. Fails: two times on such an axis cannot be added
  by their lengths, and the idea is a sum.

![The disk above and the time below, for 1 piece and for 20 pieces](disk-and-bill.svg)

![One row for each piece, one square for 0.1 ms](row-for-each-piece.svg)

2D is enough. A third axis would carry no information.

**Evidence.**

- Calculated, from us: the bar is exact, because the time is the sum of its parts. The unit test of
  the scene compares each bar with the formula for all cuts of the file that it tries.
- Argument, from us: the person sees the pieces on the disk and the same pieces in the bar. So the
  cause, a cut, and the result, a longer bar, are both visible.
- Measured, indirect: bars with the same start are easier to compare. Parts that do not start on one
  line cost about 0.8 percentage points more error, and about 1.2 in a stacked bar with other parts
  around them. Against us: two parts inside one bar are harder to compare, with an error of 7.4
  points. So the scene also writes each part as a number
  ([Talbot 2014](https://datavis.cs.columbia.edu/files/papers/talbot%20-%204%20experiments.pdf),
  4 experiments with 50 people each, parts read).
- Practice: a datasheet from 2018 gives 7.5 ms for the way of the arm, 4.16 ms for half a turn, and 267 MB/s
  ([Ultrastar DC HC530](https://media.bechtle.com/asrc/180712/1c4b3d4ee288fc9434f5175bf56070570/c3/-/e4a0e8ba964c4a0aa6adc93fadb3be60/western-digital-dc-hc530-hdd-14tb-data-sheet-1),
  parts read). Calculated from it: a jump takes as long as about 760 blocks of 4 KB.
- Practice: on one SSD, a full read of a table took 98 s, and a read in the order of an index took
  42,232 s. This makes a random page about 20 times as expensive as the next page
  ([Vondra 2025](https://www.postgresql.org/message-id/80d8b470-50fe-40df-b692-3292dd015595%40vondra.me),
  whole message). One test by one person.
- Practice: with very many requests at the same time, an SSD gives 6 GB/s for random blocks of 4 KB.
  This is 8% less than the 6.5 GB/s with larger blocks or in sequence
  ([Haas and Leis 2023](https://www.vldb.org/pvldb/vol16/p2090-haas.pdf), parts read, 8 SSDs in one
  computer). So the difference is small.
- Rules from `references/learning-rules.md`: ask for a guess before the answer, and show two cases
  side by side.

**Recommendation.** The disk above and the time below. The person sees where the blocks are, and what
the person does to the file is what changes the time. Order: one jump and one block; all twenty in one
piece; then twenty pieces, with the question "how long does it take now?". Then the blocks go to the
end of the bar. Then longer pieces, until the jumps are a half, a tenth and a hundredth. Then an SSD and
memory. At the end, the person cuts the file and changes the device.
