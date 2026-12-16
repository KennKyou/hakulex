import type { VNode } from 'vue'
import { h } from 'vue'
import { normalizeLanguage } from '../code/languages'
import { MATERIAL_ICONS } from './material-icons'

/*
 * File icons: Material Icon Theme's, by a file's language when it has one,
 * else by its extension. Only the icons these maps name are kept, in material-icons.ts, which
 * scripts/build-file-icons.mjs writes; run it after changing a map.
 */

// By extension. A name without a dot is its own extension: Dockerfile.
const EXTENSION_ICONS: Record<string, string> = {
  ts: 'typescript',
  tsx: 'react-ts',
  mts: 'typescript',
  cts: 'typescript',
  js: 'javascript',
  jsx: 'react',
  mjs: 'javascript',
  cjs: 'javascript',
  py: 'python',
  rs: 'rust',
  go: 'go',
  java: 'java',
  html: 'html',
  htm: 'html',
  css: 'css',
  scss: 'sass',
  sass: 'sass',
  less: 'sass',
  json: 'json',
  jsonc: 'json',
  json5: 'json',
  md: 'markdown',
  mdx: 'markdown',
  sh: 'console',
  bash: 'console',
  zsh: 'console',
  yml: 'yaml',
  yaml: 'yaml',
  sql: 'database',
  c: 'c',
  h: 'c',
  cpp: 'cpp',
  cc: 'cpp',
  cxx: 'cpp',
  hpp: 'cpp',
  cs: 'csharp',
  swift: 'swift',
  kt: 'kotlin',
  kts: 'kotlin',
  rb: 'ruby',
  php: 'php',
  vue: 'vue',
  svelte: 'svelte',
  toml: 'toml',
  xml: 'xml',
  graphql: 'graphql',
  gql: 'graphql',
  dockerfile: 'docker',
  lua: 'lua',
  zig: 'zig',
  diff: 'diff',
  patch: 'diff',
}

// By the ids our language list uses.
const LANGUAGE_ICONS: Record<string, string> = {
  ts: 'typescript',
  js: 'javascript',
  tsx: 'react-ts',
  jsx: 'react',
  vue: 'vue',
  html: 'html',
  css: 'css',
  scss: 'sass',
  json: 'json',
  bash: 'console',
  python: 'python',
  go: 'go',
  rust: 'rust',
  java: 'java',
  kotlin: 'kotlin',
  swift: 'swift',
  c: 'c',
  cpp: 'cpp',
  csharp: 'csharp',
  php: 'php',
  ruby: 'ruby',
  sql: 'database',
  yaml: 'yaml',
  toml: 'toml',
  markdown: 'markdown',
  diff: 'diff',
  dockerfile: 'docker',
}

// Attachments (the file block) by extension: documents, media and archives, before the code
// files above.
const FORMAT_ICONS: Record<string, string> = {
  'pdf': 'pdf',
  'doc': 'word',
  'docx': 'word',
  'odt': 'word',
  'rtf': 'word',
  'pages': 'word',
  'xls': 'table',
  'xlsx': 'table',
  'ods': 'table',
  'csv': 'table',
  'tsv': 'table',
  'numbers': 'table',
  'ppt': 'powerpoint',
  'pptx': 'powerpoint',
  'odp': 'powerpoint',
  'key': 'powerpoint',
  'zip': 'zip',
  'rar': 'zip',
  '7z': 'zip',
  'tar': 'zip',
  'gz': 'zip',
  'tgz': 'zip',
  'bz2': 'zip',
  'xz': 'zip',
  'png': 'image',
  'jpg': 'image',
  'jpeg': 'image',
  'gif': 'image',
  'webp': 'image',
  'avif': 'image',
  'bmp': 'image',
  'heic': 'image',
  'tif': 'image',
  'tiff': 'image',
  'ico': 'image',
  'svg': 'svg',
  'mp4': 'video',
  'mov': 'video',
  'webm': 'video',
  'mkv': 'video',
  'avi': 'video',
  'm4v': 'video',
  'mp3': 'audio',
  'wav': 'audio',
  'flac': 'audio',
  'aac': 'audio',
  'ogg': 'audio',
  'm4a': 'audio',
  'opus': 'audio',
  'ttf': 'font',
  'otf': 'font',
  'woff': 'font',
  'woff2': 'font',
  'epub': 'epub',
  'srt': 'subtitles',
  'vtt': 'subtitles',
  'eml': 'email',
  'iso': 'disc',
  'dmg': 'disc',
  'exe': 'exe',
  'msi': 'exe',
  'apk': 'android',
  'db': 'database',
  'sqlite': 'database',
  'pem': 'certificate',
  'crt': 'certificate',
  'stl': '3d',
  'obj': '3d',
  'glb': '3d',
  'gltf': '3d',
  'fbx': '3d',
  'fig': 'figma',
  'sketch': 'sketch',
  'log': 'log',
}

