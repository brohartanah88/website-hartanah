import { ChevronLeft, ChevronRight, Download, Film, ImagePlus, Play, RefreshCw, Share2, Trash2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { mediaFiles, useMediaUrl, useStore } from '../lib/store'
import type { MediaItem } from '../lib/types'
import { cx, fmtBytes } from '../lib/util'
import { Button, Checkbox, IconButton } from './ui'

export const MEDIA_ACCEPT = 'image/*,video/*'

export function MediaThumb({ item, className, controls }: { item: MediaItem; className?: string; controls?: boolean }) {
  const url = useMediaUrl(item.id)
  const isVideo = item.type.startsWith('video/')
  return (
    <div className={cx('relative overflow-hidden bg-slate-100', className)}>
      {url &&
        (isVideo ? (
          <video src={url + '#t=0.1'} className="h-full w-full object-cover" preload="metadata" muted playsInline controls={controls} />
        ) : (
          <img src={url} alt={item.name} className="h-full w-full object-cover" loading="lazy" decoding="async" />
        ))}
      {isVideo && !controls && (
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white">
            <Play size={16} fill="currentColor" />
          </span>
        </span>
      )}
    </div>
  )
}

/** Full-screen viewer for one photo or video. */
export function MediaViewer({ item, onClose }: { item: MediaItem | null; onClose: () => void }) {
  if (!item) return null
  return (
    <div className="fixed inset-0 z-[70] flex flex-col bg-black" role="dialog" aria-modal aria-label="Media preview">
      <div className="pt-safe flex items-center justify-between px-2 text-white">
        <span className="truncate px-2 text-sm opacity-80">{item.name}</span>
        <IconButton label="Close" onClick={onClose} className="text-white active:bg-white/10">
          <X size={24} />
        </IconButton>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <ViewerBody item={item} />
      </div>
    </div>
  )
}

function ViewerBody({ item }: { item: MediaItem }) {
  const url = useMediaUrl(item.id)
  if (!url) return null
  return item.type.startsWith('video/') ? (
    <video src={url} controls autoPlay playsInline className="max-h-full max-w-full" />
  ) : (
    <img src={url} alt={item.name} className="max-h-full max-w-full object-contain" />
  )
}

/**
 * Upload + manage media for a post: native Android picker (gallery, camera,
 * files), previews, reorder, replace and remove.
 */
export function MediaEditor({ ids, onChange }: { ids: string[]; onChange: (ids: string[]) => void }) {
  const { media, addMedia, toast } = useStore()
  const addRef = useRef<HTMLInputElement>(null)
  const replaceRef = useRef<HTMLInputElement>(null)
  const [replacing, setReplacing] = useState<string | null>(null)
  const [viewing, setViewing] = useState<MediaItem | null>(null)
  const [busy, setBusy] = useState(false)
  const items = ids.map((id) => media[id]).filter(Boolean)

  async function onAdd(files: FileList | null) {
    if (!files?.length) return
    setBusy(true)
    try {
      const added = await addMedia(files)
      if (added.length < files.length) toast('Some files were skipped: only photos and videos are supported', 'error')
      if (added.length) onChange([...ids, ...added.map((m) => m.id)])
    } catch {
      toast('Could not save the file. Your phone storage may be full.', 'error')
    } finally {
      setBusy(false)
      if (addRef.current) addRef.current.value = ''
    }
  }

  async function onReplace(files: FileList | null) {
    const target = replacing
    setReplacing(null)
    if (!files?.length || !target) return
    const [m] = await addMedia([files[0]])
    if (m) onChange(ids.map((id) => (id === target ? m.id : id)))
    if (replaceRef.current) replaceRef.current.value = ''
  }

  function move(i: number, dir: -1 | 1) {
    const j = i + dir
    if (j < 0 || j >= ids.length) return
    const next = [...ids]
    ;[next[i], next[j]] = [next[j], next[i]]
    onChange(next)
  }

  return (
    <div>
      <input ref={addRef} type="file" accept={MEDIA_ACCEPT} multiple hidden onChange={(e) => onAdd(e.target.files)} />
      <input ref={replaceRef} type="file" accept={MEDIA_ACCEPT} hidden onChange={(e) => onReplace(e.target.files)} />

      {items.length > 0 && (
        <div className="mb-3 grid grid-cols-3 gap-2">
          {items.map((m, i) => (
            <div key={m.id} className="overflow-hidden rounded-xl bg-white ring-1 ring-slate-200">
              <button type="button" className="block w-full" onClick={() => setViewing(m)} aria-label={`Preview ${m.name}`}>
                <MediaThumb item={m} className="aspect-square" />
              </button>
              <div className="flex items-center justify-between px-0.5">
                <IconButton label="Move left" className="h-9 w-8" disabled={i === 0} onClick={() => move(i, -1)}>
                  <ChevronLeft size={18} />
                </IconButton>
                <IconButton
                  label="Replace"
                  className="h-9 w-8"
                  onClick={() => {
                    setReplacing(m.id)
                    replaceRef.current?.click()
                  }}
                >
                  <RefreshCw size={16} />
                </IconButton>
                <IconButton label="Remove" className="h-9 w-8 text-rose-500" onClick={() => onChange(ids.filter((x) => x !== m.id))}>
                  <Trash2 size={16} />
                </IconButton>
                <IconButton label="Move right" className="h-9 w-8" disabled={i === items.length - 1} onClick={() => move(i, 1)}>
                  <ChevronRight size={18} />
                </IconButton>
              </div>
            </div>
          ))}
        </div>
      )}

      <button
        type="button"
        disabled={busy}
        onClick={() => addRef.current?.click()}
        className="flex w-full flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-brand-200 bg-brand-50/60 px-4 py-6 text-brand-700 active:bg-brand-50"
      >
        <span className="flex items-center gap-2 font-semibold">
          <ImagePlus size={22} /> <Film size={20} />
          {busy ? 'Saving…' : items.length ? 'Add more photos or videos' : 'Add photos or videos'}
        </span>
        <span className="text-xs text-brand-600/80">From your gallery, camera or files · JPG, PNG, WEBP, HEIC, MP4, MOV</span>
      </button>
      {items.length > 0 && (
        <p className="mt-2 text-xs text-slate-500">
          {items.length} file{items.length > 1 ? 's' : ''} · {fmtBytes(items.reduce((s, m) => s + m.size, 0))} · First photo is the cover
        </p>
      )}
      <MediaViewer item={viewing} onClose={() => setViewing(null)} />
    </div>
  )
}

/** Pick which of a post's media go into a campaign. */
export function MediaSelector({ available, selected, onChange }: { available: string[]; selected: string[]; onChange: (ids: string[]) => void }) {
  const { media } = useStore()
  const items = available.map((id) => media[id]).filter(Boolean)
  const toggle = (id: string) =>
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : available.filter((x) => x === id || selected.includes(x)))
  return (
    <div className="grid grid-cols-3 gap-2">
      {items.map((m) => {
        const on = selected.includes(m.id)
        return (
          <button
            type="button"
            key={m.id}
            onClick={() => toggle(m.id)}
            className={cx('relative overflow-hidden rounded-xl ring-2 transition', on ? 'ring-brand-600' : 'opacity-60 ring-transparent')}
            aria-pressed={on}
          >
            <MediaThumb item={m} className="aspect-square" />
            <Checkbox checked={on} className="absolute right-1.5 top-1.5" />
          </button>
        )
      })}
    </div>
  )
}

