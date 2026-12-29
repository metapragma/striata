# books

Put source books here (PDF or other formats). Git ignores everything in this
folder except this file, so the books stay on your disk and do not go to GitHub.

A scene refers to its source with a book key, a chapter and pages
(`SourceRef` in `src/scenes/types.ts`). The book key is the file name without
the extension. Example: `books/linear-algebra.pdf` has the key `linear-algebra`.

Scenes must not copy text or figures from a book.
