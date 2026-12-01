import { describe, expect, it } from 'vitest'
import { CircularLinkedList } from './CircularLinkedList'
import { DoublyLinkedList } from './DoublyLinkedList'
import type { LinkedList } from './LinkedList'
import { SinglyLinkedList } from './SinglyLinkedList'
import type { SinglyLinkedNode } from './nodes'
import { expectStructure } from './test-helpers'

function testSharedBehavior<Node extends SinglyLinkedNode<number>>(
  name: string,
  createList: () => LinkedList<number, Node>,
  circular = false,
): void {
  describe(name, () => {
    it('initializes empty and handles empty operations', () => {
      const list = createList()
      let predicateCalls = 0

      expectStructure(list, [], circular)
      expect(list.removeHead()).toBeNull()
      expect(list.removeTail()).toBeNull()
      expect(list.find(() => {
        predicateCalls += 1

        return true
      })).toBeNull()
      expect(predicateCalls).toBe(0)
      list.clear()
      expectStructure(list, [], circular)
    })

    it('appends and prepends with correct endpoint identities', () => {
      const list = createList()
      const middle = list.append(2)

      expectStructure(list, [middle], circular)

      const head = list.prepend(1)
      const tail = list.append(3)

      expectStructure(list, [head, middle, tail], circular)
    })

    it('can prepend into an empty list and reuse it after removal', () => {
      const list = createList()
      const first = list.prepend(1)

      expectStructure(list, [first], circular)
      expect(list.removeHead()).toBe(first)
      expectStructure(list, [], circular)

      const replacement = list.prepend(2)

      expectStructure(list, [replacement], circular)
      expect(replacement).not.toBe(first)
    })

    it.each(['head', 'tail', 'node'] as const)('removes the only node using %s removal', (operation) => {
      const list = createList()
      const node = list.append(7)
      const removed = operation === 'head'
        ? list.removeHead()
        : operation === 'tail'
          ? list.removeTail()
          : list.remove(node)

      expect(removed).toBe(node)
      expect(node.next).toBeNull()

      if ('prev' in node) {
        expect(node.prev).toBeNull()
      }

      expectStructure(list, [], circular)
      expect(list.remove(node)).toBeNull()
    })

    it('removes head, tail, and middle nodes by identity', () => {
      const list = createList()
      const first = list.append(1)
      const second = list.append(2)
      const third = list.append(3)
      const fourth = list.append(4)
      const fifth = list.append(5)

      expect(list.remove(third)).toBe(third)
      expectStructure(list, [first, second, fourth, fifth], circular)
      expect(list.remove(first)).toBe(first)
      expectStructure(list, [second, fourth, fifth], circular)
      expect(list.remove(fifth)).toBe(fifth)
      expectStructure(list, [second, fourth], circular)

      for (const node of [first, third, fifth]) {
        expect(node.next).toBeNull()

        if ('prev' in node) {
          expect(node.prev).toBeNull()
        }
      }
    })

    it('removes endpoints down to a singleton and then empty', () => {
      const list = createList()
      const first = list.append(1)
      const second = list.append(2)
      const third = list.append(3)

      expect(list.removeHead()).toBe(first)
      expectStructure(list, [second, third], circular)
      expect(list.removeTail()).toBe(third)
      expectStructure(list, [second], circular)
      expect(list.removeTail()).toBe(second)
      expectStructure(list, [], circular)
    })

    it('distinguishes duplicates and returns the first matching node', () => {
      const list = createList()
      const first = list.append(5)
      const second = list.append(5)
      const third = list.append(5)

      expect(first).not.toBe(second)
      expect(list.find((value) => value === 5)).toBe(first)
      expect(list.find((value, node) => value === 5 && node === second)).toBe(second)
      expect(list.remove(second)).toBe(second)
      expectStructure(list, [first, third], circular)
      expect(list.find((value) => value === 99)).toBeNull()
      expect(list.remove(first)).toBe(first)
      expect(list.find((value) => value === 5)).toBe(third)
    })

    it('does not alter either list when removing a foreign node', () => {
      const list = createList()
      const other = createList()
      const own = list.append(1)
      const foreign = other.append(1)
      const foreignTail = other.append(2)

      expect(list.remove(foreign)).toBeNull()
      expectStructure(list, [own], circular)
      expectStructure(other, [foreign, foreignTail], circular)
      expect(list.removeHead()).toBe(own)
      expect(list.remove(foreign)).toBeNull()
      expectStructure(list, [], circular)
    })

    it('rejects previously removed nodes without changing the list', () => {
      const list = createList()
      const removed = list.append(1)
      const retained = list.append(2)

      list.remove(removed)
      expect(list.remove(removed)).toBeNull()
      expectStructure(list, [retained], circular)
    })

    it('searches in order and stops at the first match', () => {
      const list = createList()
      const first = list.append(10)
      const second = list.append(20)
      list.append(30)
      const visited: Node[] = []

      expect(list.find((value, node) => {
        visited.push(node)

        return value === 20
      })).toBe(second)
      expect(visited).toEqual([first, second])
    })

    it('clears and detaches every retained node, then supports reuse', () => {
      const list = createList()
      const nodes = [list.append(1), list.append(2), list.prepend(0)]

      list.clear()
      list.clear()
      expectStructure(list, [], circular)

      for (const node of nodes) {
        expect(node.next).toBeNull()
        expect(list.remove(node)).toBeNull()

        if ('prev' in node) {
          expect(node.prev).toBeNull()
        }
      }

      const fresh = list.append(4)
      const freshHead = list.prepend(3)

      expectStructure(list, [freshHead, fresh], circular)
    })

    it('clears a singleton and detaches its links', () => {
      const list = createList()
      const node = list.append(1)

      list.clear()
      expect(node.next).toBeNull()
      expectStructure(list, [], circular)
    })

    it('returns independent value snapshots', () => {
      const list = createList()
      const first = list.append(1)
      const snapshot = list.toArray()

      snapshot.push(99)
      snapshot[0] = 100
      expectStructure(list, [first], circular)

      list.append(2)
      expect(snapshot).toEqual([100, 99])
      expect(list.toArray()).toEqual([1, 2])
    })

    it.each(['append', 'prepend', 'removeHead', 'removeTail', 'clear'] as const)(
      'rejects traversal resumed after %s changes the list',
      (operation) => {
        const list = createList()
        const first = list.append(1)
        list.append(2)
        const traversal = list.traverse()

        expect(traversal.next().value).toBe(first)

        if (operation === 'append' || operation === 'prepend') {
          list[operation](3)
        } else {
          list[operation]()
        }

        expect(() => traversal.next()).toThrow('List changed during traversal or search')
      },
    )

    it('captures iterator state when iteration starts, not when requested', () => {
      const list = createList()
      const traversal = list.traverse()
      const node = list.append(1)

      expect(traversal.next().value).toBe(node)
      expect(traversal.next().done).toBe(true)
    })

    it('allows non-mutating operations while traversing', () => {
      const list = createList()
      const other = createList()
      const foreign = other.append(1)
      const first = list.append(1)
      const second = list.append(2)
      const traversal = list.traverse()

      expect(traversal.next().value).toBe(first)
      expect(list.remove(foreign)).toBeNull()
      expect(list.find((value) => value === 2)).toBe(second)
      expect(traversal.next().value).toBe(second)
      expect(traversal.next().done).toBe(true)
    })

    it.each([true, false])('detects mutation inside a predicate returning %s', (matches) => {
      const list = createList()
      const node = list.append(1)

      expect(() => list.find(() => {
        list.remove(node)

        return matches
      })).toThrow('List changed during traversal or search')
      expectStructure(list, [], circular)
    })

    it('propagates predicate errors without changing the list', () => {
      const list = createList()
      const node = list.append(1)
      const error = new Error('Predicate failed')

      expect(() => list.find(() => {
        throw error
      })).toThrow(error)
      expectStructure(list, [node], circular)
    })

    it('maintains all links through a deterministic mixed-operation sequence', () => {
      const list = createList()
      const expected: Node[] = []
      const other = createList()
      const foreign = other.append(-1)
      let seed = 12345

      for (let step = 0; step < 350; step += 1) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        const operation = seed % 7

        if (operation === 0) {
          expected.push(list.append(step % 5))
        } else if (operation === 1) {
          expected.unshift(list.prepend(step % 5))
        } else if (operation === 2) {
          expect(list.removeHead()).toBe(expected.shift() ?? null)
        } else if (operation === 3) {
          expect(list.removeTail()).toBe(expected.pop() ?? null)
        } else if (operation === 4 && expected.length > 0) {
          const index = seed % expected.length
          const node = expected[index]

          expect(list.remove(node)).toBe(node)
          expected.splice(index, 1)
        } else if (operation === 5 && step % 11 === 0) {
          list.clear()
          expected.length = 0
        } else {
          expect(list.remove(foreign)).toBeNull()
        }

        expectStructure(list, expected, circular)
      }
    })
  })
}

