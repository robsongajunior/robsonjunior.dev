// Captures the first fold (1200x630) of every institutional page as its og:image.
// Usage: npm run build && npm run og
// Needs Google Chrome or Chromium; set CHROME_PATH if it is not found.
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { promisify } from 'node:util'
import { extname, join, resolve } from 'node:path'
import { pageOgImage, pages } from '../src/utils/pages.js'

const root = resolve(import.meta.dirname, '..')
const dist = join(root, 'dist')
const publicDir = join(root, 'public')

const chromeCandidates = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser'
].filter(Boolean)
const chrome = chromeCandidates.find((path) => existsSync(path))
if (!chrome) throw new Error('Chrome not found. Set CHROME_PATH.')
if (!existsSync(join(dist, 'index.html')) && !existsSync(join(dist, 'pt-br', 'index.html'))) {
  throw new Error('dist/ is empty. Run `npm run build` first.')
}

const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.gif': 'image/gif', '.woff2': 'font/woff2', '.woff': 'font/woff', '.mp4': 'video/mp4', '.ico': 'image/x-icon'
}

const server = createServer((req, res) => {
  let file = join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname))
  if (!file.startsWith(dist)) return res.writeHead(403).end()
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html')
  if (!existsSync(file)) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' })
  res.end(readFileSync(file))
})
await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
const base = `http://127.0.0.1:${server.address().port}`

const profile = mkdtempSync(join(tmpdir(), 'og-chrome-'))
try {
  for (const [key, langs] of Object.entries(pages)) {
    for (const [lang, path] of Object.entries(langs)) {
      const out = join(publicDir, pageOgImage(key, lang))
      mkdirSync(join(out, '..'), { recursive: true })
      // Async on purpose: a sync call would block the static server above and deadlock.
      await promisify(execFile)(chrome, [
        '--headless=new',
        '--hide-scrollbars',
        '--force-device-scale-factor=1',
        `--user-data-dir=${profile}`,
        '--window-size=1200,630',
        '--virtual-time-budget=6000',
        `--screenshot=${out.replace(/\.jpg$/, '.jpeg')}`,
        base + path
      ], { timeout: 60_000 })
      // Chrome picks the format from the extension and only recognizes .jpeg
      renameSync(out.replace(/\.jpg$/, '.jpeg'), out)
      console.log(`${path} -> ${pageOgImage(key, lang)} (${Math.round(statSync(out).size / 1024)} KB)`)
    }
  }
} finally {
  server.close()
  rmSync(profile, { recursive: true, force: true })
}
