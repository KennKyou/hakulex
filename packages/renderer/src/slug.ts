/** Heading text → URL fragment. Keeps letters and digits of any script (CJK included). */
export function slugify(text: string): string {
  const slug = text
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\p{L}\p{N}\-_]/gu, '')
    .replace(/-{2,}/g, '-')
    .replace(/^-|-$/g, '')
  return slug || 'section'
}

/** Returns a slugger that de-duplicates within one document: `a`, `a-2`, `a-3`. */
export function createSlugger(): (text: string) => string {
  const seen = new Map<string, number>()
  return (text) => {
    const base = slugify(text)
    const count = (seen.get(base) ?? 0) + 1
    seen.set(base, count)
    return count === 1
      ? base
      : `${base}-${count}`
  }
}

// What `@hakulex/plugin-block-id` writes is 8 of these; allow some room for other sources.
const BLOCK_ID = /^[\w-]{1,64}$/

/**
 * `block-<id>` for a node whose stored block ID (`$.blockId`) is usable in a URL fragment,
 * else undefined. Unlike a heading's slug it does not change when the heading is renamed.
 */
export function blockAnchorId(node: { [key: string]: unknown }): string | undefined {
  const state = node.$
  const id = state && typeof state === 'object'
    ? (state as { blockId?: unknown }).blockId
    : undefined
  return typeof id === 'string' && BLOCK_ID.test(id)
    ? `block-${id}`
    : undefined
}
