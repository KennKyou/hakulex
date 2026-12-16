<script setup lang="ts">
import type { ChatData, ChatMessageData, ChatParticipantData } from '../chat'
import { computed } from 'vue'
import { chatParticipantName, chatSides, renderChatMarkdown } from '../chat'
import { useRendererLocale } from '../locale'

const props = defineProps<{ chat: ChatData }>()
const locale = useRendererLocale()
const m = computed(() => locale().messages)

const participantOf = (message: ChatMessageData) => props.chat.participants.find(item => item.id === message.participantId)

/** Who is on which side: see chatSides. */
const sides = computed(() => chatSides(props.chat))

const isBubble = (message: ChatMessageData) => props.chat.variant === 'user-user' || participantOf(message)?.kind !== 'agent'
const showsName = (message: ChatMessageData) => props.chat.variant === 'user-user' || !isBubble(message)

function initial(participant: ChatParticipantData | undefined): string {
  return [
    ...chatParticipantName(participant, m.value).trim(),
  ][0]?.toUpperCase() ?? '?'
}
</script>

<template>
  <div class="hlx-chat" :data-variant="chat.variant" :data-start="chat.start">
    <div
      v-for="(message, index) in chat.messages"
      :key="message.id"
      class="hlx-chat-row"
      :data-side="sides[index]"
    >
      <span class="hlx-chat-avatar" aria-hidden="true">
        <img v-if="participantOf(message)?.avatar" :src="participantOf(message)!.avatar" alt="" loading="lazy">
        <template v-else>{{ initial(participantOf(message)) }}</template>
      </span>
      <div class="hlx-chat-message">
        <div v-if="showsName(message)" class="hlx-chat-author">
          {{ chatParticipantName(participantOf(message), m) }}
        </div>
        <!-- eslint-disable-next-line vue/no-v-html -- safe: see renderChatMarkdown -->
        <div :class="isBubble(message) ? 'hlx-chat-bubble' : 'hlx-chat-article'" class="hlx-chat-markdown" v-html="renderChatMarkdown(message.content)" />
      </div>
    </div>
  </div>
</template>
