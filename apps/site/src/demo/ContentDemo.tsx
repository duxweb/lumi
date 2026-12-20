import type { ReactElement } from 'react'
import type { ReactContentName } from '../docs/reference/react-content'
import { LumiBookshelf, LumiContentList, LumiEmptyState, LumiSearchBar, LumiSearchResults } from '@duxweb/lumi-admin'
import { createAdminI18nProvider } from '@duxweb/lumi-admin/catalog'
import { LumiButton, LumiPagination, LumiStack, LumiUiTextProvider } from '@duxweb/lumi-ui'
import { useState } from 'react'
import { demoContext } from './context'
import copy from './locales/zh-CN.json'
import '@duxweb/lumi-admin/style.css'

const i18n = createAdminI18nProvider(demoContext('zh').i18nProvider)
const translate = i18n.translate.bind(i18n)
type Book = typeof copy.books[number]

function Library({ initial }: { initial?: Book }): ReactElement {
  const [book, setBook] = useState(initial)
  const [filter, setFilter] = useState('')
  if (!book) {
    return (
      <LumiBookshelf
        items={copy.books}
        getKey={item => item.id}
        getTitle={item => item.title}
        getImprint={item => item.imprint}
        getCountLabel={item => copy.count.replace('{count}', String(item.articles.length))}
        getStatus={() => ({ label: copy.published, active: true })}
        onOpen={setBook}
      />
    )
  }
  return (
    <LumiStack>
      <LumiStack direction="horizontal" align="center" wrap>
        <LumiButton
          appearance="outline"
          icon="chevron-left"
          label={copy.back}
          onClick={() => {
            setFilter('')
            setBook(undefined)
          }}
        />
        <span>{book.title}</span>
      </LumiStack>
      <div className="ref__reader">
        <LumiContentList
          rows={book.articles.filter(article => article.title.includes(filter.trim()))}
          titleField="title"
          descriptionField="summary"
          search={{ value: filter, placeholder: copy.filter, onChange: setFilter }}
          renderBody={article => article.body}
        />
      </div>
    </LumiStack>
  )
}

const pageSize = 2
const options = copy.books.map(book => ({ label: book.title, value: book.id }))
// Static sample scores stand in for the order returned by a service.
const index = copy.books.flatMap(book => book.articles.map(article => ({
  ...article,
  book: book.id,
  source: book.title,
  content: article.body,
  heading: article.summary,
}))).sort((a, b) => b.score - a.score)

// Keep the matching sentence as the excerpt and the full article for expansion.
function excerpt(content: string, query: string): string | undefined {
  const match = content.indexOf(query)
  if (match < 0)
    return undefined
  const start = content.lastIndexOf('\u3002', match - 1) + 1
  const end = content.indexOf('\u3002', match + query.length)
  const sentence = content.slice(start, end < 0 ? undefined : end + 1)
  return sentence.replaceAll(query, word => `<mark>${word}</mark>`)
}

function Search({ initial }: { initial: string }): ReactElement {
  const [input, setInput] = useState(initial)
  const [scope, setScope] = useState('')
  const [query, setQuery] = useState(initial)
  const [page, setPage] = useState(1)
  const [revision, setRevision] = useState(0)
  function submit(text: string): void {
    setQuery(text)
    setPage(1)
    setRevision(value => value + 1)
  }
  const hits = query ? index.filter(item => (!scope || scope === item.book) && (item.title.includes(query) || item.content.includes(query))) : []
  const offset = (page - 1) * pageSize
  const items = hits.slice(offset, offset + pageSize).map(item => ({
    ...item,
    highlight: excerpt(item.content, query),
  }))
  return (
    <LumiStack>
      <LumiSearchBar
        landing={query ? undefined : copy.landing}
        placeholder={copy.placeholder}
        value={input}
        onChange={(text) => {
          setInput(text)
          if (!text.trim())
            submit('')
        }}
        onSearch={submit}
        scope={{
          label: copy.scope,
          placeholder: copy.all,
          options,
          value: scope,
          onChange: (value) => {
            setScope(value)
            submit(query)
          },
        }}
      />
      {query && !items.length && <LumiEmptyState kind="empty" surface="dashed" illustration="search" {...copy.empty} />}
      <LumiSearchResults key={revision} items={items} total={hits.length} firstRank={offset + 1} topScore={hits[0]?.score} documentCount={hits.length} />
      {hits.length > pageSize && <LumiPagination page={page} total={hits.length} pageSize={pageSize} onPageChange={setPage} />}
    </LumiStack>
  )
}

export function ContentDemo({ name }: { name: ReactContentName }): ReactElement {
  return (
    <LumiUiTextProvider translate={translate} locale={i18n.getLocale()}>
      {name === 'LumiBookshelf' || name === 'LumiContentList'
        ? <Library initial={name === 'LumiContentList' ? copy.books[0] : undefined} />
        : <Search initial={name === 'LumiSearchResults' ? copy.landing.suggestions[0]! : ''} />}
    </LumiUiTextProvider>
  )
}
