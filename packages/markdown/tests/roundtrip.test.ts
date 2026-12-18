import type { SerializedEditorState } from 'lexical'
import { createDefaultRegistry, deserializeFromXml, serializeToXml } from '@hakulex/litexml'
import { describe, expect, it } from 'vitest'
import { documentToMarkdown, markdownToDocument } from '../src'

const registry = createDefaultRegistry()

/** Every node LiteXML has, as in `@hakulex/litexml`'s own round-trip test. */
const EVERY_NODE_XML = '<doc>\n  <img src="https://x.test/a.png" alt="圖" width="800" height="600" caption="說明" thumbhash="abc" accent="#112233" display-width="60" layout="float-left" />\n  <video src="https://x.test/v.mp4" poster="https://x.test/p.jpg" />\n  <attachment src="https://x.test/f.pdf" name="報告.pdf" size="2048" mime-type="application/pdf" ext="pdf" display="inline" />\n  <link-card url="https://github.com/a/b" source="github" title="a/b" description="desc" favicon="https://x.test/f.ico" image="https://x.test/i.png" />\n  <embed url="https://www.youtube.com/watch?v=x" source="youtube" />\n  <codeblock lang="ts">const a = 1 &lt; 2 &amp;&amp; b\n# not md</codeblock>\n  <mermaid>graph TD\n  A--&gt;B</mermaid>\n  <math display="block">\\int_0^1 x\\,dx</math>\n  <p>x <math color="#ff0000">a^2</math> <mention platform="GH" handle="octocat">Octocat</mention> <tag>標籤</tag><comment>註解</comment><spoiler>雷</spoiler><ruby rt="かん">漢</ruby><footnote ref="1" /></p>\n  <alert type="warning">\n    <p>小心</p>\n  </alert>\n  <banner type="tip">\n    <p>提示</p>\n  </banner>\n  <details summary="更多" open="true">\n    <p>內容</p>\n  </details>\n  <nested-doc>\n    <p>巢狀</p>\n  </nested-doc>\n  <grid cols="2" gap="16px">\n    <cell>\n      <p>左</p>\n    </cell>\n    <cell>\n      <p>右</p>\n    </cell>\n  </grid>\n  <steps>\n    <step id="s_one" title="第一步">\n      <p>做這個</p>\n    </step>\n    <step id="s_two" title="第二步">\n      <p>再做那個</p>\n    </step>\n  </steps>\n  <gallery layout="grid" aspect="4:3" fit="contain" max-item-height="320"><img src="https://x.test/1.png" alt="一" width="100" height="80" /><img src="https://x.test/2.png" alt="二" /></gallery>\n  <code-snippet>\n    <file name="a.ts" lang="ts">export const a = 1</file>\n    <file name="b.css" lang="css">a { color: red }</file>\n  </code-snippet>\n  <chart><![CDATA[{"type":"bar","data":[1,2]}\n<&>]]></chart>\n  <chat variant="user-agent">\n    <participants>\n      <participant id="p_u" kind="user" name="我" avatar="https://x.test/u.png" />\n      <participant id="p_a" kind="agent" name="助理" />\n    </participants>\n    <messages>\n      <message id="m_1" participant="p_u">你好</message>\n      <message id="m_2" participant="p_a">**哈囉**</message>\n    </messages>\n  </chat>\n  <poll poll-id="p_poll1" mode="multiple" close-at="2026-12-01" show-results="after-vote">\n    <question>哪個？</question>\n    <option id="o_a">A</option>\n    <option id="o_b">B</option>\n  </poll>\n  <dynamic url="https://x.test/widget.js" initial-height="240"><![CDATA[{"a":1,"b":"<x>"}]]></dynamic>\n  <footnote-section>\n    <def ref="1">註腳內容</def>\n  </footnote-section>\n  <excalidraw><![CDATA[{"elements":[]}]]></excalidraw>\n  <blockquote rich="true">\n    <p>無出處</p>\n  </blockquote>\n</doc>\n'

