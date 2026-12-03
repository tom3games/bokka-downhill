// 全部背負って下山（bokka-downhill）。山小屋のバイトが、客の荷物を背負子に高く積んで山を下りる
// 左右になぞって体を前後に傾け、揺れる荷物の重心を合わせる。仕様の正本: ~/Desktop/claudecode/ideas/bokka-downhill.md
;(() => {
'use strict'
window.__jsUp = true
const D = BK_DATA, IT = D.ITEMS
const $ = s => document.querySelector(s)
const on = (s, f) => $(s).addEventListener('click', f)
const isJa = () => (navigator.language || 'ja').toLowerCase().startsWith('ja')
// 言語: ?lang=ko などで固定して開ける。無ければ保存値、無ければ端末の言語（2026-12-02 韓国語版）
const LANGS = ['ja', 'en', 'ko'], LANG_LABEL = { ja: 'JA', en: 'EN', ko: '한국' }
const devLang = () => (n => n.startsWith('ja') ? 'ja' : n.startsWith('ko') ? 'ko' : 'en')((navigator.language || 'ja').toLowerCase())
let lang = 'ja'
try { const q = (new URLSearchParams(location.search).get('lang') || '').slice(0, 2), s = localStorage.getItem('bk_lang'); lang = LANGS.includes(q) ? q : LANGS.includes(s) ? s : devLang() } catch (e) { lang = devLang() }
const S3 = (ja, en, ko) => lang === 'ja' ? ja : lang === 'ko' ? ko : en
// 言語: ボタンで3つの一覧を開いて選ぶ。外を押すと閉じ、その1回は下に通さない（2026-12-02）
const LANG_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" style="width:16px;height:16px;margin-right:4px;fill:none;stroke:currentColor;stroke-width:2;flex:none;vertical-align:middle"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18"/></svg>'
function langMenu(open) { const m = document.getElementById('langMenu'), b = document.getElementById('bLang'); m.hidden = !open; b.setAttribute('aria-expanded', String(open)); if (!open) return; const r = b.getBoundingClientRect(), mh = m.offsetHeight, mw = m.offsetWidth; let top = r.bottom + 6; if (top + mh > innerHeight - 4) top = Math.max(4, r.top - mh - 6); m.style.top = Math.round(top) + 'px'; if (r.right - mw < 4) { m.style.left = Math.round(Math.max(4, r.left)) + 'px'; m.style.right = 'auto' } else { m.style.right = Math.max(4, Math.round(innerWidth - r.right)) + 'px'; m.style.left = 'auto' } }
function langButton() { document.getElementById('bLang').innerHTML = LANG_ICON + LANG_LABEL[lang]; document.querySelectorAll('#langMenu [data-l]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.l === lang))) }
function bindLangMenu(pick) {
  document.getElementById('bLang').addEventListener('click', e => { e.stopPropagation(); langMenu(document.getElementById('langMenu').hidden) })
  document.querySelectorAll('#langMenu [data-l]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); langMenu(false); pick(b.dataset.l) }))
  const shut = e => { const m = document.getElementById('langMenu'); if (m.hidden || e.target.closest('#langMenu,#bLang')) return; if (e.type === 'click') langMenu(false); e.preventDefault(); e.stopPropagation() }
  for (const ev of ['pointerdown', 'mousedown', 'touchstart', 'click']) document.addEventListener(ev, shut, { capture: true, passive: false })
}

const T = () => D.TXT[lang]
const nm = k => IT[k][lang]

// ---- 乱数（遊びの乱数と山の乱数を分ける） ----
const mkR = s => { let v = (s % 2147483646) + 1; return () => (v = v * 16807 % 2147483647) / 2147483647 }
let seedBase = (Date.now() % 2147483646) + 1
let R = mkR(seedBase), RL = mkR(seedBase * 7 + 3)
const rr = (a, b, r = R) => a + (b - a) * r()
const pick = (a, r = R) => a[Math.floor(r() * a.length)]
const clamp = (v, a, b) => v < a ? a : v > b ? b : v
const lerp = (a, b, k) => a + (b - a) * k
const sgn = v => v < 0 ? -1 : 1
const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }

// ---- 音 ----
const N = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1))
Snd.def({
  step: N(3, i => `snd/step${i}.mp3`), wood: N(2, i => `snd/wood${i}.mp3`), thud: N(3, i => `snd/thud${i}.mp3`), clang: 'snd/clang.mp3', glass: 'snd/glass.mp3', crash: 'snd/crash1.mp3',
  roll: N(2, i => `snd/roll${i}.mp3`), cloth: N(2, i => `snd/cloth${i}.mp3`), creak: N(2, i => `snd/creak${i}.mp3`), grunt: N(3, i => `snd/grunt${i}.mp3`), crow: 'snd/crow.mp3',
  jgood: 'snd/jgood.mp3', jmeh: 'snd/jmeh.mp3', jrare: 'snd/jrare.mp3', click: 'snd/click.mp3',
})
const LOOPS = { bgm: 'snd/bgm.mp3', wind: 'snd/amb_wind.mp3', birds: 'snd/amb_birds.mp3' }
let muted = false
try { muted = localStorage.getItem('bk_mute') === '1' } catch (e) {}
Snd.setMute(muted)
const sfx = (n, o) => Snd.play(n, o)
function loopVol(slot, v, tc = 0.3) { const l = Snd.loops[slot]; if (l && l.g && Snd.ctx) { l.g.gain.cancelScheduledValues(Snd.ctx.currentTime); l.g.gain.setTargetAtTime(Math.max(0.0001, v), Snd.ctx.currentTime, tc) } }
const loopsOn = {}
function loop(slot, vol) { if (vol == null) { if (loopsOn[slot]) { Snd.loop(slot, null); loopsOn[slot] = 0 } return } if (!loopsOn[slot]) { Snd.loop(slot, LOOPS[slot], vol); loopsOn[slot] = 1 } else loopVol(slot, vol) }
function allLoopsOff() { for (const k in loopsOn) loop(k, null) }

// ---- 揺れ（sim で決めた値） ----
const TUNE = { g0: 0.6, gm: 0.36, k: 2.6, c: 0.7, slope: 1.0, tip: 0.55, tipFew: 0.15, step: 0.22, rough: 0.35, wind: 0.9, walk: 80, lean: 0.75, full: 4.6, lfMin: 0.25 }
// 荷物の重さで、坂・段・でこぼこの押しが強くなる（1個目はほとんど揺れない。5個で初版と同じ）
const loadF = () => clamp(mass() / TUNE.full, TUNE.lfMin, 1)
// 荷物が少ないうちは、傾いても落ちにくい（1個 0.85rad・2個 0.70・3個から 0.55）
const tipAt = n => TUNE.tip + TUNE.tipFew * Math.max(0, 3 - n)
const SC = 2.4   // 標高 1m = 2.4（世界の単位）
const DROP = (D.TOP_M - D.BOT_M) * SC

// ---- 山道（区間の並び）。y は上が正 ----
let SEG = [], NPC = []
function buildTrail() {
  SEG = []; NPC = []
  let x = -400, y = 0
  const push = (kind, len, dy, o = {}) => { SEG.push({ kind, x0: x, x1: x + len, y0: y, y1: y + dy, ...o }); x += len; y += dy }
  push('hut', 560, 0)
  const rests = [2250, 2050, 1850, 1650, 1450]
  let ri = 0, last = 'hut', i = 0
  while (-y < DROP) {
    const alt = D.TOP_M + y / SC   // 作る途中は目安の標高で決める
    if (ri < rests.length && alt <= rests[ri]) { push('rest', 220, 0, { add: D.ADDS[ri] }); ri++; last = 'rest'; continue }
    const d = clamp(-y / DROP, 0, 1)
    const opts = [['gentle', 3], ['stairs', i > 0 ? 2 : 0], ['steep', i > 1 ? 1.5 + d : 0], ['ridge', alt > 1800 && i > 1 ? 1.4 : 0], ['up', i > 2 ? 0.8 + d : 0], ['rough', i > 1 ? 1.2 + d : 0]]
    let s = 0; for (const [k, w] of opts) if (k !== last) s += w
    let r = RL() * s, kind = 'gentle'; for (const [k, w] of opts) { if (k === last) continue; if ((r -= w) < 0) { kind = k; break } }
    last = kind; i++
    if (kind === 'gentle') push(kind, rr(320, 480, RL), 0)
    else if (kind === 'steep') push(kind, rr(200, 300, RL), 0)
    else if (kind === 'stairs') { const n = Math.round(rr(5, 9, RL)), st = 34; push(kind, n * st, -n * rr(14, 19 + d * 4, RL), { st, n }); continue }
    else if (kind === 'ridge') push(kind, rr(320, 440, RL), 0)
    else if (kind === 'up') push(kind, rr(110, 180, RL), 0)
    else push(kind, rr(260, 380, RL), 0)
    const sg = SEG[SEG.length - 1], L = sg.x1 - sg.x0
    const sl = kind === 'gentle' ? -rr(0.16, 0.26, RL) : kind === 'steep' ? -rr(0.42, 0.52 + d * 0.08, RL) : kind === 'ridge' ? -rr(0, 0.06, RL) : kind === 'up' ? rr(0.14, 0.22, RL) : -rr(0.22, 0.3, RL)
    sg.y1 = sg.y0 + sl * L; y = sg.y1
    if (kind === 'gentle' && RL() < 0.55 && x > 600) NPC.push({ x: sg.x0 + L * rr(0.4, 0.7, RL), kind: pick(['couple', 'runner', 'kid', 'old'], RL), state: 'walk', said: false, angry: false, aside: 0 })
  }
  push('goal', 900, 0)
}
function segAt(x, hint = 0) {
  let i = clamp(hint, 0, SEG.length - 1)
  while (i > 0 && SEG[i].x0 > x) i--
  while (i < SEG.length - 1 && SEG[i].x1 <= x) i++
  return i
}
function groundY(x) {
  const s = SEG[segAt(x)]
  if (!s) return 0
  if (s.kind === 'stairs') { const k = Math.min(s.n, Math.floor((x - s.x0) / s.st)); return s.y0 + (s.y1 - s.y0) * (k / s.n) }
  const k = clamp((x - s.x0) / (s.x1 - s.x0), 0, 1)
  return lerp(s.y0, s.y1, k)
}
function slopeAt(x) { const s = SEG[segAt(x)]; return s ? (s.y1 - s.y0) / (s.x1 - s.x0) : 0 }
// 山小屋から登山口までの下りを、標高の差にそのまま割り当てる（最後の区間で行き過ぎても登山口が 1200m になる）
const altAt = x => { const yEnd = SEG.length ? SEG[SEG.length - 1].y0 : -DROP; return Math.round(D.TOP_M - (D.TOP_M - D.BOT_M) * clamp(groundY(x) / yEnd, 0, 1)) }

// ---- 画面 ----
const cv = $('#cv'), cx = cv.getContext('2d')
let W = 390, H = 844, DPR = 1, S = 1
function resize() {
  const r = cv.getBoundingClientRect()
  W = Math.max(240, r.width || innerWidth); H = Math.max(320, r.height || innerHeight)
  DPR = Math.min(2, window.devicePixelRatio || 1)
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR)
  sizeTitleArt()
}
addEventListener('resize', () => { resize(); if (G.scene === 'end') drawRes() })
const s0 = () => Math.min(W / 390, H / 700) * 1.1
const sx = x => W * 0.44 + (x - G.camX) * S
const sy = y => H * 0.6 - (y - G.camY) * S

// ---- 状態 ----
const G = window.__bkG = { scene: 'title', t: 0, paused: false, camX: 0, camY: 0, stack: [], loose: [], fx: [] }
function reset() {
  R = mkR(seedBase); RL = mkR(seedBase * 7 + 3)
  buildTrail()
  Object.assign(G, {
    t: 0, x: -200, si: 0, th: 0, om: 0, phi: 0, phiT: 0, stepPh: 0, stepN: 0, stack: D.START.map(k => ({ k, id: k + '0', land: -9 })), loose: [], fx: [],
    lost: [], delivered: [], misses: 0, phase: 'play', endT: 0, goal: false, popUntil: 0, bub: null, maxTh: 0, adds: 0, monkey: null, monkeyDone: false, hand: 0, firstDropT: 0, nextMonkey: rr(40, 70),
    wind: { st: 'idle', at: 0, t: 0, dir: 1 }, camX: -200 + 120, camY: 0, tips: {}, hits: 0, lastSeg: 0, shake: 0, peakDown: 0,
  })
  G.camY = groundY(G.x) + 120
}

// ---- 入力（指を右へ＝前へ傾く。同じ向き） ----
let ptr = null, keyDir = 0
cv.addEventListener('pointerdown', e => { Snd.init(); ptr = { id: e.pointerId, x: e.clientX }; try { cv.setPointerCapture(e.pointerId) } catch (er) {} })
cv.addEventListener('pointermove', e => {
  if (ptr && ptr.id === e.pointerId) { lean((e.clientX - ptr.x) / Math.max(200, W * 0.5) * 1.0); ptr.x = e.clientX }
  else if (!ptr && e.pointerType === 'mouse') { if (G.mx != null) lean((e.clientX - G.mx) / Math.max(200, W * 0.5)); G.mx = e.clientX }
})
const up = e => { if (ptr && ptr.id === e.pointerId) ptr = null }
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up)
function lean(d) { if (G.phase !== 'play') return; G.phiT = clamp(G.phiT + d, -TUNE.lean, TUNE.lean); if (Math.abs(d) > 0.002) hideTut() }
addEventListener('keydown', e => { if (G.scene !== 'play') return; if (e.key === 'ArrowLeft') { keyDir = -1; e.preventDefault() } if (e.key === 'ArrowRight') { keyDir = 1; e.preventDefault() } })
addEventListener('keyup', e => { if ((e.key === 'ArrowLeft' && keyDir < 0) || (e.key === 'ArrowRight' && keyDir > 0)) keyDir = 0 })

