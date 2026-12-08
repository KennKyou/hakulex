import type { SerializedNode } from '../src'
import { renderToString } from '@vue/server-renderer'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { createSSRApp, h, nextTick } from 'vue'
import { CALLOUT_LABELS, chatParticipantName, renderDocument, RENDERER_MESSAGES, resolveRendererMessages, RichRenderer } from '../src'

/*
 * What readers see follows `locale` (and `messages` on top of it); what authors wrote does not.
 * Without a locale everything stays as it was: Traditional Chinese.
 */

const ja = RENDERER_MESSAGES.ja
const en = RENDERER_MESSAGES.en

const text = (value: string): SerializedNode => ({ type: 'text', text: value, format: 0 })
const paragraph = (...children: SerializedNode[]): SerializedNode => ({ type: 'paragraph', children })
function note(body: string): SerializedNode {
  return {
    type: 'alert-quote',
    alertType: 'note',
    children: [
      paragraph(text(body)),
    ],
  }
}
const tip = (): SerializedNode => ({ type: 'alert-quote', alertType: 'tip', children: [] })
function chart(spec: Record<string, unknown>): SerializedNode {
  return {
    type: 'chart',
    spec: JSON.stringify(spec),
  }
}
const SPEC = {
  type: 'bar',
  title: '營收',
  x: 'q',
  series: [
    { key: 'v' },
  ],
  data: [
    { q: 'A', v: 1 },
    { q: 'B', v: 2 },
  ],
  source: '公司財報',
}
function poll(closeAt: string): SerializedNode {
  return {
    type: 'poll',
    version: 1,
    pollId: 'p1',
    question: 'Which?',
    options: [
      { id: 'a', label: 'A' },
      { id: 'b', label: 'B' },
    ],
    mode: 'single',
    closeAt,
  }
}
function code(lines: number): SerializedNode {
  return {
    type: 'code-block',
    language: 'ts',
    code: Array.from({ length: lines }, (_, index) => `const a${index} = ${index}`).join('\n'),
    version: 1,
  }
}
const gallery: SerializedNode = {
  type: 'gallery',
  version: 1,
  layout: 'carousel',
  images: [1, 2, 3].map(n => ({ src: `https://example.com/${n}.png` })),
}
const heading: SerializedNode = {
  type: 'heading',
  tag: 'h2',
  children: [
    text('標題'),
  ],
}
const footnotes: SerializedNode[] = [
  paragraph(text('本文'), { type: 'footnote', identifier: 'a' }),
  {
    type: 'footnote-section',
    definitions: { a: '說明' },
  },
]

function ssr(children: SerializedNode[], props: Record<string, unknown> = {}) {
  return renderToString(createSSRApp({
    render: () => h(RichRenderer, {
      value: {
        root: { type: 'root', children },
      },
      ...props,
    }),
  }))
}

afterEach(() => {
  document.body.innerHTML = ''
  document.documentElement.removeAttribute('lang')
})

describe('without a locale', () => {
  it('shows what it always showed', async () => {
    const html = await ssr([
      note('內文'),
      chart(SPEC),
      poll('2026-12-31T16:00:00.000Z'),
    ])
    expect(html).toContain('>備註<')
    expect(html).toContain('資料來源：公司財報')
    expect(html).toContain('截止於 <time datetime="2026-12-31T16:00:00.000Z">2026-12-31 16:00 UTC</time>')
  })
})

