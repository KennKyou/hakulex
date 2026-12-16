import type { SerializedDocument, SerializedNode } from '../src'
import { renderToString } from '@vue/server-renderer'
import { describe, expect, it } from 'vitest'
import { createSSRApp, h } from 'vue'
import { extractDocLinks, formatDocHref, parseDocHref, resolveHref, RichRenderer, validateLinkTarget } from '../src'

const text = (value: string): SerializedNode => ({ type: 'text', text: value, format: 0 })
function link(url: string, label = '連結', type = 'link'): SerializedNode {
  return {
    type,
    url,
    children: [
      text(label),
    ],
  }
}
function doc(...children: SerializedNode[]): SerializedDocument {
  return {
    root: {
      type: 'root',
      children: [
        { type: 'paragraph', children },
      ],
    },
  }
}
async function ssr(value: unknown, props: Record<string, unknown> = {}) {
  return renderToString(createSSRApp({
    render: () => h(RichRenderer, { value, ...props }),
  }))
}

describe('validateLinkTarget', () => {
  it.each([
    ['https://example.com/a', true],
    ['mailto:a@example.com', true],
    ['/website/banner', true],
    ['./next', true],
    ['../faq', true],
    ['#圖片規格', true],
    ['?tab=2', true],
    ['  /padded  ', true],
    // A bare word is ordinary text, not a relative path.
    ['hello', false],
    ['docs/banner', false],
    ['//evil.example/path', false],
    ['javascript:alert(1)', false],
    ['java\tscript:alert(1)', false],
    ['data:text/html,x', false],
    ['doc:abc', false],
    ['', false],
    ['   ', false],
  ])('%j → %s', (href, expected) => {
    expect(validateLinkTarget(href)).toBe(expected)
  })
})

describe('doc hrefs', () => {
  it('round-trips a document and block ID, encoding what needs it', () => {
    expect(formatDocHref({ docId: 'abc' })).toBe('doc:abc')
    expect(formatDocHref({ docId: 'a/b c', blockId: 'x#y' })).toBe('doc:a%2Fb%20c#x%23y')
    expect(parseDocHref('doc:a%2Fb%20c#x%23y')).toEqual({ docId: 'a/b c', blockId: 'x#y' })
    expect(parseDocHref('DOC:abc')).toEqual({ docId: 'abc' })
    expect(parseDocHref('doc:abc#')).toEqual({ docId: 'abc' })
  })

  it('is null for anything else, and for a broken one', () => {
    for (const href of [
      'https://example.com',
      '/doc:abc',
      'doc:',
      'doc:#x',
      'doc:%E0%A4%A',
      'docs:abc',
    ])
      expect(parseDocHref(href)).toBeNull()
  })

  it('resolves through the site, and checks what the site gives back', () => {
    const resolver = (ref: { docId: string, blockId?: string }) => ({
      ok: `/website/${ref.docId}${ref.blockId
        ? `#block-${ref.blockId}`
        : ''}`,
      gone: null,
      bad: 'javascript:alert(1)',
      loop: 'doc:ok',
    })[ref.docId] ?? undefined
    expect(resolveHref('doc:ok', resolver)).toBe('/website/ok')
    expect(resolveHref('doc:ok#b1', resolver)).toBe('/website/ok#block-b1')
    expect(resolveHref('doc:gone', resolver)).toBeUndefined()
    expect(resolveHref('doc:bad', resolver)).toBeUndefined()
    expect(resolveHref('doc:loop', resolver)).toBeUndefined()
    expect(resolveHref('doc:ok')).toBeUndefined()
    expect(resolveHref('/a', resolver)).toBe('/a')
    expect(resolveHref('javascript:alert(1)', resolver)).toBeUndefined()
  })
})

describe('richRenderer doc links', () => {
  const resolveDocLink = ({ docId, blockId }: { docId: string, blockId?: string }) =>
    docId === 'banner'
      ? `/website/banner${blockId
        ? `#block-${blockId}`
        : ''}`
      : null

  it('links a document by ID to the address the site gives it', async () => {
    const html = await ssr(doc(link('doc:banner#b7', '橫幅')), { resolveDocLink })
    expect(html).toContain('<a class="hlx-link" href="/website/banner#block-b7">橫幅</a>')
  })

  it('shows a link to a missing document, or with no resolver, as text', async () => {
    expect(await ssr(doc(link('doc:gone', '舊文')), { resolveDocLink })).toContain('<span>舊文</span>')
    expect(await ssr(doc(link('doc:banner', '橫幅')))).toContain('<span>橫幅</span>')
  })

  it('keeps full URLs and site paths as they were', async () => {
    const html = await ssr(doc(link('https://example.com/', '外'), link('/website/faq', '內')), { resolveDocLink })
    expect(html).toContain('href="https://example.com/"')
    expect(html).toContain('rel="noopener noreferrer"')
    expect(html).toContain('href="/website/faq"')
  })
})

describe('extractDocLinks', () => {
  it('finds doc links anywhere, nested content included, and nothing else', () => {
    const value = doc(
      link('doc:a'),
      link('https://example.com'),
      link('doc:b#h1', 'x', 'autolink'),
      {
        type: 'callout',
        content: {
          root: {
            type: 'root',
            children: [
              link('doc:c'),
            ],
          },
        },
      } as SerializedNode,
      { type: 'link-card', url: 'doc:not-a-link' } as SerializedNode,
    )
    expect(extractDocLinks(value)).toEqual([
      { docId: 'a' },
      { docId: 'b', blockId: 'h1' },
      { docId: 'c' },
    ])
    expect(extractDocLinks(null)).toEqual([])
  })
})
