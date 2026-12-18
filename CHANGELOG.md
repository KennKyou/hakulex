# 更新紀錄

`@hakulex/*` 的 23 個套件一起發布，用同一個版本號，所以共用這一份紀錄。由新到舊。

## 0.10.0 - 2026-12-18

### 新增

- **markdown**：讀寫 GitHub 的註腳。內文的 `[^size]` 讀成註腳，`[^size]: 說明` 不論寫在哪裡都集中成文件最後的一個註腳區塊（說明是純文字，粗體、連結等格式會變成一般文字；換行與分段保留）。以前沒開這個語法，`[^size]: 說明` 會被當成連結定義，內文的 `[^size]` 變成連到「說明」的連結。`documentToMarkdown` 在註腳區塊是文件最後一個區塊、沒有區塊 ID、名稱是字母數字時寫成 `[^size]` 與 `[^size]: 說明`，其他情況照舊寫成 `:footnote{ref=…}` 與 `:::footnote-section`，兩種都讀得懂。`checkMarkdown` 新增 `missing-footnote`：找出沒有說明的註腳記號（跳脫的 `\[^x]` 與 code 裡的不算）。

### 修正

- **markdown**：`:mention` 的 `platform` 可以寫平台名稱：`github`、`x`／`twitter`、`instagram`、`youtube`、`discord`、`telegram`、`threads`、`reddit`、`bilibili`（大小寫不拘），讀進來時換成提及儲存用的平台代碼（`GH`、`TW`、`IG`…），renderer 才會連到帳號。以前寫 `platform=github` 會原樣存下，畫面只剩沒有連結的 `@名字`。README 的範例也改成 `platform=GH`，並列出全部代碼。

## 0.9.0 - 2026-12-17

### 新增

- **markdown**：新套件 `@hakulex/markdown`，在文件 JSON 和 Markdown 之間雙向轉換，在 Node 和瀏覽器都能執行，不需要編輯器。`markdownToDocument(markdown)`、`documentToMarkdown(document)`、`checkMarkdown(markdown)`，都可以傳 `{ registry }`。特殊區塊用 generic directive 寫法，名稱與屬性就是 LiteXML 的標籤與屬性：`::::steps` 包 `:::step{#s1 title="…"}`、`::attachment{src=… name=…}`、`:::details{summary=…}`、`:::poll` 裡的 `::question[…]`／`::option[…]{#id}`、`:::chat` 裡的 `::participant`／`::message`、`:mention[…]{platform=… handle=…}`；標題與段落的區塊 ID 寫成 `{#blk_x}`，提示框用 GitHub 的 `> [!TIP]`。巢狀時外層冒號要比內層多；一般文字裡的冒號（`10:30`、`a:b`）照常是文字。Markdown 寫不出來的內容放進 ```` ```litexml ```` fence，所以每一種節點轉回來都不會少東西。`@hakulex/headless` 的 `$toMarkdown` 以前寫的 `::: steps`（冒號後有空格、內外層一樣多冒號）也讀得懂。`checkMarkdown` 回報不認得的區塊、沒關的區塊、關不到任何區塊的一行冒號、缺少的必要屬性、放錯位置的區塊與 litexml fence 裡的錯，附行與欄。
- **litexml**：匯出 `serializeToContent(document, registry)`（寫成文字之前的 LiteXML 元素）與 `renderXml(content)`。

## 0.8.0 - 2026-12-16

### 新增

- **renderer**：`RichRenderer` 新增 `linkIcon(href, host)`（`renderDocument` 的 `RenderOptions` 也有），讓網站在連到其他網站的連結前面放一個 icon，通常是該網站的 favicon：回傳圖片網址（經過 `isSafeImageSrc` 檢查）或 `null`。只對離站連結呼叫，站內路徑、`#錨點`、`doc:` 連結不受影響；輸出 `<img class="hlx-link-icon" alt="" width="16" height="16" loading="lazy" aria-hidden="true">`，放在連結文字前面。圖片由網站自己提供（例如建置時抓好存成自己的檔案），讀者不會向第三方 favicon 服務或被連到的網站送出請求。沒給時和以前一樣只有文字。新增匯出 `linkHost(href)` 與型別 `LinkIconResolver`；`RenderContext` 多了可省略的 `linkIcon(href)` 給自訂的連結 renderer 用。
- **renderer／editor／litexml**：對話區塊可以選擇從左邊或右邊開始。節點多了可省略的 `start: 'left' | 'right'`：第一則訊息放在這一邊，其餘訊息跟著左右鏡像（誰是氣泡、誰顯示名字不變）。沒有 `start` 時和以前一樣（使用者與助理：使用者在右；使用者之間：第二位在右）。編輯器的對話對話框多了「從哪邊開始」，沒選過時顯示目前第一則訊息所在的那一邊，選了才存。LiteXML 讀寫 `<chat start="right">`。新增匯出 `chatSides(chat)` 與型別 `ChatStart`。
- **renderer**：檔案區塊（附件）前面的 icon 依檔案格式顯示 Material Icon Theme 的彩色 icon：PDF、Word、試算表（xlsx／csv）、簡報、壓縮檔、圖片、SVG、影片、音訊、字型、EPUB、字幕、程式碼檔（沿用程式碼片段的對照表）等。先看 `ext`，再看檔名的副檔名、MIME 類型；都對不上時維持原本的線條 icon。renderer 與編輯器（共用 `FileView`）都適用，行內附件也一樣。新增匯出 `attachmentIcon(file)`、`attachmentIconName(file)`；新的 class `.hlx-file-icon--format` 保留 icon 自己的顏色。只打包用到的 icon（`scripts/build-file-icons.mjs` 從對照表產生）。

