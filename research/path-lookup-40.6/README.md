---
section: Operating Systems, Three Easy Pieces, version 1.10, sections 40.2, 40.3, 40.4, 40.6 and 40.7 (first part), pages 534 to 547 of the PDF
scenes: [walk-the-path]
date: 2026-12-31
---

# From a path to the words of a file: how to draw what the disk must read

**The question of the scene.** Why can two words cost six reads from the disk?

**The answer.** The disk knows numbers and not names. So each name of the path is a search of its own: read a file to get the number of its block, read the block to get the number of the next file.
Each name costs two reads, and no step can start before the last one has its result. The next path with the same start costs less, because the memory keeps the first reads.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. Each name costs two reads | The path is pulled apart. Below each name stand the two things that the disk had to read for it: the file and its block. A line goes from a number to the next thing with this number. Below is the disk as one row of numbers | Calculated that no read can be left out in the example, if each file is read alone. Argument that it is clear | **Open, because the picture is new.** Taken for the scene: the chain below the path. The other sketch shows the two regions of the disk |

**No study was found that tests a picture of this idea with learners.** The recommendation is a reason, not proof.

The owner asked for work without a stop. So the scene uses the recommendation, and the owner can still change it.

What the research changed:

- The first plan was the disk with its two regions, and a line that jumps between them. The sketch shows all jumps, but nobody can see in it that the number of the reads comes from the path. The chain has one column for each name, so the rule "two for each name" is the shape of the picture.
- Courses write the way as a list of steps, for example eight reads for three names after the root. One course also shows the entries and the lists of such a path with their numbers. The scene adds the names of the path above them, and the disk below them. A thing on the disk is only a number until it is read. So the person sees that nothing says where the next thing is.
- In one course, each group sends one person to a place with all blocks, and this person brings back one block at a time. The scene takes this rule: one read brings one thing.
- The number 6 is a file and also a block in our data. This can happen on each disk that has a table of files, because files and blocks are counted separately there. The scene asks its first question there.
- Without a memory, the picture would be right for the first use only. So the last part asks what a second path with the same start costs.

### Example data

Our own data. It has two files of the scene `name-is-a-line`: file 4 is the list of Ada, and file 7 is the plan of Ada and also the trip of Ben. The shortcut of that scene is not here.

| File | What it is | Its block |
| --- | --- | --- |
| 2 | the folder `/` | 8 |
| 4 | Ada's list | 5 |
| 6 | the folder Ada | 9 |
| 7 | Ada's plan, and Ben's trip | 3 |
| 10 | the folder Ben | 6 |

| Block | What is in it |
| --- | --- |
| 3 | Oslo to Kyiv |
| 5 | visa, keys |
| 6 | trip 7 |
| 8 | Ada 6, Ben 10 |
| 9 | list 4, plan 7 |

| Path | What the disk reads, with an empty memory | Reads | Reads after `/Ada/list` |
| --- | --- | --- | --- |
| `/` | file 2, block 8 | 2 | 0 |
| `/Ada` | file 2, block 8, file 6, block 9 | 4 | 0 |
| `/Ada/list` | file 2, block 8, file 6, block 9, file 4, block 5 | 6 | 0 |
| `/Ada/plan` | file 2, block 8, file 6, block 9, file 7, block 3 | 6 | 2 |
| `/Ben` | file 2, block 8, file 10, block 6 | 4 | 2 |
| `/Ben/trip` | file 2, block 8, file 10, block 6, file 7, block 3 | 6 | 4 |

To count a folder here means to open it and to read its names.

### What is left out

