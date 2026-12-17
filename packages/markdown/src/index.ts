import type { LitexmlRegistry } from '@hakulex/litexml'
import type { SerializedEditorState } from 'lexical'
import type { MarkdownProblem } from './check'
import { createDefaultRegistry, deserializeFromXml, serializeToContent } from '@hakulex/litexml'
import { findProblems } from './check'
import { parseMarkdown } from './parse'
import { toLitexml } from './read'
import { fromLitexml } from './write'

export type { MarkdownProblem } from './check'

export interface MarkdownOptions {
  /** The LiteXML registry blocks are read and written with. Default: `createDefaultRegistry()`. */
  registry?: LitexmlRegistry
}

let defaultRegistry: LitexmlRegistry | undefined

function registryOf(options: MarkdownOptions): LitexmlRegistry {
  if (options.registry)
    return options.registry
  defaultRegistry ??= createDefaultRegistry()
  return defaultRegistry
}

/**
 * Reads Markdown into a document, the JSON the editor's `v-model` holds. Special blocks are
 * directives named after LiteXML's tags (`:::steps`, `::attachment{…}`, `:mention[…]{…}`).
 * Reading is lenient, as LiteXML's is: what has no meaning is kept as text or left out. Call
 * `checkMarkdown` first to find out what was wrong.
 */
export function markdownToDocument(markdown: string, options: MarkdownOptions = {}): SerializedEditorState {
  const { tree, source } = parseMarkdown(markdown)
  return deserializeFromXml(toLitexml(tree, source), registryOf(options))
}

/**
 * Writes a document as Markdown that `markdownToDocument` reads back into the same document.
 * Blocks Markdown has no form for are kept in a ```` ```litexml ```` fence.
 */
export function documentToMarkdown(document: SerializedEditorState, options: MarkdownOptions = {}): string {
  return fromLitexml(serializeToContent(document, registryOf(options)))
}

/**
 * Says what is wrong with a piece of Markdown, strictly: unknown blocks, blocks never closed,
 * blocks missing an attribute or outside the block they belong in. An empty list means nothing
 * was found.
 */
export function checkMarkdown(markdown: string, options: MarkdownOptions = {}): MarkdownProblem[] {
  const { tree, source } = parseMarkdown(markdown)
  return findProblems(tree, source, markdown, registryOf(options))
}
