---
section: Database System Concepts, 7th edition, section 14.3.3, pages 641 to 644
scenes: [btree-split]
date: 2026-12-25
---

# Insertion into a B+-tree: how to draw the split

The example data is our own: 12 keys in 5 leaves, and key 4 arrives. A node has at
most 5 pointers, so a leaf and an inner node hold at most 4 keys. The sketches and
the numbers come from a script.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. The split goes up | Keys on a line, with walls between them. A split is a wall that grows by one floor. At the end it changes into the usual tree of boxes | Argument, with weak indirect support | **Chosen: neither. Signs over the cuts, then the tree of boxes** (see the last part) |

**No study was found that tests a picture of a B-tree or a B+-tree with learners.**
The recommendation is a reason, not proof.

- New: the walls. They show why a key is copied at a leaf and moved at an inner node.
- Confirmed: the tree of boxes is the usual picture, and it is correct.
- For both pictures: the split up to the root is rare. Show an insertion without a
  split first.

## Idea 1: The split goes up

**Idea.** A full leaf splits into two and gives a separator to its parent. If the
parent is then too full, it splits too, up to a new root.

**Structure.** Without the words of the topic: a sorted line is cut into intervals.
The cuts are sorted too, so they are cut into intervals again. Objects: keys, cuts,
levels. Operations: put in a key, make a cut, lift the middle cut by one level. The
same: the order, all leaves at the same depth, and one cut less than there are leaves.

Two splits are easy to confuse, so draw them on the same data, one after the other. At
a leaf, the separator is a copy and the key stays. At an inner node, the separator
moves and does not stay.

**Usual errors.**

- No measurement was found for errors in B+-tree insertion.
- The step that splits a node is missed or done wrong. In red-black trees this step is
  the color flip. It was the largest group of insertion errors before teaching in each
  of four semesters, 161 of 374 errors
  ([Nguyen, thesis](https://www.cs.cmu.edu/~hn1/documents/undergrad-thesis/thesis.pdf),
  measured, 138 students enrolled, parts read). The color flip is the split of a node
  with 4 children ([Princeton](https://www.cs.princeton.edu/courses/archive/fall14/cos226/lectures/33BalancedSearchTrees.pdf),
  practice). Weakness: another tree, no control group, no count of the chances for each
  error, and the split was done on the way down. So it does not show that learners
  forget the way up.
- 21% thought that the root stays the middle value after insertions into a binary
  search tree ([Identifying Student Difficulties with Basic Data Structures](https://www.cs.swarthmore.edu/~kwebb/papers/DataStructuresDifficulties.pdf),
  measured, 249 students, parts read). Another tree, so indirect.
- The middle key is moved out of a leaf, not copied. One author lists it first among
  the mistakes that they see in reviews
  ([thelinuxcode](https://thelinuxcode.com/insertion-in-a-b-tree-with-a-b-tree-mindset-splitting-rules-separators-and-a-runnable-python-implementation/),
  practice, an opinion without numbers).

**Candidates.**

- Walls. Keys stand on a line. A wall stands between two leaves, and its top is the
  level of the separator. A node is the slab between two higher walls. Leaf split: a new
  wall, and no key leaves the line. Inner split: the middle wall grows and cuts the slab
  above. New root: a wall grows out of the top. Passes. Limits: a slab is as wide as its
  range, not as its size on disk. The pointers are not visible. A wall between two equal
  keys has no clear label, so the keys must be unique.
- A tree of boxes with lines. It is the usual picture, and it shows pointers and the
  way of a search. Passes. Weakness: "copied" and "moved" look the same,
  because in both a number goes up. All boxes move at a split.
- Towers on the keys, as in a skip list. Fails: a separator is not a key. It does not
  have to be equal to a stored key
  ([UMD](https://www.cs.umd.edu/class/spring2021/cmsc420-0101/Lects/lect11-btree.pdf),
  practice, parts read), and a tower always stands on one.
- A carry in counting. "Too many, so one goes up" is the same. Fails: a carry makes one
  thing from ten, and a split makes two things from one.
- Boxes in boxes. Fails: the level is not visible as a height.

![Walls on a line, three moments](walls.svg)

![Tree of boxes, the same three moments](boxes.svg)

2D is enough. No third axis was found that carries information.

**Evidence.**

- Argument, from us, calculated: the walls are exact. A program with only keys and wall
  heights gave the same nodes as a B+-tree after each of 606,732 insertions, in 20,000
  random sequences with 3 to 7 pointers for each node.
- Argument, from us, calculated: with 100,000 keys in random order and 5 pointers, 34% of
  the insertions split a leaf and 9% go further. With 100 pointers: 1.5% and 0.02%.
- Practice: the same idea exists for skip lists. "Raise the middle one" is the split
  of a 2-3 or 2-3-4 tree
  ([Deterministic Skip Lists](https://files.cnblogs.com/rocketfan/Deterministic_Skip_Lists.pdf),
  parts read). No source was found that draws a B+-tree with walls.
- Measured, indirect: slabs that show levels (icicle plot) were "equivalent" to a tree
  of boxes for reading a hierarchy
  ([Barlow 2001](https://data.zhenzhi.com/details/1/864047725), abstract only, number of
  people not found). Not a B-tree, no motion, and no learning test.
- Practice: the slides of the book give the least key of the new leaf to the parent, and
  do not say "copy" or "move"
  ([chapter 14](https://www.db-book.com/slides-dir/PDF-dir/ch14.pdf), parts read). The
  Berkeley slides ask the reader to note the difference
  ([CS186](https://dsf.berkeley.edu/topics/cs186/public_html/lecs/chapter5/tsld013.htm)).
- Practice: [PlanetScale](https://planetscale.com/blog/btrees-and-database-indexes) uses
  rectangles and lines. Its text does not explain which key goes up.

**Recommendation.** The walls, then a change into the tree of boxes, so that the person
knows the figure of the book again. Order: an insertion with free space, then key 4.
Stop at the full inner node and ask "what happens now, and does 20 stay in this
node?" The answer: 20 goes to a new root and does not stay. Then compare with 6, which
went up and also stayed in its leaf.

The text of the slides lost the rounding signs, so take the middle from the book. For 5
pointers, ⌈n/2⌉ and ⌈(n+1)/2⌉ give the same split. For 4 pointers they do not.

## What the scene shows

The scene `btree-split` does not use the recommendation above. It shows signs over the
cuts, and then it changes into the tree of the book.

- The reason, an argument and not a test: the height of a wall is a code for the level, and
  the look allows no codes. The walls also do not show the pages, but the page that gets
  full is the cause of the split.
- The rounding is checked in the book (pages 641 to 644): of 5 rows, 3 stay. Of 6 pointers,
  3 stay.
- The owner accepted the picture after an early version of the scene. No learner test was
  done yet.
- Readers of still pictures, programs and not people, found faults in the words and in the
  question, and the scene has changed. This is weak evidence. Two of them still found two
  points hard: the change into the tree with lines, and why 5 signs are in a bar that has
  room for 4 during the question.
