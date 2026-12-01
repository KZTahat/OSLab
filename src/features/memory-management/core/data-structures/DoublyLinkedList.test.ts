import { describe, expect, it } from 'vitest'
import { DoublyLinkedList } from './DoublyLinkedList'
import type { DoublyLinkedNode } from './nodes'
import { expectStructure } from './test-helpers'

function expectBackward<T>(list: DoublyLinkedList<T>, expected: readonly DoublyLinkedNode<T>[]): void {
  const traversal = list.traverseBackward()
  let current = list.tail

  for (const node of expected) {
    expect(current).toBe(node)
    expect(traversal.next().value).toBe(node)
    current = node.prev
  }

  expect(current).toBeNull()
  expect(traversal.next().done).toBe(true)
}

describe('DoublyLinkedList movement and backward links', () => {
  it('traverses an empty list backward', () => {
    const list = new DoublyLinkedList<number>()

    expectBackward(list, [])
  })

  it('maintains backward links across insertions and removals', () => {
    const list = new DoublyLinkedList<number>()
    const middle = list.append(2)
    const head = list.prepend(1)
    const tail = list.append(3)

    expectStructure(list, [head, middle, tail])
    expectBackward(list, [tail, middle, head])
    expect(list.remove(middle)).toBe(middle)
    expect(middle.prev).toBeNull()
    expect(middle.next).toBeNull()
    expectStructure(list, [head, tail])
    expectBackward(list, [tail, head])
    list.removeHead()
    expectStructure(list, [tail])
    expectBackward(list, [tail])
    list.removeTail()
    expectBackward(list, [])
  })

  it('moves a middle node to the head without replacing it', () => {
    const list = new DoublyLinkedList<number>()
    const first = list.append(1)
    const middle = list.append(2)
    const last = list.append(3)

    expect(list.moveToHead(middle)).toBe(true)
    expectStructure(list, [middle, first, last])
    expectBackward(list, [last, first, middle])
    expect(list.find((value) => value === 2)).toBe(middle)
    expect(list.remove(middle)).toBe(middle)
    expectStructure(list, [first, last])
  })

  it('moves a middle node to the tail without replacing it', () => {
    const list = new DoublyLinkedList<number>()
    const first = list.append(1)
    const middle = list.append(2)
    const last = list.append(3)

    expect(list.moveToTail(middle)).toBe(true)
    expectStructure(list, [first, last, middle])
    expectBackward(list, [middle, last, first])
    expect(list.find((value) => value === 2)).toBe(middle)
  })

  it('moves head to tail and tail to head with duplicate values', () => {
    const list = new DoublyLinkedList<number>()
    const first = list.append(1)
    const second = list.append(1)
    const third = list.append(1)

    expect(list.moveToTail(first)).toBe(true)
    expectStructure(list, [second, third, first])
    expectBackward(list, [first, third, second])
    expect(list.moveToHead(first)).toBe(true)
    expectStructure(list, [first, second, third])
    expectBackward(list, [third, second, first])
  })

  it('moves either endpoint of a two-node list', () => {
    const list = new DoublyLinkedList<number>()
    const first = list.append(1)
    const second = list.append(2)

    expect(list.moveToHead(second)).toBe(true)
    expectStructure(list, [second, first])
    expect(list.moveToTail(second)).toBe(true)
    expectStructure(list, [first, second])
  })

  it('treats moves to the existing position as successful no-ops', () => {
    const list = new DoublyLinkedList<number>()
    const first = list.append(1)
    const second = list.append(2)
    const traversal = list.traverse()

    expect(traversal.next().value).toBe(first)
    expect(list.moveToHead(first)).toBe(true)
    expect(list.moveToTail(second)).toBe(true)
    expect(traversal.next().value).toBe(second)
    expect(traversal.next().done).toBe(true)
    expectStructure(list, [first, second])
  })

  it('treats both singleton movements as successful no-ops', () => {
    const list = new DoublyLinkedList<number>()
    const node = list.append(1)

    expect(list.moveToHead(node)).toBe(true)
    expect(list.moveToTail(node)).toBe(true)
    expectStructure(list, [node])
    expectBackward(list, [node])
  })

  it.each(['moveToHead', 'moveToTail'] as const)('rejects invalid membership in %s', (move) => {
    const list = new DoublyLinkedList<number>()
    const other = new DoublyLinkedList<number>()
    const foreign = other.append(1)
    const fabricated: DoublyLinkedNode<number> = { value: 1, next: null, prev: null }

    expect(list[move](foreign)).toBe(false)
    expect(list[move](fabricated)).toBe(false)

    const removed = list.append(1)
    const retained = list.append(2)

    list.remove(removed)
    expect(list[move](foreign)).toBe(false)
    expect(list[move](removed)).toBe(false)
    expectStructure(list, [retained])
    expectStructure(other, [foreign])
    list.clear()
    expect(list[move](retained)).toBe(false)

    const fresh = list.prepend(3)

    expect(list[move](retained)).toBe(false)
    expectStructure(list, [fresh])
  })

  it('rejects fabricated nodes in removal', () => {
    const list = new DoublyLinkedList<number>()
    const node = list.append(1)

    expect(list.remove({ value: 1, next: null, prev: null })).toBeNull()
    expectStructure(list, [node])
  })

  it.each(['moveToHead', 'moveToTail'] as const)('invalidates traversals after %s changes order', (move) => {
    const list = new DoublyLinkedList<number>()
    const first = list.append(1)
    const middle = list.append(2)
    const last = list.append(3)
    const forward = list.traverse()
    const backward = list.traverseBackward()

    expect(forward.next().value).toBe(first)
    expect(backward.next().value).toBe(last)
    list[move](middle)
    expect(() => forward.next()).toThrow('List changed during traversal or search')
    expect(() => backward.next()).toThrow('List changed during traversal or search')
  })

  it('detects backward iteration invalidation after clearing', () => {
    const list = new DoublyLinkedList<number>()
    list.append(1)
    const tail = list.append(2)
    const traversal = list.traverseBackward()

    expect(traversal.next().value).toBe(tail)
    list.clear()
    expect(() => traversal.next()).toThrow('List changed during traversal or search')
    expectBackward(list, [])
  })

  it('detects movement inside a search predicate', () => {
    const list = new DoublyLinkedList<number>()
    const first = list.append(1)
    const second = list.append(2)

    expect(() => list.find(() => {
      list.moveToTail(first)

      return true
    })).toThrow('List changed during traversal or search')
    expectStructure(list, [second, first])
  })

  it('preserves ownership and all links across repeated movements and removals', () => {
    const list = new DoublyLinkedList<number>()
    const expected = Array.from({ length: 20 }, (_, index) => list.append(index % 4))
    let seed = 41

    for (let step = 0; step < 200; step += 1) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const index = seed % expected.length
      const node = expected[index]
      expected.splice(index, 1)

      if (step % 3 === 0) {
        expect(list.moveToHead(node)).toBe(true)
        expected.unshift(node)
      } else if (step % 3 === 1) {
        expect(list.moveToTail(node)).toBe(true)
        expected.push(node)
      } else {
        expect(list.remove(node)).toBe(node)
        expect(list.moveToHead(node)).toBe(false)
        expected.push(list.append(step % 4))
      }

      expectStructure(list, expected)
      expectBackward(list, [...expected].reverse())
    }
  })
})