### 修正

- **style-token**：螢光標記（`<mark><span class="hlx-highlight">`）在深色模式看得清楚，也回到螢光筆的黃色。以前 `<mark>` 帶著瀏覽器預設的黃底，深色模式變成淺色字配亮黃底，幾乎看不到字。現在 `.hlx-root mark` 背景透明、文字顏色沿用，螢光由 `.hlx-highlight` 的刷色負責：淺色模式 `rgb(253 224 71 / 0.85)`，深色模式較深的半透明黃 `rgb(234 179 8 / 0.45)`（配淺色字對比約 6:1）。網站可用新的 `--hlx-host-color-highlight` 換成自己的顏色。

### 變更

- **editor／plugins／style-token**：補上過場，全部只在 `prefers-reduced-motion: no-preference` 下作用，只動 opacity、`scale`、高度與顏色（不碰 Floating UI 與對話框用來定位的 `transform`）：
  - 浮動工具列、斜線選單、@提及選單、連結面板、區塊工具列、提示框／引言工具列、圖表面板、站內文件建議清單：出現時淡入並從 97% 放大（140ms）。
  - 表格選單、區塊選單、固定工具列的下拉選單：開關都淡入淡出（Reka 會等關閉動畫結束才移除）。
  - 插入／編輯區塊的對話框：淡入並從 96% 放大，背景遮罩一起淡入（180ms）。
  - 閱讀頁的「展開全文」：巢狀文件與長程式碼展開、收合時高度平滑變化（`interpolate-size` 加 `max-height: max-content`，280ms；不支援的瀏覽器直接切換）。
  - 投票結果的長條：出現時從 0 長到比例，票數變動時平滑移動。
  - 小地方：複製按鈕的打勾彈入、程式碼片段分頁的底色、工具列與區塊把手按鈕的 hover 底色、區塊把手第一次出現、圖表提示框出現，都加上 120–160ms 的過場。
