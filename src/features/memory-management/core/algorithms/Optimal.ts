import { SinglyLinkedList } from '../data-structures/SinglyLinkedList'
import type { SinglyLinkedNode } from '../data-structures/nodes'
import { resolveReference } from '../models/Page'
import type { PolicyEvent } from '../models/PageAccessResult'
import type { AccessContext } from './PageReplacementPolicy'
import type { PolicyMetadata } from '../models/PolicySnapshot'
import { PolicyBase } from './PolicyBase'
import type { PageSlot, Victim } from './PolicyBase'

export class Optimal extends PolicyBase<SinglyLinkedNode<PageSlot>> {
  readonly id = 'optimal'
  readonly displayName = 'Optimal Page Replacement'

  constructor(capacity: number) {
    super(capacity, new SinglyLinkedList<PageSlot>())
  }

  getMetadata(): PolicyMetadata {

    return { kind: this.id }
  }

  protected validateContext(context?: AccessContext): void {
    if (context === undefined || context === null || !Array.isArray(context.futureReferences)) {
      throw new TypeError('Optimal requires futureReferences: the complete suffix after the current access')
    }

    // Validate even on a hit, before sequences, bits, or list state can change.
    for (const reference of context.futureReferences) {
      resolveReference(reference)
    }
  }

  protected selectVictim(
    context: AccessContext | undefined,
    events: PolicyEvent[],
  ): Victim<SinglyLinkedNode<PageSlot>> {
    if (context === undefined) {
      throw new TypeError('Optimal requires futureReferences')
    }

    let selected = this.requireHead()
    let farthest = -1
    let ties = 0

    for (const node of this.list.traverse()) {
      const nextUse = context.futureReferences.findIndex((reference) => reference.pageId === node.value.page.pageId)
      // Infinity is internal only; serializable results use null for "never again".
      const distance = nextUse === -1 ? Infinity : nextUse
      events.push({ type: 'future-evaluated', pageId: node.value.page.pageId, nextUse: nextUse === -1 ? null : nextUse })

      if (distance > farthest) {
        selected = node
        farthest = distance
        ties = 1
      } else if (distance === farthest) {
        ties += 1

        if (node.value.page.loadedAt < selected.value.page.loadedAt) {
          selected = node
        }
      }
    }

    return {
      node: selected,
      reason: { kind: 'farthest-future', nextUse: farthest === Infinity ? null : farthest, fifoTieBreak: ties > 1 },
    }
  }
}
