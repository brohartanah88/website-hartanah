import { ArrowLeft, Search, X } from 'lucide-react'
import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { back } from '../lib/router'
import { cx } from '../lib/util'
import type { CampaignStatus, TaskStatus } from '../lib/types'

/* ---------------------------------------------------------------------- Button */

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success' | 'outline'
type Size = 'sm' | 'md' | 'lg' | 'xl'

const variants: Record<Variant, string> = {
  primary: 'bg-brand-600 text-white shadow-sm shadow-brand-600/30 active:bg-brand-700 disabled:bg-brand-300',
  secondary: 'bg-brand-50 text-brand-700 active:bg-brand-100 disabled:text-brand-300',
  outline: 'bg-white text-slate-700 ring-1 ring-slate-200 active:bg-slate-50 disabled:text-slate-300',
  ghost: 'text-slate-600 active:bg-slate-100 disabled:text-slate-300',
  danger: 'bg-rose-50 text-rose-700 active:bg-rose-100 disabled:text-rose-300',
  success: 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/30 active:bg-emerald-700 disabled:bg-emerald-300',
}
const sizes: Record<Size, string> = {
  sm: 'h-9 px-3 text-sm rounded-lg gap-1.5',
  md: 'h-11 px-4 text-[15px] rounded-xl gap-2',
  lg: 'h-12 px-5 text-base rounded-xl gap-2',
  xl: 'h-14 px-6 text-base rounded-2xl gap-2.5',
}

export function Button({
  variant = 'primary',
  size = 'md',
  block,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; block?: boolean }) {
  return (
    <button
      type="button"
      {...rest}
      className={cx(
        'inline-flex select-none items-center justify-center font-semibold transition-colors disabled:cursor-not-allowed',
        variants[variant],
        sizes[size],
        block && 'w-full',
        className,
      )}
    />
  )
}

export function IconButton({
  label,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      className={cx(
        'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors active:bg-slate-100 disabled:opacity-30',
        className,
      )}
    />
  )
}

/* ------------------------------------------------------------------ Layout bits */

export function Card({ className, children, ...rest }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div {...rest} className={cx('rounded-2xl bg-white shadow-card ring-1 ring-slate-900/5', className)}>
      {children}
    </div>
  )
}

export function PageHeader({
  title,
  subtitle,
  backTo,
  actions,
}: {
  title: string
  subtitle?: ReactNode
  backTo?: string
  actions?: ReactNode
}) {
  return (
    <header className="pt-safe sticky top-0 z-20 border-b border-slate-200/70 bg-canvas/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-2xl items-center gap-1 px-3">
        {backTo && (
          <IconButton label="Back" onClick={() => back(backTo)} className="-ml-1">
            <ArrowLeft size={22} />
          </IconButton>
        )}
        <div className={cx('min-w-0 flex-1', !backTo && 'pl-1')}>
          <h1 className="truncate text-lg font-bold tracking-tight text-slate-900">{title}</h1>
          {subtitle && <div className="-mt-0.5 truncate text-xs text-slate-500">{subtitle}</div>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
      </div>
    </header>
  )
}

export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return <main className={cx('mx-auto max-w-2xl px-4 pb-28 pt-4', className)}>{children}</main>
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2 mt-6 flex items-center justify-between px-1">
      <h2 className="text-[13px] font-semibold uppercase tracking-wide text-slate-500">{children}</h2>
      {action}
    </div>
  )
}

export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon: ReactNode
  title: string
  text?: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">{icon}</div>
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      {text && <p className="mt-1 max-w-xs text-sm text-slate-500">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

/* ---------------------------------------------------------------------- Inputs */

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-slate-700">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  )
}

export const inputCls =
  'w-full rounded-xl border-0 bg-white px-3.5 py-3 text-slate-900 ring-1 ring-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500'

export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="relative">
      <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cx(inputCls, 'pl-10 pr-10')}
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => onChange('')}
          className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400"
        >
          <X size={18} />
        </button>
      )}
    </div>
  )
}

export function Chip({ active, children, onClick }: { active?: boolean; children: ReactNode; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        'h-9 shrink-0 whitespace-nowrap rounded-full px-3.5 text-sm font-medium transition-colors',
        active ? 'bg-brand-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200',
      )}
    >
      {children}
    </button>
  )
}

