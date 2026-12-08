import type { RendererLocale, RendererMessages } from '../src'
import { describe, expect, it } from 'vitest'
import { RENDERER_MESSAGES, resolveRendererMessages } from '../src'

/*
 * What readers see comes from one dictionary per language. Every language has every entry, and
 * a site's own `messages` replace single entries on top of the one its locale picks.
 */

const LOCALES: RendererLocale[] = ['zh-TW', 'zh-CN', 'en', 'ja', 'ko']

describe('resolveRendererMessages', () => {
  it('picks a dictionary by locale, falling back to Traditional Chinese', () => {
    const cases: [string | undefined, RendererLocale][] = [
      ['fr', 'zh-TW'],
      ['en-US', 'en'],
      ['EN_us', 'en'],
      ['ja-JP', 'ja'],
      ['ko-KR', 'ko'],
      ['zh-Hant-HK', 'zh-TW'],
      ['zh-HK', 'zh-TW'],
      ['zh-Hans', 'zh-CN'],
      ['zh-SG', 'zh-CN'],
      ['zh-cn', 'zh-CN'],
      ['zh', 'zh-TW'],
      ['', 'zh-TW'],
      [undefined, 'zh-TW'],
    ]
    for (const [locale, expected] of cases)
      expect(resolveRendererMessages(locale), String(locale)).toEqual(RENDERER_MESSAGES[expected])
  })

  it('lets messages replace single entries', () => {
    const messages = resolveRendererMessages('ja', { calloutNote: 'ノート' })
    expect(messages.calloutNote).toBe('ノート')
    expect(messages.calloutTip).toBe(RENDERER_MESSAGES.ja.calloutTip)
    expect(messages.chartSource('x')).toBe(RENDERER_MESSAGES.ja.chartSource('x'))
  })

  it('keeps the strings readers saw before as Traditional Chinese', () => {
    const zh = RENDERER_MESSAGES['zh-TW']
    expect([
      zh.calloutNote,
      zh.calloutTip,
      zh.calloutImportant,
      zh.calloutWarning,
      zh.calloutCaution,
    ])
      .toEqual(['備註', '提示', '重要', '警告', '注意'])
    expect(zh.chartSource('公司財報')).toBe('資料來源：公司財報')
    expect(zh.pollTotal(3)).toBe('共 3 票')
    expect(zh.mermaidError('語法錯誤')).toBe('圖表無法顯示：語法錯誤')
  })
})

describe('the built-in dictionaries', () => {
  const keys = Object.keys(RENDERER_MESSAGES['zh-TW']).sort()

  it.each(LOCALES)('%s has every entry the Traditional Chinese one has', (locale) => {
    const messages: RendererMessages = RENDERER_MESSAGES[locale]
    expect(Object.keys(messages).sort()).toEqual(keys)
    for (const key of keys) {
      const value = (messages as unknown as Record<string, unknown>)[key]
      const reference = (RENDERER_MESSAGES['zh-TW'] as unknown as Record<string, unknown>)[key]
      expect(typeof value, `${locale}.${key}`).toBe(typeof reference)
      const text = typeof value === 'function'
        ? (value as (...args: unknown[]) => string)('A', 2)
        : value
      expect(typeof text, `${locale}.${key}`).toBe('string')
      expect((text as string).trim(), `${locale}.${key}`).not.toBe('')
    }
  })
})
