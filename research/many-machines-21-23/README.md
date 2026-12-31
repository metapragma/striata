---
section: Database System Concepts, 7th edition, chapters 10, 21 and 23, pages 475 to 479, 1004 to 1012, 1017 to 1019, 1101 to 1107, 1123 to 1127 and 1161
scenes: [who-is-asked, majorities-meet, nobody-knows]
date: 2026-12-30
---

# Many machines: how to draw each idea

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. Who must answer? | A line of ids above four machines with rows. A machine that is asked has one mark, a row of the answer has another mark. One second list is divided among the same machines by the other column | Calculated that the numbers are right. Indirect, measured results for parts of it. Argument that it is clear | **Chosen: the line above the machines**, as recommended |
| 2. Two majorities always meet | Five machines in fixed places. Each has its copy, and under it what the reader got. The task: read only old copies. Later the machines change places, and two strips show why | Calculated that the numbers are right. Indirect, measured results for parts of it. Argument that it is clear | **Chosen: marks, then strips**, as recommended |
| 3. Nobody alive knows | The living machines are one object. Three possible pasts of the lost one are attached to it. Each action is tested in all pasts | Calculated that the numbers are right. Indirect, measured results for parts of it. Argument that it is clear | **Chosen: one view and three pasts**, as recommended. The time line with the band comes after it and answers "when?" |

The owner left these choices to the recommendation and can still change them.

**No study was found that tests one of these pictures with learners of these topics.** The
recommendations are reasons, not proof.

What the research changed:

- In idea 1, the first picture had one mark: the machines with a matching row light up. This is
  wrong for a hash. The machines that must be asked are not the machines that have a row. So the
  picture has two marks, and an empty place for an id that no pilot has.
- With our hash, each window of four or more whole numbers asks all machines, not almost all.
- In idea 2, the task is "read only old copies", not "choose three copies". With a read group of
  two, a random click still meets the new value in 90 of 100 cases. A person who does not look
  for the bad case can learn the wrong rule. With a read group of three, each choice meets it.
- Two strips alone looked like enough for the proof. But a strip needs neighbours, and most
  groups of three are not neighbours. So the machines first have fixed places, and they change
  their places only for the proof.
- Five copies, not four. With four copies and groups of three, a reader could count which value
  is more frequent, and it would always be right. So four copies hide why a version number is
  necessary.
- In idea 3, the first picture was the time line with a handle. It shows the reader what the
  living machines cannot know. So the time line comes after the pasts, not first.

Idea 1 has no part about copies, and idea 2 has no part about partitions. The two are usual
partners in a real system, but they answer different questions.

### Example data

The data is our own. Idea 1 uses the same pilots as the scene `btree-split`.

| id | name | base | | id | name | base |
| --- | --- | --- | --- | --- | --- | --- |
| 5 | Kim | Oslo | | 40 | Dara | Oslo |
| 10 | Ada | Oslo | | 45 | Lea | Oslo |
| 15 | Max | Rome | | 50 | Eli | Kyiv |
| 20 | Bo | Lima | | 55 | Nia | Lima |
| 25 | Jun | Rome | | 60 | Finn | Oslo |
| 30 | Chen | Lima | | 70 | Gus | Lima |
| 35 | Hana | Oslo | | 80 | Ivo | Rome |

No pilot has the ids 65 and 75.

| Rule | Machine 1 | Machine 2 | Machine 3 | Machine 4 |
| --- | --- | --- | --- | --- |
| Ranges | 1 to 20 | 21 to 40 | 41 to 60 | 61 to 80 |
| Rows | 5, 10, 15, 20 | 25, 30, 35, 40 | 45, 50, 55, 60 | 70, 80 |
| Hash: the remainder of id ÷ 4 | 0 | 1 | 2 | 3 |
| Rows | 20, 40, 60, 80 | 5, 25, 45 | 10, 30, 50, 70 | 15, 35, 55 |
| Second list, by base | Kyiv: 50 | Lima: 20, 30, 55, 70 | Oslo: 5, 10, 35, 40, 45, 60 | Rome: 15, 25, 80 |

| Question | Ranges | Hash | Machines with a row, hash |
| --- | --- | --- | --- |
| Pilot 50 | 1 machine | 1 machine | 1 |
| Pilots 65 to 80 | 1 machine | 4 machines | 2 |
| Who is in Kyiv, without the list | 4 machines | 4 machines | 1 |
| Who is in Kyiv, with the list | 2 machines | 2 machines | 1 |

