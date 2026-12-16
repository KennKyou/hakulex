<script setup lang="ts">
import type { DocLinkTarget } from '../doc-links'

/*
 * The site's documents that match what was typed in a link's address field, in a list under
 * it. The field keeps focus: it is the combobox, and points at the highlighted option with
 * `aria-activedescendant` (see `docLinkFieldAttrs`).
 */

defineProps<{
  /** The list's id, which the field names in `aria-controls`. */
  id: string
  results: DocLinkTarget[]
  /** The highlighted match, or -1. */
  active: number
}>()

const emit = defineEmits<{
  pick: [target: DocLinkTarget]
}>()
</script>

<template>
  <ul v-if="results.length" :id="id" class="hlx-doc-link-list" role="listbox" aria-label="站內文件">
    <li
      v-for="(target, index) in results"
      :id="`${id}-${index}`"
      :key="`${target.docId}#${target.blockId ?? ''}`"
      class="hlx-doc-link-option"
      role="option"
      :aria-selected="index === active"
      @mousedown.prevent
      @click="emit('pick', target)"
    >
      <span class="hlx-doc-link-title">{{ target.title }}</span>
      <span v-if="target.detail" class="hlx-doc-link-detail">{{ target.detail }}</span>
    </li>
  </ul>
</template>
