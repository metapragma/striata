---
section: Operating Systems, Three Easy Pieces, version 1.10, section 6.2 (the new kernel stack), section 6.3 (second half), sections 4.1, 4.5, 15.5 and 23.2, PDF pages 51 to 52, 56 to 58, 82 to 84, 86 to 89, 180 and 300
scenes: [in-as-a-out-as-b]
date: 2026-12-31
---

# Context switch: how to draw a call that returns in another program

**The question of the scene.** Why does a call for the game return for the music?

**The answer.** A return takes the top note of the pile on which the CPU stands, and goes on there. Inside the call, the CPU changes to the pile of the
music. On this pile lies the note of an older call, which the kernel made for the music. So the call that returns is not the call that was just made.

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. In as A, out as B | One pile of notes for each program, side by side. The CPU stands on one pile. A call puts a note on it, a return takes the top note, and the switch only moves the CPU to another pile | Calculated that the model loses and repeats no step. Argument that it is clear | **The piles.** The recommendation was taken without a separate answer of the owner, so it can still change |

**No study was found that tests a picture of this idea with learners.** The recommendation is a reason, not proof.

What the research changed:

- Before the search, the CPU was a box beside two piles, with a line to the pile that is in use. Now the CPU stands on the pile. So the switch is one move of one thing, and no line stays between the CPU and a pile. An arrow shows the move.
- A third pile is new: a program that never ran. Its pile is empty, so a return would find no note. (A real CPU would take what is in the memory there, and jump to a wrong place.) Kernels write the notes by hand,
  as if the program had stopped before. In a real kernel, the upper note names a small start function, and not the place after the call. The switch and the return are the same, and a note in the scene says this.
  This is the best test of the idea, because it shows that "start" and "go on" are the same.
- The scene first shows a return **without** a switch: the timer rings, and the game goes on. Later the same kind of return ends in the music, because the CPU stands on another pile.
  A return without a switch is common in a kernel where a turn is longer than one tick of the timer. The teaching kernel xv6 gives up the CPU at each tick.
- "The kernel starts the music from outside" is the error that we expect. So the notes of the music lie on its pile from the first second.

### Example data

The data is our own. Each program is a list of steps with numbers. A note says with which step a program goes on. A turn has two steps. In the last part of the scene, each click is a turn of one step.

| Moment | On the CPU | Pile of the music, from below | Pile of the game | Pile of the mail |
| --- | --- | --- | --- | --- |
| The start | Game 7, then 8 | Music 5, After switch | empty | |
| The timer rings | Kernel | Music 5, After switch | Game 9 | |
| A return without a switch | Game 9, then 10 | Music 5, After switch | empty | |
| The timer rings, and the kernel calls `switch` | Kernel | Music 5, After switch | Game 11, After switch | |
| The CPU has changed the pile, and two returns | Music 5, then 6 | empty | Game 11, After switch | |
| The same in the other direction | Game 11, then 12 | Music 7, After switch | empty | |
| A key press, and the kernel makes the mail | Kernel | Music 7, After switch | Game 13 | Mail 1, After switch, both by hand |
| A switch to the mail | Mail 1, then 2 | Music 7, After switch | Game 13, After switch | empty |

### How to read this file

- The sources were read with a tool that gives text and quotes, not the pictures of a page. "(part)" means that only a part was read.
- A **pile** is the kernel stack of a program. A **note** is a saved set of registers, with the place where the CPU goes on. The scene has two kinds of notes: "Game 11" is the place in the
  program, and "After switch" is the place in the kernel, directly after the call.
- "Two returns": the first one is a normal return inside the kernel. The second one is the special return from the kernel to the program.
- "In as A, out as B" means: A calls the function, and the return of this function is in B.
- "Calculated" means that a small program of ours ran the machine.

## Idea 1: In as A, out as B

**Idea.** A program that does not run is its memory, and its saved registers: one set from the program, and one from the kernel function. The kernel stops each program inside the same function. This function changes the stack, so the return at
its end uses the address that an older call left on the other stack. Then the kernel goes back to the program of this stack.

**Structure.** Without the words of the topic: some piles of places to go on, and one reader who stands on one pile. Operations: put the present place on the pile, take the top place and go on there, and
step to another pile. At each moment, the piles where the reader does not stand do not change, and each of them has the same kind of note on top.
A step to another pile changes what the next "take" gives, and nothing else in this model. Coroutines with an own stack have the same structure.

**Usual errors.**

