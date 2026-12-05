# Memory management educational content (Phase 7)

Phase 7 adds **Study Notes**, **Algorithm Insights**, and **Resources & References**
to the existing memory simulator. All eight algorithm identifiers come from the
core registry: `fifo`, `lru`, `lfu`, `mfu`, `optimal`, `second-chance`, `clock`, `nru`.
No routes, dependencies, policies, data structures, engine behavior, animations,
statistics calculations or execution logs were changed.

## Student workflow

Select an algorithm to update all three sections immediately. Study Notes appear
between selection and configuration, start expanded, and preserve the student's
collapse preference when switching algorithms. They explain the overview, request
steps, replacement rule and actual data structure. Algorithm Insights follow the
execution log, covering implementation complexity, strengths, limitations,
characteristics, the existing visualization guide, and practical examples.
Resources & References are the last section.

**Load Example** replaces both applied configuration and any unsubmitted draft,
pauses playback, cancels obsolete presentation, clears history/statistics and
loads an empty compatible session. It applies sequence mode, references, capacity
and NRU options together through the existing `SimulatorSession.configure()`.
The session ID remounts configuration drafts using the existing lifecycle.
It never starts execution. Focus and immediate scrolling move to the configuration
area; students use **Next Step** or **Run** themselves. A polite status message
names the example. Scrolling is immediate, including for reduced-motion users.

Native buttons expose `aria-expanded`/`aria-controls`; hidden notes are excluded
from keyboard navigation. Example buttons have their titles as accessible
descriptions. Citation links focus the matching external resource without changing
the HashRouter URL. External links announce a new tab and use
`target="_blank" rel="noopener noreferrer"`. Existing focus styles, tokens and
Lucide icons are reused. Educational grids stack at 1024px and below; complexity
rows stack below 480px. Long reference strings wrap within their cards.

## Architecture

| File | Responsibility |
| --- | --- |
| `src/features/memory-management/education/types.ts` | Readonly study points, algorithm content, examples and a mapped registry keyed by existing `AlgorithmId` |
| `education/content.ts` | Eight content entries; shared complexity variables and simulator overhead |
| `education/examples.ts` | Eleven predefined, typed sequence configurations and fixed expected results |
| `education/references.ts` | Shared source metadata with stable IDs and citation labels |
| `components/Education.tsx` | Reusable Study Notes, Algorithm Insights, Resources & References, example cards, citation links and study lists |
| `components/education.css` | Feature-scoped responsive presentation using existing design tokens |
| `pages/memory-management/MemoryManagementPage.tsx` | Composes sections and loads examples through the existing session API |
| `education/education.test.ts` | Content/source coverage, configuration limits and engine verification |
| `tests/memory-education.test.tsx` | React switching, loading, disclosure, links, focus and lifecycle tests |
| `tests/browser-memory-education.mjs` | Optional real Chromium interaction, responsive checks and screenshots |

Content uses data, not embedded JSX or a Markdown interpreter. Mapped generic
entries constrain each example to its owning algorithm. Examples reuse the core
`SimulationConfiguration` type; NRU options and Optimal sequence restrictions
stay consistent with existing configuration contracts. The education layer has
no runtime dependency on `SimulationEngine`; tests alone execute examples to
verify expectations. Core never imports educational content.

The old `AlgorithmDetails` presentation was removed from `SessionResults.tsx`.
Its visualization guidance is retained in Algorithm Insights. The only changes
outside the new education files are page composition and removing that obsolete
component and its unused imports. No session or configuration implementation
change was required.

## Implementation accuracy

Complexity describes actual operations, including expected hash/ownership lookup
costs. Every policy has a page-to-node Map; a linked list alone would not imply
constant lookup. FIFO removes the head directly. LRU moves known doubly linked
nodes directly. LFU, MFU, Optimal and NRU must traverse to remove an arbitrary
singly linked node. Clock reuses its victim node rather than removing it.
Second Chance rotations allocate new nodes holding the same resident.

Definitions: `n` resident pages, `C` capacity, `F` remaining future references,
`N` processed references, `E` retained event payload size. Optimal validates the
entire suffix even on hits; victim selection scans it once per resident.
NRU reset boundaries add a resident traversal even on hits. Policy bounds exclude
the engine's snapshots, retained history, suffix copying, log generation and UI
rendering, which are explained separately. Animation delays are not execution
costs.

Explicit variant notes cover residency-only LFU/MFU counters without aging,
FIFO frequency/class/never-again ties, NRU resets measured in successful accesses
rather than wall-clock ticks, and OS Lab's load-time R=1 convention. Traditional
NRU often chooses randomly within the lowest class. Dirty eviction reports a
simulated write-back, not real storage I/O. Basic Clock does not prefer clean
victims. Academic sources explain theory; source code establishes these choices.

