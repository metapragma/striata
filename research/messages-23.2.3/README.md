---
section: Database System Concepts, 7th edition, section 23.2.3, pages 1108 to 1110, and Operating Systems - Three Easy Pieces, version 1.10, sections 48.3, 48.5, 49.6 and 49.7
scenes: [send-until-answered]
date: 2026-12-31
---

# Send again, count once: how to draw the idea

**The question of the scene.** No answer came. Is it safe to send the message again?

**The answer.** If the work adds something: only if the message has a number, and the receiver notes the number
and does the work in one step before it answers. Then the sender can send until an answer comes, and the work
counts one time.

**Pages not compared yet.** Of the first book, only page 1137 (messages must keep their order for copies)
and page 1162 (persistent messages) were at hand on the day of this file. The pages 1108 to 1110 are not
compared yet. The rules below come from our own calculation and from open sources. Of the second book, the free
chapters [48](https://pages.cs.wisc.edu/~remzi/OSTEP/dist-intro.pdf) and
[49](https://pages.cs.wisc.edu/~remzi/OSTEP/dist-nfs.pdf) were read. They agree with this file:

- Section 49.7 has the same three cases as our last step: a lost request, a failed server, a lost reply. The
  sender does the same in all three: it waits for some time and sends again.
- There, a second send is safe because most requests give the same result when they are done again. Some do
  not. The example is to make a folder: the second try gives an error, although the first one worked. The
  chapter leaves this open. Our payment is worse: a second try changes the money again.
- Section 48.3 has the number for this: a copy gets an answer again, but it does not go to the program. The
  receiver there notes one counter, because the messages come in order. Our receiver notes each number.
- Section 48.5 says "exactly once" only for a run without a failure. The failure between the work and the
  number is not in these sections. This part comes from the first book and from our calculation.
- The page numbers of section 48.5 in the scene are counted from the pages of the free chapter.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. No answer has more than one reason | One payment two times, one row for each thing that can have happened. The bank of the sender is equal in both rows. One decision goes into both rows | Calculated that the numbers are right. Argument that the picture is clear | **Two pasts, one decision.** The recommendation was taken without a separate answer of the owner, so it can still change |
| 2. The number and the work are one step | The same two rows. Now the bank of the receiver fails between two parts of its work: one row for each order of the parts. Then the two parts close to one piece | Calculated for each place of a failure, and for all states with up to five sends. Argument that it is clear | **The same rows, with a failure.** Taken in the same way |

**No study was found** that tests a picture of a lost answer with learners (four searches). So the
recommendations are reasons, not proof.

What the research changed:

- The first picture was one row: a message, a lost answer, the same message again, and the number that
  stops the second count. It shows only the case in which the number is necessary. In the other case, the
  first message was lost, and there the copy must count. A receiver that ignores each second message would
  look right in the first picture. Two rows show that the receiver needs the number and not the word "again".
- "Send again" is not the opposite of "safe". To stop is also a decision, and it is wrong in one of the
  two rows. So the scene asks for the decision first and then shows both of them in both rows.
- The number alone is not sufficient. If the number and the work are two steps, a failure between them
  gives the work two times or never. A wrong design looks right in most cases: if the number and the work
  are two steps, 8 of the 10 cases in the table of idea 2 are right. So the last step shows three rows at the
  same time.
- To answer too early is an error of its own. After the answer, the sender does not send again, so a
  failure then loses the work. The first film only said this, and a reader could not see why. Now two rows
  show it.
- The words "delivered exactly once" are under dispute. [One
  argument](https://bravenewgeek.com/you-cannot-have-exactly-once-delivery/) says that it is not
  possible, and [another one](https://brooker.co.za/blog/2014/11/15/exactly-once/) says that the effect
  counts and not the delivery (both: argument). So the scene says "counts once" and does not say
  "delivered once".
- The example must be work that adds. "Bo gets 10 more" is wrong if it is done two times. "Bo has 30" is
  not. Network file systems use this: many requests give the same result when they are done again.

### Example data

The data is our own. Ada has 50 at one bank, and Bo has 20 at another bank. Together they have 70. Ada
pays 10 to Bo. The number of the message is 7.

After the first message, no answer comes. Then Ada's bank stops, or it sends one time more:

| What happened | It stops | It sends again, no number | It sends again, with the number |
| --- | --- | --- | --- |
| The message was lost | Bo 20, together 60 | Bo 30, together 70 | Bo 30, together 70 |
| Only the answer was lost | Bo 30, together 70 | Bo 40, together 80 | Bo 30, together 70 |

The money of Bo after so many copies. "Failed": the first message came, and the bank failed directly
before the last part in the first column. The answer is not a part here.

| Bo's bank does | The message was lost | The bank failed | Only the answer was lost |
| --- | --- | --- | --- |
| no number | 20, 30, 40, 50 | 20, 30, 40, 50 | 30, 40, 50, 60 |
| first the 10, then the number | 20, 30, 30, 30 | 30, 40, 40, 40 | 30, 30, 30, 30 |
| first the number, then the 10 | 20, 30, 30, 30 | 20, 20, 20, 20 | 30, 30, 30, 30 |
| both in one step | 20, 30, 30, 30 | 20, 30, 30, 30 | 30, 30, 30, 30 |

Each cell has four numbers: for 0, 1, 2 and 3 copies. Only the last line has 30 in each column after one
copy and more.

### How to read this file

- The sources were read with a tool that gives text and quotes, not the pictures of a page. So we do
  not know all that they draw. "(part)" means that only a part was read.
- "Calculated" means a proof, or a program of ours that tried all cases. It shows that the numbers of
  a picture are right. It does not show that the picture is clear.

## Idea 1: No answer has more than one reason

**Idea.** A sender that gets no answer cannot know if its work was done. Without more help, both to stop
and to send again are wrong in one of the cases.

**Structure.** Objects: two banks, a message, an answer, and the two things that can have happened.
Operations: send, count, answer, lose a message, decide. What stays the same: all money together, and the
view of the sender. The sender has the same view in both cases, so it must do the same in both.

**Usual errors.** No study was found that counts them. These two are our own argument. "No answer, so the
message was lost": if a message and an answer are lost with the same probability of 1 in 100, and nothing
else fails, the work was done in about half of the cases without an answer. "The message arrives exactly
one time": in the network, it can arrive many times (see the two texts above).

**Candidates.**

- Before the search: one row with one message, a lost answer, and the same message again. Fails alone: it
  shows one case, and there the reader knows more than the sender.
- **A. Two pasts, one decision** ([sketch](two-pasts.svg)). The row stands two times, one above the
  other: the message was lost, or only the answer was lost. The two banks of the sender are equal and are
  one group. The person decides one time, and the decision counts in both rows. Passes. It is also the
  picture of `network-split` and of `nobody-knows`: one view, and the pasts that fit it.
- **B. You are the sender.** The other side is covered, and the person decides before the cover opens.
  Passes only as the first moment of A: if only one past comes out, a lucky decision looks like a rule.
- Two columns with time down and arrows between them. A free textbook draws the idea in this way, in three
  pictures: no loss, a lost request, a lost reply
  ([OSTEP](https://pages.cs.wisc.edu/~remzi/OSTEP/dist-intro.pdf), practice, part). Passes for the
  question "in which order?". But each picture shows both sides, so it also shows what the sender cannot
  see. The money is not in it.
- Packets that move and get lost in a simulation of a network. Fails: it shows lost packets, but not that
  the sender sees the same in two cases. In a test with 18 learners, nobody named "sending again" in an
  open answer after it. In a question with choices about lost packets, all 18 were right after it, against
  14 before, which can be chance ([Kitamura
  2025](https://ir.library.osaka-u.ac.jp/repo/ouka/all/103626/IEEE_TALE_2025_Kitamura.pdf.pdf), measured,
  part). There was no group without the simulation.
- A table with the decision and the case. Passes as a test of the numbers. Fails for "why?": it has no
  equal view.

**Evidence.** Calculated: if the sender stops, the work is done 0 or 1 time. If it sends again without a
number, it is done 1 or 2 times. With the number, it is done 1 time in both cases. Measured, indirect:
24 people with a line for each machine did much better in total than 15 people with plain logs, but not in
each question. The comparison of two runs was the hardest one: 3 of the 24 were right, and 1 of the 15
([Beschastnikh 2020](https://homes.cs.washington.edu/~mernst/pubs/visualize-distributed-tosem2020.pdf),
part). So only one thing is different between the two rows, and equal things have equal places.

**Recommendation.** A, with B as its first moment. First one payment that works, then the same payment
without an answer. After the decision, both decisions are tested in both rows. Then the number comes.

Say these limits in the scene: a copy is the same message with the same number, not a new message. The
copy is not done again, but it gets an answer. If not, the sender would send without an end. Not in the
scene: a slow answer looks the same as a lost one. After a long time without an answer, a person must
decide.

## Idea 2: The number and the work are one step

**Idea.** The receiver must note the number and do the work in one step. It answers only after this step.

**Structure.** Objects: the money of Bo, the noted number, a failure of the bank. Operations: add, note,
fail, work again, get the copy. What stays the same: what was written before the failure is still there
after it. A step is there completely or not at all.

**Usual errors.** No study was found. Practice shows them: a network file server that keeps the numbers
only in its memory loses them in a failure ([NFS
version 3](https://freesoft.org/CIE/RFC/1813/47.htm), practice, part). And "the receiver can forget the
number after the answer": it does not know if the answer arrived. One system deletes the number when the
sender says that it has the answer, or when the sender counts as failed
([RIFL](https://web.eecs.umich.edu/~manosk/assets/papers/rifl.pdf), practice, part). Others keep it for a
minimum time, for example [at least 24 hours](https://docs.stripe.com/api/idempotent_requests) (version 1
of that interface, practice).

**Candidates.**

- **C. The same two rows, with a failure** ([sketch](one-step.svg)). Above, the bank has added the 10 and
  not noted the 7. Below, it has noted the 7 and not added the 10. The copy comes to both. Then the two
  parts close to one piece, and the bank fails before this piece or after it. Passes: the piece is there
  or not there, as in the idea.
- A list of the steps with a cut that a person moves. Passes for "where can it fail?". Fails as the first
  picture: the person sees no money until the end of the list. Our last step does the same with three
  fixed failures.
- A box with the word "transaction". Fails: the word is the thing to explain.
- An outbox: a table of messages at the sender, and a program that reads it
  ([pattern](https://microservices.io/patterns/data/transactional-outbox), practice, part). It is the
  same idea for the other side. Passes for the question "what must the sender do in one step?". In the scene,
  the 7 at Ada's bank and the 40 are one piece too.

**Evidence.** Calculated for each design: something goes wrong with the first message, and then one copy
comes without a failure. The table has the number of times that the work counts. The first number: the
message was lost. The next numbers: the bank fails before its first part, before its second part, and so
on. The last number: all parts are done, but the answer was lost. If an answer arrived before the failure,
no copy comes.

| The receiver does | Counts | Right in all? |
| --- | --- | --- |
| add, answer (no number) | 1, 1, 2, 2 | no |
| add, note, answer | 1, 1, 2, 1, 1 | no |
| note, add, answer | 1, 1, 0, 1, 1 | no |
| answer, then one step | 1, 1, 0, 1 | no: with the answer, the sender stops |
| one step, then answer | 1, 1, 1, 1 | yes |

A second program went through all states of one payment with up to five sends. Each message and each answer
can be lost, and the bank can fail at any moment and any number of times. It works on one message at a
time. Only the last design never counts two times and has the count 1 in each state in which the sender has
an answer. Without an answer, its count is 0 or 1.

With real systems, a late copy can come after the number was deleted, and two copies can be in work at the
same time. Then the design needs a limit in time, and the check of the number must be in the same step.

**Recommendation.** C. The person ends with a choice of the design and with the number of copies, over
three rows at the same time.

Say these limits in the scene: the bank keeps the number while a copy can still come. It answers only after
the step. Not in the scene: an effect outside of the database, such as a printed letter, cannot be in the
step. One reader of the film wanted to repair a printer in this way. A value that is set ("Bo has 30") needs
no number for a direct copy, but a late copy can still destroy a newer value.
