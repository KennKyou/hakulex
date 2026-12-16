import type { SerializedDocument, SerializedNode } from './types'
import type { DocLinkRef } from './url'
import { parseDocHref } from './url'

const LINK_TYPES = new Set(['link', 'autolink'])

/**
 * Every link to a document by ID in a document, in order, nested editors' content included:
 * for a site to check that each target still exists, or to list what links where.
 */
export function extractDocLinks(doc: SerializedDocument | SerializedNode | null | undefined): DocLinkRef[] {
  const found: DocLinkRef[] = []
  const seen = new Set<unknown>()
  const walk = (value: unknown) => {
    if (!value || typeof value !== 'object' || seen.has(value))
      return
    seen.add(value)
    if (Array.isArray(value)) {
      value.forEach(walk)
      return
    }
    const node = value as Record<string, unknown>
    if (typeof node.type === 'string' && LINK_TYPES.has(node.type) && typeof node.url === 'string') {
      const ref = parseDocHref(node.url)
      if (ref)
        found.push(ref)
    }
    for (const child of Object.values(node))
      walk(child)
  }
  walk(doc)
  return found
}
