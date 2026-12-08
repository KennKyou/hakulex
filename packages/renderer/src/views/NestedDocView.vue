<script setup lang="ts">
import { computed } from 'vue'
import { useRendererLocale } from '../locale'

defineProps<{
  /** Long enough to start out cut short. The whole of it stays in the HTML. */
  collapsible: boolean
}>()
defineSlots<{ default?: () => unknown }>()
const locale = useRendererLocale()
const m = computed(() => locale().messages)
/** Open in full. Its own unless bound, as the editor does to open it when the caret goes in. */
const expanded = defineModel<boolean>('expanded', { default: false })
</script>

<template>
  <div class="hlx-nested-doc" :data-collapsed="collapsible && !expanded ? '' : undefined">
    <div class="hlx-nested-doc-body">
      <slot />
      <div v-if="collapsible && !expanded" class="hlx-nested-doc-fade" aria-hidden="true" />
    </div>
    <button
      v-if="collapsible"
      type="button"
      class="hlx-nested-doc-toggle"
      :aria-expanded="expanded"
      @click="expanded = !expanded"
    >
      {{ expanded ? m.collapse : m.expandAll }}
    </button>
  </div>
</template>