describe('with a locale', () => {
  it('names a callout and a chart\'s source in that language, and leaves what the author wrote', async () => {
    const html = await ssr([
      note('我的內容'),
      chart(SPEC),
    ], { locale: 'ja' })
    expect(html).toContain(`>${ja.calloutNote}<`)
    expect(html).not.toContain('>備註<')
    expect(html).toContain('我的內容')
    expect(html).toContain('營收')
    expect(html).toContain(ja.chartSource('公司財報'))
    expect(html).not.toContain('資料來源')
  })

  it('labels buttons and regions in that language', async () => {
    const html = await ssr([
      chart(SPEC),
      code(30),
      gallery,
    ], { locale: 'en' })
    expect(html).toContain(en.chartShowData)
    expect(html).toContain(`aria-label="${en.chartPlotLabel}"`)
    expect(html).toContain(`aria-label="${en.codeBlock}"`)
    expect(html).toContain(`aria-label="${en.copyCode}"`)
    expect(html).toContain(`<span>${en.copy}</span>`)
    expect(html).toContain(en.expand)
    expect(html).toContain(`aria-label="${en.galleryPrevious}"`)
    expect(html).toContain(`aria-label="${en.galleryNext}"`)
    expect(html).not.toMatch(/複製|展開|上一張|檢視資料|程式碼區塊/)
  })

  it('takes single entries from messages and the rest from the locale', async () => {
    const html = await ssr([
      note('x'),
      tip(),
      chart(SPEC),
    ], {
      locale: 'ja',
      messages: { calloutNote: 'ノート' },
    })
    expect(html).toContain('>ノート<')
    expect(html).toContain(`>${ja.calloutTip}<`)
    expect(html).toContain(ja.chartSource('公司財報'))
  })

  it('heads a chart\'s error card in that language and keeps its issues as they were', async () => {
    const html = await ssr([
      chart({ ...SPEC, type: 'radar' }),
    ], { locale: 'en' })
    expect(html).toContain(en.chartError)
    expect(html).toContain('不支援')
    expect(html).toContain('請使用：')
  })
})

describe('the closing time of a poll', () => {
  const closeAt = '2026-12-31T16:00:00.000Z'
  const options = {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short',
  } as const

  it('is formatted for the locale, in UTC unless a time zone is given', async () => {
    const utc = await ssr([
      poll(closeAt),
    ], { locale: 'en' })
    const formatted = new Intl.DateTimeFormat('en', { ...options, timeZone: 'UTC' }).format(new Date(closeAt))
    expect(utc).toContain(`<time datetime="${closeAt}">${formatted}</time>`)

    const taipei = await ssr([
      poll(closeAt),
    ], { locale: 'en', timeZone: 'Asia/Taipei' })
    const local = new Intl.DateTimeFormat('en', { ...options, timeZone: 'Asia/Taipei' }).format(new Date(closeAt))
    expect(local).toContain('2027')
    expect(taipei).toContain(`<time datetime="${closeAt}">${local}</time>`)
  })
})

describe('renderDocument', () => {
  it('labels heading anchors and footnotes from options.messages', async () => {
    const messages = resolveRendererMessages('ja')
    const html = await renderToString(createSSRApp({
      render: () => h('div', renderDocument({
        root: {
          type: 'root',
          children: [heading, ...footnotes],
        },
      }, { messages })),
    }))
    expect(html).toContain(`aria-label="${ja.headingAnchor}"`)
    expect(html).toContain(`aria-label="${ja.footnoteRef('1')}"`)
    expect(html).toContain(`aria-label="${ja.footnoteBack(1)}"`)
  })
})

describe('what the editor uses', () => {
  it('stays Traditional Chinese', () => {
    expect(CALLOUT_LABELS.note).toBe('備註')
    expect(chatParticipantName({ kind: 'agent' })).toBe('助理')
    expect(chatParticipantName(undefined)).toBe('未知')
  })
})

describe('a post on X', () => {
  const value = {
    root: {
      type: 'root',
      children: [
        { type: 'embed', version: 1, url: 'https://x.com/jack/status/20' },
      ],
    },
  }
  const langOf = (wrapper: ReturnType<typeof mount>) => new URL(wrapper.find('iframe').attributes('src')!).searchParams.get('lang')

  it('takes its language from the locale, or else from the page', async () => {
    document.documentElement.lang = 'zh-TW'
    const withLocale = mount(RichRenderer, {
      props: { value, locale: 'ja' } as never,
      attachTo: document.body,
    })
    const without = mount(RichRenderer, {
      props: { value } as never,
      attachTo: document.body,
    })
    await nextTick()
    expect(langOf(withLocale)).toBe('ja')
    expect(langOf(without)).toBe('zh-tw')
  })
})
