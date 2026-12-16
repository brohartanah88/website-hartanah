/**
 * Pure campaign queue logic. Every function returns a NEW campaign object and
 * never touches storage or Facebook. The queue only moves forward when the
 * user confirms a task (published / skipped / failed).
 */
import type { Campaign, CampaignTask, FbGroup, TaskStatus } from './types'
import { uid } from './util'

const MIN = 60_000

export function tasksFromGroups(groups: FbGroup[]): CampaignTask[] {
  return groups.map((g) => ({
    id: uid(),
    groupId: g.id,
    groupName: g.name,
    groupUrl: g.url,
    groupCategory: g.category,
    status: 'pending',
    attempts: 0,
  }))
}

export function newCampaign(partial: Partial<Campaign> & { name: string }, now = Date.now()): Campaign {
  return {
    id: uid(),
    text: '',
    mediaIds: [],
    intervalMinutes: 10,
    status: 'draft',
    tasks: [],
    createdAt: now,
    updatedAt: now,
    ...partial,
  }
}

export interface CampaignStats {
  total: number
  published: number
  skipped: number
  failed: number
  pending: number
  /** published + skipped + failed */
  processed: number
  percent: number
}

export function stats(c: Campaign): CampaignStats {
  const s = { total: c.tasks.length, published: 0, skipped: 0, failed: 0, pending: 0 }
  for (const t of c.tasks) s[t.status]++
  const processed = s.published + s.skipped + s.failed
  return { ...s, processed, percent: s.total ? Math.round((processed / s.total) * 100) : 0 }
}

export function currentIndex(c: Campaign) {
  return c.tasks.findIndex((t) => t.status === 'pending')
}

export function currentTask(c: Campaign): CampaignTask | undefined {
  return c.tasks.find((t) => t.status === 'pending')
}

export function nextTask(c: Campaign): CampaignTask | undefined {
  const i = currentIndex(c)
  if (i < 0) return undefined
  return c.tasks.slice(i + 1).find((t) => t.status === 'pending')
}

export function isActive(c: Campaign) {
  return c.status === 'running' || c.status === 'paused'
}

/** Remaining wait in ms (0 when the current task is ready). */
export function waitRemaining(c: Campaign, now = Date.now()) {
  if (c.status === 'paused') return c.pausedRemainingMs ?? 0
  if (c.status !== 'running' || !c.waitUntil) return 0
  return Math.max(0, c.waitUntil - now)
}

function touch(c: Campaign, now: number, patch: Partial<Campaign>): Campaign {
  return { ...c, ...patch, updatedAt: now }
}

export function start(c: Campaign, now = Date.now()): Campaign {
  if (!c.tasks.length) throw new Error('Select at least one group before starting.')
  const reset = c.status === 'draft'
  return touch(c, now, {
    status: currentTask(c) ? 'running' : 'completed',
    startedAt: reset ? now : (c.startedAt ?? now),
    waitUntil: undefined,
    pausedRemainingMs: undefined,
    finishedAt: currentTask(c) ? undefined : now,
  })
}

/**
 * Record the outcome of a task. Only a "published" task starts the pacing
 * interval; skipping or failing moves straight to the next group.
 */
export function completeTask(
  c: Campaign,
  taskId: string,
  status: Exclude<TaskStatus, 'pending'>,
  now = Date.now(),
  note?: string,
): Campaign {
  const tasks = c.tasks.map((t) =>
    t.id === taskId ? { ...t, status, completedAt: now, attempts: t.attempts + 1, note: note ?? t.note } : t,
  )
  const next = { ...c, tasks }
  const remaining = tasks.some((t) => t.status === 'pending')
  if (!remaining) {
    return touch(next, now, { status: 'completed', finishedAt: now, waitUntil: undefined, pausedRemainingMs: undefined })
  }
  const wait = status === 'published' && c.intervalMinutes > 0 ? now + c.intervalMinutes * MIN : undefined
  if (c.status === 'paused') {
    return touch(next, now, { pausedRemainingMs: wait ? wait - now : 0 })
  }
  return touch(next, now, { waitUntil: wait })
}

