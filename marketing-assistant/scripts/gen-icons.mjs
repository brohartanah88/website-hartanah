// Renders public/icons/favicon.svg to the PNG sizes the PWA manifest needs.
// Uses Playwright's Chromium: `npm run icons`
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons')
const svg = readFileSync(join(dir, 'favicon.svg'), 'utf8')

const targets = [
  { file: 'icon-192.png', size: 192, pad: 0, bg: 'transparent' },
  { file: 'icon-512.png', size: 512, pad: 0, bg: 'transparent' },
  // maskable: full-bleed square; the house already sits inside the 80% safe zone
  { file: 'icon-maskable-512.png', size: 512, pad: 0, bg: '#1d4ed8', square: true },
  { file: 'apple-touch-icon.png', size: 180, pad: 0, bg: '#ffffff' },
]

const browser = await chromium.launch()
const page = await browser.newPage()
for (const t of targets) {
  const inner = Math.round(t.size * (1 - t.pad * 2))
  await page.setViewportSize({ width: t.size, height: t.size })
  await page.setContent(`<html><body style="margin:0;background:${t.bg};display:grid;place-items:center;width:${t.size}px;height:${t.size}px">
    <div style="width:${inner}px;height:${inner}px">${(t.square ? svg.replace('rx="112"', 'rx="0"') : svg).replace('<svg ', `<svg width="${inner}" height="${inner}" `)}</div></body></html>`)
  await page.screenshot({ path: join(dir, t.file), omitBackground: t.bg === 'transparent' })
  console.log('wrote', t.file)
}
await browser.close()
