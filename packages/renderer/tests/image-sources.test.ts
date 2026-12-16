import type { ImageSourceRequest, ImageSourcesResolver, SerializedNode } from '../src'
import { renderToString } from '@vue/server-renderer'
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { createSSRApp, h } from 'vue'
import { RichRenderer } from '../src'
import ImageView from '../src/views/ImageView.vue'

function image(src: string, extra: Record<string, unknown> = {}): SerializedNode {
  return {
    type: 'image',
    version: 1,
    src,
    ...extra,
  }
}
function doc(...children: SerializedNode[]) {
  return {
    root: { type: 'root', children },
  }
}
function gallery(layout: string, perView = 1): SerializedNode {
  return {
    type: 'gallery',
    version: 1,
    layout,
    perView,
    images: [
      {
        src: '/media/g1',
        alt: 'g1',
        width: 1600,
        height: 1200,
      },
      { src: 'https://elsewhere.example/g2.png' },
    ],
  }
}

/** Gives a srcset to the site's own images only, sized by where they sit. */
const sources: ImageSourcesResolver = (image) => {
  if (!image.src.startsWith('/media/'))
    return undefined
  const sizes = image.kind === 'image'
    ? `${image.displayWidth ?? 100}vw`
    : `${Math.round(100 / (image.layout === 'carousel'
      ? image.perView
      : image.count))}vw`
  return { srcset: `${image.src}?w=480 480w, ${image.src} ${image.width}w`, sizes }
}

function render(value: ReturnType<typeof doc>, imageSources?: ImageSourcesResolver) {
  return mount(RichRenderer, {
    props: { value, imageSources },
  })
}

describe('imageSources', () => {
  it('adds srcset and sizes to single images and keeps src, size and the rest', () => {
    const wrapper = render(doc(
      image('/media/a', { width: 2560, height: 1920, altText: '甲' }),
      image('/media/b', {
        width: 1200,
        height: 800,
        displayWidth: 50,
        caption: '說明',
      }),
      image('https://elsewhere.example/c.png'),
    ), sources)
    const [a, b, c] = wrapper.findAll('img.hlx-image')
    expect(a.attributes()).toMatchObject({
      src: '/media/a',
      alt: '甲',
      width: '2560',
      height: '1920',
      srcset: '/media/a?w=480 480w, /media/a 2560w',
      sizes: '100vw',
      loading: 'lazy',
    })
    expect(b.attributes()).toMatchObject({ src: '/media/b', srcset: '/media/b?w=480 480w, /media/b 1200w', sizes: '50vw' })
    expect(b.element.closest('figure')).not.toBeNull()
    expect(c.attributes('srcset')).toBeUndefined()
    expect(c.attributes('sizes')).toBeUndefined()
  })

  it('tells the site where a gallery image sits', () => {
    const resolver = vi.fn(sources)
    const wrapper = render(doc(gallery('grid'), gallery('carousel', 2)), resolver)
    const images = wrapper.findAll('.hlx-gallery img')
    expect(images.map(img => [
      img.attributes('srcset'),
      img.attributes('sizes'),
    ])).toEqual([
      ['/media/g1?w=480 480w, /media/g1 1600w', '50vw'],
      [undefined, undefined],
      ['/media/g1?w=480 480w, /media/g1 1600w', '50vw'],
      [undefined, undefined],
    ])
    expect(resolver).toHaveBeenCalledWith({
      kind: 'gallery',
      src: '/media/g1',
      width: 1600,
      height: 1200,
      layout: 'grid',
      perView: 1,
      count: 2,
    } satisfies ImageSourceRequest)
    expect(resolver).toHaveBeenCalledWith(expect.objectContaining({ kind: 'gallery', layout: 'carousel', perView: 2 }))
    expect(images[0].attributes('src')).toBe('/media/g1')
  })

  it('adds nothing without it, or when it gives back empty values', () => {
    const value = doc(image('/media/a', { width: 2560 }), gallery('grid'))
    for (const wrapper of [
      render(value),
      render(value, () => ({ srcset: ' ', sizes: '' })),
      render(value, () => null),
    ]) {
      for (const img of wrapper.findAll('img')) {
        expect(img.attributes('srcset')).toBeUndefined()
        expect(img.attributes('sizes')).toBeUndefined()
      }
    }
  })

  it('leaves an image outside a RichRenderer, as in the editor, alone', () => {
    const wrapper = mount(ImageView, {
      props: { src: '/media/a', width: 2560 },
    })
    expect(wrapper.find('img').attributes('srcset')).toBeUndefined()
  })

  it('renders the same on the server', async () => {
    const html = await renderToString(createSSRApp({
      render: () => h(RichRenderer, {
        value: doc(image('/media/a', { width: 2560 }), gallery('grid')),
        imageSources: sources,
      }),
    }))
    expect(html).toContain('srcset="/media/a?w=480 480w, /media/a 2560w" sizes="100vw"')
    expect(html).toContain('srcset="/media/g1?w=480 480w, /media/g1 1600w" sizes="50vw"')
  })
})
