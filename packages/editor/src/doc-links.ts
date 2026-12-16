import type { DocLinkRef } from '@hakulex/renderer'
import type { InjectionKey } from 'vue'
import { formatDocHref } from '@hakulex/renderer'
import { inject, onBeforeUnmount, shallowRef, watch } from 'vue'

/*
 * Links to the site's own documents by ID. The site lists documents to choose from; the link
 * stores `doc:<docId>` (or `doc:<docId>#<blockId>`), and the site turns that into an address
 * when it renders (`RichRenderer`'s `resolveDocLink`), so renaming or moving a document does
 * not break links to it. The editor knows no CMS: everything goes through these callbacks.
 */

/** A document, or a block in one, that a link can point to. */
export interface DocLinkTarget extends DocLinkRef {
  /** What the list shows, and the link's text when there is none yet. */
  title: string
  /** A second, quieter line, such as the document's path or the section it is in. */
  detail?: string
}

/** What a stored link points to now. */
export interface ResolvedDocLink {
  /** The document's (or block's) title, shown in the link's panel. */
  title: string
  /** Its address on the site, for opening and copying it while editing. */
  href?: string
}

export interface DocLinkSettings {
  /**
   * Documents (and blocks, as their own entries) that match what the author typed in a link's
   * address field. Called only for words, not for something that reads as an address. The
   * first few are shown.
   */
  search: (query: string) => DocLinkTarget[] | Promise<DocLinkTarget[]>
  /**
   * What a stored link points to now, for its panel: a title, and an address to open and copy.
   * Null or undefined when the document is gone; the panel then says so.
   */
  resolve?: (ref: DocLinkRef) => ResolvedDocLink | null | undefined | Promise<ResolvedDocLink | null | undefined>
}

/** Given by `<RichEditor :doc-links>`; read by the link fields of the toolbars and the link panel. */
export const DocLinkSettingsKey: InjectionKey<() => DocLinkSettings | undefined> = Symbol('hakulex-doc-links')

/** The site's doc link settings, or undefined when it gave none. */
export function useDocLinkSettings(): () => DocLinkSettings | undefined {
  return inject(DocLinkSettingsKey, () => undefined)
}

/**
 * Whether what was typed in an address field reads as an address (`https://…`, `example.com`,
 * `/docs/a`, `#anchor`, `a@b.c`) rather than words to look up a document by. Addresses have
 * no spaces; a word with no dot, such as `banner` or `橫幅`, is looked up.
 */
export function looksLikeAddress(text: string): boolean {
  const value = text.trim()
  if (!value || /\s/.test(value))
    return !value
  return /^[a-z][a-z\d+.-]*:/i.test(value)
    || /^(?:[/#?]|\.\.?\/)/.test(value)
    || /^[^@]+@[^@][^.@]*\.[^@]+$/.test(value)
    || /^[^/]+\.[a-z]{2,}(?:[/:?#]|$)/i.test(value)
}

/** The href a link to `target` stores. */
export function docLinkHref(target: DocLinkRef): string {
  return formatDocHref(target.blockId
    ? { docId: target.docId, blockId: target.blockId }
    : { docId: target.docId })
}

/** How long typing has to pause before the site is asked. */
const SEARCH_DELAY = 120
/** How many matches the list shows. */
const MAX_RESULTS = 8

/**
 * Looks up documents for an address field as the author types, for `DocLinkSuggestions`: the
 * matches, the one the arrow keys are on, and a key handler for the field. Nothing is chosen
 * until the arrow keys reach a match, so Enter on a typed address still saves that address.
 */
export function useDocLinkSearch(query: () => string, pick: (target: DocLinkTarget) => void) {
  const settings = useDocLinkSettings()
  const results = shallowRef<DocLinkTarget[]>([])
  const active = shallowRef(-1)
  let ticket = 0
  let timer: ReturnType<typeof setTimeout> | undefined

  function clear() {
    clearTimeout(timer)
    ticket++
    results.value = []
    active.value = -1
  }

  watch(query, (text) => {
    clear()
    const site = settings()
    if (!site || looksLikeAddress(text))
      return
    const mine = ticket
    timer = setTimeout(async () => {
      try {
        const found = await site.search(text.trim())
        if (mine === ticket) {
          results.value = (Array.isArray(found)
            ? found
            : []).filter(isTarget).slice(0, MAX_RESULTS)
        }
      }
      catch {
        if (mine === ticket)
          results.value = []
      }
    }, SEARCH_DELAY)
  })
  onBeforeUnmount(clear)

  function choose(target: DocLinkTarget) {
    clear()
    pick(target)
  }

  /** Handles the arrow keys, Enter on a highlighted match, and Escape with the list open. */
  function onKeyDown(event: KeyboardEvent): boolean {
    const count = results.value.length
    if (!count || event.isComposing)
      return false
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown'
        ? 1
        : -1
      active.value = wrap(active.value + step, count)
      return true
    }
    if (event.key === 'Enter' && active.value >= 0) {
      event.preventDefault()
      choose(results.value[active.value]!)
      return true
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      clear()
      return true
    }
    return false
  }

  return {
    enabled: () => !!settings(),
    results,
    active,
    choose,
    clear,
    onKeyDown,
  }
}

/** Steps through -1 (the field itself) and the matches, round. */
function wrap(index: number, count: number): number {
  if (index < -1)
    return count - 1
  if (index >= count)
    return -1
  return index
}

function isTarget(value: unknown): value is DocLinkTarget {
  const target = value as DocLinkTarget | null
  return !!target && typeof target.docId === 'string' && !!target.docId && typeof target.title === 'string'
}

/** The combobox attributes for an address field that has a `DocLinkSuggestions` list. */
export function docLinkFieldAttrs(listId: string, results: DocLinkTarget[], active: number): Record<string, string | undefined> {
  return {
    'role': 'combobox',
    'aria-autocomplete': 'list',
    'aria-expanded': results.length ? 'true' : 'false',
    'aria-controls': results.length ? listId : undefined,
    'aria-activedescendant': active >= 0
      ? `${listId}-${active}`
      : undefined,
  }
}
