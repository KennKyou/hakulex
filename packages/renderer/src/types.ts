import type { VNodeChild } from 'vue'
import type { FootnoteIndex } from './footnote'
import type { RendererMessages } from './messages/types'

/**
 * A serialized Lexical node. Typed loosely on purpose: the renderer reads JSON
 * without the Lexical runtime, and unknown node types must not break it.
 */
export interface SerializedNode {
  type: string
  version?: number
  children?: SerializedNode[]
  [key: string]: unknown
}

/** A serialized editor state, as produced by `editorState.toJSON()`. */
export interface SerializedDocument {
  root: SerializedNode
}

export interface RenderContext {
  /** The node rendering `node`'s children belong to, or null for the root. */
  parent: SerializedNode | null
  /** Renders `node`'s children, passing `node` as their parent. */
  renderChildren: (node: SerializedNode) => VNodeChild[]
  /** Unique heading id for `text`, or undefined when heading ids are off. */
  headingId: (text: string) => string | undefined
  /**
   * Id of an anchor named after the node's block ID (`$.blockId`, as `block-<id>`), which
   * stays the same when the block's text changes. Undefined when the node has no usable
   * block ID, when another node already took it, or when heading ids are off. Optional, so a
   * context built by hand without it still type-checks.
   */
  blockAnchorId?: (node: SerializedNode) => string | undefined
  /** Numbers and content of the document's footnotes. */
  footnotes: FootnoteIndex
  /** True the first time it is asked for `key`, for what a document outputs only once. */
  once: (key: string) => boolean
  /** What the renderer says to readers, in their language (`RenderOptions.messages`). */
  messages: RendererMessages
  /**
   * The address a link's stored href takes on the page, or undefined when it must not be a
   * link: a `doc:` link goes through `RenderOptions.resolveDocLink`, and everything is checked
   * as `validateHref` does. Optional, so a context built by hand without it still type-checks.
   */
  resolveHref?: (href: string) => string | undefined
  /**
   * The icon to show before a link to `href`, from `RenderOptions.linkIcon`, already checked:
   * undefined for links within the site and when there is none. Optional, as resolveHref is.
   */
  linkIcon?: (href: string) => string | undefined
}

/** Renders one node type. Return null to render nothing. */
export type NodeRenderer = (node: SerializedNode, context: RenderContext) => VNodeChild
