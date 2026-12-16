import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/*
 * A collapsible block looks: no
 * box, an arrow before the summary and a line after it, a guide beside what opens. It opens by
 * the content's height, eased by the browser, and moves nothing else but transforms.
 */

const CSS = readFileSync(`${process.cwd()}/packages/style-token/src/content.css`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
/** The `prefers-reduced-motion: no-preference` block, and the stylesheet without it. */
const MOTION_START = CSS.search(/@media \(prefers-reduced-motion: no-preference\)\s*\{\s*\.hlx-root \.hlx-details\b/)
const MOTION_CSS = (() => {
  let depth = 0
  for (let i = CSS.indexOf('{', MOTION_START); i < CSS.length; i++) {
    if (CSS[i] === '{')
      depth++
    else if (CSS[i] === '}' && --depth === 0)
      return CSS.slice(MOTION_START, i + 1)
  }
  return ''
})()
const STATIC_CSS = CSS.replace(MOTION_CSS, '')
function parse(css: string) {
  return [
    ...css.matchAll(/([^{}]+)\{([^{}]*)\}/g),
  ].map(([, selector, body]) => ({
    selector: selector.trim().replace(/\s+/g, ' '),
    declarations: new Map([
      ...body.matchAll(/([\w-]+)\s*:([^;]+);/g),
    ].map(([, name, value]) => [
      name.trim(),
      value.trim(),
    ])),
  }))
}
const rules = parse(STATIC_CSS)
const MOTION_RULES = parse(MOTION_CSS.slice(MOTION_CSS.indexOf('{') + 1))
const selectors = (list: string) => list.split(/,(?![^(]*\))\s*/).map(item => item.trim())
/** The first rule's value: later ones sit in at-rules, such as reduced motion. */
function value(selector: string, name: string) {
  return rules.find(rule => selectors(rule.selector).includes(selector) && rule.declarations.has(name))?.declarations.get(name)
}
const DETAILS = '.hlx-root .hlx-details'

describe('a collapsible block', () => {
  it('has no box, only the space around it', () => {
    expect(value(DETAILS, 'margin')).toBe('var(--hlx-space-md) 0')
    expect(value(DETAILS, 'border')).toBe('none')
    expect(value(DETAILS, 'background')).toBe('transparent')
  })

  it('opens its content by height and fades it, by the browser, only for readers who allow motion', () => {
    expect(value(DETAILS, 'interpolate-size')).toBe('allow-keywords')
    const motion = MOTION_RULES
    const closed = motion.find(rule => rule.selector === `${DETAILS}::details-content`)!
    const open = motion.find(rule => rule.selector === `${DETAILS}[open]::details-content`)!
    expect(closed.declarations.get('block-size')).toBe('0')
    expect(closed.declarations.get('overflow-y')).toBe('clip')
    expect(closed.declarations.get('opacity')).toBe('0')
    expect(open.declarations.get('block-size')).toBe('auto')
    expect(open.declarations.get('opacity')).toBe('1')
    for (const rule of [closed, open]) {
      expect(rule.declarations.get('transition')).toMatch(/block-size \d+ms/)
      expect(rule.declarations.get('transition')).toMatch(/content-visibility \d+ms allow-discrete/)
    }
    // Outside the motion block nothing hides the content or moves: no JS, reduced motion and
    // browsers without ::details-content all open at once.
    expect(STATIC_CSS).not.toMatch(/::details-content/)
    expect(STATIC_CSS).not.toMatch(/\.hlx-details[^{]*\{[^}]*transition/)
  })

  it('moves only transforms beside the content: no padding or inherited numbers each frame', () => {
    expect(CSS).not.toMatch(/@property --hlx-details/)
    expect(CSS).not.toMatch(/--hlx-details-(progress|content-progress|line|guide)/)
    expect(value('.hlx-root .hlx-details-body', 'padding')).toBe('0.875em 0 1.25em calc(1.25rem + var(--hlx-space-sm))')
    for (const rule of MOTION_RULES.filter(rule => !rule.selector.includes('::details-content') && rule.declarations.has('transition')))
      expect(rule.declarations.get('transition')).toMatch(/^transform /)
  })

  it('lines its summary up with an arrow before it and a line after it that draws back as it opens', () => {
    const summary = '.hlx-root .hlx-details-summary'
    expect(value(summary, 'display')).toBe('flex')
    expect(value(summary, 'gap')).toBe('var(--hlx-space-sm)')
    expect(value(summary, 'padding')).toBe('0.75em 0')
    expect(value(summary, 'font-weight')).toBe('500')
    expect(value(summary, 'list-style')).toBe('none')
    expect(value(`${summary}::after`, 'flex')).toBe('1 1 2.5rem')
    expect(value(`${summary}::after`, 'height')).toBe('1px')
    expect(value(`${summary}::after`, 'background')).toBe('var(--hlx-color-border)')
    expect(value(`${summary}::after`, 'transform')).toBe('scaleX(1)')
    expect(value(`${DETAILS}[open] > .hlx-details-summary::after`, 'transform')).toBe('scaleX(0)')
    expect(value('.hlx-root .hlx-details-chevron', 'width')).toBe('1.25rem')
    expect(value('.hlx-root .hlx-details-chevron', 'color')).toBe('var(--hlx-color-text-tertiary)')
    expect(value('.hlx-root .hlx-details-chevron', 'transform')).toBe('rotate(0deg)')
    // Only its own arrow: a block inside a closed one keeps its arrow pointing at its summary.
    expect(value(`${DETAILS}[open] > .hlx-details-summary > .hlx-details-chevron`, 'transform')).toBe('rotate(90deg)')
  })

  it('opens its content beside a guide line, in the second text color', () => {
    const body = '.hlx-root .hlx-details-body'
    expect(value(body, 'color')).toBe('var(--hlx-color-text-secondary)')
    expect(value(`${body}::before`, 'width')).toBe('1px')
    expect(value(`${body}::before`, 'background')).toBe('var(--hlx-color-border)')
    expect(value(`${body}::before`, 'transform')).toBe('scaleY(0)')
    expect(value(`${DETAILS}[open] > .hlx-details-body::before`, 'transform')).toBe('scaleY(1)')
  })
})
