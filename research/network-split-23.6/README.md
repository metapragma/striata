---
section: Database System Concepts, 7th edition, sections 10.2.5, 23.4.3 and 23.6, pages 481 to 482, 1125 and 1133 to 1136
scenes: [network-split]
date: 2026-12-31
---

# The network splits: how to draw the idea

**The question of the scene.** What can a copy say when it cannot reach the others?

**The answer.** The copies that are cut off see the same with a write on the other side and without
it. So they can give an old answer, or they give no answer. No program can always avoid both.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. Refuse, or risk an old answer | The five machines two times, one row for each thing that can have happened on the other side. The half that is cut off is equal in both rows. One answer goes into both rows at the same time | The rule itself is proved in the literature. Calculated that the numbers are right. Argument that the picture is clear. Indirect, measured results warn that two cases are hard to compare | **One answer for two pasts.** The recommendation was taken without a separate answer of the owner, so it can still change |
| 2. Who can go on? | The same five machines in one row, with a cut that a person can move. Each side has a count, such as "3 of 5" | Calculated for each cut into two sides. Argument that it is clear | Not open: it is the picture of the scene `majorities-meet` with a cut |

**No study was found** that tests a picture of a network split with learners, or that asks learners
what they get wrong about it. So the recommendations are reasons, not proof.

What the research changed:

- The first picture was one row with a cut, a write at the left and a reader at the right. It always shows
  an old answer. So it teaches "the answer is old" and not "the answer can be old". It also shows no
  reason. The second row, where nobody wrote, repairs both.
- The common sentence "choose two of three" is wrong in one point: the cut is not a choice. Its author
  says that, when a cut comes, a system must still choose between the other two. He also calls the
  sentence misleading, because it is too simple. So the picture has no triangle, and the scene says that
  the cut comes and nobody chooses it.
