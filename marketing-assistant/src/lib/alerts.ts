/** Gentle "your next group is ready" reminders: sound, vibration, notification. */

let ctx: AudioContext | null = null

export function beep() {
  try {
    ctx ??= new AudioContext()
    const t0 = ctx.currentTime
    ;[880, 1175].forEach((freq, i) => {
      const o = ctx!.createOscillator()
      const g = ctx!.createGain()
      o.type = 'sine'
      o.frequency.value = freq
      const s = t0 + i * 0.18
      g.gain.setValueAtTime(0.0001, s)
      g.gain.exponentialRampToValueAtTime(0.25, s + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, s + 0.16)
      o.connect(g).connect(ctx!.destination)
      o.start(s)
      o.stop(s + 0.18)
    })
  } catch {
    /* audio not available */
  }
}

/** Browsers only allow audio after a tap, so unlock it on the first interaction. */
export function unlockAudio() {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') ctx.resume()
  } catch {
    /* ignore */
  }
}

export function vibrate(pattern: number | number[] = [120, 80, 120]) {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    /* ignore */
  }
}

export function notificationsSupported() {
  return typeof Notification !== 'undefined' && 'serviceWorker' in navigator
}

export async function requestNotifications() {
  if (!notificationsSupported()) return false
  if (Notification.permission === 'granted') return true
  if (Notification.permission === 'denied') return false
  return (await Notification.requestPermission()) === 'granted'
}

export async function notify(title: string, body: string, tag: string) {
  if (!notificationsSupported() || Notification.permission !== 'granted') return
  try {
    const reg = await navigator.serviceWorker.ready
    await reg.showNotification(title, {
      body,
      tag,
      icon: './icons/icon-192.png',
      badge: './icons/icon-192.png',
    })
  } catch {
    try {
      new Notification(title, { body, tag })
    } catch {
      /* ignore */
    }
  }
}
