/**
 * What a directive's name means. A directive is written with a LiteXML tag's name and attributes,
 * so most of the vocabulary is LiteXML's own; these lists say how each kind is written in Markdown.
 */

/** Inline tags: written `:name[…]{…}`. Any other name in a text directive is ordinary text. */
export const INLINE_TAGS = new Set([
  'a',
  'b',
  'code',
  'comment',
  'footnote',
  'i',
  'img',
  'mark',
  'math',
  'mention',
  'ruby',
  's',
  'spoiler',
  'sub',
  'sup',
  'tag',
  'u',
])

/**
 * Tags that hold text rather than other content: one line goes in the label
 * (`::option[有幫助]{#yes}`), more than one in a code fence inside the block.
 */
export const TEXT_TAGS = new Set([
  'chart',
  'codeblock',
  'def',
  'dynamic',
  'excalidraw',
  'file',
  'math',
  'mermaid',
  'message',
  'option',
  'question',
])

/** Tags LiteXML reads inside another tag only, and the tags they belong in. */
export const PARENT_TAGS: Record<string, string[]> = {
  cell: ['grid'],
  def: ['footnote-section'],
  file: ['code-snippet'],
  message: ['chat', 'messages'],
  messages: ['chat'],
  option: ['poll'],
  participant: ['chat', 'participants'],
  participants: ['chat'],
  question: ['poll'],
  step: ['steps'],
}

/** Attributes a block can't do without. */
export const REQUIRED_ATTRIBUTES: Record<string, string[]> = {
  'attachment': ['src'],
  'embed': ['url'],
  'img': ['src'],
  'link-card': ['url'],
  'mention': ['platform', 'handle'],
  'message': ['participant'],
  'participant': ['id'],
  'video': ['src'],
}

/**
 * Tags LiteXML knows besides those with a reader in the registry: what a reader takes care of
 * inside its own element, and text formats.
 */
export const INNER_TAGS = new Set([
  ...Object.keys(PARENT_TAGS),
  'br',
  'node',
  'b',
  'i',
  's',
  'u',
  'code',
  'sub',
  'sup',
  'mark',
])

/** The alert types GitHub writes as `> [!TYPE]`. */
export const GITHUB_ALERTS = new Set([
  'note',
  'tip',
  'important',
  'warning',
  'caution',
])

/**
 * Container names that were callout types in the Markdown hakulex wrote before this package
 * (`::: warning`): read as a banner of that type.
 */
export const LEGACY_BANNERS = new Set([
  'note',
  'tip',
  'important',
  'warning',
  'caution',
  'info',
  'success',
  'warn',
  'error',
  'danger',
])

/**
 * Mentions store a platform's code (`GH`), as the editor's mention menu and the renderer know
 * them. People write the name (`github`), so reading takes either, in any case.
 */
const MENTION_PLATFORM_NAMES: Record<string, string[]> = {
  BL: ['bilibili'],
  DC: ['discord'],
  GH: ['github'],
  IG: ['instagram'],
  RD: ['reddit'],
  TG: ['telegram'],
  TH: ['threads'],
  TW: ['x', 'twitter'],
  YT: ['youtube'],
}

/** The code for a platform written as its code or name; a platform hakulex has no name for, as written. */
export function mentionPlatform(written: string): string {
  const lower = written.trim().toLowerCase()
  for (const [code, names] of Object.entries(MENTION_PLATFORM_NAMES)) {
    if (code.toLowerCase() === lower || names.includes(lower))
      return code
  }
  return written
}
