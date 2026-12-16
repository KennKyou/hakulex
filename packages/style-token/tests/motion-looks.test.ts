import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/*
 * Menus, panels, dialogs, folds and small controls ease in. Every transition and animation
 * that comes with them sits in a `prefers-reduced-motion: no-preference` block, so readers who
 * ask for less motion get each change at once, and only opacity, `scale`, sizes and colors move:
 * never `transform`, which Floating UI and the dialogs use to place them.
 */

const read = (path: string) => readFileSync(`${process.cwd()}/${path}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

/** The `no-preference` blocks of a stylesheet, joined, and the stylesheet without them. */
function split(css: string) {
  const blocks: string[] = []
  for (const match of css.matchAll(/@media \(prefers-reduced-motion: no-preference\)\s*\{/g)) {
    let depth = 0
    for (let i = match.index + match[0].length - 1; i < css.length; i++) {
      if (css[i] === '{') {
        depth++
      }
      else if (css[i] === '}' && --depth === 0) {
        blocks.push(css.slice(match.index, i + 1))
        break
      }
    }
  }
  return {
    motion: blocks.join('\n'),
    rest: blocks.reduce((rest, block) => rest.replace(block, ''), css),
  }
}

const SHEETS: Record<string, string[]> = {
  'packages/plugin-floating-toolbar/src/styles.css': ['.hlx-floating-toolbar', '.hlx-toolbar-button'],
  'packages/plugin-slash-menu/src/styles.css': ['.hlx-slash-menu'],
  'packages/plugin-mention/src/styles.css': ['.hlx-mention-menu'],
  'packages/plugin-link-edit/src/styles.css': ['.hlx-link-panel'],
  'packages/plugin-table/src/styles.css': ['.hlx-table-menu[data-state=\'open\']', '.hlx-table-menu[data-state=\'closed\']'],
  'packages/plugin-block-handle/src/styles.css': [
    '.hlx-block-menu[data-state=\'open\']',
    '.hlx-block-menu[data-state=\'closed\']',
    '.hlx-block-handle',
    '.hlx-block-grip',
  ],
  'packages/plugin-toolbar/src/styles.css': ['.hlx-fixed-toolbar-menu[data-state=\'open\']', '.hlx-fixed-toolbar-button'],
  'packages/editor/src/styles/editor.css': [
    '.hlx-dialog',
    '.hlx-dialog-overlay',
    '.hlx-block-toolbar',
    '.hlx-callout-bar',
    '.hlx-chart-popover',
    '.hlx-doc-link-list',
  ],
  'packages/style-token/src/content.css': [
    '.hlx-root .hlx-nested-doc-body',
    '.hlx-root .hlx-code-body',
    '.hlx-root .hlx-poll-bar',
    '.hlx-root .hlx-chart-tooltip',
    '.hlx-root .hlx-snippet-tab',
    '.hlx-root .hlx-code-copy-done',
  ],
}

describe.each(Object.entries(SHEETS))('%s', (path, selectors) => {
  const { motion, rest } = split(read(path))

  it.each(selectors)('eases %s, only for readers who allow motion', (selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    expect(motion).toMatch(new RegExp(`${escaped}\\s*(?:,[^{]*)?\\{[^}]*(?:transition|animation):`))
  })

  it('starts nothing outside those blocks, and moves no popup by transform', () => {
    // The content's own folds (a collapsible block's arrow and lines) turn by transform; they are
    // not placed by one.
    const placed = !path.endsWith('content.css')
    for (const [, value] of motion.matchAll(/(?:transition|animation):([^;]+);/g)) {
      if (placed)
        expect(value.trim()).not.toMatch(/(?:^|,\s*)transform\b/)
    }
    for (const [, body] of motion.matchAll(/@keyframes [\w-]+\s*\{([\s\S]*?)\n\}/g))
      expect(body).not.toMatch(/transform:/)
    expect(rest).not.toMatch(/@starting-style/)
  })
})

describe('folds that open in full', () => {
  const { motion } = split(read('packages/style-token/src/content.css'))

  it.each(['nested-doc-body', 'code-body'])('eases the height of .hlx-%s to max-content', (name) => {
    expect(motion).toMatch(new RegExp(`\\.hlx-root \\.hlx-${name}\\s*\\{[^}]*interpolate-size: allow-keywords;[^}]*max-height: max-content;[^}]*transition: max-height`))
  })
})