/** Undo a task outcome (e.g. tapped by mistake) and put it back as the next pending task. */
export function retryTask(c: Campaign, taskId: string, now = Date.now()): Campaign {
  const task = c.tasks.find((t) => t.id === taskId)
  if (!task || task.status === 'pending') return c
  const others = c.tasks.filter((t) => t.id !== taskId)
  // Re-queue at the end so the task currently in progress isn't interrupted.
  const tasks = [...others, { ...task, status: 'pending' as const, completedAt: undefined }]
  const reopen = c.status === 'completed' || c.status === 'cancelled'
  return touch(c, now, {
    tasks,
    status: reopen ? 'running' : c.status,
    finishedAt: reopen ? undefined : c.finishedAt,
  })
}

/** Move a pending task so it becomes the current one. */
export function doNext(c: Campaign, taskId: string, now = Date.now()): Campaign {
  const i = c.tasks.findIndex((t) => t.id === taskId)
  const cur = currentIndex(c)
  if (i < 0 || cur < 0 || c.tasks[i].status !== 'pending' || i === cur) return c
  const tasks = [...c.tasks]
  const [t] = tasks.splice(i, 1)
  tasks.splice(cur, 0, t)
  return touch(c, now, { tasks })
}

/** Move a task up/down among the queue (used while drafting and for pending tasks). */
export function moveTask(c: Campaign, taskId: string, dir: -1 | 1, now = Date.now()): Campaign {
  const i = c.tasks.findIndex((t) => t.id === taskId)
  const j = i + dir
  if (i < 0 || j < 0 || j >= c.tasks.length) return c
  if (c.tasks[j].status !== 'pending' || c.tasks[i].status !== 'pending') return c
  const tasks = [...c.tasks]
  ;[tasks[i], tasks[j]] = [tasks[j], tasks[i]]
  return touch(c, now, { tasks })
}

export function pause(c: Campaign, now = Date.now()): Campaign {
  if (c.status !== 'running') return c
  return touch(c, now, { status: 'paused', pausedRemainingMs: waitRemaining(c, now), waitUntil: undefined })
}

export function resume(c: Campaign, now = Date.now()): Campaign {
  if (c.status !== 'paused') return c
  const rem = c.pausedRemainingMs ?? 0
  return touch(c, now, { status: 'running', waitUntil: rem > 0 ? now + rem : undefined, pausedRemainingMs: undefined })
}

export function skipWait(c: Campaign, now = Date.now()): Campaign {
  return touch(c, now, { waitUntil: undefined, pausedRemainingMs: c.status === 'paused' ? 0 : undefined })
}

export function cancel(c: Campaign, now = Date.now()): Campaign {
  return touch(c, now, { status: 'cancelled', finishedAt: now, waitUntil: undefined, pausedRemainingMs: undefined })
}

/** Copy a campaign's copywriting, media and group order into a fresh draft. */
export function duplicate(c: Campaign, now = Date.now()): Campaign {
  return newCampaign(
    {
      name: `${c.name} (copy)`,
      postId: c.postId,
      text: c.text,
      mediaIds: [...c.mediaIds],
      intervalMinutes: c.intervalMinutes,
      tasks: c.tasks.map((t) => ({
        id: uid(),
        groupId: t.groupId,
        groupName: t.groupName,
        groupUrl: t.groupUrl,
        groupCategory: t.groupCategory,
        status: 'pending',
        attempts: 0,
      })),
    },
    now,
  )
}

/** Re-open a cancelled campaign that still has pending tasks. */
export function reopen(c: Campaign, now = Date.now()): Campaign {
  if (c.status !== 'cancelled' || !currentTask(c)) return c
  return touch(c, now, { status: 'running', finishedAt: undefined, waitUntil: undefined })
}
