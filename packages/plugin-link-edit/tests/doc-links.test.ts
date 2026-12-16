import type { DocLinkSettings, DocLinkTarget } from '@hakulex/editor'
import type { LexicalEditor, LexicalNode } from 'lexical'
import { RichEditor, validateLinkTarget } from '@hakulex/editor'
import { $createLinkNode, $isLinkNode } from '@lexical/link'
import { flushPromises, mount } from '@vue/test-utils'
import { $createParagraphNode, $createTextNode, $getRoot, $isElementNode } from 'lexical'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { LinkEditPlugin } from '../src'

afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

const DOCS: DocLinkTarget[] = [
  { docId: 'd-banner', title: '橫幅規格', detail: '/website/banner' },
  {
    docId: 'd-banner',
    blockId: 'b-size',
    title: '橫幅規格 › 圖片尺寸',
    detail: '/website/banner',
  },
  { docId: 'd-faq', title: '常見問題', detail: '/faq' },
]

function site(): DocLinkSettings & { search: ReturnType<typeof vi.fn>, resolve: ReturnType<typeof vi.fn> } {
  return {
    search: vi.fn((query: string) => DOCS.filter(doc => doc.title.includes(query))),
    resolve: vi.fn(async ({ docId, blockId }: { docId: string, blockId?: string }) => {
      const doc = DOCS.find(doc => doc.docId === docId && !doc.blockId)
      return doc
        ? { title: doc.title, href: `${doc.detail}${blockId
            ? `#block-${blockId}`
            : ''}` }
        : null
    }),
  }
}

async function mountWith(url: string, docLinks?: DocLinkSettings) {
  const wrapper = mount(RichEditor, {
    attachTo: document.body,
    props: { docLinks },
    slots: {
      default: () => h(LinkEditPlugin, { validateUrl: validateLinkTarget }),
    },
  })
  const editor = (wrapper.vm as unknown as { editor: LexicalEditor }).editor
  editor.update(() => {
    $getRoot().clear().append($createParagraphNode().append(
      $createTextNode('前 '),
      $createLinkNode(url).append($createTextNode('連結')),
      $createTextNode(' 後'),
    ))
  }, { discrete: true })
  await flushPromises()
  editor.getRootElement()!.focus()
  editor.update(() => {
    const text = $getRoot().getAllTextNodes().find(node => node.getTextContent() === '連結')!
    text.select(1, 1)
  }, { discrete: true })
  await flushPromises()
  return editor
}

const panel = () => document.querySelector<HTMLElement>('.hlx-link-panel')
const field = (label: string) => panel()!.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!
const action = (label: string) => panel()!.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!
function options() {
  return [
    ...panel()!.querySelectorAll<HTMLElement>('[role="option"]'),
  ]
}
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

async function type(input: HTMLInputElement, value: string) {
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flushPromises()
}
async function press(input: HTMLInputElement, key: string) {
  input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  await flushPromises()
}
async function edit() {
  action('編輯連結').click()
  await flushPromises()
}
function link(editor: LexicalEditor) {
  return editor.getEditorState().read(() => {
    const walk = (node: LexicalNode): unknown => {
      if ($isLinkNode(node)) {
        return {
          url: node.getURL(),
          text: node.getTextContent(),
        }
      }
      return $isElementNode(node)
        ? node.getChildren().map(walk).find(Boolean)
        : undefined
    }
    return $getRoot().getChildren().map(walk).find(Boolean)
  })
}

describe('links within the site', () => {
  it.each([
    '/website/banner',
    '../faq',
    './next',
    '#圖片規格',
    '?tab=2',
  ])('saves %s as it was typed', async (href) => {
    const editor = await mountWith('https://example.com/')
    await edit()
    // Not a URL field: the browser would refuse a path.
    expect(field('網址').type).toBe('text')
    await type(field('網址'), `  ${href} `)
    await press(field('網址'), 'Enter')
    expect(link(editor)).toEqual({ url: href, text: '連結' })
  })

  it('still refuses scripts, and a bare word still means a site', async () => {
    const editor = await mountWith('https://example.com/')
    await edit()
    await type(field('網址'), 'javascript:alert(1)')
    await press(field('網址'), 'Enter')
    expect(field('網址').getAttribute('aria-invalid')).toBe('true')
    await type(field('網址'), 'example.org')
    await press(field('網址'), 'Enter')
    expect(link(editor)).toEqual({ url: 'https://example.org', text: '連結' })
  })

  it('keeps an address it was given unchanged, so its text can still be edited', async () => {
    const editor = await mountWith('doc:d-faq')
    await edit()
    // Without the site's list it can't be named, but it is still a link to a document.
    expect(panel()!.querySelector('.hlx-link-panel-doc')!.textContent).toContain('站內文件')
    await type(field('連結文字'), '問答')
    await press(field('連結文字'), 'Enter')
    expect(link(editor)).toEqual({ url: 'doc:d-faq', text: '問答' })
  })
})

describe('links to the site\'s documents', () => {
  it('lists the documents that match the words typed, and links the one picked by ID', async () => {
    const docs = site()
    const editor = await mountWith('https://example.com/', docs)
    await edit()
    expect(field('網址').getAttribute('placeholder')).toContain('文件')
    await type(field('網址'), '橫幅')
    await wait(150)
    await flushPromises()
    expect(docs.search).toHaveBeenLastCalledWith('橫幅')
    expect(options().map(option => [...option.children].map(part => part.textContent))).toEqual([
      ['橫幅規格', '/website/banner'],
      ['橫幅規格 › 圖片尺寸', '/website/banner'],
    ])
    expect(field('網址').getAttribute('role')).toBe('combobox')
    expect(field('網址').getAttribute('aria-expanded')).toBe('true')
    // Nothing is highlighted until the arrow keys get there.
    expect(field('網址').getAttribute('aria-activedescendant')).toBeNull()
    await press(field('網址'), 'ArrowDown')
    await press(field('網址'), 'ArrowDown')
    expect(options()[1]!.getAttribute('aria-selected')).toBe('true')
    expect(field('網址').getAttribute('aria-activedescendant')).toBe(options()[1]!.id)
    await press(field('網址'), 'Enter')
    // The field now shows the document, not its address.
    expect(field('網址')).toBeNull()
    expect(panel()!.querySelector('.hlx-link-panel-doc')!.textContent).toContain('圖片尺寸')
    panel()!.querySelector<HTMLButtonElement>('button[aria-label="儲存"]')!.click()
    await flushPromises()
    expect(link(editor)).toEqual({ url: 'doc:d-banner#b-size', text: '連結' })
  })

  it('does not look up what reads as an address, and Enter saves the address', async () => {
    const docs = site()
    const editor = await mountWith('https://example.com/', docs)
    await edit()
    for (const typed of [
      '/website',
      'https://x.example',
      'example.org',
      'a@b.co',
      '#top',
    ]) {
      await type(field('網址'), typed)
      await wait(150)
    }
    expect(docs.search).not.toHaveBeenCalled()
    await press(field('網址'), 'Enter')
    expect(link(editor)).toEqual({ url: '#top', text: '連結' })
  })

  it('fills in empty link text with the document\'s title, and a picked document can be cleared', async () => {
    const editor = await mountWith('https://example.com/', site())
    await edit()
    await type(field('連結文字'), '')
    await type(field('網址'), '常見')
    await wait(150)
    await flushPromises()
    options()[0]!.click()
    await flushPromises()
    expect(field('連結文字').value).toBe('常見問題')
    action('改連到其他位置').click()
    await flushPromises()
    expect(field('網址').value).toBe('')
    await type(field('網址'), '常見')
    await wait(150)
    await flushPromises()
    options()[0]!.click()
    await flushPromises()
    await press(field('連結文字'), 'Enter')
    expect(link(editor)).toEqual({ url: 'doc:d-faq', text: '常見問題' })
  })

  it('escape closes the list first, then the form', async () => {
    await mountWith('https://example.com/', site())
    await edit()
    await type(field('網址'), '橫幅')
    await wait(150)
    await flushPromises()
    expect(options()).toHaveLength(2)
    await press(field('網址'), 'Escape')
    expect(options()).toHaveLength(0)
    expect(field('網址')).not.toBeNull()
    await press(field('網址'), 'Escape')
    expect(field('網址')).toBeNull()
  })

  it('shows what a stored link points to now, and opens and copies the site\'s address', async () => {
    const docs = site()
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    await mountWith('doc:d-banner#b-size', docs)
    await flushPromises()
    expect(docs.resolve).toHaveBeenCalledWith({ docId: 'd-banner', blockId: 'b-size' })
    const url = panel()!.querySelector('.hlx-link-panel-url')!
    expect(url.textContent!.trim()).toBe('橫幅規格 · /website/banner#block-b-size')
    action('開啟連結').click()
    expect(open).toHaveBeenCalledWith('/website/banner#block-b-size', '_blank', 'noopener,noreferrer')
  })

  it('says so when the document is gone, and offers nothing to open', async () => {
    await mountWith('doc:d-removed', site())
    await flushPromises()
    const url = panel()!.querySelector('.hlx-link-panel-url')!
    expect(url.textContent!.trim()).toBe('找不到這份文件')
    expect(url.hasAttribute('data-missing')).toBe(true)
    expect(action('開啟連結').disabled).toBe(true)
    expect(action('複製網址').disabled).toBe(true)
  })

  it('opens a document link on ⌘-click at the site\'s address, not the editor\'s blank one', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    const editor = await mountWith('doc:d-faq', site())
    await flushPromises()
    const anchor = editor.getRootElement()!.querySelector('a')!
    expect(anchor.getAttribute('href')).toBe('about:blank')
    anchor.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, metaKey: true }))
    await flushPromises()
    expect(open).toHaveBeenCalledWith('/faq', '_blank', 'noopener,noreferrer')
  })

  it('treats a typed doc: address as the site\'s only when the site links documents', async () => {
    const without = await mountWith('https://example.com/')
    await edit()
    await type(field('網址'), 'doc:d-faq')
    await press(field('網址'), 'Enter')
    expect(field('網址').getAttribute('aria-invalid')).toBe('true')
    expect(link(without)).toEqual({ url: 'https://example.com/', text: '連結' })
  })
})
