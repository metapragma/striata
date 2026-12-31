---
section: Advanced Topics in Types and Programming Languages, sections 4.2, 5.3 and 5.4, pages 152 to 154, 193 to 197 and 202 to 204
scenes: [fence-no-step-crosses]
date: 2026-12-31
---

# Invariants: how to draw a set that no step leaves

**The question of the scene.** How can a few checks be enough for runs of any length?

**The answer.** Choose a set of states. The start is in it, and no bad state is in it. Then check each single step: does it lead from the set to a state outside? If no step does, no run can come to a bad state, because each run is one step after the other.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. No step leaves the set | A robot on a board of points without an end, and one hole. The set is one surface with a straight border. From a point in the set, each step goes along the border or away from it | Argument from the structure. A course has a robot on a grid and a set with a straight border. No test with learners | **Open: a straight border, or a pattern of cells.** The maker of the scene chose the straight border, not the owner |

**No study was found that compares pictures of an invariant.** In one study, 23 students used boxes in boxes, but the study did not test the picture. The recommendation is a reason, not proof.

What the research changed:

- The first plan was a ring of twelve points with a fence around some of them. A person can see at once where the arrows of twelve points lead. So nobody needs a fence there, and the reason for the method is lost. On a board without an end, nobody can try all runs.
- The set "all points but the hole" is now a main step of the scene. It is the natural first idea, it is true for each run, and the check still fails. A course says that the first attempts are usually like this. A paper says that a step out of the set does not have to mean an error in the program.
- The robot of the text book from MIT moves one cell in each of the four slanted directions. We calculated that a set that no step leaves, and that is not empty, is there one half of the board, the other half, or all of it: each step can be taken back, and the steps connect all points of one half. So it cannot show that a good set can be larger than needed.
- The second plan was a robot with four steps and the set "every second column". Our own reason against a straight border was wrong, and the check of this file found this. A robot can go to the left and to the right, up and down, and still never cross a straight line. This picture is better: the set is one piece, and it has a real border.

## Example data

Our own data. A point has two numbers: x to the right and y up. The robot starts at x = 0, y = 0. It has three steps:

| Step | x | y | x − 2y |
| --- | --- | --- | --- |
| to the right and up | + 2 | + 1 | stays the same |
| to the left and down | − 2 | − 1 | stays the same |
| to the right and down | + 1 | − 1 | + 3 |

The hole is at x = −1, y = 1. There, x − 2y is −3. The board has no end. For the counts, we take a part of it: 13 columns and 7 rows, from x = −6 to 6 and from y = −3 to 3. These are 91 points. The scene can show another part, so it shows no count of points.

| Number of steps | Runs | Points at which they end |
| --- | --- | --- |
| 1 | 3 | 3 |
| 2 | 9 | 6 |
| 3 | 27 | 10 |
| 10 | 59,049 | 66 |

The robot can come to 19 of the 91 points, and to each of these in at most five steps. These are the points where x − 2y is 0, 3, 6 and so on. After five steps, nothing new comes in this part of the board. But a run can leave the part that we see and come back. The scene must say this.

| The set | Points in this part | The start is in it | The hole is in it | Steps that leave it | Points of the set that no run reaches |
| --- | --- | --- | --- | --- | --- |
| Too small: only the row of the start, x − 2y = 0 | 7 | yes | no | one from each point | 0 |
| All points but the hole | 90 | yes | no | 3 | 71 |
| Under the fence: x − 2y is −1 or more | 55 | yes | no | 0 | 36 |
| The points that the robot can reach | 19 | yes | no | 0 | 0 |
| Too large: the fence is behind the hole, x − 2y is −7 or more | 82 | yes | yes | 0 | 63 |

The number of steps that leave a set is the number for the whole board without an end. The three steps into the hole come from the points (−3, 0), (1, 2) and (−2, 2). No run comes to these three points. From this part of the board, 15 steps lead from outside to a point under the fence. We do not count the step from the hole, because the robot does not leave the hole.

The hole can be at each point but the start. There are three cases.

| The hole is at | Points in this part | "Under the fence" says | "The points that it can reach" says |
| --- | --- | --- | --- |
| a point behind the fence | 36 | safe | safe |
| a point under the fence that no run reaches | 36 | nothing: the hole is in the set | safe |
| a point that a run reaches | 18 | nothing: the hole is in the set | not safe: a run comes to the hole |

### From the robot to types

