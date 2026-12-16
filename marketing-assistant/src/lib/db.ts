import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Campaign, FbGroup, MediaItem, Post, Settings, Template } from './types'

interface GmaDB extends DBSchema {
  groups: { key: string; value: FbGroup }
  posts: { key: string; value: Post }
  templates: { key: string; value: Template }
  campaigns: { key: string; value: Campaign }
  media: { key: string; value: MediaItem }
  blobs: { key: string; value: Blob }
  kv: { key: string; value: unknown }
}

export type StoreName = 'groups' | 'posts' | 'templates' | 'campaigns' | 'media'

let dbPromise: Promise<IDBPDatabase<GmaDB>> | null = null

export function db() {
  if (!dbPromise) {
    dbPromise = openDB<GmaDB>('group-marketing-assistant', 1, {
      upgrade(d) {
        d.createObjectStore('groups', { keyPath: 'id' })
        d.createObjectStore('posts', { keyPath: 'id' })
        d.createObjectStore('templates', { keyPath: 'id' })
        d.createObjectStore('campaigns', { keyPath: 'id' })
        d.createObjectStore('media', { keyPath: 'id' })
        d.createObjectStore('blobs')
        d.createObjectStore('kv')
      },
    })
  }
  return dbPromise
}

export async function getAll<T extends StoreName>(store: T) {
  return (await db()).getAll(store) as Promise<GmaDB[T]['value'][]>
}

export async function put<T extends StoreName>(store: T, value: GmaDB[T]['value']) {
  await (await db()).put(store, value as never)
}

export async function del(store: StoreName | 'blobs', id: string) {
  await (await db()).delete(store, id)
}

export async function putBlob(id: string, blob: Blob) {
  await (await db()).put('blobs', blob, id)
}

export async function getBlob(id: string) {
  return (await db()).get('blobs', id)
}

export async function getSettings(): Promise<Partial<Settings> | undefined> {
  return (await (await db()).get('kv', 'settings')) as Partial<Settings> | undefined
}

export async function saveSettings(s: Settings) {
  await (await db()).put('kv', s, 'settings')
}

export async function clearStore(store: StoreName | 'blobs') {
  await (await db()).clear(store)
}

/** Ask Chrome not to evict our data under storage pressure. */
export async function requestPersistence() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      await navigator.storage.persist()
    }
  } catch {
    /* not supported */
  }
}