export function Checkbox({ checked, className }: { checked: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      className={cx(
        'flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition-colors',
        checked ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-white',
        className,
      )}
    >
      {checked && (
        <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="M3.5 8.5l3 3 6-7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
  )
}

export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex w-full items-center gap-3 py-3 text-left">
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium text-slate-800">{label}</span>
        {hint && <span className="block text-xs text-slate-500">{hint}</span>}
      </span>
      <span className={cx('relative h-7 w-12 shrink-0 rounded-full transition-colors', checked ? 'bg-brand-600' : 'bg-slate-300')}>
        <span className={cx('absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
      </span>
    </button>
  )
}

/* ---------------------------------------------------------------- Status & meters */

const campaignStatusStyle: Record<CampaignStatus, string> = {
  draft: 'bg-slate-100 text-slate-600',
  running: 'bg-brand-100 text-brand-700',
  paused: 'bg-amber-100 text-amber-800',
  completed: 'bg-emerald-100 text-emerald-700',
  cancelled: 'bg-rose-100 text-rose-700',
}
const campaignStatusLabel: Record<CampaignStatus, string> = {
  draft: 'Draft',
  running: 'In progress',
  paused: 'Paused',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

export function CampaignStatusPill({ status }: { status: CampaignStatus }) {
  return (
    <span className={cx('inline-flex h-6 items-center rounded-full px-2.5 text-xs font-semibold', campaignStatusStyle[status])}>
      {campaignStatusLabel[status]}
    </span>
  )
}

export const taskStatusStyle: Record<TaskStatus, string> = {
  pending: 'bg-slate-100 text-slate-600',
  published: 'bg-emerald-100 text-emerald-700',
  skipped: 'bg-amber-100 text-amber-800',
  failed: 'bg-rose-100 text-rose-700',
}

export function TaskStatusPill({ status }: { status: TaskStatus }) {
  return (
    <span className={cx('inline-flex h-6 items-center rounded-full px-2.5 text-xs font-semibold capitalize', taskStatusStyle[status])}>
      {status}
    </span>
  )
}

export function ProgressBar({ value, className }: { value: number; className?: string }) {
  return (
    <div className={cx('h-2 overflow-hidden rounded-full bg-brand-100', className)}>
      <div className="h-full rounded-full bg-brand-600 transition-all duration-500" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  )
}

/* ------------------------------------------------------------------ Bottom sheet */

export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  footer?: ReactNode
}) {
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal aria-label={title}>
      <div className="absolute inset-0 animate-fade bg-slate-900/40" onClick={onClose} />
      <div className="relative flex max-h-[92dvh] w-full max-w-lg animate-sheet flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden" />
        <div className="flex items-center gap-2 px-5 pb-2 pt-3">
          <h2 className="flex-1 text-lg font-bold text-slate-900">{title}</h2>
          <IconButton label="Close" onClick={onClose} className="-mr-2">
            <X size={22} />
          </IconButton>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">{children}</div>
        {footer && <div className="pb-safe border-t border-slate-100 px-5 pt-3 [&>*]:mb-3">{footer}</div>}
      </div>
    </div>
  )
}

/* -------------------------------------------------------------- Confirm dialog */

interface ConfirmOpts {
  title: string
  message?: string
  confirmText?: string
  danger?: boolean
}
let openConfirm: ((o: ConfirmOpts) => Promise<boolean>) | null = null

export function confirmDialog(o: ConfirmOpts) {
  return openConfirm ? openConfirm(o) : Promise.resolve(window.confirm(o.title))
}

export function ConfirmHost() {
  const [state, setState] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null)
  useEffect(() => {
    openConfirm = (o) => new Promise((resolve) => setState({ ...o, resolve }))
    return () => {
      openConfirm = null
    }
  }, [])
  if (!state) return null
  const close = (v: boolean) => {
    state.resolve(v)
    setState(null)
  }
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-6" role="alertdialog" aria-modal>
      <div className="absolute inset-0 animate-fade bg-slate-900/40" onClick={() => close(false)} />
      <div className="relative w-full max-w-sm animate-fade rounded-3xl bg-white p-6 shadow-2xl">
        <h2 className="text-lg font-bold text-slate-900">{state.title}</h2>
        {state.message && <p className="mt-2 text-[15px] text-slate-600">{state.message}</p>}
        <div className="mt-6 grid grid-cols-2 gap-3">
          <Button variant="outline" onClick={() => close(false)}>
            Cancel
          </Button>
          <Button variant={state.danger ? 'danger' : 'primary'} className={state.danger ? '!bg-rose-600 !text-white' : ''} onClick={() => close(true)}>
            {state.confirmText ?? 'Confirm'}
          </Button>
        </div>
      </div>
    </div>
  )
}
