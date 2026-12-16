import { ArrowRight, ExternalLink, ListPlus, MapPin, Pencil, Plus, StickyNote, Trash2, Users } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Button, Card, Checkbox, Chip, confirmDialog, EmptyState, Field, IconButton, inputCls, Page, PageHeader, SearchInput, Sheet } from '../components/ui'
import { navigate, useRoute } from '../lib/router'
import { useStore } from '../lib/store'
import { DEFAULT_CATEGORIES, type FbGroup, type OpenMode } from '../lib/types'
import { cx, isFbGroupUrl, normalizeFbUrl, openGroup, timeAgo, uid } from '../lib/util'

export function useCategories() {
  const { groups } = useStore()
  return useMemo(() => {
    const extra = [...new Set(groups.map((g) => g.category).filter((c) => c && !DEFAULT_CATEGORIES.includes(c)))].sort()
    const all = [...DEFAULT_CATEGORIES.filter((c) => c !== 'Other'), ...extra, 'Other']
    return all
  }, [groups])
}

/** Search + location filter shared by the Groups page and the campaign wizard. */
export function useGroupFilter(groups: FbGroup[]) {
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('All')
  const usedCats = useMemo(() => {
    const order = [...DEFAULT_CATEGORIES]
    const set = new Set(groups.map((g) => g.category || 'Other'))
    return [...set].sort((a, b) => {
      const ia = order.indexOf(a)
      const ib = order.indexOf(b)
      return (ia < 0 ? 50 : ia) - (ib < 0 ? 50 : ib) || a.localeCompare(b)
    })
  }, [groups])
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return groups.filter(
      (g) =>
        (cat === 'All' || (g.category || 'Other') === cat) &&
        (!needle || [g.name, g.url, g.category, g.notes].some((f) => f?.toLowerCase().includes(needle))),
    )
  }, [groups, q, cat])
  return { q, setQ, cat, setCat, usedCats, filtered }
}

export function FilterBar({ f, countLabel }: { f: ReturnType<typeof useGroupFilter>; countLabel?: string }) {
  return (
    <div className="space-y-3">
      <SearchInput value={f.q} onChange={f.setQ} placeholder="Search groups, URL or notes" />
      {f.usedCats.length > 1 && (
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
          <Chip active={f.cat === 'All'} onClick={() => f.setCat('All')}>
            All{countLabel ? ` · ${countLabel}` : ''}
          </Chip>
          {f.usedCats.map((c) => (
            <Chip key={c} active={f.cat === c} onClick={() => f.setCat(c)}>
              {c}
            </Chip>
          ))}
        </div>
      )}
    </div>
  )
}

export default function Groups() {
  const { groups, settings, updateSettings, deleteGroup, toast } = useStore()
  const { query } = useRoute()
  const f = useGroupFilter(groups)
  const [editing, setEditing] = useState<FbGroup | 'new' | null>(null)
  const [bulk, setBulk] = useState(false)
  const selected = new Set(settings.selectedGroupIds)
  const shownSelected = f.filtered.filter((g) => selected.has(g.id)).length
  const allShownSelected = f.filtered.length > 0 && shownSelected === f.filtered.length

  useEffect(() => {
    if (query.get('add')) {
      setEditing('new')
      navigate('/groups', true)
    }
  }, [query])

  function toggle(id: string) {
    const next = selected.has(id) ? settings.selectedGroupIds.filter((x) => x !== id) : [...settings.selectedGroupIds, id]
    updateSettings({ selectedGroupIds: next })
  }

  function toggleAllShown() {
    const ids = new Set(f.filtered.map((g) => g.id))
    const next = allShownSelected
      ? settings.selectedGroupIds.filter((x) => !ids.has(x))
      : [...settings.selectedGroupIds, ...f.filtered.filter((g) => !selected.has(g.id)).map((g) => g.id)]
    updateSettings({ selectedGroupIds: next })
  }

  return (
    <>
      <PageHeader
        title="Facebook Groups"
        subtitle={`${groups.length} saved · ${selected.size} selected`}
        actions={
          <>
            <IconButton label="Add many groups" onClick={() => setBulk(true)}>
              <ListPlus size={22} />
            </IconButton>
            <Button size="sm" onClick={() => setEditing('new')}>
              <Plus size={18} /> Add
            </Button>
          </>
        }
      />
      <Page className={selected.size ? 'pb-48' : undefined}>
        {groups.length === 0 ? (
          <EmptyState
            icon={<Users size={30} />}
            title="No groups yet"
            text="Add the Facebook Groups you have joined. They are saved on this phone, so you only add them once."
            action={
              <div className="flex flex-col gap-2">
                <Button size="lg" onClick={() => setEditing('new')}>
                  <Plus size={20} /> Add a group
                </Button>
                <Button variant="ghost" onClick={() => setBulk(true)}>
                  <ListPlus size={18} /> Paste a list of groups
                </Button>
              </div>
            }
          />
        ) : (
          <>
            <FilterBar f={f} countLabel={String(groups.length)} />
            <div className="mb-2 mt-4 flex items-center justify-between px-1">
              <span className="text-sm text-slate-500">
                {f.filtered.length} group{f.filtered.length === 1 ? '' : 's'}
              </span>
              {f.filtered.length > 0 && (
                <button type="button" onClick={toggleAllShown} className="flex h-9 items-center gap-2 text-sm font-semibold text-brand-600">
                  <Checkbox checked={allShownSelected} className="h-5 w-5" />
                  {allShownSelected ? 'Unselect shown' : 'Select shown'}
                </button>
              )}
            </div>
            <Card className="divide-y divide-slate-100 overflow-hidden">
              {f.filtered.map((g) => (
                <GroupRow key={g.id} g={g} selected={selected.has(g.id)} onToggle={() => toggle(g.id)} onEdit={() => setEditing(g)} openMode={settings.openMode} />
              ))}
              {f.filtered.length === 0 && <div className="p-6 text-center text-sm text-slate-500">No groups match your search.</div>}
            </Card>
          </>
        )}
      </Page>

      {selected.size > 0 && (
        <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 px-4 pb-3">
          <div className="mx-auto flex max-w-2xl items-center gap-2 rounded-2xl bg-slate-900 p-2 pl-4 text-white shadow-xl">
            <span className="flex-1 text-sm font-medium">{selected.size} selected</span>
            <Button variant="ghost" size="sm" className="!text-slate-300 active:!bg-white/10" onClick={() => updateSettings({ selectedGroupIds: [] })}>
              Clear
            </Button>
            <Button size="md" onClick={() => navigate('/campaigns/new?fromSelection=1')}>
              Create campaign <ArrowRight size={18} />
            </Button>
          </div>
        </div>
      )}

      <GroupForm
        group={editing}
        onClose={() => setEditing(null)}
        onDelete={async (g) => {
          if (await confirmDialog({ title: `Delete "${g.name}"?`, message: 'Past campaigns keep their record of this group.', confirmText: 'Delete', danger: true })) {
            await deleteGroup(g.id)
            setEditing(null)
            toast('Group deleted')
          }
        }}
      />
      <BulkAdd open={bulk} onClose={() => setBulk(false)} />
    </>
  )
}

