import { CheckCircle2, History, Info, LayoutDashboard, Megaphone, PenSquare, Users, XCircle } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useNow } from '../hooks/useNow'
import { beep, notify, vibrate } from '../lib/alerts'
import { currentTask } from '../lib/campaign'
import { navigate } from '../lib/router'
import { useStore } from '../lib/store'
import { cx } from '../lib/util'

const TABS = [
  { key: '', label: 'Dashboard', icon: LayoutDashboard, to: '/' },
  { key: 'groups', label: 'Groups', icon: Users, to: '/groups' },
  { key: 'post', label: 'Create Post', icon: PenSquare, to: '/post' },
  { key: 'campaigns', label: 'Campaigns', icon: Megaphone, to: '/campaigns' },
  { key: 'history', label: 'History', icon: History, to: '/history' },
]

export function BottomNav({ active }: { active: string }) {
  const { campaigns } = useStore()
  const live = campaigns.some((c) => c.status === 'running' || c.status === 'paused')
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur" aria-label="Main">
      <div className="mx-auto grid max-w-2xl grid-cols-5">
        {TABS.map((t) => {
          const on = active === t.key || (t.key === '' && active === 'settings')
          const Icon = t.icon
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => navigate(t.to)}
              aria-current={on ? 'page' : undefined}
              className={cx('relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium', on ? 'text-brand-700' : 'text-slate-500')}
            >
              <span className={cx('flex h-8 w-14 items-center justify-center rounded-full transition-colors', on && 'bg-brand-100')}>
                <Icon size={21} strokeWidth={on ? 2.4 : 2} />
              </span>
              {t.label}
              {t.key === 'campaigns' && live && <span className="absolute right-[22%] top-2.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />}
            </button>
          )
        })}
      </div>
    </nav>
  )
}

export function Toasts() {
  const { toasts } = useStore()
  return (
    <div className="pt-safe pointer-events-none fixed inset-x-0 top-2 z-[80] flex flex-col items-center gap-2 px-4">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={cx(
            'flex max-w-md animate-toast items-center gap-2 rounded-2xl px-4 py-3 text-sm font-medium text-white shadow-lg',
            t.kind === 'success' && 'bg-slate-900',
            t.kind === 'error' && 'bg-rose-600',
            t.kind === 'info' && 'bg-brand-700',
          )}
        >
          {t.kind === 'success' && <CheckCircle2 size={18} className="shrink-0 text-emerald-400" />}
          {t.kind === 'error' && <XCircle size={18} className="shrink-0" />}
          {t.kind === 'info' && <Info size={18} className="shrink-0" />}
          {t.text}
        </div>
      ))}
    </div>
  )
}

/**
 * Watches running campaigns and reminds the user when a pacing interval ends.
 * It never publishes anything; it only tells the user the next group is ready.
 */
export function CampaignAlerts() {
  const { campaigns, settings, toast } = useStore()
  const waiting = campaigns.filter((c) => c.status === 'running' && c.waitUntil)
  const now = useNow(1000, waiting.length > 0)
  const fired = useRef(new Set<string>())

  useEffect(() => {
    for (const c of waiting) {
      const key = `${c.id}:${c.waitUntil}`
      if (c.waitUntil! > now || fired.current.has(key)) continue
      fired.current.add(key)
      // Only alert for intervals that ended in the last few minutes (not stale ones on app open).
      if (now - c.waitUntil! > 5 * 60_000) continue
      const next = currentTask(c)
      const msg = next ? `Next group: ${next.groupName}` : 'Ready for the next group'
      if (settings.sound) beep()
      if (settings.vibrate) vibrate()
      toast(`⏰ ${msg}`, 'info')
      if (settings.notify && document.visibilityState !== 'visible') notify(`Ready: ${c.name}`, msg, c.id)
    }
  }, [now, waiting, settings, toast])

  return null
}
