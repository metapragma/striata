---
section: Database System Concepts, 7th edition, sections 8.1.1.2, 8.1.1.3, 8.1.2, 10.2.3 and 13.3.3, pages 366 to 370, 477 to 480 and 598 to 601
scenes: [one-way-in]
date: 2026-12-31
---

# One tree has one way in: how to draw the idea

**The question of the scene.** If each order holds its own lines, which questions are fast?

**The answer.** The question that starts at the order. All of it is in one place, so one document opens. A question that
starts at a thing inside has no way in: without a list, each document must open. Tables without a list must read all lines, too.
A document that starts at the other side changes the way in, and then the orders are copied.

**Pages not compared yet.** The book was not available on the day of this file. The rules below come from our own
calculation and from open sources. A comparison with the pages above is still open.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. One tree has one way in | Orders and their nine lines as two tables. Each line goes into its order, and each order becomes one strip: a document. A closed strip does not show what is inside. To find a bag, all five open. Then the same lines go into four strips, one for each product: the bag is one strip, and Dora stands in three | Calculated that all counts are right. Measured, indirect: of three questions along the nesting, one was clearly faster, and a question across it was not. Argument that the picture is clear | **Strips that close and open.** The recommendation was taken without a separate answer of the owner, so it can still change |

**No study was found** that tests a picture of nested documents against tables with learners, and none that counts wrong
choices between the two (about 17 searches: the structure, the practice, and the learners). So the recommendation is a reason,
not a proof. Two studies count errors of learners in the queries of a document store. They are in the part about usual errors.

What the research changed:

- The first picture counted trees at one side and rows at the other side. This gives a wrong sign: 1 against 4 for one order, and
  5 against 9 for the bag. The one tree holds the same 4 rows, and the five trees hold 14. So the scene compares places for
  the order, and it names the lines of the tables only as "all nine lines".
- "A document must open everything, and a table does not" is false. Without a list, the table reads all nine lines too. The scene
  shows both.
- The same list helps both forms. So the scene gives it to the tables first and then to the documents.
- The first picture had the price of a product as the copy. But the price in an old order is often right as it was. And the
  word "pen" stands four times in the table of the lines, too. So the copy is now the name of the customer, in documents that start at
  the product. In two tables this name is there once.
- The other way round is a part of the scene. It shows that the slow side is not a property of the bag, but of the tree.

### Example data

The data is our own.

| order | customer | things |
| --- | --- | --- |
| 1 | Ana | pen, ink |
| 2 | Ben | pen |
| 3 | Cem | pen, cup |
| 4 | Dora | ink, cup, bag |
| 5 | Eva | pen |

As two tables, these are five rows and nine lines: 1 pen, 1 ink, 2 pen, 3 pen, 3 cup, 4 ink, 4 cup, 4 bag, 5 pen.

| Question | One document for each order | One document for each product | Two tables |
| --- | --- | --- | --- |
| all of order 4 | 1 opens | 4 open, or 3 with a list | 1 row and 3 lines |
| who buys a bag? | 5 open, or 1 with a list | 1 opens | 9 lines and 1 row, or 1 line and 1 row with a list |
| who buys a pen? | 5 open, or 4 with a list | 1 opens | 9 lines and 4 rows, or 4 lines and 4 rows with a list |
| places with the name Dora | 1 | 3 | 1 |

"Who" asks for the name, and the name is in the table of the orders. So the tables read there, too.

Each customer has one order here. If Dora orders a second time, her name has a copy in the documents by order and in the table of
the orders, too, until the customers get their own table.

"With a list" means: for each product the numbers of its orders, or for each order the names of its products. The two tables
find an order and its lines by the number of the order, because this is their key.

| product | orders |
| --- | --- |
| pen | 1, 2, 3, 5 |
| ink | 1, 4 |
| cup | 3, 4 |
| bag | 4 |

### How to read this file

- The sources were read with a tool that gives text and quotes, not the pictures of a page. "(part)" means that only a part was
  read.
- "Calculated" means a program of ours. It shows that the counts are right. It does not show that the picture is clear.

## Idea 1: One tree has one way in

**Idea.** If child rows are stored inside their parent, one read brings the parent with its children. Without a list, a question
that starts at the child must open every parent.

