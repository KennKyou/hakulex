/** A language the renderer has its own dictionary for. */
export type RendererLocale = 'zh-TW' | 'zh-CN' | 'en' | 'ja' | 'ko'

/**
 * Everything the renderer itself says to readers, including what only screen readers hear
 * (`aria-label`, `title`). What authors wrote is shown as it is and is not in here. Entries with
 * a number or a name in them are functions, so each language puts the parts in its own order.
 */
export interface RendererMessages {
  /** Default titles of callouts whose author gave none. */
  calloutNote: string
  calloutTip: string
  calloutImportant: string
  calloutWarning: string
  calloutCaution: string

  /** What a chart is called when it has no title of its own. */
  chartLabel: string
  chartShowChart: string
  chartShowData: string
  chartEmpty: string
  /** The plot's label: it takes focus and the arrow keys step through the values. */
  chartPlotLabel: string
  chartSource: (source: string) => string
  chartTotal: string
  /** The pie slice that gathers the smallest rows. */
  chartOthers: string
  /** That slice when hovered, with how many rows it gathers. */
  chartOthersCount: (label: string, count: number) => string
  /** A unit too long to stand by every tick, said once above the axis. */
  chartUnit: (unit: string) => string
  /** Heads the card a chart shows when its spec is not valid. */
  chartError: string
  /** Joins the parts read out for a hovered value. */
  listSeparator: string

  galleryPrevious: string
  galleryNext: string
  imageInvalid: string

  expand: string
  collapse: string
  /** A collapsed nested document's button. */
  expandAll: string
  copy: string
  copied: string
  copyCode: string
  codeBlock: string
  codeSnippet: string
  /** Label of a snippet's file tabs. */
  snippetFiles: string

  headingAnchor: string
  /** What a link that is not a known embed is called. */
  link: string
  linkCardUnavailable: string
  embedTweet: string
  embedGithubFile: string
  githubView: string

  footnoteRef: (label: string) => string
  footnoteBack: (number: number) => string

  pollVote: string
  pollChangeVote: string
  pollSingle: string
  pollMultiple: string
  pollTotal: (votes: number) => string
  /** `date` is already formatted; it is shown inside a `<time>`. */
  pollClosesAt: (date: string) => string
  pollClosed: string
  pollFailed: string
  pollLoadError: string
  loading: string

  dynamicLabel: string
  dynamicLoading: string
  dynamicEmpty: string
  dynamicUnsafe: string
  dynamicNotAllowed: string
  dynamicFailed: string
  dynamicCors: string
  retry: string

  mermaidLabel: string
  mermaidSource: string
  mermaidError: (reason: string) => string
  mermaidLoading: string

  videoDownload: string
  videoUnplayable: string
  fileUnavailable: string
  /** A file with no name of its own. */
  fileUnnamed: string

  chatUnknown: string
  chatAgent: string
  chatUser: string
}
