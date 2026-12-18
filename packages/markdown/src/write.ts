import type { XmlContent, XmlElement } from '@hakulex/litexml'
import type { BlockContent, Blockquote, Code, FootnoteDefinition, List, ListItem, PhrasingContent, Root, RootContent, Table, TableCell, TableRow, Text } from 'mdast'
import type { ContainerDirective, LeafDirective } from 'mdast-util-directive'
import type { Handle, Options } from 'mdast-util-to-markdown'
import { renderXml } from '@hakulex/litexml'
import { directiveToMarkdown } from 'mdast-util-directive'
import { gfmFootnoteToMarkdown } from 'mdast-util-gfm-footnote'
import { gfmStrikethroughToMarkdown } from 'mdast-util-gfm-strikethrough'
import { gfmTableToMarkdown } from 'mdast-util-gfm-table'
import { gfmTaskListItemToMarkdown } from 'mdast-util-gfm-task-list-item'
import { defaultHandlers, toMarkdown } from 'mdast-util-to-markdown'
import { TRAILING_ID } from './read'
import { GITHUB_ALERTS, INLINE_TAGS, TEXT_TAGS } from './vocabulary'

type Item = XmlContent

/** Text blocks that are code: always in a fence, never in a label. */
const CODE_TAGS = new Set([
  'codeblock',
  'mermaid',
  'file',
  'chart',
  'dynamic',
  'excalidraw',
])

/** How wide text looks in a fixed-width font: CJK and other wide characters take two columns. */
function displayWidth(value: string): number {
  let width = 0
  for (const ch of value) {
    width += /[\u1100-\u115F\u2E80-\uA4CF\uAC00-\uD7A3\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFF60\uFFE0-\uFFE6]/.test(ch) || ch.codePointAt(0)! > 0xFFFF
      ? 2
      : 1
  }
  return width
}
type Block = RootContent

function isElement(item: Item): item is XmlElement {
  return typeof item === 'object' && 'tag' in item
}

function textOf(item: Item): string | undefined {
  if (typeof item === 'string')
    return item
  if ('cdata' in item)
    return item.cdata
  return undefined
}

/** The text an element holds, when it holds nothing but text. */
function onlyText(el: XmlElement): string | undefined {
  const parts = (el.children ?? []).map(textOf)
  return parts.every(part => part !== undefined)
    ? parts.join('')
    : undefined
}

function isInline(item: Item): boolean {
  return !isElement(item) || INLINE_TAGS.has(item.tag) || item.tag === 'br'
}

/** A block Markdown has no form for: kept as LiteXML, which reads back exactly. */
function litexml(item: Item): Code {
  return {
    type: 'code',
    lang: 'litexml',
    value: renderXml([item], 0).trimEnd(),
  }
}

function text(value: string): Text {
  return { type: 'text', value }
}

/** `{#id}` after a heading's or paragraph's text. */
function withId(children: PhrasingContent[], id: string | undefined): PhrasingContent[] {
  return id
    ? [
        ...children,
        text(` {#${id}}`),
      ]
    : children
}

/** Whether the inline content ends with text that would read back as an id. */
function endsLikeId(items: Item[]): boolean {
  const last = items.at(-1)
  return typeof last === 'string' && TRAILING_ID.test(last)
}

function attrsOnly(el: XmlElement, allowed: string[]): boolean {
  return Object.keys(el.attrs ?? {}).every(name => allowed.includes(name))
}

/** A directive's attributes: LiteXML's, as they are. */
function directiveAttributes(el: XmlElement): Record<string, string> {
  return { ...el.attrs }
}

/** A footnote's name GitHub reads in `[^…]`, as hakulex's editor writes them. */
const FOOTNOTE_LABEL = /^[\p{L}\p{N}_-]+$/u

/** Text a footnote can hold as `[^1]: …`: paragraphs apart by one blank line, no space at a line's ends. */
function footnoteFits(text: string): boolean {
  return text.split('\n\n').every(part => part !== '' && part.split('\n').every(line => line !== '' && line.trim() === line))
}

/**
 * The footnote section written as GitHub's footnotes (`[^1]: …`), and the names it defines.
 * Markdown reads those footnotes into a section at the end of the document, so only a section
 * that is the document's last block, without an id, whose every footnote fits: anything else
 * stays `:::footnote-section`, so it reads back the same.
 */