function GroupRow({ g, selected, onToggle, onEdit, openMode }: { g: FbGroup; selected: boolean; onToggle: () => void; onEdit: () => void; openMode: OpenMode }) {
  return (
    <div className={cx('flex items-center gap-1 pr-1 transition-colors', selected && 'bg-brand-50/60')}>
      <button type="button" onClick={onToggle} className="flex min-w-0 flex-1 items-center gap-3 py-3.5 pl-4 text-left" aria-pressed={selected}>
        <Checkbox checked={selected} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold text-slate-900">{g.name}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
            <span className="inline-flex items-center gap-0.5 font-medium text-brand-700">
              <MapPin size={12} /> {g.category || 'Other'}
            </span>
            <span>Last post: {timeAgo(g.lastPostedAt)}</span>
          </span>
          {g.notes && (
            <span className="mt-1 flex items-start gap-1 text-xs text-slate-500">
              <StickyNote size={12} className="mt-0.5 shrink-0" /> <span className="line-clamp-1">{g.notes}</span>
            </span>
          )}
        </span>
      </button>
      <IconButton label={`Open ${g.name}`} onClick={() => openGroup(g.url, openMode)}>
        <ExternalLink size={19} />
      </IconButton>
      <IconButton label={`Edit ${g.name}`} onClick={onEdit}>
        <Pencil size={18} />
      </IconButton>
    </div>
  )
}

