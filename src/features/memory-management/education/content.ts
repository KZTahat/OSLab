import { practicalExamples } from './examples'
import type { EducationRegistry, StudyPoint } from './types'

const lookup: StudyPoint = {
  term: 'Page lookup',
  text: 'Expected O(1) through the page-to-node Map; this is a hash lookup assumption, not a linked-list search or a guaranteed worst-case bound.',
}
const storage: StudyPoint = {
  term: 'Auxiliary space',
  text: 'O(C) persistent policy space: C physical frame slots, up to n linked nodes, resident metadata and lookup entries. No page history is kept by the policy.',
}
const insertion: StudyPoint = {
  term: 'Empty-frame insertion',
  text: 'Expected O(1): the resident count identifies the next free frame; append at the tail and update the Map.',
}
const ordinaryHit: StudyPoint = {
  term: 'Page hit',
  text: 'Expected O(1): update frequency, access time and bits without moving the node.',
}
const scanReplacement: StudyPoint = {
  term: 'Page replacement',
  text: 'O(n) overall: scan for a victim, traverse again to find its predecessor for singly linked removal, then append in O(1).',
}
const frequencyStructure =
  'OS Lab uses a singly linked list in load order plus a page-to-node Map. Hits increment counters without moving nodes. A full fault scans all counters, removes the selected node and appends the new resident. The linear scan and FIFO ties are implementation choices; the frequency rule does not require this list.'
const frequencyCharacteristics: readonly StudyPoint[] = [
  {
    term: 'Residency counts',
    text: 'OS Lab starts frequency at 1 on insertion and increments it on every hit. Eviction discards the count; a reload starts again at 1.',
  },
  {
    term: 'No aging',
    text: 'Counters do not decay. Frequency describes the current residency, not necessarily the current phase of a program.',
  },
  {
    term: 'FIFO ties',
    text: 'Equal counts select the earliest loaded page, even if that page was just accessed.',
  },
]

function steps(
  hit: string,
  full: string,
  request = 'Look up the requested page in the resident Map.',
): readonly StudyPoint[] {

  return [
    { term: 'Request', text: request },
    {
      term: 'Hit',
      text: `${hit} Update access metadata; set the reference bit (R), and set the modified bit (M) on a write. Reads preserve M.`,
    },
    {
      term: 'Fault with space',
      text: 'Load into the next empty frame with frequency 1 and R=1. M is 1 for a write and 0 for a read.',
    },
    {
      term: 'Fault when full',
      text: `${full} Reuse the victim’s physical frame. A dirty victim records a simulated write-back.`,
    },
  ]
}

