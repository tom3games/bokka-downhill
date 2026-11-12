import './mute-auto.mjs'
// 台本どおりに進めて撮る。node shot.mjs [幅 高さ]
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
const ROOT = import.meta.dirname, PORT = 6621
mkdirSync(ROOT + '/shots', { recursive: true })
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 500))
const w = +(process.argv[2] || 390), h = +(process.argv[3] || 844)
const b = await chromium.launch()
const p = await (await b.newContext({ locale: 'ja-JP', viewport: { width: w, height: h }, deviceScaleFactor: 2 })).newPage(); const errs = []
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) })
await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => window.__bkReady)
await p.waitForTimeout(700)
await p.screenshot({ path: `shots/title_${w}.png` })
await p.click('#bStart'); await p.evaluate(() => { bk.dbg.pause(); bk.dbg.seed(11); bk.start(); bk.dbg.pause(); bk.dbg.step(90) })
await p.screenshot({ path: `shots/play0_${w}.png` })
const bot = `(() => { let rs = 3; const Rb = () => (rs = rs * 16807 % 2147483647) / 2147483647; bk.G.bot = bk.makeBot({ react: 0.3, kp: 0.9, kd: 0.6, look: 0.6, spd: 2.5, noise: 0.03 }, Rb) })()`
await p.evaluate(bot)
await p.evaluate(() => { let f = 0; while (bk.altAt(bk.G.x) > 2280 && f++ < 60 * 200) bk.dbg.tick(1); bk.dbg.jump('stairs'); bk.dbg.step(50) })
await p.screenshot({ path: `shots/play1_${w}.png` })
await p.evaluate(() => { let f = 0; while (bk.altAt(bk.G.x) > 1900 && bk.G.scene === 'play' && f++ < 60 * 200) bk.dbg.tick(1); bk.G.th = 0.42; bk.dbg.step(4) })
await p.screenshot({ path: `shots/play2_${w}.png` })
await p.evaluate(() => { bk.G.monkey = { st: 'on', on: true, x: bk.G.x, t: bk.G.t }; bk.dbg.step(30) })
await p.screenshot({ path: `shots/play3_${w}.png` })
await p.evaluate(() => { bk.G.bot = null; bk.G.misses = 1; bk.G.th = 0.7; bk.dbg.step(1); bk.dbg.step(40) })
await p.screenshot({ path: `shots/collapse_${w}.png` })
await p.evaluate(() => { bk.dbg.tick(300) }); await p.waitForTimeout(700)
await p.screenshot({ path: `shots/end_${w}.png` })
await p.evaluate(() => { bk.start(); bk.dbg.pause(); bk.dbg.add('sake'); bk.dbg.add('suika'); bk.G.lost.push('guitar'); bk.dbg.goal(); bk.dbg.step(10) })
await p.screenshot({ path: `shots/goal_${w}.png` })
await p.evaluate(() => { bk.dbg.tick(300) }); await p.waitForTimeout(700)
await p.screenshot({ path: `shots/endgoal_${w}.png` })
console.log(JSON.stringify(await p.evaluate(() => bk.state())), errs)
await b.close(); server.kill()
