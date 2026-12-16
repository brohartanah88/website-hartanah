import type { OpenMode } from './types'

export function uid() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return Math.random().toString(36).slice(2) + Date.now().toString(36)
}

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ')
}

export function isAndroid() {
  return typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent)
}

/* ---------------------------------------------------------------- Facebook URLs */

const FB_HOST = /(^|\.)(facebook\.com|fb\.com)$/i

/** Tidy a pasted group link: add https://, use www.facebook.com, drop tracking params. */
export function normalizeFbUrl(input: string): string {
  let raw = input.trim()
  if (!raw) return ''
  if (!/^https?:\/\//i.test(raw)) raw = 'https://' + raw.replace(/^\/+/, '')
  try {
    const u = new URL(raw)
    if (FB_HOST.test(u.hostname)) {
      u.protocol = 'https:'
      u.hostname = 'www.facebook.com'
      if (/^\/groups\//i.test(u.pathname)) {
        u.search = ''
        u.hash = ''
        if (!u.pathname.endsWith('/')) u.pathname += '/'
      }
    }
    return u.toString()
  } catch {
    return input.trim()
  }
}

export function isFbGroupUrl(url: string) {
  try {
    const u = new URL(url)
    return FB_HOST.test(u.hostname) && /^\/(groups|share\/g)\//i.test(u.pathname)
  } catch {
    return false
  }
}

const PACKAGES: Record<Exclude<OpenMode, 'browser'>, string> = {
  app: 'com.facebook.katana',
  lite: 'com.facebook.lite',
}

/**
 * Link that opens the group. On Android we use a Chrome intent link: it opens
 * the Facebook (or Facebook Lite) app when installed and otherwise falls back
 * to the normal web page.
 */
export function groupLink(url: string, mode: OpenMode): { href: string; external: boolean } {
  if (mode === 'browser' || !isAndroid()) return { href: url, external: true }
  try {
    const u = new URL(url)
    const href =
      `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=https;package=${PACKAGES[mode]};` +
      `S.browser_fallback_url=${encodeURIComponent(url)};end`
    return { href, external: false }
  } catch {
    return { href: url, external: true }
  }
}

/** Must be called from a tap/click handler so the browser allows it. */
export function openGroup(url: string, mode: OpenMode) {
  const { href, external } = groupLink(url, mode)
  const a = document.createElement('a')
  a.href = href
  if (external) {
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
  }
  document.body.appendChild(a)
  a.click()
  a.remove()
}

/* -------------------------------------------------------------------- Clipboard */

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    /* fall through to legacy copy */
  }
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    ta.setSelectionRange(0, text.length)
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  } catch {
    return false
  }
}

/* ------------------------------------------------------------------- Formatting */

export function fmtDate(ts?: number) {
  if (!ts) return '-'
  return new Date(ts).toLocaleDateString('en-MY', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function fmtDateTime(ts?: number) {
  if (!ts) return '-'
  return new Date(ts).toLocaleString('en-MY', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function timeAgo(ts?: number, now = Date.now()) {
  if (!ts) return 'never'
  const s = Math.round((now - ts) / 1000)
  if (s < 60) return 'just now'
  const m = Math.round(s / 60)
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} hr ago`
  const d = Math.round(h / 24)
  if (d < 30) return `${d} day${d > 1 ? 's' : ''} ago`
  return fmtDate(ts)
}

export function fmtCountdown(ms: number) {
  const total = Math.ceil(ms / 1000)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const mm = String(m).padStart(h ? 2 : 1, '0')
  const ss = String(s).padStart(2, '0')
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

export function fmtBytes(n: number) {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}

export function fmtInterval(min: number) {
  if (min <= 0) return 'No wait'
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h} hr ${m} min` : `${h} hr`
}
