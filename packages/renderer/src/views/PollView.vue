<script setup lang="ts">
import type { PollProps } from '../poll'
import { computed, inject } from 'vue'
import { around, useRendererLocale } from '../locale'
import { formatCloseAt } from '../poll'
import { PollContextKey } from '../poll-adapter'
import PollVote from './PollVote.vue'

defineProps<PollProps>()
const locale = useRendererLocale()
const m = computed(() => locale().messages)
// The closing time sits in a <time> wherever the language puts it.
const closes = computed(() => around(m.value.pollClosesAt))
const closeText = (closeAt: string) => formatCloseAt(closeAt, locale().locale, locale().timeZone)

// With a backend, a poll it can know about is voted on; without one, it only shows its options.
const context = inject(PollContextKey, null)
</script>

<template>
  <PollVote
    v-if="context?.enabled && pollId && options.length"
    v-bind="$props"
    :poll-id="pollId"
    :context="context"
  />
  <div v-else class="hlx-poll" :data-mode="mode">
    <p v-if="question" class="hlx-poll-question">
      {{ question }}
    </p>
    <ul class="hlx-poll-options">
      <li v-for="option in options" :key="option.id" class="hlx-poll-option">
        <span class="hlx-poll-label">{{ option.label }}</span>
      </li>
    </ul>
    <p class="hlx-poll-meta">
      <span>{{ mode === 'multiple' ? m.pollMultiple : m.pollSingle }}</span>
      <template v-if="closeAt">
        <span aria-hidden="true"> · </span>
        <span>{{ closes[0] }}<time :datetime="closeAt">{{ closeText(closeAt) }}</time>{{ closes[1] }}</span>
      </template>
    </p>
  </div>
</template>
