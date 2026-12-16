import { Bell, Download, HardDrive, ShieldCheck, Smartphone, Trash2, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button, Card, confirmDialog, Field, inputCls, Page, PageHeader, SectionTitle, Toggle } from '../components/ui'
import { notificationsSupported, requestNotifications } from '../lib/alerts'
import { downloadBlob, exportBackup, importBackup, wipeAll } from '../lib/backup'
import { isStandalone, useInstallPrompt } from '../lib/install'
import { useStore } from '../lib/store'
import type { OpenMode } from '../lib/types'
import { cx, fmtBytes, fmtInterval, isAndroid } from '../lib/util'

const OPEN_MODES: { v: OpenMode; label: string; hint: string }[] = [
  { v: 'app', label: 'Facebook app', hint: 'Falls back to Chrome if not installed' },
  { v: 'lite', label: 'Facebook Lite', hint: 'Falls back to Chrome if not installed' },
  { v: 'browser', label: 'Browser', hint: 'Always open in Chrome' },
]

export default function SettingsPage() {
  const { settings, updateSettings, toast, reload, groups, posts, campaigns } = useStore()
  const { canInstall, install } = useInstallPrompt()
  const [name, setName] = useState(settings.agentName)
  const [withMedia, setWithMedia] = useState(false)
  const [busy, setBusy] = useState(false)
  const [usage, setUsage] = useState<{ used: number; quota: number } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    navigator.storage?.estimate?.().then((e) => setUsage({ used: e.usage ?? 0, quota: e.quota ?? 0 }))
  }, [posts, campaigns])

  return (
    <>
      <PageHeader title="Settings" backTo="/" />
      <Page>
        <Card className="p-4">
          <Field label="Your name (shown in post previews)">
            <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} onBlur={() => updateSettings({ agentName: name.trim() })} placeholder="e.g. Khairul" />
          </Field>
        </Card>

        <SectionTitle>Opening Facebook Groups</SectionTitle>
        <Card className="p-2">
          {OPEN_MODES.map((m) => (
            <button
              key={m.v}
              type="button"
              onClick={() => updateSettings({ openMode: m.v })}
              className={cx('flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left', settings.openMode === m.v && 'bg-brand-50')}
            >
              <span className={cx('h-5 w-5 shrink-0 rounded-full border-2', settings.openMode === m.v ? 'border-[6px] border-brand-600' : 'border-slate-300')} />
              <span>
                <span className="block font-medium text-slate-900">{m.label}</span>
                <span className="block text-xs text-slate-500">{m.hint}</span>
              </span>
            </button>
          ))}
          {!isAndroid() && <p className="px-3 pb-2 text-xs text-slate-500">On a computer, groups always open in a new browser tab.</p>}
        </Card>
        <Card className="mt-3 px-4">
          <Toggle
            checked={settings.copyOnOpen}
            onChange={(v) => updateSettings({ copyOnOpen: v })}
            label="Copy text when opening a group"
            hint="One tap: copy the post and open the group"
          />
        </Card>

        <SectionTitle>Pacing & reminders</SectionTitle>
        <Card className="divide-y divide-slate-100 px-4">
          <div className="py-3">
            <Field label={`Default interval: ${fmtInterval(settings.defaultIntervalMinutes)}`}>
              <select className={inputCls} value={settings.defaultIntervalMinutes} onChange={(e) => updateSettings({ defaultIntervalMinutes: Number(e.target.value) })}>
                {[0, 5, 10, 15, 20, 30, 45, 60].map((m) => (
                  <option key={m} value={m}>
                    {fmtInterval(m)}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Toggle checked={settings.sound} onChange={(v) => updateSettings({ sound: v })} label="Sound when the next group is ready" />
          <Toggle checked={settings.vibrate} onChange={(v) => updateSettings({ vibrate: v })} label="Vibrate when the next group is ready" />
          {notificationsSupported() && (
            <Toggle
              checked={settings.notify && Notification.permission === 'granted'}
              onChange={async (v) => {
                if (v && !(await requestNotifications())) {
                  toast('Notifications are blocked. Allow them in Chrome site settings.', 'error')
                  return
                }
                updateSettings({ notify: v })
              }}
              label="Notification when the next group is ready"
              hint="Shown while the app is in the background but still open"
            />
          )}
        </Card>

        <SectionTitle>Install</SectionTitle>
        <Card className="p-4">
          <div className="flex items-start gap-3">
            <Smartphone size={22} className="mt-0.5 shrink-0 text-brand-600" />
            <div className="flex-1 text-sm text-slate-600">
              {isStandalone() ? (
                <span className="font-medium text-emerald-700">Installed. You're using the app version.</span>
              ) : (
                <>
                  Add this app to your Home Screen: in Chrome tap <b>⋮</b> → <b>Add to Home screen</b> (or <b>Install app</b>).
                </>
              )}
            </div>
          </div>
          {canInstall && (
            <Button block className="mt-3" onClick={install}>
              <Download size={18} /> Install app
            </Button>
          )}
        </Card>

        <SectionTitle>Backup & data</SectionTitle>
        <Card className="space-y-3 p-4">
          <p className="flex items-start gap-2 text-sm text-slate-600">
            <HardDrive size={18} className="mt-0.5 shrink-0 text-slate-400" />
            Everything is stored only on this phone: {groups.length} groups, {posts.length} posts, {campaigns.length} campaigns
            {usage && ` (${fmtBytes(usage.used)} used)`}. Back up before changing phones or clearing Chrome data.
          </p>
          <Toggle checked={withMedia} onChange={setWithMedia} label="Include photos & videos in backup" hint="Makes the file much larger" />
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="secondary"
              disabled={busy}
              onClick={async () => {
                setBusy(true)
                try {
                  const blob = await exportBackup(withMedia)
                  downloadBlob(blob, `group-marketing-backup-${new Date().toISOString().slice(0, 10)}.json`)
                  toast(`Backup saved (${fmtBytes(blob.size)})`)
                } finally {
                  setBusy(false)
                }
              }}
            >
              <Download size={18} /> Export
            </Button>
            <Button variant="outline" disabled={busy} onClick={() => fileRef.current?.click()}>
              <Upload size={18} /> Import
            </Button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              setBusy(true)
              try {
                const r = await importBackup(f)
                await reload()
                toast(`Imported ${r.groups} groups, ${r.posts} posts, ${r.campaigns} campaigns`)
              } catch (err) {
                toast((err as Error).message || 'Import failed', 'error')
              } finally {
                setBusy(false)
              }
            }}
          />
          <Button
            variant="danger"
            block
            onClick={async () => {
              if (
                await confirmDialog({
                  title: 'Delete all data?',
                  message: 'Groups, posts, media and campaigns will be permanently removed from this phone.',
                  confirmText: 'Delete all',
                  danger: true,
                })
              ) {
                await wipeAll()
                await updateSettings({ selectedGroupIds: [] })
                await reload()
                toast('All data deleted')
              }
            }}
          >
            <Trash2 size={18} /> Delete all data
          </Button>
        </Card>

        <SectionTitle>How this app works with Facebook</SectionTitle>
        <Card className="space-y-2 p-4 text-sm text-slate-600">
          <p className="flex gap-2">
            <ShieldCheck size={18} className="mt-0.5 shrink-0 text-emerald-600" />
            <span>
              Meta removed the Facebook Groups posting API in April 2024, so no app can post to groups for you. This assistant prepares your content,
              opens each group, and tracks your progress. <b>You publish each post yourself</b>.
            </span>
          </p>
          <p className="flex gap-2">
            <Bell size={18} className="mt-0.5 shrink-0 text-brand-600" />
            <span>It never asks for your Facebook password or tokens, never reads Facebook pages, and never clicks anything in Facebook.</span>
          </p>
        </Card>
        <p className="mt-6 text-center text-xs text-slate-400">Group Marketing Assistant · v1.0</p>
      </Page>
    </>
  )
}