function githubFootnotes(content: Item[]): Footnotes {
  const none: Footnotes = {
    section: undefined,
    refs: new Set(),
  }
  const last = content.filter(item => isElement(item) || (textOf(item) ?? '').trim() !== '').at(-1)
  if (!last || !isElement(last) || last.tag !== 'footnote-section' || Object.keys(last.attrs ?? {}).length > 0)
    return none
  const children = last.children ?? []
  const defs = children.filter(isElement)
  const names = defs.map(def => (def.attrs?.ref ?? '').toLowerCase())
  const fits = defs.length > 0
    && children.every(child => isElement(child) || (textOf(child) ?? '').trim() === '')
    && defs.every((def) => {
      const ref = def.attrs?.ref ?? ''
      const value = onlyText(def)
      return def.tag === 'def' && attrsOnly(def, ['ref']) && FOOTNOTE_LABEL.test(ref) && value !== undefined && footnoteFits(value)
    })
    && new Set(names).size === names.length
  return fits
    ? {
        section: last,
        refs: new Set(defs.map(def => def.attrs!.ref!)),
      }
    : none
}

interface Footnotes {
  section: XmlElement | undefined
  refs: Set<string>
}

class Writer {
  constructor(private footnotes: Footnotes = {
    section: undefined,
    refs: new Set(),
  }) {}

  blocks(items: Item[]): Block[] {
    return items.flatMap(item => this.block(item))
  }

  private block(item: Item): Block[] {
    if (!isElement(item)) {
      const value = textOf(item) ?? ''
      return value.trim() === ''
        ? []
        : [
            litexml(item),
          ]
    }
    const el = item
    const id = el.attrs?.id
    const children = el.children ?? []
    switch (el.tag) {
      case 'p':
        return [
          this.paragraph(el),
        ]
      case 'h1':
      case 'h2':
      case 'h3':
      case 'h4':
      case 'h5':
      case 'h6':
        if (!attrsOnly(el, ['id']) || children.length === 0 || endsLikeId(children) || !children.every(isInline)) {
          return [
            litexml(el),
          ]
        }
        return [
          {
            type: 'heading',
            depth: Number(el.tag[1]) as 1,
            children: withId(this.inlines(children), id),
          },
        ]
      case 'hr':
        return id
          ? [
              this.directive(el),
            ]
          : [
              { type: 'thematicBreak' },
            ]
      case 'blockquote':
        return [
          this.quote(el),
        ]
      case 'ul':
      case 'ol':
        return [
          this.list(el),
        ]
      case 'table':
        return [
          this.table(el),
        ]
      case 'codeblock': {
        const code = onlyText(el)
        if (code === undefined || !attrsOnly(el, ['id', 'lang'])) {
          return [
            litexml(el),
          ]
        }
        // A fence's language is what tells these apart from code.
        if (['mermaid', 'math', 'litexml'].includes(el.attrs?.lang ?? '')) {
          return [
            this.directive(el),
          ]
        }
        return [
          {
            type: 'code',
            lang: el.attrs?.lang ?? null,
            meta: id
              ? `{#${id}}`
              : null,
            value: code,
          },
        ]
      }
      case 'mermaid': {
        const code = onlyText(el)
        if (code === undefined || !attrsOnly(el, ['id'])) {
          return [
            litexml(el),
          ]
        }
        return [
          {
            type: 'code',
            lang: 'mermaid',
            meta: id
              ? `{#${id}}`
              : null,
            value: code,
          },
        ]
      }
      case 'math': {
        const code = onlyText(el)
        if (code === undefined || el.attrs?.display !== 'block' || !attrsOnly(el, ['id', 'display'])) {
          return [
            this.directive(el),
          ]
        }
        return [
          {
            type: 'code',
            lang: 'math',
            meta: id
              ? `{#${id}}`
              : null,
            value: code,
          },
        ]
      }
      case 'img':
        if (attrsOnly(el, ['src', 'alt', 'caption']) && el.attrs?.src) {
          return [
            {
              type: 'paragraph',
              children: [
                this.image(el),
              ],
            },
          ]
        }
        return [
          this.directive(el),
        ]
      case 'alert':
        return [
          this.alert(el),
        ]
      case 'chat':
        return [
          this.chat(el),
        ]
      case 'footnote-section':
        if (this.footnotes.section === el)
          return this.footnoteSection(el)
        return [
          this.directive(el),
        ]
      default:
        return [
          this.directive(el),
        ]
    }
  }

