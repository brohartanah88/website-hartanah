import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as idb from './db'
import { DEFAULT_SETTINGS, type Campaign, type FbGroup, type MediaItem, type Post, type Settings, type Template } from './types'
import { uid } from './util'

type ToastKind = 'success' | 'error' | 'info'
export interface Toast {
  id: string
  text: string
  kind: ToastKind
}

interface Store {
  ready: boolean
  groups: FbGroup[]
  posts: Post[]
  templates: Template[]
  campaigns: Campaign[]
  media: Record<string, MediaItem>
  settings: Settings
  toasts: Toast[]

  saveGroup(g: FbGroup): Promise<void>
  saveGroups(gs: FbGroup[]): Promise<void>
  deleteGroup(id: string): Promise<void>
  savePost(p: Post): Promise<void>
  deletePost(id: string): Promise<void>
  saveTemplate(t: Template): Promise<void>
  deleteTemplate(id: string): Promise<void>
  saveCampaign(c: Campaign): Promise<void>
  deleteCampaign(id: string): Promise<void>
  addMedia(files: FileList | File[]): Promise<MediaItem[]>
  /** Delete media blobs no post or campaign still references. */
  collectMedia(candidateIds: string[]): Promise<void>
  updateSettings(patch: Partial<Settings>): Promise<void>
  toast(text: string, kind?: ToastKind): void
  reload(): Promise<void>
}

const Ctx = createContext<Store | null>(null)

function upsert<T extends { id: string }>(list: T[], item: T) {
  const i = list.findIndex((x) => x.id === item.id)
  if (i < 0) return [...list, item]
  const next = [...list]
  next[i] = item
  return next
}

export const ACCEPTED_MEDIA = /^(image|video)\//

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [groups, setGroups] = useState<FbGroup[]>([])
  const [posts, setPosts] = useState<Post[]>([])
  const [templates, setTemplates] = useState<Template[]>([])
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [media, setMedia] = useState<Record<string, MediaItem>>({})
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)
  const [toasts, setToasts] = useState<Toast[]>([])

  // Refs mirror state so async helpers always see the latest values.
  const postsRef = useRef(posts)
  const campaignsRef = useRef(campaigns)
  const settingsRef = useRef(settings)
  postsRef.current = posts
  campaignsRef.current = campaigns
  settingsRef.current = settings

  const reload = useCallback(async () => {
    const [g, p, t, c, m, s] = await Promise.all([
      idb.getAll('groups'),
      idb.getAll('posts'),
      idb.getAll('templates'),
      idb.getAll('campaigns'),
      idb.getAll('media'),
      idb.getSettings(),
    ])
    setGroups(g.sort((a, b) => a.name.localeCompare(b.name)))
    setPosts(p)
    setTemplates(t)
    setCampaigns(c)
    setMedia(Object.fromEntries(m.map((x) => [x.id, x])))
    setSettings({ ...DEFAULT_SETTINGS, ...s })
    setReady(true)
  }, [])

  useEffect(() => {
    reload()
    idb.requestPersistence()
  }, [reload])

  const toast = useCallback((text: string, kind: ToastKind = 'success') => {
    const id = uid()
    setToasts((t) => [...t.filter((x) => x.text !== text).slice(-1), { id, text, kind }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2600)
  }, [])

  const collectMedia = useCallback(async (candidateIds: string[]) => {
    const used = new Set<string>()
    postsRef.current.forEach((p) => p.mediaIds.forEach((id) => used.add(id)))
    campaignsRef.current.forEach((c) => c.mediaIds.forEach((id) => used.add(id)))
    const orphans = candidateIds.filter((id) => !used.has(id))
    for (const id of orphans) {
      await idb.del('media', id)
      await idb.del('blobs', id)
      revokeMediaUrl(id)
    }
    if (orphans.length) {
      setMedia((m) => {
        const next = { ...m }
        orphans.forEach((id) => delete next[id])
        return next
      })
    }
  }, [])

  // Actions only touch refs and setters, so they keep the same identity across
  // renders. That makes them safe to use as effect dependencies.
  const actions = useMemo(
    () => ({
      reload,
      toast,
      collectMedia,

      async saveGroup(g: FbGroup) {
        await idb.put('groups', g)
        setGroups((l) => upsert(l, g).sort((a, b) => a.name.localeCompare(b.name)))
      },
      async saveGroups(gs: FbGroup[]) {
        for (const g of gs) await idb.put('groups', g)
        setGroups((l) => gs.reduce(upsert, l).sort((a, b) => a.name.localeCompare(b.name)))
      },
      async deleteGroup(id: string) {
        await idb.del('groups', id)
        setGroups((l) => l.filter((x) => x.id !== id))
        const sel = settingsRef.current.selectedGroupIds
        if (sel.includes(id)) {
          const s = { ...settingsRef.current, selectedGroupIds: sel.filter((x) => x !== id) }
          setSettings(s)
          await idb.saveSettings(s)
        }
      },
      async savePost(p: Post) {
        await idb.put('posts', p)
        postsRef.current = upsert(postsRef.current, p)
        setPosts(postsRef.current)
      },
      async deletePost(id: string) {
        const post = postsRef.current.find((p) => p.id === id)
        await idb.del('posts', id)
        postsRef.current = postsRef.current.filter((x) => x.id !== id)
        setPosts(postsRef.current)
        if (post) await collectMedia(post.mediaIds)
      },
      async saveTemplate(t: Template) {
        await idb.put('templates', t)
        setTemplates((l) => upsert(l, t))
      },
      async deleteTemplate(id: string) {
        await idb.del('templates', id)
        setTemplates((l) => l.filter((x) => x.id !== id))
      },
      async saveCampaign(c: Campaign) {
        await idb.put('campaigns', c)
        campaignsRef.current = upsert(campaignsRef.current, c)
        setCampaigns(campaignsRef.current)
      },
      async deleteCampaign(id: string) {
        const c = campaignsRef.current.find((x) => x.id === id)
        await idb.del('campaigns', id)
        campaignsRef.current = campaignsRef.current.filter((x) => x.id !== id)
        setCampaigns(campaignsRef.current)
        if (c) await collectMedia(c.mediaIds)
      },
      async addMedia(files: FileList | File[]) {
        const added: MediaItem[] = []
        for (const f of Array.from(files)) {
          if (!ACCEPTED_MEDIA.test(f.type)) continue
          const item: MediaItem = { id: uid(), name: f.name, type: f.type, size: f.size, createdAt: Date.now() }
          await idb.putBlob(item.id, f)
          await idb.put('media', item)
          added.push(item)
        }
        setMedia((m) => ({ ...m, ...Object.fromEntries(added.map((x) => [x.id, x])) }))
        return added
      },
      async updateSettings(patch: Partial<Settings>) {
        const s = { ...settingsRef.current, ...patch }
        settingsRef.current = s
        setSettings(s)
        await idb.saveSettings(s)
      },
    }),
    [reload, toast, collectMedia],
  )

  const store = useMemo<Store>(
    () => ({ ready, groups, posts, templates, campaigns, media, settings, toasts, ...actions }),
    [ready, groups, posts, templates, campaigns, media, settings, toasts, actions],
  )

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}

