// End-to-end check of the built PWA (../app) on an emulated Android phone (Pixel 7).
// Run `npm run build` first, then `npm run e2e`. Screenshots go to e2e/shots/.
const { createRequire } = require('module')
const path = require('path')
const fs = require('fs')
const http = require('http')
// Use the project's playwright if installed, otherwise a global install.
const req = createRequire(path.join(process.cwd(), 'x.js'))
let playwright
try {
  playwright = req('playwright')
} catch {
  playwright = require(path.join(require('child_process').execSync('npm root -g').toString().trim(), 'playwright'))
}
const { chromium, devices } = playwright
const S = __dirname
const ROOT = path.resolve(S, '..', '..') // repo root, so the app is served from /app/ like on GitHub Pages
const PORT = 8765
const BASE = `http://127.0.0.1:${PORT}/app/`
fs.mkdirSync(path.join(S, 'shots'), { recursive: true })
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
const server = http
  .createServer((rq, rs) => {
    let p = decodeURIComponent(new URL(rq.url, BASE).pathname)
    if (p.endsWith('/')) p += 'index.html'
    const f = path.join(ROOT, p)
    if (!f.startsWith(ROOT) || !fs.existsSync(f)) return rs.writeHead(404).end()
    rs.writeHead(200, { 'content-type': TYPES[path.extname(f)] ?? 'application/octet-stream' })
    fs.createReadStream(f).pipe(rs)
  })
  .listen(PORT, '127.0.0.1')
const shot = (p, name) => p.screenshot({ path: path.join(S, 'shots', name + '.png') })
const nav = (p, name) => p.getByRole('navigation').getByRole('button', { name, exact: true })
const log = (...a) => console.log('✔', ...a)