- "No answer" is not only an error message. To wait without an end is the same choice ([Brewer
  2012](https://www.infoq.com/articles/cap-twelve-years-later-How-the-Rules-Have-Changed), argument,
  part). In the proof, "available" means that each request to a working machine gets an answer ([Gilbert
  and Lynch 2002](https://www.cs.princeton.edu/courses/archive/spring22/cos418/papers/cap.pdf), part).
  The book does not say this.
- The side of the writer can also pay. If a cut leaves the writer on the small side and the rule asks for
  more than half, then the write is refused, and the old value is still the right one. At the end, the
  person can make this case.
- With two machines, no side has more than half. With five machines, each cut into two sides leaves
  exactly one side with more than half. So the picture has the five machines of the earlier scenes.

### Example data

The data is our own. It is the same small world as in `majorities-meet`: five machines store the base
of the pilot Ada. The old value is Oslo, and the new value is Rome.

| What happened at the left | Machines 1, 2, 3 | Machines 4, 5 | The newest value |
| --- | --- | --- | --- |
| Ada has moved | Rome | Oslo | Rome |
| Nobody wrote | Oslo | Oslo | Oslo |

| Machines 4 and 5 say | Ada has moved | Nobody wrote |
| --- | --- | --- |
| Oslo | old | right |
| Rome | right | wrong |
| No answer | no answer | no answer |

At the end, Rome is written at machine 1, and a person asks one machine. The cut is after machine 1, 2,
3 or 4, or there is no cut.

| Cut after | Each side answers: old answers at | Only more than half answers: refused | The write |
| --- | --- | --- | --- |
| no cut | nowhere | nowhere | done |
| 1 | 2, 3, 4, 5 | 1 | refused, so Oslo is right |
| 2 | 3, 4, 5 | 1, 2 | refused, so Oslo is right |
| 3 | 4, 5 | 4, 5 | done |
| 4 | 5 | 5 | done |

"The write" is for the rule with more than half. If each side answers, the write is always done.

### How to read this file

- The sources were read with a tool that gives text and quotes, not the pictures of a page. So we do
  not know all that they draw. "(part)" means that only a part was read.
- "Calculated" means a proof, or a program of ours that tried all cases. It shows that the numbers of
  a picture are right. It does not show that the picture is clear.

## Idea 1: Refuse, or risk an old answer

**Idea.** While the network divides the copies into two groups, no system can answer each request on
both sides and also guarantee that each read gives the newest value.

**Structure.** Objects: copies on two sides of a cut, a write on one side, a reader on the other side,
and the two things that can have happened behind the cut. Operations: cut the network, write, read,
answer or refuse, repair the network. What stays the same: no message crosses the cut, so the side of
the reader has the same view in both cases, and it must do the same in both.

**Usual errors.** No study was found that counts them. Experts name these: "Choose two of three", as if
somebody could choose to have no cut ([Brewer
2012](https://www.infoq.com/articles/cap-twelve-years-later-How-the-Rules-Have-Changed), argument, part).
"Available" is read as "little downtime", but in the rule each request at a working machine needs an
answer ([Kleppmann 2015](https://arxiv.org/pdf/1509.05393), argument, part). A machine that is cut off is
thought to know it: in two real systems, an old leader could still answer reads from its own copy for some
time ([Jepsen 2014](https://aphyr.com/posts/316-jepsen-etcd-and-consul), practice, part). And "a write to
more than half is enough": one report shows a write to a majority and then an old read ([MongoDB
ticket](https://jira.mongodb.org/browse/SERVER-17975), practice, part).

**Candidates.**

- Before the search: one row with a cut, a write at the left and a reader at the right. The person chooses
  between no answer and the old answer. Fails alone: it shows one case, and there the old answer is
  certain. The reason is not in the picture.
- **A. One answer for two pasts** ([sketch](two-pasts.svg)). The row stands two times, one above the
  other: with the write and without it. The halves that are cut off are equal and are one object. The
  person gives one answer, and it counts in both rows. The proof has the same structure: it compares two
  runs that the reading side cannot tell apart ([Gilbert and Lynch
  2002](https://www.cs.princeton.edu/courses/archive/spring22/cos418/papers/cap.pdf), calculated: a proof,
  part). No text or caption that we read describes a picture of both runs. It is also the picture of the
  scene `nobody-knows`: one view, and the pasts that fit it. Passes.
- **B. You are the side that is cut off.** The other side is covered, the person answers, and then the
  cover opens. Passes only as the first moment of A: if only one past comes out, a lucky answer looks like
  a good rule.
- Two servers and one client who writes at one and reads at the other (practice, for example [an
  illustrated proof](https://mwhittaker.github.io/blog/an_illustrated_proof_of_the_cap_theorem)). Fails:
  it shows only the run with the write, and the client itself crosses the cut.
- A table with two rows and two columns: each side answers or refuses. Passes for the question "who
  pays?". Fails for "why?": it has no equal view.
- Time lines with messages and a band for the cut. Passes for the question "when can it happen?". It shows
  one run. In a test with 39 people, such diagrams helped much against plain logs. But on the question
  that compares two runs, 3 of 24 people were right with diagrams, and 1 of 15 with logs ([Beschastnikh
  2020](https://homes.cs.washington.edu/~mernst/pubs/visualize-distributed-tosem2020.pdf), measured,
  part).
- A triangle or three circles with "choose two". Fails: nothing in it can be written, read or cut, and it
  offers "no cut" as a choice.

**Evidence.** Proved by Gilbert and Lynch: no system does both. Calculated for the example: with a cut,
there are 6 fixed rules (the left side accepts or refuses the write, the right side says Oslo, Rome or
nothing). 2 of them always answer, 3 are never wrong, and none is both. Calculated over all 120 cases with
five machines in a row, a cut at one of 4 places, no write or a write at one of 5 machines, and a read at
one of 5 machines: if each side answers, 40 of 120 answers are old. So an old answer is a risk and not a
certainty. Measured, indirect: when a person knows something that another person does not know, this
knowledge can lead to errors, but in adults the effect is small (d = 0.20 over seven experiments, 3074
people, [Ryskin and Brown-Schmidt 2014](https://pmc.ncbi.nlm.nih.gov/articles/PMC3965426/), part). So a
cover over the other side helps to ask an honest question, and it is not the main reason for the picture.
The comparison of two runs was the hardest task in the test above. So only one thing is different between
the two rows, equal things have equal places, and the equal halves are joined.

**Recommendation.** A, with B as its first moment. The answers are tested one after the other. Then the
two ways that a system can choose, and the repair.

Say these limits in the scene: to wait is also "no answer". The cut comes, and nobody chooses it. While
all messages arrive in time, the rule asks nothing. Not in the scene: a very slow network looks like a
cut, so the same choice can come without a broken line. Without a cut, a system can still give old
answers, if a write does not wait for the other copies (page 1136). The meaning of "consistent" here is "a
read gives the newest value" (page 481). The meaning on page 1134 is weaker.

## Idea 2: Who can go on?

**Idea.** If a read and a write each need more than half of all copies, then at most one side of a cut
can go on, and it never gives an old answer. The other side must refuse reads too, not only writes.

**Structure.** Objects: five places in a row, a cut, a count on each side. Operations: move the cut, ask
a machine. What stays the same: the two counts together are five, so at most one is more than half.

**Usual errors.** A list of questions from a course asks if the requests on the small side are lost, and
if "majority" means more than half of the living servers or of all servers ([Raft FAQ,
MIT](https://pdos.csail.mit.edu/6.824/papers/raft-faq.txt), practice, part). It does not say how
many people asked. We found no source for "in a cut, everything stops". A lab of another course warns that a server
without a majority must also not finish a read ([Utah](https://users.cs.utah.edu/~stutsman/cs6450/lab3),
practice, part).

**Candidates.**

- Before the search: the picture of `majorities-meet` with a cut at a fixed place. Fails for the
  question "which side?": with one place, "the left side" looks like the rule.
- **A. The same row, and the person moves the cut** ([sketch](move-the-cut.svg)). Passes.
- Seven people around a cut, who smile or frown ([Brooker
  2024](https://brooker.co.za/blog/2024/07/25/cap-again/), practice, part). It shows well that most
  people can be on the good side. Fails here: a face is a code, and it judges.

**Evidence.** Calculated: of all ways to cut into two sides, a side with more than half is left in 0 of 1
(two machines), 3 of 3 (three), 4 of 7 (four), 15 of 15 (five) and 21 of 31 (six). In a row, a cut has
only 4 of the 15 ways, and each has such a side. With more than two parts, perhaps no part has more than
half. In a collection of 136 real failures by network splits, 29% came from a partial split: some machines
still reached both sides ([Alquraan 2018](https://usenix.org/system/files/osdi18-alquraan.pdf), practice,
part). The scene shows only a complete cut into two parts.

**Recommendation.** A. The person also chooses the rule: each side answers, or only a side with more than
half. Each value gives a true sentence, also when there is no cut, and when the write is refused.
