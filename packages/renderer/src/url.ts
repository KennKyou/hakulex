const SAFE_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:'])

/** Accepts absolute http(s) / mailto / tel URLs; rejects `javascript:` and the like. */
export function validateUrl(url: string): boolean {
  try {
    return SAFE_PROTOCOLS.has(new URL(url).protocol)
  }
  catch {
    return false
  }
}

// Stands in for the page's own address, to resolve relative hrefs against.
const PAGE = 'https://hakulex.invalid/'

/**
 * Accepts what `validateUrl` does, and also links within the site: paths such as
 * `/docs/banner`, `./next` or `../faq`, and `#anchor` / `?query`. Rejects blank hrefs
 * and every other scheme, `javascript:` included.
 *
 * The href is resolved the way a browser resolves it (WHATWG URL), so tabs, line breaks
 * and leading spaces that a browser drops cannot hide a scheme such as `java\tscript:`.
 */
export function validateHref(href: string): boolean {
  if (!href.trim())
    return false
  try {
    return SAFE_PROTOCOLS.has(new URL(href, PAGE).protocol)
  }
  catch {
    return false
  }
}

/** True for an href with no scheme or host of its own, which stays on the page's site. */
export function isSiteHref(href: string): boolean {
  try {
    const resolved = new URL(href, PAGE)
    return resolved.origin === new URL(PAGE).origin && !/^\s*[a-z][a-z\d+.-]*:/i.test(href)
  }
  catch {
    return false
  }
}
