import type { FilePickerContext, FilePickerFolder, FilePickerId, FilePickerKindOption, LumiFilePickerProps } from '@duxweb/lumi-ui'
import type { ChangeEvent, ReactElement } from 'react'
import type { FilePickerMock, LibraryFile, LibraryFilter } from './file-picker-mock.js'
import { useTranslate } from '@duxweb/lumi'
import { LumiButton as Button, LumiCard as Card, LumiDescriptionList as DescriptionList, LumiFilePicker as FilePicker, LumiFilePickerGrid as FilePickerGrid, LumiGrid as Grid, matchesAccept, LumiStack as Stack, LumiSwitch as Switch, LumiText as Text } from '@duxweb/lumi-ui'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { ACCEPT, createFilePickerMock, LIBRARY_SEED, matchesLibraryFile, MAX_BYTES } from './file-picker-mock.js'

interface MockLibrary {
  items: LibraryFile[]
  loading: boolean
  error: string | null
  load: (filter: LibraryFilter) => void
  upload: (files: File[], folderId: FilePickerId | null, added: (file: LibraryFile) => void) => void
  dismiss: (file: LibraryFile) => void
}

function useMockLibrary(store: FilePickerMock, fail: boolean): MockLibrary {
  const t = useTranslate()
  const [results, setResults] = useState<LibraryFile[]>([])
  const [pending, setPending] = useState<LibraryFile[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const request = useRef(0)
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>())
  useEffect(() => {
    const scheduled = timers.current
    return () => scheduled.forEach(clearTimeout)
  }, [])
  const later = useCallback((run: () => void, ms: number): void => {
    const timer = setTimeout(() => {
      timers.current.delete(timer)
      run()
    }, ms)
    timers.current.add(timer)
  }, [])

  const load = useCallback((filter: LibraryFilter) => {
    const ticket = ++request.current
    setLoading(true)
    setResults([])
    setError(null)
    later(() => {
      if (ticket !== request.current)
        return
      setLoading(false)
      if (fail) {
        setError(t('The mock library is offline. Turn off “Simulate load failure” and retry.'))
        return
      }
      setResults(store.files.filter(file => matchesLibraryFile(file, filter)).sort((a, b) => b.createdAt - a.createdAt))
    }, 450)
  }, [store, fail, t, later])

  const upload = useCallback((files: File[], folderId: FilePickerId | null, added: (file: LibraryFile) => void) => {
    for (const file of files) {
      const id = `u-${store.next++}`
      const accepted = matchesAccept(file, ACCEPT)
      const reason = !accepted ? t('Only images and PDFs') : file.size > MAX_BYTES ? t('Larger than 2 MB') : !store.hasFolder(folderId) ? t('This folder no longer exists.') : null
      const url = !reason && file.type.startsWith('image/') ? URL.createObjectURL(file) : null
      if (url)
        store.urls.add(url)
      const base: LibraryFile = { id, name: file.name, folderId, mime: file.type || null, size: file.size, createdAt: Date.now(), url }
      if (reason) {
        setPending(current => [{ ...base, status: 'error', error: reason }, ...current])
        continue
      }
      store.pendingUploads.set(id, folderId)
      setPending(current => [{ ...base, status: 'uploading', progress: 0 }, ...current])
      const step = (progress: number): void => {
        if (progress < 100) {
          setPending(current => current.map(item => item.id === id ? { ...item, progress } : item))
          later(() => step(progress + 25), 160)
          return
        }
        store.pendingUploads.delete(id)
        store.files.push(base)
        setPending(current => current.filter(item => item.id !== id))
        setResults(current => [base, ...current.filter(item => item.id !== id)])
        added(base)
      }
      later(() => step(0), 120)
    }
  }, [store, t, later])

  const dismiss = useCallback((file: LibraryFile) => setPending(current => current.filter(item => item.id !== file.id)), [])
  return { items: [...pending, ...results], loading, error, load, upload, dismiss }
}

function LibraryGrid({ library, context }: { library: MockLibrary, context: FilePickerContext<LibraryFile> }): ReactElement {
  const t = useTranslate()
  const { load } = library
  const { open, query, folderId, kind } = context
  useEffect(() => {
    if (open)
      load({ query, folderId, kind })
  }, [open, query, folderId, kind, load])
  return (
    <FilePickerGrid<LibraryFile>
      context={context}
      items={library.items.filter(file => matchesLibraryFile(file, context))}
      loading={library.loading}
      error={library.error}
      onRetry={() => load(context)}
      onDismiss={library.dismiss}
      aria-label={t('Library files')}
    />
  )
}

function UploadButton({ library, context }: { library: MockLibrary, context: FilePickerContext<LibraryFile> }): ReactElement {
  const t = useTranslate()
  const input = useRef<HTMLInputElement | null>(null)
  const target = useRef<FilePickerContext<LibraryFile> | null>(null)
  const change = (event: ChangeEvent<HTMLInputElement>): void => {
    const files = [...(event.target.files ?? [])]
    event.target.value = ''
    const started = target.current ?? context
    target.current = null
    if (files.length)
      library.upload(files, started.folderId, file => started.setSelected(current => started.multiple ? [...current, file] : [file]))
  }
  return (
    <>
      <input ref={input} type="file" hidden multiple={context.multiple} accept={ACCEPT} onChange={change} data-testid="file-picker-upload-input" />
      <Button
        appearance="outline"
        icon="upload"
        label={t('Upload new')}
        onClick={() => {
          target.current = context
          input.current?.click()
        }}
        data-testid="file-picker-upload"
      />
    </>
  )
}

