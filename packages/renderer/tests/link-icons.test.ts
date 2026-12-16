import type { SerializedDocument, SerializedNode } from '../src'
import { renderToString } from '@vue/server-renderer'
import { describe, expect, it, vi } from 'vitest'
import { createSSRApp, h } from 'vue'
import { linkHost, renderDocument, RichRenderer } from '../src'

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
function ssr(value: unknown, props: Record<string, unknown> = {}) {
  return renderToString(createSSRApp({
    render: () => h(RichRenderer, { value, ...props }),
  }))
}
const ICON = '<img class="hlx-link-icon" src="/_icons/github.com.png" alt width="16" height="16" loading="lazy" decoding="async" aria-hidden="true">'

describe('link icons', () => {
  it('shows the icon the site gives before a link to another site, with the host', async () => {
    const linkIcon = vi.fn((_href: string, host: string) => `/_icons/${host}.png`)
    const html = await ssr(doc(link('https://github.com/a/b', 'GitHub'), link('https://github.com', '首頁', 'autolink')), { linkIcon })
    expect(html).toContain(`rel="noopener noreferrer">${ICON}GitHub</a>`)
    expect(html.split('class="hlx-link-icon"')).toHaveLength(3)
    expect(linkIcon).toHaveBeenCalledWith('https://github.com/a/b', 'github.com')
  })

  it('leaves links within the site, unlinked text and refused icons as they were', async () => {
    const linkIcon = vi.fn(() => '/_icons/x.png')
    const html = await ssr(doc(link('/docs/a'), link('#top'), link('../faq'), link('javascript:alert(1)')), { linkIcon })
    expect(html).not.toContain('hlx-link-icon')
    expect(linkIcon).not.toHaveBeenCalled()
    for (const icon of [
      null,
      undefined,
      '',
      'javascript:alert(1)',
      'data:text/html,x',
    ]) {
      const out = await ssr(doc(link('https://example.com')), {
        linkIcon: () => icon,
      })
      expect(out).not.toContain('hlx-link-icon')
      expect(out).toContain('href="https://example.com"')
    }
  })

  it('is text only without a resolver, and renderDocument takes it too', async () => {
    expect(await ssr(doc(link('https://example.com')))).not.toContain('hlx-link-icon')
    const html = await renderToString(createSSRApp({
      render: () => renderDocument(doc(link('https://example.com')), {
        linkIcon: () => '/i.png',
      }),
    }))
    expect(html).toContain('<img class="hlx-link-icon" src="/i.png"')
  })

  it('names the host of http(s) addresses only', () => {
    expect(linkHost('https://Example.com:8080/a?b')).toBe('example.com')
    expect(linkHost('mailto:a@example.com')).toBeUndefined()
    expect(linkHost('/docs')).toBeUndefined()
  })
})