| Robot | Program |
| --- | --- |
| a point | a state of the program: the rest of the program and its values |
| a step | one step of the calculation |
| the hole | a stuck state: the program is not finished, and no rule says how it goes on, such as `3()`, the call of a number |
| the points under the fence | all states that are well typed |
| the start is under the fence | the program passes the type check |
| no step leads out from under the fence | preservation: a step of a well typed program gives a program of the same type |
| the hole is behind the fence | progress: a well typed program is finished, or it can do a step |
| one look at each of the three steps | one case of the proof for each rule of the calculation |

Three things are different. In the picture, the hole stands for all stuck states, and there are many. A usual program has one next step, and the robot has three to choose from. And the statement about types is about each well typed program, not about one start. It is true for a language whose types are safe. TypeScript has holes, such as `any`, and in JavaScript the call of a number has a rule: it ends with an error.

### What is left out

- **How to find the set.** Nothing in the scene says how a person comes to this fence. Here, the check of a given set is easy. To find a set can be very difficult.
- **Steps that come in.** A step may lead from outside into the set. Our fence has such steps. A caption or a note can say that only the way out is forbidden.
- **Errors that types do not see.** With the usual types, 1 / 0 is well typed, and no rule gives its value. A book then adds an error as a result of its own.
- **Loops in a program.** For a program, the set is often a condition at the beginning of a loop. Then one step is one round of the loop.
- **Ends.** The set says that nothing bad happens. It does not say that the robot ever comes to a goal.

### How to read this file

- The sources were read with a tool that gives the text and not the pictures of a page. If a page has a drawing, we know only its title, its labels and the words about it.
- "Calculated" means that a small program of ours counted it in two ways: with the rule for the points, and with a search of up to 40 steps.

## Idea 1: No step leaves the set

**Idea.** A statement about runs of any length becomes a statement about single steps. A set that has the start, has no bad state and has no step out of it holds every run. The set may have states that no run ever reaches.

**Structure.** The objects are states, steps from a state to a state, one start, some bad states, and a set of states that a person chooses. The operation is the choice of the set. The steps never change. The check looks at each state of the set and at the ends of its steps. It does not look at runs. Three things decide: the start is in, the bad states are out, no step leads out. If the check fails, it says nothing about the runs: another set can still pass.

This is not the same as the search of the scene `until-nothing-new`. The search adds states until nothing is new, and it ends with exactly the states that can be reached. Here, a person gives a set at once, and it can be larger. The search does not end if the states that can be reached have no end.

**Usual errors.**