// ---- ことば ----
function say(text, who, sec = 1.4) { if (G.t < G.popUntil) return; G.bub = { text, who, until: G.t + Math.max(sec, 0.9 + text.length * 0.09) } }
function pop(text, bad, sec = 1.3) { const el = $('#pop'); el.textContent = text; el.className = ''; void el.offsetWidth; el.className = 'on' + (bad ? ' bad' : ''); G.popUntil = G.t + sec; G.bub = null }

// ---- 荷物の重さと揺れ ----
const mass = () => { let m = 0; for (const s of G.stack) m += IT[s.k].m; if (G.monkey && G.monkey.on) m += 1.3; return m }
function update(dt) {
  if (G.scene !== 'play') return
  G.t += dt
  const t = G.t
  if (G.bot) G.bot(dt)
  if (keyDir) lean(keyDir * 1.3 * dt)
  // 歩く（勝手に進む）
  const si = G.si = segAt(G.x, G.si), sg = SEG[si]
  const sl = slopeAt(G.x)
  if (G.phase === 'play') {
    const v = TUNE.walk * (sg.kind === 'steep' ? 0.8 : sg.kind === 'stairs' ? 0.78 : sg.kind === 'up' ? 0.72 : sg.kind === 'rest' ? 0.9 : 1)
    const px = G.x
    G.x += v * dt
    // 足音と、一歩ごとの小さな揺れ（でこぼこ道ほど大きい。場所で決まる）
    G.stepPh += v * dt / 30
    if (G.stepPh >= 1) {
      G.stepPh -= 1; G.stepN++
      const rough = sg.kind === 'rough' ? TUNE.rough : sg.kind === 'steep' ? 0.18 : 0.07
      G.om += (hash(Math.floor(G.x / 30) * 1.7 + 3) - 0.5) * 2 * rough * loadF()
      sfx(sg.kind === 'stairs' ? 'wood' : 'step', { vol: 0.35 })
    }
    // 木の段を下りる時の「がくっ」
    if (sg.kind === 'stairs') { const a = Math.floor((px - sg.x0) / sg.st), b = Math.floor((G.x - sg.x0) / sg.st); if (b > a && b <= sg.n) { G.om += TUNE.step * ((sg.y0 - sg.y1) / sg.n / 16) * loadF(); sfx('wood', { vol: 0.6 }); G.shake = 0.25 } }
    // 区間が変わった時の案内（最初の1回だけ）
    if (si !== G.lastSeg) { G.lastSeg = si; if (sg.kind === 'stairs' && !G.tips.stairs) { G.tips.stairs = 1; pop(T().pStep, false, 1) } if (sg.kind === 'ridge' && !G.tips.ridge) { G.tips.ridge = 1; pop(T().pWind, false, 1.1) } }
    // 小屋のおやじが追いかけて積む（最初は1個。だんだん増える）
    const hd = D.HAND && D.HAND[G.hand]
    if (hd && t >= hd.t) { G.hand++; addItem(hd.k, pick(T().hand)) }
    // 休憩所: 「ついでにこれも」
    if (sg.kind === 'rest' && sg.add && !sg.done && G.x > sg.x0 + 110) { sg.done = 1; addItem(sg.add, pick(T().add)) }
    // 登山口
    if (sg.kind === 'goal' && G.x > sg.x0 + 140) goal()
  }
  // 尾根の風（前ぶれ1秒: 草と道標の赤い布が先になびく）
  const w = G.wind
  if (G.phase === 'play' && sg.kind === 'ridge') {
    if (w.st === 'idle' && t >= w.at) { w.st = 'warn'; w.t = t; w.dir = R() < 0.5 ? -1 : 1 }
    else if (w.st === 'warn' && t - w.t > 1.0) { w.st = 'blow'; w.t = t; loopVol('wind', 0.5) }
    else if (w.st === 'blow' && t - w.t > 1.3) { w.st = 'idle'; w.at = t + rr(2.2, 3.6); loopVol('wind', 0.16) }
  } else if (w.st !== 'idle' && (w.st === 'warn' || t - w.t > 1.3)) { w.st = 'idle'; w.at = t + 1.5 }
  // サル（1950m より下でたまに。木の上で待っていて、飛び乗って、しばらくして飛び降りる）
  if (G.phase === 'play' && !G.monkeyDone && altAt(G.x) < 1950 && t >= G.nextMonkey && G.stack.length >= 4 && (sg.kind === 'gentle' || sg.kind === 'rough')) { G.monkeyDone = true; G.monkey = { st: 'wait', x: G.x + 220, t: t } }
  const mk = G.monkey
  if (mk) {
    if (mk.st === 'wait' && mk.x - G.x < 40) { mk.st = 'on'; mk.on = true; mk.t = t; G.om += 0.25; sfx('cloth', { vol: 0.7 }); pop(T().pMonkey, true, 1.2) }
    else if (mk.st === 'on') { if (Math.floor((t - mk.t) / 1.1) !== Math.floor((t - mk.t - dt) / 1.1)) G.om += (hash(t * 3) - 0.5) * 0.5; if (t - mk.t > 5) { mk.st = 'off'; mk.on = false; mk.t = t; G.om -= 0.4; sfx('creak', { vol: 0.6 }); say(T().pMonkeyOff, 'me', 1) } }
    else if (mk.st === 'off' && t - mk.t > 2) G.monkey = null
  }
  // 体の傾き（指の位置へすぐ寄る）
  G.phi = lerp(G.phi, G.phiT, 1 - Math.exp(-12 * dt))
  // 荷物の揺れ（倒立振子。高く重いほど倒れやすい）
  const n = G.stack.length
  if (n) {
    const g = TUNE.g0 + TUNE.gm * mass()
    let al = g * Math.sin(G.th) - TUNE.k * (G.th - G.phi) - TUNE.c * G.om - TUNE.slope * sl * loadF()
    if (w.st === 'blow') al += w.dir * TUNE.wind
    G.om += al * dt; G.th += G.om * dt
  } else { G.th *= 0.9; G.om = 0 }
  G.maxTh = Math.max(G.maxTh, Math.abs(G.th))
  if (G.phase === 'play' && n && Math.abs(G.th) > tipAt(n)) dropTop()
  // 落ちた荷物（転がって、下の人に当たる）
  for (const o of G.loose) {
    o.age += dt
    const gy = groundY(o.x)
    if (!o.ground) {
      o.vy -= 900 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.rot += o.vr * dt
      if (o.y <= gy) { o.y = gy; o.ground = true; o.vy = 0; sfx(IT[o.k].snd, { vol: o.quiet ? 0.35 : 0.8 }); if (IT[o.k].snd !== 'clang' && R() < 0.5 && !o.quiet) sfx('roll', { vol: 0.4 }) }
    } else {
      const s2 = slopeAt(o.x)
      o.vx += -s2 * 520 * dt; o.vx *= Math.pow(0.55, dt); o.x += o.vx * dt; o.y = groundY(o.x); o.rot += o.vx * dt / 18
      for (const h of NPC) if (!h.angry && h.state !== 'gone' && Math.abs(h.x - o.x) < 22 && Math.abs(o.vx) > 20 && h.aside === 0) { h.angry = true; G.hits++; o.vx *= -0.3; sfx('grunt', { vol: 0.8 }); h.sayT = t; h.line = pick(T().hitSay) }
    }
  }
  G.loose = G.loose.filter(o => o.age < 14 && Math.abs(o.x - G.x) < 1600)
  // すれ違う人
  for (const h of NPC) {
    const d = h.x - G.x
    if (h.aside === 0 && d < 60 && d > -10) { h.aside = 1; if (h.angry) addItem('pack', T().revenge, h); else if (!h.said && R() < 0.5) { h.said = true; h.sayT = t; h.line = pick(T().cheer) } }
  }
  for (const f of G.fx) { f.t += dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vy -= 500 * dt }
  G.fx = G.fx.filter(f => f.t < f.life)
  G.shake = Math.max(0, G.shake - dt * 3)
  // カメラ（少し先の地面を見る）
  const ahead = groundY(G.x + 160)
  G.camX = lerp(G.camX, G.x + 50, 1 - Math.exp(-4 * dt)); G.camY = lerp(G.camY, (groundY(G.x) + ahead) / 2 + 130, 1 - Math.exp(-2.5 * dt))
  S = s0() * clamp(1.05 - G.stack.length * 0.025, 0.78, 1)
  if (G.bub && t > G.bub.until) G.bub = null
  G.peakDown = Math.max(G.peakDown, -groundY(G.x))
  if (G.phase === 'collapse' && t - G.endT > 2.6) showEnd()
  if (G.phase === 'goal' && t - G.endT > 2.4) showEnd()
}
function addItem(k, line, who) {
  G.stack.push({ k, id: k + (++G.adds), land: G.t })
  G.om += 0.12 * sgn(G.th || 1)
  sfx('cloth', { vol: 0.7 }); sfx('thud', { vol: 0.4, delay: 0.1 })
  pop(T().pAdd(nm(k)), false, 1.3)
  if (line) G.bubNext = { text: line, at: G.t + 1.3 }
  if (who) { who.sayT = G.t; who.line = line }
}
function dropTop() {
  const it = G.stack.pop(); if (!it) return
  const dir = sgn(G.th)
  const top = stackTop()
  G.loose.push({ k: it.k, x: top.x, y: top.y, vx: dir * rr(90, 160) + 64, vy: rr(60, 140), rot: G.th, vr: dir * rr(3, 6), age: 0, ground: false })
  G.lost.push(it.k)
  if (!G.firstDropT) G.firstDropT = G.t
  G.th *= 0.45; G.om *= 0.3
  G.misses++
  drawMisses()
  sfx('grunt', { vol: 0.7 })
  if (G.misses >= D.MISSES) return collapse()
  pop(T().pDrop(nm(it.k)), true, 1.5)
}
function collapse() {
  G.phase = 'collapse'; G.endT = G.t
  const dir = sgn(G.th || 1)
  const pts = stackPoints()
  G.stack.forEach((s, i) => { G.loose.push({ k: s.k, x: pts[i].x, y: pts[i].y, vx: dir * rr(40, 220) + rr(-80, 80), vy: rr(80, 320), rot: pts[i].a, vr: rr(-6, 6), age: 0, ground: false, quiet: i % 2 }); G.lost.push(s.k) })
  G.stack = []
  if (G.monkey) G.monkey = null
  G.shake = 1
  sfx('crash', { vol: 0.8 }); sfx('clang', { vol: 0.6, delay: 0.3 }); sfx('jmeh', { vol: 0.55, delay: 0.8 }); Snd.duck(0.35, 2.4)
  pop(T().pCollapse, true, 2.2)
}
function goal() {
  if (G.phase !== 'play') return
  G.phase = 'goal'; G.goal = true; G.endT = G.t
  G.delivered = G.stack.map(s => s.k)
  sfx('jgood', { vol: 0.6 }); Snd.duck(0.4, 2.2); pop(T().pGoal, false, 2)
  for (let i = 0; i < 30; i++) G.fx.push({ x: G.x, y: groundY(G.x) + 160, vx: rr(-200, 200), vy: rr(100, 380), t: 0, life: rr(1, 1.8), col: pick(['#ffd34d', '#ff8a6a', '#8ad0ff', '#a8e08a']) })
}
// 背負子の上の荷物の位置（世界の座標）。下から順に、ひとつ前の傾きの上に乗せる
function stackPoints() {
  const n = G.stack.length, out = []
  const y0 = groundY(G.x)
  // 背負子の上（腰から上へ体の傾き分ずれる）
  let bx = G.x - 40 + Math.sin(G.phi) * 34, by = y0 + 38 + Math.cos(G.phi) * 4
  for (let i = 0; i < n; i++) {
    const it = IT[G.stack[i].k]
    const a = G.phi * 0.5 + G.th * (n > 1 ? 0.35 + 0.65 * i / (n - 1) : 1)
    out.push({ x: bx, y: by, a })
    bx += Math.sin(a) * it.h; by += Math.cos(a) * it.h
  }
  out.push({ x: bx, y: by, a: 0 })
  return out
}
function stackTop() { const p = stackPoints(); return p[p.length - 1] }

