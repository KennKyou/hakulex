import type { VNodeChild } from 'vue'
import type { RendererMessages } from './messages/types'
import type { NodeRenderer, RenderContext, SerializedDocument, SerializedNode } from './types'
import type { DocLinkResolver, LinkIconResolver } from './url'
import { Fragment, h } from 'vue'
import { builtinRenderers } from './builtin'
import { collectFootnotes } from './footnote'
import { isSafeImageSrc } from './image/src'
import { zhTW } from './messages/zh-TW'
import { blockAnchorId, createSlugger } from './slug'
import { toRenderableTree } from './unknown'
import { isSiteHref, linkHost, resolveHref } from './url'

export interface RenderOptions {
  /** Added to (and overriding) `builtinRenderers`, keyed by node type. */
  renderers?: Record<string, NodeRenderer>
  /**
   * Give headings slug ids for anchors / tables of contents, and headings with a block ID
   * a `block-<id>` anchor too. Default true.
   */
  headingIds?: boolean
  /**
   * What the renderer says to readers, from `resolveRendererMessages(locale, messages)`.
   * Traditional Chinese when left out.
   */
  messages?: RendererMessages
  /**
   * Turns a link to a document by ID (`doc:<docId>`, `doc:<docId>#<blockId>`) into the address
   * readers follow. Without it, or when it returns nothing, such a link shows as plain text.
   */
  resolveDocLink?: DocLinkResolver
  /**
   * Gives a link to another site an icon before its text, such as that site's favicon, which
   * the site serves itself. Without it, links are text only.
   */
  linkIcon?: LinkIconResolver
}

/** The checked icon for a link that leaves the site, or undefined. */
function linkIconFor(href: string, resolver: LinkIconResolver | undefined): string | undefined {
  if (!resolver || isSiteHref(href))
    return undefined
  const host = linkHost(href)
  if (!host)
    return undefined
  const icon = resolver(href, host)
  return isSafeImageSrc(icon)
    ? icon
    : undefined
}

const warned = new Set<string>()

/** Parses `value` (object or JSON string); returns null for anything without a root. */
export function toDocument(value: SerializedDocument | string | null | undefined): SerializedDocument | null {
  if (!value)
    return null
  const parsed: unknown = typeof value === 'string'
    ? JSON.parse(value)
    : value
  const root = (parsed as Partial<SerializedDocument>)?.root
  return root && typeof root === 'object'
    ? (parsed as SerializedDocument)
    : null
}

/** Renders a document's blocks to VNodes. Pure: no DOM access, safe for SSR. */
export function renderDocument(doc: SerializedDocument, options: RenderOptions = {}): VNodeChild[] {
  const renderers = {
    ...builtinRenderers,
    ...options.renderers,
  }
  const slug = options.headingIds === false
    ? null
    : createSlugger()

  const blockAnchors = new Set<string>()
  const root = toRenderableTree(doc.root)
  const footnotes = collectFootnotes(root)
  const seen = new Set<string>()
  const messages = options.messages ?? zhTW
  const once = (key: string) => !seen.has(key) && !!seen.add(key)

  const renderNode = (node: SerializedNode, parent: SerializedNode | null, key: string): VNodeChild => {
    const context: RenderContext = {
      parent,
      renderChildren: child => (child.children ?? []).map((grandchild, i) => renderNode(grandchild, child, `${key}.${i}`)),
      headingId: text => slug?.(text),
      blockAnchorId: (target) => {
        const id = slug
          ? blockAnchorId(target)
          : undefined
        // A block pasted twice may carry the same ID: the first one keeps it.
        if (!id || blockAnchors.has(id))
          return undefined
        blockAnchors.add(id)
        return id
      },
      footnotes,
      once,
      messages,
      resolveHref: href => resolveHref(href, options.resolveDocLink),
      linkIcon: href => linkIconFor(href, options.linkIcon),
    }
    // Types come from stored content: `constructor` is not a renderer.
    const renderer = Object.hasOwn(renderers, node.type)
      ? renderers[node.type]
      : undefined
    if (renderer)
      return withKey(renderer(node, context), key)

    if (import.meta.env?.DEV && !warned.has(node.type)) {
      warned.add(node.type)
      console.warn(`[hakulex/renderer] no renderer for node type "${node.type}"`)
    }
    // Unknown containers still show their content.
    return node.children?.length
      ? h(Fragment, { key }, context.renderChildren(node))
      : null
  }

  // The root has no element of its own; return its blocks directly.
  return (root.children ?? []).map((child, i) => renderNode(child, root, `${i}`))
}

function withKey(child: VNodeChild, key: string): VNodeChild {
  if (Array.isArray(child))
    return h(Fragment, { key }, child)
  if (child && typeof child === 'object' && 'type' in child && child.key == null)
    child.key = key
  return child
}