- **More files in one block.** Here, each read of a file brings one file. The book counts in the same way. On a real disk, one block has the entries of many files: with the usual sizes of ext4, 16 of them. Then all five files of our data are in one block, and `/Ada/list` costs only four reads. The scene says this in a note.
- **File systems without a table of files.** In FAT, a name in a folder leads directly to the first block. Then a name does not cost two reads.
- **The second look at the entry.** In the list of the book, the first read of the words looks at the entry of the file again. The scene keeps it in the memory, so it is not a new read.
- **A long folder or a long file** has more than one block, so it can cost more than two reads.
- **Very small folders** can be inside the entry of the file, and then the second read goes away.
- **The time of the last use.** The book lets each read write a new time into the entry of the file. Many systems do this only now and then. The scene shows only reads.
- **The map of the free blocks.** A read does not need it.
- **Two kinds of memory.** The scene keeps the things that it has read. Linux also keeps the names of a path, so a second look-up often needs neither the disk nor the lists.
- **Rights and shortcuts.** Each folder on the way must also permit the search, and a shortcut starts a new path.

### How to read this file

- The sources were read with a tool that gives text and quotes, not the pictures of a page. "(part)" means that only a part was read.
- "File" is the entry of a file in the table of the disk. The book calls it an inode, and its number an inode number.
- "Calculated" means that a small program of ours counted the cases.

## Idea 1: Each name costs two reads

**Idea.** A path is a row of names, and the disk knows only numbers. A file says which block it has. The block of a folder has names, and each of them has the number of the next file. So the search goes number, list, number, list, until the words come.

**Structure.** Two tables that call each other. The first one turns the number of a file into the number of a block. The second one turns a name into the number of a file. A path is a chain of these two steps, and each step needs the result of the step before it. So the length of the chain
is two times the number of names, with `/` as the first name, and the steps cannot run at the same time. The start is known before. Two paths with the same start share the first part of the chain. Operations: do the next step, choose another name, forget what was read.

**Usual errors.**