- "A return goes back to the caller." This is true for each other function. A course for a teaching kernel says that you understand the threads once you understand why the `switch_threads()` that is called is not the
  one that returns ([Pintos at Berkeley](https://cs162.org/static/proj/pintos-docs/docs/threads/understanding-threads/), practice). The notes of a lecture ask the same at this place: "how did that happen?"
  ([MIT](https://pdos.csail.mit.edu/6.1810/2024/lec/l-threads.txt), practice).
- "It is magic." A well known comment in old Unix, "You are not expected to understand this", stands at such a return. One of its authors wrote later that the authors did not really understand it either: the code
  depended on how functions were called on one machine ([Ritchie 1992, in a copy of old messages](https://sunsite2.icm.edu.pl/packages/UnixArchive/Documentation/TUHS/Old/Usenet/notunderstand.txt), practice).
- "The kernel starts the next program from outside." We expect this error.
- How often students make these errors: no study found. A test for courses about operating systems has one question about the time of system calls and context switches, and all courses became better at it.
  Its figure has bars for this question, but we could not read them. The question is not about which call returns
  ([Webb and Taylor 2014](https://www.cs.oberlin.edu/~ctaylor/pubs/OSCI14.pdf), measured, 9 to 133 students in each course).

**Candidates.**

- Before the search: two piles side by side, and a box for the CPU with a line to one of them. Passes, but the line is one more thing to read.
- **One pile for each program, and the CPU stands on one of them.** In the kernel, the place of the CPU is the stack pointer. While a program runs, it is the
  kernel stack that the next ring of the timer will use. A note goes straight down in a call and straight up in a return, and only the switch goes to the side.
  Passes. Slides of a course have the words "from stack", "to stack" and an arrow for the stack pointer
  ([University of Virginia](https://www.cs.virginia.edu/~cr4bd/4414/S2022/slides/20220127-slides.pdf), practice, text only). So piles side by side are probably not new. We found no source in which the CPU itself moves.
  Limits: the picture has one CPU. With more of them, the kernel makes sure that two CPUs never stand on the same pile. And a pile can have more than two notes, for example if a program waits inside a call.
- One row for each program, time to the right, and each call of `switch` as a line from its start to its end, as in the scene `who-stops-it`. The reader sees that the call of the game is long, and that an old call
  of the music ends as the call of the game starts. This answers "which call returns now?". Fails: the question is "why?", and no mark says how the CPU finds the right call.
- Columns with steps: program A, the kernel, the hardware, program B. The book does it so (section 6.3). Good for the order of the steps. Fails: a return is a line of text, and nothing says where it
  goes.
- The code of the function with notes. Practice in all courses that we read. Fails: in many kernels, the code only changes the stack pointer. It does not show that the next return takes its note from another stack.
- A circle of three states: running, ready, waiting. Fails: the reader sees that a program changes its state, and not how it goes on.
- One pile for all programs. Fails, and this is a good test: on a common pile, the top note is always the note of the last caller, so the return always goes back to it.
  Some kernels do have one kernel stack. They keep the notes of each program at another place.

![Piles: a note at the ring of the timer, a note of the call, the CPU goes to the other pile, two returns, and a new pile with two notes by hand](piles.svg)

![Rows over time: the call of the game and the call of the music, each as a line from its start to its end](calls-over-time.svg)

2D is enough. The order of the piles has no meaning. The order in a pile has one: the top note is the newest.

**Evidence.**

- Calculated: we ran all 3,280 orders of 0 to 7 switches between three programs, also from a program to itself. The notes of the new program were there from the start. The machine with piles always gives the same steps as three simple counters, so no program loses or repeats a step. After each switch, the piles of the two
  programs that do not run have exactly two notes, and the upper one is "After switch".
- Calculated: if the CPU stays on its pile, the return goes back to the caller. If the pile is empty, there is nothing to take.
- Practice: in a kernel that switches only in system calls, all tasks that do not run stop in the same routine ([University of Waterloo](https://www.student.cs.uwaterloo.ca/~cs452/W18/Intel/slides/Part3.pdf), text only).
- Practice: a new program gets a stack that looks as if it were in the middle of the switch, and the slides call this a trick ([University of Virginia](https://www.cs.virginia.edu/~cr4bd/4414/S2022/slides/20220127-slides.pdf), text only).
  Another course gives a new process a false frame on its stack ([Oxford](https://spivey.oriel.ox.ac.uk/digisys-x/Lecture_14)), and a page about coroutines pushes all that the first "return" needs
  ([University of Alaska](https://www.cs.uaf.edu/2015/fall/cs301/lecture/11_16_thread_user.html)).
- Practice: kernels keep the notes at different places. In the slides of Virginia, both are on the kernel stack. In xv6 for RISC-V, both are outside of it: one in a page for the trap
  ([the xv6 book, 4.2](https://xv6-guide.github.io/xv6-riscv-book/Ch4.S2.html)), and one in the record of the process. The function then uses the restored return address and the
  restored stack ([the xv6 book, 7.2](https://xv6-guide.github.io/xv6-riscv-book/Ch7.S2.html)). The book also keeps the registers that the switch saves in the record of the process, and not on the stack
  (PDF pages 57 and 87 to 89). The scene draws the first way. The result is the same.
- Practice: that kernel never goes straight from one process to the next one. In between it runs a scheduler with an own stack ([MIT](https://pdos.csail.mit.edu/6.1810/2024/lec/l-threads.txt)). A small system from Oxford has no scheduler process, but its kernel runs on a stack of its own
  ([Oxford](https://spivey.oriel.ox.ac.uk/digisys-x/Lecture_14)). Another teaching kernel goes straight: one thread calls `switch_threads()`, and another thread starts to run ([Pintos at Berkeley](https://cs162.org/static/proj/pintos-docs/docs/threads/understanding-threads/)).
  The scene goes straight, and a note says that others do not.
- Practice: on a machine with an own memory map for each process, the map must change too ([Oxford](https://spivey.oriel.ox.ac.uk/digisys-x/Lecture_14)). A note in the scene says this.
- Rules from `references/learning-rules.md`: ask for a guess before the answer, and show two cases on the same data. Here the two cases are the return from the timer without a switch, and with one.

**Recommendation.** The piles, with the CPU on one of them. The reason is the structure: the idea says that one pointer changes and that the return is the same as always. In this picture, one thing moves to the side, and
the return is the same motion as before.
