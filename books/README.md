# books

Put source books here (PDF or other formats). Git ignores everything in this
folder except this file, so the books stay on your disk and do not go to GitHub.

A scene refers to its source with a book key, a chapter and pages (`SourceRef` in
`src/scenes/types.ts`). The keys are in `src/scenes/books.ts`, with the title, the
edition and the names of the chapters. The name of the file on your disk has no
meaning for the app.

| Key | Book |
| --- | --- |
| `database-system-concepts` | Silberschatz, Korth, Sudarshan: Database System Concepts, 7th edition (2019) |
| `three-easy-pieces` | Arpaci-Dusseau, Arpaci-Dusseau: Operating Systems: Three Easy Pieces, version 1.10 (2023). Give the pages of the PDF, because the printed numbers start again in each chapter |
| `advanced-types` | Pierce (editor): Advanced Topics in Types and Programming Languages (2005) |

For a new book, add one entry to `src/scenes/books.ts` and one row here.

Scenes must not copy text or figures from a book.