Bo (20) moves from Lima to Rome. Without the list, 1 machine changes. With the list, 3 machines
change: the one with the row, the one with Lima and the one with Rome.

For idea 2: five copies of one fact, the base of Ada. The old value is Oslo with the version 7.
The new value is Rome with the version 8.

For idea 3: one trip with a flight, a hotel and a car, each on its own machine. The coordinator
is the machine "desk". All three must commit, or all three must abort.

### How to read this file

- The sources were read with a tool that gives text and quotes, not the pictures of a page. So we
  do not know all that they draw. "(part)" means that only a part was read.
- Another reader opened each source again, calculated each number again, and corrected this text.
- "Calculated" means a proof, or a program of ours that tried all cases. The program shows that
  the numbers of a picture are right. It does not show that the picture is clear.

## Idea 1: Who must answer?

**Idea.** The rows are divided among machines by one column. A question for one value of this
column needs one machine. Without a second list that is divided by the other column, a question
about that column goes to all machines.

**Structure.** Objects: values on a line, a map from each value to one machine, and a question
that is a part of the line. Operations: ask for one value, ask for a window, ask by another
column, change a row. What stays the same: each row is on one machine. A machine must be asked if
the map can send a value of the question to it. The rows that are there do not count, because the
person who asks does not know them.

