import * as idb from './db'
import type { Campaign, FbGroup, MediaItem, Post, Settings, Template } from './types'

interface Backup {
  app: 'group-marketing-assistant'
  version: 1
  exportedAt: string
  groups: FbGroup[]
  posts: Post[]
  templates: Template[]
  campaigns: Campaign[]
  settings?: Settings
  media?: (MediaItem & { dataUrl: string })[]
}

function blobToDataUrl(b: Blob) {
  return new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result as string)
    r.onerror = () => reject(r.error)
    r.readAsDataURL(b)
  })
}

export async function exportBackup(includeMedia: boolean): Promise<Blob> {
  const [groups, posts, templates, campaigns, media, settings] = await Promise.all([
    idb.getAll('groups'),
    idb.getAll('posts'),
    idb.getAll('templates'),
    idb.getAll('campaigns'),
    idb.getAll('media'),
    idb.getSettings(),
  ])
  const data: Backup = {
    app: 'group-marketing-assistant',
    version: 1,
    exportedAt: new Date().toISOString(),
    groups,
    posts,
    templates,
    campaigns,
    settings: settings as Settings,
  }
  if (includeMedia) {
    data.media = []
    for (const m of media) {
      const b = await idb.getBlob(m.id)
      if (b) data.media.push({ ...m, dataUrl: await blobToDataUrl(b) })
    }
  }
  return new Blob([JSON.stringify(data)], { type: 'application/json' })
}

/** Merge a backup into the local database (existing items with the same id are replaced). */
export async function importBackup(file: File) {
  const data = JSON.parse(await file.text()) as Backup
  if (data.app !== 'group-marketing-assistant') throw new Error('This is not a Group Marketing Assistant backup file.')
  for (const g of data.groups ?? []) await idb.put('groups', g)
  for (const p of data.posts ?? []) await idb.put('posts', p)
  for (const t of data.templates ?? []) await idb.put('templates', t)
  for (const c of data.campaigns ?? []) await idb.put('campaigns', c)
  for (const m of data.media ?? []) {
    const { dataUrl, ...meta } = m
    const blob = await (await fetch(dataUrl)).blob()
    await idb.putBlob(meta.id, blob)
    await idb.put('media', meta)
  }
  if (data.settings) await idb.saveSettings({ ...(await idb.getSettings()), ...data.settings } as Settings)
  return {
    groups: data.groups?.length ?? 0,
    posts: data.posts?.length ?? 0,
    campaigns: data.campaigns?.length ?? 0,
    media: data.media?.length ?? 0,
  }
}

export async function wipeAll() {
  for (const s of ['groups', 'posts', 'templates', 'campaigns', 'media', 'blobs'] as const) await idb.clearStore(s)
}

export function downloadBlob(blob: Blob, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