// ---- 描く ----
const INK = '#23201c'
const RID = [0, 1, 2].map(l => Array.from({ length: 64 }, (_, i) => hash(i * (l + 3.3)) * (0.5 + l * 0.15) + hash(i * 0.37 + l) * 0.5))
function ridgeY(l, u) { const a = RID[l], n = a.length, f = ((u % n) + n) % n, i = Math.floor(f), k = f - i; return lerp(a[i], a[(i + 1) % n], k * k * (3 - 2 * k)) }
function drawSky(c) {
  const alt = altAt(G.x), k = clamp((D.TOP_M - alt) / (D.TOP_M - D.BOT_M), 0, 1)
  // 午後から夕方へ（下りるほど日が傾く）
  const top = mix([92, 140, 200], [70, 80, 140], k), hor = mix([250, 220, 170], [250, 150, 110], k)
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, `rgb(${top})`); g.addColorStop(0.7, `rgb(${hor})`); g.addColorStop(1, `rgb(${hor})`)
  c.fillStyle = g; c.fillRect(0, 0, W, H)
  // 太陽
  c.fillStyle = `rgba(255,240,200,${0.8 - k * 0.2})`; c.beginPath(); c.arc(W * 0.8, H * (0.2 + k * 0.25), 30, 0, 7); c.fill()
  // 遠くの山なみ（3層）
  const cols = [mix([150, 170, 205], [150, 130, 170], k), mix([110, 135, 170], [110, 95, 135], k), mix([80, 105, 130], [80, 70, 100], k)]
  for (let l = 0; l < 3; l++) {
    const par = 0.04 + l * 0.08, base = H * (0.42 + l * 0.08) + (G.camY * par * 0.3) * S, amp = H * (0.16 - l * 0.03)
    c.fillStyle = `rgb(${cols[l]})`; c.beginPath(); c.moveTo(0, H)
    for (let x = 0; x <= W + 10; x += 10) { const u = (x + G.camX * par * S) / (90 + l * 30); c.lineTo(x, base - ridgeY(l, u) * amp) }
    c.lineTo(W, H); c.closePath(); c.fill()
    if (l === 0 && alt > 1950) { c.fillStyle = 'rgba(255,255,255,.55)'; for (let x = 0; x <= W; x += 40) { const u = (x + G.camX * par * S) / 90; const yy = base - ridgeY(0, u) * amp; if (ridgeY(0, u) > 0.75) { c.beginPath(); c.moveTo(x - 10, yy + 8); c.lineTo(x, yy); c.lineTo(x + 10, yy + 8); c.fill() } } }
  }
  // 雲海（高い所だけ）
  if (alt > 1900) { c.fillStyle = `rgba(255,255,255,${clamp((alt - 1900) / 300, 0, 0.75)})`; for (let i = 0; i < 9; i++) { const x = ((i * 90 - G.camX * 0.1 * S) % (W + 180) + W + 180) % (W + 180) - 90; c.beginPath(); c.ellipse(x, H * 0.66 + Math.sin(i) * 8, 80, 18, 0, 0, 7); c.fill() } }
}
function mix(a, b, k) { return a.map((v, i) => Math.round(lerp(v, b[i], k))) }
function tree(c, x, y, h, col) { c.fillStyle = col; c.beginPath(); c.moveTo(x, y - h); c.lineTo(x - h * 0.28, y - h * 0.45); c.lineTo(x - h * 0.14, y - h * 0.45); c.lineTo(x - h * 0.34, y); c.lineTo(x + h * 0.34, y); c.lineTo(x + h * 0.14, y - h * 0.45); c.lineTo(x + h * 0.28, y - h * 0.45); c.closePath(); c.fill() }
function drawTrees(c) {
  const alt = altAt(G.x)
  const dens = clamp((2300 - alt) / 500, 0.15, 1)
  // 奥の森（視差）
  for (let i = -2; i < 40; i++) {
    const wx = Math.floor(G.camX / 70) * 70 + i * 70 - 600
    if (hash(wx * 0.13) > dens) continue
    const X = W * 0.44 + (wx - G.camX) * S * 0.8 + 400 * S * 0.2, gy = groundY(wx) - 40 - hash(wx) * 30
    const Y = H * 0.6 - (gy - G.camY) * S * 0.8
    if (X < -40 || X > W + 40) continue
    tree(c, X, Y, (70 + hash(wx + 1) * 60) * S, 'rgba(50,80,70,.75)')
  }
}
function drawGround(c) {
  const x0 = G.camX - W * 0.44 / S - 40, x1 = G.camX + W * 0.56 / S + 40
  // 地面（土）
  const g = c.createLinearGradient(0, H * 0.4, 0, H); g.addColorStop(0, '#7a5a3a'); g.addColorStop(1, '#4a3424')
  c.fillStyle = g; c.beginPath(); c.moveTo(sx(x0), H + 10)
  for (let x = x0; x <= x1; x += 6) c.lineTo(sx(x), sy(groundY(x)))
  c.lineTo(sx(x1), H + 10); c.closePath(); c.fill()
  // 草の縁
  c.strokeStyle = '#5a8a3a'; c.lineWidth = 5 * S; c.lineJoin = 'round'; c.beginPath()
  for (let x = x0; x <= x1; x += 6) { const X = sx(x), Y = sy(groundY(x)); x === x0 ? c.moveTo(X, Y) : c.lineTo(X, Y) } c.stroke()
  c.strokeStyle = INK; c.lineWidth = 2; c.stroke()
  // 草（風で揺れる）
  const wb = G.wind.st === 'idle' ? 0 : G.wind.dir * (G.wind.st === 'warn' ? 0.5 : 1)
  c.strokeStyle = '#4a7a2e'; c.lineWidth = 2 * S; c.lineCap = 'round'
  for (let x = Math.floor(x0 / 22) * 22; x <= x1; x += 22) {
    if (hash(x * 0.7) < 0.4) continue
    const X = sx(x), Y = sy(groundY(x)), sw = Math.sin(G.t * 3 + x) * 2 + wb * 8
    c.beginPath(); c.moveTo(X, Y); c.quadraticCurveTo(X + sw * S * 0.5, Y - 8 * S, X + sw * S, Y - 14 * S); c.moveTo(X + 4 * S, Y); c.quadraticCurveTo(X + 4 * S + sw * S * 0.4, Y - 6 * S, X + 4 * S + sw * S * 0.8, Y - 10 * S); c.stroke()
  }
  // 区間ごとの物
  for (const s of SEG) {
    if (s.x1 < x0 || s.x0 > x1) continue
    if (s.kind === 'stairs') {
      for (let k = 0; k < s.n; k++) { const xx = s.x0 + k * s.st, yy = s.y0 + (s.y1 - s.y0) * (k / s.n); c.fillStyle = '#8a5a30'; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.ellipse(sx(xx + s.st - 3), sy(yy) + 3 * S, 5 * S, 6 * S, 0, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#a87040'; c.fillRect(sx(xx + 2), sy(yy) - 2 * S, (s.st - 6) * S, 5 * S) }
    }
    if (s.kind === 'rough') for (let x = s.x0 + 14; x < s.x1; x += 26) { if (hash(x) < 0.4) continue; const X = sx(x), Y = sy(groundY(x)); c.fillStyle = '#8a8a86'; c.strokeStyle = INK; c.lineWidth = 1.8; c.beginPath(); c.ellipse(X, Y, (7 + hash(x + 2) * 6) * S, (4 + hash(x + 3) * 4) * S, 0, Math.PI, 0); c.fill(); c.stroke() }
    if (s.kind === 'ridge' || s.kind === 'steep' || s.kind === 'rest') signPost(c, s)
    if (s.kind === 'hut') hut(c, s)
    if (s.kind === 'rest') bench(c, s)
    if (s.kind === 'goal') trailhead(c, s)
  }
}
function signPost(c, s) {
  const x = s.x0 + 20, X = sx(x), Y = sy(groundY(x))
  c.strokeStyle = INK; c.lineWidth = 2; c.fillStyle = '#b08a5a'
  c.fillRect(X - 3 * S, Y - 70 * S, 6 * S, 70 * S); c.strokeRect(X - 3 * S, Y - 70 * S, 6 * S, 70 * S)
  c.fillStyle = '#e8d8b0'; c.fillRect(X - 30 * S, Y - 66 * S, 60 * S, 18 * S); c.strokeRect(X - 30 * S, Y - 66 * S, 60 * S, 18 * S)
  c.fillStyle = INK; c.font = `700 ${Math.round(11 * S)}px "Kaisei Decol","Nanum Myeongjo",serif`; c.textAlign = 'center'; c.textBaseline = 'middle'
  c.fillText(`${S3('標高', 'ALT', '표고')} ${altAt(x)}m`, X, Y - 57 * S)
  // 赤い布（風の向きが見える）
  const wb = G.wind.st === 'idle' ? 0.2 : G.wind.dir * (G.wind.st === 'warn' ? 0.6 : 1)
  c.strokeStyle = '#d83a2a'; c.lineWidth = 3 * S; c.beginPath(); c.moveTo(X + 3 * S, Y - 42 * S); c.quadraticCurveTo(X + (3 + wb * 10) * S, Y - (40 - Math.abs(wb) * 4) * S + Math.sin(G.t * 9) * 2 * S, X + (3 + wb * 22) * S, Y - (32 + Math.abs(wb) * 8) * S + Math.sin(G.t * 11) * 3 * S); c.stroke()
}
function hut(c, s) {
  const X = sx(s.x0 + 60), Y = sy(s.y0), w = 260 * S, h = 110 * S
  c.fillStyle = '#6a4a30'; c.strokeStyle = INK; c.lineWidth = 2.5
  c.fillRect(X, Y - h, w, h); c.strokeRect(X, Y - h, w, h)
  c.fillStyle = '#4a5a6a'; c.beginPath(); c.moveTo(X - 16 * S, Y - h); c.lineTo(X + w * 0.5, Y - h - 70 * S); c.lineTo(X + w + 16 * S, Y - h); c.closePath(); c.fill(); c.stroke()
  for (let i = 0; i < 6; i++) { c.strokeStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.moveTo(X, Y - h + i * 18 * S); c.lineTo(X + w, Y - h + i * 18 * S); c.stroke() }
  c.fillStyle = '#f0e2c0'; c.fillRect(X + w * 0.25, Y - h - 14 * S, w * 0.5, 30 * S); c.strokeStyle = INK; c.strokeRect(X + w * 0.25, Y - h - 14 * S, w * 0.5, 30 * S)
  c.fillStyle = INK; c.font = `700 ${Math.round(18 * S)}px "Kaisei Decol","Nanum Myeongjo",serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(S3('山小屋', 'HUT', '산장'), X + w / 2, Y - h + 1 * S)
  c.fillStyle = '#ffd88a'; c.fillRect(X + 30 * S, Y - 70 * S, 40 * S, 30 * S); c.strokeRect(X + 30 * S, Y - 70 * S, 40 * S, 30 * S)
  // 見送るおやじ
  person(c, X + 150 * S, Y, S, { col: '#3a5a8a', hat: '#e8e2d0', face: 1 })
}
function bench(c, s) {
  const X = sx(s.x0 + 90), Y = sy(s.y0)
  c.fillStyle = '#9a6a3a'; c.strokeStyle = INK; c.lineWidth = 2
  c.fillRect(X - 30 * S, Y - 18 * S, 60 * S, 6 * S); c.strokeRect(X - 30 * S, Y - 18 * S, 60 * S, 6 * S)
  c.fillRect(X - 26 * S, Y - 12 * S, 5 * S, 12 * S); c.fillRect(X + 21 * S, Y - 12 * S, 5 * S, 12 * S)
  if (!s.done) drawItem(c, s.add, X + 10 * S, Y - 18 * S, 0, S)
  person(c, X - 10 * S, Y - 12 * S, S, { col: '#c84a3a', hat: '#e8c84a', sit: 1, face: 1 })
}
function trailhead(c, s) {
  const X = sx(s.x0 + 160), Y = sy(s.y0)
  c.strokeStyle = INK; c.lineWidth = 2; c.fillStyle = '#ccc'
  c.fillRect(X - 3 * S, Y - 90 * S, 6 * S, 90 * S)
  c.fillStyle = '#f4f0e6'; c.fillRect(X - 50 * S, Y - 110 * S, 100 * S, 30 * S); c.strokeRect(X - 50 * S, Y - 110 * S, 100 * S, 30 * S)
  c.fillStyle = '#2a5a3a'; c.font = `700 ${Math.round(18 * S)}px "Kaisei Decol","Nanum Myeongjo",serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(S3('登山口', 'TRAILHEAD', '등산로 입구'), X, Y - 95 * S)
  // バス
  const bx = sx(s.x0 + 340)
  c.fillStyle = '#3a8a6a'; c.fillRect(bx, Y - 70 * S, 220 * S, 60 * S); c.strokeRect(bx, Y - 70 * S, 220 * S, 60 * S)
  c.fillStyle = '#cfe8f0'; for (let i = 0; i < 5; i++) { c.fillRect(bx + (12 + i * 40) * S, Y - 62 * S, 30 * S, 22 * S) }
  c.fillStyle = INK; c.beginPath(); c.arc(bx + 40 * S, Y - 8 * S, 10 * S, 0, 7); c.arc(bx + 180 * S, Y - 8 * S, 10 * S, 0, 7); c.fill()
}
// 人（登山客）。x,y は足元
function person(c, x, y, s, o = {}) {
  c.save(); c.translate(x, y); if (o.flip) c.scale(-1, 1)
  c.strokeStyle = INK; c.lineWidth = Math.max(1.5, 2 * s); c.lineCap = 'round'; c.lineJoin = 'round'
  const k = o.kid ? 0.7 : 1
  if (!o.sit) { c.strokeStyle = '#3a3a44'; c.lineWidth = 5 * s * k; c.beginPath(); c.moveTo(-3 * s, -28 * s * k); c.lineTo(-4 * s, 0); c.moveTo(3 * s, -28 * s * k); c.lineTo(5 * s, 0); c.stroke() }
  c.strokeStyle = INK; c.lineWidth = Math.max(1.5, 2 * s)
  const by = o.sit ? 0 : -28 * s * k
  c.fillStyle = o.col || '#c84a3a'; c.beginPath(); c.moveTo(-9 * s * k, by); c.lineTo(-8 * s * k, by - 26 * s * k); c.lineTo(8 * s * k, by - 26 * s * k); c.lineTo(9 * s * k, by); c.closePath(); c.fill(); c.stroke()
  if (o.pack) { c.fillStyle = o.pack; c.fillRect(-18 * s * k, by - 26 * s * k, 10 * s * k, 22 * s * k); c.strokeRect(-18 * s * k, by - 26 * s * k, 10 * s * k, 22 * s * k) }
  c.fillStyle = '#f0d0b0'; c.beginPath(); c.arc(1 * s, by - 33 * s * k, 7 * s * k, 0, 7); c.fill(); c.stroke()
  if (o.hat) { c.fillStyle = o.hat; c.beginPath(); c.ellipse(1 * s, by - 37 * s * k, 10 * s * k, 3 * s * k, 0, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.arc(1 * s, by - 38 * s * k, 6 * s * k, Math.PI, 0); c.fill(); c.stroke() }
  if (o.face) { c.fillStyle = INK; c.beginPath(); c.arc(4 * s, by - 34 * s * k, 1.2 * s, 0, 7); c.fill() }
  if (o.angry) { c.strokeStyle = '#d83a2a'; c.lineWidth = 2 * s; c.beginPath(); c.moveTo(8 * s, by - 46 * s); c.lineTo(12 * s, by - 42 * s); c.moveTo(12 * s, by - 46 * s); c.lineTo(8 * s, by - 42 * s); c.stroke() }
  if (o.pole) { c.strokeStyle = '#888'; c.lineWidth = 1.5 * s; c.beginPath(); c.moveTo(8 * s, by - 14 * s); c.lineTo(14 * s, 0); c.stroke() }
  c.restore()
}
const NPCSTY = { couple: { col: '#d8643a', hat: '#4a6a8a', pack: '#5a7a4a', pole: 1 }, runner: { col: '#3ab0d8', pack: null }, kid: { col: '#f0c040', hat: '#e85a8a', kid: 1 }, old: { col: '#7a5a9a', hat: '#e8e2d0', pack: '#8a6a4a', pole: 1 } }
function drawNPC(c) {
  for (const h of NPC) {
    const X = sx(h.x + (h.aside ? -20 : 0)), Y = sy(groundY(h.x))
    if (X < -50 || X > W + 50) continue
    person(c, X, Y + (h.aside ? -2 : 0), S * (h.aside ? 0.9 : 1), { ...NPCSTY[h.kind], flip: !h.aside, face: 1, angry: h.angry })
    if (h.line && G.t - h.sayT < 1.6) { c.font = `700 ${Math.round(13 * Math.max(1, S))}px "Zen Maru Gothic",sans-serif`; const tw = c.measureText(h.line).width; c.fillStyle = '#fffaf0'; c.strokeStyle = INK; c.lineWidth = 1.5; rrect(c, X - tw / 2 - 8, Y - 82 * S - 22, tw + 16, 24, 10); c.fill(); c.stroke(); c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(h.line, X, Y - 82 * S - 10) }
  }
}
// 荷物の絵。x,y は底の真ん中、a は傾き
function drawItem(c, k, x, y, a, s, o = {}) {
  const it = IT[k], w = it.w * s, h = it.h * s
  c.save(); c.translate(x, y); c.rotate(a); c.lineJoin = 'round'; c.lineCap = 'round'
  c.strokeStyle = INK; c.lineWidth = Math.max(1.5, 2.2 * s)
  const box = (col, rx = 4) => { c.fillStyle = col; rrect(c, -w / 2, -h, w, h, rx * s); c.fill(); c.stroke() }
  if (k === 'kotatsu') { c.fillStyle = '#d8643a'; c.beginPath(); c.moveTo(-w / 2, 0); c.lineTo(-w / 2 + 4 * s, -h + 6 * s); c.lineTo(w / 2 - 4 * s, -h + 6 * s); c.lineTo(w / 2, 0); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#e8a04a'; for (let i = -2; i <= 2; i++) c.fillRect(i * w / 6 - 2 * s, -h + 10 * s, 4 * s, h - 12 * s); c.fillStyle = '#8a5a30'; c.fillRect(-w / 2 - 4 * s, -h, w + 8 * s, 7 * s); c.strokeRect(-w / 2 - 4 * s, -h, w + 8 * s, 7 * s) }
  else if (k === 'nabe') { c.fillStyle = '#9aa0a8'; c.beginPath(); c.moveTo(-w / 2, -h * 0.75); c.lineTo(-w / 2 + 3 * s, 0); c.lineTo(w / 2 - 3 * s, 0); c.lineTo(w / 2, -h * 0.75); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#b8bec6'; c.beginPath(); c.ellipse(0, -h * 0.75, w / 2 + 2 * s, 6 * s, 0, Math.PI, 0); c.fill(); c.stroke(); c.beginPath(); c.arc(0, -h * 0.75 - 7 * s, 4 * s, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.moveTo(-w / 2, -h * 0.55); c.lineTo(-w / 2 - 7 * s, -h * 0.6); c.moveTo(w / 2, -h * 0.55); c.lineTo(w / 2 + 7 * s, -h * 0.6); c.stroke() }
  else if (k === 'futon') { box('#f0ece0', 12); c.strokeStyle = '#4a6aa8'; c.lineWidth = 2 * s; for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * w / 6, -h + 3 * s); c.lineTo(i * w / 6 + 4 * s, -3 * s); c.stroke() } c.strokeStyle = '#a83a2a'; c.beginPath(); c.moveTo(-w / 2 + 6 * s, -h / 2); c.lineTo(w / 2 - 6 * s, -h / 2); c.stroke() }
  else if (k === 'guitar') { c.fillStyle = '#2a2a2e'; c.beginPath(); c.ellipse(-w * 0.22, -h / 2, w * 0.24, h / 2, 0, 0, 7); c.fill(); c.stroke(); c.fillRect(-w * 0.05, -h * 0.68, w * 0.5, h * 0.36); c.strokeRect(-w * 0.05, -h * 0.68, w * 0.5, h * 0.36); c.fillStyle = '#5a5a60'; c.fillRect(w * 0.42, -h * 0.82, w * 0.1, h * 0.64) }
  else if (k === 'sleeping') { box('#c83a3a', 11); c.strokeStyle = '#2a2a2e'; c.lineWidth = 3 * s; c.beginPath(); c.moveTo(-w / 4, -h); c.lineTo(-w / 4, 0); c.moveTo(w / 4, -h); c.lineTo(w / 4, 0); c.stroke() }
  else if (k === 'sake') { c.fillStyle = '#2a6a3a'; rrect(c, -w / 2, -h, w * 0.7, h, 6 * s); c.fill(); c.stroke(); c.fillRect(w * 0.2, -h * 0.68, w * 0.3, h * 0.36); c.strokeRect(w * 0.2, -h * 0.68, w * 0.3, h * 0.36); c.fillStyle = '#f0e8d0'; c.fillRect(-w * 0.3, -h + 5 * s, w * 0.3, h - 10 * s); c.fillStyle = INK; c.font = `900 ${Math.round(10 * s)}px serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(S3('酒', 'SAKE', '술'), -w * 0.15, -h / 2) }
  else if (k === 'suika') { c.fillStyle = '#3a8a3a'; c.beginPath(); c.ellipse(0, -h / 2, w / 2, h / 2, 0, 0, 7); c.fill(); c.stroke(); c.strokeStyle = '#1a4a1a'; c.lineWidth = 2.5 * s; for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(i * w / 5, -h + 2 * s); c.quadraticCurveTo(i * w / 5 + 4 * s, -h / 2, i * w / 5, -2 * s); c.stroke() } }
  else if (k === 'bonsai') { c.fillStyle = '#4a5a8a'; c.fillRect(-w / 2, -h * 0.3, w, h * 0.3); c.strokeRect(-w / 2, -h * 0.3, w, h * 0.3); c.strokeStyle = '#5a3a2a'; c.lineWidth = 3 * s; c.beginPath(); c.moveTo(0, -h * 0.3); c.quadraticCurveTo(-8 * s, -h * 0.6, 4 * s, -h * 0.8); c.stroke(); c.fillStyle = '#3a7a3a'; c.strokeStyle = INK; c.lineWidth = 1.6 * s; for (const [px, py, r] of [[-10, -0.75, 9], [8, -0.85, 10], [0, -1, 8]]) { c.beginPath(); c.arc(px * s, py * h, r * s, 0, 7); c.fill(); c.stroke() } }
  else if (k === 'maneki') { c.fillStyle = '#fafaf6'; c.beginPath(); c.ellipse(0, -h * 0.35, w / 2, h * 0.35, 0, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.arc(0, -h * 0.78, w * 0.4, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.moveTo(-w * 0.35, -h * 0.95); c.lineTo(-w * 0.25, -h * 1.12); c.lineTo(-w * 0.1, -h * 1.0); c.moveTo(w * 0.35, -h * 0.95); c.lineTo(w * 0.25, -h * 1.12); c.lineTo(w * 0.1, -h * 1.0); c.fill(); c.stroke(); c.fillStyle = '#d83a2a'; c.fillRect(-w * 0.3, -h * 0.6, w * 0.6, 4 * s); c.fillStyle = '#e8c040'; c.beginPath(); c.arc(0, -h * 0.5, 4 * s, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#fafaf6'; c.beginPath(); c.ellipse(w * 0.42, -h * 0.85 + Math.sin(G.t * 6) * 3 * s, 5 * s, 8 * s, 0, 0, 7); c.fill(); c.stroke() }
  else if (k === 'box') { box('#c89a5a', 2); c.fillStyle = '#e8d8a8'; c.fillRect(-w / 2, -h * 0.58, w, 6 * s); c.fillStyle = INK; c.font = `700 ${Math.round(8 * s)}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(S3('天地無用', 'THIS SIDE UP', '거꾸로 금지'), 0, -h * 0.25) }
  else if (k === 'pack') { box('#4a6a8a', 10); c.fillStyle = '#3a5a7a'; rrect(c, -w * 0.35, -h * 0.55, w * 0.7, h * 0.4, 5 * s); c.fill(); c.stroke(); c.fillStyle = '#d83a2a'; c.fillRect(-4 * s, -h, 8 * s, 6 * s) }
  c.restore()
}
// 歩荷（右向き）。x,y は足元
function drawPorter(c) {
  const X = sx(G.x), Y = sy(groundY(G.x))
  const sl = slopeAt(G.x)
  const walk = G.phase === 'play' ? G.stepPh * Math.PI * 2 : 0
  const s = S
  c.save(); c.translate(X, Y)
  c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = INK
  if (G.phase === 'collapse' && G.t - G.endT > 0.3) {
    // しりもち
    c.fillStyle = '#5a6a4a'; c.beginPath(); c.ellipse(0, -14 * s, 18 * s, 12 * s, 0, 0, 7); c.fill(); c.lineWidth = 2; c.stroke()
    c.fillStyle = '#f0d0b0'; c.beginPath(); c.arc(10 * s, -36 * s, 10 * s, 0, 7); c.fill(); c.stroke()
    c.fillStyle = INK; c.beginPath(); c.arc(7 * s, -37 * s, 1.6 * s, 0, 7); c.arc(14 * s, -37 * s, 1.6 * s, 0, 7); c.fill(); c.beginPath(); c.ellipse(11 * s, -30 * s, 2.5 * s, 3 * s, 0, 0, 7); c.fill()
    c.strokeStyle = '#3a3a30'; c.lineWidth = 6 * s; c.beginPath(); c.moveTo(4 * s, -8 * s); c.lineTo(22 * s, -2 * s); c.moveTo(-4 * s, -8 * s); c.lineTo(16 * s, 4 * s); c.stroke()
    c.restore(); return
  }
  // 脚（坂に合わせる）
  c.strokeStyle = '#3a3a30'; c.lineWidth = 7 * s
  const leg = (ph) => { const a = Math.sin(ph) * 0.5; c.beginPath(); c.moveTo(0, -34 * s); c.lineTo(Math.sin(a) * 16 * s, -17 * s - Math.max(0, Math.cos(ph)) * 3 * s); c.lineTo(Math.sin(a) * 20 * s + 3 * s, sl * -Math.sin(a) * 20 * s); c.stroke() }
  leg(walk); leg(walk + Math.PI)
  c.fillStyle = '#2a2a24';
  // 体（腰から傾く）
  c.translate(0, -34 * s); c.rotate(G.phi * 0.7)
  // 背負子の木の枠
  c.strokeStyle = '#8a5a30'; c.lineWidth = 4 * s
  c.beginPath(); c.moveTo(-12 * s, 4 * s); c.lineTo(-14 * s, -30 * s); c.moveTo(-12 * s, -4 * s); c.lineTo(-62 * s, -4 * s); c.moveTo(-60 * s, -4 * s); c.lineTo(-60 * s, -14 * s); c.stroke()
  c.strokeStyle = INK; c.lineWidth = Math.max(1.5, 2.2 * s)
  // 胴
  c.fillStyle = '#5a7a4a'; c.beginPath(); c.moveTo(-11 * s, 2 * s); c.lineTo(-12 * s, -34 * s); c.quadraticCurveTo(0, -40 * s, 11 * s, -32 * s); c.lineTo(10 * s, 2 * s); c.closePath(); c.fill(); c.stroke()
  // 肩ひも
  c.strokeStyle = '#6a4a2a'; c.lineWidth = 3 * s; c.beginPath(); c.moveTo(-8 * s, -34 * s); c.quadraticCurveTo(6 * s, -24 * s, 2 * s, -8 * s); c.stroke()
  // 腕（ひもを握る）
  c.strokeStyle = INK; c.lineWidth = Math.max(1.5, 2.2 * s); c.beginPath(); c.moveTo(6 * s, -30 * s); c.lineTo(10 * s, -16 * s); c.lineTo(4 * s, -12 * s); c.stroke()
  // 頭とタオル
  const tilt = clamp(G.th - G.phi, -0.6, 0.6)
  c.fillStyle = '#f0d0b0'; c.beginPath(); c.arc(3 * s, -48 * s, 10 * s, 0, 7); c.fill(); c.stroke()
  c.fillStyle = '#f4f4f0'; c.fillRect(-7 * s, -56 * s, 20 * s, 5 * s); c.strokeRect(-7 * s, -56 * s, 20 * s, 5 * s)
  c.beginPath(); c.moveTo(-7 * s, -54 * s); c.lineTo(-13 * s, -50 * s + Math.sin(G.t * 8) * 2 * s); c.lineTo(-10 * s, -49 * s); c.closePath(); c.fill(); c.stroke()
  c.fillStyle = INK; c.beginPath(); c.arc(1 * s, -60 * s, 9 * s, Math.PI * 1.1, Math.PI * 1.95); c.fill()
  // 顔（傾きで目がきょろきょろ・こわばる）
  const panic = Math.abs(G.th) > tipAt(G.stack.length) * 0.6
  c.beginPath(); c.arc(8 * s + tilt * 3 * s, -48 * s, 1.6 * s, 0, 7); c.fill()
  if (panic) { c.beginPath(); c.ellipse(9 * s, -42 * s, 2 * s, 2.8 * s, 0, 0, 7); c.fill(); for (let i = 0; i < 2; i++) { c.fillStyle = '#8ad0ff'; c.beginPath(); c.ellipse(-4 * s, (-50 + i * 6) * s, 1.8 * s, 3 * s, 0, 0, 7); c.fill(); c.fillStyle = INK } }
  else { c.beginPath(); c.moveTo(6 * s, -42 * s); c.lineTo(11 * s, -42 * s); c.stroke() }
  c.restore()
  // 荷物（世界の座標で積む）
  const pts = stackPoints()
  G.stack.forEach((it, i) => {
    const p = pts[i], age = G.t - it.land
    const sq = age < 0.25 ? 1 - Math.sin(age / 0.25 * Math.PI) * 0.15 : 1
    c.save(); c.translate(sx(p.x), sy(p.y)); c.scale(2 - sq, sq); drawItem(c, it.k, 0, 0, p.a, S); c.restore()
  })
  // サル
  const mk = G.monkey
  if (mk) {
    let mx, my
    if (mk.st === 'wait') { mx = sx(mk.x); my = sy(groundY(mk.x) + 150) }
    else if (mk.st === 'on') { const tp = pts[pts.length - 1]; mx = sx(tp.x); my = sy(tp.y) }
    else { const k = G.t - mk.t; mx = sx(G.x + 40 + k * 160); my = sy(groundY(G.x) + 160 + k * 80 - k * k * 260) }
    monkey(c, mx, my, S, mk.st === 'on' ? Math.sin(G.t * 10) * 0.2 : 0)
    if (mk.st === 'wait') { c.strokeStyle = '#5a3a2a'; c.lineWidth = 4 * S; c.beginPath(); c.moveTo(mx - 40 * S, my + 2 * S); c.lineTo(mx + 40 * S, my + 6 * S); c.stroke() }
  }
  // 傾きの線（揺れてる印）
  const tp0 = tipAt(G.stack.length), warn = clamp((Math.abs(G.th) - tp0 * 0.5) / (tp0 * 0.4), 0, 1)
  if (warn > 0 && G.stack.length) { const tp = pts[pts.length - 1], tx = sx(tp.x), ty = sy(tp.y) - 10 * S; c.strokeStyle = '#d83a2a'; c.lineWidth = 3; c.globalAlpha = warn; for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(tx + sd * (34 + i * 2) * S, ty + (i - 1) * 9 * S - 4); c.lineTo(tx + sd * (42 + i * 2) * S, ty + (i - 1) * 9 * S + 4); c.stroke() } c.globalAlpha = 1 }
}
function monkey(c, x, y, s, a) {
  c.save(); c.translate(x, y); c.rotate(a); c.strokeStyle = INK; c.lineWidth = 2
  c.fillStyle = '#8a6a4a'; c.beginPath(); c.ellipse(0, -14 * s, 12 * s, 14 * s, 0, 0, 7); c.fill(); c.stroke()
  c.beginPath(); c.arc(4 * s, -32 * s, 10 * s, 0, 7); c.fill(); c.stroke()
  c.fillStyle = '#e8a8a0'; c.beginPath(); c.ellipse(7 * s, -31 * s, 6 * s, 6 * s, 0, 0, 7); c.fill()
  c.fillStyle = INK; c.beginPath(); c.arc(5 * s, -33 * s, 1.4 * s, 0, 7); c.arc(10 * s, -33 * s, 1.4 * s, 0, 7); c.fill()
  c.strokeStyle = '#8a6a4a'; c.lineWidth = 3 * s; c.beginPath(); c.moveTo(-10 * s, -8 * s); c.quadraticCurveTo(-22 * s, -10 * s, -18 * s, -24 * s); c.stroke()
  c.restore()
}
function drawLoose(c) { for (const o of G.loose) { const X = sx(o.x), Y = sy(o.y); if (X < -80 || X > W + 80) continue; drawItem(c, o.k, X, Y + (o.ground ? IT[o.k].h * S * 0.0 : 0), o.rot, S) } }
function drawFx(c) { for (const f of G.fx) { c.globalAlpha = clamp((1 - f.t / f.life) * 1.5, 0, 1); c.fillStyle = f.col; c.fillRect(sx(f.x) - 3, sy(f.y) - 2, 7, 4) } c.globalAlpha = 1 }
function render() {
  if (G.scene !== 'play') return
  const c = cx
  c.setTransform(DPR, 0, 0, DPR, 0, 0)
  if (G.shake > 0) c.translate((hash(G.t * 60) - 0.5) * 8 * G.shake, (hash(G.t * 61) - 0.5) * 6 * G.shake)
  drawSky(c); drawTrees(c); drawGround(c); drawNPC(c); drawLoose(c); drawPorter(c); drawFx(c)
  hud()
}
let lastHud = ''
function hud() {
  const a = altAt(G.x), s = `${a}|${G.stack.length}|${G.misses}`
  if (s !== lastHud) { lastHud = s; $('#hN').textContent = a.toLocaleString(); $('#hC').textContent = T().items(G.stack.length) }
  if (G.bubNext && G.t >= G.bubNext.at) { say(G.bubNext.text, 'npc', 1.5); G.bubNext = null }
  const b = $('#bub')
  if (G.bub) { if (b.textContent !== G.bub.text) b.textContent = G.bub.text; b.style.left = clamp(sx(G.x) + 70, 80, W - 80) + 'px'; b.style.top = clamp(sy(stackTop().y) - 20, 130, H - 60) + 'px'; b.classList.add('on') } else b.classList.remove('on')
}
function drawMisses() { $('#hX').innerHTML = Array.from({ length: D.MISSES }, (_, i) => `<i class="${i < G.misses ? 'on' : ''}"></i>`).join('') }

// ---- 時計（固定60Hz） ----
let lastT = performance.now(), acc = 0
function frame() {
  requestAnimationFrame(frame)
  const now = performance.now()
  let d = (now - lastT) / 1000; lastT = now
  if (G.paused) return
  if (d > 0.25) d = 0.25
  acc += d
  while (acc >= 1 / 60) { update(1 / 60); acc -= 1 / 60; G.steps = (G.steps || 0) + 1 }
  if (G.scene === 'play') render()
  else if (G.scene === 'title') drawTitleArt()
}

// ---- タイトル ----
const ta = $('#tArt'), tc = ta.getContext('2d')
function sizeTitleArt() { const r = ta.getBoundingClientRect(); if (!r.width) return; ta.width = Math.round(r.width * DPR); ta.height = Math.round(r.height * DPR); ta._w = r.width; ta._h = r.height }
let tt = 0
function drawTitleArt() {
  tt += 1 / 60
  if (!ta._w) sizeTitleArt()
  const w = ta._w, h = ta._h; if (!w || !h) return
  const c = tc; c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, w, h)
  const s = Math.min(w / 300, h / 420) * 1.3
  const gx = w * 0.42, gy = h - 10
  // 坂
  c.fillStyle = '#7a5a3a'; c.beginPath(); c.moveTo(0, gy - 30); c.lineTo(w, gy + 4); c.lineTo(w, h); c.lineTo(0, h); c.closePath(); c.fill()
  c.strokeStyle = '#5a8a3a'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, gy - 30); c.lineTo(w, gy + 4); c.stroke()
  // 高く積んだ荷物（ゆらゆら）
  const sw = Math.sin(tt * 1.4) * 0.05
  const footY = gy - 30 + (gx / w) * 34
  const list = ['kotatsu', 'nabe', 'futon', 'guitar', 'sleeping', 'suika', 'maneki']
  let bx = gx - 44 * s, by = footY - 38 * s
  list.forEach((k, i) => { const a = sw * (0.3 + i / list.length); drawItem(c, k, bx, by, a, s); bx += Math.sin(a) * IT[k].h * s; by -= Math.cos(a) * IT[k].h * s })
  // 歩荷の体
  c.save(); c.translate(gx, footY); c.strokeStyle = '#3a3a30'; c.lineWidth = 7 * s; c.lineCap = 'round'
  c.beginPath(); c.moveTo(0, -34 * s); c.lineTo(8 * s, -16 * s); c.lineTo(12 * s, 2 * s); c.moveTo(0, -34 * s); c.lineTo(-6 * s, -16 * s); c.lineTo(-4 * s, 0); c.stroke()
  c.translate(0, -34 * s); c.rotate(-0.12 - sw)
  c.strokeStyle = '#8a5a30'; c.lineWidth = 4 * s; c.beginPath(); c.moveTo(-14 * s, 8 * s); c.lineTo(-18 * s, -36 * s); c.stroke()
  c.strokeStyle = INK; c.lineWidth = 2.2 * s; c.fillStyle = '#5a7a4a'; c.beginPath(); c.moveTo(-11 * s, 2 * s); c.lineTo(-12 * s, -34 * s); c.quadraticCurveTo(0, -40 * s, 11 * s, -32 * s); c.lineTo(10 * s, 2 * s); c.closePath(); c.fill(); c.stroke()
  c.fillStyle = '#f0d0b0'; c.beginPath(); c.arc(3 * s, -48 * s, 10 * s, 0, 7); c.fill(); c.stroke()
  c.fillStyle = '#f4f4f0'; c.fillRect(-7 * s, -56 * s, 20 * s, 5 * s); c.strokeRect(-7 * s, -56 * s, 20 * s, 5 * s)
  c.fillStyle = INK; c.beginPath(); c.arc(8 * s, -48 * s, 1.6 * s, 0, 7); c.fill(); c.beginPath(); c.ellipse(9 * s, -42 * s, 2 * s, 2.8 * s, 0, 0, 7); c.fill()
  c.restore()
}

