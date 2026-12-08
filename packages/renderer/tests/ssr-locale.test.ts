import type { SerializedNode } from '../src'
import { renderToString } from '@vue/server-renderer'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, h } from 'vue'
import { RENDERER_MESSAGES, RichRenderer } from '../src'

/*
 * The server and the browser have to say the same thing: with the same locale, messages and time
 * zone, hydrating the server's HTML changes nothing and Vue finds nothing to complain about.
 */

const ko = RENDERER_MESSAGES.ko

const text = (value: string): SerializedNode => ({ type: 'text', text: value, format: 0 })
const paragraph = (...children: SerializedNode[]): SerializedNode => ({ type: 'paragraph', children })
const value = {
  root: {
    type: 'root',
    children: [
      {
        type: 'heading',
        tag: 'h2',
        children: [
          text('標題'),
        ],
      },
      {
        type: 'alert-quote',
        alertType: 'warning',
        children: [
          paragraph(text('內文')),
        ],
      },
      {
        type: 'chart',
        spec: JSON.stringify({
          type: 'bar',
          x: 'q',
          series: [
            { key: 'v' },
          ],
          data: [
            { q: 'A', v: 1 },
          ],
          source: 'S',
        }),
      },
      {
        type: 'poll',
        version: 1,
        pollId: 'p1',
        question: 'Q',
        options: [
          { id: 'a', label: 'A' },
          { id: 'b', label: 'B' },
        ],
        mode: 'multiple',
        closeAt: '2026-12-31T16:00:00.000Z',
      },
      {
        type: 'code-block',
        language: 'ts',
        code: 'const a = 1',
        version: 1,
      },
      paragraph(text('本文'), { type: 'footnote', identifier: 'a' }),
      {
        type: 'footnote-section',
        definitions: { a: '說明' },
      },
    ] as SerializedNode[],
  },
}

function app(props: Record<string, unknown>) {
  return createSSRApp({
    render: () => h(RichRenderer, { value, ...props }),
  })
}

afterEach(() => {
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

async function hydrate(server: Record<string, unknown>, client: Record<string, unknown>) {
  const html = await renderToString(app(server))
  const container = document.createElement('div')
  container.innerHTML = html
  document.body.append(container)
  // As the DOM writes it back (`<path/>` becomes `<path></path>`), to compare like with like.
  const before = container.innerHTML
  const warnings: string[] = []
  vi.spyOn(console, 'warn').mockImplementation((...args) => {
    warnings.push(args.map(String).join(' '))
  })
  vi.spyOn(console, 'error').mockImplementation((...args) => {
    warnings.push(args.map(String).join(' '))
  })
  app(client).mount(container)
  return {
    html,
    before,
    after: container.innerHTML,
    warnings,
  }
}

describe('server and browser in one locale', () => {
  it('hydrates to the same HTML, without mismatches', async () => {
    const props = { locale: 'ko' }
    const { html, before, after, warnings } = await hydrate(props, props)
    expect(html).toContain(`>${ko.calloutWarning}<`)
    expect(html).toContain(ko.chartSource('S'))
    expect(html).toContain(ko.pollMultiple)
    expect(after).toBe(before)
    expect(warnings.filter(warning => /hydration/i.test(warning))).toEqual([])
  })

  it('would notice a browser in another locale', async () => {
    const { warnings } = await hydrate({ locale: 'ko' }, { locale: 'en' })
    expect(warnings.some(warning => /hydration/i.test(warning))).toBe(true)
  })
})
