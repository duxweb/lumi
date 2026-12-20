// These examples need host callbacks and are not JSON Catalog entries.
export const reactContent = [
  { label: 'LumiBookshelf', slug: 'components/integration/bookshelf' },
  { label: 'LumiContentList', slug: 'components/integration/content-list' },
  { label: 'LumiSearchBar', slug: 'components/integration/search-bar' },
  { label: 'LumiSearchResults', slug: 'components/integration/search-results' },
] as const

export type ReactContentName = typeof reactContent[number]['label']
