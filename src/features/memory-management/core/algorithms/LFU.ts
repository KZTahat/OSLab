import { SinglyLinkedList } from '../data-structures/SinglyLinkedList'
import type { SinglyLinkedNode } from '../data-structures/nodes'
import type { PolicyEvent } from '../models/PageAccessResult'
import type { AccessContext } from './PageReplacementPolicy'
import type { PolicyMetadata } from '../models/PolicySnapshot'
import { PolicyBase } from './PolicyBase'
import type { PageSlot, Victim } from './PolicyBase'
import { selectFrequencyVictim } from './frequencySelection'

export class LFU extends PolicyBase<SinglyLinkedNode<PageSlot>> {
  readonly id = 'lfu'
  readonly displayName = 'Least Frequently Used'
  #residents: SinglyLinkedList<PageSlot>

  constructor(capacity: number) {
    const list = new SinglyLinkedList<PageSlot>()
    super(capacity, list)
    this.#residents = list
  }

  getMetadata(): PolicyMetadata {
    let extremeFrequency: number | null = null

    for (const node of this.list.traverse()) {
      const frequency = node.value.page.frequency
      extremeFrequency = extremeFrequency === null ? frequency : Math.min(extremeFrequency, frequency)
    }

    return { kind: this.id, extremeFrequency }
  }

  protected selectVictim(
    _context: AccessContext | undefined,
    events: PolicyEvent[],
  ): Victim<SinglyLinkedNode<PageSlot>> {

    return selectFrequencyVictim(this.#residents, 'lowest-frequency', events)
  }
}
