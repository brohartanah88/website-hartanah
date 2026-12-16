import { ArrowRight, CheckCircle2, Clock3, Download, ListChecks, Megaphone, PenSquare, Plus, Settings2, SkipForward, Sparkles, Users } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button, Card, CampaignStatusPill, IconButton, Page, PageHeader, SectionTitle } from '../components/ui'
import { useNow } from '../hooks/useNow'
import { currentTask, isActive, stats, waitRemaining } from '../lib/campaign'
import { useInstallPrompt } from '../lib/install'
import { navigate } from '../lib/router'
import { useStore } from '../lib/store'
import type { Campaign } from '../lib/types'
import { cx, fmtCountdown, timeAgo } from '../lib/util'

export function pickCurrentCampaign(campaigns: Campaign[]): Campaign | undefined {
  const byRecent = [...campaigns].sort((a, b) => b.updatedAt - a.updatedAt)
  return byRecent.find(isActive) ?? byRecent.find((c) => c.status === 'draft') ?? byRecent[0]
}

export default function Dashboard() {
  const { groups, campaigns, posts, settings, toast } = useStore()
  const { canInstall, install } = useInstallPrompt()
  const current = pickCurrentCampaign(campaigns)
  const s = current ? stats(current) : null
  const selectedCount = current && current.status !== 'completed' && current.status !== 'cancelled' ? current.tasks.length : settings.selectedGroupIds.length
  const now = useNow(1000, !!current && isActive(current))
  const wait = current ? waitRemaining(current, now) : 0
  const task = current ? currentTask(current) : undefined
  const drafts = [...posts].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 3)
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 19 ? 'Good afternoon' : 'Good evening'

  return (
    <>
      <PageHeader
        title="Group Marketing Assistant"
        subtitle={`${greeting}${settings.agentName ? `, ${settings.agentName}` : ''} 👋`}
        actions={
          <IconButton label="Settings" onClick={() => navigate('/settings')}>
            <Settings2 size={22} />
          </IconButton>
        }
      />
      <Page>
        {canInstall && (
          <Card className="mb-4 flex items-center gap-3 p-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <Download size={22} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-slate-900">Install on your phone</div>
              <div className="text-xs text-slate-500">Opens like an app from your Home Screen</div>
            </div>
            <Button size="sm" onClick={async () => (await install()) && toast('Installed! Find it on your Home Screen')}>
              Install
            </Button>
          </Card>
        )}

        <Button size="xl" block onClick={() => navigate('/campaigns/new')} className="mb-4 tracking-wide">
          <Plus size={22} /> CREATE NEW CAMPAIGN
        </Button>

        {current ? (
          <Card className="overflow-hidden">
            <div className="bg-gradient-to-br from-brand-600 to-brand-800 p-4 text-white">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-brand-100">Current campaign</span>
                <span className="rounded-full bg-white/95 px-0.5">
                  <CampaignStatusPill status={current.status} />
                </span>
              </div>
              <div className="mt-1 truncate text-xl font-bold">{current.name}</div>
              {s && s.total > 0 && (
                <>
                  <div className="mt-3 flex items-baseline justify-between text-sm">
                    <span className="text-brand-100">
                      {s.processed} of {s.total} groups done
                    </span>
                    <span className="text-lg font-bold">{s.percent}%</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/25">
                    <div className="h-full rounded-full bg-white transition-all" style={{ width: `${s.percent}%` }} />
                  </div>
                </>
              )}
            </div>
            <div className="flex items-center gap-3 p-4">
              <div className="min-w-0 flex-1 text-sm">
                {current.status === 'running' && wait > 0 && (
                  <span className="flex items-center gap-1.5 text-slate-600">
                    <Clock3 size={16} className="text-brand-600" /> Next group in <b className="tabular-nums text-slate-900">{fmtCountdown(wait)}</b>
                  </span>
                )}
                {current.status === 'running' && wait === 0 && task && (
                  <span className="block truncate text-slate-600">
                    Up next: <b className="text-slate-900">{task.groupName}</b>
                  </span>
                )}
                {current.status === 'paused' && <span className="text-amber-700">Campaign is paused</span>}
                {current.status === 'draft' && <span className="text-slate-600">Draft · {current.tasks.length} groups selected</span>}
                {(current.status === 'completed' || current.status === 'cancelled') && (
                  <span className="text-slate-600">Finished {timeAgo(current.finishedAt)}</span>
                )}
              </div>
              <Button
                size="md"
                variant={isActive(current) ? 'primary' : 'secondary'}
                onClick={() => navigate(current.status === 'draft' ? `/campaigns/${current.id}/edit` : `/campaigns/${current.id}`)}
              >
                {isActive(current) ? 'Continue' : current.status === 'draft' ? 'Edit' : 'View'} <ArrowRight size={18} />
              </Button>
            </div>
          </Card>
        ) : (
          <Card className="p-5">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <Sparkles size={22} />
              </div>
              <div>
                <div className="font-semibold text-slate-900">Get started in 3 steps</div>
                <ol className="mt-1 list-inside list-decimal space-y-0.5 text-sm text-slate-600">
                  <li>Add the Facebook Groups you've joined</li>
                  <li>Write your property ad and add photos</li>
                  <li>Create a campaign and post group by group</li>
                </ol>
              </div>
            </div>
          </Card>
        )}

        <SectionTitle>Overview</SectionTitle>
        <div className="grid grid-cols-2 gap-3">
          <Stat icon={<Users size={18} />} label="Groups saved" value={groups.length} tone="brand" onClick={() => navigate('/groups')} />
          <Stat icon={<ListChecks size={18} />} label="Selected for campaign" value={selectedCount} tone="brand" />
          <Stat icon={<CheckCircle2 size={18} />} label="Posts completed" value={s?.published ?? 0} tone="green" />
          <Stat icon={<Clock3 size={18} />} label="Posts pending" value={s?.pending ?? 0} tone="slate" />
          <Stat icon={<SkipForward size={18} />} label="Failed or skipped" value={(s?.failed ?? 0) + (s?.skipped ?? 0)} tone="amber" />
          <Stat
            icon={<Megaphone size={18} />}
            label="Campaign status"
            value={current ? <CampaignStatusPill status={current.status} /> : <span className="text-base text-slate-400">None</span>}
            tone="slate"
          />
        </div>

        <SectionTitle>Quick actions</SectionTitle>
        <div className="grid grid-cols-2 gap-3">
          <QuickAction icon={<PenSquare size={22} />} label="Write a post" onClick={() => navigate('/post/new')} />
          <QuickAction icon={<Users size={22} />} label="Add a group" onClick={() => navigate('/groups?add=1')} />
        </div>

        {drafts.length > 0 && (
          <>
            <SectionTitle
              action={
                <button type="button" className="text-sm font-semibold text-brand-600" onClick={() => navigate('/post')}>
                  See all
                </button>
              }
            >
              Recent drafts
            </SectionTitle>
            <Card className="divide-y divide-slate-100">
              {drafts.map((p) => (
                <button key={p.id} type="button" onClick={() => navigate(`/post/${p.id}`)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left active:bg-slate-50">
                  <PenSquare size={18} className="shrink-0 text-brand-500" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-slate-900">{p.title || 'Untitled post'}</span>
                    <span className="block truncate text-xs text-slate-500">
                      {p.mediaIds.length} media · edited {timeAgo(p.updatedAt)}
                    </span>
                  </span>
                  <ArrowRight size={18} className="text-slate-300" />
                </button>
              ))}
            </Card>
          </>
        )}
      </Page>
    </>
  )
}

const tones = {
  brand: 'bg-brand-50 text-brand-600',
  green: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  slate: 'bg-slate-100 text-slate-500',
}

function Stat({ icon, label, value, tone, onClick }: { icon: ReactNode; label: string; value: ReactNode; tone: keyof typeof tones; onClick?: () => void }) {
  const Comp = onClick ? 'button' : 'div'
  return (
    <Comp onClick={onClick} className="rounded-2xl bg-white p-4 text-left shadow-card ring-1 ring-slate-900/5 active:bg-slate-50">
      <span className={cx('flex h-8 w-8 items-center justify-center rounded-lg', tones[tone])}>{icon}</span>
      <div className="mt-3 text-2xl font-bold tabular-nums text-slate-900">{value}</div>
      <div className="text-xs font-medium text-slate-500">{label}</div>
    </Comp>
  )
}

function QuickAction({ icon, label, onClick }: { icon: ReactNode; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex items-center gap-3 rounded-2xl bg-white p-4 text-left font-semibold text-slate-800 shadow-card ring-1 ring-slate-900/5 active:bg-slate-50">
      <span className="text-brand-600">{icon}</span>
      {label}
    </button>
  )
}