// ---- 画面の出し分け ----
function show(id) { for (const v of ['#vTitle', '#vPlay', '#vEnd']) $(v).hidden = v !== id }
function applyLang() {
  const t = T()
  document.documentElement.lang = lang
  $('#tH1').textContent = t.title[0]; $('#tH2').textContent = t.title[1]
  $('#tSub').textContent = t.sub; $('#bStart').textContent = t.start; $('#bHow').setAttribute('aria-label', t.how); langButton()
  if (lang === 'ko' && document.fonts && document.fonts.load) ['700 20px "Nanum Myeongjo"', '700 20px "Gothic A1"'].forEach(f => document.fonts.load(f, '가').catch(() => {}))
  $('#loadTxt').textContent = t.loading; $('#bAgain').textContent = t.again; $('#bPost').setAttribute('aria-label', t.post)
  $('#howH').textContent = t.howH; $('#howBody').innerHTML = t.howList.map(s => `<li>${s}</li>`).join(''); $('#howClose').textContent = t.close
  $('#howCred').textContent = lang === 'ko' ? '소리: Kenney / rubberduck / Almitory / IgnasD / ezwa / crueltyinc / fvcalderan (CC0·퍼블릭 도메인)' : lang === 'ja' ? '音: Kenney / rubberduck / Almitory / IgnasD / ezwa / crueltyinc / fvcalderan（CC0・パブリックドメイン）' : 'Sound: Kenney / rubberduck / Almitory / IgnasD / ezwa / crueltyinc / fvcalderan (CC0 / public domain)'
  $('#hL0').textContent = t.alt
  const fine = matchMedia('(hover:hover) and (pointer:fine)').matches
  $('#tutT').textContent = fine ? t.tutM : t.tutT
  let bn = 0, bm = 0; try { bn = +localStorage.getItem('bk_bestN') || 0; bm = +localStorage.getItem('bk_bestM') || 0 } catch (e) {}
  $('#tBest').textContent = bn || bm ? t.best(bn, bm) : ''
  lastHud = ''
  if (G.scene === 'end') drawRes()
}
function setMuteIcons() { for (const s of ['#bMute', '#bMute2']) { const el = $(s); el.querySelector('.wave').style.display = muted ? 'none' : ''; el.querySelector('.x').style.display = muted ? '' : 'none' } }
function toggleMute() { muted = !muted; Snd.setMute(muted); try { localStorage.setItem('bk_mute', muted ? '1' : '0') } catch (e) {} setMuteIcons() }
on('#bMute', () => { Snd.init(); toggleMute() }); on('#bMute2', () => { Snd.init(); toggleMute() })
bindLangMenu(l => { lang = l; try { localStorage.setItem('bk_lang', lang) } catch (e) {} applyLang() })
on('#bHow', () => { sfx('click', { vol: 0.5 }); $('#how').hidden = false })
on('#howClose', () => { $('#how').hidden = true })
$('#how').addEventListener('click', e => { if (e.target.id === 'how') $('#how').hidden = true })
on('#bStart', () => { Snd.init(); sfx('click', { vol: 0.6 }); startGame() })
on('#bAgain', () => { Snd.init(); sfx('click', { vol: 0.6 }); startGame() })
document.addEventListener('pointerdown', () => { if (G.scene === 'title' && !loopsOn.birds && $('#loading').style.display === 'none') { Snd.init(); loop('birds', 0.25) } }, true)
function hideTut() { const el = $('#tut'); if (!el.hidden && G.scene === 'play') { el.style.opacity = '0'; setTimeout(() => { el.hidden = true }, 400) } }
function startGame() {
  G.scene = 'play'; show('#vPlay'); resize(); reset(); S = s0()
  ptr = null; keyDir = 0
  $('#tut').hidden = false; $('#tut').style.opacity = '1'
  drawMisses(); lastHud = ''; $('#pop').className = ''; G.bub = null; G.bubNext = null
  allLoopsOff(); loop('bgm', 0.2); loop('birds', 0.22); loop('wind', 0.16)
  window.TM && TM.start()
}

