import './mute-auto.mjs'
import { MUTE_LAUNCH, muteContext } from './mute.mjs'
// 全部背負って下山 の検証。node verify.mjs（VPORT で番号を変えられる）
import { chromium, webkit } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
const ROOT = import.meta.dirname
mkdirSync(ROOT + '/shots', { recursive: true })
const PORT = +(process.env.VPORT || 6625)
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
for (let i = 0; i < 50; i++) { try { await fetch(`http://localhost:${PORT}/`); break } catch { await new Promise(r => setTimeout(r, 100)) } }
const URL0 = `http://localhost:${PORT}/`
let pass = 0, fail = 0
const results = []
async function t(name, fn) {
  try { const r = await fn(); if (r === false) throw new Error('false'); pass++; results.push(`ok   ${name}${r && r !== true ? '  ' + JSON.stringify(r) : ''}`) }
  catch (e) { fail++; results.push(`FAIL ${name}  ${e.message.split('\n')[0]}`) }
}
const expect = (c, msg) => { if (!c) throw new Error(msg) }
async function open(browser, opts = {}, q = '') {
  const ctx = await browser.newContext({ locale: 'ja-JP', viewport: { width: 390, height: 844 }, ...opts })
  await muteContext(ctx)
  await ctx.addInitScript(() => { try { localStorage.clear() } catch (e) {} })
  const p = await ctx.newPage(); p.errs = []
  p.on('pageerror', e => p.errs.push('pageerror ' + e.message))
  p.on('console', m => { if (m.type() === 'error') p.errs.push('console ' + m.text()) })
  p.on('requestfailed', r => { if (!/fonts\.(googleapis|gstatic)/.test(r.url())) p.errs.push('reqfail ' + r.url()) })
  await p.goto(URL0 + q); await p.waitForFunction(() => window.__bkReady, null, { timeout: 20000 })
  return p
}
const overflow = p => p.evaluate(() => {
  const W = document.documentElement.clientWidth, bad = []
  for (const el of document.querySelectorAll('main:not([hidden]) *')) {
    if (el.closest('[hidden]') || (el.checkVisibility && !el.checkVisibility({ visibilityProperty: true }))) continue
    if (el.closest('#bub,#pop')) continue
    const r = el.getBoundingClientRect(); if (r.width && (r.right > W + 1 || r.left < -1)) bad.push((el.id || el.className || el.tagName) + ':' + Math.round(r.left) + '-' + Math.round(r.right))
  }
  return { sw: document.documentElement.scrollWidth, W, bad: bad.slice(0, 5) }
})
const fit = q => q.evaluate(() => {
  const H = innerHeight, de = document.documentElement, over = []
  if (de.scrollHeight > H + 1) over.push('page:' + de.scrollHeight)
  for (const el of document.querySelectorAll('main:not([hidden]) button,main:not([hidden]) canvas,main:not([hidden]) a,.ovl:not([hidden]) button,#tmSupport,#tmHome')) { if (!el.offsetParent) continue; const r = el.getBoundingClientRect(); if (r.bottom > H + 1 || r.top < -1) over.push((el.id || el.className) + ':' + Math.round(r.top) + '-' + Math.round(r.bottom)) }
  return { H, over: over.slice(0, 6) }
})
const variance = (p, sel) => p.evaluate(sel => {
  const c = document.querySelector(sel), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
  let s = 0, s2 = 0, n = 0; for (let i = 0; i < d.length; i += 4 * 13) { const v = d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; s += v; s2 += v * v; n++ }
  return Math.round(s2 / n - (s / n) ** 2)
}, sel)
const SIZES = [[360, 640, 'small'], [390, 844, 'phone'], [430, 932, 'max']]

