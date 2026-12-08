import type { SerializedEditorState } from 'lexical'
import { describe, expect, it } from 'vitest'
import { checkXml, createDefaultRegistry, deserializeFromXml, serializeToXml } from '../src/index-node'

/*
 * Charts, Excalidraw drawings and dynamic components keep their content in CDATA. The content
 * has to come back whole: a spec stored as an object, and text that holds `]]>`, which would
 * otherwise end the CDATA early.
 */

const registry = createDefaultRegistry()

function state(children: any[]): SerializedEditorState {
  return {
    root: {
      type: 'root',
      children,
      direction: null,
      format: '',
      indent: 0,
      version: 1,
    },
  } as unknown as SerializedEditorState
}

function roundtrip(node: any) {
  const xml = serializeToXml(state([node]), registry)
  const back = deserializeFromXml(xml, registry).root.children[0] as any
  return { xml, back }
}

const SPEC = {
  type: 'bar',
  title: '營收',
  x: 'quarter',
  series: [
    { key: 'revenue', label: '營收' },
  ],
  data: [
    { quarter: 'Q1', revenue: 120 },
    { quarter: 'Q2', revenue: 150 },
  ],
  source: '公司財報',
}

describe('cdata content that comes back whole', () => {
  it('writes a chart whose spec is an object as JSON', () => {
    const { xml, back } = roundtrip({
      type: 'chart',
      $: { blockId: 'c1' },
      spec: SPEC,
      version: 1,
    })
    expect(xml).toContain(`<chart id="c1"><![CDATA[${JSON.stringify(SPEC)}]]></chart>`)
    expect(typeof back.spec).toBe('string')
    expect(JSON.parse(back.spec)).toEqual(SPEC)
  })

  it('writes a chart whose spec is a string as it was', () => {
    const { xml } = roundtrip({
      type: 'chart',
      $: { blockId: 'c1' },
      spec: '{"type":"bar"}',
      version: 1,
    })
    expect(xml).toContain('<chart id="c1"><![CDATA[{"type":"bar"}]]></chart>')
  })

  it('keeps ]]> inside an object spec and a dynamic component\'s props', () => {
    const chart = roundtrip({
      type: 'chart',
      $: { blockId: 'c1' },
      spec: { ...SPEC, title: 'a]]>b' },
      version: 1,
    })
    expect(chart.xml).toContain('a]]\\u003eb')
    expect(checkXml(chart.xml, registry)).toEqual([])
    expect(JSON.parse(chart.back.spec).title).toBe('a]]>b')

    const props = { label: 'x]]>y', level: 2 }
    const dynamic = roundtrip({
      type: 'dynamic',
      $: { blockId: 'd1' },
      url: 'https://cdn.example.com/w.mjs',
      props,
      version: 1,
    })
    expect(checkXml(dynamic.xml, registry)).toEqual([])
    expect(dynamic.back.props).toEqual(props)
  })

  it('writes a string holding ]]> as escaped text, read back exactly', () => {
    const spec = '{"title":"a]]>b", <broken & not json'
    const chart = roundtrip({
      type: 'chart',
      $: { blockId: 'c1' },
      spec,
      version: 1,
    })
    expect(chart.xml).not.toContain('<![CDATA[')
    expect(chart.xml).toContain('a]]&gt;b')
    expect(checkXml(chart.xml, registry)).toEqual([])
    expect(chart.back.spec).toBe(spec)

    const snapshot = '{"elements":[{"text":"a]]>b < c & d"}]}'
    const drawing = roundtrip({
      type: 'excalidraw',
      $: { blockId: 'x1' },
      snapshot,
      version: 1,
    })
    expect(drawing.xml).not.toContain('<![CDATA[')
    expect(checkXml(drawing.xml, registry)).toEqual([])
    expect(drawing.back.snapshot).toBe(snapshot)
  })
})
