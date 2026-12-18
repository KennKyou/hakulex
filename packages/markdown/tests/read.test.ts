import { createDefaultRegistry, serializeToXml } from '@hakulex/litexml'
import { describe, expect, it } from 'vitest'
import { markdownToDocument } from '../src'

const registry = createDefaultRegistry()

/** What the Markdown reads as, written as compact LiteXML. */
function read(markdown: string): string {
  return serializeToXml(markdownToDocument(markdown), registry, { compact: true }).slice('<doc>'.length, -'</doc>'.length)
}

describe('markdownToDocument', () => {
  it('reads a heading\'s block id and a doc: link', () => {
    expect(read('## 圖片尺寸 {#blk_size}\n\n見 [Banner](doc:doc_002#blk_size)。\n'))
      .toBe('<h2 id="blk_size">圖片尺寸</h2><p>見 <a href="doc:doc_002#blk_size">Banner</a>。</p>')
  })

  it('reads GitHub alerts and the alert directive alike', () => {
    expect(read('> [!TIP]\n> 先存成草稿。\n')).toBe('<alert type="tip"><p>先存成草稿。</p></alert>')
    expect(read(':::alert{type=tip}\n先存成草稿。\n:::\n')).toBe('<alert type="tip"><p>先存成草稿。</p></alert>')
    expect(read('> [!UNKNOWN]\n> 一般引言\n')).toBe('<blockquote>[!UNKNOWN]\n一般引言</blockquote>')
  })

  it('reads steps, with their ids and titles', () => {
    expect(read('::::steps\n:::step{#p1 title="打開"}\n點選單。\n:::\n:::step{#p2 title="儲存"}\n按儲存。\n:::\n::::\n'))
      .toBe('<steps><step id="p1" title="打開"><p>點選單。</p></step><step id="p2" title="儲存"><p>按儲存。</p></step></steps>')
  })

  it('reads attachments, link cards, details and galleries', () => {
    expect(read('::attachment{src="assets/a.pdf" name="報價單.pdf" size=1310}\n'))
      .toBe('<attachment src="assets/a.pdf" name="報價單.pdf" size="1310" />')
    expect(read('::link-card{url="https://example.com" title="範例"}\n'))
      .toBe('<link-card url="https://example.com" title="範例" />')
    expect(read(':::details{summary="可以改價格嗎？"}\n可以。\n:::\n'))
      .toBe('<details summary="可以改價格嗎？" open="false"><p>可以。</p></details>')
    expect(read(':::gallery{layout=grid}\n![一](1.png)\n![二](2.png)\n:::\n'))
      .toBe('<gallery layout="grid"><img src="1.png" alt="一" /><img src="2.png" alt="二" /></gallery>')
  })

  it('reads a poll and a chat', () => {
    expect(read(':::poll{poll-id=p1 mode=single}\n::question[有幫助嗎？]\n::option[有]{#yes}\n::option[沒有]{#no}\n:::\n'))
      .toBe('<poll poll-id="p1" mode="single"><question>有幫助嗎？</question><option id="yes">有</option><option id="no">沒有</option></poll>')
    expect(read(':::chat{variant=user-agent}\n::participant{#u kind=user name=Ken}\n::participant{#a kind=agent}\n::message[怎麼換？]{#m1 participant=u}\n::message[這樣換。]{#m2 participant=a}\n:::\n'))
      .toBe('<chat variant="user-agent"><participants><participant id="u" kind="user" name="Ken" /><participant id="a" kind="agent" /></participants><messages><message id="m1" participant="u">怎麼換？</message><message id="m2" participant="a">這樣換。</message></messages></chat>')
  })

  it('reads a platform written by name as its code, as mentions store it', () => {
    const cases: Array<[string, string]> = [
      ['github', 'GH'],
      ['GitHub', 'GH'],
      ['x', 'TW'],
      ['twitter', 'TW'],
      ['instagram', 'IG'],
      ['youtube', 'YT'],
      ['discord', 'DC'],
      ['telegram', 'TG'],
      ['threads', 'TH'],
      ['reddit', 'RD'],
      ['bilibili', 'BL'],
      ['gh', 'GH'],
    ]
    for (const [written, code] of cases)
      expect(read(`:mention[Ken]{platform=${written} handle=KennKyou}\n`)).toBe(`<p><mention platform="${code}" handle="KennKyou">Ken</mention></p>`)
    // A platform hakulex has no name for stays as written.
    expect(read(':mention[Ken]{platform=mastodon handle=ken}\n')).toBe('<p><mention platform="mastodon" handle="ken">Ken</mention></p>')
  })

  it('reads mentions and leaves colons in prose as they are', () => {
    expect(read('問 :mention[Ken]{platform=GH handle=KennKyou}，10:30 與 a:b、note:Click、:unknown[x]{y=1}\n'))
      .toBe('<p>問 <mention platform="GH" handle="KennKyou">Ken</mention>，10:30 與 a:b、note:Click、:unknown[x]{y=1}</p>')
  })

  it('reads standard Markdown', () => {
    expect(read('- 一\n  - 一之一\n- 二\n\n待辦：\n\n- [x] 完成\n- [ ] 還沒\n\n3. 三\n4. 四\n'))
      .toBe('<ul><li>一</li><li><ul><li>一之一</li></ul></li><li>二</li></ul><p>待辦：</p><ul type="check"><li checked="true">完成</li><li checked="false">還沒</li></ul><ol><li>三</li><li>四</li></ol>')
    expect(read('| 裝置 | 尺寸 |\n| --- | --- |\n| 桌機 | **1920** |\n'))
      .toBe('<table><tr><th><p>裝置</p></th><th><p>尺寸</p></th></tr><tr><td><p>桌機</p></td><td><p><b>1920</b></p></td></tr></table>')
    expect(read('見 [文件][doc]。\n\n[doc]: https://example.com "範例"\n'))
      .toBe('<p>見 <a href="https://example.com" title="範例">文件</a>。</p>')
    expect(read('```ts {#blk_c}\nconst a = 1\n```\n\n```mermaid\ngraph TD\n```\n'))
      .toBe('<codeblock id="blk_c" lang="ts">const a = 1</codeblock><mermaid>graph TD</mermaid>')
  })

  it('reads the Markdown hakulex wrote before', () => {
    expect(read('::: steps\n::: step{title="一"}\n內容\n:::\n:::\n\n::: warning\n小心\n:::\n\n::: details{summary="更多"}\n內容\n:::\n'))
      .toMatch(/^<steps><step id="[^"]+" title="一"><p>內容<\/p><\/step><\/steps><banner type="warning"><p>小心<\/p><\/banner><details summary="更多" open="false"><p>內容<\/p><\/details>$/)
  })

  it('reads GitHub footnotes into one section at the end, wherever their text was written', () => {
    expect(read('桌機[^size]，手機[^Phone]。\n\n[^size]: 1920 × 600\n    第二行\n\n    第二段 **粗體**\n\n## 下一節\n\n> 引言\n>\n> [^Phone]: 寬 750\n'))
      .toBe('<p>桌機<footnote ref="size" />，手機<footnote ref="Phone" />。</p><h2>下一節</h2><blockquote>引言</blockquote><footnote-section><def ref="size">1920 × 600\n第二行\n\n第二段 粗體</def><def ref="Phone">寬 750</def></footnote-section>')
  })

  it('reads a footnote mark without its text as text, and the footnote directives as before', () => {
    expect(read('沒有說明[^missing]。\n')).toBe('<p>沒有說明[^missing]。</p>')
    expect(read('a:footnote{ref="1"}\n\n:::footnote-section\n::def[說明]{ref="1"}\n:::\n'))
      .toBe('<p>a<footnote ref="1" /></p><footnote-section><def ref="1">說明</def></footnote-section>')
  })

  it('keeps LiteXML from a litexml fence as it is', () => {
    expect(read('```litexml\n<banner type="tip"><p>提示</p></banner>\n```\n'))
      .toBe('<banner type="tip"><p>提示</p></banner>')
  })
})
