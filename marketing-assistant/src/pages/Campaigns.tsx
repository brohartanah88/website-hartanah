import { ArrowRight, Clock3, FilePen, Megaphone, Plus, Trash2 } from 'lucide-react'
import { Button, Card, CampaignStatusPill, confirmDialog, EmptyState, IconButton, Page, PageHeader, ProgressBar, SectionTitle } from '../components/ui'
import { useNow } from '../hooks/useNow'
import * as Q from '../lib/campaign'
import { navigate } from '../lib/router'
import { useStore } from '../lib/store'
import type { Campaign } from '../lib/types'
import { fmtCountdown, timeAgo } from '../lib/util'

export default function Campaigns() {
  const { campaigns, deleteCampaign, toast } = useStore()
  const sorted = [...campaigns].sort((a, b) => b.updatedAt - a.updatedAt)
  const active = sorted.filter(Q.isActive)
  const drafts = sorted.filter((c) => c.status === 'draft')
  const finished = sorted.filter((c) => c.status === 'completed' || c.status === 'cancelled').slice(0, 3)
  const now = useNow(1000, active.length > 0)

  return (
    <>
      <PageHeader
        title="Campaigns"
        subtitle={`${active.length} active · ${drafts.length} draft${drafts.length === 1 ? '' : 's'}`}
        actions={
          <Button size="sm" onClick={() => navigate('/campaigns/new')}>
            <Plus size={18} /> New
          </Button>
        }
      />
      <Page>
        {campaigns.length === 0 && (
          <Card>
            <EmptyState
              icon={<Megaphone size={30} />}
              title="No campaigns yet"
              text="A campaign takes one post and guides you through posting it in each selected group, one by one."
              action={
                <Button size="lg" onClick={() => navigate('/campaigns/new')}>
                  <Plus size={20} /> Create campaign
                </Button>
              }
            />
          </Card>
        )}

        {active.length > 0 && (
          <>
            <SectionTitle>In progress</SectionTitle>
            <div className="space-y-3">
              {active.map((c) => (
                <ActiveCard key={c.id} c={c} now={now} />
              ))}
            </div>
          </>
        )}

        {drafts.length > 0 && (
          <>
            <SectionTitle>Drafts</SectionTitle>
            <Card className="divide-y divide-slate-100 overflow-hidden">
              {drafts.map((c) => (
                <div key={c.id} className="flex items-center pr-1">
                  <button type="button" onClick={() => navigate(`/campaigns/${c.id}/edit`)} className="flex min-w-0 flex-1 items-center gap-3 py-3.5 pl-4 text-left active:bg-slate-50">
                    <FilePen size={20} className="shrink-0 text-slate-400" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-slate-900">{c.name}</span>
                      <span className="text-xs text-slate-500">
                        {c.tasks.length} groups · edited {timeAgo(c.updatedAt)}
                      </span>
                    </span>
                  </button>
                  <IconButton
                    label="Delete draft"
                    className="text-slate-400"
                    onClick={async () => {
                      if (await confirmDialog({ title: `Delete draft "${c.name}"?`, confirmText: 'Delete', danger: true })) {
                        await deleteCampaign(c.id)
                        toast('Draft deleted')
                      }
                    }}
                  >
                    <Trash2 size={18} />
                  </IconButton>
                </div>
              ))}
            </Card>
          </>
        )}

        {finished.length > 0 && (
          <>
            <SectionTitle
              action={
                <button type="button" className="text-sm font-semibold text-brand-600" onClick={() => navigate('/history')}>
                  Full history
                </button>
              }
            >
              Recently finished
            </SectionTitle>
            <Card className="divide-y divide-slate-100 overflow-hidden">
              {finished.map((c) => {
                const s = Q.stats(c)
                return (
                  <button key={c.id} type="button" onClick={() => navigate(`/campaigns/${c.id}`)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left active:bg-slate-50">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-slate-900">{c.name}</span>
                      <span className="text-xs text-slate-500">
                        {s.published}/{s.total} published · {timeAgo(c.finishedAt)}
                      </span>
                    </span>
                    <CampaignStatusPill status={c.status} />
                  </button>
                )
              })}
            </Card>
          </>
        )}
      </Page>
    </>
  )
}

function ActiveCard({ c, now }: { c: Campaign; now: number }) {
  const s = Q.stats(c)
  const task = Q.currentTask(c)
  const wait = Q.waitRemaining(c, now)
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-lg font-bold text-slate-900">{c.name}</div>
          <div className="text-xs text-slate-500">
            {s.processed} of {s.total} done · {s.percent}%
          </div>
        </div>
        <CampaignStatusPill status={c.status} />
      </div>
      <ProgressBar value={s.percent} className="mt-3" />
      <div className="mt-3 flex items-center gap-3">
        <div className="min-w-0 flex-1 text-sm text-slate-600">
          {c.status === 'running' && wait > 0 ? (
            <span className="inline-flex items-center gap-1.5">
              <Clock3 size={15} className="text-brand-600" /> Next in <b className="tabular-nums text-slate-900">{fmtCountdown(wait)}</b>
            </span>
          ) : (
            task && (
              <span className="block truncate">
                {c.status === 'paused' ? 'Paused at' : 'Now'}: <b className="text-slate-900">{task.groupName}</b>
              </span>
            )
          )}
        </div>
        <Button onClick={() => navigate(`/campaigns/${c.id}`)}>
          {c.status === 'paused' ? 'Open' : 'Continue'} <ArrowRight size={18} />
        </Button>
      </div>
    </Card>
  )
}