// Attachments with no known extension, by the first half of their MIME type.
const MIME_ICONS: Record<string, string> = {
  image: 'image',
  video: 'video',
  audio: 'audio',
  font: 'font',
}

/**
 * The icon for an attachment, by its extension (stored, else from its name) and else its MIME
 * type: a document's, a medium's, an archive's or a code file's. Undefined when none fits, and
 * the file block keeps its plain outline.
 */
export function attachmentIconName(file: { name: string, ext?: string, mimeType?: string }): string | undefined {
  const dot = file.name.lastIndexOf('.')
  const fromName = dot > 0
    ? file.name.slice(dot + 1).toLowerCase()
    : undefined
  const fromType = file.mimeType?.split('/')[1]?.toLowerCase()
  for (const ext of [
    file.ext?.toLowerCase(),
    fromName,
    fromType,
  ]) {
    if (!ext)
      continue
    const icon = FORMAT_ICONS[ext] ?? EXTENSION_ICONS[ext]
    if (icon)
      return icon
  }
  const kind = file.mimeType?.split('/')[0]?.toLowerCase()
  return kind
    ? MIME_ICONS[kind]
    : undefined
}

/** An attachment's icon, in its own colors, or undefined when none fits (see attachmentIconName). */
export function attachmentIcon(file: { name: string, ext?: string, mimeType?: string }): VNode | undefined {
  const name = attachmentIconName(file)
  const icon = name
    ? MATERIAL_ICONS[name]
    : undefined
  if (!icon)
    return undefined
  return h('svg', {
    'class': 'hlx-file-icon hlx-file-icon--format',
    'data-icon': name,
    'viewBox': `${icon.left} ${icon.top} ${icon.width} ${icon.height}`,
    'aria-hidden': 'true',
    'focusable': 'false',
    'innerHTML': icon.body,
  })
}

/** The icon for a file: its language's, else its extension's, else a plain file. */
export function fileIconName(filename: string, language?: string): string {
  if (language) {
    const byLanguage = LANGUAGE_ICONS[normalizeLanguage(language).id]
    if (byLanguage)
      return byLanguage
  }
  const extension = filename.split('.').pop()?.toLowerCase() ?? ''
  return EXTENSION_ICONS[extension] ?? 'file'
}

/** A file's icon, in its own colors; it says nothing to screen readers. */
export function fileIcon(filename: string, language?: string): VNode {
  const name = fileIconName(filename, language)
  // The set's plain file is called a document.
  const icon = MATERIAL_ICONS[name] ?? MATERIAL_ICONS.document
  return h('svg', {
    // Not hlx-file-icon: that is the file block's, which outlines its icons in the text's color.
    'class': 'hlx-code-file-icon',
    'data-icon': name,
    // Some icons are drawn away from the origin, and say where.
    'viewBox': `${icon.left} ${icon.top} ${icon.width} ${icon.height}`,
    'width': 14,
    'height': 14,
    'aria-hidden': 'true',
    'focusable': 'false',
    'innerHTML': icon.body,
  })
}
