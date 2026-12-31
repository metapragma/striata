---
section: Operating Systems, Three Easy Pieces, version 1.10, sections 42.4, 43.8, 43.9 and 43.13, pages 581 to 582, 593 to 594 and 597 to 598 of the PDF
scenes: [copy-the-path]
date: 2026-12-31
---

# Copy on write: how to draw a new tree beside the old one

**The question of the scene.** What must be written so that the old tree stays whole?

**The answer.** One new block on each level, from the changed file up to the root. A changed block goes to a free place. The block above it has the number of the old place, so it needs a new copy with the new number, and so on up to the root. Then one write to a block with a fixed place names the new root. The old root still names a whole tree, and the two trees share all other blocks.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. A change copies its way to the root | The tree as blocks and lines. A line is a number in a block. A new block stands beside the block that it replaces, and nothing old moves. All blocks and lines of one root are bright, and the others are quiet | Argument that it is clear. Practice: a paper and a course have a tree of this kind. We know only their words. The one bright root is our own part. The numbers are calculated | **Open: the tree with one bright root, or rows for the places in the tree.** Chosen by the maker of the scene, not by the owner |

**No study was found that tests a picture of this idea with learners.** The recommendation is a reason, not proof.

The owner can still change the picture.

What the research changed:

- The first version of this file recommended the rows. An independent check showed that they do not contain the rule of the idea. If a person cuts only the row of the file, the upright line still meets one piece in each row, and "one new block" looks right. In the tree, the same error is a block without a line to it.
- The tree has its own weak place. It does not show by itself that a block in use must not change: a person can move the line of the old folder to the new file, and nothing looks wrong. Only the old tree is gone. So the scene must say this.
- The first plan compared a tree with all lines in one color to rows with one bright version. This is not a fair comparison. With one bright root, the tree also shows which blocks belong together after three changes.
- "The old tree is free" is too strong. A new root needs no copy of the shared blocks. But the old tree keeps the replaced blocks, after one change one on each level.
- "Delete the old tree and get all of its blocks back" is false. Only the blocks that no other kept tree uses come back.
- Our disk goes through the folders. The two file systems that we read about do not. See "What is left out".

## Example data

Our own data. A disk has a root, two folders and four files. Each folder and each file is one block, and each block has a number. The numbers are the order in which the blocks were written. The block of a folder has the numbers of the blocks below it. One more block, the start, has a fixed place and names the root.

| Place in the tree | Block at the start | It names |
| --- | --- | --- |
| root | 7 | 5 and 6 |
| photos | 5 | 1 and 2 |
| sun, sea | 1, 2 | |
| notes | 6 | 3 and 4 |
| list, plan | 3, 4 | |

Then three files change, one after the other:

| Change | New blocks, in the order of writing | The start names | Blocks on the disk | With a full copy each time |
| --- | --- | --- | --- | --- |
| at the start | 1 to 7 | 7 | 7 | 7 |
| sea | 8 for sea, 9 for photos, 10 for the root | 10 | 10 | 14 |
| plan | 11 for plan, 12 for notes, 13 for the root | 13 | 13 | 21 |
| sun | 14 for sun, 15 for photos, 16 for the root | 16 | 16 | 28 |

The block of the start is not counted.

After the first change, the trees of root 7 and root 10 share four blocks: 1, 3, 4 and 6.

If one of the four trees goes and the others stay, only these blocks are free:

| The tree that goes | Free blocks |
| --- | --- |
| root 7 | 7, 5 and 2 |
| root 10 | 10 |
| root 13 | 13 |
| root 16, after the start names another root | 16, 15 and 14 |

If only root 7 and root 16 stay, root 7 alone keeps six blocks. If sun and sea change together and get one new root, four blocks are written and not six, because both are in one folder. For sea and plan together, it is five.

**How large the gain is.** If a block of 4 KB holds only numbers of 4 bytes, there is room for 1,024 of them. So three levels reach 1,048,576 blocks at the bottom, and a change of one of them writes three blocks (calculated). The write to the start comes on top.

### What is left out

