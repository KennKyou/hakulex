import type { LexicalEditor } from 'lexical'
import { $isLinkNode } from '@lexical/link'
import { $getNearestNodeFromDOMNode } from 'lexical'

/** On the root while ⌘ (Ctrl) is held, so links show they can be opened. */
export const MOD_CLASS = 'hlx-link-mod'

function openInNewTab(href: string) {
  window.open(href, '_blank', 'noopener,noreferrer')
}

/**
 * ⌘-click (Ctrl-click) opens a link in a new tab. Without
 * the key, a click puts the caret in the link as usual. `open` gets the link's stored address,
 * not the DOM's, which Lexical blanks for a scheme it doesn't know (such as `doc:`).
 */
export function registerModClick(editor: LexicalEditor, open: (href: string) => void = openInNewTab): () => void {
  let unbind: (() => void) | null = null
  const unregister = editor.registerRootListener((root) => {
    unbind?.()
    unbind = root
      ? bind(root, editor, open)
      : null
  })
  return () => {
    unregister()
    unbind?.()
  }
}

function bind(root: HTMLElement, editor: LexicalEditor, open: (href: string) => void) {
  const isMod = (key: string) => key === 'Meta' || key === 'Control'
  const onKeyDown = (event: KeyboardEvent) => {
    if (isMod(event.key))
      root.classList.add(MOD_CLASS)
  }
  const onKeyUp = (event: KeyboardEvent) => {
    if (isMod(event.key))
      root.classList.remove(MOD_CLASS)
  }
  const onBlur = () => root.classList.remove(MOD_CLASS)
  const onClick = (event: MouseEvent) => {
    if (!(event.metaKey || event.ctrlKey))
      return
    const anchor = (event.target as Element | null)?.closest?.('a')
    if (!anchor)
      return
    const stored = editor.read(() => {
      for (let node = $getNearestNodeFromDOMNode(anchor); node; node = node.getParent()) {
        if ($isLinkNode(node))
          return node.getURL()
      }
      return null
    })
    const href = stored ?? anchor.getAttribute('href')
    if (!href)
      return
    event.preventDefault()
    open(href)
  }
  root.addEventListener('keydown', onKeyDown)
  root.addEventListener('keyup', onKeyUp)
  root.addEventListener('blur', onBlur)
  root.addEventListener('click', onClick)
  return () => {
    root.removeEventListener('keydown', onKeyDown)
    root.removeEventListener('keyup', onKeyUp)
    root.removeEventListener('blur', onBlur)
    root.removeEventListener('click', onClick)
    root.classList.remove(MOD_CLASS)
  }
}