export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore outside StoreProvider')
  return s
}

/* ------------------------------------------------------------ media object URLs */

const urlCache = new Map<string, string>()
const pending = new Map<string, Promise<string | undefined>>()

export function loadMediaUrl(id: string): Promise<string | undefined> {
  const hit = urlCache.get(id)
  if (hit) return Promise.resolve(hit)
  let p = pending.get(id)
  if (!p) {
    p = idb.getBlob(id).then((b) => {
      pending.delete(id)
      if (!b) return undefined
      const url = URL.createObjectURL(b)
      urlCache.set(id, url)
      return url
    })
    pending.set(id, p)
  }
  return p
}

export function revokeMediaUrl(id: string) {
  const u = urlCache.get(id)
  if (u) URL.revokeObjectURL(u)
  urlCache.delete(id)
}

export function useMediaUrl(id: string) {
  const [url, setUrl] = useState(() => urlCache.get(id))
  useEffect(() => {
    let live = true
    loadMediaUrl(id).then((u) => live && setUrl(u))
    return () => {
      live = false
    }
  }, [id])
  return url
}

/** Files for the Android share sheet / download. */
// Chrome on Android only shares files whose extension it recognises.
const EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
  'image/heic': 'jpg',
  'image/heif': 'jpg',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/mpeg': 'mpeg',
  'video/3gpp': 'mp4',
  'video/quicktime': 'mp4',
  'video/x-m4v': 'm4v',
}
const SHAREABLE = /\.(jpe?g|png|webp|gif|avif|bmp|mp4|m4v|webm|mpe?g|ogv)$/i

/** A File that Android's share sheet accepts: a recognised extension and type. */
export function shareableFile(blob: Blob, name: string, type: string, index: number): File {
  let fileName = (name || `media-${index + 1}`).replace(/[\\/:*?"<>|]/g, '_')
  let mime = type
  if (!SHAREABLE.test(fileName)) {
    const ext = EXT[type] ?? (type.startsWith('video/') ? 'mp4' : 'jpg')
    fileName = fileName.replace(/\.[a-z0-9]{1,5}$/i, '') + '.' + ext
  }
  // MOV/3GP videos are MP4-family containers; label them so the share sheet accepts them.
  if (type === 'video/quicktime' || type === 'video/3gpp') mime = 'video/mp4'
  return new File([blob], fileName, { type: mime })
}

export async function mediaFiles(items: MediaItem[]): Promise<File[]> {
  const files: File[] = []
  for (const [i, m] of items.entries()) {
    const b = await idb.getBlob(m.id)
    if (b) files.push(shareableFile(b, m.name, m.type, i))
  }
  return files
}