// ---- 結果（お届け明細の伝票） ----
function rankOf(r) { const L = r.goal ? D.RANKS_OK : D.RANKS_FAIL, v = r.goal ? r.ok : r.down; let x = L[0]; for (const k of L) if (v >= k.min) x = k; return x }
function voiceOf(r) {
  // 持ち主の一言: 崩れた時は最後に落ちた物、着いた時は落とした物があればそれ、なければ一番重い物
  let k
  if (!r.goal) k = r.lost[r.lost.length - 1] || 'kotatsu'
  else if (r.lostSolo.length) k = r.lostSolo[0]
  else k = r.ok >= 9 ? 'kotatsu' : r.okList.includes('sake') ? 'sake' : r.okList[0] || 'nabe'
  const it = IT[k], good = r.goal && !r.lostSolo.includes(k)
  return { k, who: it.who[lang], line: (good ? it.ok : it.ng)[lang] }
}
function drawCard(c, Wc, Hc) {
  const t = T(), r = G.result || { goal: false, ok: 0, okList: [], lost: [], lostSolo: [], down: 0, alt: D.TOP_M }
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.fillStyle = '#e8e0cc'; c.fillRect(0, 0, Wc, Hc)
  // 伝票（複写の紙）
  c.save(); c.translate(Wc / 2, Hc / 2); c.rotate(-0.012); c.translate(-Wc / 2, -Hc / 2)
  c.fillStyle = '#fffdf6'; c.fillRect(60, 50, Wc - 120, Hc - 100)
  c.strokeStyle = '#c8503a'; c.lineWidth = 4; c.strokeRect(60, 50, Wc - 120, Hc - 100)
  const F = (wt, px, f = '"Kaisei Decol"') => `${wt} ${px}px ${f},"Nanum Myeongjo","Hiragino Mincho ProN","AppleMyungjo",serif`
  c.fillStyle = '#c8503a'; c.font = F(700, 54); c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillText(t.slip.title, 100, 140)
  c.font = F(700, 28); c.fillText(S3(`${t.slip.from} ${D.TOP_M}m から ${t.slip.to} ${D.BOT_M}m まで`, `${t.slip.from} ${D.TOP_M}m to ${t.slip.to} ${D.BOT_M}m`, `${t.slip.from} ${D.TOP_M}m에서 ${t.slip.to} ${D.BOT_M}m까지`), 100, 190)
  c.strokeStyle = '#c8503a'; c.lineWidth = 2; c.beginPath(); c.moveTo(100, 210); c.lineTo(Wc - 100, 210); c.stroke()
  // 品目
  const all = r.okList.map(k => [k, 1]).concat(r.lost.map(k => [k, 0]))
  const rowH = Math.min(62, 560 / Math.max(1, all.length))
  all.forEach(([k, ok], i) => {
    const y = 250 + i * rowH
    drawItem(c, k, 150, y + rowH * 0.42, 0, Math.min(0.9, rowH / 50))
    c.fillStyle = '#2a2420'; c.font = F(700, Math.min(34, rowH * 0.6)); c.textAlign = 'left'; c.fillText(IT[k][lang], 220, y + rowH * 0.32)
    c.font = F(500, Math.min(24, rowH * 0.42)); c.fillStyle = '#6a6058'; c.fillText(IT[k].who[lang], 500, y + rowH * 0.32)
    c.font = F(700, Math.min(28, rowH * 0.5)); c.textAlign = 'right'; c.fillStyle = ok ? '#2a6a3a' : '#c8503a'; c.fillText(ok ? t.slip.ok : t.slip.ng, Wc - 110, y + rowH * 0.32)
    if (!ok) { c.strokeStyle = 'rgba(200,80,58,.7)'; c.lineWidth = 3; c.beginPath(); c.moveTo(210, y + rowH * 0.2); c.lineTo(Wc - 240, y + rowH * 0.2); c.stroke() }
    c.strokeStyle = 'rgba(200,80,58,.25)'; c.lineWidth = 1; c.beginPath(); c.moveTo(100, y + rowH * 0.62); c.lineTo(Wc - 100, y + rowH * 0.62); c.stroke()
  })
  // 大きい数字
  const yb = Hc - 380
  c.textAlign = 'left'; c.fillStyle = '#2a2420'; c.font = F(900, 96)
  c.fillText(r.goal ? t.resN(r.ok) : t.resM(r.down), 100, yb + 40)
  c.font = F(700, 42); c.fillStyle = '#c8503a'; c.fillText(rankOf(r)[lang], 104, yb + 104)
  // 持ち主の一言
  const v = voiceOf(r)
  c.font = F(700, 36); c.fillStyle = '#2a2420'
  const ls = wrap(c, lang === 'ko' ? `“${v.line}”` : `「${v.line}」`, Wc - 420)
  ls.slice(0, 2).forEach((l, i) => c.fillText(l, 100, yb + 180 + i * 48))
  c.font = F(500, 26); c.fillStyle = '#6a6058'; c.fillText(S3(`${v.who}より`, `from ${v.who}`, `${v.who}로부터`), 110, yb + 180 + Math.min(2, ls.length) * 48 + 6)
  // はんこ
  c.save(); c.translate(Wc - 230, yb + 70); c.rotate(-0.25)
  c.strokeStyle = r.goal ? '#c8503a' : '#8a2a2a'; c.lineWidth = 8; c.beginPath(); c.arc(0, 0, 92, 0, 7); c.stroke(); c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 78, 0, 7); c.stroke()
  c.fillStyle = r.goal ? '#c8503a' : '#8a2a2a'; c.font = F(900, S3(60, 38, 56)); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(r.goal ? t.slip.done : t.slip.fail, 0, 4)
  c.restore()
  c.textAlign = 'right'; c.textBaseline = 'alphabetic'; c.font = F(700, 26, '"Zen Maru Gothic"'); c.fillStyle = '#8a8070'; c.fillText('tom3games.com', Wc - 100, Hc - 80)
  c.restore()
}
function wrap(c, s, maxW) { const out = []; let cur = ''; for (const ch of (lang === 'ja' ? [...s] : s.replace(/ /g, ' \u0000').replace(/\u0000$/, '').split('\u0000'))) { if (c.measureText(cur + ch).width > maxW && cur) { out.push(cur.trim()); cur = ch } else cur += ch } if (cur) out.push(cur.trim()); return out }
function rrect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath() }
function fitRes() { const box = $('#resBox').getBoundingClientRect(), el = $('#res'); const w = Math.min(box.width, box.height * 0.8); el.style.width = w + 'px'; el.style.height = (w * 1.25) + 'px' }
function drawRes() { const el = $('#res'); drawCard(el.getContext('2d'), el.width, el.height); fitRes() }
function showEnd() {
  G.scene = 'end'; show('#vEnd')
  allLoopsOff(); loop('birds', 0.15)
  const lostSolo = G.goal ? G.lost.slice() : []
  const r = { goal: G.goal, ok: G.goal ? G.delivered.length : 0, okList: G.goal ? G.delivered.slice() : [], lost: G.lost.slice(), lostSolo, down: Math.max(0, Math.round(D.TOP_M - altAt(G.x))), alt: altAt(G.x), misses: G.misses, hits: G.hits, t: +G.t.toFixed(1), maxTh: +G.maxTh.toFixed(2) }
  if (G.goal) r.down = D.TOP_M - D.BOT_M
  r.rank = rankOf(r)[lang]; r.voice = voiceOf(r)
  let bn = 0, bm = 0; try { bn = +localStorage.getItem('bk_bestN') || 0; bm = +localStorage.getItem('bk_bestM') || 0 } catch (e) {}
  r.newBest = r.goal ? r.ok > bn : (!bn && r.down > bm)
  try { if (r.goal && r.ok > bn) localStorage.setItem('bk_bestN', String(r.ok)); if (r.down > bm) localStorage.setItem('bk_bestM', String(r.down)) } catch (e) {}
  G.result = r
  sfx(r.goal ? 'jrare' : 'jmeh', { vol: 0.5, delay: 0.3 })
  drawRes(); const el = $('#res'); el.classList.remove('in'); void el.offsetWidth; el.classList.add('in')
  window.TM && TM.end(r.goal ? r.ok : 0, r.goal)
  applyLang()
}
on('#bPost', () => {
  window.TM && TM.share('x')
  const r = G.result || { goal: false, ok: 0, alt: D.TOP_M, rank: '' }
  const u = 'https://x.com/intent/post?text=' + encodeURIComponent(T().postText(r)) + '&url=' + encodeURIComponent('https://tom3games.com/play/bokka-downhill/')
  window.open(u, '_blank', 'noopener')
})

