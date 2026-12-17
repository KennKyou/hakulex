import { describe, expect, it } from 'vitest'
import { createDefaultRegistry } from '../src/default-registry'
import { deserializeFromXml } from '../src/deserializer'
import { serializeToContent, serializeToXml } from '../src/serializer'
import { renderXml } from '../src/xml-utils'
import '../src/index-browser'

describe('serializeToContent', () => {
  it('gives the elements serializeToXml writes', () => {
    const registry = createDefaultRegistry()
    const state = deserializeFromXml('<doc><h2 id="h">標題</h2><p>有 <b>粗體</b></p><steps><step id="s" title="一"><p>內容</p></step></steps></doc>', registry)
    const content = serializeToContent(state, registry)
    expect(content[0]).toEqual({
      tag: 'h2',
      attrs: { id: 'h' },
      children: ['標題'],
    })
    expect(`<doc>\n${renderXml(content, 1)}</doc>\n`).toBe(serializeToXml(state, registry))
  })
})