## Verified practical examples

Every example starts with empty frames in sequence mode. Bare numbers below are
reads; `W` marks writes. All totals, victim orders and final frame arrays are
fixed fixtures checked against `SimulationEngine.runAll()`, then checked through
the actual UI. Displayed expected totals derive from those same fixtures.

| Algorithm / example | References | Frames / options | Hits | Faults | Victims in order | Write-backs |
| --- | --- | --- | ---: | ---: | --- | ---: |
| FIFO / Belady, three frames | 1 2 3 4 1 2 5 1 2 3 4 5 | 3 | 3 | 9 | 1, 2, 3, 4, 1, 2 | 0 |
| FIFO / Belady, four frames | Same sequence | 4 | 2 | 10 | 1, 2, 3, 4, 5, 1 | 0 |
| FIFO / dirty eviction | W1 1 2 | 1 | 1 | 2 | 1 | 1 |
| LRU / recency update | 1 2 3 1 4 | 3 | 1 | 4 | 2 | 0 |
| LFU / frequency comparison | 1 2 1 3 | 2 | 1 | 3 | 2 | 0 |
| MFU / frequency comparison | 1 2 1 3 | 2 | 1 | 3 | 1 | 0 |
| Optimal / future distance | 1 2 3 4 1 3 2 | 3 | 2 | 5 | 2, 1 | 0 |
| Second Chance / queue rotation | 1 2 3 1 4 2 5 | 3 | 2 | 5 | 1, 3 | 0 |
| Clock / hand movement | Same sequence | 3 | 2 | 5 | 1, 3 | 0 |
| NRU / four classes | 1 W2 3 W4 3 4 5 6 | 4; interval 4 | 2 | 6 | 1, 2 | 1 |
| NRU / reset interval | W1 2 3 | 2; interval 2 | 0 | 3 | 2 | 0 |

Additional assertions verify LRU's step-4 order and unchanged physical placement,
Optimal's farthest-next-use and final FIFO tie, Second Chance's three rotations,
Clock's reused nodes, and NRU's four simultaneous classes after step 6 with M
preserved across the reset. The comparative examples specify identical sequences
and capacities; FIFO's anomaly pair changes only capacity.

## Academic sources and verification

Sources were opened and their relevant content inspected on **2026-12-05**.
Only freely accessible textbook or university-hosted material is included.
Explanations are original; substantial passages and textbook images are not
reproduced. No live external fetch is performed by the application or unit tests.