// ---- 読み込み ----
async function boot() {
  applyLang(); setMuteIcons(); resize(); drawMisses()
  const list = ['snd/step1.mp3', 'snd/wood1.mp3', 'snd/thud1.mp3', 'snd/cloth1.mp3', 'snd/grunt1.mp3', 'snd/click.mp3']
  let done = 0; const total = list.length + 1, bar = $('#loadBar i')
  const tick = () => { done++; bar.style.width = Math.round(done / total * 100) + '%' }
  const font = (document.fonts ? Promise.all([document.fonts.load('700 20px "Kaisei Decol"', '山小屋バイト全部背負って下山標高お届け明細'), document.fonts.load('700 20px "Zen Maru Gothic"', 'あ')]) : Promise.resolve()).catch(() => {}).then(tick)
  const snds = list.map(u => fetch(u).then(r => r.arrayBuffer()).catch(() => {}).then(tick))
  await Promise.race([Promise.all([font, ...snds]), new Promise(r => setTimeout(r, 12000))])
  const l = $('#loading'); l.style.opacity = '0'; setTimeout(() => { l.style.display = 'none' }, 380)
  sizeTitleArt()
  window.__bkReady = true
}
requestAnimationFrame(frame)
boot()

// ---- 人の速さで遊ぶ bot（sim と ?demo=1） ----
// react: 揺れに気づくまでの秒 / kp,kd: 揺れに合わせて戻す強さ / look: 先の坂・段・風に備える（秒）/ spd: 指の速さ（rad/秒）/ noise: ずれ
function makeBot(cfg, rnd = Math.random) {
  const hist = []
  let noise = 0, nT = 0
  return function step(dt) {
    if (G.phase !== 'play') return
    hist.push({ th: G.th, om: G.om, t: G.t })
    while (hist.length > 2 && hist[1].t <= G.t - cfg.react) hist.shift()
    const h = hist[0]
    if (cfg.idle) return
    if (G.t >= nT) { nT = G.t + 0.4; noise = (rnd() - 0.5) * 2 * cfg.noise }
    const ax = G.x + TUNE.walk * (cfg.look || 0)
    const sl = cfg.look ? slopeAt(ax) : slopeAt(G.x)
    let want = TUNE.slope * sl * loadF() / TUNE.k   // 下り坂の分だけ後ろへ
    want += -cfg.kp * h.th - cfg.kd * h.om + noise
    if (cfg.jerk) want *= 2.2
    want = clamp(want, -TUNE.lean, TUNE.lean)
    const d = want - G.phiT, mx = cfg.spd * dt
    G.phiT = clamp(G.phiT + clamp(d, -mx, mx), -TUNE.lean, TUNE.lean)
  }
}
if (/[?&]demo=1/.test(location.search)) {
  muted = true; Snd.setMute(true); setMuteIcons()
  const go = () => {
    if (!window.__bkReady) return setTimeout(go, 200)
    $('#bStart').click()
    const bot = makeBot({ react: 0.35, kp: 1.6, kd: 0.6, look: 0.5, spd: 3, noise: 0.04 })
    let fx = innerWidth / 2
    const r0 = cv.getBoundingClientRect()
    cv.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: fx, clientY: r0.top + r0.height * 0.8, pointerId: 9, pointerType: 'touch' }))
    const tick = () => {
      if (G.scene !== 'play') return
      const before = G.phiT; bot(1 / 30); const want = G.phiT; G.phiT = before
      fx += (want - before) * Math.max(200, W * 0.5)
      cv.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: fx, clientY: r0.top + r0.height * 0.8, pointerId: 9, pointerType: 'touch' }))
      setTimeout(tick, 33)
    }
    tick()
  }
  go()
}