const RUN = (seed, cfg, botSeed = 5, maxSec = 400) => `(() => { bk.dbg.seed(${seed}); bk.start(); bk.dbg.pause(); let rs = ${botSeed}; const Rb = () => (rs = rs * 16807 % 2147483647) / 2147483647; bk.G.bot = ${cfg ? `bk.makeBot(${JSON.stringify(cfg)}, Rb)` : 'null'}; let f = 0; while (bk.G.scene === 'play' && f++ < 60 * ${maxSec}) bk.dbg.tick(1); bk.G.bot = null; const r = bk.result() || {}; return { goal: !!r.goal, ok: r.ok || 0, down: r.down || 0, lost: (r.lost || []).length, t: +bk.G.t.toFixed(2), x: +bk.G.x.toFixed(3), th: +bk.G.th.toFixed(6), rank: r.rank } })()`
const PRO = { react: 0.3, kp: 0.9, kd: 0.6, look: 0.6, spd: 2.5, noise: 0.03 }
const HUMAN = { react: 0.5, kp: 0.8, kd: 0.5, look: 0.4, spd: 1.8, noise: 0.06 }
const LATE = { react: 0.9, kp: 0.6, kd: 0.2, look: 0, spd: 1.5, noise: 0.1 }
const score = r => r.goal ? 1250 + r.ok * 10 : r.down

