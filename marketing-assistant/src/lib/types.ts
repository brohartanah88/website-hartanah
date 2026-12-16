export interface FbGroup {
  id: string
  name: string
  url: string
  category: string
  notes: string
  createdAt: number
  updatedAt: number
  /** Last time a task for this group was marked as published. */
  lastPostedAt?: number
}

/** Metadata of an uploaded photo/video. The Blob itself lives in the `blobs` store. */
export interface MediaItem {
  id: string
  name: string
  type: string
  size: number
  createdAt: number
}

export interface Post {
  id: string
  title: string
  text: string
  mediaIds: string[]
  createdAt: number
  updatedAt: number
}

export interface Template {
  id: string
  name: string
  text: string
  builtIn?: boolean
  createdAt: number
}

export type TaskStatus = 'pending' | 'published' | 'skipped' | 'failed'

export interface CampaignTask {
  id: string
  groupId: string
  /** Snapshot so history stays readable even if the group is later edited or deleted. */
  groupName: string
  groupUrl: string
  groupCategory: string
  status: TaskStatus
  attempts: number
  completedAt?: number
  note?: string
}

export type CampaignStatus = 'draft' | 'running' | 'paused' | 'completed' | 'cancelled'

export interface Campaign {
  id: string
  name: string
  postId?: string
  text: string
  mediaIds: string[]
  intervalMinutes: number
  status: CampaignStatus
  tasks: CampaignTask[]
  /** While running: next task unlocks at this time (ms epoch). */
  waitUntil?: number
  /** While paused during a wait: remaining ms to restore on resume. */
  pausedRemainingMs?: number
  createdAt: number
  updatedAt: number
  startedAt?: number
  finishedAt?: number
}

export type OpenMode = 'app' | 'lite' | 'browser'

export interface Settings {
  openMode: OpenMode
  defaultIntervalMinutes: number
  sound: boolean
  vibrate: boolean
  notify: boolean
  /** Copy the post text automatically when tapping "Open group". */
  copyOnOpen: boolean
  selectedGroupIds: string[]
  agentName: string
}

export const DEFAULT_SETTINGS: Settings = {
  openMode: 'app',
  defaultIntervalMinutes: 10,
  sound: true,
  vibrate: true,
  notify: false,
  copyOnOpen: true,
  selectedGroupIds: [],
  agentName: '',
}

export const DEFAULT_CATEGORIES = [
  'Rawang',
  'Gombak',
  'Klang',
  'Shah Alam',
  'Setia Alam',
  'Puncak Alam',
  'Sungai Buloh',
  'Other',
]
