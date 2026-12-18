# @hakulex/markdown

在文件 JSON 和 Markdown 之間雙向轉換。步驟、提示框、附件這些特殊區塊用 directive 寫法（`:::steps`、`::attachment{…}`），轉回來不會少東西。在 Node 和瀏覽器都能執行，不需要編輯器。

[hakulex](https://hakulex.dev) 的一部分：給 Vue 3 的富文本編輯器，建立在 Lexical 上。這個套件的說明和可以操作的範例在 [hakulex.dev/packages/markdown](https://hakulex.dev/packages/markdown)。

## 安裝

```bash
pnpm add @hakulex/markdown lexical
```

## 使用

範例裡的 `./documents` 是你自己的文件 JSON，也就是編輯器的 `v-model` 存下來的內容。

```vue
<script setup lang="ts">
import { documentToMarkdown } from '@hakulex/markdown'
import { article } from './documents'

const markdown = documentToMarkdown(article)
</script>

<template>
  <pre>{{ markdown }}</pre>
</template>
```

反過來讀 Markdown，並先檢查有沒有寫錯：

```ts
import { checkMarkdown, markdownToDocument } from '@hakulex/markdown'

const problems = checkMarkdown(markdown)
if (problems.length === 0)
  editorState.value = markdownToDocument(markdown)
```

| 函式 | 做什麼 |
| --- | --- |
| `markdownToDocument(markdown)` | Markdown 轉成文件 JSON |
| `documentToMarkdown(document)` | 文件 JSON 轉成 Markdown，`markdownToDocument` 讀回來是同一份文件 |
| `checkMarkdown(markdown)` | 找出寫錯的地方，回傳問題清單；空陣列表示沒有問題 |

三個函式都可以傳 `{ registry }`，用自己的 LiteXML registry（見 [`@hakulex/litexml`](https://hakulex.dev/packages/litexml)）讀寫區塊，預設是 `createDefaultRegistry()`。

## 寫法

一般內容照標準 Markdown（CommonMark），加上 GFM 的表格、刪除線、待辦清單與註腳。特殊區塊用 [generic directive](https://talk.commonmark.org/t/generic-directives-plugins-syntax/444) 寫法，名稱和屬性就是 LiteXML 的標籤和屬性，學過 LiteXML 不用再學一套：

- `:::名稱{屬性}` 到 `:::`：裡面放其他內容的區塊，例如步驟、Banner、折疊。
- `::名稱[文字]{屬性}`：自己一行的區塊，例如附件、連結卡片、投票選項。
- `:名稱[文字]{屬性}`：段落裡的元素，例如提及。

屬性的值有空白或特殊字元時加引號：`{title="打開 Banner 管理"}`。`#xxx` 是 `id` 的簡寫。

| 內容 | Markdown |
| --- | --- |
| 標題的段落 ID | `## 圖片尺寸 {#blk_banner_size}` |
| 段落的段落 ID | 段落最後加 `{#blk_x}` |
| 連到其他文件 | `[Banner 的尺寸](doc:doc_002#blk_banner_size)` |
| 提示框 | `> [!TIP]` 開頭的引言（GitHub 的寫法，`NOTE`、`TIP`、`IMPORTANT`、`WARNING`、`CAUTION`）；也可以寫 `:::alert{type=tip}` |
| Banner | `:::banner{type=warning}` … `:::` |
| 折疊 | `:::details{summary="可以改價格嗎？"}` … `:::` |
| 步驟 | 外層 `::::steps`，每一步 `:::step{#s1 title="打開商品管理"}` … `:::` |
| 附件 | `::attachment{src="assets/a.pdf" name="報價單.pdf" size=1310}` |
| 連結卡片 | `::link-card{url="https://example.com" title="範例"}` |
| 圖片 | `![說明](assets/a.png "圖說")`；有寬高等屬性時 `::img{src=… width=1200 height=675}` |
| 圖庫 | `:::gallery{layout=grid}`，裡面一行一張圖片 |
| 投票 | `:::poll{poll-id=p1 mode=single}`，裡面 `::question[問題]`、`::option[選項]{#o1}` |
| 對話 | `:::chat{variant=user-agent}`，裡面 `::participant{#u1 kind=user name=Ken}`、`::message[內容]{participant=u1}` |
| 提及 | `:mention[Ken]{platform=GH handle=KennKyou}`：`platform` 是平台代碼（`GH`、`TW`、`IG`、`YT`、`DC`、`TG`、`TH`、`RD`、`BL`），也可以寫名稱（`github`、`x`、`twitter`、`instagram`、`youtube`、`discord`、`telegram`、`threads`、`reddit`、`bilibili`，大小寫不拘），讀取時換成代碼 |
| 底線、上下標、螢光、防雷 | `:u[…]`、`:sup[…]`、`:sub[…]`、`:mark[…]`、`:spoiler[…]` |
| Mermaid、數學式 | ```` ```mermaid ````、```` ```math ```` |
| 註腳 | 內文寫 `[^size]`，另起一行寫 `[^size]: 說明`（GitHub 的寫法） |

一個例子：

````markdown
## 上架步驟 {#blk_product_steps}

::::steps
:::step{#p1 title="打開商品管理"}
在左側選單點「商品 › 商品管理」。
:::
:::step{#p2 title="填寫基本資料"}
輸入名稱、售價與庫存。
:::
::::

> [!TIP]
> 還沒準備好的商品可以先存成「草稿」。

::attachment{src="assets/content-template.docx" name="商品說明範本.docx"}
````

幾條規則：

1. **巢狀的區塊，外層的冒號要比內層多**（`::::steps` 包 `:::step`）。冒號一樣多時，內層的 `:::` 會先把外層關掉；`checkMarkdown` 會指出這種情況。
2. **一般文字裡的冒號照常寫**：`10:30`、`a:b`、`note:Click` 都是文字。只有段落元素的名稱（`mention`、`u`、`sup`、`spoiler`……）接著 `[` 或 `{` 才是元素，其他的一律當文字。
3. **區塊裡只有文字的**（投票的問題和選項、對話訊息、程式碼片段的檔案），一行寫在 `[…]` 裡；多行時在區塊裡放一個 code fence。
4. **其他 LiteXML 區塊**（格線、巢狀文件、圖表、Excalidraw……）用同一條規則寫：`:::名稱{屬性}`。Markdown 真的寫不出來的內容，`documentToMarkdown` 會用 ```` ```litexml ```` code fence 原樣放 LiteXML，讀取時交給 LiteXML，所以轉回來不會少東西。
5. **註腳照 GitHub 的寫法**：`[^名稱]: 說明` 寫在哪裡都可以，讀進來會集中成文件最後的一個註腳區塊，網站也顯示在文末。說明只存純文字：`**粗體**`、連結這類格式會變成一般文字；換行和空一行分段會保留，續行要縮排四格。內文的 `[^名稱]` 沒有對應的說明時只是文字，`checkMarkdown` 會指出來；不是註腳的文字寫成 `\[^名稱]`。`documentToMarkdown` 在註腳區塊是文件最後一個區塊時寫成 GitHub 的寫法，其他情況（例如區塊在文件中間）寫成 `:::footnote-section`，裡面 `::def[說明]{ref=名稱}`，內文是 `:footnote{ref=名稱}`，一樣讀得懂。
6. **舊的寫法也讀得懂**：`@hakulex/headless` 的 `$toMarkdown` 寫的 `::: steps`（冒號後有空格、內外層一樣多冒號）、`::: warning` 這種 Banner，讀取時會自動換成上面的寫法。

## 檢查

`markdownToDocument` 讀取時很寬鬆：不認得的區塊照樣讀、讀不懂的地方當成文字，不會報錯。要知道一段 Markdown 哪裡寫錯（例如檢查人或模型寫的文件），用 `checkMarkdown`：

```ts
import { checkMarkdown } from '@hakulex/markdown'

checkMarkdown('::attachment{name="a.pdf"}')
// [{ kind: 'missing-attribute', name: 'attachment', line: 1, column: 1, index: 0,
//    message: 'attachment needs a src attribute, such as ::attachment{src="…"}.' }]
```

`kind` 有這幾種：

| kind | 意思 |
| --- | --- |
| `unknown-block` | 不是 LiteXML 的區塊名稱 |
| `unclosed` | `:::` 區塊沒有關 |
| `stray-fence` | 一行冒號沒有關到任何區塊，通常是內外層冒號一樣多 |
| `missing-attribute` | 缺少必要的屬性，例如附件的 `src` |
| `misplaced` | 放錯位置，例如 `:::step` 不在 `steps` 裡 |
| `invalid-content` | 只放文字的區塊放了其他內容 |
| `litexml` | ```` ```litexml ```` 裡的 LiteXML 有錯（`checkXml` 的結果） |
| `missing-footnote` | 註腳記號 `[^名稱]` 沒有 `[^名稱]: …` 的說明，`name` 是註腳的名稱 |

`line`、`column` 從 1 算起，`index` 是在文字裡的位置（從 0 算起）。

## 授權

[MIT](./LICENSE)