- **e2e**：Playwright 預設以 `reducedMotion: 'reduce'` 執行，量測不會量到動畫中途；測試過場本身的案例用 `page.emulateMedia` 打開。
- **style-token**：摺疊區塊（`<details class="hlx-details">`）展開與收合改成平滑的高度過場加淡入淡出，箭頭與內容同步轉動，summary 右邊的線與左側導引線用 transform 收放；renderer 和編輯器都適用。以前內容在第一格就整塊跳出（收合時則整塊消失），只有 padding 和箭頭慢慢動，收合時線條還要等約 370ms 才回來，看起來卡卡的。現在用 `::details-content` 與 `interpolate-size: allow-keywords`（展開 280ms、收合 200ms），不需要 JavaScript；沒有 JS、`prefers-reduced-motion: reduce`，或瀏覽器不支援 `::details-content`／`interpolate-size` 時，內容直接開合（箭頭與線條在允許動態時仍會轉動）。移除 `@property --hlx-details-progress`、`--hlx-details-content-progress` 與 `--hlx-details-line`、`--hlx-details-guide`；有自訂樣式讀這幾個變數的，改用 `.hlx-details[open]` 選擇器。`.hlx-details-body` 的 padding 固定為 `0.875em 0 1.25em calc(1.25rem + var(--hlx-space-sm))`。

## 0.7.0 - 2026-12-16

### 新增

- **renderer**：有區塊 ID（編輯器的 `@hakulex/plugin-block-id` 存在 `$.blockId`）的標題，多輸出一個 `<span id="block-<區塊 ID>" class="hlx-block-anchor" aria-hidden="true">`，放在標題最前面。標題改名後文字 slug 會變，但 `#block-<區塊 ID>` 不變，可以當作長期連結。標題本身的 `id`（文字 slug）和左側的錨點連結都照舊，舊連結不受影響。區塊 ID 只接受 1–64 個英數字、`_`、`-`；同一份文件裡重複的區塊 ID 只有第一個輸出；`headingIds: false` 時不輸出。新增匯出 `blockAnchorId(node)`，`RenderContext` 多了可省略的 `blockAnchorId(node)` 給自訂 renderer 用。
- **renderer**：匯出 `validateHref(href)`（`validateUrl` 接受的之外，也接受站內路徑、相對路徑、`#錨點`、`?查詢`）與 `isSiteHref(href)`（沒有自己的協定或主機、留在同一個網站的 href）。
- **editor**：工具列、浮動工具列和連結面板的網址欄接受站內路徑（`/docs/banner`、`./next`、`../faq`、`#錨點`、`?查詢`），照作者輸入的存下來。以前開頭的 `/` 會被去掉並補上 `https://`，`/website/banner` 會變成 `https://website/banner`。新增並從 `@hakulex/editor` 匯出 `validateLinkTarget(href)`（完整網址加上站內路徑，但不把 `hello` 這種單字當相對路徑），外掛的 `validate-url` 換成它就能輸入站內路徑；繼續用 `validateUrl` 時，站內路徑會顯示錯誤。編輯器核心的 `TOGGLE_LINK_COMMAND` 與「選取文字後貼上網址」改用同一套判斷（再加上 `doc:` 連結），所以貼上 `/docs/a` 也會變成連結。連結面板的網址欄從 `type="url"` 改成 `type="text"`（瀏覽器不把 `/docs/a` 當網址，會擋下表單）。連結原本的網址沒改時不再檢查，只改文字一定存得了。
- **editor**：`RichEditor` 新增 `docLinks`，讓連結指向網站的文件 ID。作者在網址欄輸入文字時列出網站符合的文件（`search(query)`），選到的存成 `doc:<文件 ID>` 或 `doc:<文件 ID>#<區塊 ID>`；`resolve(ref)`（選填）讓連結面板顯示連到哪篇，並用網站的網址開啟、複製。工具列、浮動工具列、連結面板都支援，網址欄是可用方向鍵操作的 combobox。匯出 `DocLinkSettings`、`DocLinkTarget`、`ResolvedDocLink`、`DocLinkSettingsKey`、`useDocLinkSettings`、`useDocLinkSearch`、`DocLinkSuggestions`、`docLinkFieldAttrs`、`docLinkHref`、`looksLikeAddress`，以及 renderer 的 `formatDocHref`、`parseDocHref`、`validateHref`、`isSiteHref`。沒有 `docLinks` 時畫面和以前一樣。
- **renderer**：`RichRenderer` 新增 `resolveDocLink`（`renderDocument` 的 `RenderOptions` 也有），把 `doc:` 連結換成讀者點的網址；回傳 `null` 或沒給時只顯示文字，回傳的網址一樣經過 `validateHref` 檢查。`RenderContext` 多了可省略的 `resolveHref(href)` 給自訂的連結 renderer 用。匯出 `DOC_LINK_SCHEME`、`formatDocHref`、`parseDocHref`、`resolveHref`、`validateLinkTarget`、`extractDocLinks(doc)`（列出文件裡所有的 `doc:` 連結，含巢狀內容）與型別 `DocLinkRef`、`DocLinkResolver`。
- **plugin-link-edit**：連到文件的連結顯示文件圖示與網站給的標題和網址；文件不在時顯示「找不到這份文件」，開啟和複製停用。⌘ 點擊連結改用存下來的網址（文件連結經由 `resolve`），不再用編輯器 DOM 上被 Lexical 換成 `about:blank` 的 href。

