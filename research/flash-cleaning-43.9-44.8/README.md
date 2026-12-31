---
section: Operating Systems, Three Easy Pieces, version 1.10, sections 43.9 to 43.11, 44.8 and 44.10, pages 594 to 596, 611 to 613 and 618 of the PDF
scenes: [move-the-living]
date: 2026-12-31
---

# What it costs an SSD to make room

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. To empty a block, the words that still count must move first | The row of blocks of the scene before. The new block shows its price itself: some of its pages are copies, and the others are free for new words. Then one row for each case, with the pages for 12 new words | Calculated that it is exact. One measured result about another topic says that such a price is misread as a straight line. No test of this picture | **Open: the block that shows its price and then the rows for 12 new words, or the blocks with a bar that counts new and copied pages.** No opened source draws the first one. Taken for the scene: the first one |

**No study was found that tests a picture of this idea with learners.** The recommendation is a reason, not proof.

The owner asked for work without a stop. So the scene uses the recommendation, and the owner can still change it.

**Question of the scene.** Why does an SSD write more pages than the program asks for?
**Answer.** It can only empty a whole block, so it must first copy the words of the block that still count. If 3 of 4 pages still count, it writes 4 pages for each new word.

What the research changed:

- Before the search, a bar beside the picture counted new and copied pages. Now the block itself is the bar: four pages were written, and the eye sees which ones are copies.
- The price stands for a fixed number of new words, and not only as "the share that still counts". A test with 171 people about cars shows why, see below.
- The scene says "still count in the block that it empties", and not "how full the SSD is". These are two numbers. In our simulation, an SSD that is 80 percent full empties blocks with 63 percent.
- An old word never counts again. So in the last step, a person can choose the block to empty, and a click on a word says "a newer word came for it". A second click takes only this newer word of the person back. The words that were old before stay old.

### Example data

The data is our own. It has the form of the scene `new-place-each-write`, but other words: a page has a word and its address, and a block has 4 pages. This SSD has 4 blocks, and one block is always kept empty.

| Page | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 to 16 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Address | A | B | C | D | E | F | G | C | A | E | H | I | |
| Word | pen | cup | hat | key | pot | net | bag | cap | ink | jar | fan | rug | |
| Still counts | no | yes | no | yes | no | yes | yes | yes | yes | yes | yes | yes | |

- Block 1 has 2 words that still count, block 2 has 3, and block 3 has 4. These are 9 words for 9 addresses.
- **Empty block 1.** Copy cup and key to the pages 13 and 14, then empty block 1. The pages 15 and 16 are free for 2 new words: saw at the address H, and pan at F. So fan and net are old now. 4 pages written for 2 new words.
- **Empty block 3**, where 3 words count now. Copy ink, jar and rug to block 1, then empty block 3. One page is free: pin at the address G, and bag is old now. 4 pages written for 1 new word.
- Block 2 had 3 words that count at the start. It has waited, and now it has 1.

| Pages of the emptied block that still count | Copies | New words in the new block | Pages written for each new word | Blocks and pages for 12 new words |
| --- | --- | --- | --- | --- |
| 0 of 4 | 0 | 4 | 1 | 3 blocks, 12 pages |
| 1 of 4 | 1 | 3 | 1⅓ | 4 blocks, 16 pages |
| 2 of 4 | 2 | 2 | 2 | 6 blocks, 24 pages |
| 3 of 4 | 3 | 1 | 4 | 12 blocks, 48 pages |
| 4 of 4 | 4 | 0 | no new word fits | none |

### How to read this file

- The pages of the book were not read for this file. Their numbers come from the plan of the project. The two chapters were read in copies on the web.
- The sources were read with a tool that gives text and quotes, not the pictures of a page. So a drawing is known only by the words around it. "(part)" means that only a part was read, or that one sentence is known only from a summary of the tool.
- "Calculated" means that a program of ours counted it.

## Idea 1: To empty a block, the words that still count must move first