export const educationContent = {
  fifo: {
    overview:
      'FIFO replaces pages by arrival order. It provides a simple baseline for studying demand paging.',
    steps: steps(
      'Keep the queue order unchanged.',
      'Remove the oldest page at the head and append the requested page at the tail.',
    ),
    replacement:
      'Evict the earliest loaded resident. Each load has a unique sequence number, so no secondary tie-break is needed. Hits do not renew a page’s place.',
    structure:
      'OS Lab uses a singly linked queue: head is oldest, tail is newest. Head removal and tail insertion use stored endpoints. A Map finds resident nodes directly. The queue expresses FIFO order; the particular linked-list class is an implementation choice.',
    complexity: [
      lookup,
      ordinaryHit,
      insertion,
      { term: 'Victim selection', text: 'O(1): choose the head.' },
      {
        term: 'Page replacement',
        text: 'Expected O(1): remove the head, append at the tail and update the Map. No predecessor search is needed for head removal.',
      },
      storage,
      { term: 'Event output', text: 'O(1) per access.' },
    ],
    advantages: [
      'Simple queue rule and predictable arrival order.',
      'Constant expected policy work per access in this implementation.',
    ],
    disadvantages: [
      'Ignores recent and frequent use.',
      'More frames can sometimes produce more faults.',
    ],
    characteristics: [
      {
        term: 'Belady’s anomaly',
        text: 'FIFO lacks the stack property: increasing capacity can increase page faults for the same sequence.',
      },
      {
        term: 'Dirty pages',
        text: 'FIFO ignores M when choosing a victim. OS Lab reports write-back if that victim is dirty; it performs no real disk I/O.',
      },
    ],
    examples: practicalExamples.fifo,
    references: ['ostep', 'davis'],
  },
  lru: {
    overview:
      'LRU replaces the page unused for the longest time. It uses recent history to exploit temporal locality.',
    steps: steps(
      'Move the existing node to the most-recent tail, unless it is already there.',
      'Remove the least-recent head and append the new page as most recent.',
    ),
    replacement:
      'Evict the least recently accessed resident at the head. Access sequence numbers are unique, so recency ties do not arise.',
    structure:
      'OS Lab combines a doubly linked list with a page-to-node Map. The head is least recent and the tail most recent. Previous/next links and ownership lookup let moveToTail unlink a known node directly. A hit preserves node identity and physical frame. Other LRU implementations may use timestamps instead.',
    complexity: [
      lookup,
      {
        term: 'Page hit',
        text: 'Expected O(1): the Map gives the node, and doubly linked moveToTail uses direct links and expected O(1) ownership lookup.',
      },
      insertion,
      { term: 'Victim selection', text: 'O(1): choose the head.' },
      {
        term: 'Page replacement',
        text: 'Expected O(1): remove the head, append the new node and update the Map.',
      },
      storage,
      { term: 'Event output', text: 'O(1) per access, including movement events.' },
    ],
    advantages: [
      'Keeps recently accessed pages available.',
      'Cannot exhibit Belady’s anomaly in the classic equal-size page model.',
    ],
    disadvantages: [
      'Exact recency requires updates on hits; real systems often approximate it.',
      'A scan larger than memory can evict useful pages.',
    ],
    characteristics: [
      {
        term: 'Temporal locality',
        text: 'Recent use can predict near-future use, but does not guarantee it.',
      },
      {
        term: 'Stack property',
        text: 'For the same reference prefix, LRU residents at a smaller capacity are contained in those at a larger capacity.',
      },
      {
        term: 'Recency, not frequency',
        text: 'One recent hit moves a page to the tail regardless of its count. List movement does not move the physical frame.',
      },
    ],
    examples: practicalExamples.lru,
    references: ['ostep', 'davis'],
  },
  lfu: {
    overview:
      'LFU replaces the least frequently accessed resident, aiming to retain pages with repeated use.',
    steps: steps(
      'Increment the page’s residency counter without changing list order.',
      'Scan for the smallest count, remove that resident and append the new page.',
    ),
    replacement:
      'Choose the smallest residency frequency. Equal counts use the earliest load (FIFO), not the oldest last access.',
    structure: frequencyStructure,
    complexity: [
      lookup,
      ordinaryHit,
      insertion,
      {
        term: 'Victim selection',
        text: 'O(n): traverse every resident counter; no heap or frequency buckets are maintained.',
      },
      scanReplacement,
      storage,
      {
        term: 'Event output and metadata',
        text: 'O(n) output on replacement; O(1) on hits. Computing the displayed minimum frequency requires another O(n) scan.',
      },
    ],
    advantages: [
      'Protects pages repeatedly accessed during residency.',
      'Counters and deterministic ties make decisions easy to inspect.',
    ],
    disadvantages: [
      'Old high counts can protect pages no longer needed.',
      'New pages start with low counts and can be evicted quickly; full faults scan all residents.',
    ],
    characteristics: frequencyCharacteristics,
    examples: practicalExamples.lfu,
    references: ['uic', 'jhu'],
  },
  mfu: {
    overview:
      'MFU replaces the most frequently accessed resident, based on the hypothesis that a heavily used page may have finished its active phase.',
    steps: steps(
      'Increment the page’s residency counter without changing list order.',
      'Scan for the largest count, remove that resident and append the new page.',
    ),
    replacement:
      'Choose the largest residency frequency. Equal counts use the earliest load (FIFO). This reverses LFU’s counter preference, not its tie rule.',
    structure: frequencyStructure,
    complexity: [
      lookup,
      ordinaryHit,
      insertion,
      {
        term: 'Victim selection',
        text: 'O(n): traverse every resident counter to find the maximum.',
      },
      scanReplacement,
      storage,
      {
        term: 'Event output and metadata',
        text: 'O(n) output on replacement; O(1) on hits. Computing the displayed maximum frequency requires another O(n) scan.',
      },
    ],
    advantages: [
      'Allows low-count, newly loaded pages more time in memory.',
      'Provides a useful contrast to LFU on the same workload.',
    ],
    disadvantages: [
      'May evict the hottest page; high counts do not prove its useful phase has ended.',
      'Full faults scan all residents; it offers no general advantage over LFU or LRU.',
    ],
    characteristics: frequencyCharacteristics,
    examples: practicalExamples.mfu,
    references: ['uic', 'jhu'],
  },
  optimal: {
    overview:
      'Optimal replaces the page whose next use is farthest away. It supplies a minimum-fault baseline when the entire future sequence is known.',
    steps: steps(
      'Keep resident order unchanged.',
      'Find each resident’s next future use, remove the farthest and append the new page.',
      'Validate the complete future suffix (excluding this request), then look up the page.',
    ),
    replacement:
      'Treat no future use as farther than any finite next use. OS Lab breaks ties among never-again pages by earliest load. Distinct pages cannot share the same finite next-use position.',
    structure:
      'OS Lab uses a singly linked list in load order and a Map for lookup. On replacement it searches the remaining sequence separately for each resident. Arbitrary removal finds the predecessor; the new page appends at the tail. This simple scan is an implementation choice, not an inherent requirement of Optimal.',
    complexity: [
      lookup,
      {
        term: 'Page hit',
        text: 'O(F + 1) overall: validate all F future references even on a hit, then update metadata in expected O(1).',
      },
      {
        term: 'Empty-frame insertion',
        text: 'O(F + 1) including future validation; the actual append and frame update are expected O(1).',
      },
      {
        term: 'Victim selection',
        text: 'O(n(F + 1)): findIndex searches up to F references for each of n residents, including O(n) work when F=0.',
      },
      {
        term: 'Page replacement',
        text: 'O(F + n(F + 1)) including validation, victim search and O(n) singly linked removal; appending is O(1).',
      },
      storage,
      {
        term: 'Event output and future input',
        text: 'O(n) candidate output on replacement. The caller owns O(F) future input; the policy does not retain it.',
      },
    ],
    advantages: [
      'Minimizes faults for a known sequence with fixed capacity and equal-size pages.',
      'Provides a benchmark for evaluating online policies.',
    ],
    disadvantages: [
      'Requires future knowledge unavailable for arbitrary online requests.',
      'This implementation repeatedly scans future references; minimizing faults does not necessarily minimize dirty-write cost.',
    ],
    characteristics: [
      {
        term: 'Future references',
        text: 'OS Lab requires sequence mode. The final reference receives an empty suffix; a missing suffix is invalid even on a hit.',
      },
      {
        term: 'Comparison baseline',
        text: 'Increasing capacity cannot worsen the optimal fault count. Compare identical sequences and initial empty memory.',
      },
    ],
    examples: practicalExamples.optimal,
    references: ['ostep', 'davis'],
  },
  'second-chance': {
    overview:
      'Second Chance adds a reference bit to FIFO so a recently referenced page can survive a replacement scan.',
    steps: steps(
      'Set R=1 without moving the node.',
      'Inspect the head: if R=1, clear R and rotate it to the tail. Repeat until R=0, then evict and append the requested page.',
    ),
    replacement:
      'Choose the first head encountered with R=0. Queue order after rotations determines selection; no counter or timestamp tie-break is used.',
    structure:
      'OS Lab uses a singly linked queue and a lookup Map. Each second chance removes the head and allocates a new tail node holding the same resident, updating its Map entry. Frame, load time and dirty bit survive the rotation. Queue-node allocation is this implementation’s choice.',
    complexity: [
      lookup,
      ordinaryHit,
      insertion,
      {
        term: 'Victim selection',
        text: 'O(n) worst case: at most n bit clears and n+1 candidate inspections. Each head removal and tail append is O(1).',
      },
      {
        term: 'Page replacement',
        text: 'O(n) including the scan; final head removal and insertion are expected O(1).',
      },
      storage,
      {
        term: 'Temporary space and events',
        text: 'O(n) rotation-node allocations and event output per full fault; O(1) events for an ordinary hit.',
      },
    ],
    advantages: [
      'Uses a single R bit to approximate recent use.',
      'Hits do not reorder the queue.',
    ],
    disadvantages: [
      'A full fault may rotate every resident.',
      'One bit cannot capture exact recency; queue rotations allocate nodes here.',
    ],
    characteristics: [
      {
        term: 'Second chances',
        text: 'OS Lab sets R=1 on loads and hits. If all R bits are set, the scan clears all of them and returns to evict its first candidate.',
      },
      {
        term: 'Comparison with Clock',
        text: 'With OS Lab’s initial-hand and bit conventions, the same sequence and capacity produce the same victims and physical frames. Queue node identities differ.',
      },
    ],
    examples: practicalExamples['second-chance'],
    references: ['uic', 'nyu'],
  },
  clock: {
    overview:
      'Clock implements second chances with a circular list and a hand that marks the next replacement candidate.',
    steps: steps(
      'Set R=1; do not move the hand.',
      'At the hand, clear R=1 and advance until R=0. Replace that node’s page and advance the hand once more.',
    ),
    replacement:
      'Evict the first R=0 page encountered from the hand. In OS Lab the hand stays at the first loaded page while filling empty frames; a hit never advances it.',
    structure:
      'OS Lab uses a circular singly linked list, a hand pointer and a page-to-node Map. The hand follows next links. Replacement reuses the existing node by changing its resident holder, preserving node identity and frame position. Unlike the queue version, scans allocate no replacement nodes.',
    complexity: [
      lookup,
      ordinaryHit,
      insertion,
      {
        term: 'Victim selection',
        text: 'O(n) worst case: at most n clears and n+1 inspections. Each getNext hand advance uses expected O(1) ownership lookup.',
      },
      {
        term: 'Page replacement',
        text: 'O(n) including scanning; in-place install, Map updates and the final hand advance are expected O(1). No arbitrary circular removal is performed.',
      },
      storage,
      {
        term: 'Event output',
        text: 'O(n) scan events on a full fault; O(1) on hits. The hand itself needs O(1) space.',
      },
    ],
    advantages: [
      'Approximates recency without moving nodes on hits.',
      'Reuses nodes and avoids queue rotation allocations.',
    ],
    disadvantages: [
      'A replacement may clear an entire lap.',
      'R records use since its last clear, not exact access order.',
    ],
    characteristics: [
      {
        term: 'Hand movement',
        text: 'The hand advances during scanning and after replacement, never simply because a page was hit.',
      },
      {
        term: 'Basic Clock',
        text: 'OS Lab does not implement enhanced dirty-aware Clock. M does not affect victim choice; a dirty eviction still reports write-back.',
      },
      {
        term: 'Second Chance equivalence',
        text: 'The paired examples use identical input and capacity. Observe equal victims while Clock preserves node identities.',
      },
    ],
    examples: practicalExamples.clock,
    references: ['uic', 'nyu'],
  },
  nru: {
    overview:
      'NRU groups pages by reference and modified bits, favoring a lower class as a coarse estimate of replacement cost and recent use.',
    steps: steps(
      'Set R=1 and preserve list order.',
      'Scan for the lowest nonempty class, use FIFO within it, remove the victim and append the new page.',
      'Before a scheduled reset boundary, clear all resident R bits, keeping M. Then look up the requested page.',
    ),
    replacement:
      'Choose the smallest class 2R + M: 0=(0,0), 1=(0,1), 2=(1,0), 3=(1,1). OS Lab breaks class ties by earliest load. Traditional NRU commonly chooses randomly within the lowest class.',
    structure:
      'OS Lab keeps a singly linked list in load order with a lookup Map. Reset traverses residents to clear R; victim selection scans their classes. Arbitrary removal traverses to find the predecessor before appending. These deterministic scans and FIFO ties are simulator choices.',
    complexity: [
      lookup,
      {
        term: 'Page hit',
        text: 'Expected O(1) ordinarily; O(n) when a scheduled reference-bit reset traverses residents first.',
      },
      {
        term: 'Empty-frame insertion',
        text: 'Expected O(1) ordinarily; O(n + 1) if a reset is due before the insertion.',
      },
      { term: 'Victim selection', text: 'O(n): scan every resident’s R/M class and load time.' },
      scanReplacement,
      storage,
      {
        term: 'Event output and metadata',
        text: 'O(n) on resets or replacements; O(1) on ordinary hits. Copying class metadata takes O(n).',
      },
    ],
    advantages: [
      'Uses just R and M for its replacement classification.',
      'Distinguishes clean and dirty pages within the same reference category.',
    ],
    disadvantages: [
      'Reset interval gives only coarse recency information.',
      'Class 1 (unreferenced, dirty) precedes class 2 (referenced, clean), so selection may still require write-back.',
    ],
    characteristics: [
      {
        term: 'Reset schedule',
        text: 'OS Lab counts successful accesses, not clock ticks. Interval k clears R before accesses k+1, 2k+1, …; the default 4 resets before 5, 9, 13, …',
      },
      {
        term: 'Modified bit M',
        text: 'Writes set M; reads and R resets preserve it. A dirty victim increments simulated disk write-backs; there is no real storage operation.',
      },
      {
        term: 'Deterministic variant',
        text: 'FIFO ties make repeated examples reproducible. The academic sources’ random class selection can yield different victims.',
      },
    ],
    examples: practicalExamples.nru,
    references: ['nyu', 'davis'],
  },
} as const satisfies EducationRegistry

export const complexityVariables =
  'n = resident pages; C = frame capacity (n ≤ C); F = remaining future references; N = processed references; E = total retained event payload size. Bounds describe this implementation, with expected constant-time Map/WeakMap operations.'

export const simulatorOverhead =
  'Separate simulator overhead: each executed access captures an O(C) snapshot. Retained history costs O(N·C + E), plus configured input. Optimal also copies an O(F) suffix per access. History copies and UI/log rendering add work; expanded log generation can cost O(events per step × C). Animation pacing is not algorithm execution time.'
