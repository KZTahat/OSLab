import type { PageReference } from '../core/models/Page'
import type { AlgorithmId } from '../core/models/PolicySnapshot'
import type { PracticalExample } from './types'

function reads(...pages: number[]): readonly PageReference[] {

  return pages.map((pageId) => ({ pageId, operation: 'read' }))
}

const belady = reads(1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5)
const frequency = reads(1, 2, 1, 3)
const secondChances = reads(1, 2, 3, 1, 4, 2, 5)

/** Expectations are fixed fixtures, independently checked by the real engine in tests. */
export const practicalExamples = {
  fifo: [
    {
      id: 'fifo-belady-three',
      title: 'Belady’s anomaly: three frames',
      observation:
        'Run both Belady examples from empty memory. The same sequence produces 9 faults with three frames, but 10 with four.',
      configuration: { algorithm: 'fifo', mode: 'sequence', capacity: 3, references: belady },
      expected: {
        hits: 3,
        faults: 9,
        victims: [1, 2, 3, 4, 1, 2],
        writeBacks: 0,
        frames: [5, 3, 4],
      },
    },
    {
      id: 'fifo-belady-four',
      title: 'Belady’s anomaly: four frames',
      observation:
        'Compare with the three-frame example above: adding a frame increases faults from 9 to 10. Hits never refresh FIFO order.',
      configuration: { algorithm: 'fifo', mode: 'sequence', capacity: 4, references: belady },
      expected: {
        hits: 2,
        faults: 10,
        victims: [1, 2, 3, 4, 5, 1],
        writeBacks: 0,
        frames: [4, 5, 2, 3],
      },
    },
    {
      id: 'fifo-dirty',
      title: 'A dirty page needs write-back',
      observation:
        'W1 makes page 1 dirty. R1 is a hit and does not clear M. R2 evicts page 1 and records one simulated write-back.',
      configuration: {
        algorithm: 'fifo',
        mode: 'sequence',
        capacity: 1,
        references: [{ pageId: 1, operation: 'write' }, ...reads(1, 2)],
      },
      expected: { hits: 1, faults: 2, victims: [1], writeBacks: 1, frames: [2] },
    },
  ],
  lru: [
    {
      id: 'lru-recency',
      title: 'A hit changes the next victim',
      observation:
        'At step 4, page 1 moves to the most-recent tail while staying in frame 0. Page 4 then evicts page 2; FIFO would evict page 1.',
      configuration: {
        algorithm: 'lru',
        mode: 'sequence',
        capacity: 3,
        references: reads(1, 2, 3, 1, 4),
      },
      expected: { hits: 1, faults: 4, victims: [2], writeBacks: 0, frames: [1, 4, 3] },
    },
  ],
  lfu: [
    {
      id: 'lfu-frequency',
      title: 'Keep the frequent page: LFU',
      observation:
        'At the last fault, page 1 has count 2 and page 2 has count 1. LFU evicts page 2. Load the MFU example with the identical sequence and two frames to compare.',
      configuration: { algorithm: 'lfu', mode: 'sequence', capacity: 2, references: frequency },
      expected: { hits: 1, faults: 3, victims: [2], writeBacks: 0, frames: [1, 3] },
    },
  ],
  mfu: [
    {
      id: 'mfu-frequency',
      title: 'Evict the frequent page: MFU',
      observation:
        'At the last fault, page 1 has count 2 and page 2 has count 1. MFU evicts page 1. Load the LFU example with the identical sequence and two frames to compare.',
      configuration: { algorithm: 'mfu', mode: 'sequence', capacity: 2, references: frequency },
      expected: { hits: 1, faults: 3, victims: [1], writeBacks: 0, frames: [3, 2] },
    },
  ],
  optimal: [
    {
      id: 'optimal-future',
      title: 'Look ahead to the farthest next use',
      observation:
        'On page 4, the future is 1, 3, 2. Evict page 2, which returns last. On the final fault, all residents are never used again, so the earliest load (page 1) breaks the tie.',
      configuration: {
        algorithm: 'optimal',
        mode: 'sequence',
        capacity: 3,
        references: reads(1, 2, 3, 4, 1, 3, 2),
      },
      expected: { hits: 2, faults: 5, victims: [2, 1], writeBacks: 0, frames: [2, 4, 3] },
    },
  ],
  'second-chance': [
    {
      id: 'second-chance-rotation',
      title: 'Clear, rotate, then choose',
      observation:
        'The first replacement clears three R bits and evicts page 1. A later hit on page 2 gives it another chance; page 5 evicts page 3. Compare the Clock example with the same sequence and three frames.',
      configuration: {
        algorithm: 'second-chance',
        mode: 'sequence',
        capacity: 3,
        references: secondChances,
      },
      expected: { hits: 2, faults: 5, victims: [1, 3], writeBacks: 0, frames: [4, 2, 5] },
    },
  ],
  clock: [
    {
      id: 'clock-hand',
      title: 'Follow the Clock hand',
      observation:
        'The first replacement clears a full lap and reuses page 1’s node. The hand advances after replacement. A hit protects page 2 on the next scan, so page 3 leaves. Compare Second Chance with this same sequence and three frames.',
      configuration: {
        algorithm: 'clock',
        mode: 'sequence',
        capacity: 3,
        references: secondChances,
      },
      expected: { hits: 2, faults: 5, victims: [1, 3], writeBacks: 0, frames: [4, 2, 5] },
    },
  ],
  nru: [
    {
      id: 'nru-classes',
      title: 'Four classes and a dirty eviction',
      observation:
        'R resets before step 5. After step 6, pages 1–4 have classes 0, 1, 2, 3. Pages 5 and 6 evict pages 1 and 2; the second eviction needs write-back.',
      configuration: {
        algorithm: 'nru',
        mode: 'sequence',
        capacity: 4,
        options: { resetInterval: 4 },
        references: [
          { pageId: 1, operation: 'read' },
          { pageId: 2, operation: 'write' },
          { pageId: 3, operation: 'read' },
          { pageId: 4, operation: 'write' },
          ...reads(3, 4, 5, 6),
        ],
      },
      expected: { hits: 2, faults: 6, victims: [1, 2], writeBacks: 1, frames: [5, 6, 3, 4] },
    },
    {
      id: 'nru-reset-two',
      title: 'Change the reset interval',
      observation:
        'With interval 2, R clears before step 3. Dirty page 1 is class 1 and clean page 2 is class 0, so page 2 leaves despite being newer.',
      configuration: {
        algorithm: 'nru',
        mode: 'sequence',
        capacity: 2,
        options: { resetInterval: 2 },
        references: [{ pageId: 1, operation: 'write' }, ...reads(2, 3)],
      },
      expected: { hits: 0, faults: 3, victims: [2], writeBacks: 0, frames: [1, 3] },
    },
  ],
} as const satisfies { readonly [Id in AlgorithmId]: readonly PracticalExample<Id>[] }