- **The folders of real file systems.** In our disk, a folder has the number of the block of a file, so a changed file needs a new folder. The book describes this chain in section 43.8, and says that LFS does not have it: a folder has the name number of a file, a map has the place, and only the map changes. In WAFL, the way goes from the block of the file to the list of all files and then to the root of this list. The paper names no folder on this way. Only the rule is the same: each block that has the changed number is copied. Git is nearer to our disk. Its folder objects hold a number for each file and each folder in them, and this number comes from the contents ([Git book](https://git-scm.com/book/en/v2/Git-Internals-Git-Objects)). That a change goes up to the top folder follows from this. The page does not say it. It does say that each commit names a top folder of its own, and that the three commits of its example have three of them. In its listings, two of these folders name the same two files, so the files are shared.
- **More blocks for a file.** A real file has a block with its data and a list of the places of its contents. So the way to the root has more levels.
- **New, deleted and moved files.** Then a place in the tree has no block in some trees, or a block has two places. In the tree with lines, these cases need no new kind of mark. But a new file needs room, and a moved file gets a long line.
- **The order of the writes.** All new blocks must be on the disk before the write to the start. If the disk changes the order, the start can name blocks that are not there.
- **A crash in the middle of the one write.** A page of SQLite about disks says that a disk writes 512 bytes completely or not at all (see `recovery-19`). A block is larger, so a write that stops can leave a part of the old block and a part of the new one. This is the reason not to write over a block in use, and it is true for the start, too. LFS has two fixed places, writes to them in turn, and uses the newest one that is complete. CouchDB writes a footer at the end of its file two times, one after the other.
- **Many changes for one root.** Real systems collect changes for some seconds and then write one root. A crash loses the last seconds, if there is no log beside it.
- **Who counts the use of a block.** To free blocks, the system must know which trees use them. The scene does not show it.

### How to read this file

- The sources were read with a tool that gives text and quotes, not the pictures of a page. If a page has a drawing, we know only its labels and the words about it. "(part)" means that only a part was read.
- "Calculated" means that a small program of ours made the trees in two ways: it wrote the blocks one after the other and followed the numbers from each root, and it took for each place the last change at or below it. The two agree for all 5,460 lists of one to six changes of the four files, and for all 3,615 lists of one to three roots in which several files can change together. New, deleted and moved files are not in these lists. That the two ways agree says nothing about which picture is better.

## Idea 1: A change copies its way to the root

**Idea.** Nothing in use is overwritten. The new contents of a block go to a free place. But the block above it has the old number, so it needs a new copy too, and so on. The way ends at the root, because a block with a fixed place names it, and this block can be overwritten. Its one write switches from the old tree to the new one.

**Structure.** The objects are blocks, and the numbers of other blocks in them. A block never changes after it is written. So a block can name only older blocks, and a new block below needs a new block above. What stays the same: from each root, the numbers lead to one whole tree. If one file changes, the number of new blocks is the number of levels, and not the size of the tree. If more files change for one root, it is more, and at most the whole tree. A block is free when no kept root leads to it. Other fields name this path copying, for trees in the memory of a program that keep their old versions.

**Usual errors.** We expect these errors. No study was found that counts them. The source after each one is for the correct rule.

- "Only the changed block is written." The WAFL paper says under its figure 4 that the pointers in the blocks above must be updated too, so these are written to new places as well ([copy of the paper](https://www.cs.princeton.edu/courses/archive/fall21/cos318/readings/netapp.pdf), practice).
- "An old version is a full copy." The same paper says that a new snapshot needs no room except for its own root (section 3.4, practice).
- "Each change needs its own root write." Many changes share one: WAFL collects many hundreds of requests for one new root (section 3.4, practice).
- "If the old version goes, all of its blocks are free." A block can be used again only if no snapshot names it (section 4.1, practice).

**Candidates.**

- Before the search: a tree with a second way beside the old one, with lines back to the shared blocks. All blocks have one color, or only the new ones are bright. A course has the words "copy-on-write blocks to the root" and two roots on its slide ([Princeton](https://cs.princeton.edu/courses/archive/fall21/cos318/lectures/18.FileReliabilityPerformance-Contd.pdf), slide 12, practice), and the figures 3 and 4 of the WAFL paper are of this kind. It shows why the block above must change: a line goes from it to the old block, and a new block without a line is lost. But each change adds four lines, and two of them go to older blocks. After three changes there are 16 blocks and 18 lines (calculated), and a person must follow lines to find the blocks of one root. Passes for the question "Which blocks are new, and why?".
- The same tree with one chosen root. All blocks and lines that this root leads to are bright, and the others are quiet. See the sketch `tree.svg`. A new block stands beside the block that it replaces, and nothing old moves. So each root has one bright tree with seven blocks and six lines, also after three changes. A click on a root chooses it, and a click on a file changes it. The start is a block of its own with one line, and its write moves the end of this line. Four weak points. First, lines cross: after three changes, 10 pairs of lines cross in the sketch, so the quiet lines must be much darker than the bright ones. Second, with a bright old root, the new blocks are quiet. So while the scene writes blocks, the new ones must be the bright ones. Third, the scene must say that an old block does not change. A new block must have the new number when it comes, because a block is written one time only. So its lines grow when it is at its own place, and they go to the new block below at once. Fourth, there is room for four blocks of one file, so the scene needs a limit of three changes. Passes, if the new blocks are bright while they are written.
- Rows. The tree is a list with steps, each row is a place in the tree, and each piece is one block. A piece covers all trees that contain the block. See the sketch `rows.svg`. An upright line meets the blocks of one tree. A piece that no kept column meets is free. But that a folder names a block is only a small number in a piece, and nothing in the picture forces the row of the folder to have a new piece. It is the picture of another method, in which each place keeps its own list of versions. The scene `one-moment` shows this method. A piece that ends also looks like a block that is gone. Passes for the question "Which blocks belong to one tree, and which are free?".
- The disk as one long row of blocks in the order of writing. Slides for the book draw a log in this way ([slides](https://pages.cs.wisc.edu/~remzi/OSTEP/Educators-Slides/Andrea/lecture20-LFS.pdf), slide 13, practice). It shows that new blocks go to a new place. But a tree is then a set of blocks here and there, and the lines between them cross. Fails: a whole tree is not one thing in the picture.
- Boxes in boxes: a file in its folder, and the folder in the root. A change makes a new box around a new box. Fails: a shared block would have to be in two boxes.
- Two full trees side by side, with the shared blocks in a quiet color. Fails: it shows the usual error, a full copy, and only the color says that it is not one.

**Evidence.**

- Practice: the book says that such a system does not overwrite files or folders in place, writes to unused places, and after a number of updates switches the root ([copy of the chapter](https://www.ece.villanova.edu/~rperry/os/ostep/Chapters/42-file-journaling.pdf), section 42.4).
- Practice: the book says that a new place for the inode of a file would force a change of its folder, then of the folder above, and so on up to the root of the tree. LFS stops this with a map ([copy of the chapter](https://pages.cs.wisc.edu/~remzi/Classes/537/Fall2021/Book/file-lfs.pdf), section 43.8). It names the method shadow paging, for databases, and copy on write, for file systems, and names WAFL, ZFS and btrfs (section 43.13).
- Practice, from data structures: an encyclopedia describes two methods to keep old versions ([Wikipedia](https://en.wikipedia.org/wiki/Persistent_data_structure), part). A fat node keeps all old values in the node itself. This is the structure of the rows. With path copying, all nodes on the way are copied, because each node that pointed to the old one must point to the new one, up to the root. This is the structure of the tree. The page has a drawing of a tree there, but we could not read it.
- Practice: all new blocks are written before the root. After a crash, the system goes back to the last complete root (WAFL paper, sections 3.5 and 3.6). In WAFL, a new root is written at least every 10 seconds, and a log keeps the requests since then.
- Practice: LFS has two fixed places and writes to them in turn (copy of chapter 43, section 43.12). It keeps only the newest tree. A system can also keep the old ones, and then a person can go back to an old file (section 43.9).
- Practice: a similar structure is in databases. In CouchDB, the root is written again at each update, and each old root names a whole old database ([guide](https://guide.couchdb.org/draft/btree.html)).
- Measured on machines, not with people: the snapshots of one week need 10 to 20 percent of the disk (WAFL paper, section 2.2). The paper does not say how it was measured.
- Against the method: one paper gives its cost as a problem. In its example, a change of 16 bytes can write a whole new way of three blocks with 256 KB each ([stratified trees](https://arxiv.org/pdf/1103.4282), section 3, calculated there). Changes that share a root also share the upper blocks, so the cost for each change goes down.
- Measured, and only indirect: 46 people watched videos in which a document is shared or copied, and said what happens after a change. For the one question with a shared document, 85 in 100 answers were right, and for the four questions with copies 41 to 63 in 100. The authors say that their study is a first one, and suggest that some people expect sharing where there is a copy ([Brown](https://cs.brown.edu/~sk/Publications/Papers/Published/akf-sharing-scaring/paper.pdf), part). Our conclusion, an argument: a picture must show what is shared.
- Calculated, ours: the tables above.

**Recommendation.** The tree with one chosen root. The scene asks what must be written and why, and this rule is a line: a block that nobody names is lost. The rows show better which blocks are free, but this is not the question. A new block comes out from the old block of its place. When it is beside it, its lines grow down: one to the new block below, and one to a block that both trees share. The old block and its lines never move. The same motion on each level is the rule. At the end, only the line of the start moves, and the start stays at its place: this block is overwritten and not copied.
