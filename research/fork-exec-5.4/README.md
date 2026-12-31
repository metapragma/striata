---
section: Operating Systems, Three Easy Pieces, version 1.10, sections 5.1, 5.3 and 5.4, pages 63 to 70 of the PDF
scenes: [change-the-plug]
date: 2026-12-31
---

# Fork and exec: how to draw the change between the two calls

**The question of the scene.** How can a program write to a file and not know it?

**The answer.** The program writes only to its plug 1. The shell makes a copy of itself, and this copy joins its own plug 1 to the file. Then the copy gets the other program, and its plugs stay as they are.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. The copy changes its plug before it gets the other program | Two boxes, the shell and its copy. Each box has a program and a plug with a line to the screen or to a file. The copy moves its line, then the program in the box changes, and the line stays | Practice for boxes with numbered plugs. Calculated for each choice of the last step. Argument that it is clear | **Open.** Taken for the scene: the boxes with plugs. The other sketch shows two strips for each box over time |

**No study was found that tests a picture of this idea with learners.** The recommendation is a reason, not proof.

The owner asked for work without a stop. So the scene uses the recommendation, and the owner can still change it.

What the research changed:

- The first plan had three plugs for each box. The scene has only plug 1. Each program gets the same three plugs, but only one of them moves here, and six lines on a phone hide the one that matters. A note names the other two.
- The plan had only the right order. Of the four course pages that we could read, one draws the moment between the two calls in frames, and one names it next to its tables. In the other two, we found it only in words and code. None of them shows another moment. So the scene also shows that: if the shell moves its own line before the copy, all later programs write to the file, too, until somebody moves a line again.
- Our first test program on a real Linux wrote nothing into the file. The language that we used marks each new plug so that it closes at exec. So "the plugs stay" has a condition, and the scene must not say "always".
- The plan had a pipe between two copies as the last step. It is the same move with another end, and it needs one more rule: all other writing ends must be closed. The scene leaves it out.
- The book calls the separation essential for a shell, and in section 5.7 it names a paper from 2019 that speaks against fork. The paper agrees that fork is good for a shell. But it wants fork to go away, and to be taught only as history. So the scene says what the gap is good for, and not that it is necessary.
- The independent check ran the eight choices with the sign `>` in its usual meaning: it empties the file at each open. Then one of the eight choices gives another result. So a note of the scene says it for this choice.

## Example data

Our own data. The shell runs two commands, one after the other.

| Program | What it does |
| --- | --- |
| `shell` | reads your commands |
| `hello` | writes `Hello` to plug 1 |
| `bye` | writes `Bye` to plug 1 |

First the person types `hello`, and then `hello > note.txt`. In the last step, both `hello` and `bye` run, and the person chooses who moves a line. "Own" means that the copy moves its own line to the other end, before it gets its program.

At the start of the last step, `note.txt` is empty, and each move opens it so that new words go to its end (`>>` in a shell). With `>`, each open empties the file, and the choice "no, own, own" leaves only `Bye`. The other seven choices do not change.

| The shell moves its line first | `hello` | `bye` | Words of the two programs on the screen | In the file |
| --- | --- | --- | --- | --- |
| no | as the shell | as the shell | Hello, Bye | nothing |
| no | as the shell | own | Hello | Bye |
| no | own | as the shell | Bye | Hello |
| no | own | own | nothing | Hello, Bye |
| yes | as the shell | as the shell | nothing | Hello, Bye |
| yes | as the shell | own | Bye | Hello |
| yes | own | as the shell | Hello | Bye |
| yes | own | own | Hello, Bye | nothing |

### What is left out

- **The other plugs.** Plug 0 is for input, and plug 2 is for errors. They work in the same way. A note of the scene names them.
- **The number of a new plug.** The copy closes plug 1 and then opens the file. A new plug gets the smallest free number, and this is 1 if 0 is in use. Programs often open the file first, with any number, and then one call puts this end on plug 1, because this does not depend on the rule. The scene shows one move.
- **Plugs that close at exec.** A plug can have a mark, and then it does not stay. The scene says only that this line stays, and not that all lines always stay. A note about the mark was not clear to two fresh readers, so the scene does not have it.
- **The place in the file.** If a copy gets its line from the shell, both plugs lead to one open file with one place for the next word. So the words come one after the other. If each copy opens the file itself, each one has its own place. Then the words come one after the other only if each copy writes at the end of the file. The scene does not show this place, but a note names the condition: the sign `>>`.
- **The words that you type.** They come on the screen by another way, not through plug 1 of the shell. They stay there when the shell moves its line. The scene shows the command in the box of the shell, and not on the screen.
- **The memory of the copy.** Fork gives the copy its own memory. Exec throws it away. Real systems copy a page only when somebody writes to it, so the copy is cheap for a small program such as a shell, and slow for a large one.
- **The end of the copy.** The shell waits until the program ends, and then it reads the next command. With the sign `&`, it does not wait.
- **Commands inside the shell.** A shell does some commands by itself, without a copy. If such a command writes to a file, the shell moves its own line to the file, writes, and moves the line back. So a shell can move its line, but it must not leave it there.
- **Pipes.** The same move, with a pipe in the place of the file. Then all other writing ends must be closed, or the reader never sees the end.

