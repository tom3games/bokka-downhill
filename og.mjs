import './mute-auto.mjs'
// SNS 用の画像 og.png（1200x630）。高く積んだ荷物が傾き、サルが乗った瞬間＋題名（木の看板）。node og.mjs
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { writeFileSync } from 'node:fs'
const ROOT = import.meta.dirname, PORT = 6626
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 500))
const b = await chromium.launch(), p = await (await b.newContext({ locale: 'ja-JP', viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })).newPage()
await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => window.__bkReady)
await p.addStyleTag({ content: '.wrap{max-width:none!important}' })
await p.click('#bStart')
await p.evaluate(() => window.dispatchEvent(new Event('resize')))
const data = await p.evaluate(async () => {
  bk.dbg.pause(); bk.dbg.seed(11); bk.start(); bk.dbg.pause()
  document.querySelector('#tut').hidden = true; document.querySelector('#pop').className = ''
  for (const k of ['sake', 'suika', 'maneki']) bk.dbg.add(k)
  bk.dbg.jump('steep'); bk.G.x += 80; bk.dbg.tick(30)
  bk.G.stack.forEach(s => s.land = -9); document.querySelector('#pop').className = ''; bk.G.bub = null; bk.G.bubNext = null
  bk.G.monkey = { st: 'on', on: true, x: bk.G.x, t: bk.G.t }
  bk.G.th = 0.4; bk.G.phiT = bk.G.phi = -0.3
  bk.dbg.setS(1.7); bk.G.camX = bk.G.x - 195; bk.G.camY = bk.groundY(bk.G.x) + 135
  bk.dbg.render()
  const src = document.querySelector('#cv')
  const W = 1200, H = 630, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d')
  x.drawImage(src, 0, 0, src.width, src.height, 0, 0, W, H)
  const F = (wt, px) => `${wt} ${px}px "Kaisei Decol",serif`
  await document.fonts.load(F(700, 80), '山小屋バイト全部背負って下山'); await document.fonts.load('700 30px "Zen Maru Gothic"', 'こたつも鍋も布団も、一つも落とさず麓まで。')
  x.save(); x.translate(56, 70); x.rotate(-0.015)
  const g = x.createLinearGradient(0, 0, 0, 210); g.addColorStop(0, '#a06a3c'); g.addColorStop(1, '#7a4e2c')
  x.fillStyle = g; x.fillRect(0, 0, 560, 210); x.strokeStyle = 'rgba(0,0,0,.2)'; x.lineWidth = 6; x.strokeRect(3, 3, 554, 204)
  x.fillStyle = '#3a2414'; for (const px of [16, 544]) { x.beginPath(); x.arc(px, 18, 6, 0, 7); x.fill() }
  x.fillStyle = '#fff4dc'; x.font = F(700, 38); x.fillText('山小屋バイト', 34, 66)
  x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowOffsetY = 3; x.font = F(700, 74); x.fillText('全部背負って下山', 28, 160)
  x.restore()
  x.fillStyle = '#fff'; x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 6; x.font = '700 30px "Zen Maru Gothic",sans-serif'; x.fillText('こたつも鍋も布団も、', 64, 340); x.fillText('一つも落とさず麓まで。', 64, 384)
  return c.toDataURL('image/png')
})
writeFileSync(ROOT + '/og.png', Buffer.from(data.split(',')[1], 'base64'))
console.log('og.png')
await b.close(); server.kill()