- "It is true for each run, so the check must pass." A course has a robot that never comes into a danger zone, and says that the set of all cells outside this zone is an invariant, but not an inductive one ([University of Washington](https://courses.cs.washington.edu/courses/cse452/23wi/lecture/L4), practice). A step from a cell that is never reached goes into the zone. A paper about a tool says: such a step does not show that the program is wrong, only that the set is not good enough ([Ivy](https://ilyasergey.net/CS6213/_static/papers/ivy.pdf), practice, part).
- A true statement that is too weak. 105 groups with 272 students wrote an invariant for a loop. The table has 256 attempts (our sum), and a group could try more than once. 96 attempts were correct. In 17 answers, the statement was that the total size stays the same, and the authors call this an invariant, but not a sufficient one ([Fowler 2021](https://par.nsf.gov/servlets/purl/10294497), measured). The students reported their attempts themselves, and the table is about one task only. In a second study with 23 students, 22% of the invariants of the second set of exercises were not complete, and without one difficult exercise 9% ([Mannila 2010](https://infedu.vu.lt/journal/INFEDU/article/494/file/pdf), measured, one course).
- To try cases one after the other. In a well known puzzle, two opposite corners of a chessboard are missing, and the question is if 31 dominoes can cover the rest. They cannot, and the reason is an invariant: each domino covers one white and one black field. Of 50 people who worked alone, 20% found this in at most 30 minutes, and those who did not find it had tried to cover the board 6.5 times on average ([Pavliuchik and Knoblich 2026](https://escholarship.org/content/qt55s731n1/qt55s731n1.pdf), measured). They had to find the reason themselves, so this is only indirect for our question.
- "The set must be exactly the states that can be reached." No study and no source was found that names this error. We expect it, because the search for all reachable states is the better known method.

**Candidates.**

- Before the search: a ring of twelve points with arrows, and a line around some of them as a fence. The person takes points into the fence, and the first arrow that crosses the line shows which point is missing. It shows a step that comes in and a step that goes out, and all sets are possible. But with twelve points, a person follows the arrows with the finger and knows all that can be reached. Passes for the question "What must be checked?". Fails for the question of the scene, because nothing in it is too large to try.
- A board of points without an end, one hole, and a set with a straight border. The robot has three steps: two along the border, one in each direction, and one away from it, seen from a point in the set. The runs are without number. But each step changes x − 2y by the same number at each point, and the set is given by x − 2y alone, so three looks are enough for this set. "All points but the hole" has three steps that leave it, and the row of the start has one at each point. The set is one piece with a real fence, there are steps that come in, and the good set is larger than needed. Against it: a person can feel that the answer is clear as soon as the line is there. That is the idea, but the scene must first show that it is not clear without the line. Passes.
- A robot that moves two cells to the side and one up or down, with the hole in an odd column. The set is every second column. The runs are without number, "all cells but the hole" has four steps that leave it, and "every second column" has none. The rule of the learning rules that one set must be visible as one object speaks against it: the set is seven separate columns, and the same color is a weak sign for a group. No step comes in from outside, and there is no fence. Passes.
- Ovals in ovals: all states, in it the set, in it the states that can be reached, and the bad states outside. Slides about the topic have the labels for the start, the set, the reachable states and the bad states ([Tel Aviv University](https://www.tau.ac.il/~sharonshoham/talks/plmw19.pdf), practice). We could not see how they are drawn. It shows that the set can be larger. Fails: there are no single states and no steps in the ovals, so a person cannot check anything, and a bad set looks the same as a good one.
- Boxes in boxes, with arrows for the steps of a program. The study with 23 students used this form: a larger box is a weaker statement, and an arrow goes from one statement to the next (the paper of Mannila, practice for the picture). Here, there are steps. Fails for the question: one arrow stands for all states of a box, so nobody can see one state from which a step leaves the set.
- A row of dominoes, as for a proof by induction. It shows "from one step to the next". Fails: there is no set and no bad state, and only one run.
- The program with a condition written at its loop. Fails for the usual error: a condition that is too weak looks as right as a good one.

**Evidence.**

- Practice: the text book from MIT has a robot on a grid without an end, the question if it can come to one cell, and the answer with "the sum of the two numbers is even". It states the principle: if a preserved invariant is true for the start, it is true for all states that can be reached ([section 5.4](https://eng.libretexts.org/Bookshelves/Computer_Science/Programming_and_Computation_Fundamentals/Mathematics_for_Computer_Science_(Lehman_Leighton_and_Meyer)/01%3A_Proofs/05%3A_Induction/5.04%3A_State_Machines)). It has two figures of the robot. We know only their titles.
- Practice, the nearest example: the course from Washington has a robot on a grid with a danger zone, a set in another color, and the sentence that we need to think only about single steps and not about paths (the page above). It has a figure that a person can use. The labels of its controls name a condition x + y ≥ 5 and the states that can be reached. A text says that a click shows all possible steps. So a set with a straight border is known practice.
- Practice: the three conditions are the same in the slides from Tel Aviv: the start is in the set, a step from the set ends in the set, and no bad state is in the set. The slides say that a system is safe exactly if such a set exists.
- Practice, for the last step: two texts about types prove safety with the two parts "a step keeps the type" and "a well typed term is a value or can do a step", and call a term without a step that is no value stuck ([Harper, chapter 6](https://ccs.neu.edu/~cmartens/Courses/7400-f24/pfpl/6-type-safety.pdf), [Cornell, lecture 21](https://cs.cornell.edu/courses/cs4110/2024sp/lectures/lecture21.pdf)). Neither text uses the picture of a set. That "well typed" is such a set is our own reading. The lecture also has a program that is not well typed and does not get stuck.
- Argument, against the method: a paper calls the search for such a set one of the most difficult parts of a proof ([paper](https://will62794.github.io/assets/papers/ind-proof-decomp.pdf), part).
- Calculated, ours: the tables above.

**Recommendation.** The straight border. The set is visible as one surface, its border is the fence, and an error in the set is an arrow that goes out over the border. The person can choose the set and the place of the hole, and these are the two choices of the idea. It is flat, because a state has two numbers. The pattern of columns has the same logic, but its set is not one object.

The two sketches use the data of this file:

![The set is all points on one side of a slanted line, and the arrows go along the line or away from it](border.svg)

![The set is every second column, and each arrow goes from a bright column to a bright column](columns.svg)