function useLibraryNavigation(store: FilePickerMock, fail: boolean): { folders: FilePickerFolder[], kinds: FilePickerKindOption[], folderActions: NonNullable<LumiFilePickerProps<LibraryFile>['folderActions']> } {
  const t = useTranslate()
  const libraryFolders = useSyncExternalStore(store.subscribe, store.getFolders, store.getFolders)
  const folders = useMemo(() => libraryFolders.map(folder => ({ ...folder, name: folder.localized ? t(folder.name) : folder.name })), [libraryFolders, t])
  const folderActions = useMemo<NonNullable<LumiFilePickerProps<LibraryFile>['folderActions']>>(() => {
    const mutate = async (action: () => void): Promise<void> => {
      await new Promise(resolve => setTimeout(resolve, 300))
      if (fail)
        throw new Error(t('The mock library is offline. Turn off “Simulate load failure” and retry.'))
      try {
        action()
      }
      catch (error) {
        throw new Error(t(error instanceof Error ? error.message : 'Folder operation failed.'))
      }
    }
    return {
      canRename: id => id !== null,
      canDelete: id => id !== null,
      create: (parentId, name) => mutate(() => { store.createFolder(parentId, name) }),
      rename: (id, name) => mutate(() => { store.renameFolder(id, name) }),
      remove: id => mutate(() => { store.removeFolder(id) }),
    }
  }, [fail, store, t])
  return {
    folders,
    folderActions,
    kinds: [
      { value: 'all', label: t('All files') },
      { value: 'image', label: t('Images') },
      { value: 'document', label: t('Documents') },
    ],
  }
}

type LibraryFieldProps = Pick<LumiFilePickerProps<LibraryFile>, 'value' | 'onChange' | 'onCancel' | 'title' | 'multiple' | 'max' | 'data-testid'> & { store: FilePickerMock, fail: boolean }

function LibraryField({ store, fail, ...props }: LibraryFieldProps): ReactElement {
  const library = useMockLibrary(store, fail)
  const navigation = useLibraryNavigation(store, fail)
  const [folderId, setFolderId] = useState<FilePickerId | null>(null)
  return (
    <FilePicker<LibraryFile>
      {...props}
      {...navigation}
      folderId={store.hasFolder(folderId) ? folderId : null}
      onFolderChange={setFolderId}
      defaultKind={props.multiple ? 'all' : 'image'}
      toolbar={context => <UploadButton library={library} context={context} />}
      browse={context => <LibraryGrid library={library} context={context} />}
    />
  )
}

function idsOf(files: readonly LibraryFile[]): string {
  return files.length ? files.map(file => file.id).join(', ') : '—'
}
function namesOf(files: readonly LibraryFile[]): string {
  return files.length ? files.map(file => file.name).join(', ') : '—'
}

export function FilePickerShowcase(): ReactElement {
  const t = useTranslate()
  const [fail, setFail] = useState(false)
  const [store] = useState(createFilePickerMock)
  useEffect(() => () => store.dispose(), [store])
  const [cover, setCover] = useState<LibraryFile[]>([])
  const [attachments, setAttachments] = useState<LibraryFile[]>(() => LIBRARY_SEED.filter(file => file.id === 'f-105' || file.id === 'f-102'))
  const [last, setLast] = useState('—')

  return (
    <Card
      title={t('Library picker')}
      headerEnd={<Switch label={t('Simulate load failure')} value={fail} onChange={setFail} />}
      data-testid="file-picker-showcase"
    >
      <Stack gap="lg">
        <Text text={t('Create subfolders, rename inline, or delete empty folders from the shared library tree.')} variant="body" />
        <Grid columns={2} gap="lg">
          <Stack gap="sm">
            <Text text={t('Cover image (single)')} variant="body" />
            <LibraryField
              store={store}
              fail={fail}
              title={t('Choose a cover')}
              value={cover}
              onChange={(files) => {
                setCover(files)
                setLast(t('Cover confirmed: {count}', { count: files.length }))
              }}
              onCancel={() => setLast(t('Cover cancelled, value kept'))}
              data-testid="cover-picker"
            />
          </Stack>
          <Stack gap="sm">
            <Text text={t('Attachments (up to 5)')} variant="body" />
            <LibraryField
              store={store}
              fail={fail}
              multiple
              max={5}
              title={t('Choose attachments')}
              value={attachments}
              onChange={(files) => {
                setAttachments(files)
                setLast(t('Attachments confirmed: {count}', { count: files.length }))
              }}
              onCancel={() => setLast(t('Attachments cancelled, value kept'))}
              data-testid="attachments-picker"
            />
          </Stack>
        </Grid>
        <DescriptionList
          bordered
          data-testid="file-picker-result"
          items={[
            { label: t('Cover ids'), value: idsOf(cover) },
            { label: t('Cover names'), value: namesOf(cover) },
            { label: t('Attachment ids'), value: idsOf(attachments) },
            { label: t('Attachment names'), value: namesOf(attachments) },
            { label: t('Last action'), value: last, span: 'full' },
          ]}
        />
      </Stack>
    </Card>
  )
}
