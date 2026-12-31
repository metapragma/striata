---
section: Database System Concepts, 7th edition, sections 23.7.2, 23.8.1, 23.8.3 and 23.8.4, pages 1147 to 1149, 1151 to 1152 and 1155 to 1160
scenes: [final-line]
date: 2026-12-31
---

# Raft, one list on many machines: how to draw the idea

**The question of the scene.** When can a line in the list never get lost?

**The answer.** A line of the present leader is final when more than half of all machines have it. A
new leader needs the votes of more than half, and no machine votes for a list that is behind its own.
So a machine without a final line cannot win.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. When is a line final? | Five rows, one list for each machine. The leader is lost, and the person clicks the machine that asks for votes. Each other machine compares its last line and says yes or no. The count is "of 5" | Calculated for all small lists. Argument that it is clear. Practice: lecture slides mark who can still be elected ([Princeton COS 418](https://www.cs.princeton.edu/courses/archive/fall18/cos418/docs/L11-raft.pdf), part) | **Who can win?** The recommendation was taken without a separate answer of the owner, so it can still change |
| 2. An old line on three machines is not final | The same five rows, with a line of an older leader on three machines. The border does not move. Then the leader adds a line of its own, and the border goes over both | Calculated. Practice: a quiz key, a question of a student and a bug in a library show this error | Not open: it is the same picture with one other row |

**No study was found** that tests a picture of this list with learners against another picture. So the
recommendations are reasons, not proof.

What the research changed:

- A usual picture counts the copies of a line and draws a border at three of five. It says that
  the line is final, and not why. It also looks the same for an old line, which is not final. So the
  scene asks "who can win without the line?", and the border comes after the answer.
- The reason is a little more than "two majorities share a machine". The machine that is in both groups
  must also refuse. For an old line, it can say yes.
- The lists alone do not always decide if a line is final. The number of the present leader is needed.
  So the leader has its number in the picture.
- If the leader is lost, there are only four machines to try. So a person can see all cases, and "it
  cannot win" becomes something that the person has tried.
- The longest list in the example does not win. "The longest list wins" is a documented error.
- The lost machine stays in its place, and the count stays "of 5".

### Example data

The data is our own. The machines are A to E. Each line has the name of a pilot whose base has changed,
and the number of the leader that wrote it. Each new leader gets the next number.

| Machine | 1 | 2 | 3 | 4 | Last number | Lines |
| --- | --- | --- | --- | --- | --- | --- |
| A, leader 2, lost | Ada 1 | Bo 2 | Kim 2 | | 2 | 3 |
| B | Ada 1 | Bo 2 | Kim 2 | | 2 | 3 |
| C | Ada 1 | Bo 2 | | | 2 | 2 |
| D | Ada 1 | | | | 1 | 1 |
| E | Ada 1 | Eli 1 | Lea 1 | Max 1 | 1 | 4 |

E was leader 1. It wrote three lines that no other machine got. Then A became leader 2.

| Asks for votes | Says yes | Votes | Has Bo | Has Kim |
| --- | --- | --- | --- | --- |
| B | B, C, D, E | 4 | yes | yes |
| C | C, D, E | 3 | yes | no |
| D | D | 1 | no | no |
| E | D, E | 2 | no | no |

Three votes are needed. So each machine that can win has Bo. Bo is final: it is on A, B and C, and A
counts too. Kim is not final. It stays if B wins. If C wins, the next line of C replaces it. With the
wrong rule "the longest list wins", E would get 4 votes, and Bo would be lost.

The scene leaves out Kim 2, so that there is one line less to follow. Kim is there only in the case of an old
line, with the number 4.

The case of an old line:

| Machine | 1 | 2 | 3 |
| --- | --- | --- | --- |
| A, now leader 4 | Ada 1 | Bo 2 | |
| B | Ada 1 | Bo 2 | |
| C | Ada 1 | Bo 2 | |
| D | Ada 1 | | |
| E, was leader 3 | Ada 1 | Sam 3 | |

Bo is on three machines. But if A is lost now, E gets the votes of B, C, D and E, and Bo is replaced by
Sam. If A first writes a line with the number 4 on A, B and C, then E gets only the votes of D and E, and
Bo is final together with the new line.

This case has the pattern of figure 8 in the paper of Raft. A wrote Bo itself, as leader 2. So the rule is
about the number and not about the machine: leader 4 counts only lines with the number 4. The scene says that
this is another story, because Bo is final in the first one.

### How to read this file

- The sources were read with a tool that gives text and quotes, not the pictures of a page. So we do not
  know all that they draw. "(part)" means that only a part was read.
- "Calculated" means a program of ours that tried all small cases. It shows that the numbers of a picture
  are right. It does not show that the picture is clear. The argument for all sizes is in the paper of
  Raft, section 5.4.3. The complete proof is in the thesis of Ongaro.
- The book leaves out how two lists are compared (page 1158). This rule and the reason for the rule about
  old lines come from the paper: [Ongaro and Ousterhout 2014](https://raft.github.io/raft.pdf), sections
  5.4.1 and 5.4.2.

## Idea 1: When is a line final?

**Idea.** A line of the present leader can never be lost after more than half of all machines have it,
because a machine without this line cannot get the votes of more than half.

**Structure.** Objects: five lists with a common beginning, a number for each leader, one machine that
asks for votes. Operations: add a line, copy it, lose the leader, compare two ends, vote, cut off an end
that differs and copy the list of the leader. Two ends are compared by the last number first, and by the
length only if the numbers are equal. All lists are in one order, and a machine can win if it is not
behind the one in the middle. What stays the same: each machine that can win has each final line.

**Usual errors.** "A line on more than half is final, always": the key for a quiz of the Raft study lists
this as a wrong answer that gets 1 of 6 points
([rubric](https://ongardie.net/static/raft/userstudy/rubric.pdf), practice, part). It does not say how
many people gave it. "The longest list wins the vote": a guide for students warns of it ([Students'
guide](https://thesquareplanet.com/blog/students-guide-to-raft/), practice, part). In student programs for
a near protocol, a common error is a wrong check of the answers ([DSLabs
2019](https://syslab.cs.washington.edu/papers/dslabs-eurosys19.pdf), practice, part). "More than half of
the living machines is enough", and "a line that is not final always goes away": we found no numbers for
these.

**Candidates.**

- Before the search: five rows of numbered cells. The leader goes away, and the person clicks a row as
  the candidate. Each other row compares its end and votes. It is A.
- **A. Who can win?** ([sketch](who-can-win.svg)). One row for each machine. The person clicks a machine.
  Each other machine says yes or no beside its own last line, and the sum stands at the machine that
  asks. After four clicks, the person has seen every election that can come next. It breaks in one case:
  an old leader that is cut off, but still writes, can get ahead later. So the scene loses the old
  leader completely. Passes.
- **B. Count the copies and draw the border** ([sketch](count-and-border.svg)). The usual picture, for
  example in the paper of Raft (practice, part). Good for adding, copying and cutting off. Fails for
  "why": three copies of an old line look the same as three copies of a new line.
- Two groups of three on five machines. Fails alone: for an old line the shared machine votes yes, so "a
  shared machine is enough" is false. Good as one sentence, because the reader knows it from
  `majorities-meet`.
- The rows in the order of the vote rule, with a border at the middle row. Exact, but the rows change
  their places after each line, and two equal lists get an order that means nothing. Passes only for the
  question "who can win?".
- A tree with the common beginning as its trunk. Passes for "where do two lists differ?". Fails for
  "when is it final?": the five machines are gone, and the longest branch looks like the best one.
- Messages that fly between circles. Fails: the question is what the machines have, and not how a
  message goes.

**Evidence.** Calculated for all sets of five lists with at most 3 lines and leader numbers 1 to 3
(212,520 cases of five lists and one that asks): a machine can win exactly if it is not behind the middle
one of the five lists. If a line of the present leader is on h machines, a machine without it gets at most
5 - h votes: 3 for h = 2, and 2 for h = 3. Measured, but for another question: 43 students watched one
video lecture for each protocol, with a quiz after each. They got on average 25.7 of 60 points on Raft and
20.8 on the other protocol ([Ongaro and Ousterhout 2014](https://raft.github.io/raft.pdf), part). It
compares two protocols and not two pictures, so it does not support rows. Measured, indirect: in a class
test of a game about a near protocol, the questions about the change of the leader did not improve, and
the authors think that a possible cause is that the students had not played with it ([ByzGame
2020](https://2020.debs.org/pdf/debs20-40.pdf), 34 answers of teams, no control group, part). This is a
weak reason to let the person do the election. Measured, indirect: 20 students saw that something is
possible more easily than that it is impossible (91% against 65% correct for "can it be?", [Johnson-Laird
and Bell 1997](https://escholarship.org/content/qt32d9n5j0/qt32d9n5j0.pdf?t=sh6mbo), part). So "it cannot
win" needs all cases, and here they are only four.

**Recommendation.** A. The scene starts with a line that only the leader has, and that is lost. Then the
example above, with the leader lost, and the question who can lead next. The border comes after it.

Say these limits in the scene: more than half of all machines, also of the lost ones. A line that is not
final can stay or go. First the last number counts, then the length. For some time, an old leader can
think that it still leads, and it is refused because its number is too small. Not in the scene: the random
waiting time before an election, votes that are split, and the messages that find the place where two
lists differ. Also not in the scene: each machine writes its number and its vote on its disk before it
answers (paper of Raft, figure 2).

## Idea 2: An old line on three machines is not final

**Idea.** A leader cannot call a line of an older leader final by counting copies. It becomes final
together with a later line of the present leader.

**Structure.** The same as in idea 1. The difference is one comparison: a machine with an old line has a
small last number, so it can vote for a machine that lacks this line.

**Usual errors.** Two that are opposite. "On three machines it is final": in a published list of
questions, a student reads the known example of the paper as a final line that gets lost ([Raft
Q&A](https://thesquareplanet.com/blog/raft-qa), practice, part). One library did not check the number of
the leader when it counted ([issue 220](https://github.com/canonical/raft/issues/220), practice, part).
And "an old line can never become final": we found no source for this one.

**Candidates.**

- Before the search: only a sentence in the scene. Fails: the sentence sounds wrong after the first
  idea, because three machines were enough there.
- **A. The border that does not move.** The same five rows. The third copy of the old line arrives, and
  the border stays. The person sees that E can still win. Then the leader writes one line of its own, and
  the border goes over both lines. Passes.
- The example of the paper with all its elections. Fails for this scene: it needs four leaders and seven
  or more steps.

**Evidence.** Calculated: in the example, E gets 4 votes without A, and with the new line on A, B and C it
gets 2. Calculated for five machines and small lists: if the vote rule is right but old lines are final by
counting, the shortest story that loses a final line has 8 steps, from empty lists and no leader. A step
is an election, a new line, or a copy to one machine. The loss needs several changes of the leader, and
such a line can also stay. So the scene says "it can be lost", and not "it is lost".

**Recommendation.** A, as a short last part, with lists that are ready. The good end is a part of it.
