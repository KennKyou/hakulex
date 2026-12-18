import type { BlockContent, Code, Definition, DefinitionContent, FootnoteDefinition, Heading, List, ListItem, Nodes, Paragraph, PhrasingContent, Root, RootContent, Table } from 'mdast'
import type { ContainerDirective, LeafDirective, TextDirective } from 'mdast-util-directive'
import { GITHUB_ALERTS, INLINE_TAGS, LEGACY_BANNERS, mentionPlatform, TEXT_TAGS } from './vocabulary'

/**
 * Markdown's syntax tree as LiteXML text, which `@hakulex/litexml` then reads into a document.
 * The tree is read leniently, like LiteXML: what has no meaning is kept as text or left out, and
 * `checkMarkdown` is what reports it.
 */
export function toLitexml(tree: Root, source: string): string {
  const reader = new Reader(tree, source)
  return `<doc>${reader.blocks(tree.children)}${reader.footnotes()}</doc>`
}

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
}

function escape(text: string): string {
  return text.replaceAll(/["&<>]/g, ch => ESCAPES[ch])
}

function element(tag: string, attrs: Record<string, string | null | undefined>, inner?: string): string {
  const written = Object.entries(attrs)
    .filter((entry): entry is [string, string] => typeof entry[1] === 'string')
    .map(([name, value]) => ` ${name}="${escape(value)}"`)
    .join('')
  return inner === undefined
    ? `<${tag}${written} />`
    : `<${tag}${written}>${inner}</${tag}>`
}

/** `{#blk_1}` at the end of a heading or paragraph: the block's id. */
export const TRAILING_ID = /[ \t]*\{#([\w:.-]+)\}[ \t]*$/

/** `{#blk_1}` in a code fence's info, after the language. */
const META_ID = /\{#([\w:.-]+)\}/

const ALERT_MARKER = /^\[!(\w+)\][ \t]*(?:\n|$)/

/** The text of a node, as a reader would see it. */
export function plainText(node: Nodes): string {
  if ('value' in node && typeof node.value === 'string')
    return node.value
  if (node.type === 'break')
    return '\n'
  if ('children' in node)
    return (node.children as Nodes[]).map(plainText).join('')
  return ''
}

/** A directive's attributes, with `#id` as `id` and nothing for an empty value. */
function directiveAttrs(node: ContainerDirective | LeafDirective | TextDirective): Record<string, string | undefined> {
  const attrs: Record<string, string | undefined> = {}
  for (const [name, value] of Object.entries(node.attributes ?? {})) {
    if (typeof value === 'string')
      attrs[name] = value
  }
  return attrs
}

/** The single code fence a text block holds, if that is all it holds. */
export function onlyCode(node: ContainerDirective): Code | undefined {
  const [first, ...rest] = node.children
  return first?.type === 'code' && rest.length === 0
    ? first
    : undefined
}

/** A paragraph that is only images, and the whitespace between them: a block image, or a gallery's images. */
function onlyImages(paragraph: Paragraph): boolean {
  return paragraph.children.some(child => child.type === 'image')
    && paragraph.children.every(child => child.type === 'image' || (child.type === 'text' && child.value.trim() === ''))
}

/** A footnote's text: Hakulex keeps it as plain text, its paragraphs apart by a blank line. */
function footnoteText(node: FootnoteDefinition): string {
  return node.children.map(plainText).join('\n\n')
}

class Reader {
  private definitions = new Map<string, Definition>()
  private footnoteDefinitions: FootnoteDefinition[] = []

  constructor(tree: Root, private source: string) {
    const visit = (node: Nodes) => {
      if (node.type === 'definition')
        this.definitions.set(node.identifier, node)
      if (node.type === 'footnoteDefinition' && !this.footnoteDefinitions.some(known => known.identifier === node.identifier))
        this.footnoteDefinitions.push(node)
      if ('children' in node)
        (node.children as Nodes[]).forEach(visit)
    }
    visit(tree)
  }

  /**
   * GitHub's footnotes (`[^1]: …`), wherever they were written, as one section at the end of the
   * document, where GitHub shows them too.
   */
  footnotes(): string {
    if (this.footnoteDefinitions.length === 0)
      return ''
    return element('footnote-section', {}, this.footnoteDefinitions
      .map(node => element('def', { ref: node.label ?? node.identifier }, escape(footnoteText(node))))
      .join(''))
  }

  private sourceOf(node: Nodes): string {
    const start = node.position?.start.offset
    const end = node.position?.end.offset
    return start === undefined || end === undefined
      ? plainText(node)
      : this.source.slice(start, end)
  }

  blocks(nodes: (RootContent | BlockContent | DefinitionContent)[]): string {
    return nodes.map(node => this.block(node)).join('')
  }

  private block(node: RootContent): string {
    switch (node.type) {
      case 'paragraph':
        return this.paragraph(node)
      case 'heading':
        return this.heading(node)
      case 'thematicBreak':
        return element('hr', {})
      case 'blockquote':
        return this.blockquote(node.children)
      case 'list':
        return this.list(node)
      case 'code':
        return this.code(node)
      case 'table':
        return this.table(node)
      case 'containerDirective':
      case 'leafDirective':
        return this.directive(node)
      case 'html':
        return element('p', {}, escape(node.value))
      case 'definition':
      case 'footnoteDefinition':
        return ''
      default:
        return 'children' in node
          ? this.blocks(node.children as RootContent[])
          : ''
    }
  }

  private paragraph(node: Paragraph): string {
    if (onlyImages(node)) {
      return node.children.map(child => child.type === 'image'
        ? this.inline(child)
        : '').join('')
    }
    const { children, id } = this.trailingId(node.children)
    return element('p', { id }, this.inlines(children))
  }

  private heading(node: Heading): string {
    const { children, id } = this.trailingId(node.children)
    return element(`h${node.depth}`, { id }, this.inlines(children))
  }

  /** The children without a `{#id}` at their end, and that id. */
  private trailingId(children: PhrasingContent[]): { children: PhrasingContent[], id?: string } {
    const last = children.at(-1)
    if (last?.type !== 'text')
      return { children }
    const match = TRAILING_ID.exec(last.value)
    if (!match)
      return { children }
    const rest = last.value.slice(0, match.index)
    return {
      children: rest
        ? [
            ...children.slice(0, -1),
            { ...last, value: rest },
          ]
        : children.slice(0, -1),
      id: match[1],
    }
  }

  /** A quote holds text, not blocks: its paragraphs become lines. */
  private quoteContent(children: (BlockContent | DefinitionContent)[]): string {
    return children
      .filter(child => child.type !== 'definition' && child.type !== 'footnoteDefinition')
      .map(child => child.type === 'paragraph'
        ? this.inlines(child.children)
        : escape(plainText(child)))
      .join('<br />')
  }

  private blockquote(children: (BlockContent | DefinitionContent)[]): string {
    const [first] = children
    const lead = first?.type === 'paragraph' && first.children[0]?.type === 'text'
      ? ALERT_MARKER.exec(first.children[0].value)
      : null
    const type = lead?.[1].toLowerCase()
    if (!lead || !type || !GITHUB_ALERTS.has(type))
      return element('blockquote', {}, this.quoteContent(children))
    const head = first as Paragraph
    const text = head.children[0] as PhrasingContent & { value: string }
    const rest = text.value.slice(lead[0].length)
    const firstChildren = rest
      ? [
          { ...text, value: rest },
          ...head.children.slice(1),
        ]
      : head.children.slice(1)
    const body = firstChildren.length > 0
      ? [
          { ...head, children: firstChildren },
          ...children.slice(1),
        ]
      : children.slice(1)
    return element('alert', { type }, this.blocks(body))
  }

  private list(node: List): string {
    const check = node.children.some(item => typeof item.checked === 'boolean')
    const tag = node.ordered ? 'ol' : 'ul'
    const attrs = {
      type: check && !node.ordered
        ? 'check'
        : undefined,
      start: node.ordered && node.start != null && node.start !== 1
        ? String(node.start)
        : undefined,
    }
    return element(tag, attrs, node.children.map(item => this.listItem(item)).join(''))
  }

  /** Nested lists follow their item, each in an item of its own, as the editor keeps them. */
  private listItem(item: ListItem): string {
    const lists = item.children.filter((child): child is List => child.type === 'list')
    const content = item.children.filter(child => child.type !== 'list')
    const checked = typeof item.checked === 'boolean'
      ? String(item.checked)
      : undefined
    return element('li', { checked }, this.quoteContent(content))
      + lists.map(list => element('li', {}, this.list(list))).join('')
  }

  private code(node: Code): string {
    const id = node.meta
      ? META_ID.exec(node.meta)?.[1]
      : undefined
    if (node.lang === 'litexml')
      return node.value
    if (node.lang === 'mermaid')
      return element('mermaid', { id }, escape(node.value))
    if (node.lang === 'math')
      return element('math', { id, display: 'block' }, escape(node.value))
    return element('codeblock', { id, lang: node.lang ?? undefined }, escape(node.value))
  }

  private table(node: Table): string {
    return element('table', {}, node.children.map((row, index) => element('tr', {}, row.children
      .map(cell => element(index === 0
        ? 'th'
        : 'td', {}, element('p', {}, this.inlines(cell.children))))
      .join(''))).join(''))
  }

  private directive(node: ContainerDirective | LeafDirective): string {
    const name = node.name.toLowerCase()
    const attrs = directiveAttrs(node)
    if (node.type === 'containerDirective' && LEGACY_BANNERS.has(name))
      return element('banner', { ...attrs, type: name }, this.blocks(node.children))
    if (TEXT_TAGS.has(name)) {
      const text = node.type === 'leafDirective'
        ? plainText(node)
        : onlyCode(node)?.value ?? node.children.map(plainText).join('\n')
      return element(name, attrs, escape(text))
    }
    if (name === 'chat' && node.type === 'containerDirective')
      return this.chat(node, attrs)
    if (node.type === 'leafDirective') {
      return node.children.length > 0
        ? element(name, attrs, this.inlines(node.children))
        : element(name, attrs)
    }
    return element(name, attrs, this.blocks(node.children))
  }

  /** In Markdown a chat lists its participants and messages directly; LiteXML groups them. */
  private chat(node: ContainerDirective, attrs: Record<string, string | undefined>): string {
    const named = (wanted: string) => node.children.filter((child): child is ContainerDirective | LeafDirective =>
      (child.type === 'leafDirective' || child.type === 'containerDirective') && child.name.toLowerCase() === wanted)
    const grouped = node.children.some(child => (child.type === 'containerDirective') && ['participants', 'messages'].includes(child.name.toLowerCase()))
    if (grouped)
      return element('chat', attrs, this.blocks(node.children))
    return element('chat', attrs, element('participants', {}, named('participant').map(child => this.directive(child)).join(''))
      + element('messages', {}, named('message').map(child => this.directive(child)).join('')))
  }

  inlines(nodes: PhrasingContent[]): string {
    return nodes.map(node => this.inline(node)).join('')
  }

  private inline(node: PhrasingContent): string {
    switch (node.type) {
      case 'text':
        return escape(node.value)
      case 'strong':
        return element('b', {}, this.inlines(node.children))
      case 'emphasis':
        return element('i', {}, this.inlines(node.children))
      case 'delete':
        return element('s', {}, this.inlines(node.children))
      case 'inlineCode':
        return element('code', {}, escape(node.value))
      case 'break':
        return element('br', {})
      case 'link':
        return element('a', { href: node.url, title: node.title ?? undefined }, this.inlines(node.children))
      case 'image':
        return element('img', { src: node.url, alt: node.alt || undefined, caption: node.title ?? undefined })
      case 'linkReference': {
        const definition = this.definitions.get(node.identifier)
        return definition
          ? element('a', { href: definition.url, title: definition.title ?? undefined }, this.inlines(node.children))
          : escape(this.sourceOf(node))
      }
      case 'imageReference': {
        const definition = this.definitions.get(node.identifier)
        return definition
          ? element('img', { src: definition.url, alt: node.alt || undefined, caption: definition.title ?? undefined })
          : escape(this.sourceOf(node))
      }
      case 'textDirective': {
        const name = node.name.toLowerCase()
        // `a:b` in prose is read as a directive named b: without a label or attributes it is text.
        const bare = /^:[\w-]+$/.test(this.sourceOf(node))
        if (!INLINE_TAGS.has(name) || bare)
          return escape(this.sourceOf(node))
        const attrs = directiveAttrs(node)
        if (name === 'img')
          return element('img', attrs)
        if (name === 'math')
          return element('math', attrs, escape(plainText(node)))
        if (name === 'mention' && attrs.platform)
          attrs.platform = mentionPlatform(attrs.platform)
        return element(name, attrs, this.inlines(node.children))
      }
      case 'footnoteReference':
        return element('footnote', { ref: node.label ?? node.identifier })
      case 'html':
        return escape(node.value)
      default:
        return escape(this.sourceOf(node))
    }
  }
}
