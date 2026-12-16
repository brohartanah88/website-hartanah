import { BookmarkPlus, Check, Copy, Eye, FileText, Loader2, Megaphone, PenLine, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { MediaEditor } from '../components/media'
import { PostPreview } from '../components/PostPreview'
import { Button, Card, confirmDialog, Field, IconButton, inputCls, PageHeader, SectionTitle, Sheet } from '../components/ui'
import { navigate, useRoute } from '../lib/router'
import { useStore } from '../lib/store'
import { BUILT_IN_TEMPLATES, QUICK_EMOJIS } from '../lib/templates'
import type { Post, Template } from '../lib/types'
import { copyText, cx, uid } from '../lib/util'

const FB_LIMIT = 63206

export default function PostEditor({ id }: { id: string }) {
  const { posts, templates, savePost, saveTemplate, deleteTemplate, collectMedia, toast } = useStore()
  const { query } = useRoute()
  const isNew = id === 'new'
  const [postId] = useState(() => (isNew ? uid() : id))
  const existing = posts.find((p) => p.id === postId)
  const allTemplates = [...templates, ...BUILT_IN_TEMPLATES]

  const [title, setTitle] = useState(existing?.title ?? '')
  const [text, setText] = useState(() => existing?.text ?? allTemplates.find((t) => t.id === query.get('template'))?.text ?? '')
  const [mediaIds, setMediaIds] = useState<string[]>(existing?.mediaIds ?? [])
  const [tab, setTab] = useState<'write' | 'preview'>('write')
  const [saveState, setSaveState] = useState<'new' | 'saved' | 'dirty' | 'saving'>(existing ? 'saved' : 'new')
  const [tplOpen, setTplOpen] = useState(false)
  const [saveTplOpen, setSaveTplOpen] = useState(false)
  const taRef = useRef<HTMLTextAreaElement>(null)
  const created = useRef(!!existing)
  const dirty = useRef(false)
  const postsRef = useRef(posts)
  postsRef.current = posts
  const latest = useRef({ title, text, mediaIds })
  latest.current = { title, text, mediaIds }

  const save = useCallback(async () => {
    if (!dirty.current) return
    dirty.current = false
    const { title, text, mediaIds } = latest.current
    setSaveState('saving')
    const now = Date.now()
    const prev = postsRef.current.find((p) => p.id === postId)
    const post: Post = { id: postId, title: title.trim(), text, mediaIds, createdAt: prev?.createdAt ?? now, updatedAt: now }
    await savePost(post)
    if (!created.current) {
      created.current = true
      // Swap /post/new for the real id without re-mounting the editor.
      history.replaceState(null, '', `#/post/${postId}`)
    }
    if (prev) {
      const removed = prev.mediaIds.filter((m) => !mediaIds.includes(m))
      if (removed.length) await collectMedia(removed)
    }
    setSaveState(dirty.current ? 'dirty' : 'saved')
  }, [postId, savePost, collectMedia])

  // Autosave shortly after typing stops (nothing is stored until the first edit).
  const firstRun = useRef(true)
  const saveNow = useRef(false)
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false
      return
    }
    dirty.current = true
    setSaveState('dirty')
    // Typing is debounced; photo/video changes are saved straight away.
    const delay = saveNow.current ? 0 : 700
    saveNow.current = false
    const t = setTimeout(save, delay)
    return () => clearTimeout(t)
  }, [title, text, mediaIds, save])

  // Flush when leaving the editor or switching to the Facebook app.
  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && save()
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', save)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', save)
      save()
    }
  }, [save])

  function insertAtCursor(s: string) {
    const ta = taRef.current
    if (!ta) return setText((t) => t + s)
    const start = ta.selectionStart ?? text.length
    const end = ta.selectionEnd ?? text.length
    const next = text.slice(0, start) + s + text.slice(end)
    setText(next)
    requestAnimationFrame(() => {
      ta.focus()
      ta.setSelectionRange(start + s.length, start + s.length)
    })
  }

  async function applyTemplate(t: Template) {
    if (text.trim() && !(await confirmDialog({ title: 'Replace your text?', message: `Your current text will be replaced by "${t.name}".`, confirmText: 'Replace' }))) return
    setText(t.text)
    setTplOpen(false)
    setTab('write')
  }

  const chars = [...text].length
  const words = text.trim() ? text.trim().split(/\s+/).length : 0
  const placeholders = (text.match(/\[[A-Z0-9 /+:,.-]{2,}\]/g) ?? []).length

  return (
    <>
      <PageHeader
        title={existing || created.current ? 'Edit post' : 'New post'}
        subtitle={
          <span className="inline-flex items-center gap-1">
            {saveState === 'saving' && (
              <>
                <Loader2 size={12} className="animate-spin" /> Saving…
              </>
            )}
            {saveState === 'saved' && (
              <>
                <Check size={12} className="text-emerald-600" /> Draft saved on this phone
              </>
            )}
            {saveState === 'dirty' && 'Editing…'}
            {saveState === 'new' && 'Saves automatically as you type'}
          </span>
        }
        backTo="/post"
        actions={
          <IconButton
            label="Copy text"
            onClick={async () => toast((await copyText(text)) ? 'Text copied' : 'Copy failed', 'success')}
            disabled={!text}
          >
            <Copy size={20} />
          </IconButton>
        }
      />

      <main className="mx-auto max-w-2xl px-4 pb-36 pt-3">
        <div className="mb-4 grid grid-cols-2 rounded-xl bg-slate-200/60 p-1">
          {(['write', 'preview'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={cx('flex h-10 items-center justify-center gap-2 rounded-lg text-sm font-semibold', tab === t ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-600')}
            >
              {t === 'write' ? <PenLine size={16} /> : <Eye size={16} />}
              {t === 'write' ? 'Write' : 'Preview'}
            </button>
          ))}
        </div>

        {tab === 'write' ? (
          <>
            <Field label="Post title (only you see this)">
              <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Tok Muda Kapar – Teres 2 Tingkat" autoCapitalize="sentences" />
            </Field>

            <div className="mb-1.5 mt-5 flex items-center justify-between">
              <span className="text-sm font-medium text-slate-700">Copywriting</span>
              <div className="flex gap-1">
                <Button variant="secondary" size="sm" onClick={() => setTplOpen(true)}>
                  <FileText size={16} /> Templates
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setSaveTplOpen(true)} disabled={!text.trim()} aria-label="Save as template">
                  <BookmarkPlus size={16} />
                </Button>
              </div>
            </div>
            <Card className="overflow-hidden focus-within:ring-2 focus-within:ring-brand-500">
              <div className="no-scrollbar flex gap-0.5 overflow-x-auto border-b border-slate-100 px-1.5 py-1.5">
                {QUICK_EMOJIS.map((e) => (
                  <button
                    key={e}
                    type="button"
                    // keep the keyboard open while tapping emojis
                    onMouseDown={(ev) => ev.preventDefault()}
                    onClick={() => insertAtCursor(e)}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-xl active:bg-slate-100"
                    aria-label={`Insert ${e}`}
                  >
                    {e}
                  </button>
                ))}
              </div>
              <textarea
                ref={taRef}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={'🏡 RUMAH UNTUK DIJUAL…\n\nWrite your property advertisement here. Line breaks and emojis are kept exactly as you type them.'}
                className="block min-h-[45dvh] w-full resize-y border-0 bg-white px-4 py-3 text-[16px] leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none"
                autoCapitalize="sentences"
              />
              <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2 text-xs text-slate-500">
                <span>
                  {words} words · {text.split('\n').length} lines
                </span>
                <span className={cx('tabular-nums', chars > FB_LIMIT && 'font-semibold text-rose-600')}>
                  {chars.toLocaleString()} / {FB_LIMIT.toLocaleString()} characters
                </span>
              </div>
            </Card>
            {placeholders > 0 && (
              <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
                {placeholders} [PLACEHOLDER]{placeholders > 1 ? 's' : ''} left to fill in, e.g. [HARGA].
              </p>
            )}

            <SectionTitle>Photos & videos</SectionTitle>
            <MediaEditor
              ids={mediaIds}
              onChange={(ids) => {
                saveNow.current = true
                setMediaIds(ids)
              }}
            />
          </>
        ) : (
          <>
            <PostPreview text={text} mediaIds={mediaIds} groupName="Your Facebook Group" />
            <p className="mt-3 text-center text-xs text-slate-500">Approximate preview. Facebook may crop photos differently.</p>
          </>
        )}
      </main>

      <div className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-2xl gap-2 p-3">
          <Button variant="outline" size="lg" onClick={() => setTab(tab === 'write' ? 'preview' : 'write')}>
            {tab === 'write' ? <Eye size={18} /> : <PenLine size={18} />}
            {tab === 'write' ? 'Preview' : 'Edit'}
          </Button>
          <Button
            size="lg"
            block
            disabled={!text.trim()}
            onClick={async () => {
              dirty.current = true
              await save()
              navigate(`/campaigns/new?post=${postId}`)
            }}
          >
            <Megaphone size={18} /> Use in campaign
          </Button>
        </div>
      </div>

      <Sheet open={tplOpen} onClose={() => setTplOpen(false)} title="Copywriting templates">
        <div className="space-y-2 pb-2">
          {allTemplates.map((t) => (
            <div key={t.id} className="flex items-center gap-1 rounded-2xl ring-1 ring-slate-200">
              <button type="button" onClick={() => applyTemplate(t)} className="min-w-0 flex-1 px-4 py-3 text-left">
                <span className="block font-semibold text-slate-900">{t.name}</span>
                <span className="line-clamp-2 whitespace-pre-line text-xs text-slate-500">{t.text}</span>
              </button>
              {!t.builtIn && (
                <IconButton
                  label="Delete template"
                  className="text-rose-500"
                  onClick={async () => {
                    if (await confirmDialog({ title: `Delete template "${t.name}"?`, confirmText: 'Delete', danger: true })) {
                      await deleteTemplate(t.id)
                    }
                  }}
                >
                  <Trash2 size={18} />
                </IconButton>
              )}
            </div>
          ))}
        </div>
      </Sheet>

      <SaveTemplateSheet
        open={saveTplOpen}
        onClose={() => setSaveTplOpen(false)}
        defaultName={title}
        onSave={async (name) => {
          await saveTemplate({ id: uid(), name, text, createdAt: Date.now() })
          setSaveTplOpen(false)
          toast('Saved as template')
        }}
      />
    </>
  )
}

function SaveTemplateSheet({ open, onClose, onSave, defaultName }: { open: boolean; onClose: () => void; onSave: (name: string) => void; defaultName: string }) {
  const [name, setName] = useState('')
  useEffect(() => {
    if (open) setName(defaultName)
  }, [open, defaultName])
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Save as template"
      footer={
        <Button size="lg" block disabled={!name.trim()} onClick={() => onSave(name.trim())}>
          Save template
        </Button>
      }
    >
      <Field label="Template name" hint="Reuse this text for future listings.">
        <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Teres Klang" autoFocus />
      </Field>
    </Sheet>
  )
}
