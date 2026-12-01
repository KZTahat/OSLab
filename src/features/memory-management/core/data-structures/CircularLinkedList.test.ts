import { describe, expect, it } from 'vitest'
import { CircularLinkedList } from './CircularLinkedList'
import { SinglyLinkedList } from './SinglyLinkedList'
import type { SinglyLinkedNode } from './nodes'
import { expectStructure } from './test-helpers'

describe('CircularLinkedList ring and cursor behavior', () => {
  it.each(['append', 'prepend'] as const)('creates a self-referencing singleton with %s', (insert) => {
    const list = new CircularLinkedList<number>()
    const node = list[insert](1)

    expect(node.next).toBe(node)
    expect(list.getNext(node)).toBe(node)
    expectStructure(list, [node], true)
    list.clear()
    expect(node.next).toBeNull()
    expect(list.getNext(node)).toBeNull()
  })

  it('preserves the ring after prepending and appending', () => {
    const list = new CircularLinkedList<number>()
    const middle = list.append(2)
    const head = list.prepend(1)
    const tail = list.append(3)

    expectStructure(list, [head, middle, tail], true)
    expect(list.getNext(tail)).toBe(head)
    expect(list.getNext(head)).toBe(middle)
  })

  it('advances an external cursor for multiple laps independently of list order', () => {
    const list = new CircularLinkedList<number>()
    const first = list.append(1)
    const second = list.append(2)
    const third = list.append(3)
    let cursor: SinglyLinkedNode<number> | null = first

    for (const expected of [first, second, third, first, second, third, first]) {
      expect(cursor).toBe(expected)

      if (cursor === null) {
        throw new Error('Cursor unexpectedly left the ring')
      }

      cursor = list.getNext(cursor)
    }

    expectStructure(list, [first, second, third], true)
  })

  it('reconnects tail to the new head when removing the head', () => {
    const list = new CircularLinkedList<number>()
    const first = list.append(1)
    const second = list.append(2)
    const third = list.append(3)

    expect(list.removeHead()).toBe(first)
    expect(first.next).toBeNull()
    expect(list.getNext(first)).toBeNull()
    expect(third.next).toBe(second)
    expectStructure(list, [second, third], true)
  })

  it('reconnects the new tail to head when removing the tail', () => {
    const list = new CircularLinkedList<number>()
    const first = list.append(1)
    const second = list.append(2)
    const third = list.append(3)

    expect(list.removeTail()).toBe(third)
    expect(third.next).toBeNull()
    expect(list.getNext(third)).toBeNull()
    expect(second.next).toBe(first)
    expectStructure(list, [first, second], true)
  })

  it('removes a middle node without changing head or tail', () => {
    const list = new CircularLinkedList<number>()
    const first = list.append(1)
    const second = list.append(2)
    const third = list.append(3)

    expect(list.remove(second)).toBe(second)
    expect(first.next).toBe(third)
    expect(third.next).toBe(first)
    expect(list.getNext(second)).toBeNull()
    expectStructure(list, [first, third], true)
  })

  it.each(['removeHead', 'removeTail'] as const)('maintains the ring from two nodes to empty with %s', (remove) => {
    const list = new CircularLinkedList<number>()
    const first = list.append(1)
    const second = list.append(2)
    const survivor = remove === 'removeHead' ? second : first
    const removed = remove === 'removeHead' ? first : second

    expect(list[remove]()).toBe(removed)
    expect(survivor.next).toBe(survivor)
    expectStructure(list, [survivor], true)
    expect(list[remove]()).toBe(survivor)
    expect(survivor.next).toBeNull()
    expectStructure(list, [], true)
  })

  it('rejects foreign, fabricated, removed, and cleared cursor nodes', () => {
    const list = new CircularLinkedList<number>()
    const other = new CircularLinkedList<number>()
    const linear = new SinglyLinkedList<number>()
    const foreign = other.append(1)
    const linearNode = linear.append(1)
    const fabricated: SinglyLinkedNode<number> = { value: 1, next: null }

    for (const node of [foreign, linearNode, fabricated]) {
      expect(list.getNext(node)).toBeNull()
      expect(list.remove(node)).toBeNull()
    }

    const removed = list.append(1)
    const cleared = list.append(2)

    list.remove(removed)
    list.clear()
    const fresh = list.append(3)

    expect(list.getNext(removed)).toBeNull()
    expect(list.getNext(cleared)).toBeNull()
    expectStructure(list, [fresh], true)
    expectStructure(other, [foreign], true)
  })

  it('bounds traversal and unsuccessful search to exactly one lap', () => {
    const list = new CircularLinkedList<number>()
    const nodes = Array.from({ length: 100 }, (_, index) => list.append(index))
    const traversal = list.traverse()
    const visited: SinglyLinkedNode<number>[] = []

    for (const node of nodes) {
      expect(traversal.next().value).toBe(node)
    }

    expect(traversal.next().done).toBe(true)
    expect(traversal.next().done).toBe(true)
    expect(list.find((value, node) => {
      visited.push(node)

      return value === -1
    })).toBeNull()
    expect(visited).toHaveLength(nodes.length)

    for (const [index, node] of nodes.entries()) {
      expect(visited[index]).toBe(node)
    }

    expect(list.toArray()).toEqual(nodes.map((node) => node.value))
  })

  it('can break iteration early without changing the ring', () => {
    const list = new CircularLinkedList<number>()
    const first = list.append(1)
    const second = list.append(2)

    for (const node of list.traverse()) {
      expect(node).toBe(first)
      break
    }

    expectStructure(list, [first, second], true)
  })
})