| Citation / registry ID | Verified source | Relevant material |
| --- | --- | --- |
| OSTEP / `ostep` | Remzi H. Arpaci-Dusseau and Andrea C. Arpaci-Dusseau, [Operating Systems: Three Easy Pieces, chapter 22](https://pages.cs.wisc.edu/~remzi/OSTEP/vm-beyondphys-policy.pdf), version 1.10 | Optimal, FIFO and its anomaly, LRU/locality, Clock and dirty-page cost |
| UIC / `uic` | John Bell, University of Illinois Chicago, [Virtual Memory](https://www.cs.uic.edu/~jbell/CourseNotes/OperatingSystems/9_VirtualMemory.html), §§9.4.2–9.4.6 | Replacement rules, Second Chance, LFU/MFU; notes cite Operating System Concepts, **9th** edition; publication date unstated |
| JHU / `jhu` | Ryan Huang, [CS 318 Lecture 12: Page Replacement](https://www.cs.jhu.edu/~huang/cs318/fall22/lectures/lec12_replacement.pdf#page=24), Fall 2022 | LFU/MFU and counter aging, printed slide 27 on **PDF page 24** |
| NYU / `nyu` | Allan Gottlieb, [CSCI-UA.202 class notes](https://cs.nyu.edu/~gottlieb/courses/2010s/2015-16-fall/os202/class-notes.html), Fall 2015–16, §§3.4.2–3.4.5 | NRU classes and reset rationale, FIFO, Second Chance and Clock; companion to Modern Operating Systems, **4th** edition |
| UCD / `davis` | UC Davis, [ECS 150 Page Replacement Algorithms](https://nob.cs.ucdavis.edu/classes/ecs150-1999-02/mm-pagexample.html), Spring 1999 | FIFO, Optimal, LRU and randomized NRU traces, which start with preloaded frames |

Coverage: FIFO, LRU and Optimal use OSTEP + UCD; LFU and MFU use UIC + JHU;
Second Chance and Clock use UIC + NYU; NRU uses NYU + UCD. Every algorithm has
two sources. Both Study Notes and Insights link their theory citations to the
selected resource list. Shared references are stored once. Relevant sections,
author/institution, type, verified edition/year where available, access status,
and learning descriptions are included.

The suggested publisher pages for Operating System Concepts 10th edition and
Modern Operating Systems 5th edition were not used as evidence of chapter content;
those editions were not accessed or claimed as verified. An attempted OS-book
10th-edition chapter-10 PPTX URL and an individual NYU lecture-06 URL were
inaccessible through the research tool and are excluded. The accessible complete
NYU course notes were used instead. The Helsinki 2009 lecture-4 PDF was also
inspected for NRU/Clock corroboration but is not needed in the compact registry.
No inaccessible source appears in the student resource list. External availability
can change after verification.

## Updating content and references

1. Inspect the algorithm registry, policy, shared `PolicyBase`, relevant linked
   list operations and engine contracts before editing implementation claims.
2. Research theory in accessible academic sources. Record only verified metadata,
   sections and URLs in `references.ts`, retaining stable IDs. Do not infer an
   edition from a different book version or a PDF page from a printed slide number.
3. Edit the matching `educationContent` entry. `satisfies EducationRegistry`
   enforces all algorithm keys. Associate two to four directly relevant source
   IDs; citations and the resource section render from those associations.
4. Add an example in `examples.ts` with a unique ID, concise observation, complete
   sequence configuration and fixed expected results. Keep capacity 1–8 and
   sequence length 1–200; supply a positive NRU interval. Examples always use
   sequence mode so students can reproduce them, including Optimal.
5. Independently trace the intended behavior, run the engine verification tests,
   and add assertions for important intermediate facts. Never generate expected
   results with the engine under test at assertion time. Updating a claim must
   update its corresponding fixture/test.
6. Exercise switching, draft replacement, loading and keyboard focus in the UI.
   Run typecheck, lint, the complete suite, production build and browser checks.
   Recheck live resource availability manually when editing references.

## Verification and completion record

On Node **24.21.0**, TypeScript and ESLint pass, all **681 tests in 25 files** pass
(**634 existing + 47 new**), and the production build succeeds. New coverage is
19 content/engine tests plus 28 React integration tests. Existing tests are
unchanged. Test fixtures verify all 11 examples and all eight reference mappings.
Session integration checks include pending playback, active and paused traces,
history review, manual-to-sequence loading, Optimal restrictions, NRU options,
draft replacement, focus, no automatic execution and unmount cleanup.

Chromium checks cover all 11 examples, Enter/Space disclosure activation, visible
focus, keyboard example loading, citation navigation, external link attributes,
active-playback cancellation, and every algorithm at **1440, 1024, 768, 375 and
320 px**. Educational sections and resource lists have no horizontal overflow;
no browser console errors were observed. Screenshots are visually reviewed.
The original Phase 6 browser runner is also rerun with its output redirected to
`/tmp/oslab-phase6-regression/` to preserve the Phase 6 artifacts. Its passing
machine-readable results are retained in
[`phase6-regression.json`](screenshots/phase-7/phase6-regression.json).
The final education browser run and screenshots use the production preview.

Run a Vite development or production preview server, then:

```sh
OSLAB_PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs \
  node tests/browser-memory-education.mjs
```

`OSLAB_URL` optionally supplies the full simulator URL (including
`/#/memory-management`), e.g. a production preview on port 5174.
`PLAYWRIGHT_BROWSERS_PATH` and `LD_LIBRARY_PATH` can point to external browser
binaries/libraries if required by the environment. Playwright is an optional
verification tool, not a new project dependency. The runner saves its browser
version, Node version, check results and console errors to
[`docs/screenshots/phase-7/verification.json`](screenshots/phase-7/verification.json).

Screenshots under `docs/screenshots/phase-7/`:

- `study-notes-desktop.png`, `nru-study-notes-desktop.png`
- `algorithm-insights-desktop.png`, `resources-desktop.png`
- `study-notes-mobile-375.png`, `study-notes-mobile-320.png`
- `algorithm-insights-mobile-375.png`, `algorithm-insights-mobile-320.png`
- `resources-mobile-375.png`, `resources-mobile-320.png`

Desktop panels are captured with enough viewport height to avoid clipping by the
existing independently scrolling main landmark. Responsive interaction checks use
1100px height at each requested width before screenshot capture.

Files created: the five education files, `Education.tsx`, `education.css`, the two
new test runners, this guide, and Phase 7 screenshots/results. Files modified:
`MemoryManagementPage.tsx`, `SessionResults.tsx`, root `README.md`, feature
`README.md`, and `docs/architecture.md`. No files removed. No production
packages, lockfiles or core code changed.

Known limitations: Chromium verification is not exhaustive cross-browser or
screen-reader testing. The production JS bundle is about 503 kB minified and
triggers Vite's advisory 500 kB chunk warning; the build succeeds. Route/code
splitting is left outside this educational-content phase. Existing limits
(1–8 frames and 200 references), simulated rather than real I/O, and before/after
animation snapshots remain as documented in the feature guide. No known
functional issues remain.
