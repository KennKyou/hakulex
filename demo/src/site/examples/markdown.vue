<script setup lang="ts">
import { markdownToDocument } from '@hakulex/markdown'
import { RichRenderer } from '@hakulex/renderer'

const markdown = `## 上架步驟

::::steps
:::step{title="打開商品管理"}
在左側選單點「商品 › 商品管理」。
:::
:::step{title="填寫基本資料"}
輸入**名稱**、售價與庫存。
:::
::::

> [!TIP]
> 還沒準備好的商品可以先存成「草稿」。
`

const document = markdownToDocument(markdown)
</script>

<template>
  <RichRenderer :value="document" variant="article" />
</template>
