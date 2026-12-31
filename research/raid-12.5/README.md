---
section: Database System Concepts, 7th edition, sections 12.5.2, 12.5.3 and 12.5.5, pages 571 to 574 and 576 to 577; the same idea in Operating Systems, Three Easy Pieces, sections 38.2, 38.6 and 45.2
scenes: [missing-block]
date: 2026-12-31
---

# One extra disk that can replace any lost disk

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. The lost row follows from the others | One row of bits for each disk, and below them the number of 1s in each column, with the word "odd" or "even". If exactly one row is empty, it gets a 1 in each odd column. The same rule makes the extra row and repairs a lost row | Calculated that it is exact. Argument that it is clear, with weak, indirect results | **Open: rows of bits, or prices and their total.** Taken for the scene: rows of bits |

**No study was found that tests a picture of this idea with learners**, and none about the errors of learners with RAID. The recommendation is a reason, not proof.

The owner asked for work without a stop. So the scene uses the recommendation, and the owner can still change it.

**Question of the scene.** How can the other disks give back the data of a broken disk?
**Answer.** One extra disk has one bit for each column of bits, and this bit makes the number of 1s in the column even. If one known disk is lost, each lost bit is the one that makes its column even again.

What the research changed:

- The plan had a row of bits for the parity, and "each column says which bit is missing". The research adds the number of 1s below each column. Then a person can see the rule work in both places: the empty row is first the row of the new disk, and later the row of the broken disk.
- The words are "even" and "odd", and not XOR. In a test with 688 students, one of the two questions about XOR with three values was hard, see below. To count the 1s works for each number of disks. XOR does too, but a person must learn it first. No test shows that counting is easier. The name XOR comes after the first repair.
- The question for the person is about a column in which all four other bits are 1, and the lost bit is 0. So a person who thinks "the others are copies" or "the most frequent bit wins" gives the wrong answer.
- The step "one disk lies" stays. Two courses and one other page say it: this rule can show that a column is wrong, but not which bit. A repair needs a disk that is known to be lost.

### Example data

The data is our own. Four disks have one price each. A price is written with six bits.

| Disk | Price | Bits |
| --- | --- | --- |
| 1 | 60 | 1 1 1 1 0 0 |
| 2 | 25 | 0 1 1 0 0 1 |
| 3 | 43 | 1 0 1 0 1 1 |
| 4 | 40 | 1 0 1 0 0 0 |
| Number of 1s | | 3 2 4 1 1 2 |
| Extra | | 1 0 0 1 1 0 |

- If disk 2 is lost, the four other rows have 4, 1, 3, 2, 2, 1 ones. Each odd column gets a 1: 0 1 1 0 0 1. This is 25.
- Disk 3 gets the price 46, with the bits 1 0 1 1 1 0. The columns 4 and 6 change. The extra row changes in the same columns: 1 0 0 0 1 1.
- After this, the disks 2 and 4 are lost. 64 pairs of prices fit, for example 25 and 40, and also 30 and 47.
- All disks work again, and exactly one bit is wrong: disk 1 gives 1 1 1 0 0 0. Column 4 has 1 one, so it is odd. Each of the five bits in this column could be the wrong one.

### How to read this file

- The pages of the first book were not read for this file. Its page numbers come from the plan of the project. In the second book, only chapter 38 about RAID was read, in the copy that its authors give on the web. Section 45.2 was not read.
- The sources were read with a tool that gives text and quotes, not the pictures of a page. So a drawing is known only by the words around it. "(part)" means that only a part was read.
- "Calculated" means that a program of ours tried all cases that the sentence names, or that we counted them.
- The words: the "extra row" is the parity block, a "column" is the same bit in each block, and "lost" means that the disk gives no data and that the system knows it.

## Idea 1: The lost row follows from the others

**Idea.** One extra block has the XOR of a set of blocks on different disks. So any one block that is known to be lost can be calculated from all the others.

