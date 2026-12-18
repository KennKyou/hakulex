import type { Root } from 'mdast'
import { directiveFromMarkdown } from 'mdast-util-directive'
import { fromMarkdown } from 'mdast-util-from-markdown'
import { gfmFootnoteFromMarkdown } from 'mdast-util-gfm-footnote'
import { gfmStrikethroughFromMarkdown } from 'mdast-util-gfm-strikethrough'
import { gfmTableFromMarkdown } from 'mdast-util-gfm-table'
import { gfmTaskListItemFromMarkdown } from 'mdast-util-gfm-task-list-item'
import { directive } from 'micromark-extension-directive'
import { gfmFootnote } from 'micromark-extension-gfm-footnote'
import { gfmStrikethrough } from 'micromark-extension-gfm-strikethrough'
import { gfmTable } from 'micromark-extension-gfm-table'
import { gfmTaskListItem } from 'micromark-extension-gfm-task-list-item'

const FENCE = /^ {0,3}(`{3,}|~{3,})/
const OPEN = /^(\s*):{3,}(\s*)([a-z].*)$/i
const CLOSE = /^\s*:{3,}\s*$/

/**
 * The Markdown hakulex wrote before this package (`$toMarkdown` in `@hakulex/headless`) opens a
 * block with `::: name`, a space after the colons, and gives nested blocks as many colons as the
 * outer one. Standard directives need the name right after the colons and more colons outside, so
 * when a document has the old opening, every block in it is rewritten with the colons it needs.
 * Only the colons change: lines and their order stay, so positions still point at the text.
 */
export function normalizeLegacyContainers(markdown: string): string {
  const lines = markdown.split('\n')
  let legacy = false
  let fence: string | undefined
  interface Block { open: number, close?: number, height: number }
  const stack: Block[] = []
  const blocks: Block[] = []
  for (const [index, line] of lines.entries()) {
    const marker = FENCE.exec(line)?.[1]
    if (fence) {
      if (marker && marker[0] === fence[0] && marker.length >= fence.length && line.trim() === marker)
        fence = undefined
      continue
    }
    if (marker) {
      fence = marker
      continue
    }
    const open = OPEN.exec(line)
    if (open) {
      if (open[2])
        legacy = true
      const block: Block = { open: index, height: 0 }
      stack.push(block)
      blocks.push(block)
    }
    else if (CLOSE.test(line)) {
      const block = stack.pop()
      if (!block)
        continue
      block.close = index
      const parent = stack.at(-1)
      if (parent)
        parent.height = Math.max(parent.height, block.height + 1)
    }
  }
  if (!legacy)
    return markdown
  for (const block of blocks) {
    if (block.close === undefined)
      continue
    const colons = ':'.repeat(3 + block.height)
    lines[block.open] = lines[block.open].replace(OPEN, (_, indent: string, _space: string, rest: string) => `${indent}${colons}${rest}`)
    lines[block.close] = lines[block.close].replace(/:{3,}/, colons)
  }
  return lines.join('\n')
}

export interface Parsed {
  tree: Root
  /** The text the tree's positions point into: the Markdown, with legacy blocks' colons rewritten. */
  source: string
}

/** The Markdown's syntax tree: CommonMark, GFM tables, strikethrough, task lists and footnotes, and directives. */
export function parseMarkdown(markdown: string): Parsed {
  const source = normalizeLegacyContainers(markdown)
  const tree = fromMarkdown(source, {
    extensions: [
      directive(),
      gfmTable(),
      gfmStrikethrough(),
      gfmTaskListItem(),
      gfmFootnote(),
    ],
    mdastExtensions: [
      directiveFromMarkdown(),
      gfmTableFromMarkdown(),
      gfmStrikethroughFromMarkdown(),
      gfmTaskListItemFromMarkdown(),
      gfmFootnoteFromMarkdown(),
    ],
  })
  return { tree, source }
}
