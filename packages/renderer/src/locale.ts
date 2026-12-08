import type { InjectionKey } from 'vue'
import type { RendererMessages } from './messages/types'
import { inject } from 'vue'
import { zhTW } from './messages/zh-TW'

/** What `<RichRenderer>` hands its views about the reader's language. */
export interface RendererLocaleContext {
  messages: RendererMessages
  /** The `locale` prop as given; undefined when the site gave none. */
  locale?: string
  /** For dates: the same on server and client, so hydration matches. */
  timeZone: string
}

const DEFAULT: RendererLocaleContext = { messages: zhTW, timeZone: 'UTC' }

export const RendererLocaleKey: InjectionKey<() => RendererLocaleContext> = Symbol('RendererLocale')

/** The reader's language, from the nearest `<RichRenderer>`; Traditional Chinese outside one. */
export function useRendererLocale(): () => RendererLocaleContext {
  return inject(RendererLocaleKey, () => DEFAULT)
}

/**
 * Splits what `format` makes of a value into the text before and after it, so the value can be
 * put in an element of its own (such as `<time>`) wherever a language places it.
 */
export function around(format: (value: string) => string): [string, string] {
  const mark = '\u0000'
  const text = format(mark)
  const at = text.indexOf(mark)
  return at < 0
    ? [text, '']
    : [
        text.slice(0, at),
        text.slice(at + mark.length),
      ]
}
