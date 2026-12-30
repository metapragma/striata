/**
 * The books that the scenes refer to. The start page and the source line of a
 * scene show these words. The books themselves are not in the repository: see
 * `books/README.md`.
 */
export interface Book {
  /** The part of knowledge. The start page shows it above the title. */
  readonly field: string;
  readonly title: string;
  readonly authors: string;
  readonly edition: string;
  /** Words after the page numbers, if they are not the printed numbers. */
  readonly pagesOf?: string;
  /** The name of each chapter by its number. A dialogue between chapters is not here. */
  readonly chapters: Readonly<Record<number, string>>;
}

/** The start page shows the books in this order. */
export const books = {
  "database-system-concepts": {
    field: "Databases",
    title: "Database System Concepts",
    authors: "Silberschatz, Korth, Sudarshan",
    edition: "7th edition",
    chapters: {
      1: "Introduction",
      2: "Introduction to the Relational Model",
      3: "Introduction to SQL",
      4: "Intermediate SQL",
      5: "Advanced SQL",
      6: "Database Design Using the E-R Model",
      7: "Relational Database Design",
      8: "Complex Data Types",
      9: "Application Development",
      10: "Big Data",
      11: "Data Analytics",
      12: "Physical Storage Systems",
      13: "Data Storage Structures",
      14: "Indexing",
      15: "Query Processing",
      16: "Query Optimization",
      17: "Transactions",
      18: "Concurrency Control",
      19: "Recovery System",
      20: "Database-System Architectures",
      21: "Parallel and Distributed Storage",
      22: "Parallel and Distributed Query Processing",
      23: "Parallel and Distributed Transaction Processing",
      24: "Advanced Indexing Techniques",
      25: "Advanced Application Development",
      26: "Blockchain Databases",
    },
  },
  "three-easy-pieces": {
    field: "Operating systems",
    title: "Operating Systems: Three Easy Pieces",
    authors: "Arpaci-Dusseau, Arpaci-Dusseau",
    edition: "version 1.10",
    pagesOf: "of the PDF",
    chapters: {
      2: "Introduction to Operating Systems",
      4: "The Process",
      5: "Process API",
      6: "Limited Direct Execution",
      7: "CPU Scheduling",
      8: "The Multi-Level Feedback Queue",
      9: "Proportional Share",
      10: "Multiprocessor Scheduling",
      13: "Address Spaces",
      14: "Memory API",
      15: "Address Translation",
      16: "Segmentation",
      17: "Free-Space Management",
      18: "Introduction to Paging",
      19: "Translation Lookaside Buffers",
      20: "Advanced Page Tables",
      21: "Swapping: Mechanisms",
      22: "Swapping: Policies",
      23: "Complete VM Systems",
      26: "Concurrency and Threads",
      27: "Thread API",
      28: "Locks",
      29: "Locked Data Structures",
      30: "Condition Variables",
      31: "Semaphores",
      32: "Concurrency Bugs",
      33: "Event-based Concurrency",
      36: "I/O Devices",
      37: "Hard Disk Drives",
      38: "Redundant Disk Arrays (RAID)",
      39: "Files and Directories",
      40: "File System Implementation",
      41: "Fast File System (FFS)",
      42: "FSCK and Journaling",
      43: "Log-structured File System (LFS)",
      44: "Flash-based SSDs",
      45: "Data Integrity and Protection",
      48: "Distributed Systems",
      49: "Network File System (NFS)",
      50: "Andrew File System (AFS)",
      53: "Intro Security",
      54: "Authentication",
      55: "Access Control",
      56: "Cryptography",
      57: "Distributed System Security",
    },
  },
  "advanced-types": {
    field: "Types",
    title: "Advanced Topics in Types and Programming Languages",
    authors: "edited by Pierce",
    edition: "2005",
    chapters: {
      1: "Substructural Type Systems",
      2: "Dependent Types",
      3: "Effect Types and Region-Based Memory Management",
      4: "Typed Assembly Language",
      5: "Proof-Carrying Code",
      6: "Logical Relations and a Case Study in Equivalence Checking",
      7: "Typed Operational Reasoning",
      8: "Design Considerations for ML-Style Module Systems",
      9: "Type Definitions",
      10: "The Essence of ML Type Inference",
    },
  },
} as const satisfies Readonly<Record<string, Book>>;

export type BookKey = keyof typeof books;

/** A book by its key, without the exact type of its own words. */
export function bookOf(key: BookKey): Book {
  return books[key];
}
