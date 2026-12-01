import { describe, expect, it } from 'vitest'
import { SinglyLinkedList } from './SinglyLinkedList'
import { expectStructure } from './test-helpers'

describe('SinglyLinkedList linear links', () => {
  it('relinks the predecessor and keeps a null-terminated tail', () => {
    const list = new SinglyLinkedList<string>()
    const first = list.append('first')
    const middle = list.append('middle')
    const last = list.append('last')

    expect(list.remove(middle)).toBe(middle)
    expect(first.next).toBe(last)
    expect(last.next).toBeNull()
    expect(middle.next).toBeNull()
    expectStructure(list, [first, last])
    expect(list.removeTail()).toBe(last)
    expect(first.next).toBeNull()
    expectStructure(list, [first])
  })

  it('does not accept a fabricated node even if it points into this list', () => {
    const list = new SinglyLinkedList<number>()
    const first = list.append(1)
    const second = list.append(2)

    expect(list.remove({ value: 1, next: second })).toBeNull()
    expectStructure(list, [first, second])
  })
})