**Idea.** An SSD can only empty a whole block. So it first copies the pages of the block that still count to a new block. If the share u of the pages still counts, a block gives room for only 1 − u new pages, and each new page costs 1 / (1 − u) written pages.

**Structure.** Without the words of the topic: boxes with a fixed number of places. A thing in a box can become useless, but only a whole box can be emptied. So the useful things move to a new box, and what is left of this box is the gain. Objects: the boxes, the places, the useful and the useless things. Operations: a thing becomes useless; the useful things of a box move; a box is emptied; new things fill the places that are left. The same: the number of useful things does not change when they move; each box that is filled costs the same number of writes. So the price is one full box, divided by the places that are gained.

The conditions:

- u is the share in the blocks that are emptied, and not the share of the whole SSD. The [paper about log file systems](https://web.eecs.umich.edu/~ryanph/jhu/cs718/spring18/readings/lfs.pdf) says the same about its pieces of the disk.
- The price counts written pages: the new word and the copies. It does not count reads. This paper also counts the reads of the whole old piece, and then the price is 2 / (1 − u). A piece in which nothing counts needs no read, and its price is 1.
- It is the price of one block. Over a long time it is also exact, if u is the mean share of all blocks that were emptied.
- A block in which all pages count gives no room.

**Usual errors.**

- The topic was hard in one course: in the exam, the question about the software in an SSD had to do with writes and with this cleaning. Only 40 percent of the students got points, and the mean grade was 29 percent lower than the mean of the whole exam ([a paper of 2025](https://nemo.asee.org/public/conferences/365/papers/48840/download), measured, 37 students, part). There is no number for the cleaning alone. The plan of the project expects these errors: "the SSD writes what the program writes"; "a block that is three quarters useful costs a little more than one that is half useful". In truth it costs two times as much.
- People take such a price for a straight line. Of 77 students who put five changes of cars in order by their good for the environment, 60 percent followed the difference in miles per gallon, and 1 percent the real saving. In the third study of the same paper, with 171 people, 25 percent chose the better change with miles per gallon, and 64 percent when they also saw gallons for 100 miles ([Larrick and Soll 2008](https://pdodds.w3.uvm.edu/files/papers/others/2008/larrick2008a.pdf), measured, indirect: cars and not computers). It has the same form: a number that stands below the line of a fraction.
- "u is how full the SSD is." We expect this error, because both are a share of useful pages. Calculated with a small SSD of 128 blocks with 32 pages, two blocks in reserve, random writes, and the emptiest block first: at 80 percent full, the emptied blocks have 63 percent useful pages, and a new page costs 2.7 writes and not 5.

**Candidates.**

- Before the search: the blocks of the scene before, a click on a block moves its useful words and empties it, and a bar counts new and copied pages. Passes. Weakness: the bar is a second picture for something that the new block already shows.
- **The block that shows its price.** The copies lie in the new block and have their own color, and the new words fill the places that are left. Passes for the question "why does it cost more?". Four pages are written each time, so the person only counts the new words. Limit: it shows one block, so the growth of the price must come from more cases.
- **One row for each case, with the pages for 12 new words.** Each row is made of the same blocks, with the same two colors. 12 can be divided by 4, 3, 2 and 1, so each row is made of whole blocks. Passes for the question "how fast does the price grow?". The rows are 48, 24, 16 and 12 pages long. Alone it fails for the question "why?": nobody sees a word move.
- A curve with the useful share on one axis and the price on the other. The paper about log file systems has two: one over the useful share of the piece, and one over how full the disk is (the drawings were not seen, their axes were read). Passes for "how fast?" for a person who reads curves. Weakness: a point has no blocks in it, the price at 100 percent is not on the paper, and a person can mix up the two shares.
- A table of pages with a letter for the state: valid, erased, not valid. The [chapter about SSDs](https://www.ece.villanova.edu/~rperry/os/ostep/Chapters/44-file-ssd.pdf) does this (practice, part). Fails: a letter for a state is a code, and in this example a page has the letter for "valid" although it is garbage. The person must compare it with the map.
- Pages with a cross for old ones and a pattern for copied ones, on a whole SSD that works ([SSDPlayer](https://gala.cswp.cs.technion.ac.il/ssdplayerexperiencemsst17), practice, part). Its authors use it in a course. It gives a copy its own mark, and we do the same. Fails for one price: the price is in a diagram beside the blocks that changes all the time, and not a thing that a person can count in the pages.

![To empty block 1, two words are copied, and only two pages are free for new words](a-block-shows-its-price.svg)

![Pages for twelve new words, in four cases](twelve-new-words.svg)

2D is enough. No third axis was found that carries information.

**Evidence.**

- Calculated: the table of the five cases above, two times with separate programs. In a small SSD that works, the counted price and 1 / (1 − u) must agree, because each emptied block is filled one time. They do, in 8 runs with a different fill and two ways to choose the block, and this checks only the program.
- The formula: "WA = 1/(1−δ)", where δ is the share of pages that move ([Dayan and others 2015](https://arxiv.org/pdf/1504.00229), calculated by the source, part).
- Spare space lowers the price. In a model with 64 pages for each block, random writes, and the emptiest block first, a new page costs 6.6 writes with 7 percent spare space, and 3.0 with 17 percent ([Desnoyers 2012](https://www.ccs.neu.edu/home/pjd/papers/pjd-systor12.pdf), calculated by the source, and simulated, part).
- The best block has only dead pages, and spare pages let the SSD clean later and in the background ([chapter about SSDs](https://www.ece.villanova.edu/~rperry/os/ostep/Chapters/44-file-ssd.pdf), practice, part).
- Waiting helps if the words of a block still change: a new word at an address of this block makes one more of its pages useless. The [chapter about file systems that write a log](https://pages.cs.wisc.edu/~remzi/Classes/537/Fall2021/Book/file-lfs.pdf) says that pieces with stable data should be cleaned sooner, and pieces that change often later (practice).
- Always the emptiest block is not always the best way. In the simulations of the paper about log file systems, with 90 percent of the writes on 10 percent of the files, a rule that also looks at the age of the data made the writes up to 50 percent cheaper (calculated by the source, this number is known only from a summary of the tool).
- An SSD must also move words that never change once in a while, so that all blocks are emptied about equally often. This makes additional writes. Two sources: the chapter about SSDs (this part is known only from a summary of the tool), and [slides of a course](https://pages.cs.wisc.edu/~oliphant/cs537-sp24/slides/24_SSD.pdf) (practice).
- Against us: in the test about cars, 36 percent still chose the worse change after they saw the better unit. So a better unit helps, but not everybody.

**Recommendation.** First the block that shows its price, with a word for each page. Then the question: what does one new word cost if 3 of 4 still count? Then the rows for 12 new words, from the longest to the shortest: the new block becomes the first block of the longest row. Then waiting: a block that waited has fewer words that count, and its row is shorter. This is why an SSD keeps spare pages. At the end, the person chooses the block to empty and sees its price, and can make words old before.

The colors: coral is a word that counts, as in the scene before. An old word is quiet. A copy also counts. It is celadon while the scene talks about its move, and it has the small word "copy" below it. In the scene before, celadon was the map. This scene shows no map, so the color has a new meaning here. Cream is only for the price.

**Stay correct.**

- The scene counts written pages, and says so each time. The reads for the copies are not in the number.
- A real block has hundreds of pages. The price depends only on the share, so four pages are enough for the picture.
- A real SSD empties blocks in the background, and it can choose a block in other ways than "the emptiest one".
- The copies go into one block here, before the new words. A real SSD can use more than one open block. In each block, it always fills the next page.
- The empty block is there for the copies. If new words fill it, no block with useful words can be emptied any more.
