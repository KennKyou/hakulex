import type { DocLinkSettings, DocLinkTarget } from '@hakulex/editor'
import type { LexicalEditor } from 'lexical'
import { RichEditor, validateLinkTarget, validateUrl } from '@hakulex/editor'
import { $isLinkNode } from '@lexical/link'
import { flushPromises, mount } from '@vue/test-utils'
import { $createParagraphNode, $createTextNode, $getRoot, $selectAll } from 'lexical'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { FloatingToolbarPlugin } from '../src'

afterEach(() => {
  document.body.innerHTML = ''
})

const DOCS: DocLinkTarget[] = [
  { docId: 'd-banner', title: '橫幅規格', detail: '/website/banner' },
  { docId: 'd-faq', title: '常見問題', detail: '/faq' },
]

const toolbar = () => document.querySelector<HTMLElement>('.hlx-floating-toolbar')

async function mountWith(validate: (url: string) => boolean, docLinks?: DocLinkSettings) {
  const wrapper = mount(RichEditor, {
    attachTo: document.body,
    props: { docLinks },
    slots: {
      default: () => h(FloatingToolbarPlugin, { validateUrl: validate }),
    },
  })
  const editor = (wrapper.vm as unknown as { editor: LexicalEditor }).editor
  editor.update(() => {
    $getRoot().clear().append($createParagraphNode().append($createTextNode('看這裡')))
  }, { discrete: true })
  editor.getRootElement()!.focus()
  editor.update(() => $selectAll(), { discrete: true })
  await flushPromises()
  toolbar()!.querySelector<HTMLButtonElement>('[aria-label="連結"]')!.click()
  await flushPromises()
  return editor
}

const input = () => toolbar()!.querySelector<HTMLInputElement>('input[aria-label="網址"]')!
function options() {
  return [
    ...toolbar()!.querySelectorAll<HTMLElement>('[role="option"]'),
  ]
}
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
function href(editor: LexicalEditor) {
  return editor.getEditorState().read(() => {
    const parent = $getRoot().getAllTextNodes()[0]!.getParent()
    return $isLinkNode(parent)
      ? parent.getURL()
      : null
  })
}

async function type(value: string) {
  input().value = value
  input().dispatchEvent(new Event('input'))
  await flushPromises()
}
async function submit() {
  toolbar()!.querySelector('form')!.dispatchEvent(new Event('submit'))
  await flushPromises()
}

describe('floating toolbar links within the site', () => {
  it.each(['/website/banner', '../faq', '#圖片規格'])('links %s with validateLinkTarget', async (target) => {
    const editor = await mountWith(validateLinkTarget)
    await type(target)
    await submit()
    expect(href(editor)).toBe(target)
  })

  it('refuses a site path with validateUrl, instead of making it https://website/…', async () => {
    const editor = await mountWith(validateUrl)
    await type('/website/banner')
    await submit()
    expect(toolbar()!.querySelector('[role="alert"]')).not.toBeNull()
    expect(href(editor)).toBeNull()
  })

  it('links a document picked from the site\'s list by ID', async () => {
    const search = vi.fn((query: string) => DOCS.filter(doc => doc.title.includes(query)))
    const editor = await mountWith(validateUrl, { search })
    expect(input().getAttribute('placeholder')).toContain('文件')
    await type('常見')
    await wait(150)
    await flushPromises()
    expect(search).toHaveBeenCalledWith('常見')
    expect(options()).toHaveLength(1)
    input().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
    await flushPromises()
    input().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await flushPromises()
    expect(href(editor)).toBe('doc:d-faq')
  })

  it('ignores an answer that comes back after the field changed', async () => {
    let answer: (docs: DocLinkTarget[]) => void = () => {}
    const search = vi.fn(() => new Promise<DocLinkTarget[]>((resolve) => {
      answer = resolve
    }))
    await mountWith(validateUrl, { search })
    await type('橫幅')
    await wait(150)
    await type('https://example.com')
    answer(DOCS)
    await flushPromises()
    expect(options()).toHaveLength(0)
  })
})
