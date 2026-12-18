import type { LitexmlRegistry } from '@hakulex/litexml'
import type { Nodes, Root } from 'mdast'
import type { ContainerDirective, LeafDirective } from 'mdast-util-directive'
import { checkXml } from '@hakulex/litexml'
import { onlyCode } from './read'
import { INNER_TAGS, LEGACY_BANNERS, PARENT_TAGS, REQUIRED_ATTRIBUTES, TEXT_TAGS } from './vocabulary'

export interface MarkdownProblem {
  /**
   * `unknown-block`: a block name LiteXML has no meaning for. `unclosed`: a `:::` block that is
   * never closed. `stray-fence`: a line of colons that closes nothing, usually because a nested
   * block has as many colons as the one around it. `missing-attribute`: a block without an
   * attribute it needs. `misplaced`: a block outside the block it belongs in. `invalid-content`:
   * what a block holds can't be read as that block. `litexml`: a problem in a ```` ```litexml ````
   * fence, as `checkXml` reports it. `missing-footnote`: a footnote mark (`[^1]`) with no
   * `[^1]: …` line giving its text, so it reads as plain text.
   */
  kind: 'unknown-block' | 'unclosed' | 'stray-fence' | 'missing-attribute' | 'misplaced' | 'invalid-content' | 'litexml' | 'missing-footnote'
  /** One sentence, written so that whoever wrote the Markdown can fix it. */
  message: string
  /** The block's name, when the problem is about one. */
  name?: string
  /** Line of the text, counted from 1. */
  line: number
  /** Column, counted from 1. */
  column: number
  /** Where in the text the problem starts, counted from 0. */
  index: number
}

const STRAY_FENCE = /^\s*:{3,}\s*$/

/** A footnote mark left as text, not escaped: its footnote has no `[^…]: …` line. */
const FOOTNOTE_MARK = /(?<!\\)\[\^([^\s\]\\]+)\]/g

type Directive = ContainerDirective | LeafDirective

function isDirective(node: Nodes): node is Directive {
  return node.type === 'containerDirective' || node.type === 'leafDirective'
}

function lineStartsOf(text: string): number[] {
  const starts = [0]
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '\n')
      starts.push(i + 1)
  }
  return starts
}

/**
 * `source` is the text the tree was read from, `original` the Markdown as it was written: they
 * differ only in the colons of legacy blocks, so a line in one is the same line in the other.
 */
export function findProblems(tree: Root, source: string, original: string, registry: LitexmlRegistry): MarkdownProblem[] {
  const problems: MarkdownProblem[] = []
  const lineStarts = lineStartsOf(source)
  const originalStarts = lineStartsOf(original)
  const at = (index: number) => {
    let line = 0
    while (line + 1 < lineStarts.length && lineStarts[line + 1] <= index)
      line++
    const column = index - lineStarts[line] + 1
    const lineEnd = (originalStarts[line + 1] ?? original.length + 1) - 1
    return {
      line: line + 1,
      column,
      index: Math.min(originalStarts[line] + column - 1, lineEnd),
    }
  }
  const report = (kind: MarkdownProblem['kind'], message: string, node: Nodes, name?: string) => {
    const index = node.position?.start.offset ?? 0
    problems.push({
      kind,
      message,
      ...(name
        ? { name }
        : {}),
      ...at(index),
    })
  }
  const known = (name: string) => Boolean(registry.getReader(name)) || INNER_TAGS.has(name)

  const visit = (node: Nodes, parents: string[]) => {
    if (node.type === 'paragraph') {
      const start = node.position?.start.offset
      const end = node.position?.end.offset
      const lines = start === undefined || end === undefined
        ? []
        : source.slice(start, end).split('\n')
      let offset = start ?? 0
      for (const line of lines) {
        if (STRAY_FENCE.test(line)) {
          const index = offset + line.indexOf(':')
          problems.push({
            kind: 'stray-fence',
            message: `"${line.trim()}" closes nothing here. When blocks are nested, give the outer one more colons than the inner one (::::steps around :::step).`,
            ...at(index),
          })
        }
        offset += line.length + 1
      }
    }

    if (node.type === 'text') {
      const start = node.position?.start.offset
      const end = node.position?.end.offset
      if (start !== undefined && end !== undefined) {
        for (const match of source.slice(start, end).matchAll(FOOTNOTE_MARK)) {
          problems.push({
            kind: 'missing-footnote',
            message: `${match[0]} has no footnote text. Add a line "${match[0]}: …" for it, or write \\${match[0]} if it is not a footnote.`,
            name: match[1],
            ...at(start + match.index),
          })
        }
      }
    }

    if (node.type === 'code' && node.lang === 'litexml') {
      const contentStart = source.indexOf('\n', node.position?.start.offset ?? 0) + 1
      for (const problem of checkXml(node.value, registry)) {
        problems.push({
          kind: 'litexml',
          message: problem.message,
          ...(problem.tag
            ? { name: problem.tag }
            : {}),
          ...at(contentStart + problem.index),
        })
      }
    }

    let name: string | undefined
    if (isDirective(node)) {
      name = node.name.toLowerCase()
      const legacyBanner = node.type === 'containerDirective' && LEGACY_BANNERS.has(name)
      if (!legacyBanner && !known(name)) {
        report('unknown-block', `"${node.name}" is not a block hakulex knows. Use a LiteXML tag name, such as steps, alert, banner, details, attachment or link-card.`, node, name)
      }
      else {
        if (node.type === 'containerDirective' && !closed(node, source))
          report('unclosed', `:::${node.name} is never closed. Add a line of as many colons after its content.`, node, name)
        const attrs = node.attributes ?? {}
        for (const required of REQUIRED_ATTRIBUTES[name] ?? []) {
          if (!attrs[required])
            report('missing-attribute', `${node.name} needs a ${required} attribute, such as ${prefix(node)}${node.name}{${required}="…"}.`, node, name)
        }
        const allowed = PARENT_TAGS[name]
        if (allowed && !allowed.includes(parents.at(-1) ?? ''))
          report('misplaced', `${node.name} only means something inside ${allowed[0]}. Put it in a :::${allowed[0]} block.`, node, name)
        if (TEXT_TAGS.has(name) && node.type === 'containerDirective' && !onlyCode(node))
          report('invalid-content', `:::${node.name} holds text: write it in the label (::${node.name}[…]) or in one code fence inside the block.`, node, name)
      }
    }

    if ('children' in node) {
      const inside = name
        ? [...parents, name]
        : parents
      for (const child of node.children as Nodes[])
        visit(child, inside)
    }
  }
  visit(tree, [])
  return problems.sort((a, b) => a.index - b.index)
}

function prefix(node: Directive): string {
  return node.type === 'containerDirective'
    ? ':::'
    : '::'
}

/** Whether a container's last line is a line of colons, as a closing fence is. */
function closed(node: ContainerDirective, source: string): boolean {
  const start = node.position?.start.offset
  const end = node.position?.end.offset
  if (start === undefined || end === undefined)
    return true
  const text = source.slice(start, end)
  const opening = /^:+/.exec(text)?.[0].length ?? 3
  const lastLine = text.slice(text.lastIndexOf('\n') + 1)
  const fence = /^\s*(:+)\s*$/.exec(lastLine)
  return text.includes('\n') && fence !== null && fence[1].length >= opening
}