### 修正

- **renderer**：`link`、`autolink` 的站內連結不再變成純文字。以前只有 http(s)、mailto、tel 的完整網址會輸出 `<a>`，`/website/banner`、`./next`、`../faq`、`#忘記密碼`、`?page=2` 都變成 `<span>`；現在會輸出 `<a>`，站內連結不加 `rel`（保留 referrer），離站連結（包括 `//example.com` 這種）照舊加 `rel="noopener noreferrer"`。`javascript:`、`data:`、`vbscript:`、`file:` 等協定仍然擋下，夾 tab、換行、前導空白或控制字元的寫法也一樣，空白的網址也不輸出連結。完整網址的輸出和以前一模一樣。

## 0.6.0 - 2026-12-16

### 新增

- **renderer**：`RichRenderer` 新增 `imageSources` prop，讓網站替內文圖片與圖庫圖片加上 `srcset` 和 `sizes`，瀏覽器就能依螢幕寬度載入合適的尺寸。每張圖片會呼叫一次，參數是圖片的網址、寬高，以及它在哪裡：單張圖片（`kind: 'image'`，有設定時帶 `displayWidth` 百分比）或圖庫裡的一張（`kind: 'gallery'`，帶 `layout`、`perView` 與張數）。回傳 `{ srcset, sizes }`，或回傳 `undefined` 讓這張維持原樣；空字串不會加上去。`src`、寬高、點圖開啟（`onImageClick`）都不變。伺服器和瀏覽器要給同一個函式，hydration 才會一致。不給時和以前一模一樣；編輯器裡的圖片不受影響。匯出型別 `ImageSourcesResolver`、`ImageSourceRequest`、`ImageSources`。

### 變更

- 所有套件改用 Lexical 0.54（`lexical` 和 `@lexical/*` 從 `^0.53.0` 升到 `^0.54.0`，peer dependency 也是）。使用 hakulex 的專案要一起把 Lexical 升到 0.54。
- **editor**：跟著 Lexical 0.54，從 Markdown 匯入時，中日韓標點旁的 `**`、`*`、`~~` 照作者的意思讀，例如 `**你好。**世界` 現在是粗體，以前會留下字面上的星號。匯出照舊寫成嚴格 CommonMark 也讀得懂的 Markdown。

### 修正

- **editor**：Lexical 0.54 匯出 Markdown 時，只在 CommonMark 會讀成連結的地方跳脫 `[`。文字裡打的 `[^1]` 因此不再被跳脫，讀回來會變成註腳。現在一般文字裡看起來像註腳的 `[^…]` 會寫成 `\[^…]`，讀回來仍是文字；行內程式碼照原樣。

## 0.5.0 - 2026-12-08

