import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Copy,
  ExternalLink,
  Info,
  MapPin,
  Pause,
  Play,
  PartyPopper,
  Repeat,
  RotateCcw,
  SkipForward,
  StickyNote,
  XCircle,
  Zap,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { MediaReference } from '../components/media'
import { PostPreview } from '../components/PostPreview'
import { Button, Card, CampaignStatusPill, confirmDialog, EmptyState, IconButton, Page, PageHeader, ProgressBar, SectionTitle, Sheet, TaskStatusPill } from '../components/ui'
import { useNow } from '../hooks/useNow'
import * as Q from '../lib/campaign'
import { navigate } from '../lib/router'
import { useStore } from '../lib/store'
import type { Campaign, CampaignTask } from '../lib/types'
import { copyText, cx, fmtCountdown, fmtDateTime, fmtInterval, openGroup, timeAgo } from '../lib/util'

const FAIL_REASONS = ['Post needs admin approval', 'Group does not allow this post', 'Facebook error / could not post', 'No longer a member', 'Other']

export default function CampaignRunner({ id }: { id: string }) {
  const { campaigns, groups, settings, saveCampaign, saveGroup, toast } = useStore()
  const c = campaigns.find((x) => x.id === id)
  const now = useNow(1000, !!c && Q.isActive(c))
  const [copied, setCopied] = useState(false)
  // Task id whose group was just opened in Facebook (a ref so the listener sees it instantly).
  const opened = useRef<string | null>(null)
  const [welcomeBack, setWelcomeBack] = useState(false)
  const [failFor, setFailFor] = useState<CampaignTask | null>(null)
  const [showText, setShowText] = useState(false)
  const confirmRef = useRef<HTMLDivElement>(null)

  const task = c ? Q.currentTask(c) : undefined
  const wait = c ? Q.waitRemaining(c, now) : 0
  const waiting = c?.status === 'running' && wait > 0

  // Reset per-task UI state when the current task changes.
  useEffect(() => {
    setCopied(false)
    setWelcomeBack(false)
    setShowText(false)
  }, [task?.id])

  // When the user comes back from Facebook, nudge them to confirm.
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'visible' && opened.current && opened.current === task?.id) {
        setWelcomeBack(true)
        setTimeout(() => confirmRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150)
      }
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [task?.id])

  // Keep the screen awake while counting down to the next group.
  useEffect(() => {
    if (!waiting || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    navigator.wakeLock.request('screen').then((l) => (lock = l)).catch(() => {})
    return () => {
      lock?.release().catch(() => {})
    }
  }, [waiting])

  if (!c) {
    return (
      <>
        <PageHeader title="Campaign" backTo="/campaigns" />
        <Page>
          <EmptyState icon={<Info size={28} />} title="Campaign not found" text="It may have been deleted." action={<Button onClick={() => navigate('/campaigns')}>Go to campaigns</Button>} />
        </Page>
      </>
    )
  }

  const s = Q.stats(c)
  const next = Q.nextTask(c)
  const pos = c.tasks.findIndex((t) => t.id === task?.id) + 1
  const update = (n: Campaign) => saveCampaign(n)

  async function doCopy() {
    const ok = await copyText(c!.text)
    setCopied(ok)
    toast(ok ? 'Post text copied. Paste it in Facebook.' : 'Could not copy. Long-press the text to copy it.', ok ? 'success' : 'error')
  }

  async function doOpen(t: CampaignTask) {
    opened.current = t.id
    if (settings.copyOnOpen) {
      const ok = await copyText(c!.text)
      setCopied(ok)
    }
    openGroup(t.groupUrl, settings.openMode)
  }

  async function finish(t: CampaignTask, status: 'published' | 'skipped' | 'failed', note?: string) {
    const n = Q.completeTask(c!, t.id, status, Date.now(), note)
    await update(n)
    if (status === 'published') {
      const g = groups.find((x) => x.id === t.groupId)
      if (g) await saveGroup({ ...g, lastPostedAt: Date.now() })
    }
    opened.current = null
    const label = { published: 'Marked as published', skipped: 'Group skipped', failed: 'Marked as failed' }[status]
    toast(n.status === 'completed' ? '🎉 Campaign completed!' : label)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <>
      <PageHeader title={c.name} subtitle={<CampaignStatusPill status={c.status} />} backTo="/campaigns" />
      <Page>
        {/* Progress */}
        <Card className="p-4">
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-medium text-slate-500">
              {s.processed} of {s.total} groups done
            </span>
            <span className="text-2xl font-bold tabular-nums text-brand-700">{s.percent}%</span>
          </div>
          <ProgressBar value={s.percent} className="mt-2" />
          <div className="mt-3 grid grid-cols-4 gap-2 text-center">
            <Count n={s.published} label="Published" cls="text-emerald-600" />
            <Count n={s.pending} label="Remaining" cls="text-slate-700" />
            <Count n={s.skipped} label="Skipped" cls="text-amber-600" />
            <Count n={s.failed} label="Failed" cls="text-rose-600" />
          </div>
        </Card>

        {/* Paused */}
        {c.status === 'paused' && (
          <Card className="mt-4 bg-amber-50 p-4 ring-amber-200">
            <div className="flex items-center gap-3">
              <Pause size={22} className="text-amber-600" />
              <div className="flex-1">
                <div className="font-semibold text-amber-900">Campaign paused</div>
                <div className="text-sm text-amber-800">
                  {wait > 0 ? `${fmtCountdown(wait)} of waiting left when you resume.` : 'Resume whenever you are ready.'}
                </div>
              </div>
            </div>
            <Button size="lg" block className="mt-3" onClick={() => update(Q.resume(c))}>
              <Play size={18} fill="currentColor" /> Resume campaign
            </Button>
          </Card>
        )}

        {/* Waiting for the pacing interval */}
        {waiting && task && (
          <Card className="mt-4 p-5 text-center">
            <div className="text-sm font-semibold uppercase tracking-wide text-slate-500">Next group in</div>
            <Countdown remaining={wait} total={c.intervalMinutes * 60_000} />
            <div className="text-sm text-slate-500">Up next</div>
            <div className="truncate text-lg font-bold text-slate-900">{task.groupName}</div>
            <p className="mx-auto mt-2 max-w-xs text-xs text-slate-500">
              You can leave the app. Come back when the timer ends; your progress is saved.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button variant="outline" size="lg" onClick={() => update(Q.pause(c))}>
                <Pause size={18} /> Pause
              </Button>
              <Button variant="secondary" size="lg" onClick={() => update(Q.skipWait(c))}>
                <Zap size={18} /> Go now
              </Button>
            </div>
          </Card>
        )}

        {/* Current task */}
        {task && !waiting && c.status !== 'cancelled' && (
          <Card className={cx('mt-4 overflow-hidden', c.status === 'paused' && 'pointer-events-none opacity-50')}>
            <div className="border-b border-slate-100 bg-brand-50/60 px-4 py-3">
              <div className="text-xs font-bold uppercase tracking-wider text-brand-700">
                Group {pos} of {s.total}
              </div>
              <div className="mt-0.5 text-xl font-bold leading-tight text-slate-900">{task.groupName}</div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1 font-medium text-brand-700">
                  <MapPin size={12} /> {task.groupCategory || 'Other'}
                </span>
                <span>Last posted {timeAgo(groups.find((g) => g.id === task.groupId)?.lastPostedAt)}</span>
              </div>
              <button
                type="button"
                onClick={async () => toast((await copyText(task.groupUrl)) ? 'Group link copied' : 'Copy failed')}
                className="mt-1.5 block max-w-full truncate text-left text-xs text-slate-500 underline decoration-dotted"
              >
                {task.groupUrl}
              </button>
              {(() => {
                const notes = groups.find((g) => g.id === task.groupId)?.notes
                return notes ? (
                  <div className="mt-2 flex gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    <StickyNote size={14} className="mt-0.5 shrink-0" /> {notes}
                  </div>
                ) : null
              })()}
            </div>

            <div className="space-y-3 p-4">
              <StepLabel n={1} text="Copy your post text" />
              <Button variant={copied ? 'success' : 'secondary'} size="xl" block onClick={doCopy}>
                {copied ? <ClipboardCheck size={22} /> : <Copy size={22} />}
                {copied ? 'TEXT COPIED' : 'COPY TEXT'}
              </Button>

              <StepLabel n={2} text="Open the group and paste your post" />
              <Button size="xl" block onClick={() => doOpen(task)}>
                <ExternalLink size={22} /> OPEN FACEBOOK GROUP
              </Button>
              <p className="-mt-1 text-center text-xs text-slate-500">
                {settings.openMode === 'browser' ? 'Opens in a new browser tab' : 'Opens in the Facebook app when installed'}
                {settings.copyOnOpen && ' · text is copied automatically'}
              </p>

              {c.mediaIds.length > 0 && (
                <>
                  <StepLabel n={3} text={`Attach your ${c.mediaIds.length} photo${c.mediaIds.length > 1 ? 's' : ''}/video${c.mediaIds.length > 1 ? 's' : ''}`} />
                  <MediaReference ids={c.mediaIds} />
                  <p className="text-xs text-slate-500">In Facebook tap "Photo/video" and pick these from your gallery.</p>
                </>
              )}

              <button type="button" onClick={() => setShowText((v) => !v)} className="flex w-full items-center justify-between py-1 text-sm font-semibold text-brand-700">
                {showText ? 'Hide post text' : 'Show post text'}
                <ChevronDown size={18} className={cx('transition', showText && 'rotate-180')} />
              </button>
              {showText && (
                <div className="max-h-72 select-text overflow-y-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-[15px] leading-snug text-slate-800 ring-1 ring-slate-200">
                  {c.text}
                </div>
              )}
            </div>

            <div ref={confirmRef} className={cx('border-t border-slate-100 p-4', welcomeBack && 'bg-emerald-50')}>
              {welcomeBack && (
                <p className="mb-3 text-center text-sm font-medium text-emerald-800">
                  Welcome back! Did you publish in <b>{task.groupName}</b>?
                </p>
              )}
              <StepLabel n={c.mediaIds.length ? 4 : 3} text="Confirm after posting in Facebook" />
              <Button variant="success" size="xl" block className={cx('mt-3', welcomeBack && 'ring-4 ring-emerald-300')} onClick={() => finish(task, 'published')}>
                <CheckCircle2 size={22} /> MARK AS PUBLISHED
              </Button>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Button variant="outline" size="lg" onClick={() => finish(task, 'skipped')}>
                  <SkipForward size={18} /> Skip
                </Button>
                <Button variant="outline" size="lg" className="!text-rose-600" onClick={() => setFailFor(task)}>
                  <XCircle size={18} /> Failed
                </Button>
              </div>
              {next && (
                <p className="mt-3 text-center text-xs text-slate-500">
                  Next: <b className="text-slate-700">{next.groupName}</b>
                  {c.intervalMinutes > 0 && ` · after ${fmtInterval(c.intervalMinutes)}`}
                </p>
              )}
            </div>
          </Card>
        )}

        {/* Done */}
        {c.status === 'completed' && (
          <Card className="mt-4 p-6 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
              <PartyPopper size={32} />
            </div>
            <h2 className="mt-3 text-xl font-bold text-slate-900">Campaign completed</h2>
            <p className="mt-1 text-sm text-slate-500">
              Published in {s.published} group{s.published === 1 ? '' : 's'}
              {s.skipped + s.failed > 0 && `, ${s.skipped} skipped, ${s.failed} failed`}.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <Button variant="outline" size="lg" onClick={() => navigate('/')}>
                Dashboard
              </Button>
              <Button variant="secondary" size="lg" onClick={() => navigate(`/campaigns/new?from=${c.id}`)}>
                <Repeat size={18} /> Reuse
              </Button>
            </div>
          </Card>
        )}

        {c.status === 'cancelled' && (
          <Card className="mt-4 p-5">
            <div className="flex items-center gap-3">
              <XCircle size={22} className="text-rose-500" />
              <div className="flex-1">
                <div className="font-semibold text-slate-900">Campaign cancelled</div>
                <div className="text-sm text-slate-500">{s.pending} group{s.pending === 1 ? ' was' : 's were'} not done.</div>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {s.pending > 0 && (
                <Button variant="secondary" size="lg" onClick={() => update(Q.reopen(c))}>
                  <Play size={18} /> Re-open
                </Button>
              )}
              <Button variant="outline" size="lg" onClick={() => navigate(`/campaigns/new?from=${c.id}`)}>
                <Repeat size={18} /> Reuse
              </Button>
            </div>
          </Card>
        )}

        {/* Queue */}
        <SectionTitle>Queue</SectionTitle>
        <Card className="divide-y divide-slate-100 overflow-hidden">
          {c.tasks.map((t, i) => {
            const isCurrent = t.id === task?.id && Q.isActive(c)
            return (
              <div key={t.id} className={cx('flex items-center gap-2 py-2.5 pl-4 pr-1', isCurrent && 'bg-brand-50/70')}>
                <span className={cx('w-6 shrink-0 text-right text-sm font-bold', isCurrent ? 'text-brand-700' : 'text-slate-400')}>{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-medium text-slate-900">{t.groupName}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                    {isCurrent ? <span className="font-semibold text-brand-700">{waiting ? 'Up next' : 'Now'}</span> : <TaskStatusPill status={t.status} />}
                    {t.completedAt && <span className="whitespace-nowrap">{fmtDateTime(t.completedAt)}</span>}
                  </span>
                  {t.note && <span className="mt-0.5 block text-xs text-slate-500">{t.note}</span>}
                </span>
                {t.status === 'pending' && !isCurrent && Q.isActive(c) && (
                  <Button variant="ghost" size="sm" className="!text-brand-700" onClick={() => update(Q.doNext(c, t.id))}>
                    Do next
                  </Button>
                )}
                {t.status !== 'pending' && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="!text-brand-700"
                    onClick={async () => {
                      if (
                        t.status === 'published' &&
                        !(await confirmDialog({ title: 'Post this group again?', message: 'It will be added back to the end of the queue.', confirmText: 'Re-queue' }))
                      )
                        return
                      await update(Q.retryTask(c, t.id))
                      toast(`${t.groupName} added back to the queue`)
                    }}
                  >
                    <RotateCcw size={15} /> {t.status === 'published' ? 'Redo' : 'Retry'}
                  </Button>
                )}
                <IconButton label={`Open ${t.groupName}`} onClick={() => openGroup(t.groupUrl, settings.openMode)}>
                  <ExternalLink size={17} />
                </IconButton>
              </div>
            )
          })}
        </Card>

        {/* Post */}
        <SectionTitle>Post content</SectionTitle>
        <PostPreview text={c.text} mediaIds={c.mediaIds} groupName={task?.groupName} />

        {/* Controls */}
        {Q.isActive(c) && (
          <>
            <SectionTitle>Campaign controls</SectionTitle>
            <div className="grid grid-cols-2 gap-2">
              {c.status === 'running' ? (
                <Button variant="outline" size="lg" onClick={() => update(Q.pause(c))}>
                  <Pause size={18} /> Pause
                </Button>
              ) : (
                <Button variant="outline" size="lg" onClick={() => update(Q.resume(c))}>
                  <Play size={18} /> Resume
                </Button>
              )}
              <Button
                variant="danger"
                size="lg"
                onClick={async () => {
                  if (await confirmDialog({ title: 'Cancel this campaign?', message: `${s.pending} remaining group${s.pending === 1 ? '' : 's'} will not be done. You can re-open it later.`, confirmText: 'Cancel campaign', danger: true })) {
                    await update(Q.cancel(c))
                    toast('Campaign cancelled', 'info')
                  }
                }}
              >
                <XCircle size={18} /> Cancel
              </Button>
            </div>
          </>
        )}
        <p className="mt-6 flex items-start gap-2 px-1 text-xs text-slate-400">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" />
          You publish each post yourself in Facebook. This app never posts, clicks or logs in for you.
        </p>
      </Page>

      <Sheet open={!!failFor} onClose={() => setFailFor(null)} title="What went wrong?">
        <div className="space-y-2 pb-2">
          {FAIL_REASONS.map((r) => (
            <Button
              key={r}
              variant="outline"
              size="lg"
              block
              className="justify-start"
              onClick={() => {
                const t = failFor!
                setFailFor(null)
                finish(t, 'failed', r === 'Other' ? undefined : r)
              }}
            >
              {r}
            </Button>
          ))}
          <p className="pt-1 text-xs text-slate-500">Failed groups can be retried from the queue at any time.</p>
        </div>
      </Sheet>
    </>
  )
}

function Count({ n, label, cls }: { n: number; label: string; cls: string }) {
  return (
    <div className="rounded-xl bg-slate-50 py-2">
      <div className={cx('text-lg font-bold tabular-nums', cls)}>{n}</div>
      <div className="text-[11px] font-medium text-slate-500">{label}</div>
    </div>
  )
}

function StepLabel({ n, text }: { n: number; text: string }) {
  return (
    <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">{n}</span>
      {text}
    </div>
  )
}

function Countdown({ remaining, total }: { remaining: number; total: number }) {
  const r = 70
  const circ = 2 * Math.PI * r
  const frac = total > 0 ? Math.min(1, remaining / total) : 0
  return (
    <div className="relative mx-auto my-4 h-44 w-44">
      <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90">
        <circle cx="80" cy="80" r={r} fill="none" stroke="var(--color-brand-100)" strokeWidth="10" />
        <circle
          cx="80"
          cy="80"
          r={r}
          fill="none"
          stroke="var(--color-brand-600)"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - frac)}
          className="transition-[stroke-dashoffset] duration-1000 ease-linear"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-4xl font-bold tabular-nums text-slate-900" role="timer" aria-live="off">
        {fmtCountdown(remaining)}
      </div>
    </div>
  )
}
