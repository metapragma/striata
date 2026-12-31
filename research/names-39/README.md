---
section: Operating Systems, Three Easy Pieces, version 1.10, sections 39.1, 39.10, 39.14 and 39.15, pages 504 to 506, 518 to 519 and 521 to 525 of the PDF
scenes: [name-is-a-line]
date: 2026-12-31
---

# Names of files: how to draw what a remove takes away

## Result

| Idea | Recommended picture | Strength of the evidence | Choice |
| --- | --- | --- | --- |
| 1. A name is only a line | Folders as small tables on the left, files on the right, and a line between two equal numbers. A program holds a file with the same kind of line | Argument from the structure. The error has only indirect measured support | Not open |

**No study was found that tests a picture of this idea with learners.** The recommendation is a
reason, not proof.

**Question of the scene.** What is really gone when you remove a file?
**Answer.** Only a name and its line to the file. The file goes when the last line goes, and a
program that has the file open has a line too.

What the research changed:

- The scene starts with the wrong picture: each file lies in its folder, beside its name. Then the
  two parts move apart, and a line stays between them. So the error is in the picture, and not only
  its correction.
- The book frees a file when the count of its names is zero. The manual page of Linux adds a second
  condition: no program has the file open. The scene needs both.
- A shortcut (symbolic link) is not one more line of the same kind. It is a file of its own, and its
  text is a path. So its line ends at a name, and not at a file.
- The second question of the scene is not "Is the file gone?" again. It asks what still holds the
  file, and "the shortcut" is one of the answers.

### Example data

Our own data. Four entries in two folders, and one program.

| Folder | Name | Number |
| --- | --- | --- |
| Ada | list | 4 |
| Ada | plan | 7 |
| Ben | trip | 7 |
| Ada | quick (a shortcut) | 9 |

| File | Text |
| --- | --- |
| 4 | visa, keys |
| 7 | Oslo to Lima, and later Oslo to Kyiv |
| 9 | /Ben/trip |

| What happens | Lines to file 7 | File 7 |
| --- | --- | --- |
| Ada has `plan` | 1 | there |
| Ben gets `trip` with the same number | 2 | there |
| Ada removes `plan` | 1 | there |
| Ada makes the shortcut `quick` to `/Ben/trip` | 1 | there |
| A program opens file 7 | 2 | there |
| Ben removes `trip` | 1 | there |
| The program ends | 0 | gone, and its place is free |

## Idea 1: a name is only a line to a file

**Idea.** A name in a folder is a line to a file. To remove a name is to cut this line. A file goes
only when its last name and its last open use are gone.

**Structure.** Many labels can lead to one object. The object does not know its labels: it knows only
how many there are. An object lives as long as one reference is left. A symbolic link is a reference
to a label and not to the object, so it can lead to nothing. The operations are: add a line, cut a
line. The text of the object stays the same during both.

**Usual errors.**

- "The name is a part of the file, and a remove deletes the file." With one name for each file, which
  is the normal case, both views give the same result. So the error is not visible in daily use.
- "A hard link is a copy, or it follows the first name." In a forum of a course, a learner was not
  sure about it, because a sentence of the course said that a change in one place may not arrive at
  the other. The own test showed that it always does.
  [Linux Foundation forum](https://forum.linuxfoundation.org/discussion/comment/37008/), practice, one person.
- "The file is removed, so its place must be free." The support page of a large Linux vendor has an
  own article for this case: a program still has the file open.
  [Red Hat](https://access.redhat.com/solutions/2316), practice.

**Candidates.**

- Before the search: folders as small tables with names and numbers, files with their numbers, and a
  line between two equal numbers. A person clicks a name to cut its line. The set that the question
  asks about, all lines to one file, is visible at one place: the left side of the file. Two names
  are equal in the picture, so none of them looks like the original. The case "no name, but open" is
  one more line. Passes.
- A tree of folders with the files as its leaves. This is what each file manager shows. A leaf has
  one place, so a second name needs a copy of the leaf or a line across the tree. The usual error is
  the picture itself. Fails: it cannot show one file in two folders.
- Tags on the file: the file is a card, and each name is a tag on it. It shows that names are equal
  and that a tag can go away. But the names are not at the file. They are in the folders, and the
  file does not know them. Fails: it puts the names at the wrong place.
- Only a number at each file, the count of its names. This is what a listing shows. It is exact, but
  a person cannot see whose names they are, and a program is not in this count. Fails for the
  question what still holds the file. The scene shows the count of the lines beside the file, as the
  answer.
- Three columns: names, open files, files. It is the picture for the reading position, which is
  another idea. Fails: the middle column has no job here.

**Evidence.**

- Practice: the book, two courses and a wiki describe a folder as a list of pairs, a name and a
  number. [Copy of the chapter](https://www.ece.villanova.edu/~rperry/os/ostep/Chapters/39-file-intro.pdf),
  [course of Wisconsin](https://pages.cs.wisc.edu/~bart/537/lecturenotes/links.html),
  [wiki of Manchester](https://wiki.cs.manchester.ac.uk/COMP15212/index.php/Links). The last one says
  that a hard link leads to the file itself and not to another name.
- Practice: with the last name gone, a file stays until the last program closes it.
  [Manual page of unlink](https://man7.org/linux/man-pages/man2/unlink.2.html).
- Measured, indirect: 496 people without experience learned what a variable is, as a label on a value
  or as a box with a value in it. With the box, more people believed that a variable can hold more
  than one value. On simple questions with one variable, the box was better.
  [Report of the author](https://www.felienne.com/archives/6063). A variable is not a file, and it was
  one short lesson. For us: "label" is the better picture where one thing can have two names, and it
  costs something at the start. So the scene starts with one name for each file.
- Measured, indirect: two names for one object are hard also for advanced students. In a course about
  programming languages, 32 students took two tests. On a question with two variables, 19 of 32 were
  right both times.
  [Tunnell Wilson and others](https://cs.brown.edu/people/sk/Publications/Papers/Published/tfk-stu-underst-alias-proc-calls/paper.pdf).
  It is about variables and not about files, and it did not test a picture.
- Argument: a line is a stronger sign for "these belong together" than an equal color. This is in the
  general rules of the skill.
- No study was found about learners and the names of files.

The pages were read through a tool that gives a summary with short quotes. The check of the sources
was done by the writer of this file, so it was not independent.

**Recommendation.** Folders on the left, files on the right, and a line between two equal numbers, as
in "Join: look it up". A program is a third holder on the left with the same kind of line. The
shortcut is a name with its own file, and this file has a path as its text. Its line ends at a name.
The place of a removed file stays visible as an empty place with its old text, because the remove
gives the place free and does not erase it.