function GroupForm({ group, onClose, onDelete }: { group: FbGroup | 'new' | null; onClose: () => void; onDelete: (g: FbGroup) => void }) {
  const { saveGroup, groups, toast, settings } = useStore()
  const categories = useCategories()
  const [name, setName] = useState('')
  const [url, setUrl] = useState('')
  const [category, setCategory] = useState('Rawang')
  const [custom, setCustom] = useState('')
  const [notes, setNotes] = useState('')
  const [tried, setTried] = useState(false)
  const existing = group && group !== 'new' ? group : null

  useEffect(() => {
    if (!group) return
    setTried(false)
    setCustom('')
    if (group === 'new') {
      setName('')
      setUrl('')
      setCategory('Rawang')
      setNotes('')
    } else {
      setName(group.name)
      setUrl(group.url)
      setCategory(group.category || 'Other')
      setNotes(group.notes)
    }
  }, [group])

  const normalized = normalizeFbUrl(url)
  const urlOk = isFbGroupUrl(normalized)
  const duplicate = groups.find((g) => g.url === normalized && g.id !== existing?.id)
  const finalCategory = category === '__custom' ? custom.trim() || 'Other' : category

  async function submit() {
    setTried(true)
    if (!name.trim() || !url.trim()) return
    const now = Date.now()
    await saveGroup({
      id: existing?.id ?? uid(),
      name: name.trim(),
      url: normalized,
      category: finalCategory,
      notes: notes.trim(),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      lastPostedAt: existing?.lastPostedAt,
    })
    toast(existing ? 'Group updated' : 'Group added')
    onClose()
  }

  return (
    <Sheet
      open={!!group}
      onClose={onClose}
      title={existing ? 'Edit group' : 'Add Facebook Group'}
      footer={
        <div className="flex gap-2">
          {existing && (
            <Button variant="danger" size="lg" onClick={() => onDelete(existing)} aria-label="Delete group">
              <Trash2 size={18} />
            </Button>
          )}
          <Button size="lg" block onClick={submit}>
            {existing ? 'Save changes' : 'Save group'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Field label="Group name">
          <input className={cx(inputCls, tried && !name.trim() && 'ring-rose-400')} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Rawang Community" autoCapitalize="words" />
        </Field>
        <Field
          label="Facebook Group URL"
          hint={
            url && !urlOk ? (
              <span className="text-amber-700">This doesn't look like a facebook.com/groups/… link. You can still save it.</span>
            ) : duplicate ? (
              <span className="text-amber-700">Already saved as "{duplicate.name}".</span>
            ) : (
              'In the Facebook app: open the group → Share → Copy link, then paste here.'
            )
          }
        >
          <div className="flex gap-2">
            <input
              className={cx(inputCls, tried && !url.trim() && 'ring-rose-400')}
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onBlur={() => url && setUrl(normalizeFbUrl(url))}
              placeholder="https://www.facebook.com/groups/…"
              inputMode="url"
              autoCapitalize="off"
              autoCorrect="off"
            />
            <Button variant="outline" size="lg" disabled={!url} onClick={() => openGroup(normalized, settings.openMode)} aria-label="Test link">
              <ExternalLink size={18} />
            </Button>
          </div>
        </Field>
        <Field label="Location / category">
          <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value)}>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
            <option value="__custom">+ New location…</option>
          </select>
        </Field>
        {category === '__custom' && (
          <Field label="New location name">
            <input className={inputCls} value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="e.g. Kapar" autoCapitalize="words" autoFocus />
          </Field>
        )}
        <Field label="Notes" hint="Group rules, posting days, admin approval, etc.">
          <textarea className={cx(inputCls, 'min-h-24')} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Property posts only on weekends" />
        </Field>
      </div>
    </Sheet>
  )
}

function BulkAdd({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { saveGroups, groups, toast } = useStore()
  const categories = useCategories()
  const [text, setText] = useState('')
  const [category, setCategory] = useState('Rawang')

  const parsed = useMemo(() => {
    const known = new Set(groups.map((g) => g.url))
    return text
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const parts = line.split('|').map((p) => p.trim())
        const urlPart = parts.find((p) => /facebook\.com|fb\.com/i.test(p)) ?? ''
        const url = normalizeFbUrl(urlPart)
        const rest = parts.filter((p) => p !== urlPart)
        const slug = url.match(/groups\/([^/]+)/)?.[1] ?? ''
        const name = rest[0] || decodeURIComponent(slug).replace(/[-_.]+/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase()) || 'Unnamed group'
        return { name, url, category: rest[1] || category, ok: !!urlPart, dup: known.has(url) }
      })
  }, [text, groups, category])
  const valid = parsed.filter((p) => p.ok && !p.dup)

  async function submit() {
    const now = Date.now()
    await saveGroups(valid.map((p) => ({ id: uid(), name: p.name, url: p.url, category: p.category, notes: '', createdAt: now, updatedAt: now })))
    toast(`${valid.length} group${valid.length === 1 ? '' : 's'} added`)
    setText('')
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Add many groups"
      footer={
        <Button size="lg" block disabled={!valid.length} onClick={submit}>
          Add {valid.length || ''} group{valid.length === 1 ? '' : 's'}
        </Button>
      }
    >
      <p className="mb-3 text-sm text-slate-600">
        One group per line. Use <code className="rounded bg-slate-100 px-1">Name | URL | Location</code> or just paste the links.
      </p>
      <textarea
        className={cx(inputCls, 'min-h-40 font-mono text-sm')}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={'Rawang Community | https://www.facebook.com/groups/rawang | Rawang\nhttps://www.facebook.com/groups/klangproperty'}
        autoCapitalize="off"
        autoCorrect="off"
      />
      <div className="mt-3">
        <Field label="Location for lines without one">
          <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value)}>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
      </div>
      {parsed.length > 0 && (
        <ul className="mt-4 space-y-1.5 text-sm">
          {parsed.map((p, i) => (
            <li key={i} className={cx('rounded-lg px-3 py-2', p.ok && !p.dup ? 'bg-emerald-50 text-emerald-900' : 'bg-amber-50 text-amber-900')}>
              <b>{p.name}</b> · {p.category}
              {!p.ok && ' · no Facebook link found'}
              {p.dup && ' · already saved'}
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  )
}