**Structure.** Nine pairs of an order and a product. A tree puts the pairs into groups, one group for each value of one side. A
question that names this side touches one group. A question that names the other side goes across all groups. Things have one
place, so one arrangement keeps one side together. For our nine lines no order keeps both sides whole: the best one has 10 pieces for 9 groups
(calculated). A second arrangement is a list, or a copy. What stays the same: the nine pairs. This is also the
start of the relational model: the same parts and projects can be stored in several trees, and a program that is
written for one tree fails on others ([the paper of 1970](https://www.comp.nus.edu.sg/~lingtw/papers/codd.pdf), argument, part).

**Usual errors.**

- "A document is faster", without the question. A test on one machine had both results: for the best products the documents needed
  9,369 ms and the linked collections 4,288 ms, and for the data of one customer the documents were better ([the
  article](https://medium.com/dbkoda/studies-in-mongodb-schema-design-pt-1-9ebef72ae7b9), practice, part, the page names no machine
  and no number of runs).
- The first screen decides the tree, and the second question comes later. A known report tells this about shows with seasons and
  actors: then somebody asked for all work of one actor ([the
  report](http://www.sarahmei.com/blog/2013/11/11/why-you-should-never-use-mongodb/), practice, part). An answer to it says that
  the model was wrong and not the store ([the answer](https://www.ayende.com/blog/164483/re-why-you-should-never-use-mongodb),
  argument).
- "There is no need to avoid the same fact two times." 68 students wrote free text about document stores, and this was named six
  times. "No need to think about joins" was named six times, too. But 11 texts name the lack of joins as a difficulty, 14 name
  the design from the questions and from the needs of the future, and 6 name nested documents ([the
  study](https://jyx.jyu.fi/bitstreams/ba9a943f-c668-4c4a-bbb0-f8a8fc845ea7/download), measured, part: it counts opinions, not
  errors).
- The queries into a nested list are hard. In 76,168 answers of 527 students, the task that takes a list apart had the longest median
  time, 16 minutes ([the study](https://sethpoulsen.github.io/papers/alkhabaz2021insights.pdf), measured, part). In 357,215 answers of
  462 students in three kinds of stores, joins and totals were the hard parts ([the study](https://par.nsf.gov/biblio/10480313),
  measured, only the abstract). Both test the queries, and not the choice of the form.
- "You cannot search inside a document." A list of values inside documents exists ([a
  manual](https://www.mongodb.com/docs/manual/core/indexes/index-types/index-multikey/), practice).
- "The documents must read everything, and the tables do not." Without a list, both do (calculated).
- "Each tree makes copies." A line has one order, so to put it there copies nothing. Only a thing with many parents is
  copied (argument).

**Candidates.**

- Before the search: the lines move below their order, each order is a tree, and the number of open trees stands against
  the number of rows. Fails: trees and rows are two units, so 5 against 9 looks like a win for the trees.
- **A. The same lines in strips that close and open** ([sketch](documents.svg)). An order and its lines are one strip. A closed strip
  shows its head only. Passes. It breaks when an order has many lines, because a strip has a place for four. And it can suggest that the
  data are folded again for each question. In truth, one arrangement is stored, and a new one means to write all of it again.
- B. A sheet: orders are rows, products are columns, a line is a cell ([sketch](sheet.svg)). Passes for "along or across". Fails for
  the copy, because each thing stands there once. It also looks like the picture of the scene about rows and columns on a
  disk, and this is another idea.
- C. One document as text with brackets, and beside it two small documents with an id ([an example of
  practice](https://learn.microsoft.com/en-us/azure/cosmos-db/modeling-data), practice, part). Fails: the first example has one
  parent, so "who else has this?" opens one of one. A later example of the same page has more than one parent: authors and books, with
  lists of ids at both sides. This is a third form, see F.
- D. One document with a list of two values, and two rows of an index that point back to it (the manual above, practice, part). Passes for
  the list only. With one document nobody sees which documents stay closed.
- F. Two kinds of documents, orders and products, and each one keeps a list of the ids of the other kind (the page of C, practice,
  part). It has two ways in, and no copy of the name. Passes for "what do people build?". It is the list of the scene at both sides, so
  the last step has it: documents of one side, and a list for the other side. Then an answer needs the list first and the documents
  after it.
- E. A shape around each order, and a product with several orders in the overlap. Fails: the pen has four orders, so four
  of five shapes must overlap in one place.

**Evidence.** Calculated: all counts above, and a larger model with 10,000 orders and about 50,000 lines, in pages of 8,192 bytes. One order
is 1 page as a document and 2 pages from two tables. A question about a product without a list reads 503 pages of documents or 246
pages of lines. The factor 2 comes from the data of the orders that lie in the way: with short orders it is 1.2, and with long orders
6.6. With a list it is 91 pages against 82. This is for the numbers of the orders only. If the answer needs the names, the tables read
the orders, too: 503 against 329 without a list, or 496 if they read all orders, and 91 against 165 with a list. In the model, an order has 200
bytes and 1 to 9 lines of 40 bytes, and there are 500 products, so about 100 lines for each one. A short order has 40 bytes and a
long one 1,000. A document is not cut between two pages. The model has no cache, no compression, and no pages of an index. A second program
gave the same numbers. Measured, but indirect:

- 36 people, 18 in each group, used a sheet with small tables inside its cells, or the same data as normalized tables, each in its own
  sheet. Three questions follow the nesting. One was 41% faster with the nested sheet (p < 0.05). One was 31% faster, but this can be
  luck (p = 0.09), and one had no clear difference. The question that starts at a property of the parent and at one of the child had no clear difference: 14 of
  18 were right in both groups ([the thesis](https://dspace.mit.edu/bitstream/handle/1721.1/63075/725897442-MIT.pdf), measured, part). It
  tests a tool, not the idea.
- 18 people, 9 in each of two experiments, saw groups in closed boxes with copies, or in shapes that overlap. With copies they
  compared groups better and faster. But they counted the things worse in both experiments: about 20% less accurately in the first
  one, and in about twice the time in the second one ([the
  paper](https://microsoft.com/en-us/research/uploads/prod/2016/12/eulerdiagrams_infovis2010.pdf), measured, part). So boxes with
  copies are easy to compare and hard to count, and the picture must count the three Doras itself.
- 33 students answered questions about box pictures and tree pictures. Words that fit the picture were not clearly faster (22.5 s
  against 23.5 s, not significant). A second test, with a control for the right answers, found an effect (p < 0.01), and the authors
  say that words that fit can help ([the
  paper](https://www.tableau.com/sites/default/files/2023-01/Ziemkiewicz_InfoVis_2008.pdf), measured, part). So the word "open" for a
  document that closes has a weak support.
- Design in a document store was felt to be harder than in SQL by the 68 students, with a small effect (the study above).

None of them compares A with B. The idea itself is old practice. An author says that orders are stored well as one unit, and that a
question about the sales of a product goes across all units ([the
text](https://martinfowler.com/bliki/AggregateOrientedDatabase.html), argument, part). In the old tree model, a line of an order has the same
trouble. The cure was two trees with copies, or a second tree with pointers
([slides](https://www.cs.purdue.edu/homes/bb/cs348/www-S08/slides/appB.pdf), practice, only the text).

**Recommendation.** A. The question touches one strip or all of them, and this can be seen without a number. The second arrangement shows
that each tree has its own way in. The evidence is an argument and our own counts.

At the end, the person selects the start of the documents, the question, and the list, and sees how many documents open. The first task
is to find the documents that need only one opening for the order of Dora. So the person goes back from the documents by product, and the
film does not end with them as good advice.

### What the scene must not say

- "Documents are faster." or "Tables are faster." It depends on the question and on the lists.
- "One read." A large document can fill several blocks: 1,000 lines of 40 bytes need 5 pages of 8,192 bytes (calculated). So the
  scene says "one place".
- "Tables always need two places." Some systems store the lines beside their order ([an
  example](https://docs.cloud.google.com/spanner/docs/schema-and-data-model), practice, part).
- "Each document must open", without "no list". So the scene says "so far" before the list comes.
- "How many open to find a bag?" If one bag is enough, the fourth document is the end. So the question is about all bags.
- "Documents must copy." They can also keep only the number of the order, and then the name is read in a second place.
- "Only Dora has three copies because the documents start at the product." With a second order of Dora, the other forms have copies, too.
- "The usual question is all that decides." How often the data changes and how large a document gets decide, too.
- "Every copy is an error." A copy can be right, for example an address at the time of an order ([a
  manual](https://www.mongodb.com/docs/manual/data-modeling/best-practices/), practice, part).
- "Keep one document for each product." It grows without an end, and the manuals advise against this ([a
  manual](https://www.mongodb.com/docs/manual/data-modeling/concepts/embedding-vs-references/), practice, part). It is in the scene only to
  show the other way in.
- "No store can read only a part of a document." Some systems for analysis keep each inner value as its own column ([the
  paper](https://www.vldb.org/pvldb/vol13/p3461-melnik.pdf), practice, part).