const browser = await chromium.launch(MUTE_LAUNCH)
const p = await open(browser)
await t('起動時にエラーが出ない', async () => { expect(p.errs.length === 0, p.errs.join('|')) })
await t('ブラウザの拡大が起きない（viewport・ピンチ・Ctrl+ホイール・Ctrl+プラス）', async () => {
  const r = await p.evaluate(() => {
    const vp = document.querySelector('meta[name=viewport]').content
    const g = new Event('gesturestart', { cancelable: true }); document.dispatchEvent(g)
    const w = new WheelEvent('wheel', { ctrlKey: true, deltaY: -10, bubbles: true, cancelable: true }); window.dispatchEvent(w)
    const k = new KeyboardEvent('keydown', { key: '+', ctrlKey: true, bubbles: true, cancelable: true }); window.dispatchEvent(k)
    return { vp, gesture: g.defaultPrevented, wheel: w.defaultPrevented, key: k.defaultPrevented, ta: getComputedStyle(document.documentElement).touchAction, us: getComputedStyle(document.body).userSelect }
  })
  expect(/user-scalable=no/.test(r.vp) && r.gesture && r.wheel && r.key && r.ta === 'manipulation' && r.us === 'none', JSON.stringify(r)); return r
})
await t('OGP 一式がある', async () => {
  const r = await p.evaluate(() => ['og:title', 'og:description', 'og:image', 'og:url', 'og:type'].map(k => !!document.querySelector(`meta[property="${k}"]`)).concat(!!document.querySelector('meta[name="twitter:card"]')))
  expect(r.every(Boolean), JSON.stringify(r))
})
await t('ロード画面が消えて、タイトルの絵が描けている', async () => {
  await p.waitForTimeout(500)
  const r = await p.evaluate(() => ({ load: getComputedStyle(document.querySelector('#loading')).display, title: document.querySelector('#tH2').textContent }))
  const v = await variance(p, '#tArt')
  expect(r.load === 'none' && r.title.includes('下山') && v > 100, JSON.stringify({ ...r, v })); return { v }
})
await t('はじめると遊ぶ画面・音を鳴らす呼び出しがある・それでも実際は無音', async () => {
  await p.click('#bStart'); await p.waitForTimeout(300)
  const r = await p.evaluate(() => ({ scene: bk.state().scene, bgm: Snd.played['loop:bgm'] || 0, click: Snd.played.click || 0, mute: window.__muteOk() }))
  expect(r.scene === 'play' && r.click >= 1 && r.mute, JSON.stringify(r)); return r
})
await t('固定60Hz: 実時間1.5秒で約90コマ進む', async () => {
  await p.evaluate(() => { bk.start(); bk.dbg.pause(false); bk.G.steps = 0 })
  await p.waitForTimeout(1500)
  const n = await p.evaluate(() => bk.G.steps)
  expect(n > 80 && n < 100, n); return { steps1_5s: n }
})
await t('指の向きと同じ向きに傾く（本物のドラッグ：右へ → 前、左へ → 後ろ）', async () => {
  await p.evaluate(() => { bk.dbg.seed(3); bk.start(); bk.dbg.pause(); bk.dbg.step(3) })
  const c = await p.evaluate(() => bk.porterXY())
  await p.mouse.move(c.x, c.y + 150); await p.mouse.down()
  for (let i = 1; i <= 6; i++) await p.mouse.move(c.x + i * 10, c.y + 150)
  await p.evaluate(() => bk.dbg.step(20)); const a = await p.evaluate(() => bk.state())
  for (let i = 1; i <= 12; i++) await p.mouse.move(c.x + 60 - i * 10, c.y + 150)
  await p.evaluate(() => bk.dbg.step(20)); const b = await p.evaluate(() => bk.state())
  await p.mouse.up()
  expect(a.phi > 0.1 && b.phi < -0.1, JSON.stringify({ a: a.phi, b: b.phi })); return { right: a.phi, left: b.phi }
})
await t('←→キーでも傾く', async () => {
  await p.evaluate(() => { bk.start(); bk.dbg.pause() })
  await p.keyboard.down('ArrowRight'); await p.evaluate(() => bk.dbg.step(20)); await p.keyboard.up('ArrowRight')
  const a = await p.evaluate(() => bk.state().phiT)
  expect(a > 0.2, a); return a
})
await t('傾きすぎると一番上が落ちて1ミス。落ちた荷物は戻らない', async () => {
  const r = await p.evaluate(() => { bk.dbg.seed(3); bk.start(); bk.dbg.pause(); let f = 0; while (bk.G.stack.length < 3 && f++ < 60 * 30) { bk.G.th = 0; bk.G.om = 0; bk.dbg.tick(1) } const n0 = bk.G.stack.length, top = bk.G.stack[n0 - 1].k; bk.G.th = bk.tipAt(n0) + 0.02; bk.dbg.tick(1); const a = { n0, n: bk.G.stack.length, misses: bk.G.misses, lost: bk.G.lost.slice(), top }; bk.dbg.tick(600); return { ...a, stillLost: !bk.G.stack.some(s => s.k === top) } })
  expect(r.n0 === 3 && r.n === 2 && r.misses === 1 && r.lost[0] === r.top && r.stillLost, JSON.stringify(r)); return r
})
await t('最初は荷物1個で、何もしなくても崩れない（16種。1個のうちは落ちない・最初に落ちるまで12秒以上）', async () => {
  const rs = await p.evaluate(() => { const out = []; for (let s = 1; s <= 16; s++) { bk.dbg.seed(s * 37 + 1); bk.start(); bk.dbg.pause(); const n0 = bk.G.stack.length; let f = 0, dropWhileOne = 0, firstDrop = 0, n = 1; while (bk.G.scene === 'play' && f++ < 60 * 120) { n = bk.G.stack.length; bk.dbg.tick(1); if (!firstDrop && bk.G.misses > 0) { firstDrop = bk.G.t; if (n === 1) dropWhileOne = 1 } } out.push({ n0, firstDrop: +firstDrop.toFixed(1), dropWhileOne }) } return out })
  expect(rs.every(r => r.n0 === 1 && !r.dropWhileOne && (r.firstDrop === 0 || r.firstDrop >= 12)), JSON.stringify(rs)); return 'first drop ' + rs.map(r => r.firstDrop).join(',')
})
await t('荷物は小屋のおやじが追いかけて積み、だんだん増える（9・18・28・39秒）', async () => {
  const r = await p.evaluate(() => { bk.dbg.seed(3); bk.start(); bk.dbg.pause(); const ns = []; for (let s = 1; s <= 42; s++) { for (let i = 0; i < 60; i++) { bk.G.th = 0; bk.G.om = 0; bk.dbg.tick(1) } ns.push(bk.G.stack.length) } return ns })
  expect(r[7] === 1 && r[9] >= 2 && r[41] >= 5 && r.every((n, i) => i === 0 || n >= r[i - 1]), r.join(',')); return r.join('')
})
await t('2個落とすと全部崩れて、お届け明細が出る（称号・持ち主の一言・ボタン・支援）', async () => {
  await p.evaluate(() => { bk.dbg.seed(3); bk.start(); bk.dbg.pause(); bk.dbg.finish(); bk.dbg.tick(300) })
  const r = await p.evaluate(() => ({ s: bk.state(), res: bk.result(), btn: document.querySelector('#bAgain').textContent, sup: !!document.querySelector('#tmSupport') }))
  const v = await variance(p, '#res')
  await p.screenshot({ path: `${ROOT}/shots/v-end.png` })
  expect(r.s.scene === 'end' && !r.res.goal && r.res.lost.length >= 1 && r.res.rank === '小屋の前で崩れた' && r.res.voice.line && r.btn === 'もう一回' && r.sup && v > 100, JSON.stringify({ ...r, v })); return { rank: r.res.rank, voice: r.res.voice }
})
await t('登山口に着くと、届けた数の結果', async () => {
  const r = await p.evaluate(() => { bk.dbg.seed(3); bk.start(); bk.dbg.pause(); bk.dbg.goal(); bk.dbg.tick(300); return bk.result() })
  expect(r && r.goal && r.ok === 1 && r.voice.line, JSON.stringify(r)); return { ok: r.ok, rank: r.rank, voice: r.voice.line }
})
await t('もう一回で最初から（1個・ミス0・2450m）', async () => {
  await p.click('#bAgain'); await p.waitForTimeout(200)
  const r = await p.evaluate(() => bk.state())
  expect(r.scene === 'play' && r.n === 1 && r.misses === 0 && r.alt === 2450, JSON.stringify(r)); return r
})
await t('休憩所で「ついでにこれも」と荷物が増える', async () => {
  const r = await p.evaluate(() => { bk.dbg.seed(3); bk.start(); bk.dbg.pause(); bk.G.hand = 99; const s = bk.SEG().find(q => q.kind === 'rest'); bk.G.x = s.x0 - 10; bk.G.th = 0; let f = 0; while (bk.G.x < s.x1 && f++ < 600) { bk.G.th = 0; bk.G.om = 0; bk.dbg.tick(1) } return { n: bk.G.stack.length, has: bk.G.stack.filter(q => q.k === s.add).length, add: s.add } })
  expect(r.n >= 2 && r.has === 1, JSON.stringify(r)); return r
})
await t('落とした荷物が転がって下の人に当たると、その人のザックを背負わされる', async () => {
  const r = await p.evaluate(() => { bk.dbg.seed(3); bk.start(); bk.dbg.pause(); bk.G.hand = 99; const h = bk.NPC()[0]; bk.G.x = h.x - 260; bk.G.th = bk.tipAt(bk.G.stack.length) + 0.02; bk.dbg.tick(1); const o = bk.G.loose[0]; let f = 0; while (!h.angry && f++ < 900) { bk.G.th = 0; bk.G.om = 0; bk.dbg.tick(1) } const hit = h.angry; while (bk.G.x < h.x + 20 && f++ < 2000) { bk.G.th = 0; bk.G.om = 0; bk.dbg.tick(1) } return { hit, top: bk.G.stack[bk.G.stack.length - 1].k, hits: bk.G.hits } })
  expect(r.hit && r.top === 'pack', JSON.stringify(r)); return r
})
await t('何もしない通しは、いずれ崩れて下の2つの称号（6種）', async () => {
  const rs = []; for (let s = 1; s <= 6; s++) rs.push(await p.evaluate(RUN(s * 31, { react: 0.5, idle: 1 })))
  expect(rs.every(r => !r.goal && (r.rank === '小屋の前で崩れた' || r.rank === 'まだ山の上')), JSON.stringify(rs)); return rs.map(r => r.down).join(',')
})
await t('同じ種・同じ操作なら同じ結果', async () => {
  const a = await p.evaluate(RUN(77, HUMAN, 9, 90)), b = await p.evaluate(RUN(77, HUMAN, 9, 90))
  expect(JSON.stringify(a) === JSON.stringify(b) && a.t > 30, JSON.stringify({ a, b })); return a
})
await t('上手い操作と下手な操作の差が数字で出る（先読み・速い ＞ 人の速さ ＞ 遅い・何もしないの2倍、各6回の中央値）', async () => {
  const med = a => a.sort((x, y) => x - y)[3]
  const out = { pro: [], human: [], late: [], idle: [] }
  for (let s = 1; s <= 6; s++) { out.pro.push(score(await p.evaluate(RUN(s * 101 + 7, PRO, s * 13)))); out.human.push(score(await p.evaluate(RUN(s * 101 + 7, HUMAN, s * 13)))); out.late.push(score(await p.evaluate(RUN(s * 101 + 7, LATE, s * 13)))); out.idle.push(score(await p.evaluate(RUN(s * 101 + 7, { react: 0.5, idle: 1 })))) }
  const r = { pro: med(out.pro), human: med(out.human), late: med(out.late), idle: med(out.idle) }
  expect(r.pro > r.human && r.human > Math.max(r.late, r.idle) * 2, JSON.stringify(r)); return r
})
await t('文字は同時に1つまで（吹き出しと大きい文字が重ならない）', async () => {
  const r = await p.evaluate(() => { bk.dbg.seed(5); bk.start(); bk.dbg.pause(); let rs = 7; const Rb = () => (rs = rs * 16807 % 2147483647) / 2147483647; bk.G.bot = bk.makeBot({ react: 0.5, kp: 0.8, kd: 0.5, look: 0.4, spd: 1.8, noise: 0.06 }, Rb); let both = 0, bubs = 0, pops = 0, f = 0; while (bk.G.scene === 'play' && f++ < 60 * 200) { bk.dbg.tick(1); if (f % 6 === 0) { bk.dbg.render(); const b = document.querySelector('#bub').classList.contains('on'), pp = bk.G.t < bk.G.popUntil; if (b) bubs++; if (pp) pops++; if (b && pp) both++ } } bk.G.bot = null; return { both, bubs, pops } })
  expect(r.both === 0 && r.pops > 3, JSON.stringify(r)); return r
})
await t('段差・尾根の風・サルが通しの中で起きる', async () => {
  const r = await p.evaluate(() => { const seen = { stairs: 0, wind: 0, monkey: 0 }; for (let s = 1; s <= 4; s++) { bk.dbg.seed(s * 13); bk.start(); bk.dbg.pause(); let rs = s; const Rb = () => (rs = rs * 16807 % 2147483647) / 2147483647; bk.G.bot = bk.makeBot({ react: 0.3, kp: 0.9, kd: 0.6, look: 0.6, spd: 2.5, noise: 0.03 }, Rb); let f = 0; while (bk.G.scene === 'play' && f++ < 60 * 300) { bk.dbg.tick(1); if (bk.state().seg === 'stairs') seen.stairs = 1; if (bk.G.wind.st === 'blow') seen.wind = 1; if (bk.G.monkey && bk.G.monkey.on) seen.monkey = 1 } bk.G.bot = null } return seen })
  expect(r.stairs && r.wind && r.monkey, JSON.stringify(r)); return r
})
await t('ページを離れたら BGM と環境音が止まる', async () => {
  await p.evaluate(() => { bk.start(); bk.dbg.pause(false) }); await p.waitForTimeout(300)
  const r = await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); return { away: Snd.away, playing: Snd.playing().length, hide: Snd.life.hide } })
  await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }) })
  expect(r.away && r.playing === 0 && r.hide >= 1, JSON.stringify(r)); return r
})
await t('英語に切り替えると文言が英語・結果も英語', async () => {
  const q = await open(browser)
  await q.click('#bLang'); await q.click('#langMenu [data-l="en"]')
  const a = await q.evaluate(() => ({ h: document.querySelector('#tH2').textContent, b: document.querySelector('#bStart').textContent }))
  await q.click('#bStart'); await q.evaluate(() => { bk.dbg.pause(); bk.dbg.finish(); bk.dbg.tick(300) })
  const r = await q.evaluate(() => ({ rank: bk.result().rank, voice: bk.result().voice.line, again: document.querySelector('#bAgain').textContent }))
  await q.screenshot({ path: `${ROOT}/shots/v-end-en.png` })
  await q.close()
  expect(a.h === 'Carry It All Down' && a.b === 'Load up' && r.rank === 'Collapsed at the hut door' && /[a-z]/.test(r.voice) && r.again === 'Again', JSON.stringify({ a, r })); return { a, r }
})
await t('遊び方が開いて閉じる', async () => {
  const q = await open(browser)
  await q.click('#bHow'); const a = await q.evaluate(() => !document.querySelector('#how').hidden && document.querySelectorAll('#howBody li').length)
  await q.click('#howClose'); const b = await q.evaluate(() => document.querySelector('#how').hidden)
  await q.close(); expect(a === 5 && b, JSON.stringify({ a, b }))
})
await t('X のアプリ内（?inapp=x）でも、下の操作が下52pxに入らない', async () => {
  const q = await open(browser, {}, '?inapp=x')
  const a = await q.evaluate(() => { const r = document.querySelector('#bStart').getBoundingClientRect(); return { bot: Math.round(r.bottom), lim: innerHeight - 52 } })
  await q.click('#bStart'); await q.evaluate(() => { bk.dbg.pause(); bk.dbg.finish(); bk.dbg.tick(300) }); await q.waitForTimeout(300)
  const b = await q.evaluate(() => { const els = ['#bAgain', '#bSave', '#bPost'].map(s => document.querySelector(s).getBoundingClientRect().bottom); return { bot: Math.round(Math.max(...els)), lim: innerHeight - 52 } })
  await q.close(); expect(a.bot <= a.lim && b.bot <= b.lim, JSON.stringify({ a, b })); return { a, b }
})
await t('全体でエラーなし', async () => { expect(p.errs.length === 0, p.errs.join('|')) })
await p.close()

