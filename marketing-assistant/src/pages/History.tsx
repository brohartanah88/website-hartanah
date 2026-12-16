import { CalendarDays, Eye, History as HistoryIcon, Repeat, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button, Card, CampaignStatusPill, confirmDialog, EmptyState, IconButton, Page, PageHeader, SearchInput } from '../components/ui'
import * as Q from '../lib/campaign'
import { navigate } from '../lib/router'
import { useStore } from '../lib/store'
import { cx, fmtDate } from '../lib/util'

export default function HistoryPage() {
  const { campaigns, deleteCampaign, toast } = useStore()
  const [q, setQ] = useState('')
  const list = [...campaigns]
    .filter((c) => c.status !== 'draft')
    .filter((c) => !q.trim() || c.name.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => b.createdAt - a.createdAt)

  return (
    <>
      <PageHeader title="Campaign History" subtitle={`${campaigns.filter((c) => c.status !== 'draft').length} campaigns`} />
      <Page>
        {campaigns.some((c) => c.status !== 'draft') && (
          <div className="mb-4">
            <SearchInput value={q} onChange={setQ} placeholder="Search campaigns" />
          </div>
        )}
        {list.length === 0 ? (
          <Card>
            <EmptyState
              icon={<HistoryIcon size={30} />}
              title={q ? 'No matches' : 'No history yet'}
              text={q ? 'Try a different name.' : 'Campaigns you start will appear here with their results.'}
            />
          </Card>
        ) : (
          <div className="space-y-3">
            {list.map((c) => {
              const s = Q.stats(c)
              return (
                <Card key={c.id} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-base font-bold text-slate-900">{c.name}</div>
                      <div className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                        <CalendarDays size={12} /> Created {fmtDate(c.createdAt)}
                      </div>
                    </div>
                    <CampaignStatusPill status={c.status} />
                  </div>
                  <div className="mt-3 grid grid-cols-4 gap-1.5 text-center">
                    <Metric n={s.total} label="Groups" />
                    <Metric n={s.published} label="Completed" cls="text-emerald-600" />
                    <Metric n={s.skipped + s.failed} label="Skip/fail" cls="text-amber-600" />
                    <Metric n={s.pending} label="Pending" />
                  </div>
                  <div className="mt-3 flex gap-2">
                    <Button variant="outline" size="md" className="flex-1" onClick={() => navigate(`/campaigns/${c.id}`)}>
                      <Eye size={17} /> {Q.isActive(c) ? 'Continue' : 'Open'}
                    </Button>
                    <Button variant="secondary" size="md" className="flex-1" onClick={() => navigate(`/campaigns/new?from=${c.id}`)}>
                      <Repeat size={17} /> Reuse
                    </Button>
                    <IconButton
                      label="Delete campaign"
                      className="text-slate-400"
                      onClick={async () => {
                        if (await confirmDialog({ title: `Delete "${c.name}"?`, message: 'This removes the campaign and its results from this phone.', confirmText: 'Delete', danger: true })) {
                          await deleteCampaign(c.id)
                          toast('Campaign deleted')
                        }
                      }}
                    >
                      <Trash2 size={18} />
                    </IconButton>
                  </div>
                </Card>
              )
            })}
          </div>
        )}
      </Page>
    </>
  )
}

function Metric({ n, label, cls }: { n: number; label: string; cls?: string }) {
  return (
    <div className="rounded-xl bg-slate-50 py-2">
      <div className={cx('text-lg font-bold tabular-nums text-slate-800', cls)}>{n}</div>
      <div className="text-[11px] font-medium text-slate-500">{label}</div>
    </div>
  )
}