**Structure.** Without the words of the topic: some values and one more value, so that all of them together keep one fixed rule. One rule gives back one unknown, and never two. Objects: the rows, the columns, the extra row. Operations: take one row away; fill an empty row; change one bit; take two rows away. The same: in each column, the number of 1s is even. For this rule, all rows have the same role: nothing in it says which row is the extra one. For a change they do not, because each change also changes the extra row.

School arithmetic has the same structure: a sum with one missing part (argument). A page about RAID uses it to explain the repair: it stores the total of three numbers and gets a lost number back with a subtraction. Then it says that real systems use XOR ([Oracle blog](https://blogs.oracle.com/solaris/post/understanding-raid-5-recovery-with-elementary-school-math), practice). Another one uses the sum of a list for its first simple code ([Akalin](https://www.akalin.com/intro-erasure-codes), practice, part).

The conditions:

- Each block of the set, and also the extra block, is on its own disk.
- Only one block of the set is lost, and the system knows which one. A disk that stops tells this by itself. The lost block can also be the extra block.
- All other blocks of the set give right data.
- To change one block, there are two ways. One reads the old block and the old extra block, and then writes the two new blocks. The other reads all other data blocks. The first one always needs 2 reads. The other one needs 1 read less than there are data disks. So for one block, the first way needs fewer reads from 4 data disks on ([Three Easy Pieces, chapter 38](https://pages.cs.wisc.edu/~remzi/OSFEP/file-raid.pdf), argument, and calculated). A write of the whole set needs no read.
- In RAID 4, one disk has all extra blocks, and each small write goes to it. In RAID 5, the extra blocks are on all disks in turn (same chapter).
- If the power fails between the two writes, the extra block does not fit any more. The scene does not show this.

**Usual errors.**

- No study was found about learners and RAID. A test of 10 questions about operating systems has none about it ([Webb and Taylor 2014](https://www.cs.oberlin.edu/~ctaylor/pubs/OSCI14.pdf), practice). The plan of the project expects these errors: the extra disk is a copy; a change costs only one extra write, and no reads; all disks must be read for a change.
- XOR with more than two values is not easy for everybody. A test about digital logic with 688 students had two questions about XOR with three values. The mean results were 0.71 and 0.39 ([Herman and Loui 2011](https://people.cs.vt.edu/~kafura/CS6604/Papers/Digital-Logic-Concept-Inventory.pdf), measured, indirect: no comparison group). In interviews with 7 students, the tasks with AND, OR and XOR were almost always correct. But more than half of them wrote "not both" as XOR, which is another rule ([Herman and others 2008](https://zilles.web.engr.illinois.edu/papers/misconceptions.icer08.pdf), measured, part, few people).
- "The most frequent bit wins." This is an error that we expect. Calculated for all 16 patterns of the four other bits: it gives the right bit in 5, the wrong bit in 5, and no answer in 6.

**Candidates.**

- Before the search: four rows of bits and the extra row. A row goes away, and each column says which bit is missing. Passes. Weakness: "each column says it" is a claim in words. A person must count without help.
- **Rows of bits with the count of each column.** Below each column stand the number of 1s and the word "odd" or "even". If exactly one row is empty, it gets a 1 in each odd column. Passes. The rule that makes the extra row and the rule that repairs a row are the same motion at another place, and this is the idea. A changed bit makes one column odd, and a change of the extra bit makes it even again. Limits: a real block has thousands of bits, and with many disks the count is slow by eye. The word "even" does not prove that the bits are right: two wrong bits in one column make it even again. If one row is empty and a bit in another row is wrong, the rule gives a wrong row, and all columns are even.
- **Prices and their total.** The extra disk has the total of the four prices. A lost price is the total without the others. Passes for the question "how can one more number replace any lost one?", and a person needs no bits. Weakness: the extra disk is special here, because the total is made with plus and the repair needs minus. The total of our four prices is 168, which does not fit into six bits. If the total keeps only its last six bits, it fits. In both cases, a change of one bit in a price can change many bits of the total: up to 8 in the full total, and up to 6 in the short one. A person can also learn that a disk stores a sum, and this is not what a disk does.
- Lines between two 1s. Each 1 in a column gets a partner, and a 1 without a partner says that a 1 is missing. Passes for the question "which bit is lost?". Weakness: four 1s have 3 ways to make pairs, and a changed bit can need other pairs. So the lines say something that is not in the idea.
- A square of cards with two colors, with one more row and one more column. This is a known lesson for schools: a person turns one card over, and the row and the column that are odd now show where it is ([CS Unplugged](https://www.csunplugged.org/en/topics/error-detection-and-correction/parity-magic/), practice). Fails for this idea: the second direction finds a place that nobody knows, and with one extra disk there is no second direction. The person would learn that the extra row finds the wrong disk.
- The usual table: one column for each disk, and names such as A, B and Ap in it ([Three Easy Pieces](https://pages.cs.wisc.edu/~remzi/OSFEP/file-raid.pdf), [Carnegie Mellon](https://www.cs.cmu.edu/~srini/15-440/2015.Fall/lectures/14-RAID.pdf), practice). Fails for this question: it shows where the blocks are, and not why the others are enough. It passes for the question "why does the extra block change its disk?".
- Small pictures. Each block is a picture of black and white points, and the extra block is a mix of them. With simple shapes, a person sees shapes on top of each other. Fails: it shows that the extra block is no copy, but the same point of five pictures is not one thing that a person can see.

![Rows of bits with the count of each column](bits.svg)

![Prices and their total](total.svg)

2D is enough. No third axis was found that carries information.

**Evidence.**

- Calculated: for the two states of the example, each of the five rows was taken away. Exactly one row of six bits fits each time. For each of the 10 pairs of rows, 64 pairs of rows fit.
- Practice: the rule as "an even number of 1s" and as XOR is in the chapter of Three Easy Pieces, with a table of single bits. One course calls it the low bit of the sum ([Carnegie Mellon](https://www.cs.cmu.edu/~srini/15-440/2015.Fall/lectures/14-RAID.pdf)).
- Argument: this rule can find a wrong column, but not the wrong bit in it. It finds only an odd number of wrong bits in a column. If the place is known from another side, a repair is possible ([Carnegie Mellon](https://www.cs.cmu.edu/~srini/15-440/2015.Fall/lectures/14-RAID.pdf), [Rossmann](https://rossmanngroup.com/technical-reference/how-raid-parity-works)). Another course says the same about a disk that reads wrong data without an error ([Duke](https://people.duke.edu/~tkb13/courses/ece566-2025sp/slides/04-raid.pdf)).
- Practice: in one tool, a person can click a disk to break it. The tool shows blocks with names, and no bits ([simulator](https://inventivehq.com/tools/developer/raid-simulator)). No opened page lets a person change a bit and see the extra row follow.
- Measured, but weak: a lesson with six versions of the card trick was judged by 20 visitors of a conference and 62 students in questions about their own opinion. There was no test of what they learned and no comparison ([Greenberg and Reed 2018](https://par.nsf.gov/servlets/purl/10121115)).
- Measured, against us: a review of such lessons without a computer names studies with no significant difference to other lessons, one in which the lessons did not help with the content, and also some with good results ([Bell and Vahrenhold 2018](https://link.springer.com/content/pdf/10.1007/978-3-319-98355-4_29.pdf), part, indirect: other topics). So a nice activity alone proves nothing.

**Recommendation.** Rows of bits with the count of each column. The reason is the structure: in a repair, all rows have the same role, and one rule fills the empty one. First the loss, and the price of copies. Then the rule makes the extra row. Then a disk breaks, and the person says the bit in a column in which all others are 1. After that: a new price, which needs only two disks; two lost disks, with two pairs that both fit; a wrong bit, and the rule does not show its place. At the end, the person breaks disks and changes bits of the prices, and the extra row follows. If two rows are empty, the rule fills no row. A wrong bit is only in its own step.

**After the first readers of the scene.** The first version called a row "the rest of the others". A new reader had to guess what "rest" means, so the scene now says that a row follows from the others. The wrong bit was first a secret, and the picture then put it right without a word. Now the person sees which bit goes wrong, and the scene says that the rule knows only its column. The bit stays wrong until the last step.