**Usual errors.** 68 students wrote what is hard for them in two database systems of this kind.
"Understanding how partition keys affect queries" was the most frequent answer about writing
queries in one of the two systems, with 28 mentions ([Peltola
2026](https://jyx.jyu.fi/bitstreams/ba9a943f-c668-4c4a-bbb0-f8a8fc845ea7/download), measured,
part). The weakness: these are reports about themselves, and not tested errors. The same students
did not rate queries in this system as harder than in SQL. No study was found that measures the
errors with ranges against a hash, or with a second list.

**Candidates.**

- Before the search: a line of ids and four machines under it. The machines that have a matching
  row light up. Fails: with a hash, two machines have a row of the window 65 to 80, but four must
  be asked.
- **A. The line above the machines, with two marks** ([sketch](line.svg)). A machine that is
  asked has the color of the question. A row of the answer is bright. An id without a pilot has
  an empty place on its machine, so the person sees why this machine was asked. A question about
  another column comes from below. The second list is divided among the same machines by the
  other column. We found no text or caption about a machine that is asked and has nothing.
  Passes.
- **B. One lane for each machine, with one place for each id** ([sketch](lanes.svg)). The window
  is one band across all lanes. With ranges it meets places in one lane, with a hash in all
  lanes. This is the clearest picture for the two rules. But a place has no room for the name and
  the base. So the other column and the second list need another picture. Passes for the question
  "which rule is good for a window?".
- A ring of hash values (practice, for example the pictures that
  [InfoQ](https://www.infoq.com/articles/dynamo-riak-random-slicing) describes, part). Fails: ids
  that are neighbours are not together on it. So a window is not one part of the ring.
- Moving pictures of a question that goes to one machine or to all machines (practice, for
  example [Square](https://developer.squareup.com/blog/cross-shard-queries-lookup-tables/), only
  the captions). Fails: they show the result of the rule and not the reason. A person cannot
  predict it.
- A line from each row to its machine. Fails for a hash: with our 14 rows and the remainder, the
  lines cross 40 times. With ranges they never cross. In drawings of one graph, crossings caused
  more errors than any other fault (55 students, and only in drawings with many crossings,
  [Purchase 1997](https://link.springer.com/content/pdf/10.1007/3-540-63938-1_67.pdf), measured,
  indirect). So only the question has lines.

**Evidence.** Calculated: with a hash that takes the remainder, each window of four or more whole
numbers has all four remainders, so all four machines can have a row. Calculated for a hash that
puts each row on any machine with the same chance: a window with 3 rows has them on 2.31 of 4
machines on average. With `m` rows of the answer and `M` machines, the second list and the rows
need `1 + M(1 - (1 - 1/M)^m)` visits on average. For 4 machines and 5 rows this is 4.05 visits,
more than one visit to each machine. So the example asks for Kyiv, with one row. Motion alone may
not help: in one small study with 26 students, slides and a visual tool for another topic with
many machines gave almost the same results ([Di Rocco
2023](https://link.springer.com/article/10.1007/s11227-022-04805-9), measured, part). The authors
did not test the difference. In its example of a question that goes to many machines, a known
explanation with motion changes the rule and the column at the same time
([PlanetScale](https://planetscale.com/blog/database-sharding), practice, part), so a reader
cannot see which of them makes the question slow. The scene changes one thing at a time.

**Recommendation.** A. The same question goes to both rules, and then a question about another
column. The person predicts how many machines must look, before the lines come.

Say these limits in the scene: a real hash mixes the ids more than a remainder. The remainder is
here because a person can check it. If a window has only a few whole numbers, a system could
calculate the hash of each of them. Our window has 16 whole numbers, so this does not help.

## Idea 2: Two majorities always meet

**Idea.** If each write and each read uses more than half of the copies, each read meets a copy
with the last finished write.

**Structure.** Objects: a fixed set of copies, a group that got the write, a group that is read.
Operations: choose the members of a group, switch a copy off, change the size of a group. What
stays the same: the number of copies. If a read group misses the write group, both together have
at most all copies. So if the two sizes together are more than all copies, they meet.

**Usual errors.** No study was found about copies and majorities. A related study: 20 students
got sentences with "more than half". With one sentence 73% of the answers were right, with two
95%, and with three 48%. So two groups can be easy for many people, and the version number can be
the harder part. Many tried to make the groups meet as little as possible ([Neth and
Johnson-Laird
1999](https://www.psych.uni-goettingen.de/de/cognition/publikationen-dateien-neth-3/1999_nethjohnson-laird_the-search-for-counterexamples-in-human-reasoning.pdf),
measured, small, indirect). A course warns that the majority is "out of all servers (not just the
live servers)" ([MIT 6.824](https://pdos.csail.mit.edu/6.824/notes/l-raft.txt), argument, part).

**Candidates.**

- Before the search: five copies in a row, a write lights three of them, and the person clicks
  three to read. It is like A, but it has no second row and no task. The verdict is there.
- **A. A mark above and a mark below each copy** ([sketch](marks.svg)). Each machine has one
  place. Its copy is above, and what the reader got is below. The task is to read only the old
  value. After two old copies, only new ones are left. The version stands beside the value.
  Passes.
- **B. Two strips** ([sketch](strips.svg)). The writer takes three from the left and the reader
  three from the right. 3 + 3 is more than 5, so the strips meet. This shows the reason in one
  look. But a strip needs neighbours, and only 3 of the 10 groups of three are neighbours in a
  fixed row. The slides of a course in
  [Cambridge](https://www.cl.cam.ac.uk/teaching/2122/ConcDisSys/dist-sys-slides.pdf) also name a
  read group and a write group over five copies in a row (practice, only the text). Passes for
  the question "why must they meet?", after the machines changed places.
- Two circles. Fails: a person can draw two majorities that do not meet, and nothing in the
  picture is against it. The number of all copies is not in it.
- Two sliders for the sizes and one number (practice). Fails: the person changes sizes and not
  groups, so the reason is not visible.
- Time lines with messages (practice, for example in the same slides). They are good for the
  order of two reads during a write. Fails for this idea: the groups are not visible as one
  thing.

**Evidence.** Calculated over all pairs of groups. Five copies, write 3 and read 3: all 100 pairs
meet, with one common copy in 30 pairs, two in 60 and three in 10. Write 3 and read 2: 10 of 100
pairs miss. Four copies, write 2 and read 2: 6 of 36 pairs miss. In 3 of the 10 read groups the
new value is there only once, against two old ones. So "take the value that most copies show" is
wrong, and the version number is necessary. With four copies and groups of three this never
happens. Measured, indirect: for general questions about sets, 424 people made errors in 10.6% of
the answers with rows over shared columns, in 13.5% with Euler circles and in 20.3% with Venn
circles ([Chapman and others](https://kar.kent.ac.uk/id/document/21439), part). Two later studies
with 404 and 417 people found no clear difference between such rows and Euler circles ([Blake
2021](https://kar.kent.ac.uk/id/document/3240645), part). Rows with fewer pieces, and thin guide
lines, gave a little fewer errors. But thin lines were a little better than thick bars: 10.3%
against 11.7% errors ([Rodgers 2015](https://napier-repository.worktribe.com/OutputFile/845819),
part). The weakness of these tests: people read finished pictures of some sets with names, and
they did not learn a rule. So they do not decide between A and B. The structure does: fixed
places for the choice of the groups, and strips for the reason. Each machine moves so that the
eye can follow it.

**Recommendation.** A, and then B as the reason. Then the version number, then copies that are
off, then other sizes.

Say these limits in the scene: a write that reached fewer copies is not finished, and a read can
still find its value. The majority counts all copies, also the ones that are off. A write first
reads a majority to find the next number. Two writes at the same time also need locks, or they
can choose the same number. For other sizes, read plus write must be more than all. Not in the
scene: this rule alone does not make two writes meet. With four copies, read 3 and write 2, all
reads meet all writes, but 6 of 36 pairs of writes miss.

## Idea 3: Nobody alive knows

**Idea.** If the coordinator is lost, and all living machines promised but none has the result,
they cannot find out the result. They must wait.

**Structure.** Objects: what the living machines have written, and the pasts that fit it.
Operations: lose a machine, compare one action with each past, bring a machine back. What stays
the same: what the living machines have written is equal in each of these pasts. An action is
safe only if it is right in all of them.

**Usual errors.** No study was found about learners and this protocol. A related study: people
think that another person knows what only they know. When the other person could not know the
fact, this error came in 33% of the trials (54 people). In another experiment (45 people), the
text said that the other person does not know it, and the error still came in 27% ([Bio and
Khemlani](https://modeltheory.org/papers/2026naive-epistemics.pdf), measured, part, indirect). So
a picture that shows the reader the result can hide the problem.

**Candidates.**

- Before the search: the time line of a commit with a handle for the moment of the failure, and a
  dark band. It is B. The verdict is there.
- **A. One view and three pasts** ([sketch](pasts.svg)). The living machines are one object. The
  pasts of the lost desk are attached to it: nothing is decided, commit, abort. The person tests
  an action, and each past says if it fits. If one machine has a result, or has not promised,
  then all pasts agree on one safe action. The theory has the same structure: it takes one local
  state and asks which states of the others can exist at the same time ([Skeen
  1981](https://www.cs.purdue.edu/homes/bb/cs542-06Spr-bb/Nonblock-Skeen-81.pdf), argument,
  part). We found no text or caption about the pasts of one failure. Skeen has a graph of all
  states that the whole system can reach. Passes.
- **B. The time line with a band** ([sketch](band.svg)). It shows the time in which all must
  wait: each machine has promised, and no machine has the result. What counts is what the
  machines have written, and not the moment at which the desk is lost: if its question has
  reached all machines, it can be lost before the first promise. The time line shows one past,
  and the reader sees the decision that the living machines cannot see. So it does not answer
  "why must they wait?". Passes for the question "when can this happen?".
- The usual diagram of messages. In a known paper it shows the case without a failure, and the
  waiting is only in the text ([Gray and Lamport 2004](https://arxiv.org/pdf/cs/0408036),
  practice, part). In one test, 39 people used such diagrams or plain logs. Over all questions
  the diagrams helped much. But on the only question that compares two runs, about 3 of 24 people
  were right with diagrams, and 1 of 15 with plain logs ([Beschastnikh
  2020](https://homes.cs.washington.edu/~mernst/pubs/visualize-distributed-tosem2020.pdf),
  measured, part). Fails: this idea is about two runs that look the same.
- Points for states, with a line if a machine cannot tell two states apart ([Attiya and Rajsbaum
  2020](https://cacm.acm.org/?p=110712), practice, part). It has the right structure. Fails: a
  person must first learn what a point and a line mean.

**Evidence.** Calculated over all states that three machines and a coordinator can reach: of all
that the living machines can know, only one case has no safe action: all promised, and none has
the result. We count the pasts by what the desk has written: nothing, commit or abort. A desk
that comes back with nothing written can abort alone, or it can ask again. So abort is wrong in
one past, and commit is not safe in two. Measured, indirect: a picture helped with puzzles about
several possibilities when each possibility was drawn as a shape that fits into a place (74%
against 46% with text, 48 students). In an earlier test, a picture with symbols did not help
(28% against 32%) ([Bauer and Johnson-Laird
1993](https://escholarship.org/content/qt9k823473/qt9k823473.pdf)). The puzzles were about
people and circuits, and not about computers. So we draw each past as its own page, and we use
no sign for "or".

**Recommendation.** A for the reason. The desk is covered first, so the reader knows only what
the living machines know, and the person chooses an action before the pasts come. Then the two
cases with a safe action. Then B for "when?". The last step is a group that keeps the decision
(the book has it in sections 23.2.2 and 23.8.5; no picture of it was researched here).

Say these limits in the scene: the desk can still abort alone after all promises, so the past
with abort is real. A desk that comes back with nothing written can still abort. The waiting
ends when the desk comes back, or another lost machine that has the result or has not promised.
Until then the locks stay. The promise is on disk before it is sent.
