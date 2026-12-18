import { describe, expect, it } from 'vitest'
import { checkMarkdown } from '../src'

function kinds(markdown: string) {
  return checkMarkdown(markdown).map(problem => [
    problem.kind,
    problem.name,
    problem.line,
    problem.column,
  ])
}

describe('checkMarkdown', () => {
  it('finds nothing wrong in well-formed Markdown', () => {
    const markdown = [
      '## 標題 {#blk_a}',
      '',
      '時間 10:30，比例 a:b，:mention[Ken]{platform=GH handle=KennKyou}',
      '',
      '::::steps',
      ':::step{#s1 title="一"}',
      '內容',
      ':::',
      '::::',
      '',
      '::attachment{src="a.pdf" name="a.pdf"}',
      '',
      '```litexml',
      '<banner type="tip"><p>提示</p></banner>',
      '```',
    ].join('\n')
    expect(checkMarkdown(markdown)).toEqual([])
  })

  it('accepts a mention platform written by name', () => {
    expect(checkMarkdown(':mention[Ken]{platform=github handle=KennKyou}\n')).toEqual([])
  })

  it('reports a block name hakulex does not know', () => {
    expect(kinds('前言\n\n:::foo\n內容\n:::\n')).toEqual([
      ['unknown-block', 'foo', 3, 1],
    ])
  })

  it('reports a block that is never closed', () => {
    expect(kinds('::::steps\n:::step{title="一"}\n內容\n:::\n')).toEqual([
      ['unclosed', 'steps', 1, 1],
    ])
  })

  it('explains nested blocks with as many colons as the outer one', () => {
    const problems = checkMarkdown(':::steps\n:::step{title="一"}\n內容\n:::\n:::step{title="二"}\n內容\n:::\n:::\n')
    expect(problems).toContainEqual(expect.objectContaining({ kind: 'misplaced', name: 'step', line: 5 }))
    const stray = problems.find(problem => problem.kind === 'stray-fence')
    expect(stray).toMatchObject({ line: 8, column: 1 })
    expect(stray?.message).toContain('more colons')
  })

  it('reports a block without an attribute it needs', () => {
    expect(kinds('::attachment{name="a.pdf"}\n\n::link-card\n')).toEqual([
      [
        'missing-attribute',
        'attachment',
        1,
        1,
      ],
      ['missing-attribute', 'link-card', 3, 1],
    ])
  })

  it('reports a block outside the block it belongs in', () => {
    expect(kinds(':::step{title="一"}\n內容\n:::\n\n::option[A]\n')).toEqual([
      ['misplaced', 'step', 1, 1],
      ['misplaced', 'option', 5, 1],
    ])
  })

  it('reports a text block that holds more than its text', () => {
    expect(kinds(':::poll\n:::question\n一段\n\n兩段\n:::\n')).toContainEqual(['invalid-content', 'question', 2, 1])
  })

  it('reports problems in a litexml fence where they are', () => {
    expect(kinds('前言\n\n```litexml\n<p>沒有關<b>粗體</p>\n```\n')).toEqual([
      ['litexml', 'b', 4, 7],
    ])
  })

  it('reports a footnote mark that has no text', () => {
    expect(kinds('有說明[^size]，沒說明[^missing]。\n\n| a |\n| - |\n| [^cell] |\n\n[^size]: 1920 × 600\n')).toEqual([
      ['missing-footnote', 'missing', 1, 15],
      ['missing-footnote', 'cell', 5, 3],
    ])
    expect(checkMarkdown('沒說明[^missing]。\n')[0].message).toContain('[^missing]: …')
  })

  it('leaves escaped marks, code and character classes in code alone', () => {
    expect(checkMarkdown('寫成 \\[^1] 的文字，`[^a-z]`。\n\n```\n[^x]\n```\n')).toEqual([])
  })

  it('leaves colons in prose alone', () => {
    expect(checkMarkdown('時間 10:30，網址 https://example.com，note:Click，:unknown[x]\n')).toEqual([])
  })

  it('accepts the Markdown hakulex wrote before, and points at its lines', () => {
    const legacy = '::: steps\n::: step{title="一"}\n內容\n:::\n:::\n\n::: warning\n小心\n:::\n\n::: foo\nx\n:::\n'
    expect(kinds(legacy)).toEqual([
      ['unknown-block', 'foo', 11, 1],
    ])
    expect(checkMarkdown(legacy)[0].index).toBe(legacy.indexOf('::: foo'))
  })
})