async function sizeWalk(br, w, h, name, qs = '', extra = {}) {
  const q = await open(br, { viewport: { width: w, height: h }, ...extra }, qs)
  const views = {}, seen = [], ko = /lang=ko/.test(qs)
  await q.waitForTimeout(500)
  views.title = await fit(q); await q.screenshot({ path: `${ROOT}/shots/fit-${name}-title.png` })
  await q.click('#bHow'); views.how = await fit(q); await q.screenshot({ path: `${ROOT}/shots/fit-${name}-how.png` }); await q.click('#howClose')
  await q.click('#bStart'); await q.evaluate(() => { bk.dbg.pause(); bk.dbg.add('sake'); bk.dbg.add('suika'); bk.dbg.add('maneki'); bk.dbg.step(60) })
  views.play = await fit(q); if (ko) seen.push(await q.evaluate(() => document.body.innerText)); await q.screenshot({ path: `${ROOT}/shots/fit-${name}-play.png` })
  await q.evaluate(() => { bk.dbg.finish(); bk.dbg.tick(300) })
  await q.waitForTimeout(600)
  views.end = await fit(q); await q.screenshot({ path: `${ROOT}/shots/fit-${name}-end.png` })
  for (const [v, r] of Object.entries(views)) await t(`一画面に収まる ${name} ${w}x${h} ${v}`, async () => { expect(!r.over.length, JSON.stringify(r)) })
  await t(`${name}: はみ出し・エラーなし`, async () => { const o = await overflow(q); expect(o.sw <= o.W && !o.bad.length && !q.errs.length, JSON.stringify(o) + q.errs.join('|')) })
  if (ko) await t(`${name}: 韓国語の全画面（タイトル・遊び方・遊ぶ画面・お届け明細・X の文）にかな・漢字・「」が残らない`, async () => {
    seen.push(await q.evaluate(() => { const out = [document.body.innerText]; for (const id of ['vTitle', 'how']) { const e = document.getElementById(id); if (e) { const h = e.hidden; e.hidden = false; out.push(e.innerText); e.hidden = h } } const r = bk.result(); out.push(r ? r.rank + ' ' + r.voice.who + ' ' + r.voice.line : '', BK_DATA.TXT.ko.postText(r || { goal: false, alt: 0, rank: '' }), document.getElementById('bLang').textContent); return out.join(' ') }))
    const bad = seen.filter(x => /[ぁ-んァ-ヶ一-龠「」]/.test(x)).map(x => x.match(/.{0,20}[ぁ-んァ-ヶ一-龠「」].{0,20}/)[0]); expect(!bad.length && /[가-힣]/.test(seen.join('')), bad.join(' / '))
  })
  await q.close()
}
for (const [w, h, name] of SIZES) await sizeWalk(browser, w, h, name)
await sizeWalk(browser, 360, 640, 'ko-small', '?lang=ko')
await t('韓国語: 荷物・客の声・称号・UI の辞書に抜けなし', async () => {
  const q = await open(browser); const r = await q.evaluate(() => { const D = BK_DATA, bad = [], JP = /[ぁ-んァ-ヶ一-龠「」]/, seen = new Set(); const w = o => { if (!o || typeof o !== 'object' || seen.has(o)) return; seen.add(o); if (typeof o.ja === 'string' && JP.test(o.ja) && (!o.ko || JP.test(o.ko))) bad.push(o.ja); for (const k in o) if (k !== 'ko' && k !== 'TXT') w(o[k]) }; w(D); const d = (a, b, p) => { for (const k in a) { if (!(k in b)) bad.push('miss ' + p + k); else if (a[k] && typeof a[k] === 'object') d(a[k], b[k], p + k + '.') } }; d(D.TXT.ja, D.TXT.ko, ''); const m = JSON.stringify(D.TXT.ko).match(/.{0,15}[ぁ-んァ-ヶ一-龠「」].{0,15}/); if (m) bad.push(m[0]); return bad }); await q.close()
  expect(!r.length, r.join(' / '))
})
await t('韓国語: ?lang=ko と韓国語の端末は韓国語で開く・言語ボタンで3つから選べる・外を押すと閉じる', async () => {
  const c1 = await browser.newContext({ locale: 'ko-KR' }); const a = await c1.newPage(); await a.goto(URL0); await a.waitForTimeout(1500)
  const k1 = await a.evaluate(() => [document.documentElement.lang, document.querySelector('#bStart').textContent, document.querySelector('#bLang').textContent]); await c1.close()
  const c2 = await browser.newContext({ locale: 'ja-JP' }); const b = await c2.newPage(); await b.goto(URL0 + '?lang=ko'); await b.waitForTimeout(1500)
  const k2 = await b.evaluate(() => document.documentElement.lang)
  const seq = []; for (const l of ['ja', 'en', 'ko']) { await b.click('#bLang'); const open = await b.evaluate(() => !document.querySelector('#langMenu').hidden); await b.click(`#langMenu [data-l="${l}"]`); seq.push(await b.evaluate(() => document.documentElement.lang) + (open ? '' : '-menu-not-open')) }
  await b.click('#bLang'); { const r = await b.evaluate(() => { const e = document.querySelector('#bStart').getBoundingClientRect(); return { x: e.left + e.width / 2, y: e.top + e.height / 2 } }); await b.mouse.click(r.x, r.y) } const closed = await b.evaluate(() => [document.querySelector('#langMenu').hidden, bk.G ? bk.G.scene : window.__bkG.scene]); if (!closed[0] || closed[1] !== 'title') seq.push('outside-tap:' + closed)
  await b.click('#bLang'); await b.waitForTimeout(100); await b.screenshot({ path: ROOT + '/shots/v-langmenu.png' })
  await c2.close()
  expect(k1[0] === 'ko' && /[가-힣]/.test(k1[1]) && k1[2] === '한국' && k2 === 'ko' && seq.join() === 'ja,en,ko', JSON.stringify({ k1, k2, seq })); return { k1, seq }
})
await browser.close()
const wb = await webkit.launch()
await sizeWalk(wb, 390, 844, 'webkit-ko', '?lang=ko', { isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
const wp = await open(wb, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
await t('WebKit: 2本指の touchmove を止める', async () => {
  const r = await wp.evaluate(() => { const e = new Event('touchmove', { cancelable: true, bubbles: true }); Object.defineProperty(e, 'touches', { value: [{}, {}] }); document.body.dispatchEvent(e); return e.defaultPrevented })
  expect(r, r)
})
await t('WebKit: タップで始めて、bot で結果まで行ける・無音', async () => {
  await wp.tap('#bStart'); await wp.waitForTimeout(300)
  const r = await wp.evaluate(RUN(3, PRO, 3))
  const m = await wp.evaluate(() => ({ scene: bk.G.scene, mute: window.__muteOk() }))
  await wp.waitForTimeout(500); await wp.screenshot({ path: `${ROOT}/shots/v-webkit-end.png` })
  expect(m.scene === 'end' && score(r) > 200 && m.mute, JSON.stringify({ r, m })); return r
})
await t('WebKit: エラーなし', async () => { expect(wp.errs.length === 0, wp.errs.join('|')) })
await wb.close()
server.kill()
console.log(results.join('\n'))
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
