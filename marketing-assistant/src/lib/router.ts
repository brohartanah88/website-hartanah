import { useEffect, useState } from 'react'

/** Minimal hash router: works from any sub-folder and inside the installed PWA. */
export function useRoute() {
  const [hash, setHash] = useState(() => location.hash)
  useEffect(() => {
    const on = () => setHash(location.hash)
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  const path = hash.replace(/^#/, '') || '/'
  const [pathname, query = ''] = path.split('?')
  return { path: pathname, parts: pathname.split('/').filter(Boolean), query: new URLSearchParams(query) }
}

export function navigate(to: string, replace = false) {
  const h = '#' + to
  if (replace) history.replaceState(null, '', h)
  else history.pushState(null, '', h)
  window.dispatchEvent(new HashChangeEvent('hashchange'))
  window.scrollTo({ top: 0 })
}

export function back(fallback = '/') {
  if (history.length > 1) history.back()
  else navigate(fallback)
}