### 新增

- **renderer**：讀者看得到的字（提示框的預設標題、圖表、圖庫、程式碼、投票、動態元件、Mermaid、影音、檔案、對話、註腳、標題錨點等），包括只有讀螢幕軟體會念的 `aria-label` 和 `title`，現在可以換語言。`RichRenderer` 新增三個 prop：
  - `locale`：讀者的語言。內建 `zh-TW`、`zh-CN`、`en`、`ja`、`ko` 五個字典。其他 locale 先看語言部分（`en-US` 用 `en`）；中文依文字或地區分：`zh-Hant`、`zh-HK`、`zh-MO` 和只寫 `zh` 用繁中，`zh-Hans`、`zh-CN`、`zh-SG` 用簡中；都對不到就用繁中。不給時和以前一模一樣，是繁中。
  - `messages`：只覆寫字典裡的幾個字，其餘照 `locale` 的字典。
  - `timeZone`：有 `locale` 時，投票截止時間用 `Intl.DateTimeFormat(locale)` 顯示在這個時區，並標出時區，預設 `UTC`。伺服器和瀏覽器要給同一個值，hydration 才會一致。沒有 `locale` 時，截止時間照舊寫成 `2026-12-31 16:00 UTC`。
- **renderer**：匯出型別 `RendererMessages`（字典的每一個字；含數字或名稱的是函式，例如 `pollTotal(votes)`、`chartSource(source)`、`mermaidError(reason)`，讓各語言自己決定語序）和 `RendererLocale`，以及內建字典 `RENDERER_MESSAGES`、`resolveRendererMessages(locale?, messages?)`（`RichRenderer` 用的同一套解析）、`rendererLocale(locale)`（locale 字串對到哪個內建字典）。網站可以用 `Partial<RendererMessages>` 檢查自己的覆寫。
- **renderer**：`renderDocument(doc, options)` 的 `RenderOptions` 新增 `messages`，傳 `resolveRendererMessages(...)` 的結果；自訂的 renderer 從 `RenderContext.messages` 取得同一個字典。不給時是繁中。
- **renderer**：有 `locale` 時，嵌入的 X 貼文依它決定 X 的介面語言；沒有時照舊讀 `<html lang>`。
- **renderer**：`chatParticipantName`、`embedLabel`、`renderEmbed`、`normalizeFileName`、`renderFootnoteSection` 多了可省略的 `messages` 參數，`renderFootnoteRef` 多了 `messages` 欄位，圖表的 `layoutChart`、`renderChartSvg`、`chartLegend`、`pieSlices`、`chartHover` 也是；不給時都是繁中，所以編輯器照舊。`CALLOUT_LABELS` 和 `EMBED_LABELS` 仍是繁中。

### 變更

- **renderer**：`RenderContext` 多了必填的 `messages`。只有自己組 `RenderContext` 去呼叫 renderer 函式的程式要補上（例如 `messages: RENDERER_MESSAGES['zh-TW']`）；經由 `renderDocument` 和 `RichRenderer` 的不受影響。

### 沒有翻譯的部分

- 作者寫的內容（文字、圖表標題和來源的內容、投票選項等）照原樣顯示。hakulex 的提示框沒有讓作者自訂標題的欄位，標題一律是類型名稱，會跟著 `locale` 換。
- 圖表 spec 驗證失敗時，錯誤卡片的標題（「無法顯示圖表」）會翻譯，但每一條問題的說明維持繁中：它們和編輯器共用，是寫給作者修正 spec 用的。
- 編輯器裡給作者看的字，以及圖庫版面和填滿方式的選項名稱（只出現在編輯器的圖庫對話框），維持繁中。
- 圖表的數字格式（千分位、小數）不跟著 `locale`。

### 修正

