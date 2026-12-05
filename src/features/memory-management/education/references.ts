export interface AcademicReference {
  readonly citation: string
  readonly title: string
  readonly author: string
  readonly type: 'Textbook' | 'University Lecture Notes'
  readonly publication: string
  readonly section: string
  readonly description: string
  readonly url: string
  readonly access: 'Free Access'
}

/** Content and URLs checked on 2026-12-05; no network requests at runtime. */
export const academicReferences = {
  ostep: {
    citation: 'OSTEP',
    title: 'Operating Systems: Three Easy Pieces — Beyond Physical Memory: Policies',
    author: 'Remzi H. Arpaci-Dusseau and Andrea C. Arpaci-Dusseau',
    type: 'Textbook',
    publication: 'Version 1.10',
    section: 'Chapter 22, especially §§22.2–22.5 and 22.8–22.9',
    description:
      'Compare FIFO, LRU and Optimal; explore locality, Belady’s anomaly, Clock and dirty-page costs.',
    url: 'https://pages.cs.wisc.edu/~remzi/OSTEP/vm-beyondphys-policy.pdf',
    access: 'Free Access',
  },
  uic: {
    citation: 'UIC',
    title: 'Virtual Memory — Operating Systems Course Notes',
    author: 'John Bell, University of Illinois Chicago',
    type: 'University Lecture Notes',
    publication: 'Based on Operating System Concepts, 9th edition; notes undated',
    section: '§§9.4.2–9.4.6, Page Replacement',
    description:
      'Study replacement policies, reference bits, Second Chance, and the motivations and limitations of LFU and MFU.',
    url: 'https://www.cs.uic.edu/~jbell/CourseNotes/OperatingSystems/9_VirtualMemory.html',
    access: 'Free Access',
  },
  jhu: {
    citation: 'JHU',
    title: 'CS 318 — Lecture 12: Page Replacement',
    author: 'Ryan Huang, Johns Hopkins University',
    type: 'University Lecture Notes',
    publication: 'Fall 2022',
    section: 'Slide 27, Other Replacement Algorithms',
    description:
      'Compare frequency-based policies and see why aging counts can matter when a workload changes.',
    url: 'https://www.cs.jhu.edu/~huang/cs318/fall22/lectures/lec12_replacement.pdf#page=24',
    access: 'Free Access',
  },
  nyu: {
    citation: 'NYU',
    title: 'CSCI-UA.202 — Operating Systems Class Notes',
    author: 'Allan Gottlieb, New York University',
    type: 'University Lecture Notes',
    publication: 'Fall 2015–16; companion to Modern Operating Systems, 4th edition',
    section: '§§3.4.2–3.4.5, NRU, FIFO, Second Chance and Clock',
    description:
      'Understand NRU classes and periodic R resets, then compare a second-chance queue with a Clock ring. Initial-bit conventions can differ from OS Lab.',
    url: 'https://cs.nyu.edu/~gottlieb/courses/2010s/2015-16-fall/os202/class-notes.html',
    access: 'Free Access',
  },
  davis: {
    citation: 'UCD',
    title: 'ECS 150 — Page Replacement Algorithms',
    author: 'University of California, Davis',
    type: 'University Lecture Notes',
    publication: 'Spring 1999',
    section: 'Fixed Number of Frames: FIFO, Optimal, LRU and NRU',
    description:
      'Follow worked frame traces, including reference/modified bits and randomized NRU. These traces start with resident pages; OS Lab examples start empty.',
    url: 'https://nob.cs.ucdavis.edu/classes/ecs150-1999-02/mm-pagexample.html',
    access: 'Free Access',
  },
} as const satisfies Record<string, AcademicReference>

export type ReferenceId = keyof typeof academicReferences