;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ ...devices['Pixel 7'], permissions: ['clipboard-read', 'clipboard-write'] })
  // Record every link the app asks the phone to open (intent:// or https).
  await ctx.addInitScript(() => {
    window.__opened = []
    const orig = HTMLAnchorElement.prototype.click
    HTMLAnchorElement.prototype.click = function () {
      if (/^intent:|facebook\.com/.test(this.href)) {
        window.__opened.push({ href: this.href, target: this.target })
        return
      }
      return orig.call(this)
    }
  })
  const page = await ctx.newPage()
  global.__page = page
  const errors = []
  page.on('pageerror', (e) => errors.push(e.stack))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  global.__errors = errors

  await page.goto(BASE)
  await page.getByText('Get started in 3 steps').waitFor()
  await shot(page, '01-dashboard-empty')
  log('dashboard loads')

  // PWA basics
  const sw = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready
    return reg.active?.scriptURL
  })
  if (!sw.endsWith('/app/sw.js')) throw new Error('SW not active: ' + sw)
  const manifestHref = await page.locator('link[rel=manifest]').getAttribute('href')
  log('service worker active', sw, 'manifest', manifestHref)

  // ---- Groups: bulk add
  await nav(page, 'Groups').click()
  await page.getByRole('button', { name: 'Paste a list of groups' }).click()
  await page.locator('textarea').fill(
    [
      'Rawang Community | https://www.facebook.com/groups/rawangcommunity | Rawang',
      'Gombak Residents | m.facebook.com/groups/gombakresidents?ref=share | Gombak',
      'Klang Property Group | https://web.facebook.com/groups/123456789/ | Klang',
      'Shah Alam Community | https://www.facebook.com/groups/shahalamcommunity | Shah Alam',
      'https://www.facebook.com/groups/setia-alam-residents',
      'not a link at all',
    ].join('\n'),
  )
  await page.getByRole('combobox').selectOption('Setia Alam')
  await shot(page, '02-groups-bulk')
  await page.getByRole('button', { name: /^Add 5 groups$/ }).click()
  await page.getByText('5 saved').waitFor()
  log('bulk added 5 groups (invalid line rejected)')

  // ---- Groups: add one manually
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await page.getByPlaceholder('e.g. Rawang Community').fill('Puncak Alam Hartanah')
  await page.getByPlaceholder('https://www.facebook.com/groups/…').fill('facebook.com/groups/puncakalamhartanah')
  await page.getByRole('combobox').selectOption('Puncak Alam')
  await page.getByPlaceholder('e.g. Property posts only on weekends').fill('Property posts only on weekends. Admin approval needed.')
  await page.getByRole('button', { name: 'Save group' }).click()
  await page.getByText('6 saved').waitFor()
  const savedUrl = await page.evaluate(async () => {
    const r = indexedDB.open('group-marketing-assistant')
    await new Promise((ok) => (r.onsuccess = ok))
    const tx = r.result.transaction('groups').objectStore('groups').getAll()
    await new Promise((ok) => (tx.onsuccess = ok))
    return tx.result.find((g) => g.name === 'Puncak Alam Hartanah').url
  })
  if (savedUrl !== 'https://www.facebook.com/groups/puncakalamhartanah/') throw new Error('url not normalized: ' + savedUrl)
  log('manual add + URL normalized', savedUrl)

  // search + filter
  await page.getByPlaceholder('Search groups, URL or notes').fill('alam')
  await page.getByText('3 groups').waitFor()
  await page.getByPlaceholder('Search groups, URL or notes').fill('')
  await page.getByRole('button', { name: 'Klang', exact: true }).click()
  await page.getByText('1 group', { exact: true }).waitFor()
  await page.getByRole('button', { name: /^All/ }).click()
  log('search and location filter work')

  // edit a group
  await page.getByRole('button', { name: 'Edit Gombak Residents' }).click()
  await page.getByPlaceholder('e.g. Property posts only on weekends').fill('No posting on Fridays')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await page.getByText('No posting on Fridays').waitFor()
  log('edit group')

  // select 5 groups (all except Puncak Alam)
  await page.getByRole('button', { name: 'Select shown' }).click()
  await page.getByRole('button', { name: /Puncak Alam Hartanah/ }).first().click()
  await page.getByText('5 selected', { exact: true }).waitFor()
  await shot(page, '03-groups-selected')
  log('checkbox selection')

  // ---- Create post
  await nav(page, 'Create Post').click()
  await page.getByRole('button', { name: 'New post' }).first().click()
  await page.getByPlaceholder('e.g. Tok Muda Kapar – Teres 2 Tingkat').fill('Tok Muda Kapar – Teres 2 Tingkat')
  await page.getByRole('button', { name: 'Templates' }).click()
  await page.getByRole('button', { name: /Rumah Untuk Dijual \(Subsale\)/ }).click()
  const ta = page.locator('textarea')
  await ta.fill('🏡 RUMAH UNTUK DIJUAL – TOK MUDA, KAPAR\n\n💰 Harga: RM489,000\n🛏️ 4 bilik | 🛁 3 bilik air\n✅ Freehold\n\n📞 WhatsApp: Khairul – 012-3456789')
  await ta.press('End')
  await page.getByRole('button', { name: 'Insert 🔥' }).click()
  const text = await ta.inputValue()
  if (!text.endsWith('🔥')) throw new Error('emoji not inserted: ' + text.slice(-10))
  await page.getByText('Draft saved on this phone').waitFor()
  log('post editor: template, emoji, autosave')

  // upload media through the native file picker
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: /Add photos or videos/ }).click()
  await (await chooser).setFiles(['house1.jpg', 'house2.jpg', 'house3.jpg', 'tour.mp4'].map((f) => path.join(S, 'fixtures', f)))
  await page.getByText(/4 files/).waitFor()
  await page.locator('img[alt="house1.jpg"]').waitFor()
  // reorder + remove
  await page.getByRole('button', { name: 'Move right' }).first().click()
  await page.getByRole('button', { name: 'Remove' }).nth(2).click()
  await page.getByText(/3 files/).waitFor()
  await shot(page, '04-post-editor')
  await page.getByRole('button', { name: 'Preview', exact: true }).first().click()
  await page.getByText('Your Facebook Group').waitFor()
  await shot(page, '05-post-preview')
  log('media upload, reorder, remove, preview')

  // persistence after reload
  await page.reload()
  await page.getByText(/3 files|Preview/).first().waitFor()
  await page.getByRole('button', { name: 'Write', exact: true }).click().catch(() => {})
  const after = await page.locator('textarea').inputValue()
  if (!after.includes('TOK MUDA')) throw new Error('post text lost after reload')
  log('post persists after reload')

  // ---- Campaign wizard
  await page.getByRole('button', { name: 'Use in campaign' }).click()
  await page.getByText('Step 1 of 6').waitFor()
  await page.getByPlaceholder('e.g. Tok Muda Kapar Property Listing').fill('Tok Muda Kapar Property Listing')
  await shot(page, '06-wizard-content')
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByText('3 of 3 selected').waitFor()
  await shot(page, '07-wizard-media')
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByText('5 selected', { exact: true }).waitFor()
  await shot(page, '08-wizard-groups')
  await page.getByRole('button', { name: 'Continue with 5 groups' }).click()
  // reorder: move "Shah Alam Community" to the top
  const rows = page.locator('main .divide-y > div')
  const names = await rows.locator('span.block.truncate').allTextContents()
  const idx = names.indexOf('Shah Alam Community')
  await rows.nth(idx).getByRole('button', { name: 'Move to top' }).click()
  await shot(page, '09-wizard-order')
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Custom' }).click()
  await page.locator('input[type=number]').fill('1')
  await page.waitForTimeout(400)
  await shot(page, '10-wizard-pacing')
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByText('Publishing order').waitFor()
  await shot(page, '11-wizard-review')
  const firstInOrder = await page.locator('main .divide-y').nth(1).locator('div').first().textContent()
  if (!firstInOrder.includes('Shah Alam Community')) throw new Error('order not applied: ' + firstInOrder)
  log('wizard: content, media, groups, order, pacing, review')

  // ---- Start
  await page.getByRole('button', { name: 'START CAMPAIGN' }).click()
  await page.getByText('Group 1 of 5').waitFor()
  let opened = await page.evaluate(() => window.__opened)
  if (!opened[0]?.href.startsWith('intent://www.facebook.com/groups/shahalamcommunity/#Intent;scheme=https;package=com.facebook.katana;S.browser_fallback_url=https%3A%2F%2Fwww.facebook.com'))
    throw new Error('first group not opened via intent: ' + JSON.stringify(opened))
  let clip = await page.evaluate(() => navigator.clipboard.readText())
  if (!clip.includes('TOK MUDA')) throw new Error('text not copied on start')
  await shot(page, '12-runner-task1')
  log('START opens group 1 in Facebook app (intent) and copies text')

  // copy button
  await page.evaluate(() => navigator.clipboard.writeText(''))
  await page.getByRole('button', { name: 'COPY TEXT' }).click()
  await page.getByRole('button', { name: 'TEXT COPIED' }).waitFor()
  clip = await page.evaluate(() => navigator.clipboard.readText())
  if (!clip.includes('RM489,000')) throw new Error('copy button failed')
  log('COPY TEXT puts the post on the clipboard')

  // simulate going to Facebook and back
  await page.getByRole('button', { name: 'OPEN FACEBOOK GROUP' }).click()
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await page.getByText('Welcome back!').waitFor()
  await shot(page, '13-runner-welcome-back')
  log('welcome-back prompt after returning from Facebook')

  await page.getByRole('button', { name: 'MARK AS PUBLISHED' }).click()
  await page.getByText('Next group in').waitFor()
  await page.getByRole('timer').waitFor()
  const t1 = await page.getByRole('timer').textContent()
  await page.waitForTimeout(2100)
  const t2 = await page.getByRole('timer').textContent()
  if (t1 === t2) throw new Error('countdown not ticking ' + t1)
  await shot(page, '14-runner-countdown')
  log('countdown runs after publish', t1, '→', t2)

  // pause → reload → still paused → resume
  await page.getByRole('button', { name: 'Pause' }).first().click()
  await page.getByText('Campaign paused').waitFor()
  await page.reload()
  await page.getByText('Campaign paused').waitFor()
  await shot(page, '15-runner-paused')
  await page.getByRole('button', { name: 'Resume campaign' }).click()
  await page.getByText('Next group in').waitFor()
  log('pause survives reload, resume restores countdown')

  // dashboard while waiting
  await nav(page, 'Dashboard').click()
  await page.getByText('Next group in').waitFor()
  await shot(page, '16-dashboard-running')
  await page.getByRole('button', { name: /Continue/ }).click()

  await page.getByRole('button', { name: 'Go now' }).click()
  await page.getByText('Group 2 of 5').waitFor()
  // skip
  await page.getByRole('button', { name: 'Skip' }).click()
  await page.getByText('Group 3 of 5').waitFor()
  // fail with reason
  await page.getByRole('button', { name: 'Failed' }).click()
  await page.getByRole('button', { name: 'Post needs admin approval' }).click()
  await page.getByText('Group 4 of 5').waitFor()
  log('skip and failed advance without waiting')

  // do next: jump the last group forward
  const lastName = (await page.locator('main .divide-y').last().locator('span.block.truncate').last().textContent()).trim()
  await page.getByRole('button', { name: 'Do next' }).last().click()
  await page.locator('.text-xl', { hasText: lastName }).waitFor()
  log('"Do next" re-prioritises queue')

  await page.getByRole('button', { name: 'MARK AS PUBLISHED' }).click()
  await page.getByRole('button', { name: 'Go now' }).click()
  await page.getByRole('button', { name: 'MARK AS PUBLISHED' }).click()
  await page.getByRole('heading', { name: 'Campaign completed' }).waitFor()
  await shot(page, '17-runner-completed')
  log('campaign completes')

  // retry the failed task
  await page.getByRole('button', { name: 'Retry' }).last().click()
  await page.getByText('Group 5 of 5').waitFor()
  await shot(page, '18-runner-retry')
  await page.getByRole('button', { name: 'MARK AS PUBLISHED' }).click()
  await page.getByRole('heading', { name: 'Campaign completed' }).waitFor()
  log('retry failed task reopens and completes')

  // History + reuse
  await nav(page, 'History').click()
  await page.getByText('Tok Muda Kapar Property Listing').waitFor()
  await shot(page, '19-history')
  await page.getByRole('button', { name: 'Reuse' }).first().click()
  await page.getByText('Step 1 of 6').waitFor()
  const reusedName = await page.getByPlaceholder('e.g. Tok Muda Kapar Property Listing').inputValue()
  if (!reusedName.includes('(copy)')) throw new Error('reuse failed')
  log('history reuse prefills a new draft')

  // dashboard final
  await page.getByRole('button', { name: 'Back' }).first().click()
  await nav(page, 'Dashboard').click()
  await shot(page, '20-dashboard-final')

  // Settings: browser mode opens a normal https tab
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: /^Browser/ }).click()
  await shot(page, '21-settings')
  await nav(page, 'Groups').click()
  await page.evaluate(() => (window.__opened = []))
  await page.getByRole('button', { name: 'Open Klang Property Group' }).click()
  opened = await page.evaluate(() => window.__opened)
  if (opened[0]?.href !== 'https://www.facebook.com/groups/123456789/' || opened[0].target !== '_blank') throw new Error('browser mode: ' + JSON.stringify(opened))
  log('browser mode opens facebook.com in a new tab')

  // Offline: app shell served by the service worker
  await ctx.setOffline(true)
  await page.reload()
  await page.getByRole('heading', { name: 'Facebook Groups' }).waitFor()
  await ctx.setOffline(false)
  log('works offline after first load')

  const real = errors.filter((e) => !/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(e))
  if (real.length) throw new Error('console errors:\n' + real.join('\n'))
  log('no console errors')
  await browser.close()
  server.close()
})().catch(async (e) => {
  console.error('✘', e, global.__errors)
  await global.__page?.screenshot({ path: path.join(S, 'shots', 'FAIL.png') }).catch(() => {})
  server.close()
  process.exit(1)
})
