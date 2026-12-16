import { ArrowDown, ArrowDownAZ, ArrowLeft, ArrowRight, ArrowUp, ArrowUpToLine, Check, Clock3, FileText, MapPin, PenSquare, Play, Save, Timer, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { MediaSelector } from '../components/media'
import { PostPreview } from '../components/PostPreview'
import { Button, Card, Checkbox, EmptyState, Field, IconButton, inputCls, PageHeader, SectionTitle, Toggle } from '../components/ui'
import { duplicate, newCampaign, start, tasksFromGroups } from '../lib/campaign'
import { navigate, useRoute } from '../lib/router'
import { useStore } from '../lib/store'
import type { Campaign, CampaignTask } from '../lib/types'
import { copyText, cx, fmtDate, fmtInterval, openGroup, timeAgo } from '../lib/util'
import { FilterBar, useGroupFilter } from './Groups'

const STEPS = ['Content', 'Media', 'Groups', 'Order', 'Pacing', 'Review'] as const
const PRESETS = [0, 5, 10, 15, 30]

export default function CampaignWizard({ id }: { id?: string }) {
  const store = useStore()
  const { campaigns, posts, groups, settings, saveCampaign, toast } = store
  const { query } = useRoute()

  const [draft, setDraft] = useState<Campaign>(() => {
    const existing = id ? campaigns.find((c) => c.id === id) : undefined
    if (existing) return existing
    const from = query.get('from') && campaigns.find((c) => c.id === query.get('from'))
    if (from) return duplicate(from)
    const post = posts.find((p) => p.id === query.get('post'))
    const selected = groups.filter((g) => settings.selectedGroupIds.includes(g.id))
    return newCampaign({
      name: post?.title || `Campaign ${fmtDate(Date.now())}`,
      postId: post?.id,
      text: post?.text ?? '',
      mediaIds: post ? [...post.mediaIds] : [],
      intervalMinutes: settings.defaultIntervalMinutes,
      tasks: tasksFromGroups(selected),
    })
  })
  const [step, setStep] = useState(0)
  const [openFirst, setOpenFirst] = useState(true)
  const saved = useRef(!!id)
  const sourcePost = posts.find((p) => p.id === draft.postId)

  const patch = (p: Partial<Campaign>) => setDraft((d) => ({ ...d, ...p, updatedAt: Date.now() }))

  // Groups deleted since this draft was made can't be posted to.
  const groupIds = useMemo(() => new Set(groups.map((g) => g.id)), [groups])
  const missing = draft.tasks.filter((t) => !groupIds.has(t.groupId))

  async function persist(c = draft) {
    await saveCampaign(c)
    if (!saved.current) {
      saved.current = true
      history.replaceState(null, '', `#/campaigns/${c.id}/edit`)
    }
  }

  const canNext = [
    !!draft.name.trim() && !!draft.text.trim(),
    true,
    draft.tasks.length > 0,
    draft.tasks.length > 0,
    draft.intervalMinutes >= 0,
    true,
  ][step]

  async function go(dir: 1 | -1) {
    const next = step + dir
    if (next < 0) return navigate('/campaigns')
    if (dir === 1 && !canNext) return
    setStep(next)
    window.scrollTo({ top: 0 })
    if (draft.name.trim()) await persist()
  }

  async function onStart() {
    const valid = { ...draft, tasks: draft.tasks.filter((t) => groupIds.has(t.groupId)) }
    const running = start(valid)
    await persist(running)
    toast('Campaign started')
    navigate(`/campaigns/${running.id}`, true)
    if (openFirst && running.tasks[0]) {
      if (settings.copyOnOpen) await copyText(running.text)
      openGroup(running.tasks[0].groupUrl, settings.openMode)
    }
  }

  return (
    <>
      <PageHeader title={id ? 'Edit campaign' : 'New campaign'} subtitle={`Step ${step + 1} of ${STEPS.length} · ${STEPS[step]}`} backTo="/campaigns" />
      <div className="sticky top-16 z-10 bg-canvas/90 backdrop-blur">
        <div className="mx-auto flex max-w-2xl gap-1.5 px-4 pb-3 pt-1">
          {STEPS.map((s, i) => (
            <button
              key={s}
              type="button"
              aria-label={`Step ${i + 1}: ${s}`}
              onClick={() => (i < step || (i > step && draft.text.trim() && draft.tasks.length)) && setStep(i)}
              className={cx('h-1.5 flex-1 rounded-full transition-colors', i <= step ? 'bg-brand-600' : 'bg-brand-100')}
            />
          ))}
        </div>
      </div>

      <main className="mx-auto max-w-2xl px-4 pb-36 pt-1">
        {step === 0 && <StepContent draft={draft} patch={patch} />}
        {step === 1 && <StepMedia draft={draft} patch={patch} available={sourcePost?.mediaIds ?? draft.mediaIds} />}
        {step === 2 && <StepGroups draft={draft} patch={patch} />}
        {step === 3 && <StepOrder draft={draft} patch={patch} />}
        {step === 4 && <StepPacing draft={draft} patch={patch} />}
        {step === 5 && (
          <StepReview draft={draft} missing={missing} jump={setStep} openFirst={openFirst} setOpenFirst={setOpenFirst} />
        )}
      </main>

      <div className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-2xl gap-2 p-3">
          <Button variant="outline" size="lg" onClick={() => go(-1)} aria-label="Back">
            <ArrowLeft size={18} />
          </Button>
          {step < STEPS.length - 1 ? (
            <Button size="lg" block disabled={!canNext} onClick={() => go(1)}>
              {step === 2 ? `Continue with ${draft.tasks.length} group${draft.tasks.length === 1 ? '' : 's'}` : 'Next'} <ArrowRight size={18} />
            </Button>
          ) : (
            <>
              <Button
                variant="secondary"
                size="lg"
                onClick={async () => {
                  await persist()
                  toast('Draft saved')
                  navigate('/campaigns')
                }}
                aria-label="Save draft"
              >
                <Save size={18} />
              </Button>
              <Button size="lg" variant="success" block disabled={!draft.tasks.length || !draft.text.trim()} onClick={onStart} className="tracking-wide">
                <Play size={18} fill="currentColor" /> START CAMPAIGN
              </Button>
            </>
          )}
        </div>
      </div>
    </>
  )
}

type StepProps = { draft: Campaign; patch: (p: Partial<Campaign>) => void }

/* ----------------------------------------------------------------- 1. Content */

function StepContent({ draft, patch }: StepProps) {
  const { posts } = useStore()
  const list = [...posts].sort((a, b) => b.updatedAt - a.updatedAt)
  return (
    <div className="space-y-5">
      <Field label="Campaign name">
        <input className={inputCls} value={draft.name} onChange={(e) => patch({ name: e.target.value })} placeholder="e.g. Tok Muda Kapar Property Listing" />
      </Field>

      <div>
        <div className="mb-1.5 text-sm font-medium text-slate-700">Choose your prepared post</div>
        {list.length === 0 ? (
          <Card>
            <EmptyState
              icon={<PenSquare size={28} />}
              title="No posts yet"
              text="Write your ad first, or type the text for this campaign below."
              action={
                <Button variant="secondary" onClick={() => navigate('/post/new')}>
                  <PenSquare size={18} /> Write a post
                </Button>
              }
            />
          </Card>
        ) : (
          <div className="space-y-2">
            {list.map((p) => {
              const on = draft.postId === p.id
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => patch({ postId: p.id, text: p.text, mediaIds: [...p.mediaIds], name: draft.name.startsWith('Campaign ') && p.title ? p.title : draft.name })}
                  className={cx('flex w-full items-center gap-3 rounded-2xl bg-white p-3.5 text-left ring-2 transition', on ? 'ring-brand-600' : 'ring-slate-200')}
                >
                  <span className={cx('flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2', on ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300')}>
                    {on && <Check size={14} strokeWidth={3} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-slate-900">{p.title || 'Untitled post'}</span>
                    <span className="block truncate text-xs text-slate-500">
                      {p.mediaIds.length} media · {timeAgo(p.updatedAt)}
                    </span>
                  </span>
                  <FileText size={18} className="text-slate-300" />
                </button>
              )
            })}
          </div>
        )}
      </div>

      <Field label="Copywriting for this campaign" hint="Changes here only affect this campaign, not the saved post.">
        <textarea
          className={cx(inputCls, 'min-h-52 leading-relaxed')}
          value={draft.text}
          onChange={(e) => patch({ text: e.target.value })}
          placeholder="Pick a post above or type the advertisement here"
        />
      </Field>
    </div>
  )
}

/* ------------------------------------------------------------------- 2. Media */

function StepMedia({ draft, patch, available }: StepProps & { available: string[] }) {
  const all = [...new Set([...available, ...draft.mediaIds])]
  return (
    <div>
      <p className="mb-3 text-sm text-slate-600">Choose the photos and videos you'll attach in each group. Tap to include or leave out.</p>
      {all.length ? (
        <>
          <div className="mb-3 flex items-center justify-between text-sm">
            <span className="text-slate-500">
              {draft.mediaIds.length} of {all.length} selected
            </span>
            <button type="button" className="font-semibold text-brand-600" onClick={() => patch({ mediaIds: draft.mediaIds.length === all.length ? [] : all })}>
              {draft.mediaIds.length === all.length ? 'Select none' : 'Select all'}
            </button>
          </div>
          <MediaSelector available={all} selected={draft.mediaIds} onChange={(mediaIds) => patch({ mediaIds })} />
        </>
      ) : (
        <Card>
          <EmptyState
            icon={<PenSquare size={28} />}
            title="No media in this post"
            text="That's fine, you can post text only. To add photos, edit the post in Create Post."
          />
        </Card>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ 3. Groups */

function StepGroups({ draft, patch }: StepProps) {
  const { groups } = useStore()
  const f = useGroupFilter(groups)
  const selected = new Set(draft.tasks.map((t) => t.groupId))
  const allShown = f.filtered.length > 0 && f.filtered.every((g) => selected.has(g.id))

  function toggle(gid: string) {
    if (selected.has(gid)) patch({ tasks: draft.tasks.filter((t) => t.groupId !== gid) })
    else patch({ tasks: [...draft.tasks, ...tasksFromGroups(groups.filter((g) => g.id === gid))] })
  }
  function toggleShown() {
    if (allShown) {
      const ids = new Set(f.filtered.map((g) => g.id))
      patch({ tasks: draft.tasks.filter((t) => !ids.has(t.groupId)) })
    } else {
      patch({ tasks: [...draft.tasks, ...tasksFromGroups(f.filtered.filter((g) => !selected.has(g.id)))] })
    }
  }

  if (!groups.length) {
    return (
      <Card>
        <EmptyState
          icon={<MapPin size={28} />}
          title="No groups saved yet"
          text="Add the Facebook Groups you've joined first. Your campaign draft is kept."
          action={<Button onClick={() => navigate('/groups?add=1')}>Add groups</Button>}
        />
      </Card>
    )
  }

  return (
    <div>
      <FilterBar f={f} countLabel={String(groups.length)} />
      <div className="mb-2 mt-4 flex items-center justify-between px-1">
        <span className="text-sm text-slate-500">{selected.size} selected</span>
        <button type="button" onClick={toggleShown} className="flex h-9 items-center gap-2 text-sm font-semibold text-brand-600">
          <Checkbox checked={allShown} className="h-5 w-5" />
          {allShown ? 'Unselect shown' : 'Select shown'}
        </button>
      </div>
      <Card className="divide-y divide-slate-100 overflow-hidden">
        {f.filtered.map((g) => {
          const on = selected.has(g.id)
          return (
            <button key={g.id} type="button" onClick={() => toggle(g.id)} className={cx('flex w-full items-center gap-3 px-4 py-3.5 text-left', on && 'bg-brand-50/60')} aria-pressed={on}>
              <Checkbox checked={on} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-slate-900">{g.name}</span>
                <span className="text-xs text-slate-500">
                  {g.category} · last post {timeAgo(g.lastPostedAt)}
                </span>
              </span>
            </button>
          )
        })}
      </Card>
    </div>
  )
}

/* ------------------------------------------------------------------- 4. Order */

function StepOrder({ draft, patch }: StepProps) {
  const t = draft.tasks
  function move(i: number, j: number) {
    if (j < 0 || j >= t.length) return
    const next = [...t]
    const [x] = next.splice(i, 1)
    next.splice(j, 0, x)
    patch({ tasks: next })
  }
  const sortBy = (key: (x: CampaignTask) => string) => patch({ tasks: [...t].sort((a, b) => key(a).localeCompare(key(b))) })

  return (
    <div>
      <p className="mb-3 text-sm text-slate-600">This is the order you'll be guided through. Use the arrows to rearrange.</p>
      <div className="mb-3 flex gap-2">
        <Button variant="outline" size="sm" onClick={() => sortBy((x) => x.groupName)}>
          <ArrowDownAZ size={16} /> Sort A–Z
        </Button>
        <Button variant="outline" size="sm" onClick={() => sortBy((x) => `${x.groupCategory} ${x.groupName}`)}>
          <MapPin size={16} /> By location
        </Button>
      </div>
      <Card className="divide-y divide-slate-100 overflow-hidden">
        {t.map((task, i) => (
          <div key={task.id} className="flex items-center gap-1 py-2 pl-3 pr-1">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-bold text-brand-700">{i + 1}</span>
            <span className="ml-1 min-w-0 flex-1">
              <span className="line-clamp-2 break-words text-[15px] font-medium leading-tight text-slate-900">{task.groupName}</span>
              <span className="text-xs text-slate-500">{task.groupCategory}</span>
            </span>
            <IconButton label="Move to top" disabled={i === 0} onClick={() => move(i, 0)} className="w-9">
              <ArrowUpToLine size={18} />
            </IconButton>
            <IconButton label="Move up" disabled={i === 0} onClick={() => move(i, i - 1)} className="w-9">
              <ArrowUp size={18} />
            </IconButton>
            <IconButton label="Move down" disabled={i === t.length - 1} onClick={() => move(i, i + 1)} className="w-9">
              <ArrowDown size={18} />
            </IconButton>
            <IconButton label="Remove" onClick={() => patch({ tasks: t.filter((x) => x.id !== task.id) })} className="w-9 text-rose-500">
              <X size={18} />
            </IconButton>
          </div>
        ))}
      </Card>
    </div>
  )
}

/* ------------------------------------------------------------------ 5. Pacing */

function StepPacing({ draft, patch }: StepProps) {
  const custom = !PRESETS.includes(draft.intervalMinutes)
  const [showCustom, setShowCustom] = useState(custom)
  const total = Math.max(0, draft.tasks.length - 1) * draft.intervalMinutes
  return (
    <div>
      <Card className="mb-4 flex gap-3 bg-brand-50/70 p-4 ring-brand-100">
        <Timer size={22} className="mt-0.5 shrink-0 text-brand-600" />
        <p className="text-sm text-brand-900">
          After you mark a group as published, the app waits this long before guiding you to the next one. It's a reminder to pace your
          work. The app never posts for you.
        </p>
      </Card>
      <div className="grid grid-cols-3 gap-2">
        {PRESETS.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => {
              setShowCustom(false)
              patch({ intervalMinutes: m })
            }}
            className={cx(
              'h-14 rounded-2xl text-[15px] font-semibold ring-2 transition',
              !showCustom && draft.intervalMinutes === m ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white text-slate-700 ring-slate-200',
            )}
          >
            {m === 0 ? 'No wait' : `${m} min`}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setShowCustom(true)}
          className={cx('h-14 rounded-2xl text-[15px] font-semibold ring-2 transition', showCustom ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white text-slate-700 ring-slate-200')}
        >
          Custom
        </button>
      </div>
      {showCustom && (
        <div className="mt-4">
          <Field label="Minutes between groups">
            <input
              className={inputCls}
              type="number"
              inputMode="numeric"
              min={0}
              max={1440}
              value={draft.intervalMinutes}
              onChange={(e) => patch({ intervalMinutes: Math.max(0, Math.min(1440, Number(e.target.value) || 0)) })}
            />
          </Field>
        </div>
      )}
      <div className="mt-5 flex items-center gap-2 rounded-2xl bg-white p-4 text-sm text-slate-600 ring-1 ring-slate-200">
        <Clock3 size={18} className="shrink-0 text-slate-400" />
        <span>
          {draft.tasks.length} groups · {fmtInterval(draft.intervalMinutes)} between groups · about <b className="text-slate-900">{fmtInterval(total)}</b> of waiting in
          total
        </span>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ 6. Review */

function StepReview({
  draft,
  missing,
  jump,
  openFirst,
  setOpenFirst,
}: {
  draft: Campaign
  missing: CampaignTask[]
  jump: (s: number) => void
  openFirst: boolean
  setOpenFirst: (v: boolean) => void
}) {
  const rows: [string, string, number][] = [
    ['Campaign', draft.name, 0],
    ['Media', `${draft.mediaIds.length} file${draft.mediaIds.length === 1 ? '' : 's'}`, 1],
    ['Groups', `${draft.tasks.length} group${draft.tasks.length === 1 ? '' : 's'}`, 2],
    ['Pacing', fmtInterval(draft.intervalMinutes) + ' between groups', 4],
  ]
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [])
  return (
    <div>
      <Card className="divide-y divide-slate-100">
        {rows.map(([k, v, s]) => (
          <button key={k} type="button" onClick={() => jump(s)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left active:bg-slate-50">
            <span className="w-20 shrink-0 text-sm text-slate-500">{k}</span>
            <span className="min-w-0 flex-1 truncate font-semibold text-slate-900">{v}</span>
            <span className="text-sm font-semibold text-brand-600">Edit</span>
          </button>
        ))}
      </Card>
      {missing.length > 0 && (
        <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
          {missing.length} group{missing.length > 1 ? 's were' : ' was'} deleted and will be left out.
        </p>
      )}

      <SectionTitle>Publishing order</SectionTitle>
      <Card className="divide-y divide-slate-100">
        {draft.tasks.map((t, i) => (
          <div key={t.id} className="flex items-center gap-3 px-4 py-2.5">
            <span className="w-6 text-right text-sm font-bold text-brand-600">{i + 1}</span>
            <span className="min-w-0 flex-1 truncate text-[15px] text-slate-800">{t.groupName}</span>
            <span className="shrink-0 text-xs text-slate-400">{t.groupCategory}</span>
          </div>
        ))}
      </Card>

      <SectionTitle>Post preview</SectionTitle>
      <PostPreview text={draft.text} mediaIds={draft.mediaIds} groupName={draft.tasks[0]?.groupName} />

      <Card className="mt-4 px-4">
        <Toggle
          checked={openFirst}
          onChange={setOpenFirst}
          label="Open the first group when I start"
          hint="Copies your text and opens group 1 in Facebook right away"
        />
      </Card>
    </div>
  )
}