- "The path is one key, and one look-up finds the file." This is true for some object stores and for some new file systems, but not for the usual ones. No study was found that counts how many learners think this. It is an argument.
- "The number beside a name is the place of the file on the disk." The number leads to the entry of the file, and only this entry has the numbers of the blocks. An argument, too.
- "The entry of a file has its words." No study was found for this error. Near to it is a test for courses about operating systems. In a question about the entry of a large file and the ways to its blocks, 51% of the answers were "I don't know" before the course, and 11% after it. In a task to calculate the size of these data for one file, 44% of the students were right alone, and 39% after a talk in groups
  ([Webb and Taylor 2014](https://www.cs.oberlin.edu/~ctaylor/pubs/OSCI14.pdf), measured, indirect: it is not about paths, and there was no other group to compare with).
- "Each use of a file costs all these reads." The book says that a later open in the same folder finds most of it in the memory ([copy of the chapter](https://pages.cs.wisc.edu/~remzi/OSTEP/file-implementation.pdf), practice).

**Candidates.**

- Before the search: the disk as a strip with two regions, files on the left and blocks on the right. A bright line jumps from one region to the other. See the sketch `regions.svg`, where the two regions are two columns. It shows the places, and it shows that the way goes back and forth. But after three names, the lines cross each other, and a person must follow them to count. The path has no place in the picture. So the picture does not say which two reads belong to which name, and this is the question of the scene. Passes for the question "Where does the disk go?".
- The chain below the path. See the sketch `chain.svg`. The path is pulled apart, and each name is the head of a column with two things, a file and a block. A line connects two equal numbers. The things are in the order in which the disk reads them. The disk itself is one row of numbers below, and a thing has only its number until it is read. A second path with the same start leaves the chain at the last folder. Two names for one file end at the same thing. An empty memory takes all things away. What it suggests and what is false: the things of a chain are not neighbours on the disk. The row of the disk below shows their true order, but not the spaces between them. Passes.
- A table with one column for each place on the disk and time from top to bottom. The book uses such a table. It has each read in the right order. But it does not show what a read brings, so the reason for the next read is not in the picture. Fails: the person must know the reason already.
- A tree of folders, as in each file manager. The path is a way from the root to a leaf, and the parts with the same start are visible. But one step in the tree is one step, and not two reads. A number is nowhere. A file with two names needs two leaves. Fails: it hides what the question asks about.
- Boxes in boxes. A folder is a box, and its files are in it. This is the usual error in another form: the words of a file are not in the folder. Fails.
- A list of steps in words, as in most courses. Exact, and good for a test. It does not show that two paths share the start. Fails: the reader must hold all numbers in the head.
- Four people who send a question from one to the next, as in pictures of name servers on the internet. The structure is the same: the answer says who comes next. But there, each answer comes from another machine, and here all of them come from one disk. Fails: it would show six helpers where there is one.

**Evidence.**

- Practice: a path is resolved one name after the other, and each name is looked up in the folder that the last step gave ([manual page of Linux](https://www.man7.org/linux/man-pages/man7/path_resolution.7.html)).
- Practice: the book lists five reads for the open of `/foo/bar`: the entry of the root, the list of the root, the entry of `foo`, the list of `foo`, and the entry of `bar`. The first read of the words then looks at the entry of `bar` again, and reads its block. If the memory keeps the entry, six different things come from the disk, as in our data. The book says that the reads of an open grow with the length of the path, that the number of the root is known before and is 2 in most Unix file systems, and that the place of an entry can be calculated from its number
  ([copy of the chapter](https://pages.cs.wisc.edu/~remzi/OSTEP/file-implementation.pdf)).
- Practice: two courses list eight reads for three names after the root ([Princeton](https://www.cs.princeton.edu/courses/archive/fall15/cos318/lectures/16.FileLayout.pdf), [Austin](https://www.cs.utexas.edu/~lorenzo/corsi/439/lectures/S4.pdf)). Austin also shows the entries and the lists of this path with their numbers. We read only its text and not the picture. A third course follows the book and says what each read is for ([Hobart and William Smith](https://math.hws.edu/bridgeman/courses/331/s26/inclass/0427-ffs.pdf)). A fourth one goes through a path in words ([Stanford](https://web.stanford.edu/class/cs110/summer-2021/lecture-notes/lecture-03)).
- Practice: in one course, groups of students look for a file on a disk that hangs in the room as pages, one for each block. They send one person for one block at a time ([Austin, activity](https://www.cs.utexas.edu/~ans/classes/cs439/class/slides/fs_usability_activity.pdf)). No result was given.
- Practice: ext4 has entries of 256 bytes if nobody chooses another size, and the place of an entry comes from its number by a division ([documents of the Linux kernel](https://docs.kernel.org/filesystems/ext4/inodes.html)). Calculated: 4096 / 256 = 16 entries in one block.
- Practice: Linux keeps the names of paths in the memory, and it asks the file system for a name that it does not have ([documents of the Linux kernel](https://docs.kernel.org/5.4/filesystems/path-lookup.html), part).
- Calculated: in the example data, with one read for each thing, we tried each set of the ten things. No set with fewer than six things leads from number 2 to the words of the list. Exactly one set with six does. For file 7, there are two such sets, because it has two names.
- Measured, indirect: a tool that draws the way through the folders for the rights of a user was tried in a class. Of 44 students, 21 used it. In the questions about the way through the folders, they had 0.92 and the others 0.79 of the points. The students chose for themselves if they used the tool, so this is not a test of the picture
  ([Wang and others 2017](https://academicweb.nd.edu/~cwang11/papers/iticse17-unixvisual.pdf)).
- No study was found: two tools that draw a file system have no test of this idea with learners ([PolyFS Visualizer](https://digitalcommons.calpoly.edu/theses/1606), part; [Fileshark](https://core.ac.uk/download/223001037.pdf)).

**Recommendation.** The chain below the path. The reason is the structure: the question asks for a number, and the picture has this number as its shape, two things below each name. The place of the things on the disk is a second fact, and the row at the bottom shows it.
Files are celadon and blocks are coral, as in `crash-corners`. A line between two equal numbers has the look of `name-is-a-line`. Cream is only for the number of the reads.