/** What Markdown has a form of its own for, and text that looks like Markdown. */
const STANDARD_XML = `<doc>
  <h1>標題</h1>
  <h2 id="blk_size">圖片尺寸</h2>
  <h3 id="blk_x">有 <b>粗體</b> 的標題</h3>
  <p id="blk_p">有段落 ID 的段落</p>
  <p>普通 <b>粗體</b> <i>斜體</i> <s>刪除</s> <u>底線</u> <code>code</code> <sub>下</sub> <sup>上</sup> <mark>標記</mark> <b><i>粗斜</i></b> <b>粗 </b>尾</p>
  <p>連到 <a href="doc:doc_002#blk_banner_size">Banner 的尺寸</a>、<a href="https://example.com" title="範例">外部</a>、<a href="/website/banner">站內</a>、<a href="https://x.test" target="_blank" rel="noopener">新分頁</a></p>
  <p>時間 10:30，比例 a:b，網址 https://example.com，冒號 :mention[假的]{a=1} 與 :b 與 note:Click</p>
  <p>像 Markdown 的文字：*星號* _底線_ [方括號] # 井號 1. 數字 - 減號 &gt; 大於 \\ 反斜線 \`反引號\` ~~波浪~~ | 直線</p>
  <p>結尾像 ID 的文字 {#not_an_id}</p>
  <p>第一行<br />第二行</p>
  <p></p>
  <hr />
  <blockquote>一段引言</blockquote>
  <blockquote>[!NOTE] 看起來像提示</blockquote>
  <ul>
    <li>一</li>
    <li>二</li>
    <li>
      <ul>
        <li>二之一</li>
      </ul>
    </li>
    <li>三</li>
  </ul>
  <ol>
    <li>第一</li>
    <li>第二</li>
  </ol>
  <ul type="check">
    <li checked="true">做完</li>
    <li checked="false">還沒</li>
  </ul>
  <table>
    <tr><th><p>裝置</p></th><th><p>尺寸</p></th></tr>
    <tr><td><p>桌機</p></td><td><p><b>1920</b> × 600</p></td></tr>
    <tr><td><p>手機</p></td><td><p></p></td></tr>
  </table>
  <codeblock lang="mermaid">graph TD</codeblock>
  <codeblock>no language</codeblock>
  <codeblock lang="md" id="blk_code">\`\`\`
inner fence
\`\`\`</codeblock>
  <alert type="tip">
    <p>提示的第一段</p>
    <p>第二段</p>
  </alert>
  <alert type="caution" id="blk_alert">
    <p>有 ID 的提示</p>
  </alert>
  <alert type="note">
    <ul><li>以清單開頭</li></ul>
  </alert>
  <banner type="warning">
    <p>Banner</p>
  </banner>
  <details summary="含 &quot;引號&quot; 與 } 的摘要" open="false">
    <p>內容</p>
    <steps>
      <step id="s1" title="巢狀步驟">
        <p>步驟內容</p>
        <alert type="warning"><p>步驟裡的提示</p></alert>
      </step>
    </steps>
  </details>
  <img src="assets/banner.png" alt="Banner 畫面" caption="說明" />
  <img src="assets/plain.png" />
  <attachment src="assets/a b.pdf" name="報價單 (最終).pdf" size="1310" />
  <poll poll-id="p1" mode="single">
    <question>這篇文件有 *幫助* 嗎？</question>
    <option id="yes">有幫助 [1]</option>
    <option id="no">沒有幫助</option>
  </poll>
  <chat variant="user-user" start="right">
    <participants>
      <participant id="u1" kind="user" name="Ken" />
      <participant id="u2" kind="user" name="Ann" />
    </participants>
    <messages>
      <message id="m1" participant="u1">一行</message>
      <message id="m2" participant="u2">第一行
第二行</message>
    </messages>
  </chat>
</doc>
`

/** Footnotes, which Markdown writes as GitHub does when it can, and as directives when it can't. */
const FOOTNOTE_XML = `<doc>
  <p>桌機<footnote ref="size" />，手機<footnote ref="Phone" />，沒有說明的<footnote ref="nowhere" />，字面的 [^size]</p>
  <footnote-section>
    <def ref="early">寫在中間的註腳</def>
  </footnote-section>
  <p>中間<footnote ref="early" /></p>
  <footnote-section>
    <def ref="size">1920 × 600
第二行

# 像標題的第二段 *星號*</def>
    <def ref="Phone">寬 750</def>
  </footnote-section>
</doc>
`

function roundTrip(xml: string): { markdown: string, before: string, after: string } {
  const document = deserializeFromXml(xml, registry)
  const markdown = documentToMarkdown(document)
  const back = markdownToDocument(markdown)
  return {
    markdown,
    before: serializeToXml(document, registry),
    after: serializeToXml(back, registry),
  }
}

describe('a document comes back from Markdown unchanged', () => {
  it('with every node LiteXML has', () => {
    const { before, after } = roundTrip(EVERY_NODE_XML)
    expect(after).toBe(before)
  })

  it('with what Markdown writes in its own syntax', () => {
    const { markdown, before, after } = roundTrip(STANDARD_XML)
    expect(after).toBe(before)
    expect(markdown).toMatchSnapshot()
  })

  it('with footnotes, as GitHub writes them when the section ends the document', () => {
    const { markdown, before, after } = roundTrip(FOOTNOTE_XML)
    expect(after).toBe(before)
    expect(markdown).toBe([
      '桌機[^size]，手機[^Phone]，沒有說明的:footnote{ref="nowhere"}，字面的 \\[^size]',
      '',
      ':::footnote-section',
      '::def[寫在中間的註腳]{ref="early"}',
      ':::',
      '',
      '中間:footnote{ref="early"}',
      '',
      '[^size]: 1920 × 600',
      '    第二行',
      '',
      '    \\# 像標題的第二段 \\*星號\\*',
      '[^Phone]: 寬 750',
      '',
    ].join('\n'))
  })

  it('as JSON too', () => {
    const document = deserializeFromXml(STANDARD_XML, registry) as SerializedEditorState
    expect(markdownToDocument(documentToMarkdown(document))).toEqual(document)
  })
})