### How to read this file

- The sources were read with a tool that gives text and quotes, not the pictures of a page. If a page has a drawing, we know only its labels and the words about it. "(part)" means that only a part was read.
- "Plug" is our word for a file descriptor. The word "copy" is the child process, and the shell is its parent.
- "Calculated" means that a small program of ours ran the case on a real Linux. The independent check wrote its own program for the same cases.

## Idea 1: The copy changes its plug before it gets the other program

**Idea.** Fork makes a copy of the shell, with the same program and the same plugs. The copy is still the shell, so the code of the shell can prepare it: it moves one plug to a file. Exec then changes the program and leaves the plugs. The new program writes to plug 1 as always, and its words go to the file.

**Structure.** A thing has two parts that change independently: what it is, and where its links go. The first operation copies the thing with both parts. The second operation changes only what it is. A third operation moves one link. In this design, only the thing itself does it, with the code that it has at this moment.
So there is one time in which the old code can still act and only the copy is changed: after the copy, and before the new code. What stays the same: the box of the shell, the number of the plug, and the code of the program.

**Usual errors.**

- "The program reads the sign `>` and opens the file." The shell reads it, and the program never sees it. No study was found that counts this error. It is an argument.
- "Two calls are a waste: copy all, then throw it away." This is a real question of cost, and the paper below asks it. But the time between the two calls has a use.
- "The plug of the shell moves." If this were true, the next command would write to the file, too. One task in the book lets the copy close its plug 1 and then write. An argument.
- "Two plugs with the same end are tied together." A page for users of a shell says that many people think this. In truth, each plug has its own line, and a later move of one plug does not move the other one ([BashFAQ 055](https://mywiki.wooledge.org/BashFAQ/055), practice, without numbers).

**Candidates.**

- Before the search: two boxes, the shell and its copy. Each one has a program and three numbered plugs with lines to the screen. The person moves plug 1 of the copy to a file, and then exec changes the name in the box. This is the next candidate, with two plugs that never move, and it gets the same verdict: passes for "Why does the program not know the file?", and not for the moment.
- Boxes with one plug. See the sketch `boxes.svg`. The color of a box is its program, and the line is where its words go. So "exec changes the program and not the plugs" is one look: the color changes, and the line stays. The word goes along the line, so the reader sees why the program need not know the file. The usual error is visible: nothing in the box of `hello` names the file. A click on a plug moves its line, and this is the operation of the idea. The time is not in the picture. It is only in the motion, so the scene must name the moment. What it suggests and what is false: a line looks like a private wire, but after fork, two lines can end at one open file. One rule from `learning-rules.md` speaks for it: use motion where the change itself is the thing to learn (g = 0.647). One speaks against it: do not expect much from motion alone (abstract pictures: g = 0.006). Passes for the question "Why does the program not know the file?". The moment must come from the words and from the last step.
- Two strips for each box over time. See the sketch `strips.svg`. The upper strip is the program, and the lower strip is the end of plug 1. Fork copies both strips. Exec changes the upper strip only. The gap between the two calls is a length, and a person can put the change into it. It works for all three moments: before the copy, in the gap, and after exec. But the screen and the file are only words in a strip, and nothing goes there. The person must first learn that the two strips belong to one box and that the way to the right is time. Passes for the question "When must the plug change?".
- The code of a shell, with the calls in their order. Courses and the book show it. It is exact. The gap is an empty line between two calls, and the state of the plugs is not there. Fails: the reader must run it in the head.
- Three tables with arrows: the plugs of each process, the open files, and the files on the disk. Courses use them to show that two processes share one place in a file. The middle table is one step too many for our question. Fails: it answers another question, who shares the place in the file.
- One box with three plugs, and arrows to the ends, for each sign in a command. A page for users of a shell draws it to explain the order of the signs. For one command, there is only one box. The words of the page say that the shell makes the change, but the drawing does not show it. Fails: nobody sees who makes the change, and that the shell keeps its own line.
- A line from the plug of the copy to the plug of the shell. It shows where the copy got its line. Fails: a later move of the plug of the shell would also move the copy, and this is the usual error above.

**Evidence.**

- Practice: the book says that the two calls let the shell run code after fork and before exec. In its example, the copy closes its standard output and opens the file, and the program then writes to the file without a change ([copy of the chapter](https://pages.cs.wisc.edu/~remzi/OSTEP/cpu-api.pdf)).
- Practice: after fork, the plugs of the copy lead to the same open files as the plugs of the first process, with one shared place in each file ([manual page of fork](https://man7.org/linux/man-pages/man2/fork.2.html)). Plugs stay open at exec, but a plug with the mark "close-on-exec" is closed ([manual page of execve](https://man7.org/linux/man-pages/man2/execve.2.html)). A new plug gets the smallest free number ([manual page of open](https://man7.org/linux/man-pages/man2/open.2.html)). A reader of a pipe sees the end only when all writing ends are closed ([manual page of pipe](https://man7.org/linux/man-pages/man7/pipe.7.html)).
- Practice: a course shows the change as a row of frames, with a table of plugs in each frame ([Princeton](https://www.cs.princeton.edu/courses/archive/spr12/cos217/lectures/21ProcessIOMgmt.pdf), labels only). Another one says that exec leaves the table of plugs, and that a change of the plugs 0 to 2 works without the knowledge of the program ([Stanford](https://web.stanford.edu/class/archive/cs/cs111/cs111.1272/lectures/11/Lecture11.pdf), labels only). A third one writes the rule "after fork, before exec" next to its table ([Virginia](https://www.cs.virginia.edu/~cr4bd/3130/S2024/slides/20240213-slides.pdf), labels only). A fourth one has the change in a program with comments ([Tennessee](https://web.eecs.utk.edu/~jplank/plank/classes/cs360/360/notes/Dup/lecture.html)).
- Practice: a page for users of a shell draws the three numbered plugs as boxes with an arrow to the end of each one. A usual mistake there is the wrong order of two signs ([redirection tutorial](https://bash-hackers.gabe565.com/howto/redirection_tutorial)).
- Argument for the separation, from a source: the book calls it essential for a shell. The paper against fork agrees that fork is good for a program with one thread and little memory, such as a shell.
- Argument against fork, from a source: fork is slow for large programs, it does not work well with threads, and it gives all to the copy unless somebody says no. The same paper says that the space between fork and exec has a use, because the copy can change its state with the same calls as always. It says that fork should be taught as history, and not as the first way to start a program. It names other ways: one call with a list of orders, and calls that work on another process ([Baumann and others 2019](https://www.microsoft.com/en-us/research/publication/a-fork-in-the-road)).
- Calculated: all eight choices of the last step were run on a real Linux with fork, close, open and exec. The results are in the table above. The independent check ran them again with three ways to open the file, and only the choice "no, own, own" depends on the way. A move by the shell before the copy sends the words of both programs to the file. A move by one copy changes only the words of its own program.
- No study was found. A test for courses about operating systems has no question about fork, exec or plugs ([Webb and Taylor 2014](https://www.cs.oberlin.edu/~ctaylor/pubs/OSCI14.pdf)). Four searches for studies about learners and these calls gave no result. Two sources are near it. A course with 58 students had fork and exec in one session, with pictures of the state of each process over time. It has a survey and a group interview, and no test of learning ([Giraldeau and others 2014](https://peer.asee.org/23101.pdf)). An older program for students shows how processes and pipes are connected ([Robbins 2002](https://www.sciweavers.org/node/293941), abstract only).

**Recommendation.** The boxes with plugs. The reason is the structure: a process has two parts that change independently, and in this picture they are a color and a line. The picture also shows the thing that the question asks about, a word that goes to a file. The strips are better for "when", so the scene must say the moment in words, and its last step must show what another choice does.
The program `shell` is coral and the other programs are celadon. A box that the caption does not talk about has the quiet form of its color. The plug and its line have no partner color, because they belong to both. Cream is only for the word where the program has written it, in the answer and in the last step.
