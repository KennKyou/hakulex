// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { checkMarkdown, documentToMarkdown, markdownToDocument } from '../src'

describe('in Node, without a DOM', () => {
  it('reads, writes and checks Markdown', () => {
    expect(typeof document).toBe('undefined')
    const markdown = '## 步驟 {#blk_s}\n\n::::steps\n:::step{#s1 title="一"}\n內容\n:::\n::::\n'
    const doc = markdownToDocument(markdown)
    expect((doc.root.children[1] as any).type).toBe('steps')
    expect(documentToMarkdown(doc)).toBe(markdown)
    expect(checkMarkdown(markdown)).toEqual([])
  })
})
