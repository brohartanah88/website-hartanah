import { Copy, FileText, Megaphone, MoreVertical, PenSquare, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { MediaThumb } from '../components/media'
import { Button, Card, confirmDialog, EmptyState, IconButton, Page, PageHeader, SectionTitle, Sheet } from '../components/ui'
import { navigate } from '../lib/router'
import { useStore } from '../lib/store'
import { BUILT_IN_TEMPLATES } from '../lib/templates'
import type { Post } from '../lib/types'
import { timeAgo, uid } from '../lib/util'

export default function Posts() {
  const { posts, media, templates, savePost, deletePost, toast } = useStore()
  const [menu, setMenu] = useState<Post | null>(null)
  const list = [...posts].sort((a, b) => b.updatedAt - a.updatedAt)
  const allTemplates = [...templates.sort((a, b) => b.createdAt - a.createdAt), ...BUILT_IN_TEMPLATES]

  async function duplicate(p: Post) {
    const now = Date.now()
    const copy: Post = { ...p, id: uid(), title: `${p.title || 'Untitled post'} (copy)`, mediaIds: [...p.mediaIds], createdAt: now, updatedAt: now }
    await savePost(copy)
    setMenu(null)
    toast('Post duplicated')
  }

  return (
    <>
      <PageHeader
        title="Create Post"
        subtitle="Drafts & copywriting templates"
        actions={
          <Button size="sm" onClick={() => navigate('/post/new')}>
            <Plus size={18} /> New post
          </Button>
        }
      />
      <Page>
        {list.length === 0 ? (
          <Card>
            <EmptyState
              icon={<PenSquare size={30} />}
              title="Write your first property ad"
              text="Write the copy, add photos and videos, and preview it before you start posting."
              action={
                <Button size="lg" onClick={() => navigate('/post/new')}>
                  <Plus size={20} /> New post
                </Button>
              }
            />
          </Card>
        ) : (
          <div className="space-y-3">
            {list.map((p) => {
              const cover = p.mediaIds.map((id) => media[id]).find(Boolean)
              return (
                <Card key={p.id} className="flex items-stretch overflow-hidden">
                  <button type="button" onClick={() => navigate(`/post/${p.id}`)} className="flex min-w-0 flex-1 gap-3 p-3 text-left active:bg-slate-50">
                    {cover ? (
                      <MediaThumb item={cover} className="h-20 w-20 shrink-0 rounded-xl" />
                    ) : (
                      <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-400">
                        <FileText size={28} />
                      </div>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-slate-900">{p.title || 'Untitled post'}</span>
                      <span className="mt-0.5 line-clamp-2 text-sm text-slate-500">{p.text || 'No text yet'}</span>
                      <span className="mt-1 block text-xs text-slate-400">
                        {p.mediaIds.length} media · edited {timeAgo(p.updatedAt)}
                      </span>
                    </span>
                  </button>
                  <IconButton label="More options" onClick={() => setMenu(p)} className="h-auto rounded-none">
                    <MoreVertical size={20} />
                  </IconButton>
                </Card>
              )
            })}
          </div>
        )}

        <SectionTitle>Start from a template</SectionTitle>
        <Card className="divide-y divide-slate-100">
          {allTemplates.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => navigate(`/post/new?template=${encodeURIComponent(t.id)}`)}
              className="flex w-full items-center gap-3 px-4 py-3.5 text-left active:bg-slate-50"
            >
              <FileText size={18} className="shrink-0 text-brand-500" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-slate-900">{t.name}</span>
                <span className="block truncate text-xs text-slate-500">{t.text.split('\n')[0]}</span>
              </span>
              {!t.builtIn && <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700">Mine</span>}
            </button>
          ))}
        </Card>
      </Page>

      <Sheet open={!!menu} onClose={() => setMenu(null)} title={menu?.title || 'Untitled post'}>
        {menu && (
          <div className="space-y-2 pb-2">
            <Button variant="secondary" size="lg" block className="justify-start" onClick={() => navigate(`/campaigns/new?post=${menu.id}`)}>
              <Megaphone size={20} /> Use in a new campaign
            </Button>
            <Button variant="outline" size="lg" block className="justify-start" onClick={() => navigate(`/post/${menu.id}`)}>
              <PenSquare size={20} /> Edit
            </Button>
            <Button variant="outline" size="lg" block className="justify-start" onClick={() => duplicate(menu)}>
              <Copy size={20} /> Duplicate
            </Button>
            <Button
              variant="danger"
              size="lg"
              block
              className="justify-start"
              onClick={async () => {
                if (await confirmDialog({ title: 'Delete this post?', message: 'Campaigns already created keep their own copy of the text.', confirmText: 'Delete', danger: true })) {
                  await deletePost(menu.id)
                  setMenu(null)
                  toast('Post deleted')
                }
              }}
            >
              <Trash2 size={20} /> Delete
            </Button>
          </div>
        )}
      </Sheet>
    </>
  )
}