- **litexml**：圖表的 `spec` 是物件時（例如從資料庫讀出來、編輯器照原樣保存的圖表），寫出的 LiteXML 不再是空的 `<chart />`，而是把 spec 寫成 JSON。之前 AI 協作看不到這種圖表的內容，模型把它寫回來時，圖表會變成空的。讀回來的 `spec` 是 JSON 字串，`parseChartSource` 和編輯器本來就接受。
- **litexml**：圖表、Excalidraw 和動態元件的內容裡有 `]]>` 時，寫出再讀回不再被截斷。物件和動態元件的 `props` 轉成 JSON 時，`]]>` 寫成 `]]\u003e`（讀回來的值相同）；字串裡有 `]]>` 時，不包 CDATA，改寫成跳脫後的文字。沒有 `]]>` 的內容，輸出和以前一樣。
- **litexml**：`checkXml` 會回報 CDATA 外面的 `]]>`（XML 不允許，文字裡要寫成 `]]&gt;`）。CDATA 被內容裡的 `]]>` 提早結束時，留下的殘餘一定帶著它，所以模型寫出這種被截斷的 LiteXML 時，現在會被擋下來，不再被當成沒問題。

## 0.4.1 - 2026-11-25

### 修正

- **plugin-toolbar**：從工具列的「插入」選單插入數學式或行內數學式，又能用了。之前選單關閉時把焦點移回文件，剛打開的公式編輯框當成「點了外面」，套用空白內容，空的數學式就自己刪掉，看起來按下去沒反應。現在插入的東西自己拿走焦點時（例如公式編輯框），選單關閉後不再搶回；其他插入項目照舊回到文件。

## 0.4.0 - 2026-11-14

### 新增

- **editor**：`RichEditor` 新增 `pickImages`，讓作者從網站已有的圖片（例如媒體庫）選圖片插入或替換，不用重新上傳。編輯器不知道圖片在哪裡，只在插入圖片的對話框、圖庫和文件裡圖片的面板多一個按鈕（文字預設「選擇圖片」，可以用 `pickImagesLabel` 換掉），按下時呼叫網站給的函式。回傳的圖片和上傳的結果一樣檢查，`fileId` 照樣保存；插入時不再上傳，也不能用圖片編輯器編輯。在面板裡替換時，和上傳檔案替換一樣保留替代文字、圖說、顯示寬度和版面。網站的選擇畫面開著時，編輯器的對話框和面板不搶焦點、不處理 Esc 和點外面關閉；它們關閉時中止 `signal`。沒有給 `pickImages` 的網站，畫面和以前一樣。型別 `PickImages` 和 `PickImagesOptions` 一起匯出。
- **editor**：`RichEditor` 新增 `allowImageUrl`，預設 `true`。設成 `false` 時，插入圖片的對話框和圖庫都不提供網址輸入，文件裡圖片的面板只顯示網址、不能修改，給要求圖片都有 `fileId` 的網站用。它只管這三個地方：Markdown、貼上和 AI 協作仍然可以加入沒有 `fileId` 的圖片，必須每張都有時要在伺服器端檢查。

### 修正

- **editor**：圖庫對話框的「上傳圖片」和旁邊的「新增圖片」一樣大：高 28px、字重相同、上緣對齊，滑過時有底色，用鍵盤聚焦時有外框。之前它比較高、比較寬，字也比較細。

## 0.3.0 - 2026-11-13

### 新增

- **editor**：`uploadImage` 回傳的 `UploadedImage` 可以帶 `fileId`，也就是應用程式自己的檔案編號，用來追蹤文件用到了哪些檔案。上傳產生的圖片會把它存在節點的 `fileId`；圖庫對話框上傳的圖片存在 `images` 裡那一張的 `fileId`。只有非空字串會被存下。之後它和 `thumbhash` 一樣只被保存、不影響外觀：不編輯、複製貼上、只改替代文字、圖說、寬度或版面時都留著；換掉圖片網址時移除，除非換上的是另一次帶 `fileId` 的上傳。
- **litexml**：單張圖片和圖庫裡的 `img` 以 `file-id` 屬性讀寫 `fileId`，AI 協作改寫文件時不會弄丟它。
- **agent-core**：模型改寫含圖片的區塊時，圖片的 `fileId` 只在「編號和網址在文件裡本來就是同一張圖」的情況下保留。模型換了圖片的網址卻照抄 `file-id`，或自己寫了一個，那個編號會被拿掉，修改本身照常成為待審項目。

