# @hakulex/renderer

把文件 JSON 呈現成 Vue 元件，可以在伺服器端執行，不需要 Lexical。

[hakulex](https://hakulex.dev) 的一部分：給 Vue 3 的富文本編輯器，建立在 Lexical 上。這個套件的說明和可以操作的範例在 [hakulex.dev/packages/renderer](https://hakulex.dev/packages/renderer)。

## 安裝

```bash
pnpm add @hakulex/renderer @hakulex/style-token vue
```

## 樣式

文件內容的樣式在 `@hakulex/style-token`，在應用程式的進入點引入一次：

```ts
import '@hakulex/style-token/style.css'
```

## 使用

範例裡的 `./documents` 是你自己的文件 JSON，也就是編輯器的 `v-model` 存下來的內容。

```vue
<script setup lang="ts">
import { RichRenderer } from '@hakulex/renderer'
import { article } from './documents'
</script>

<template>
  <RichRenderer :value="article" variant="article" />
</template>
```

## 連結與錨點

- 連結：http(s)、mailto、tel 的完整網址，以及站內路徑（`/docs/a`、`./next`、`../faq`）、`#錨點`、`?查詢` 都會輸出 `<a>`。其他協定（例如 `javascript:`）只顯示文字。離站連結加 `rel="noopener noreferrer"`，站內連結不加。
- 連到文件（`doc:` 連結）：編輯器可以用文件 ID 存連結，寫成 `doc:<文件 ID>` 或 `doc:<文件 ID>#<區塊 ID>`。網站用 `resolve-doc-link` 把它換成讀者點的網址；文件不在了就回傳 `null`，連結只顯示文字。沒給 `resolve-doc-link` 時，`doc:` 連結也只顯示文字。回傳的網址一樣會經過檢查，回傳 `javascript:` 之類的不會變成連結。`extractDocLinks(doc)` 列出一份文件裡所有的 `doc:` 連結（包括巢狀內容裡的），可以拿來檢查死連結或建立反向連結。

  ```vue
  <RichRenderer
    :value="article"
    :resolve-doc-link="({ docId, blockId }) => {
      const path = pathOf(docId) // 你的網站：文件 ID → 路徑，找不到時回傳 undefined
      return path ? `${path}${blockId ? `#block-${blockId}` : ''}` : null
    }"
  />
  ```

- 標題錨點：標題的 `id` 是文字 slug（`忘記密碼`、重名時 `注意事項-2`）。有區塊 ID 的標題另外在最前面放一個 `<span id="block-<區塊 ID>">`，標題改名後仍然有效，適合用在要長期保存的連結。用 `:has(> .hlx-block-anchor:target)` 可以替被指到的標題加樣式。`:heading-ids="false"` 時兩種都不輸出。

## 語言

渲染器自己顯示的字（提示框的預設標題、按鈕、`aria-label` 等）預設是繁體中文。用 `locale` 換成讀者的語言，內建 `zh-TW`、`zh-CN`、`en`、`ja`、`ko`；用 `messages` 只改其中幾個字。作者寫的內容不會被翻譯。

```vue
<script setup lang="ts">
import type { RendererMessages } from '@hakulex/renderer'
import { RichRenderer } from '@hakulex/renderer'
import { article } from './documents'

const messages: Partial<RendererMessages> = {
  calloutNote: 'ノート',
  pollTotal: votes => `${votes} 人が投票`,
}
</script>

<template>
  <RichRenderer :value="article" locale="ja" :messages="messages" time-zone="Asia/Tokyo" />
</template>
```

伺服器渲染時，伺服器和瀏覽器要給同一組 `locale`、`messages` 和 `time-zone`，hydration 才會一致。`timeZone` 只影響有 `locale` 時投票截止時間的顯示，預設 `UTC`。不用元件、直接呼叫 `renderDocument` 時，傳 `{ messages: resolveRendererMessages(locale, messages) }`。

## 授權

[MIT](./LICENSE)
