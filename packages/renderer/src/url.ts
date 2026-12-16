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

/** Starts as a link within the site does when an author writes it: `/`, `./`, `../`, `#` or `?`. */
const SITE_REFERENCE = /^(?:\/(?!\/)|\.\.?\/|[#?])/

/**
 * What an author may give as a link's target: what `validateUrl` accepts, or a link within the
 * site written out as one (`/docs/banner`, `./next`, `../faq`, `#anchor`, `?query`). Unlike
 * `validateHref`, a bare word such as `hello` is not taken for a relative path, so pasting
 * ordinary text over a selection does not turn it into a link.
 */
export function validateLinkTarget(href: string): boolean {
  const value = href.trim()
  if (SITE_REFERENCE.test(value))
    return validateHref(value)
  return validateUrl(value)
}

/** A link to another document by its ID, and to a block in it by the block's ID. */
export interface DocLinkRef {
  docId: string
  blockId?: string
}

/**
 * The scheme of a link to a document by ID, as stored in a link node: `doc:<docId>` or
 * `doc:<docId>#<blockId>`, both URI-encoded. The site turns it into an address as it renders.
 */
export const DOC_LINK_SCHEME = 'doc:'

/** The href a link node stores for a link to `ref`. */
export function formatDocHref(ref: DocLinkRef): string {
  const doc = `${DOC_LINK_SCHEME}${encodeURIComponent(ref.docId)}`
  return ref.blockId
    ? `${doc}#${encodeURIComponent(ref.blockId)}`
    : doc
}

/** The document (and block) an href links to, or null when it is not a `doc:` link. */
export function parseDocHref(href: string): DocLinkRef | null {
  const value = href.trim()
  if (value.slice(0, DOC_LINK_SCHEME.length).toLowerCase() !== DOC_LINK_SCHEME)
    return null
  const rest = value.slice(DOC_LINK_SCHEME.length)
  const hash = rest.indexOf('#')
  try {
    const docId = decodeURIComponent(hash < 0
      ? rest
      : rest.slice(0, hash))
    const blockId = hash < 0
      ? ''
      : decodeURIComponent(rest.slice(hash + 1))
    if (!docId.trim())
      return null
    return blockId
      ? { docId, blockId }
      : { docId }
  }
  catch {
    return null
  }
}

/**
 * Turns a link to a document by ID into the address the reader follows, such as
 * `/website/banner#block-<blockId>`. Return null or undefined when the document is gone: the
 * link then shows as plain text. What it returns is checked like any stored href.
 */
export type DocLinkResolver = (ref: DocLinkRef) => string | null | undefined

/**
 * The picture shown before a link to another site, usually that site's icon: given the link's
 * address and its host name, return an image URL, or null for none. Called only for links that
 * leave the site. The site serves the pictures itself (fetched when it is built, say), so readers
 * ask no one else for them.
 */
export type LinkIconResolver = (href: string, host: string) => string | null | undefined

/** The host name of an http(s) address, or undefined. */
export function linkHost(href: string): string | undefined {
  try {
    const url = new URL(href)
    return url.protocol === 'http:' || url.protocol === 'https:'
      ? url.hostname
      : undefined
  }
  catch {
    return undefined
  }
}

/**
 * The address a stored href takes on the page: itself when `validateHref` allows it, what
 * `resolveDocLink` gives for a `doc:` link, or undefined when there is nothing safe to link to.
 */
export function resolveHref(href: string, resolveDocLink?: DocLinkResolver): string | undefined {
  const ref = parseDocHref(href)
  if (!ref) {
    return validateHref(href)
      ? href
      : undefined
  }
  const resolved = resolveDocLink?.(ref)
  return typeof resolved === 'string' && !parseDocHref(resolved) && validateHref(resolved)
    ? resolved
    : undefined
}
