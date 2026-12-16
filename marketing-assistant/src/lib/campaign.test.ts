import { describe, expect, it } from 'vitest'
import * as Q from './campaign'
import type { FbGroup } from './types'
import { normalizeFbUrl, isFbGroupUrl } from './util'

const g = (n: number): FbGroup => ({
  id: `g${n}`,
  name: `Group ${n}`,
  url: `https://www.facebook.com/groups/g${n}/`,
  category: 'Rawang',
  notes: '',
  createdAt: 0,
  updatedAt: 0,
})

const MIN = 60_000
const make = (n = 3, interval = 10) =>
  Q.start(Q.newCampaign({ name: 'Test', text: 'Hello', intervalMinutes: interval, tasks: Q.tasksFromGroups(Array.from({ length: n }, (_, i) => g(i + 1))) }, 0), 0)

describe('campaign queue', () => {
  it('starts with the first group as current', () => {
    const c = make()
    expect(c.status).toBe('running')
    expect(Q.currentTask(c)?.groupName).toBe('Group 1')
    expect(Q.nextTask(c)?.groupName).toBe('Group 2')
    expect(Q.stats(c)).toMatchObject({ total: 3, pending: 3, percent: 0 })
  })

  it('refuses to start without groups', () => {
    expect(() => Q.start(Q.newCampaign({ name: 'x' }))).toThrow()
  })

  it('only advances when a task is confirmed, and waits the interval after publishing', () => {
    let c = make()
    const t1 = Q.currentTask(c)!
    c = Q.completeTask(c, t1.id, 'published', 1000)
    expect(Q.currentTask(c)?.groupName).toBe('Group 2')
    expect(c.waitUntil).toBe(1000 + 10 * MIN)
    expect(Q.waitRemaining(c, 1000 + 4 * MIN)).toBe(6 * MIN)
    expect(Q.waitRemaining(c, 1000 + 11 * MIN)).toBe(0)
  })

  it('does not wait after skip or failure', () => {
    let c = make()
    c = Q.completeTask(c, Q.currentTask(c)!.id, 'skipped', 1000)
    expect(c.waitUntil).toBeUndefined()
    c = Q.completeTask(c, Q.currentTask(c)!.id, 'failed', 2000, 'needs approval')
    expect(c.waitUntil).toBeUndefined()
    expect(c.tasks[1].note).toBe('needs approval')
  })

  it('completes when no pending tasks remain', () => {
    let c = make(2)
    c = Q.completeTask(c, Q.currentTask(c)!.id, 'published', 1)
    c = Q.completeTask(c, Q.currentTask(c)!.id, 'published', 2)
    expect(c.status).toBe('completed')
    expect(c.finishedAt).toBe(2)
    expect(c.waitUntil).toBeUndefined()
    expect(Q.stats(c)).toMatchObject({ published: 2, percent: 100 })
  })

  it('pause freezes the countdown and resume restores it', () => {
    let c = make()
    c = Q.completeTask(c, Q.currentTask(c)!.id, 'published', 0)
    c = Q.pause(c, 3 * MIN)
    expect(c.status).toBe('paused')
    expect(Q.waitRemaining(c, 999 * MIN)).toBe(7 * MIN)
    c = Q.resume(c, 100 * MIN)
    expect(c.status).toBe('running')
    expect(c.waitUntil).toBe(107 * MIN)
  })

  it('retry puts a failed task back at the end and reopens a finished campaign', () => {
    let c = make(2, 0)
    const t1 = Q.currentTask(c)!
    c = Q.completeTask(c, t1.id, 'failed', 1)
    c = Q.completeTask(c, Q.currentTask(c)!.id, 'published', 2)
    expect(c.status).toBe('completed')
    c = Q.retryTask(c, t1.id, 3)
    expect(c.status).toBe('running')
    expect(Q.currentTask(c)?.id).toBe(t1.id)
    expect(c.tasks.at(-1)?.id).toBe(t1.id)
  })

  it('doNext moves a pending task to the front of the queue', () => {
    let c = make(4)
    const last = c.tasks[3]
    c = Q.doNext(c, last.id)
    expect(Q.currentTask(c)?.id).toBe(last.id)
  })

  it('cancel stops, reopen continues with the remaining tasks', () => {
    let c = make(3)
    c = Q.completeTask(c, Q.currentTask(c)!.id, 'published', 1)
    c = Q.cancel(c, 2)
    expect(c.status).toBe('cancelled')
    c = Q.reopen(c, 3)
    expect(c.status).toBe('running')
    expect(Q.currentTask(c)?.groupName).toBe('Group 2')
  })

  it('duplicate creates a fresh draft with the same content and group order', () => {
    let c = make(3)
    c = Q.completeTask(c, Q.currentTask(c)!.id, 'published', 1)
    const d = Q.duplicate(c)
    expect(d.status).toBe('draft')
    expect(d.id).not.toBe(c.id)
    expect(d.text).toBe('Hello')
    expect(d.tasks.map((t) => t.groupId)).toEqual(['g1', 'g2', 'g3'])
    expect(d.tasks.every((t) => t.status === 'pending')).toBe(true)
  })
})

describe('facebook url helpers', () => {
  it('normalizes pasted group links', () => {
    expect(normalizeFbUrl('m.facebook.com/groups/rawang?ref=share&mibextid=x')).toBe('https://www.facebook.com/groups/rawang/')
    expect(normalizeFbUrl('https://web.facebook.com/groups/123456/')).toBe('https://www.facebook.com/groups/123456/')
    expect(isFbGroupUrl('https://www.facebook.com/groups/123/')).toBe(true)
    expect(isFbGroupUrl('https://www.facebook.com/share/g/AbCd/')).toBe(true)
    expect(isFbGroupUrl('https://example.com/groups/1')).toBe(false)
  })
})