### 修正

- **litexml**：圖庫轉成 LiteXML 再讀回來時，每張圖的寬、高和 `thumbhash` 不再不見。之前只寫出網址和替代文字，所以讓 AI 改寫一個圖庫（哪怕只改一張圖的替代文字）並接受之後，整個圖庫的圖片都失去寬高，頁面載入時版面會跳動。0.2.0 就有這個問題。

## 0.2.0 - 2026-11-12

### 新增

四個新套件，合起來是「和 AI 一起改文件」：在聊天面板提出要求，AI 提議的修改顯示在編輯器裡，逐項接受或拒絕。可以操作的示範在 [hakulex.dev/ai](https://hakulex.dev/ai)，那裡的 AI 照劇本回應，沒有連到任何服務。

- **`@hakulex/agent-core`**：AI 協作的核心，不含畫面，也不依賴 Vue。模型看到的是整份文件的 LiteXML，用三個工具（新增、取代、刪除區塊）提出修改；修改先成為待審項目，接受之後才寫進文件。模型是你提供的一個函式，套件不接觸金鑰和服務的網址；內建 Claude 格式的轉接 `claudeModel` 和不連任何服務的 `scriptedModel`。
- **`@hakulex/plugin-agent`**：把待審的修改顯示在編輯器裡它要改的位置。文字的修改新舊合併成一段，劃掉的是拿掉的字、標色的是新加的；幾乎整段重寫的文字和表格這類區塊，改成舊的在上、新的在下。接受是一個復原步驟。
- **`@hakulex/agent-chat`**：聊天面板。顯示對話、思考過程和 AI 做了什麼，回覆逐段出現並且可以中止；編輯器裡選取的內容會跟著訊息送出。
- **`@hakulex/plugin-block-id`**：替每個最上層區塊加上不會變的編號，存在文件的 `$.blockId`。`plugin-agent` 自己會編號，不用另外裝這個外掛；它是給其他需要指出「哪一個區塊」的功能用的。
- **litexml**：新增 `checkXml`，回報一段 LiteXML 哪裡不合格式（寫壞的 XML、不認得的標籤、空的內容），而不是略過讀不懂的部分。

使用這些套件時，整份文件會送給你接的模型服務。

### 修正

- **plugin-floating-toolbar**、**plugin-link-edit**：裝了其中任何一個的編輯器，用鍵盤復原或重做時，Lexical 的開發版不再印出 `updateEditorSync` 的警告。`⌘K`（Ctrl+K）的行為不變。

## 0.1.1 - 2026-11-12

### 修正

- **renderer**：程式碼區塊和程式碼片段在語法上色完成的瞬間，每一行的元素不再被換成新的。之前如果剛好在這一瞬間按下滑鼠，那一下點擊會沒有反應；在編輯器裡就是點了程式碼片段卻沒有選取它。

### 變更

- 所有套件不再附型別的對照檔（`.d.ts.map`）。它們指向沒有一起發布的原始碼，本來就無法使用。型別檔（`.d.ts`）不受影響。

## 0.1.0 - 2026-11-12

第一個發布到 npm 的版本。

- 編輯器 `@hakulex/editor`、呈現元件 `@hakulex/renderer`、文件比較 `@hakulex/diff`，以及工具列、浮動工具列、斜線選單、提及、連結編輯、區塊把手、表格、圖片編輯、LiteXML 貼上等外掛。
- LiteXML 的讀寫和命令列工具、不需要瀏覽器的 `@hakulex/headless`、設計 token 和 Lexical 的 Vue 綁定。
- 樣式由使用者明確引入：每個有樣式的套件提供 `style.css`。
