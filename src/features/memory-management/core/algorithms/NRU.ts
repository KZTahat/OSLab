import { SinglyLinkedList } from '../data-structures/SinglyLinkedList'
import type { SinglyLinkedNode } from '../data-structures/nodes'
import { validatePositiveInteger } from '../models/Page'
import type { ResidentPage } from '../models/Page'
import type { PolicyEvent } from '../models/PageAccessResult'
import type { NruClass, PolicyMetadata } from '../models/PolicySnapshot'
import type { AccessContext } from './PageReplacementPolicy'
import { PolicyBase } from './PolicyBase'
import type { PageSlot, Victim } from './PolicyBase'

export interface NruConfiguration {
  readonly resetInterval?: number
}

export function nruClass(page: Pick<ResidentPage, 'referenced' | 'modified'>): NruClass {
  if (page.referenced) {
    return page.modified ? 3 : 2
  }

  return page.modified ? 1 : 0
}

export class NRU extends PolicyBase<SinglyLinkedNode<PageSlot>> {
  readonly id = 'nru'
  readonly displayName = 'Not Recently Used'
  #resetInterval: number

  constructor(capacity: number, configuration: NruConfiguration = {}) {
    if (configuration === null || typeof configuration !== 'object' || Array.isArray(configuration)) {
      throw new TypeError('NRU configuration must be an object')
    }

    if (Object.keys(configuration).some((key) => key !== 'resetInterval')) {
      throw new TypeError('Unknown NRU configuration option')
    }

    const interval = configuration.resetInterval === undefined ? 4 : configuration.resetInterval
    validatePositiveInteger(interval, 'NRU reset interval')
    super(capacity, new SinglyLinkedList<PageSlot>())
    this.#resetInterval = interval
  }

  getMetadata(): PolicyMetadata {
    const classes = Array.from(this.list.traverse(), (node) => ({
      pageId: node.value.page.pageId, class: nruClass(node.value.page),
    }))

    return {
      kind: this.id, resetInterval: this.#resetInterval,
      nextResetBefore: Math.max(1, Math.ceil(this.sequence / this.#resetInterval)) * this.#resetInterval + 1,
      classes,
    }
  }

  protected beforeAccess(events: PolicyEvent[]): void {
    if (this.sequence === 0 || this.sequence % this.#resetInterval !== 0) {
      return
    }

    events.push({ type: 'reference-reset', beforeSequence: this.sequence + 1 })

    for (const node of this.list.traverse()) {
      const page = node.value.page

      if (page.referenced) {
        page.referenced = false
        events.push({ type: 'reference-cleared', pageId: page.pageId, cause: 'periodic-reset' })
      }
    }
  }

  protected selectVictim(
    _context: AccessContext | undefined,
    events: PolicyEvent[],
  ): Victim<SinglyLinkedNode<PageSlot>> {
    let selected = this.requireHead()
    let lowest = nruClass(selected.value.page)
    let ties = 0

    for (const node of this.list.traverse()) {
      const page = node.value.page
      const candidateClass = nruClass(page)
      events.push({ type: 'nru-evaluated', pageId: page.pageId, class: candidateClass })

      if (candidateClass < lowest) {
        selected = node
        lowest = candidateClass
        ties = 1
      } else if (candidateClass === lowest) {
        ties += 1

        if (page.loadedAt < selected.value.page.loadedAt) {
          selected = node
        }
      }
    }

    return { node: selected, reason: { kind: 'lowest-nru-class', class: lowest, fifoTieBreak: ties > 1 } }
  }
}
