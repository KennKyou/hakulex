import type { ColorScheme, EditorVariant, ThemeTokens } from '@hakulex/style-token'
import type { PropType } from 'vue'
import type { OnImageClick } from './image-click'
import type { ImageSourcesResolver } from './image-sources'
import type { LinkCardSettings } from './link-card-providers'
import type { RendererMessages } from './messages/types'
import type { PollAdapter, PollState } from './poll-adapter'
import type { Prerendered } from './prerender'
import type { RenderOptions } from './render'
import type { NodeRenderer, SerializedDocument } from './types'
import type { DocLinkResolver, LinkIconResolver } from './url'
import { CONTENT_CLASS, ROOT_CLASS, themeStyle } from '@hakulex/style-token'
import { computed, defineComponent, h, provide } from 'vue'
import { DynamicSettingsKey } from './dynamic'
import { EmbedThemeKey } from './embed'
import { createImageClickContext, ImageClickKey } from './image-click'
import { ImageSourcesKey } from './image-sources'
import { LinkCardSettingsKey } from './link-card-providers'
import { RendererLocaleKey } from './locale'
import { resolveRendererMessages } from './messages'
import { createPollContext, PollContextKey } from './poll-adapter'
import { PrerenderedKey } from './prerender'
import { renderDocument, toDocument } from './render'

/**
 * Read-only rendering of a hakulex / Lexical document. No Lexical runtime;
 * works in SSR. Uses the same class names and CSS as `<RichEditor>`.
 */
export const RichRenderer = defineComponent({
  name: 'RichRenderer',
  props: {
    /** Serialized editor state, as an object or a JSON string. */
    value: {
      type: [Object, String] as PropType<SerializedDocument | string | null>,
      default: null,
    },
    variant: { type: String as PropType<EditorVariant>, default: 'article' },
    colorScheme: { type: String as PropType<ColorScheme>, default: 'light' },
    /** The site's own tokens, such as `{ color: { accent: '#171717' } }`, on the root. */
    theme: { type: Object as PropType<ThemeTokens>, default: undefined },
    renderers: { type: Object as PropType<Record<string, NodeRenderer>>, default: undefined },
    headingIds: { type: Boolean, default: true },
    /** Tag of the root element. */
    as: { type: String, default: 'div' },
    /** Output of `prerenderDocument(value)`: typeset math and diagrams in SSR. */
    prerendered: { type: Object as PropType<Prerendered>, default: undefined },
    /** Where polls get their state and send votes. Without it, polls only show their options. */
    pollAdapter: { type: Object as PropType<PollAdapter>, default: undefined },
    /**
     * Poll states the server already loaded, by poll id (see `extractPolls`). Give the same
     * on server and client, so the first render has results and hydration matches.
     */
    polls: { type: Object as PropType<Record<string, PollState>>, default: undefined },
    /**
     * Whether a dynamic block may load its module from another origin. A module runs with the
     * page's rights, so without this only modules from the page's own origin load.
     */
    allowDynamicUrl: { type: Function as PropType<(url: string) => boolean>, default: undefined },
    /**
     * Link cards for addresses a source knows, such as GitHub's, fetch what they show in the
     * browser. Adds providers, routes their requests, or turns fetching off with `enabled: false`.
     */
    linkCards: { type: Object as PropType<LinkCardSettings>, default: undefined },
    /**
     * Called when a reader clicks an image, or presses Enter or Space on one, with the image,
     * its group and where it is in it: for the site's own lightbox. Without it images don't
     * respond. Also written `@image-click`.
     */
    onImageClick: { type: Function as PropType<OnImageClick>, default: undefined },
    /**
     * Gives an image a `srcset` and `sizes`, so the browser loads a width that fits: asked for each
     * single image and each image of a gallery, with its address, size and where it sits. `src`
     * stays as it is. Give the same on server and client, so hydration matches.
     */
    imageSources: { type: Function as PropType<ImageSourcesResolver>, default: undefined },
    /**
     * The reader's language, for what the renderer itself says (callout titles, buttons, labels
     * that screen readers read). `zh-TW`, `zh-CN`, `en`, `ja` and `ko` have dictionaries; other
     * locales try their language (`en-US` is `en`), then fall back to Traditional Chinese, which
     * is also the default. What authors wrote is never translated.
     */
    locale: { type: String, default: undefined },
    /** Replaces single entries of the locale's dictionary. */
    messages: { type: Object as PropType<Partial<RendererMessages>>, default: undefined },
    /**
     * The time zone dates are shown in when `locale` is given, such as a poll's closing time.
     * Give the same on server and client, so hydration matches. Default `UTC`.
     */
    timeZone: { type: String, default: 'UTC' },
    /**
     * Turns a link to a document by ID (`doc:<docId>`, `doc:<docId>#<blockId>`) into the address
     * readers follow, such as `/website/banner` or `/website/banner#block-<blockId>`. Return
     * null for a document the site no longer has: the link then shows as plain text. Give the
     * same on server and client, so hydration matches.
     */
    resolveDocLink: { type: Function as PropType<DocLinkResolver>, default: undefined },
    /**
     * An icon before each link to another site, such as its favicon: given the address and its
     * host, return an image URL the site serves, or null for none. Without it, links are text
     * only. Give the same on server and client, so hydration matches.
     */
    linkIcon: { type: Function as PropType<LinkIconResolver>, default: undefined },
  },
  setup(props) {
    provide(PrerenderedKey, () => props.prerendered)
    provide(PollContextKey, createPollContext(() => props.pollAdapter, () => props.polls))
    provide(DynamicSettingsKey, () => ({ allow: props.allowDynamicUrl, theme: props.colorScheme }))
    provide(LinkCardSettingsKey, () => props.linkCards)
    provide(EmbedThemeKey, () => props.colorScheme)
    provide(ImageClickKey, createImageClickContext(() => props.onImageClick))
    provide(ImageSourcesKey, () => props.imageSources)
    const messages = computed(() => resolveRendererMessages(props.locale, props.messages))
    provide(RendererLocaleKey, () => ({ messages: messages.value, locale: props.locale, timeZone: props.timeZone }))
    const doc = computed(() => toDocument(props.value))
    const options = computed<RenderOptions>(() => ({
      renderers: props.renderers,
      headingIds: props.headingIds,
      messages: messages.value,
      resolveDocLink: props.resolveDocLink,
      linkIcon: props.linkIcon,
    }))

    // Only when there is something: SSR writes an empty style attribute for an undefined one.
    const themeVars = computed(() => themeStyle(props.theme))
    return () => h(props.as, {
      'class': [ROOT_CLASS, CONTENT_CLASS, 'hlx-renderer'],
      'data-variant': props.variant,
      'data-color-scheme': props.colorScheme,
      ...(Object.keys(themeVars.value).length
        ? { style: themeVars.value }
        : {}),
    }, doc.value
      ? renderDocument(doc.value, options.value)
      : [])
  },
})
