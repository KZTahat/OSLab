import { expect, it } from 'vitest'
import { parseReferenceString, validateReferences } from './ReferenceStringParser'

it.each(['7, 0, 1, 2, 0, 3', '7 0 1 2 0 3', ' 7, 0\t1,2\n0 3 '])('parses separators and preserves order: %s', (input) => {
  expect(parseReferenceString(input)).toEqual({
    ok: true,
    references: [7, 0, 1, 2, 0, 3].map((pageId) => ({ pageId, operation: 'read' })),
  })
})

it('normalizes operations and preserves repeated references', () => {
  expect(parseReferenceString('R7, w0 r1 W2 0 3')).toEqual({
    ok: true,
    references: [
      { pageId: 7, operation: 'read' }, { pageId: 0, operation: 'write' },
      { pageId: 1, operation: 'read' }, { pageId: 2, operation: 'write' },
      { pageId: 0, operation: 'read' }, { pageId: 3, operation: 'read' },
    ],
  })
})

it.each(['', ' \n\t '])('accepts empty input as an empty sequence', (input) => {
  expect(parseReferenceString(input)).toEqual({ ok: true, references: [] })
})

it.each(['-1', '1.2', 'NaN', 'Infinity', '9007199254740992', 'X3', 'R', 'R 2', '1;2', '+2', '0x10', '1e2', 'RW2', ',1', '1,', '1,,2', '1, ,2'])('rejects malformed input without partial results: %s', (input) => {
  expect(parseReferenceString(input)).toMatchObject({ ok: false })
  expect(parseReferenceString(input)).not.toHaveProperty('references')
})

it('reports original token offsets including whitespace and comma fields', () => {
  expect(parseReferenceString(' 1, W-2, X3')).toEqual({
    ok: false,
    issues: [
      { token: 'W-2', position: 4, message: expect.any(String) },
      { token: 'X3', position: 9, message: expect.any(String) },
    ],
  })
  expect(parseReferenceString('1,,2,')).toMatchObject({ ok: false, issues: [{ position: 2 }, { position: 5 }] })
})

it('validates, normalizes and copies typed references, including rejecting sparse arrays', () => {
  const input = [{ pageId: 1 }]
  const references = validateReferences(input)
  input[0].pageId = 4
  expect(references).toEqual([{ pageId: 1, operation: 'read' }])
  expect(() => validateReferences([{ pageId: -1 }])).toThrow('index 0')
  expect(() => validateReferences(Array(1))).toThrow('index 0')
})
