import { expect } from 'vitest'
import type { PageAccessResult } from '../models/PageAccessResult'
import type { PageReplacementPolicy } from './PageReplacementPolicy'

export function access(policy: PageReplacementPolicy, pageId: number, operation: 'read' | 'write' = 'read'): PageAccessResult {

  return policy.access({ pageId, operation }, { futureReferences: [] })
}

export function order(policy: PageReplacementPolicy): number[] {

  return policy.getOrdering().map((node) => node.pageId)
}

export function frames(policy: PageReplacementPolicy): (number | null)[] {

  return policy.getFrames().map((frame) => frame.page?.pageId ?? null)
}

export function victim(result: PageAccessResult): number | null {

  return result.replacement ? result.evicted.pageId : null
}

export function expectInvariants(policy: PageReplacementPolicy): void {
  const state = policy.snapshot()
  const pages = state.residentPages
  const nodes = state.nodes
  const occupied = state.frames.filter((frame) => frame.page !== null)
  expect(pages.length).toBeLessThanOrEqual(state.capacity)
  expect(occupied).toHaveLength(pages.length)
  expect(nodes).toHaveLength(pages.length)
  expect(new Set(pages.map((page) => page.pageId)).size).toBe(pages.length)
  expect(new Set(nodes.map((node) => node.nodeId)).size).toBe(nodes.length)
  expect(new Set(pages.map((page) => page.frameIndex)).size).toBe(pages.length)
  expect(state.headNodeId).toBe(nodes[0]?.nodeId ?? null)
  expect(state.tailNodeId).toBe(nodes.at(-1)?.nodeId ?? null)
  expect(state.frames).toHaveLength(state.capacity)

  for (const [index, frame] of state.frames.entries()) {
    expect(frame.index).toBe(index)

    if (frame.page !== null) {
      expect(frame.page.frameIndex).toBe(index)
      expect(pages.find((page) => page.pageId === frame.page?.pageId)).toEqual(frame.page)
    }
  }

  for (const [index, node] of nodes.entries()) {
    const page = pages[index]
    expect(node.pageId).toBe(page.pageId)
    expect(node.frameIndex).toBe(page.frameIndex)
    expect(node.nextNodeId).toBe(nodes[index + 1]?.nodeId ?? (policy.id === 'clock' ? state.headNodeId : null))

    if (policy.id === 'lru') {
      expect(node.previousNodeId).toBe(nodes[index - 1]?.nodeId ?? null)
    } else {
      expect(node.previousNodeId).toBeUndefined()
    }

    expect(page.frequency).toBeGreaterThanOrEqual(1)
    expect(page.loadedAt).toBeLessThanOrEqual(page.lastAccessAt)
    expect(page.lastAccessAt).toBeLessThanOrEqual(state.sequence)
  }

  if (state.metadata.kind === 'clock') {
    expect(state.metadata.handNodeId === null).toBe(nodes.length === 0)

    if (nodes.length > 0) {
      expect(nodes.map((node) => node.nodeId)).toContain(state.metadata.handNodeId)
    }
  }

  expect(JSON.parse(JSON.stringify(state))).toEqual(state)
}

export function run(policy: PageReplacementPolicy, references: readonly number[]): PageAccessResult[] {
  const results: PageAccessResult[] = []

  for (const [index, pageId] of references.entries()) {
    results.push(policy.access({ pageId }, {
      futureReferences: references.slice(index + 1).map((futurePageId) => ({ pageId: futurePageId })),
    }))
    expectInvariants(policy)
  }

  return results
}
