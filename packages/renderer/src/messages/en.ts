import type { RendererMessages } from './types'

/** English. */
export const en: RendererMessages = {
  calloutNote: 'Note',
  calloutTip: 'Tip',
  calloutImportant: 'Important',
  calloutWarning: 'Warning',
  calloutCaution: 'Caution',

  chartLabel: 'Chart',
  chartShowChart: 'Show chart',
  chartShowData: 'Show data',
  chartEmpty: 'No data yet',
  chartPlotLabel: 'Chart values. Use the arrow keys to step through them',
  chartSource: source => `Source: ${source}`,
  chartTotal: 'Total',
  chartOthers: 'Other',
  chartOthersCount: (label, count) => `${label} (${count} ${count === 1
    ? 'item'
    : 'items'})`,
  chartUnit: unit => `Unit: ${unit}`,
  chartError: 'Can’t display this chart',
  listSeparator: ', ',

  galleryPrevious: 'Previous image',
  galleryNext: 'Next image',
  imageInvalid: 'Can’t display this image',

  expand: 'Expand',
  collapse: 'Collapse',
  expandAll: 'Show all',
  copy: 'Copy',
  copied: 'Copied',
  copyCode: 'Copy code',
  codeBlock: 'Code block',
  codeSnippet: 'Code snippet',
  snippetFiles: 'Files',

  headingAnchor: 'Link to this heading',
  link: 'Link',
  linkCardUnavailable: 'No preview · You can still open it',
  embedTweet: 'Post on X',
  embedGithubFile: 'GitHub file',
  githubView: 'View on GitHub',

  footnoteRef: label => `Footnote ${label}`,
  footnoteBack: number => `Back to reference ${number}`,

  pollVote: 'Vote',
  pollChangeVote: 'Change vote',
  pollSingle: 'Choose one',
  pollMultiple: 'Choose any',
  pollTotal: votes => `${votes} ${votes === 1
    ? 'vote'
    : 'votes'}`,
  pollClosesAt: date => `Closes ${date}`,
  pollClosed: 'Closed',
  pollFailed: 'Your vote didn’t go through. Please try again.',
  pollLoadError: 'Can’t load the results.',
  loading: 'Loading…',

  dynamicLabel: 'Interactive component',
  dynamicLoading: 'Loading component…',
  dynamicEmpty: 'No component URL',
  dynamicUnsafe: 'This URL can’t be used',
  dynamicNotAllowed: 'Components from this URL aren’t allowed',
  dynamicFailed: 'Can’t load the component',
  dynamicCors: 'The module is on another domain, so its server has to allow CORS.',
  retry: 'Retry',

  mermaidLabel: 'Mermaid diagram',
  mermaidSource: 'Source',
  mermaidError: reason => `Can’t display this diagram: ${reason}`,
  mermaidLoading: 'Loading diagram…',

  videoDownload: 'Download video',
  videoUnplayable: 'Can’t play this video',
  fileUnavailable: 'Can’t download',
  fileUnnamed: 'File',

  chatUnknown: 'Unknown',
  chatAgent: 'Assistant',
  chatUser: 'User',
}
