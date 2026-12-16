import { Globe2, MessageCircle, MoreHorizontal, Share2, ThumbsUp, Users } from 'lucide-react'
import { useState } from 'react'
import { useStore } from '../lib/store'
import type { MediaItem } from '../lib/types'
import { cx } from '../lib/util'
import { MediaThumb } from './media'

/** Approximation of how a group post looks in the feed. Not affiliated with Facebook. */
export function PostPreview({ text, mediaIds, groupName }: { text: string; mediaIds: string[]; groupName?: string }) {
  const { media, settings } = useStore()
  const [expanded, setExpanded] = useState(false)
  const items = mediaIds.map((id) => media[id]).filter(Boolean)
  const long = text.length > 280 || text.split('\n').length > 6
  const shown = expanded || !long ? text : text.split('\n').slice(0, 6).join('\n').slice(0, 280)
  const name = settings.agentName || 'You'

  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-card ring-1 ring-slate-900/5">
      <div className="flex items-center gap-2.5 px-4 pt-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-700">
          {name.slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1 leading-tight">
          <div className="truncate text-[15px] font-semibold text-slate-900">
            {groupName ? (
              <>
                <Users size={13} className="mr-1 inline text-slate-500" />
                {groupName}
              </>
            ) : (
              name
            )}
          </div>
          <div className="flex items-center gap-1 text-xs text-slate-500">
            {groupName && <span className="font-medium text-slate-600">{name} ·</span>} Just now · <Globe2 size={11} />
          </div>
        </div>
        <MoreHorizontal size={20} className="text-slate-400" />
      </div>
      <div className="whitespace-pre-wrap break-words px-4 py-3 text-[15px] leading-snug text-slate-900">
        {text ? (
          <>
            {shown}
            {long && !expanded && (
              <>
                {'… '}
                <button type="button" className="font-semibold text-slate-500" onClick={() => setExpanded(true)}>
                  See more
                </button>
              </>
            )}
          </>
        ) : (
          <span className="text-slate-400">Your post text will appear here…</span>
        )}
      </div>
      {items.length > 0 && <MediaCollage items={items} />}
      <div className="flex items-center justify-around border-t border-slate-100 py-1.5 text-sm font-semibold text-slate-500">
        <span className="flex items-center gap-1.5 py-1.5">
          <ThumbsUp size={17} /> Like
        </span>
        <span className="flex items-center gap-1.5 py-1.5">
          <MessageCircle size={17} /> Comment
        </span>
        <span className="flex items-center gap-1.5 py-1.5">
          <Share2 size={17} /> Share
        </span>
      </div>
    </div>
  )
}

function MediaCollage({ items }: { items: MediaItem[] }) {
  const n = items.length
  const show = items.slice(0, n > 5 ? 5 : n)
  const extra = n - 5
  const layout =
    n === 1 ? 'grid-cols-1' : n === 2 ? 'grid-cols-2' : n === 3 ? 'grid-cols-2 grid-rows-2' : n === 4 ? 'grid-cols-2 grid-rows-2' : 'grid-cols-6 grid-rows-2'
  return (
    <div className={cx('grid gap-0.5', layout)}>
      {show.map((m, i) => (
        <div
          key={m.id}
          className={cx(
            'relative',
            n === 1 && 'max-h-[420px]',
            n === 3 && i === 0 && 'row-span-2',
            n >= 5 && (i < 2 ? 'col-span-3' : 'col-span-2'),
          )}
        >
          <MediaThumb item={m} className={cx('h-full w-full', n === 1 ? 'aspect-[4/3]' : n === 3 && i === 0 ? '' : 'aspect-square')} controls={n === 1} />
          {i === 4 && extra > 0 && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-2xl font-bold text-white">+{extra}</div>
          )}
        </div>
      ))}
    </div>
  )
}