testSharedBehavior('SinglyLinkedList shared behavior', () => new SinglyLinkedList<number>())
testSharedBehavior('DoublyLinkedList shared behavior', () => new DoublyLinkedList<number>())
testSharedBehavior('CircularLinkedList shared behavior', () => new CircularLinkedList<number>(), true)

describe.each([SinglyLinkedList, DoublyLinkedList, CircularLinkedList])('%s generic values', (List) => {
  it('supports strings', () => {
    const list = new List<string>()
    const first = list.append('alpha')
    list.append('beta')

    expect(first.value).toBe('alpha')
    expect(list.toArray()).toEqual(['alpha', 'beta'])
  })

  it('keeps object payload identity and makes shallow snapshots', () => {
    const list = new List<{ label: string }>()
    const value = { label: 'original' }
    const node = list.append(value)
    const snapshot = list.toArray()

    expect(node.value).toBe(value)
    expect(snapshot[0]).toBe(value)
    value.label = 'updated'
    expect(node.value.label).toBe('updated')
    expect(snapshot[0].label).toBe('updated')
  })

  it('supports null and undefined payloads without confusing them with absent nodes', () => {
    const list = new List<number | null | undefined>()
    const nullNode = list.append(null)
    const undefinedNode = list.append(undefined)

    expect(list.toArray()).toEqual([null, undefined])
    expect(list.find((value) => value === null)).toBe(nullNode)
    expect(list.find((value) => value === undefined)).toBe(undefinedNode)
    expect(list.removeHead()).toBe(nullNode)
    expect(list.removeHead()).toBe(undefinedNode)
    expect(list.removeHead()).toBeNull()
  })
})