/** Read-only strip of media with share/save helpers, used in the publishing assistant. */
export function MediaReference({ ids }: { ids: string[] }) {
  const { media, toast } = useStore()
  const [viewing, setViewing] = useState<MediaItem | null>(null)
  const items = ids.map((id) => media[id]).filter(Boolean)
  // Read the files before the tap: Chrome only opens the share sheet if it is
  // called right after the tap, and reading a large video can take seconds.
  const [files, setFiles] = useState<File[] | null>(null)
  const key = items.map((m) => m.id).join(',')
  useEffect(() => {
    let live = true
    setFiles(null)
    mediaFiles(items).then((f) => live && setFiles(f))
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  if (!items.length) return null

  function share() {
    if (!files) {
      toast('Still preparing your media, try again in a moment', 'info')
      return
    }
    const data = { files }
    if (!navigator.canShare?.(data)) {
      toast('This browser cannot share these files. Use "Save to phone" instead.', 'info')
      return
    }
    navigator.share(data).catch((e: DOMException) => {
      if (e?.name === 'AbortError') return
      const mb = files.reduce((s, f) => s + f.size, 0) / 1024 / 1024
      toast(
        e?.name === 'NotAllowedError'
          ? `Android refused to share this media (${mb.toFixed(0)} MB). It may be too large. Use "Save to phone" instead.`
          : `Could not open the share menu (${e?.name || 'error'})`,
        'error',
      )
    })
  }

  async function save() {
    const files = await mediaFiles(items)
    for (const f of files) {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(f)
      a.download = f.name
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(a.href), 4000)
      await new Promise((r) => setTimeout(r, 250))
    }
    toast(`Saving ${files.length} file${files.length > 1 ? 's' : ''} to Downloads`)
  }

  return (
    <div>
      <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {items.map((m) => (
          <button key={m.id} type="button" onClick={() => setViewing(m)} className="shrink-0" aria-label={`Preview ${m.name}`}>
            <MediaThumb item={m} className="h-20 w-20 rounded-xl" />
          </button>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Button variant="outline" size="sm" onClick={share}>
          <Share2 size={16} /> Share media
        </Button>
        <Button variant="outline" size="sm" onClick={save}>
          <Download size={16} /> Save to phone
        </Button>
      </div>
      <MediaViewer item={viewing} onClose={() => setViewing(null)} />
    </div>
  )
}
