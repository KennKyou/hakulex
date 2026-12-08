import type { RendererLocale, RendererMessages } from './types'
import { en } from './en'
import { ja } from './ja'
import { ko } from './ko'
import { zhCN } from './zh-CN'
import { zhTW } from './zh-TW'

export type { RendererLocale, RendererMessages } from './types'

/** The renderer's own dictionaries, by language. Traditional Chinese is the default and the fallback. */
export const RENDERER_MESSAGES: Readonly<Record<RendererLocale, RendererMessages>> = {
  'zh-TW': zhTW,
  'zh-CN': zhCN,
  'en': en,
  'ja': ja,
  'ko': ko,
}

/**
 * The built-in language a locale string means, or undefined for one there is no dictionary for.
 * Case doesn't matter and `_` counts as `-`. Chinese goes by script, then by region: `zh-Hant`,
 * `zh-HK` and `zh-MO` are Traditional, `zh-Hans`, `zh-CN` and `zh-SG` Simplified, and a bare
 * `zh` Traditional. Others go by their language: `en-US` is `en`.
 */
export function rendererLocale(locale: string | undefined): RendererLocale | undefined {
  const parts = (locale ?? '').trim().toLowerCase().replaceAll('_', '-').split('-').filter(Boolean)
  const [language, ...rest] = parts
  if (!language)
    return undefined
  if (language === 'zh') {
    if (rest.includes('hans') || rest.includes('cn') || rest.includes('sg'))
      return 'zh-CN'
    return 'zh-TW'
  }
  return language === 'en' || language === 'ja' || language === 'ko'
    ? language
    : undefined
}

/**
 * The dictionary for `locale` with `messages` on top: each entry comes from `messages` when it
 * has one, then from the locale's dictionary, then from Traditional Chinese.
 */
export function resolveRendererMessages(locale?: string, messages?: Partial<RendererMessages>): RendererMessages {
  const base = RENDERER_MESSAGES[rendererLocale(locale) ?? 'zh-TW']
  if (!messages)
    return base
  const result = { ...base }
  for (const [key, value] of Object.entries(messages) as [keyof RendererMessages, unknown][]) {
    if (value !== undefined)
      (result as Record<string, unknown>)[key] = value
  }
  return result
}
