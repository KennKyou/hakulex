import type { AgentDocument, Block } from '../../src/edits'
import { describe, expect, it } from 'vitest'
import { acceptAll, applyToolCall, createProposal } from '../../src/edits'
import { documentToXml } from '../../src/edits/xml'

type Json = Record<string, any>

/*
 * A chart loaded from a database often keeps its spec as an object. The model has to see that
 * spec, and a chart it writes back whole must not lose it.
 */

const SPEC = {
  type: 'line',
  title: '每月訪客',
  x: 'month',
  series: [
    { key: 'visits', label: '訪客' },
  ],
  data: [
    { month: '1 月', visits: 3200 },
    { month: '2 月', visits: 4100 },
  ],
  source: '網站分析',
}
const chart = {
  type: 'chart',
  version: 1,
  spec: SPEC,
  $: { blockId: 'c1' },
} as unknown as Block
const document = {
  root: {
    type: 'root',
    children: [chart],
    direction: null,
    format: '',
    indent: 0,
    version: 1,
  },
} as unknown as AgentDocument

describe('a chart whose spec is an object', () => {
  it('shows the model its title, data and source', () => {
    const xml = documentToXml(document)
    expect(xml).toContain('每月訪客')
    expect(xml).toContain('"visits":4100')
    expect(xml).toContain('網站分析')
  })

  it('stages nothing when the model writes the chart back unchanged', () => {
    const xml = documentToXml(document).replace(/^<doc>\s*|\s*<\/doc>\s*$/g, '')
    const result = applyToolCall(document, createProposal(), {
      name: 'replace_block',
      input: JSON.stringify({ blockId: 'c1', xml }),
    })
    expect(result.ok).toBe(true)
    expect(result.proposal.changes).toEqual([])
  })

  it('keeps the data and source when the model changes only the title', () => {
    const xml = documentToXml(document)
      .replace(/^<doc>\s*|\s*<\/doc>\s*$/g, '')
      .replace('每月訪客', '每月不重複訪客')
    const result = applyToolCall(document, createProposal(), {
      name: 'replace_block',
      input: JSON.stringify({ blockId: 'c1', xml }),
    })
    expect(result.ok).toBe(true)
    const accepted = acceptAll(document, result.proposal)
    expect(accepted.ok).toBe(true)
    const [after] = (accepted.document.root as Json).children as Json[]
    expect(JSON.parse(after.spec)).toEqual({ ...SPEC, title: '每月不重複訪客' })
  })
})
