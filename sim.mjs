import './mute-auto.mjs'
// 遊び方ごとの分布。node sim.mjs [回数=12] [bot名,...]。TUNE='{"k":5}' で揺れの値を試せる
// pro: 気づくまで0.3秒・先を0.6秒読む / human: 0.45秒・0.4秒先 / nolook: 先を読まない / late: 0.8秒遅れ / jerk: 動かしすぎ / idle: 何もしない
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
const ROOT = import.meta.dirname, PORT = 6622, N = +(process.argv[2] || 12)
const ONLY = process.argv[3]
const TUNE = process.env.TUNE ? JSON.parse(process.env.TUNE) : null
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 500))
const b = await chromium.launch(), p = await (await b.newContext({ locale: 'ja-JP', viewport: { width: 390, height: 844 } })).newPage()
const errs = []; p.on('pageerror', e => errs.push(e.message))
await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => window.__bkReady)
if (TUNE) await p.evaluate(t => Object.assign(bk.TUNE, t), TUNE)
const BOTS = {
  pro: { react: 0.3, kp: 0.9, kd: 0.6, look: 0.6, spd: 2.5, noise: 0.03 },
  human: { react: 0.5, kp: 0.8, kd: 0.5, look: 0.4, spd: 1.8, noise: 0.06 },
  nolook: { react: 0.5, kp: 0.8, kd: 0.5, look: 0, spd: 1.8, noise: 0.06 },
  late: { react: 0.9, kp: 0.6, kd: 0.2, look: 0, spd: 1.5, noise: 0.1 },
  jerk: { react: 0.5, kp: 0.8, kd: 0.5, look: 0, spd: 5, noise: 0.06, jerk: 1 },
  idle: { react: 0.5, idle: 1 },
}
for (const [name, cfg] of Object.entries(BOTS)) {
  if (ONLY && !ONLY.split(',').includes(name)) continue
  const rows = []
  for (let s = 1; s <= N; s++) rows.push(await p.evaluate(({ cfg, s }) => {
    bk.dbg.seed(s * 101 + 7); bk.start(); bk.dbg.pause(); const G = bk.G
    let rs = s * 7919 + 13; const Rb = () => (rs = rs * 16807 % 2147483647) / 2147483647
    G.bot = bk.makeBot(cfg, Rb); let f = 0
    while (G.scene === 'play' && f++ < 60 * 400) bk.dbg.tick(1)
    G.bot = null
    const r = bk.result() || {}
    return { goal: !!r.goal, ok: r.ok || 0, down: r.down || 0, lost: (r.lost || []).length, hits: G.hits, t: Math.round(G.t), fd: +(G.firstDropT || 0).toFixed(1), segs: G.lostAt || '' }
  }, { cfg, s }))
  const med = k => rows.map(r => r[k]).sort((a, b) => a - b)[Math.floor(N / 2)]
  console.log(name.padEnd(7), JSON.stringify({ goal: rows.filter(r => r.goal).length, medDown: med('down'), medOk: med('ok'), hits: rows.reduce((a, r) => a + r.hits, 0), medSec: med('t'), medFirstDrop: med('fd'), downs: rows.map(r => r.goal ? 'G' + r.ok : r.down).join(',') }))
}
if (errs.length) console.log('ERR', errs.slice(0, 5))
await b.close(); server.kill()