  private paragraph(el: XmlElement): Block {
    const children = el.children ?? []
    if (!attrsOnly(el, ['id']) || !children.every(isInline) || endsLikeId(children))
      return litexml(el)
    if (children.length === 0) {
      return {
        type: 'leafDirective',
        name: 'p',
        attributes: directiveAttributes(el),
        children: [],
      }
    }
    // Alone in a paragraph, images are read as blocks.
    if (children.every(child => isElement(child) && child.tag === 'img'))
      return litexml(el)
    return {
      type: 'paragraph',
      children: withId(this.inlines(children), el.attrs?.id),
    }
  }

  /**
   * A quote holds a line of text: `> …`. A rich quote, with an attribution or the flag that marks
   * one, is `:::blockquote{…}`. Text that reads back as an alert's marker can't open a plain quote.
   */
  private quote(el: XmlElement): Block {
    const children = el.children ?? []
    if (Object.keys(el.attrs ?? {}).length > 0)
      return this.directive(el)
    const first = children[0]
    if (!children.every(isInline) || (typeof first === 'string' && /^\s*\[!/.test(first)))
      return litexml(el)
    return {
      type: 'blockquote',
      children: children.length > 0
        ? [
            {
              type: 'paragraph',
              children: this.inlines(children),
            },
          ]
        : [],
    }
  }

  private alert(el: XmlElement): Block {
    const type = el.attrs?.type
    if (!type || !attrsOnly(el, ['type']) || !GITHUB_ALERTS.has(type))
      return this.directive(el)
    const marker = `[!${type.toUpperCase()}]`
    const body = this.blocks(el.children ?? []) as BlockContent[]
    const [first, ...rest] = body
    // The marker goes on the first line of the first paragraph, as GitHub writes it.
    const quote: Blockquote = first?.type === 'paragraph'
      ? {
          type: 'blockquote',
          children: [
            {
              type: 'paragraph',
              children: [
                { type: 'html', value: `${marker}\n` },
                ...first.children,
              ],
            },
            ...rest,
          ],
        }
      : {
          type: 'blockquote',
          children: [
            {
              type: 'paragraph',
              children: [
                { type: 'html', value: marker },
              ],
            },
            ...body,
          ],
        }
    return quote
  }

  /**
   * The editor keeps a nested list in an item of its own after the item it belongs to; in
   * Markdown it goes inside that item.
   */
  private list(el: XmlElement): Block {
    const items = (el.children ?? []).filter(isElement)
    const ordered = el.tag === 'ol'
    const check = el.attrs?.type === 'check'
    const fits = (el.children ?? []).every(child => isElement(child) || (textOf(child) ?? '').trim() === '')
      && attrsOnly(el, ['type'])
      && (ordered || !el.attrs?.type || check)
      && items.every(item => item.tag === 'li' && attrsOnly(item, check
        ? ['checked']
        : []))
    if (!fits || items.length === 0)
      return litexml(el)
    const listItems: ListItem[] = []
    for (const item of items) {
      const children = item.children ?? []
      const nested = children.length === 1 && isElement(children[0]) && ['ul', 'ol'].includes(children[0].tag)
        ? children[0]
        : undefined
      const previous = listItems.at(-1)
      if (nested && previous) {
        previous.children.push(this.list(nested) as List)
        continue
      }
      if (!children.every(isInline))
        return litexml(el)
      listItems.push({
        type: 'listItem',
        spread: false,
        checked: check
          ? item.attrs?.checked === 'true'
          : null,
        children: children.length > 0
          ? [
              {
                type: 'paragraph',
                children: this.inlines(children),
              },
            ]
          : [],
      })
    }
    return {
      type: 'list',
      ordered,
      spread: false,
      children: listItems,
    }
  }

  /** A GFM table when every cell is one line of text and only the first row is a header. */
  private table(el: XmlElement): Block {
    const rows = (el.children ?? []).filter(isElement)
    if (rows.length === 0 || Object.keys(el.attrs ?? {}).length > 0 || rows.some(row => row.tag !== 'tr'))
      return litexml(el)
    const tableRows: TableRow[] = []
    for (const [index, row] of rows.entries()) {
      const cells: TableCell[] = []
      for (const cell of (row.children ?? []).filter(isElement)) {
        const header = cell.tag === 'th'
        const paragraphs = (cell.children ?? []).filter(isElement)
        const paragraph = paragraphs[0]
        const content = paragraph?.children ?? []
        if (header !== (index === 0) || paragraphs.length > 1 || (paragraph && (paragraph.tag !== 'p' || Object.keys(paragraph.attrs ?? {}).length > 0))
          || Object.keys(cell.attrs ?? {}).length > 0 || !content.every(isInline)
          || content.some(child => isElement(child) && child.tag === 'br')) {
          return litexml(el)
        }
        cells.push({
          type: 'tableCell',
          children: this.inlines(content),
        })
      }
      tableRows.push({ type: 'tableRow', children: cells })
    }
    const width = tableRows[0].children.length
    if (width === 0 || tableRows.some(row => row.children.length !== width))
      return litexml(el)
    const table: Table = { type: 'table', children: tableRows }
    return table
  }

  /** `[^1]: text`, one for each footnote; a blank line in the text starts another paragraph. */
  private footnoteSection(el: XmlElement): Block[] {
    return (el.children ?? []).filter(isElement).map((def): FootnoteDefinition => {
      const ref = def.attrs?.ref ?? ''
      return {
        type: 'footnoteDefinition',
        identifier: ref.toLowerCase(),
        label: ref,
        children: (onlyText(def) ?? '').split('\n\n').map(part => ({
          type: 'paragraph',
          children: [
            text(part),
          ],
        })),
      }
    })
  }

  /** Participants and messages go directly in the chat; LiteXML groups them. */
  private chat(el: XmlElement): Block {
    const groups = (el.children ?? []).filter(isElement)
    if (!groups.every(group => ['participants', 'messages'].includes(group.tag) && Object.keys(group.attrs ?? {}).length === 0))
      return litexml(el)
    const children = groups.flatMap(group => (group.children ?? []).filter(isElement))
    return {
      type: 'containerDirective',
      name: 'chat',
      attributes: directiveAttributes(el),
      children: this.blocks(children) as BlockContent[],
    }
  }

  /** Any other block: `::name{…}` with nothing or one line of text, `:::name{…}` around more. */
  private directive(el: XmlElement): Block {
    const children = el.children ?? []
    const attributes = directiveAttributes(el)
    if (children.length === 0) {
      return {
        type: 'leafDirective',
        name: el.tag,
        attributes,
        children: [],
      }
    }
    const value = onlyText(el)
    if (value !== undefined) {
      if (!TEXT_TAGS.has(el.tag))
        return litexml(el)
      const code = CODE_TAGS.has(el.tag) || (el.tag === 'math' && el.attrs?.display === 'block')
      const oneLine = !code && !value.includes('\n') && value.trim() === value && value !== ''
      if (oneLine && !children.some(child => typeof child === 'object')) {
        return {
          type: 'leafDirective',
          name: el.tag,
          attributes,
          children: [
            text(value),
          ],
        }
      }
      const lang = el.tag === 'file'
        ? el.attrs?.lang || null
        : null
      const directive: ContainerDirective = {
        type: 'containerDirective',
        name: el.tag,
        attributes,
        children: [
          {
            type: 'code',
            lang,
            meta: null,
            value,
          },
        ],
      }
      return directive
    }
    if (TEXT_TAGS.has(el.tag))
      return litexml(el)
    if (children.every(isInline) && children.some(child => typeof child === 'string' || (isElement(child) && child.tag !== 'img'))) {
      const leaf: LeafDirective = {
        type: 'leafDirective',
        name: el.tag,
        attributes,
        children: this.inlines(children),
      }
      return leaf
    }
    return {
      type: 'containerDirective',
      name: el.tag,
      attributes,
      children: this.blocks(children) as BlockContent[],
    }
  }

  private image(el: XmlElement): PhrasingContent {
    return {
      type: 'image',
      url: el.attrs?.src ?? '',
      alt: el.attrs?.alt ?? '',
      title: el.attrs?.caption ?? null,
    }
  }

  inlines(items: Item[]): PhrasingContent[] {
    return items.flatMap(item => this.inline(item))
  }

  private inline(item: Item): PhrasingContent[] {
    if (!isElement(item)) {
      const value = textOf(item) ?? ''
      return value
        ? [
            text(value),
          ]
        : []
    }
    const el = item
    const children = el.children ?? []
    const plain = Object.keys(el.attrs ?? {}).length === 0
    switch (el.tag) {
      case 'b':
        if (plain) {
          return [
            {
              type: 'strong',
              children: this.inlines(children),
            },
          ]
        }
        break
      case 'i':
        if (plain) {
          return [
            {
              type: 'emphasis',
              children: this.inlines(children),
            },
          ]
        }
        break
      case 's':
        if (plain) {
          return [
            {
              type: 'delete',
              children: this.inlines(children),
            },
          ]
        }
        break
      case 'code': {
        const value = onlyText(el)
        if (plain && value) {
          return [
            { type: 'inlineCode', value },
          ]
        }
        break
      }
      case 'br':
        return [
          { type: 'break' },
        ]
      case 'a':
        if (attrsOnly(el, ['href', 'title'])) {
          return [
            {
              type: 'link',
              url: el.attrs?.href ?? '',
              title: el.attrs?.title ?? null,
              children: this.inlines(children),
            },
          ]
        }
        break
      case 'img':
        if (attrsOnly(el, ['src', 'alt', 'caption']) && el.attrs?.src) {
          return [
            this.image(el),
          ]
        }
        break
      case 'footnote': {
        const ref = el.attrs?.ref ?? ''
        if (attrsOnly(el, ['ref']) && children.length === 0 && this.footnotes.refs.has(ref)) {
          return [
            {
              type: 'footnoteReference',
              identifier: ref.toLowerCase(),
              label: ref,
            },
          ]
        }
        break
      }
    }
    return [
      {
        type: 'textDirective',
        name: el.tag,
        attributes: directiveAttributes(el),
        children: this.inlines(children),
      },
    ]
  }
}

/**
 * A colon only keeps its backslash where it would start an inline tag: a known name followed by
 * a label or attributes (`\\:mention[`). Everywhere else (`10:30`, `doc:doc_001`) it is plain.
 */
function unescapeColons(value: string): string {
  return value.replaceAll(/\\:(?:([a-z][\w-]*)(?=[[{]))?/gi, (match, name?: string) =>
    name && INLINE_TAGS.has(name.toLowerCase())
      ? match
      : match.slice(1))
}

/** Text is escaped as in a paragraph wherever it goes, directive labels included. */
const writeText: Handle = (node: Text, _parent, state, info) => {
  const exit = state.stack.includes('phrasing')
    ? undefined
    : state.enter('phrasing')
  const value = state.safe(node.value, info)
  exit?.()
  return unescapeColons(value)
}

const writeLink: Handle = (node, parent, state, info) => unescapeColons(defaultHandlers.link(node, parent, state, info))
const writeImage: Handle = (node, parent, state, info) => unescapeColons(defaultHandlers.image(node, parent, state, info))

const OPTIONS: Options = {
  bullet: '-',
  emphasis: '*',
  strong: '*',
  rule: '-',
  fence: '`',
  fences: true,
  listItemIndent: 'one',
  extensions: [
    directiveToMarkdown(),
    gfmTableToMarkdown({ stringLength: displayWidth }),
    gfmStrikethroughToMarkdown(),
    gfmTaskListItemToMarkdown(),
    gfmFootnoteToMarkdown(),
  ],
  handlers: { text: writeText, link: writeLink, image: writeImage },
  // Lines of a block such as a poll's options or a chat's messages stay together.
  join: [
    (left, right) => left.type === 'leafDirective' && right.type === 'leafDirective'
      ? 0
      : undefined,
    // So do footnotes, as GitHub lists them.
    (left, right) => left.type === 'footnoteDefinition' && right.type === 'footnoteDefinition'
      ? 0
      : undefined,
  ],
}

/** LiteXML elements as Markdown. */
export function fromLitexml(content: XmlContent[]): string {
  const root: Root = {
    type: 'root',
    children: new Writer(githubFootnotes(content)).blocks(content),
  }
  return toMarkdown(root, OPTIONS)
}
