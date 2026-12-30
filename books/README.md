# books

Put source books here (PDF or other formats). Git ignores everything in this
folder except this file, so the books stay on your disk and do not go to GitHub.

A scene refers to its source with a book key, a chapter and pages
(`SourceRef` in `src/scenes/types.ts`). The book key is the file name without
the extension. Example: `books/linear-algebra.pdf` has the key `linear-algebra`.

The page of a scene shows the key, so all scenes of one book use the same key:

- `Abraham Silberschatz, Henry F Korth, S. Sudarshan, Database System Concepts (2019, 7th edition)`
- `Remzi H. Arpaci-Dusseau, Andrea C. Arpaci-Dusseau, Operating Systems: Three Easy Pieces (2023, version 1.10, pages of the PDF)`

Scenes must not copy text or figures from a book.