// ---- 検証用の窓口 ----
window.bk = {
  G, D, TUNE, tipAt, start: startGame, result: () => G.result, rankOf, makeBot, SEG: () => SEG, NPC: () => NPC, altAt, groundY,
  state: () => ({ scene: G.scene, phase: G.phase, t: +G.t.toFixed(2), x: +G.x.toFixed(1), alt: altAt(G.x), n: G.stack.length, misses: G.misses, th: +G.th.toFixed(3), phi: +G.phi.toFixed(3), phiT: +G.phiT.toFixed(3), lost: G.lost.length, goal: G.goal, seg: SEG[G.si] && SEG[G.si].kind }),
  porterXY: () => { const r = cv.getBoundingClientRect(); return { x: r.left + sx(G.x), y: r.top + sy(groundY(G.x) + 40) } },
  dbg: {
    pause(b = true) { G.paused = b; lastT = performance.now(); acc = 0 },
    step(n = 1) { for (let i = 0; i < n; i++) update(1 / 60); render() },
    tick(n = 1) { for (let i = 0; i < n; i++) update(1 / 60) },
    seed(s) { seedBase = (s % 2147483646) + 1 },
    add(k) { addItem(k) },
    finish() { G.misses = D.MISSES - 1; G.th = tipAt(G.stack.length) + 0.05; this.tick(1); this.tick(200) },
    goal() { const g = SEG.find(s => s.kind === 'goal'); G.x = g.x0 + 100; G.camX = G.x; G.camY = groundY(G.x) + 120; this.tick(120) },
    jump(kind) { const s = SEG.find(q => q.kind === kind && q.x0 > G.x); if (s) { G.x = s.x0 - 40; G.camX = G.x + 60; G.camY = groundY(G.x) + 120 } return !!s },
    render, drawRes, setS(v) { S = v },
  },
}
})()
