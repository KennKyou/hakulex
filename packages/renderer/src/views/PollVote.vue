<script setup lang="ts">
import type { PollProps } from '../poll'
import type { PollContext } from '../poll-adapter'
import { computed, onMounted, shallowRef, useId, watch } from 'vue'
import { around, useRendererLocale } from '../locale'
import { formatCloseAt } from '../poll'

const props = defineProps<PollProps & { pollId: string, context: PollContext }>()
const locale = useRendererLocale()
const m = computed(() => locale().messages)
// The closing time sits in a <time> wherever the language puts it.
const closes = computed(() => around(m.value.pollClosesAt))
const closeText = (closeAt: string) => formatCloseAt(closeAt, locale().locale, locale().timeZone)

const name = useId()
const entry = computed(() => props.context.entry(props.pollId))
const state = computed(() => entry.value.status === 'ready'
  ? entry.value.state
  : null)
const submitting = shallowRef(false)
const failed = shallowRef(false)
const chosen = shallowRef<string[]>([])

// Starts from what the reader voted for, so voting again shows where they stand.
watch(() => state.value?.userVote, (vote) => {
  chosen.value = vote
    ? [...vote]
    : []
}, { immediate: true })

onMounted(() => props.context.request(props.pollId))

const canVote = computed(() => !!state.value?.canVote && !state.value.closed)
const showCounts = computed(() => {
  const current = state.value
  if (!current)
    return false
  if (props.showResults === 'after-vote')
    return !!current.userVote || current.closed
  if (props.showResults === 'after-close')
    return current.closed
  return true
})

function share(id: string) {
  const total = state.value?.totalVotes ?? 0
  return total
    ? Math.round((state.value!.tallies[id] ?? 0) / total * 100)
    : 0
}

function toggle(id: string, on: boolean) {
  failed.value = false
  chosen.value = props.mode === 'multiple'
    ? props.options.map(option => option.id).filter(option => option === id
        ? on
        : chosen.value.includes(option))
    : [id]
}

async function submit() {
  if (!chosen.value.length || submitting.value)
    return
  submitting.value = true
  failed.value = false
  try {
    await props.context.vote(props.pollId, chosen.value)
  }
  catch {
    failed.value = true
  }
  finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="hlx-poll" :data-mode="mode" :data-poll-id="pollId">
    <p v-if="question" class="hlx-poll-question">
      {{ question }}
    </p>
    <ul class="hlx-poll-options">
      <li
        v-for="option in options"
        :key="option.id"
        class="hlx-poll-option"
        :data-chosen="state?.userVote?.includes(option.id) || undefined"
        :style="showCounts ? { '--hlx-poll-share': `${share(option.id)}%` } : undefined"
      >
        <span v-if="showCounts" class="hlx-poll-bar" aria-hidden="true" />
        <span class="hlx-poll-row">
          <label v-if="canVote">
            <input
              :type="mode === 'multiple' ? 'checkbox' : 'radio'"
              :name="name"
              :value="option.id"
              :checked="chosen.includes(option.id)"
              :disabled="submitting"
              @change="toggle(option.id, ($event.target as HTMLInputElement).checked)"
            >
            <span class="hlx-poll-label">{{ option.label }}</span>
          </label>
          <span v-else class="hlx-poll-label">{{ option.label }}</span>
          <span v-if="showCounts" class="hlx-poll-count">{{ state!.tallies[option.id] ?? 0 }} · {{ share(option.id) }}%</span>
        </span>
      </li>
    </ul>
    <div class="hlx-poll-footer">
      <button v-if="canVote" type="button" :disabled="!chosen.length || submitting" @click="submit">
        {{ state?.userVote ? m.pollChangeVote : m.pollVote }}
      </button>
      <span>{{ mode === 'multiple' ? m.pollMultiple : m.pollSingle }}</span>
      <span v-if="entry.status === 'loading'">{{ m.loading }}</span>
      <span v-if="showCounts">{{ m.pollTotal(state!.totalVotes) }}</span>
      <span v-if="state?.closed">{{ m.pollClosed }}</span>
      <span v-else-if="closeAt">{{ closes[0] }}<time :datetime="closeAt">{{ closeText(closeAt) }}</time>{{ closes[1] }}</span>
      <span v-if="entry.status === 'error'" class="hlx-poll-error" role="alert">{{ m.pollLoadError }}</span>
      <span v-if="failed" class="hlx-poll-error" role="alert">{{ m.pollFailed }}</span>
    </div>
  </div>
</template>
