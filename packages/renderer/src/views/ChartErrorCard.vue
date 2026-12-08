<script setup lang="ts">
import type { ChartIssue } from '../chart/spec'
import { computed } from 'vue'
import { useRendererLocale } from '../locale'

defineProps<{ issues: ChartIssue[] }>()
const locale = useRendererLocale()
const m = computed(() => locale().messages)
</script>

<template>
  <div class="hlx-chart-error">
    <p class="hlx-chart-error-title">
      {{ m.chartError }}
    </p>
    <ul>
      <li v-for="(issue, index) in issues" :key="index">
        <code>{{ issue.path }}</code> {{ issue.message }}
        <span v-if="issue.hint" class="hlx-chart-error-hint">{{ issue.hint }}</span>
      </li>
    </ul>
  </div>
</template>
