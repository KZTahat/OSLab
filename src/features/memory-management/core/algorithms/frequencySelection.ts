import type { SinglyLinkedList } from '../data-structures/SinglyLinkedList'
import type { SinglyLinkedNode } from '../data-structures/nodes'
import type { PolicyEvent } from '../models/PageAccessResult'
import type { PageSlot, Victim } from './PolicyBase'

/** Scan actual links; ties keep the earliest loaded member, never sort residents. */
export function selectFrequencyVictim(
  list: SinglyLinkedList<PageSlot>,
  mode: 'lowest-frequency' | 'highest-frequency',
  events: PolicyEvent[],
): Victim<SinglyLinkedNode<PageSlot>> {
  let selected = list.head
  let ties = 0

  if (selected === null) {
    throw new Error('Frequency selection requires resident pages')
  }

  for (const node of list.traverse()) {
    const page = node.value.page
    const best = selected.value.page
    events.push({ type: 'frequency-evaluated', pageId: page.pageId, frequency: page.frequency })
    const better = mode === 'lowest-frequency'
      ? page.frequency < best.frequency
      : page.frequency > best.frequency

    if (better) {
      selected = node
      ties = 1
    } else if (page.frequency === best.frequency) {
      ties += 1

      if (page.loadedAt < best.loadedAt) {
        selected = node
      }
    }
  }

  return {
    node: selected,
    reason: { kind: mode, frequency: selected.value.page.frequency, fifoTieBreak: ties > 1 },
  }
}
