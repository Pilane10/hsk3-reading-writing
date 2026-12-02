"use strict";
/* ============ basics ============ */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const LET = "ABCDEF";
const app = $("#app");
const TESTS = window.TESTS || [], GL = window.GLOSS || {}, VOCAB = window.VOCAB || [], WCHARS = window.WCHARS || [], STROKES = window.STROKES || {};
const store = {
  get(k, d) { try { const v = localStorage.getItem("hsk3:" + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem("hsk3:" + k, JSON.stringify(v)); } catch (e) {} }
};
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const fmt = s => { s = Math.max(0, Math.round(s)); return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); };
const PART = {
  R1: { zh: "阅读 第一部分", en: "Reading Part 1 · Sentence matching", nums: "31–40", color: "var(--r1)", hint: "Match each sentence to the most suitable reply or follow-up (A–F). Each letter is used once; one option is extra." },
  R2: { zh: "阅读 第二部分", en: "Reading Part 2 · Choose the word", nums: "41–50", color: "var(--r2)", hint: "Choose the word that fits each blank. Each word is used once; one word is extra." },
  R3: { zh: "阅读 第三部分", en: "Reading Part 3 · Reading comprehension", nums: "51–60", color: "var(--r3)", hint: "Read each text and choose the correct answer to the ★ question. Questions 57–60 have two questions per passage." },
  W1: { zh: "书写 第一部分", en: "Writing Part 1 · Write the character", nums: "61–65", color: "var(--w1)", hint: "Write the Chinese character for the pinyin in brackets. Type it, or switch to handwriting to draw it stroke by stroke." },
  W2: { zh: "书写 第二部分", en: "Writing Part 2 · Picture + word → sentence", nums: "66–70", color: "var(--w2)", hint: "Look at the picture and write one complete sentence that uses the given word." }
};

/* ============ glossary / tap-to-translate / speech ============ */
const isHan = c => /[㐀-鿿]/.test(c);
function seg(t) {
  const cs = [...t], out = []; let i = 0;
  while (i < cs.length) {
    if (!isHan(cs[i])) { let s = ""; while (i < cs.length && !isHan(cs[i])) s += cs[i++]; out.push([s, 0]); continue; }
    let n = Math.min(6, cs.length - i);
    while (n > 1 && !GL[cs.slice(i, i + n).join("")]) n--;
    out.push([cs.slice(i, i + n).join(""), 1]); i += n;
  }
  return out;
}
const gz = t => seg(t).map(([s, h]) => h ? `<span class="w" data-w="${esc(s)}">${esc(s)}</span>` : esc(s).replace(/\n/g, "<br>")).join("");
const plainZh = t => esc(t).replace(/\n/g, "<br>");
const tip = $("#tip");
document.addEventListener("click", e => {
  const w = e.target.closest(".w");
  if (w) {
    const g = GL[w.dataset.w];
    tip.innerHTML = `<div class="zh" style="font-size:20px">${esc(w.dataset.w)} <span class="p">${esc(g ? g[0] : "")}</span> ${g && g[2] ? `<span class="l">HSK ${g[2]}</span>` : ""}</div><div>${esc(g ? g[1] : "(no entry)")}</div>`;
    tip.hidden = false;
    const r = w.getBoundingClientRect();
    const x = Math.min(window.scrollX + r.left, window.scrollX + document.documentElement.clientWidth - 290);
    tip.style.left = Math.max(8, x) + "px"; tip.style.top = (window.scrollY + r.bottom + 6) + "px";
    speak(w.dataset.w, 0.75);
    return;
  }
  if (!e.target.closest("#tip")) tip.hidden = true;
  const say = e.target.closest("[data-say]");
  if (say) speak(say.dataset.say);
});
let zhVoice = null;
function pickVoice() { if (!("speechSynthesis" in window)) return; const v = speechSynthesis.getVoices(); zhVoice = v.find(x => /zh[-_]CN/i.test(x.lang)) || v.find(x => /^zh/i.test(x.lang)) || null; }
if ("speechSynthesis" in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
function speak(t, rate) {
  if (!("speechSynthesis" in window)) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t.replace(/（\s*）/g, "什么")); u.lang = "zh-CN"; u.rate = rate || 0.85; if (zhVoice) u.voice = zhVoice; speechSynthesis.speak(u); } catch (e) {}
}
const sayBtn = t => ("speechSynthesis" in window) ? `<button class="btn sm ghost" data-say="${esc(t)}" title="Listen">🔊</button>` : "";

/* ============ test model ============ */
const MODELS = {};
function model(id) {
  if (MODELS[id]) return MODELS[id];
  const t = TESTS.find(x => x.id === id); const Q = {}; const r3n = []; let n = 31;
  t.r1.forEach((g, gi) => g.q.forEach((q, qi) => { Q[n] = { n, part: "R1", gi, text: q[0], en: q[1], ans: q[2], ex: q[3] }; n++; }));
  t.r2.forEach((g, gi) => g.q.forEach((q, qi) => { Q[n] = { n, part: "R2", gi, text: q[0], en: q[1], ans: q[2], ex: q[3] }; n++; }));
  t.r3.forEach((b, bi) => { r3n[bi] = []; b.q.forEach(q => { Q[n] = { n, part: "R3", bi, text: q[0], en: q[1], opts: q[2], ans: q[3], ex: q[4] }; r3n[bi].push(n); n++; }); });
  t.w1.forEach(w => { Q[n] = { n, part: "W1", text: w[0], en: w[1], ans: w[2], ex: w[3] }; n++; });
  t.w2.forEach(w => { Q[n] = { n, part: "W2", kw: w[0], py: w[1], ken: w[2], pic: w[3], desc: w[4], refs: w[5], tip: w[6] }; n++; });
  const pages = {
    R: [{ k: "R1", gi: 0 }, { k: "R1", gi: 1 }, { k: "R2", gi: 0 }, { k: "R2", gi: 1 }, { k: "R3", bis: [0, 1, 2] }, { k: "R3", bis: [3, 4, 5] }, { k: "R3", bis: [6] }, { k: "R3", bis: [7] }],
    W: [{ k: "W1", ns: [61, 62, 63, 64, 65] }, { k: "W2", ns: [66, 67, 68, 69, 70] }]
  };
  return (MODELS[id] = { id, t, Q, r3n, pages });
}
function unitNums(m, u) {
  if (u.k === "R1") return [0, 1, 2, 3, 4].map(i => 31 + u.gi * 5 + i);
  if (u.k === "R2") return [0, 1, 2, 3, 4].map(i => 41 + u.gi * 5 + i);
  if (u.k === "R3") return u.bis.flatMap(b => m.r3n[b]);
  return u.ns;
}
function correct(q, a) {
  if (a == null || a === "") return false;
  if (q.part === "W1") return (a.typed || "").trim() === q.ans || !!(a.hw && a.hw.done && a.hw.mist <= 3);
  if (q.part === "W2") return null;
  return a === q.ans;
}
function answered(q, a) {
  if (a == null || a === "") return false;
  if (q.part === "W1") return !!((a.typed || "").trim() || (a.hw && a.hw.done));
  if (q.part === "W2") return !!String(a).trim();
  return true;
}
function w2checks(q, s) {
  s = String(s || "").trim(); const han = (s.match(/[㐀-鿿]/g) || []).length;
  return [
    [`uses 「${q.kw}」`, s.includes(q.kw)],
    ["6+ characters", han >= 6],
    ["ends with 。！？", /[。！？!?]$/.test(s)],
    ["no pinyin / English", s.length > 0 && !/[A-Za-z]/.test(s)],
    ["more than just the word", han >= [...q.kw].length + 3]
  ];
}

/* ============ unit renderers (shared by exam, drill, review) ============ */
// ctx: {A: answers by n, show: bool, live: bool (exam: no glosses), flags, key}
function head(k, sub, first) {
  const p = PART[k];
  return `<div class="parthead"><span class="zh" style="color:${p.color}">${p.zh}</span><span class="muted">${esc(sub)}</span></div>${first ? `<div class="hint">${esc(p.hint)}</div>` : ""}`;
}
const flagBtn = (n, ctx) => ctx.flags ? `<button class="flag ${ctx.flags[n] ? "on" : ""}" data-act="flag" data-n="${n}">${ctx.flags[n] ? "★ flagged" : "☆ flag"}</button>` : "";
function feedback(ok, main, ex, en) {
  return `<div class="fb ${ok ? "ok" : "no"}"><b>${ok ? "✓ Correct" : "✗ Not quite"}</b> — ${main}${ex ? `<div style="margin-top:4px">💡 ${esc(ex)}</div>` : ""}${en ? `<div class="en">EN: ${esc(en)}</div>` : ""}</div>`;
}
const T = (ctx, s) => ctx.show ? gz(s) : plainZh(s);

function renderR1(m, gi, ctx, first) {
  const g = m.t.r1[gi], nums = unitNums(m, { k: "R1", gi });
  let h = head("R1", `第${nums[0]}–${nums[4]}题`, first);
  h += `<div class="optbox">` + g.o.map((o, i) => `<div class="o"><b>${LET[i]}</b><span>${T(ctx, o[0])}${ctx.show ? `<div class="tr">${esc(o[1])}</div>` : ""}</span></div>`).join("") + `</div>`;
  nums.forEach(n => {
    const q = m.Q[n], a = ctx.A[n];
    h += `<div class="q" id="q${n}">${flagBtn(n, ctx)}<span class="qn">${n}.</span><span class="hz">${T(ctx, q.text)}</span><div class="letters">` +
      LET.split("").map(l => { let c = a === l ? "on" : ""; if (ctx.show) c = l === q.ans ? "ok" : (a === l ? "no" : ""); return `<button class="${c}" data-act="pick" data-n="${n}" data-v="${l}" ${ctx.show ? 'aria-disabled="true"' : ""}>${l}</button>`; }).join("") + `</div>` +
      (a && !ctx.show ? `<div class="chosen">→ ${esc(g.o[LET.indexOf(a)][0])}</div>` : "") +
      (ctx.show ? feedback(a === q.ans, `answer <b>${q.ans}</b>：<span class="zh">${esc(g.o[LET.indexOf(q.ans)][0])}</span>${a && a !== q.ans ? ` (you chose ${a})` : (!a ? " (no answer)" : "")}`, q.ex, q.en) : "") + `</div>`;
  });
  return h;
}
function renderR2(m, gi, ctx, first) {
  const g = m.t.r2[gi], nums = unitNums(m, { k: "R2", gi });
  let h = head("R2", `第${nums[0]}–${nums[4]}题`, first);
  h += `<div class="optbox words ${ctx.live ? "sticky-opts" : ""}">` + g.o.map((o, i) => `<div class="o"><b>${LET[i]}</b><span>${ctx.show ? `<span class="w" data-w="${esc(o[0])}">${esc(o[0])}</span> <span class="dim small">${esc(o[1])}</span>` : esc(o[0])}</span></div>`).join("") + `</div>`;
  nums.forEach(n => {
    const q = m.Q[n], a = ctx.A[n], parts = q.text.split("（ ）");
    let fill = "&nbsp;&nbsp;&nbsp;", sty = "";
    if (a) fill = esc(g.o[LET.indexOf(a)][0]);
    if (ctx.show) { fill = esc(g.o[LET.indexOf(q.ans)][0]); sty = a === q.ans ? "color:var(--ok);border-color:var(--ok)" : "color:var(--bad);border-color:var(--bad)"; }
    const body = parts.map(p => T(ctx, p)).join(`<span class="blank" style="${sty}">${fill}</span>`);
    h += `<div class="q" id="q${n}">${flagBtn(n, ctx)}<span class="qn">${n}.</span><span class="hz">${body}</span><div class="letters">` +
      LET.split("").map(l => { let c = a === l ? "on" : ""; if (ctx.show) c = l === q.ans ? "ok" : (a === l ? "no" : ""); return `<button class="${c}" data-act="pick" data-n="${n}" data-v="${l}" ${ctx.show ? 'aria-disabled="true"' : ""}>${l}</button>`; }).join("") + `</div>` +
      (ctx.show ? feedback(a === q.ans, `answer <b>${q.ans}</b> <span class="zh">${esc(g.o[LET.indexOf(q.ans)][0])}</span> (${esc(g.o[LET.indexOf(q.ans)][1])}, ${esc(g.o[LET.indexOf(q.ans)][2])})${a && a !== q.ans ? ` — you chose ${a} ${esc(g.o[LET.indexOf(a)][0])}` : (!a ? " (no answer)" : "")}`, q.ex, q.en) : "") + `</div>`;
  });
  return h;
}
function renderR3(m, bis, ctx, first) {
  const nums = unitNums(m, { k: "R3", bis });
  let h = head("R3", nums.length > 1 ? `第${nums[0]}–${nums[nums.length - 1]}题` : `第${nums[0]}题`, first);
  bis.forEach(bi => {
    const b = m.t.r3[bi], ns = m.r3n[bi];
    h += `<div class="q">` + `<div class="passage"><span class="qn">${ns.length > 1 ? ns[0] + "–" + ns[ns.length - 1] : ns[0]}.</span>${T(ctx, b.t)} ${ctx.show ? sayBtn(b.t) : ""}</div>` + (ctx.show ? `<div class="tr">EN: ${esc(b.e)}</div>` : "");
    ns.forEach(n => {
      const q = m.Q[n], a = ctx.A[n];
      h += `<div id="q${n}" style="margin-top:10px">${flagBtn(n, ctx)}<div class="star">${ns.length > 1 ? `<span class="qn">${n}.</span>` : ""}${T(ctx, q.text)}</div>` +
        q.opts.map((o, i) => { let c = a === i ? "on" : ""; if (ctx.show) c = i === q.ans ? "ok" : (a === i ? "no" : ""); return `<button class="choice ${c}" data-act="pick" data-n="${n}" data-v="${i}" ${ctx.show ? 'aria-disabled="true"' : ""}><b>${"ABC"[i]}</b><span class="zh">${T(ctx, o[0])}</span>${ctx.show ? `<span class="dim small">· ${esc(o[1])}</span>` : ""}</button>`; }).join("") +
        (ctx.show ? feedback(a === q.ans, `answer <b>${"ABC"[q.ans]}</b> <span class="zh">${esc(q.opts[q.ans][0])}</span>${a != null && a !== q.ans ? ` (you chose ${"ABC"[a]})` : (a == null ? " (no answer)" : "")}`, q.ex, q.en) : "") + `</div>`;
    });
    h += `</div>`;
  });
  return h;
}
const W1MODE = () => store.get("w1mode", "type");
function renderW1(m, ns, ctx, first) {
  let h = head("W1", ns.length > 1 ? `第${ns[0]}–${ns[ns.length - 1]}题` : `第${ns[0]}题`, first);
  ns.forEach(n => {
    const q = m.Q[n], a = ctx.A[n] || {}, mode = a.mode || W1MODE();
    const sent = q.text.replace(/（([^）]+)）/, (x, p) => `<span class="py">（${esc(p)}）</span>`);
    const pre = q.text.split(/（[^）]+）/);
    const body = ctx.show ? (gz(pre[0]) + `<span class="py">（${esc(q.text.match(/（([^）]+)）/)[1])}）</span>` + gz(pre[1] || "")) : sent;
    h += `<div class="q" id="q${n}">${flagBtn(n, ctx)}<span class="qn">${n}.</span><span class="w1sent">${body}</span><div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap;margin-top:8px">`;
    if (!ctx.show) {
      h += `<div class="tabs" style="margin:0"><button class="${mode === "type" ? "on" : ""}" data-act="w1mode" data-n="${n}" data-v="type">⌨️ Type</button><button class="${mode === "hw" ? "on" : ""}" data-act="w1mode" data-n="${n}" data-v="hw">✍️ Handwrite</button></div>`;
      if (mode === "type") h += `<input class="charin" data-act="w1type" data-n="${n}" value="${esc(a.typed || "")}" maxlength="2" autocomplete="off" aria-label="Character for question ${n}">`;
      else h += `<div><div class="hwbox" id="hw${n}" data-char="${esc(q.ans)}"></div><div class="small muted" id="hws${n}">${a.hw && a.hw.done ? `Finished · ${a.hw.mist} mistake(s)` : "Draw the strokes in order. Wrong strokes are rejected."} <button class="btn sm" data-act="hwreset" data-n="${n}">↺ Restart</button></div></div>`;
    } else {
      const ok = correct(q, ctx.A[n]);
      const yours = ctx.A[n] ? (ctx.A[n].typed ? `you typed <span class="zh">${esc(ctx.A[n].typed)}</span>` : (ctx.A[n].hw ? (ctx.A[n].hw.done ? `handwritten, ${ctx.A[n].hw.mist} mistake(s)` : "handwriting not finished") : "no answer")) : "no answer";
      h += `<div style="font-family:var(--kai);font-size:48px;line-height:1">${esc(q.ans)}</div><div class="hwbox" id="anim${n}" data-char="${esc(q.ans)}" style="display:inline-block"></div><button class="btn sm" data-act="anim" data-n="${n}">▶ stroke order</button>`;
      h += `</div>` + feedback(ok, `<span class="zh" style="font-size:18px">${esc(q.ans)}</span> — ${yours}`, q.ex, q.en) + `<div>`;
    }
    h += `</div></div>`;
  });
  return h;
}
function renderW2(m, ns, ctx, first) {
  let h = head("W2", ns.length > 1 ? `第${ns[0]}–${ns[ns.length - 1]}题` : `第${ns[0]}题`, first);
  ns.forEach(n => {
    const q = m.Q[n], a = ctx.A[n] || "";
    h += `<div class="q" id="q${n}">${flagBtn(n, ctx)}<div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap"><span class="qn" style="align-self:flex-start">${n}.</span><div class="pic" role="img" aria-label="${esc(q.desc)}">${q.pic}</div><div><div class="kw">${esc(q.kw)}</div>${ctx.show ? `<div class="dim small">${esc(q.py)} · ${esc(q.ken)}</div>` : ""}</div></div>`;
    if (!ctx.show) {
      h += `<textarea data-act="w2" data-n="${n}" placeholder="用「${esc(q.kw)}」写一个句子。" aria-label="Sentence for question ${n}">${esc(a)}</textarea>` +
        `<div class="checks" id="chk${n}">${ctx.live ? `<span class="chk">${(String(a).match(/[㐀-鿿]/g) || []).length} characters</span>` : w2checks(q, a).map(c => `<span class="chk ${a ? (c[1] ? "ok" : "no") : ""}">${c[1] && a ? "✓" : "·"} ${esc(c[0])}</span>`).join("")}</div>`;
    } else {
      const ch = w2checks(q, a);
      h += `<div class="zh" style="font-size:18px;margin-top:10px;padding:8px 12px;background:#fafbfe;border-radius:10px">${a ? gz(a) : '<span class="dim">(no answer)</span>'}</div>` +
        `<div class="checks">${ch.map(c => `<span class="chk ${c[1] ? "ok" : "no"}">${c[1] ? "✓" : "✗"} ${esc(c[0])}</span>`).join("")}</div>` +
        `<div class="fb ok" style="background:#f2f6fc;color:var(--text)"><b>Model answers</b>${q.refs.map(r => `<div class="zh" style="font-size:17px">• ${gz(r)} ${sayBtn(r)}</div>`).join("")}<div style="margin-top:6px">💡 ${esc(q.tip)}</div><div class="en">Picture: ${esc(q.desc)}</div></div>` +
        (ctx.rate ? `<div class="rate" style="margin-top:8px"><span class="small muted">Rate your sentence: </span>${[[10, "✓ correct (10)"], [5, "½ small errors (5)"], [0, "✗ wrong (0)"]].map(([v, l]) => `<button class="${ctx.rate[n] === v ? "on" : ""}" data-act="rate" data-n="${n}" data-v="${v}">${l}</button>`).join("")}</div>` : "");
    }
    h += `</div>`;
  });
  return h;
}
function renderUnit(m, u, ctx, first) {
  if (u.k === "R1") return renderR1(m, u.gi, ctx, first);
  if (u.k === "R2") return renderR2(m, u.gi, ctx, first);
  if (u.k === "R3") return renderR3(m, u.bis, ctx, first);
  if (u.k === "W1") return renderW1(m, u.ns, ctx, first);
  return renderW2(m, u.ns, ctx, first);
}

/* ============ handwriting widgets ============ */
const loader = (c, done) => done(STROKES[c]);
function mountW1(ctx, onSave) {
  $$(".hwbox[id^=hw]").forEach(el => {
    const n = +el.id.slice(2), c = el.dataset.char;
    if (!STROKES[c] || !window.HanziWriter) { el.textContent = "Handwriting not available"; return; }
    const size = Math.min(220, window.innerWidth - 80);
    const w = HanziWriter.create(el, c, { width: size, height: size, padding: 8, showCharacter: false, showOutline: false, showHintAfterMisses: ctx.hints ? 2 : 100, highlightOnComplete: false, drawingWidth: 26, charDataLoader: loader });
    const a = ctx.A[n] || {};
    if (a.hw && a.hw.done) { w.showCharacter(); return; }
    w.quiz({ onComplete: s => { ctx.A[n] = { mode: "hw", hw: { done: true, mist: s.totalMistakes } }; const st = $("#hws" + n); if (st) st.firstChild.textContent = `Finished · ${s.totalMistakes} mistake(s) `; onSave && onSave(n); } });
  });
}
function mountAnims() {
  $$(".hwbox[id^=anim]").forEach(el => { el.innerHTML = ""; });
}
function animate(n) {
  const el = $("#anim" + n); if (!el || !window.HanziWriter) return;
  el.innerHTML = "";
  const w = HanziWriter.create(el, el.dataset.char, { width: 110, height: 110, padding: 5, showOutline: true, strokeAnimationSpeed: 1.3, delayBetweenStrokes: 120, charDataLoader: loader });
  w.animateCharacter();
}
// SVG field grid behind writers
function gridSVG(size) { return `<svg width="${size}" height="${size}" style="position:absolute;inset:0;pointer-events:none"><line x1="0" y1="0" x2="${size}" y2="${size}" stroke="#eee"/><line x1="${size}" y1="0" x2="0" y2="${size}" stroke="#eee"/><line x1="${size / 2}" y1="0" x2="${size / 2}" y2="${size}" stroke="#eee"/><line x1="0" y1="${size / 2}" x2="${size}" y2="${size / 2}" stroke="#eee"/></svg>`; }

/* ============ mistakes & stats ============ */
function addMistake(testId, n) { const m = store.get("mistakes", {}); m[testId + ":" + n] = (m[testId + ":" + n] || 0) + 1; store.set("mistakes", m); }
function clearMistake(testId, n) { const m = store.get("mistakes", {}); delete m[testId + ":" + n]; store.set("mistakes", m); }
function addStat(part, c, t) { const s = store.get("stats", {}); s[part] = s[part] || [0, 0]; s[part][0] += c; s[part][1] += t; store.set("stats", s); }

/* ============ router ============ */
let TICK = null, ROUTE = "";
window.addEventListener("hashchange", route);
function route() {
  const h = location.hash.slice(1) || "home"; const [r, a, b] = h.split("/"); ROUTE = r;
  $$("#nav a").forEach(x => x.classList.toggle("on", x.dataset.r === r));
  tip.hidden = true;
  const v = { home, exams, run, result, drill, mistakes, vocab, write, guide }[r] || home;
  $("#topbar").style.display = r === "run" && EX && EX.phase === "go" ? "none" : "";
  v(a, b); if (r !== "run") window.scrollTo(0, 0);
}

/* ============ HOME ============ */
function home() {
  const atts = store.get("attempts", []), stats = store.get("stats", {}), known = store.get("known", {}), mast = store.get("mastered", {});
  const ip = store.get("inprogress", null);
  const kn = VOCAB.filter(v => known[v[0]]).length, ms = WCHARS.filter(c => mast[c[0]]).length;
  app.innerHTML = `
  <h1>HSK 3 (3.0) Reading &amp; Writing Trainer</h1>
  <p class="muted" style="margin-top:0">Practice in the new HSK 3 format (from 13 Dec 2026): <b>Reading</b> 30 questions in 30 minutes, <b>Writing</b> 10 questions in 20 minutes, with the exact part structure, timing and question types.</p>
  ${ip ? `<div class="banner" style="margin:12px 0">⏸ You have an unfinished exam (Test ${ip.testId}). <a class="btn sm pri" href="#run">Resume</a> <button class="btn sm" data-act="discard">Discard</button></div>` : ""}
  <div class="grid g3" style="margin-top:14px">
    <a class="card tile" href="#exams"><div class="ico">📝</div><b>Full mock exams</b><span class="muted small">${TESTS.length} complete tests · timed like the real thing · instant score</span></a>
    <a class="card tile" href="#drill"><div class="ico">🎯</div><b>Part drills</b><span class="muted small">Train one part at a time with instant feedback, translations &amp; explanations</span></a>
    <a class="card tile" href="#mistakes"><div class="ico">📕</div><b>Mistake notebook</b><span class="muted small">${Object.keys(store.get("mistakes", {})).length} saved · redo what you got wrong</span></a>
    <a class="card tile" href="#vocab"><div class="ico">📚</div><b>Vocabulary 1–3</b><span class="muted small">${kn}/${VOCAB.length} words known · official 2025 syllabus</span></a>
    <a class="card tile" href="#write"><div class="ico">✍️</div><b>Handwriting 250</b><span class="muted small">${ms}/${WCHARS.length} characters mastered · stroke-checked</span></a>
    <a class="card tile" href="#guide"><div class="ico">🧭</div><b>Exam guide</b><span class="muted small">Structure, timing plan, strategies, grammar &amp; sentence templates</span></a>
  </div>
  <h2>Your progress</h2>
  <div class="grid g2">
    <div class="card"><h3 style="margin-top:0">Mock exam scores</h3>${scoreChart(atts)}</div>
    <div class="card"><h3 style="margin-top:0">Accuracy by part</h3>${Object.keys(PART).filter(k => k !== "W2").map(k => { const s = stats[k] || [0, 0]; const p = s[1] ? Math.round(s[0] / s[1] * 100) : 0; return `<div style="margin:8px 0"><div style="display:flex;justify-content:space-between" class="small"><span>${PART[k].en}</span><span class="muted">${s[1] ? p + "% of " + s[1] : "not started"}</span></div><div class="bar"><i style="width:${p}%;background:${PART[k].color}"></i></div></div>`; }).join("")}
      <div class="small dim" style="margin-top:8px">Counts drills and mock exams. Aim for 70%+ in every part.</div></div>
  </div>
  <div class="foot">Word lists: official HSK 3.0 exam syllabus (Nov 2025). Dictionary: CC-CEDICT (CC BY-SA 4.0). Stroke data: Make Me a Hanzi / Arphic PL. Your progress is saved only in this browser.</div>`;
  app.onclick = e => { if (e.target.closest("[data-act=discard]")) { store.set("inprogress", null); EX = null; home(); } };
}
function scoreChart(atts) {
  const a = atts.slice(0, 8).reverse();
  if (!a.length) return `<p class="muted">No mock exams yet. Take Test 1 to get your baseline.</p>`;
  const W = 440, H = 170, bw = Math.min(22, (W - 60) / a.length / 2.4);
  let s = `<svg viewBox="0 0 ${W} ${H + 30}" width="100%" role="img" aria-label="Scores of recent mock exams">`;
  [0, 60, 100].forEach(v => { const y = H - v / 100 * (H - 10); s += `<line x1="34" x2="${W}" y1="${y}" y2="${y}" stroke="${v === 60 ? "#f0a500" : "#e6e9f0"}" ${v === 60 ? 'stroke-dasharray="5 4"' : ""}/><text x="28" y="${y + 4}" font-size="11" text-anchor="end" fill="#8a93a5">${v}</text>`; });
  s += `<text x="${W - 2}" y="${H - 0.6 * (H - 10) - 5}" font-size="10" text-anchor="end" fill="#c77700">target 60</text>`;
  a.forEach((t, i) => {
    const sc = attemptScores(t), x = 44 + i * ((W - 50) / a.length);
    [[sc.read, "#3b6fd8"], [sc.write, "#c2571a"]].forEach(([v, c], j) => { if (v == null) return; const h = v / 100 * (H - 10); s += `<rect x="${x + j * (bw + 2)}" y="${H - h}" width="${bw}" height="${h}" rx="3" fill="${c}"><title>${j ? "Writing" : "Reading"} ${v}</title></rect><text x="${x + j * (bw + 2) + bw / 2}" y="${H - h - 3}" font-size="10" text-anchor="middle" fill="#5d6779">${v}</text>`; });
    s += `<text x="${x + bw}" y="${H + 16}" font-size="10" text-anchor="middle" fill="#8a93a5">T${t.testId}</text>`;
  });
  return s + `</svg><div class="small"><span style="color:#3b6fd8">■</span> Reading <span style="color:#c2571a;margin-left:10px">■</span> Writing <span class="dim">(out of 100)</span></div>`;
}

/* ============ EXAMS LIST ============ */
function exams() {
  const atts = store.get("attempts", []);
  const best = id => { const s = atts.filter(a => a.testId === id).map(attemptScores); if (!s.length) return ""; const r = Math.max(...s.map(x => x.read ?? -1)), w = Math.max(...s.map(x => x.write ?? -1)); return `<span class="pill" style="background:#e3efff;color:#2858a8">best R ${r < 0 ? "–" : r}</span> <span class="pill" style="background:#ffe9dc;color:#b24f12">W ${w < 0 ? "–" : w}</span>`; };
  app.innerHTML = `<h1>Mock exams</h1>
  <p class="muted" style="margin-top:0">Each test has the full new-format reading section (Q31–60) and writing section (Q61–70). Do them under exam conditions: no dictionary, no pausing.</p>
  <div class="card" style="margin:12px 0;display:flex;gap:18px;flex-wrap:wrap;align-items:center">
    <label><input type="checkbox" id="optTimer" ${store.get("timerOn", true) ? "checked" : ""}> ⏱ Use the official time limits (30 + 20 min)</label>
    <span>Writing Part 1 answer mode: <span class="tabs" style="display:inline-flex;margin:0"><button data-w1="type" class="${W1MODE() === "type" ? "on" : ""}">⌨️ Type (computer test)</button><button data-w1="hw" class="${W1MODE() === "hw" ? "on" : ""}">✍️ Handwrite (paper test)</button></span></span>
  </div>
  <div class="grid g2">${TESTS.map(t => `<div class="card"><div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:18px">模拟试卷 ${t.id} <span class="muted small">Test ${t.id}</span></b><span>${best(t.id)}</span></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn pri" data-start="${t.id}" data-s="RW">Full exam · 50 min</button><button class="btn" data-start="${t.id}" data-s="R">Reading only · 30 min</button><button class="btn" data-start="${t.id}" data-s="W">Writing only · 20 min</button></div></div>`).join("")}</div>
  <h2>Past attempts</h2>${atts.length ? `<div class="card"><table><tr><th>Date</th><th>Test</th><th>Reading</th><th>Writing</th><th></th></tr>${atts.slice(0, 30).map(a => { const s = attemptScores(a); return `<tr><td>${new Date(a.date).toLocaleString()}</td><td>${a.testId}</td><td>${s.read ?? "–"}</td><td>${s.write ?? "–"}${s.unrated ? ` <span class="small" style="color:var(--warn)">(${s.unrated} to rate)</span>` : ""}</td><td><a href="#result/${a.id}">Review →</a></td></tr>`; }).join("")}</table></div>` : `<p class="muted">None yet.</p>`}`;
  app.onclick = e => {
    const b = e.target.closest("[data-start]"); if (b) { startExam(+b.dataset.start, b.dataset.s.split("")); return; }
    const w = e.target.closest("[data-w1]"); if (w) { store.set("w1mode", w.dataset.w1); exams(); }
  };
  $("#optTimer").onchange = e => store.set("timerOn", e.target.checked);
}

/* ============ EXAM RUNNER ============ */
let EX = store.get("inprogress", null);
const saveEX = () => store.set("inprogress", EX);
function startExam(testId, secs) {
  EX = { id: Date.now(), testId, secs, si: 0, page: 0, ans: {}, flags: {}, left: { R: 1800, W: 1200 }, used: { R: 0, W: 0 }, timer: store.get("timerOn", true), phase: "intro" };
  saveEX(); location.hash = "#run"; route();
}
function run() {
  if (!EX) { app.innerHTML = `<p>No exam in progress. <a href="#exams">Choose a test</a>.</p>`; return; }
  const sec = EX.secs[EX.si], m = model(EX.testId);
  if (EX.phase === "intro") {
    $("#topbar").style.display = "";
    app.innerHTML = `<div class="card" style="max-width:640px;margin:10px auto">
      <div class="zh" style="text-align:center;font-size:22px;font-weight:700">中文水平考试 HSK（三级） 模拟试卷 ${EX.testId}</div>
      <div class="zh" style="text-align:center;font-size:20px;margin:6px 0 14px">${sec === "R" ? "二、阅 读" : "三、书 写"}</div>
      <div class="zh"><b>注 意</b><br>${sec === "R" ? "阅读共 30 题（第 31–60 题），考试时间 30 分钟。<br>第一部分：第 31–40 题　第二部分：第 41–50 题　第三部分：第 51–60 题" : "书写共 10 题（第 61–70 题），考试时间 20 分钟。<br>第一部分：第 61–65 题（看拼音写汉字）<br>第二部分：第 66–70 题（看图，用词语写句子）"}</div>
      <p class="muted small">${sec === "R" ? "Reading: 30 questions, 30 minutes. Part 1 matching (31–40), Part 2 word fill (41–50), Part 3 comprehension (51–60)." : "Writing: 10 questions, 20 minutes. Part 1 write the character from pinyin (61–65), Part 2 write a sentence from a picture + word (66–70)."} ${EX.timer ? "The timer starts when you press Start and the section is submitted automatically at 00:00." : "Timer is off. Time used is still recorded."} You can move between pages and flag questions; once you submit this section you can't go back.</p>
      <div style="text-align:center;margin-top:16px"><button class="btn pri" data-act="go">Start ${sec === "R" ? "reading" : "writing"} →</button> <a class="btn ghost" href="#exams">Cancel</a></div></div>`;
    app.onclick = e => { if (e.target.closest("[data-act=go]")) { EX.phase = "go"; saveEX(); route(); } };
    return;
  }
  const pages = m.pages[sec], pg = pages[EX.page], allNums = pages.flatMap(u => unitNums(m, u));
  const ctx = { A: EX.ans, flags: EX.flags, show: false, live: true };
  const firstOfPart = EX.page === 0 || pages[EX.page - 1].k !== pg.k;
  app.innerHTML = `<div class="exambar" style="margin:-20px -16px 16px"><div class="in"><span class="secname">${sec === "R" ? "二、阅读" : "三、书写"}</span><span class="muted small">Test ${EX.testId} · page ${EX.page + 1}/${pages.length}</span><span style="margin-left:auto" class="timer" id="timer">${EX.timer ? fmt(EX.left[sec]) : "⏱ " + fmt(EX.used[sec])}</span><button class="btn sm pri" data-act="submit">Submit section</button></div></div>
    <div id="confirm"></div>
    <div id="page">${renderUnit(m, pg, ctx, firstOfPart)}</div>
    <div class="pager"><button class="btn" data-act="prev" ${EX.page === 0 ? "disabled" : ""}>← Previous</button><button class="btn pri" data-act="next" ${EX.page === pages.length - 1 ? "disabled" : ""}>Next →</button></div>
    <div class="card" style="margin-top:16px"><div class="small muted">Questions — <span style="color:var(--blue2)">■</span> answered · <span style="color:#f39c12">●</span> flagged · tap to jump</div><div class="palette" id="palette">${palette(m, sec, allNums)}</div></div>`;
  mountW1(ctx, () => { saveEX(); refreshPalette(); });
  app.onclick = examClick; app.oninput = examInput;
  startTick();
}
function palette(m, sec, nums) {
  return nums.map(n => { const q = m.Q[n]; return `<button class="${answered(q, EX.ans[n]) ? "ans" : ""} ${EX.flags[n] ? "flg" : ""}" data-act="jump" data-n="${n}">${n}</button>`; }).join("");
}
function refreshPalette() { const m = model(EX.testId), sec = EX.secs[EX.si]; const el = $("#palette"); if (el) el.innerHTML = palette(m, sec, m.pages[sec].flatMap(u => unitNums(m, u))); }
function examClick(e) {
  const t = e.target.closest("[data-act]"); if (!t) return;
  const act = t.dataset.act, n = +t.dataset.n, m = model(EX.testId), sec = EX.secs[EX.si];
  if (act === "pick") { const q = m.Q[n]; EX.ans[n] = q.part === "R3" ? +t.dataset.v : t.dataset.v; saveEX(); rerenderPage(); }
  else if (act === "flag") { EX.flags[n] = !EX.flags[n]; saveEX(); rerenderPage(); }
  else if (act === "w1mode") { EX.ans[n] = Object.assign({}, EX.ans[n] || {}, { mode: t.dataset.v }); if (t.dataset.v === "type" && EX.ans[n].hw && !EX.ans[n].hw.done) delete EX.ans[n].hw; saveEX(); rerenderPage(); }
  else if (act === "hwreset") { EX.ans[n] = { mode: "hw" }; saveEX(); rerenderPage(); }
  else if (act === "prev" || act === "next") { EX.page += act === "next" ? 1 : -1; saveEX(); run(); window.scrollTo(0, 0); }
  else if (act === "jump") { const pages = m.pages[sec]; EX.page = pages.findIndex(u => unitNums(m, u).includes(n)); saveEX(); run(); const el = $("#q" + n); if (el) { el.scrollIntoView({ block: "center" }); el.classList.add("cur"); } }
  else if (act === "submit") {
    const nums = m.pages[sec].flatMap(u => unitNums(m, u)), un = nums.filter(x => !answered(m.Q[x], EX.ans[x])).length;
    $("#confirm").innerHTML = `<div class="banner" style="margin-bottom:12px">${un ? `⚠️ ${un} question(s) unanswered. In the real exam there's no penalty for guessing, so answer everything.` : "All questions answered."} Submit this section? <button class="btn sm pri" data-act="confirm">Yes, submit</button> <button class="btn sm" data-act="cancel">Keep working</button></div>`;
  }
  else if (act === "cancel") $("#confirm").innerHTML = "";
  else if (act === "confirm") finishSection();
}
function examInput(e) {
  const t = e.target; if (!t.dataset || !t.dataset.act) return; const n = +t.dataset.n;
  if (t.dataset.act === "w1type") { EX.ans[n] = { mode: "type", typed: t.value.trim() }; }
  if (t.dataset.act === "w2") { EX.ans[n] = t.value; const c = $("#chk" + n); if (c) c.innerHTML = `<span class="chk">${(t.value.match(/[㐀-鿿]/g) || []).length} characters</span>`; }
  saveEX(); refreshPalette();
}
function rerenderPage() {
  const m = model(EX.testId), sec = EX.secs[EX.si], pages = m.pages[sec], pg = pages[EX.page];
  const y = window.scrollY, ctx = { A: EX.ans, flags: EX.flags, show: false, live: true };
  $("#page").innerHTML = renderUnit(m, pg, ctx, EX.page === 0 || pages[EX.page - 1].k !== pg.k);
  mountW1(ctx, () => { saveEX(); refreshPalette(); }); refreshPalette(); window.scrollTo(0, y);
}
function startTick() {
  if (TICK) return;
  TICK = setInterval(() => {
    if (!EX || EX.phase !== "go") { clearInterval(TICK); TICK = null; return; }
    const sec = EX.secs[EX.si]; EX.used[sec]++;
    if (EX.timer) EX.left[sec]--;
    if (EX.used[sec] % 5 === 0) saveEX();
    const el = $("#timer");
    if (el && ROUTE === "run") { el.textContent = EX.timer ? fmt(EX.left[sec]) : "⏱ " + fmt(EX.used[sec]); el.classList.toggle("low", EX.timer && EX.left[sec] <= 300); }
    if (EX.timer && EX.left[sec] <= 0) finishSection(true);
  }, 1000);
}
function finishSection(auto) {
  if (EX.si < EX.secs.length - 1) { EX.si++; EX.page = 0; EX.phase = "intro"; saveEX(); if (auto) alertBar("Time's up! The reading section was submitted."); route(); return; }
  const att = { id: EX.id, testId: EX.testId, date: Date.now(), secs: EX.secs, ans: EX.ans, used: EX.used, rate: {} };
  const m = model(EX.testId);
  Object.values(m.Q).forEach(q => {
    const inSec = (q.part[0] === "R" && att.secs.includes("R")) || (q.part[0] === "W" && att.secs.includes("W"));
    if (!inSec || q.part === "W2") return;
    const ok = correct(q, att.ans[q.n]); addStat(q.part, ok ? 1 : 0, 1);
    if (!ok) addMistake(att.testId, q.n);
  });
  const atts = store.get("attempts", []); atts.unshift(att); store.set("attempts", atts.slice(0, 60));
  EX = null; store.set("inprogress", null); clearInterval(TICK); TICK = null;
  location.hash = "#result/" + att.id;
}
function alertBar(msg) { setTimeout(() => { const d = document.createElement("div"); d.className = "banner"; d.style.margin = "0 0 12px"; d.textContent = msg; app.prepend(d); }, 50); }

/* ============ RESULTS ============ */
function attemptScores(a) {
  const m = model(a.testId), r = { byPart: {} };
  if (a.secs.includes("R")) {
    let c = 0; ["R1", "R2", "R3"].forEach(p => { const qs = Object.values(m.Q).filter(q => q.part === p); const k = qs.filter(q => correct(q, a.ans[q.n])).length; r.byPart[p] = [k, qs.length]; c += k; });
    r.read = Math.round(c / 30 * 100); r.readC = c;
  } else r.read = null;
  if (a.secs.includes("W")) {
    const w1 = Object.values(m.Q).filter(q => q.part === "W1"), w2 = Object.values(m.Q).filter(q => q.part === "W2");
    const k1 = w1.filter(q => correct(q, a.ans[q.n])).length; r.byPart.W1 = [k1, 5];
    let s2 = 0, un = 0; w2.forEach(q => { const v = a.rate && a.rate[q.n]; if (v == null) { if (String(a.ans[q.n] || "").trim()) un++; } else s2 += v; });
    r.byPart.W2 = [s2 / 10, 5]; r.write = k1 * 10 + s2; r.unrated = un;
  } else r.write = null;
  return r;
}
function result(id) {
  const atts = store.get("attempts", []), a = atts.find(x => String(x.id) === String(id));
  if (!a) { app.innerHTML = `<p>Result not found. <a href="#exams">Back to exams</a></p>`; return; }
  const m = model(a.testId), s = attemptScores(a);
  const card = (label, v, extra) => `<div class="card"><div class="muted small">${label}</div><div class="score" style="color:${v == null ? "#aaa" : v >= 60 ? "var(--ok)" : "var(--bad)"}">${v == null ? "–" : v}<span style="font-size:18px;color:var(--dim)">/100</span></div><div class="small muted">${extra || ""}</div></div>`;
  const bars = Object.entries(s.byPart).map(([p, [c, t]]) => { const pc = Math.round(c / t * 100); return `<div style="margin:9px 0"><div style="display:flex;justify-content:space-between" class="small"><span>${PART[p].en} <span class="dim">(${PART[p].nums})</span></span><b>${p === "W2" ? c * 10 + "/50" : c + "/" + t}</b></div><div class="bar"><i style="width:${pc}%;background:${PART[p].color}"></i></div></div>`; }).join("");
  const weakest = Object.entries(s.byPart).filter(([p]) => p !== "W2").sort((x, y) => x[1][0] / x[1][1] - y[1][0] / y[1][1])[0];
  app.innerHTML = `<h1>Results · 模拟试卷 ${a.testId}</h1><p class="muted" style="margin-top:0">${new Date(a.date).toLocaleString()} · time used: ${a.secs.map(x => (x === "R" ? "reading " : "writing ") + fmt(a.used[x])).join(", ")}</p>
    <div class="grid g3">${card("Reading 阅读", s.read, s.read != null ? `${s.readC}/30 correct` : "not taken")}${card("Writing 书写", s.write, s.write != null ? (s.unrated ? `<span style="color:var(--warn)">Rate ${s.unrated} sentence(s) below to finish your score</span>` : "Part 1 auto-marked · Part 2 self-rated") : "not taken")}
    <div class="card"><div class="muted small">Next step</div><div style="margin-top:6px">${weakest ? `Your weakest part: <b>${PART[weakest[0]].en}</b>. <a class="btn sm" href="#drill/${weakest[0]}">Drill it →</a>` : ""}</div><div style="margin-top:8px"><a class="btn sm" href="#mistakes">Review mistakes</a> <a class="btn sm" href="#exams">Another test</a></div></div></div>
    <div class="card" style="margin-top:14px"><h3 style="margin-top:0">Score by part</h3>${bars}<div class="small dim">Scores are scaled to 100 per section, like the official report. The pass mark for the new HSK 3 hasn't been confirmed in what I could find, so aim for 60+ in each section with room to spare.</div></div>
    <h2>Answer review</h2><p class="muted small" style="margin-top:-4px">Tap any Chinese word for its pinyin and meaning. 🔊 reads a passage aloud.</p>
    <div id="review">${a.secs.map(sec => m.pages[sec].map((u, i, arr) => `<div class="card" style="margin-bottom:12px">${renderUnit(m, u, { A: a.ans, show: true, rate: sec === "W" ? (a.rate || {}) : null }, i === 0 || arr[i - 1].k !== u.k)}</div>`).join("")).join("")}</div>`;
  app.onclick = e => {
    const t = e.target.closest("[data-act]"); if (!t) return;
    if (t.dataset.act === "anim") animate(+t.dataset.n);
    if (t.dataset.act === "rate") { a.rate = a.rate || {}; a.rate[t.dataset.n] = +t.dataset.v; store.set("attempts", atts); const y = window.scrollY; result(id); window.scrollTo(0, y); }
  };
  app.oninput = null;
}

/* ============ DRILLS ============ */
let DR = null;
function pool(part) {
  const P = [];
  TESTS.forEach(t => {
    if (part === "R1" || part === "R2") [0, 1].forEach(gi => P.push({ id: t.id, u: { k: part, gi } }));
    if (part === "R3") t.r3.forEach((b, bi) => P.push({ id: t.id, u: { k: "R3", bis: [bi] } }));
    if (part === "W1") [61, 62, 63, 64, 65].forEach(n => P.push({ id: t.id, u: { k: "W1", ns: [n] } }));
    if (part === "W2") [66, 67, 68, 69, 70].forEach(n => P.push({ id: t.id, u: { k: "W2", ns: [n] } }));
  });
  return P;
}
function drill(part) {
  if (!part) {
    const st = store.get("stats", {});
    app.innerHTML = `<h1>Part drills</h1><p class="muted" style="margin-top:0">Practise one question type at a time. Answer, press <b>Check</b>, then read the explanation and translation. Tap any word for pinyin and meaning. Wrong answers go to your mistake notebook.</p>
      <div class="grid g2">${Object.entries(PART).map(([k, p]) => { const s = st[k] || [0, 0]; return `<a class="card tile" href="#drill/${k}" style="border-left:5px solid ${p.color}"><b>${p.en}</b><span class="zh muted">${p.zh} · 第${p.nums}题</span><div class="small muted" style="margin-top:6px">${p.hint}</div><div class="small" style="margin-top:6px">${pool(k).length} sets · ${s[1] ? Math.round(s[0] / s[1] * 100) + "% accuracy over " + s[1] + " questions" : "not started"}</div></a>`; }).join("")}</div>`;
    app.onclick = null; return;
  }
  if (DR && DR.pending) DR.pending = false;
  else if (!DR || DR.part !== part || DR.fromMistakes) DR = { part, list: shuffle(pool(part)), i: 0, A: {}, checked: false, done: 0, right: 0 };
  drawDrill();
}
function drawDrill() {
  const it = DR.list[DR.i % DR.list.length], m = model(it.id);
  const ctx = { A: DR.A, show: DR.checked, live: false, hints: true, rate: DR.checked ? (DR.rate = DR.rate || {}) : null };
  const nums = unitNums(m, it.u);
  app.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px"><h1 style="margin:0">${DR.fromMistakes ? "Mistake practice" : "Drill"} · ${PART[DR.part || it.u.k].en}</h1><div class="muted small">Set ${DR.i + 1}${DR.fromMistakes ? "/" + DR.list.length : ""} · from Test ${it.id} · session ${DR.right}/${DR.done} correct</div></div>
    <div class="card" style="margin-top:12px">${renderUnit(m, it.u, ctx, DR.i === 0)}</div>
    <div class="pager"><a class="btn ghost" href="${DR.fromMistakes ? "#mistakes" : "#drill"}">← Back</a>${DR.checked ? `<button class="btn pri" data-act="dnext">Next set →</button>` : `<button class="btn pri" data-act="check">Check answers</button>`}</div>`;
  if (!DR.checked) mountW1(ctx, () => {});
  app.onclick = e => {
    const t = e.target.closest("[data-act]"); if (!t) return; const n = +t.dataset.n, act = t.dataset.act;
    if (act === "pick") { if (DR.checked) return; DR.A[n] = m.Q[n].part === "R3" ? +t.dataset.v : t.dataset.v; drawDrill(); }
    else if (act === "w1mode") { DR.A[n] = { mode: t.dataset.v }; drawDrill(); }
    else if (act === "hwreset") { DR.A[n] = { mode: "hw" }; drawDrill(); }
    else if (act === "anim") animate(n);
    else if (act === "rate") { DR.rate = DR.rate || {}; DR.rate[n] = +t.dataset.v; drawDrill(); }
    else if (act === "check") {
      DR.checked = true;
      nums.forEach(x => { const q = m.Q[x]; if (q.part === "W2") return; const ok = correct(q, DR.A[x]); DR.done++; if (ok) DR.right++; addStat(q.part, ok ? 1 : 0, 1); if (ok) { if (DR.fromMistakes) clearMistake(it.id, x); } else addMistake(it.id, x); });
      drawDrill(); window.scrollTo(0, 0);
    }
    else if (act === "dnext") {
      DR.i++; DR.A = {}; DR.checked = false; DR.rate = {};
      if (DR.fromMistakes && DR.i >= DR.list.length) { location.hash = "#mistakes"; return; }
      drawDrill(); window.scrollTo(0, 0);
    }
  };
  app.oninput = e => {
    const t = e.target; if (!t.dataset || !t.dataset.act) return; const n = +t.dataset.n;
    if (t.dataset.act === "w1type") DR.A[n] = { mode: "type", typed: t.value.trim() };
    if (t.dataset.act === "w2") { DR.A[n] = t.value; const q = m.Q[n], c = $("#chk" + n); if (c) c.innerHTML = w2checks(q, t.value).map(x => `<span class="chk ${t.value ? (x[1] ? "ok" : "no") : ""}">${x[1] && t.value ? "✓" : "·"} ${esc(x[0])}</span>`).join(""); }
  };
}

/* ============ MISTAKES ============ */
function mistakes() {
  const mk = store.get("mistakes", {}), keys = Object.keys(mk);
  const items = keys.map(k => { const [id, n] = k.split(":").map(Number); const m = model(id); return { id, n, q: m.Q[n], m, times: mk[k] }; }).filter(x => x.q);
  const byPart = {}; items.forEach(x => (byPart[x.q.part] = byPart[x.q.part] || []).push(x));
  app.innerHTML = `<h1>Mistake notebook</h1><p class="muted" style="margin-top:0">Every question you get wrong in a mock exam or drill is saved here. Get it right in mistake practice and it's removed.</p>
    ${items.length ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0"><button class="btn pri" data-act="mp">▶ Practise all ${items.length} mistakes</button>${Object.keys(byPart).map(p => `<button class="btn" data-act="mp" data-p="${p}">${PART[p].en} (${byPart[p].length})</button>`).join("")}<button class="btn ghost" data-act="clr">Clear notebook</button></div>
    <div class="card"><table><tr><th>Part</th><th>Question</th><th>Test</th><th>Missed</th></tr>${items.sort((a, b) => b.times - a.times).map(x => `<tr><td><span class="pill" style="background:#eef1f6;color:${PART[x.q.part].color}">${x.q.part}</span></td><td class="zh">${esc((x.q.text || x.q.kw || "").replace(/\n/g, " ").slice(0, 48))}</td><td>${x.id} · Q${x.n}</td><td>${x.times}×</td></tr>`).join("")}</table></div>` : `<div class="card"><p>No mistakes saved yet. 🎉 Take a <a href="#exams">mock exam</a> or a <a href="#drill">drill</a>.</p></div>`}`;
  app.onclick = e => {
    const t = e.target.closest("[data-act]"); if (!t) return;
    if (t.dataset.act === "clr") { store.set("mistakes", {}); mistakes(); return; }
    if (t.dataset.act === "mp") {
      const sel = items.filter(x => !t.dataset.p || x.q.part === t.dataset.p), seen = new Set(), list = [];
      sel.forEach(x => { const q = x.q; let u; if (q.part === "R1" || q.part === "R2") u = { k: q.part, gi: q.gi }; else if (q.part === "R3") u = { k: "R3", bis: [q.bi] }; else u = { k: q.part, ns: [q.n] }; const key = x.id + JSON.stringify(u); if (!seen.has(key)) { seen.add(key); list.push({ id: x.id, u }); } });
      DR = { part: t.dataset.p || null, list: shuffle(list), i: 0, A: {}, checked: false, done: 0, right: 0, fromMistakes: true, pending: true };
      location.hash = "#drill/" + (t.dataset.p || list[0].u.k);
    }
  };
}

/* ============ VOCABULARY ============ */
let VO = { lvl: "3", q: "", mode: "list", deck: [], i: 0, reveal: false, quiz: null, dir: "zh" };
function vocab() {
  const known = store.get("known", {});
  const lv = VO.lvl, list = VOCAB.filter(v => (lv === "all" || String(v[3]) === lv) && (!VO.q || v[0].includes(VO.q) || v[1].replace(/[^a-z]/gi, "").includes(VO.q.replace(/\s/g, "")) || v[2].toLowerCase().includes(VO.q.toLowerCase())));
  const cnt = l => { const a = VOCAB.filter(v => l === "all" || String(v[3]) === l); return [a.filter(v => known[v[0]]).length, a.length]; };
  let body = "";
  if (VO.mode === "list") {
    body = `<input id="vq" placeholder="Search 汉字 / pinyin / English" value="${esc(VO.q)}" style="width:100%;max-width:360px;padding:9px 12px;border:1px solid var(--line);border-radius:10px;font-size:15px;margin:6px 0 12px">
      <div class="vlist">${list.slice(0, 600).map(v => `<div class="vitem ${known[v[0]] ? "k" : ""}"><div style="display:flex;justify-content:space-between;align-items:center"><span class="c">${esc(v[0])}<span class="lvl l${v[3]}">${v[3]}</span></span><span><button class="btn sm ghost" data-say="${esc(v[0])}">🔊</button><button class="btn sm ${known[v[0]] ? "pri" : ""}" data-act="known" data-w="${esc(v[0])}" title="Mark as known">✓</button></span></div><div style="color:var(--w1);font-weight:600">${esc(v[1])}</div><div class="muted">${esc(v[2])}</div></div>`).join("")}</div>${list.length > 600 ? `<p class="muted small">Showing 600 of ${list.length}. Search to narrow down.</p>` : ""}`;
  } else if (VO.mode === "flash") {
    const v = VO.deck[VO.i];
    body = v ? `<div class="card flash"><div class="muted small">Card ${VO.i + 1} / ${VO.deck.length}</div><div class="big">${esc(v[0])}</div>${VO.reveal ? `<div style="font-size:22px;color:var(--w1);font-weight:700">${esc(v[1])}</div><div style="font-size:17px;margin:6px 0 14px">${esc(v[2])}</div><button class="btn" data-say="${esc(v[0])}">🔊 Listen</button><div style="margin-top:16px;display:flex;gap:10px;justify-content:center"><button class="btn" data-act="fl" data-v="0">✗ Not yet</button><button class="btn pri" data-act="fl" data-v="1">✓ I knew it</button></div>` : `<button class="btn pri" data-act="reveal" style="margin-top:16px">Show answer</button>`}</div>` : `<div class="card"><p>🎉 Deck finished. You know ${cnt(lv)[0]} of ${cnt(lv)[1]} words at this level.</p><button class="btn pri" data-mode="flash">New deck</button></div>`;
  } else if (VO.mode === "quiz") {
    const Z = VO.quiz;
    if (Z.i < Z.items.length) {
      const it = Z.items[Z.i];
      body = `<div class="card flash"><div class="muted small">Question ${Z.i + 1} / ${Z.items.length} · score ${Z.score}</div>
        <div class="${VO.dir === "zh" ? "big" : ""}" style="${VO.dir === "zh" ? "" : "font-size:22px;margin:18px 0"}">${VO.dir === "zh" ? esc(it.w[0]) : esc(it.w[2])}</div>
        <div class="grid g2" style="max-width:560px;margin:14px auto 0">${it.opts.map((o, k) => { let c = ""; if (Z.picked != null) c = k === it.ans ? "ok" : (k === Z.picked ? "no" : ""); return `<button class="choice ${c}" data-act="qz" data-v="${k}" ${Z.picked != null ? "disabled" : ""}>${VO.dir === "zh" ? esc(o[2]) : `<span class="zh" style="font-size:20px">${esc(o[0])}</span>`}</button>`; }).join("")}</div>
        ${Z.picked != null ? `<div style="margin-top:12px"><span class="zh" style="font-size:20px">${esc(it.w[0])}</span> <b style="color:var(--w1)">${esc(it.w[1])}</b> — ${esc(it.w[2])} ${sayBtn(it.w[0])}</div><button class="btn pri" data-act="qnext" style="margin-top:10px">Next →</button>` : ""}</div>`;
    } else body = `<div class="card"><h3 style="margin-top:0">Score: ${Z.score} / ${Z.items.length}</h3>${Z.wrong.length ? `<p>Review these:</p><div class="vlist">${Z.wrong.map(v => `<div class="vitem"><span class="c">${esc(v[0])}</span> <b style="color:var(--w1)">${esc(v[1])}</b><div class="muted">${esc(v[2])}</div></div>`).join("")}</div>` : "<p>Perfect! 🎉</p>"}<button class="btn pri" data-mode="quiz" style="margin-top:12px">New quiz</button></div>`;
  }
  const [k3, t3] = cnt(lv);
  app.innerHTML = `<h1>Vocabulary · HSK 1–3</h1><p class="muted" style="margin-top:0">All ${VOCAB.length} words of the official HSK 3.0 exam syllabus for levels 1–3 (Nov 2025). Level 3 adds ${VOCAB.filter(v => v[3] === 3).length} new words: these appear in the reading texts, so they're the biggest win.</p>
    <div class="tabs">${[["3", "Level 3 (new)"], ["2", "Level 2"], ["1", "Level 1"], ["all", "All levels"]].map(([l, n]) => { const [a, b] = cnt(l); return `<button class="${VO.lvl === l ? "on" : ""}" data-lvl="${l}">${n} · ${a}/${b}</button>`; }).join("")}</div>
    <div class="bar" style="max-width:420px"><i style="width:${t3 ? k3 / t3 * 100 : 0}%;background:var(--ok)"></i></div>
    <div class="tabs" style="margin-top:12px">${[["list", "📋 Word list"], ["flash", "🃏 Flashcards"], ["quiz", "❓ Quiz"]].map(([md, n]) => `<button class="${VO.mode === md ? "on" : ""}" data-mode="${md}">${n}</button>`).join("")}${VO.mode === "quiz" ? `<button data-dir="${VO.dir === "zh" ? "en" : "zh"}">⇄ ${VO.dir === "zh" ? "Chinese → English" : "English → Chinese"}</button>` : ""}</div>
    ${body}`;
  const q = $("#vq"); if (q) q.oninput = e => { VO.q = e.target.value.trim(); const pos = e.target.selectionStart; vocab(); const n = $("#vq"); n.focus(); n.setSelectionRange(pos, pos); };
  app.oninput = null;
  app.onclick = e => {
    const t = e.target.closest("button"); if (!t) return;
    if (t.dataset.lvl) { VO.lvl = t.dataset.lvl; if (VO.mode !== "list") newDeck(); vocab(); return; }
    if (t.dataset.dir) { VO.dir = t.dataset.dir; newDeck(); vocab(); return; }
    if (t.dataset.mode) { VO.mode = t.dataset.mode; newDeck(); vocab(); return; }
    const act = t.dataset.act, kn = store.get("known", {});
    if (act === "known") { if (kn[t.dataset.w]) delete kn[t.dataset.w]; else kn[t.dataset.w] = 1; store.set("known", kn); vocab(); }
    if (act === "reveal") { VO.reveal = true; speak(VO.deck[VO.i][0], 0.8); vocab(); }
    if (act === "fl") { if (t.dataset.v === "1") { kn[VO.deck[VO.i][0]] = 1; store.set("known", kn); } VO.i++; VO.reveal = false; vocab(); }
    if (act === "qz") { const Z = VO.quiz, it = Z.items[Z.i]; Z.picked = +t.dataset.v; if (Z.picked === it.ans) { Z.score++; kn[it.w[0]] = 1; store.set("known", kn); } else Z.wrong.push(it.w); speak(it.w[0], 0.8); vocab(); }
    if (act === "qnext") { VO.quiz.i++; VO.quiz.picked = null; vocab(); }
  };
}
function newDeck() {
  const known = store.get("known", {}), base = VOCAB.filter(v => VO.lvl === "all" || String(v[3]) === VO.lvl);
  VO.i = 0; VO.reveal = false;
  if (VO.mode === "flash") { const unk = shuffle(base.filter(v => !known[v[0]])); VO.deck = (unk.length ? unk : shuffle(base)).slice(0, 20); }
  if (VO.mode === "quiz") {
    const items = shuffle(base).slice(0, 10).map(w => { const d = shuffle(base.filter(x => x[0] !== w[0] && x[2] !== w[2])).slice(0, 3); const opts = shuffle([w, ...d]); return { w, opts, ans: opts.indexOf(w) }; });
    VO.quiz = { items, i: 0, score: 0, picked: null, wrong: [] };
  }
}

/* ============ HANDWRITING ============ */
let WR = { lvl: "3", sel: null, writer: null };
function write() {
  const mast = store.get("mastered", {}), weak = store.get("weak", {});
  const list = WCHARS.filter(c => WR.lvl === "weak" ? weak[c[0]] && !mast[c[0]] : (WR.lvl === "3" ? c[3] === 3 : c[3] === 1));
  if (!WR.sel || !list.find(c => c[0] === WR.sel)) WR.sel = list[0] ? list[0][0] : null;
  const c = WCHARS.find(x => x[0] === WR.sel);
  const cnt = l => { const a = WCHARS.filter(x => l === "3" ? x[3] === 3 : x[3] === 1); return `${a.filter(x => mast[x[0]]).length}/${a.length}`; };
  app.innerHTML = `<h1>Handwriting · 250 characters</h1><p class="muted" style="margin-top:0">These are the official handwriting characters for HSK 1–3: 100 from levels 1–2 and 150 new at level 3. Writing Part 1 (Q61–65) asks you to write characters from this list. Watch the stroke order, practise with the outline, then <b>Test me</b> from memory. Strokes are checked as you draw.</p>
    <div class="tabs">${[["3", "Level 3 · " + cnt("3")], ["1", "Levels 1–2 · " + cnt("1")], ["weak", "My weak ones · " + WCHARS.filter(x => weak[x[0]] && !mast[x[0]]).length]].map(([l, n]) => `<button class="${WR.lvl === l ? "on" : ""}" data-lvl="${l}">${n}</button>`).join("")}</div>
    ${c ? `<div class="card" style="display:flex;gap:20px;flex-wrap:wrap;align-items:flex-start">
      <div style="position:relative;width:240px;height:240px" id="wrbox">${gridSVG(240)}<div id="wr" style="position:absolute;inset:0"></div></div>
      <div style="flex:1;min-width:220px"><div style="font-family:var(--kai);font-size:54px;line-height:1">${esc(c[0])} <span style="font-family:'Segoe UI',system-ui,sans-serif;font-size:22px;color:var(--w1);font-weight:700">${esc(c[1])}</span> ${sayBtn(c[0])}</div>
        <div style="margin:6px 0">${esc(c[2])}</div>
        <div class="small muted">Words: <span class="zh" style="font-size:16px;color:var(--text)">${c[4].map(w => `<span class="w" data-w="${esc(w)}">${esc(w)}</span>`).join("、") || "—"}</span></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn" data-act="wanim">▶ Stroke order</button><button class="btn" data-act="wprac">✍️ Practise (outline)</button><button class="btn pri" data-act="wtest">🧠 Test me</button><button class="btn ghost" data-act="wnext">Next →</button></div>
        <div id="wmsg" class="small" style="margin-top:10px">${mast[c[0]] ? "✅ Mastered" : ""}</div></div></div>` : `<div class="card">No characters here yet.</div>`}
    <div class="cgrid" style="margin-top:14px">${list.map(x => `<button class="${mast[x[0]] ? "m" : ""} ${x[0] === WR.sel ? "sel" : ""}" data-ch="${esc(x[0])}" title="${esc(x[1])}">${esc(x[0])}</button>`).join("")}</div>`;
  if (c) wrMode("anim");
  app.oninput = null;
  app.onclick = e => {
    const t = e.target.closest("button"); if (!t) return;
    if (t.dataset.lvl) { WR.lvl = t.dataset.lvl; WR.sel = null; write(); return; }
    if (t.dataset.ch) { WR.sel = t.dataset.ch; write(); return; }
    const a = t.dataset.act;
    if (a === "wanim") wrMode("anim"); if (a === "wprac") wrMode("prac"); if (a === "wtest") wrMode("test");
    if (a === "wnext") { const i = list.findIndex(x => x[0] === WR.sel); WR.sel = list[(i + 1) % list.length][0]; write(); }
  };
}
function wrMode(mode) {
  const el = $("#wr"); if (!el || !window.HanziWriter) return; el.innerHTML = "";
  const ch = WR.sel, msg = $("#wmsg");
  const w = HanziWriter.create(el, ch, { width: 240, height: 240, padding: 12, showOutline: mode !== "test", showCharacter: mode === "anim", strokeAnimationSpeed: 1.1, delayBetweenStrokes: 180, radicalColor: "#c2571a", showHintAfterMisses: mode === "test" ? 3 : 1, highlightOnComplete: true, drawingWidth: 28, charDataLoader: loader });
  if (mode === "anim") { w.animateCharacter(); msg.innerHTML = `Watch the order. The radical is shown in orange.`; }
  else {
    msg.innerHTML = mode === "test" ? "Write it from memory. After 3 misses on a stroke you'll get a hint." : "Trace over the outline, stroke by stroke.";
    w.quiz({ onComplete: s => {
      const mast = store.get("mastered", {}), weak = store.get("weak", {});
      if (mode === "test") { if (s.totalMistakes <= 1) { mast[ch] = 1; delete weak[ch]; msg.innerHTML = `✅ Great: ${s.totalMistakes} mistake(s). Marked as mastered.`; } else { weak[ch] = 1; msg.innerHTML = `${s.totalMistakes} mistakes. Added to "My weak ones". Practise and test again.`; } store.set("mastered", mast); store.set("weak", weak); }
      else msg.innerHTML = `Done with ${s.totalMistakes} mistake(s). Now try <b>Test me</b>.`;
    } });
  }
}

/* ============ GUIDE ============ */
function guide() {
  app.onclick = null; app.oninput = null;
  const blk = (k, w) => `<div style="flex:${w};background:${PART[k].color};color:#fff;border-radius:8px;padding:8px;font-size:12px;min-width:0"><b>${PART[k].nums}</b><br>${PART[k].en.split("·")[1]}</div>`;
  app.innerHTML = `<div class="guide"><h1>Exam guide · new HSK 3</h1>
  <p class="muted" style="margin-top:0">Based on the official “HSK（三级）笔试 考试结构与样题” for the new exam (70 questions in total, about 83 minutes). Listening (Q1–30, ~23 min) isn't covered here.</p>
  <div class="card"><h3 style="margin-top:0">Structure at a glance</h3>
    <div class="small muted">Reading · 30 questions · 30 minutes</div><div style="display:flex;gap:6px;margin:6px 0 12px">${blk("R1", 1)}${blk("R2", 1)}${blk("R3", 1)}</div>
    <div class="small muted">Writing · 10 questions · 20 minutes</div><div style="display:flex;gap:6px;margin-top:6px">${blk("W1", 1)}${blk("W2", 1)}</div>
    <table style="margin-top:14px"><tr><th>Part</th><th>Questions</th><th>What you do</th></tr>
    <tr><td>阅读 一</td><td>31–40</td><td>Two sets of five. Match each sentence to its reply or follow-up from A–F (one option is extra).</td></tr>
    <tr><td>阅读 二</td><td>41–50</td><td>41–45: fill a word into a sentence. 46–50: fill a word into a two-line dialogue. Six word options per set.</td></tr>
    <tr><td>阅读 三</td><td>51–60</td><td>51–56: one short text, one ★ question, three options. 57–60: two longer passages with two questions each.</td></tr>
    <tr><td>书写 一</td><td>61–65</td><td>Write the character for the pinyin in brackets, e.g. 咱们（yě）打出租车吧 → 也. Characters come from the 250-character handwriting list.</td></tr>
    <tr><td>书写 二</td><td>66–70</td><td>Look at a picture and write a sentence using the given word, e.g. 羽毛球 → 她每周末都去打羽毛球。</td></tr></table>
    <p class="small dim">Changes from the old HSK 3: sentence re-ordering is gone; writing now has a free sentence task; reading Part 3 has passages with several questions; the word list is larger (about 1,000 words for levels 1–3).</p></div>

  <h2>⏱ Time plan for reading (30 min)</h2>
  <div class="card"><svg viewBox="0 0 600 70" width="100%" role="img" aria-label="Time plan: Part 1 8 minutes, Part 2 8 minutes, Part 3 12 minutes, check 2 minutes">
    <rect x="0" y="10" width="160" height="34" rx="6" fill="#3b6fd8"/><text x="80" y="32" fill="#fff" font-size="13" text-anchor="middle">Part 1 · 8 min</text>
    <rect x="164" y="10" width="160" height="34" rx="6" fill="#7a4fd0"/><text x="244" y="32" fill="#fff" font-size="13" text-anchor="middle">Part 2 · 8 min</text>
    <rect x="328" y="10" width="232" height="34" rx="6" fill="#0f8a8a"/><text x="444" y="32" fill="#fff" font-size="13" text-anchor="middle">Part 3 · 12 min</text>
    <rect x="564" y="10" width="36" height="34" rx="6" fill="#9aa3b5"/><text x="582" y="32" fill="#fff" font-size="11" text-anchor="middle">2′</text>
    <text x="0" y="62" font-size="11" fill="#8a93a5">0:00</text><text x="160" y="62" font-size="11" fill="#8a93a5">8:00</text><text x="324" y="62" font-size="11" fill="#8a93a5">16:00</text><text x="556" y="62" font-size="11" fill="#8a93a5">28:00</text></svg>
    <p class="small">Never leave a blank: wrong answers cost nothing. If a question takes more than about 90 seconds, flag it, guess, and move on.</p></div>

  <h2>📖 Reading strategies</h2>
  <div class="grid g3">
   <div class="card"><h3 style="margin-top:0;color:var(--r1)">Part 1 · Matching</h3><ul>
    <li>Find the <b>question word</b> first: 去哪儿 needs a place, 怎么没来 needs a reason (因为…), 几点 needs a time.</li>
    <li>Match <b>shared words</b>: 箱子 ↔ 箱子, 借 ↔ 还给我, 饿 ↔ 吃东西.</li>
    <li>Questions pair with answers, thanks with 不客气, apologies with 没关系, invitations with 好啊 or 不好意思….</li>
    <li>Do the easy ones first and cross out used letters. The last one left is often the extra option.</li></ul></div>
   <div class="card"><h3 style="margin-top:0;color:var(--r2)">Part 2 · Word fill</h3><ul>
    <li>Decide the <b>word class</b> the blank needs: after 很 or 太 → adjective; after 的 → noun; before an object → verb.</li>
    <li>Know the fixed pairs: 对…感兴趣 / 有兴趣, 关心 + person, 一直…到…, 越来越 + adj., 除了…还…, 只要…就….</li>
    <li>In dialogues, B's reply often contains the clue (担心 → 放心; 难 → 其实很简单).</li>
    <li>Tap new words during drills. Most mistakes here are vocabulary, so the Level 3 word list is your best investment.</li></ul></div>
   <div class="card"><h3 style="margin-top:0;color:var(--r3)">Part 3 · Comprehension</h3><ul>
    <li>Read the <b>★ question first</b>, then scan the text for it.</li>
    <li>Turn-around words change the answer: 本来/打算…<b>可是</b>…, 以前…<b>现在</b>…, 虽然…<b>但是</b>….</li>
    <li>Watch distractors that reuse words from the text but change the meaning: 以前 vs 以后, 不太高 vs 很高, departure time vs arrival time.</li>
    <li>For numbers, do the arithmetic: 两只猫和一只狗 = 3 animals; 一米七 is a height, not a weight.</li></ul></div>
  </div>

  <h2>✍️ Writing strategies</h2>
  <div class="grid g2">
   <div class="card"><h3 style="margin-top:0;color:var(--w1)">Part 1 · Character from pinyin</h3>
    <p>Use the whole sentence: the word around the blank tells you the character (（fù）习 → 复习 → 复).</p>
    <p><b>Classic traps</b></p>
    <div class="ex">礻(礼) vs 衤(被) · 冫(凉、冰) vs 氵(河、渴) · 己 vs 已 · 末 vs 未</div>
    <div class="ex">饣 food (饺、饮、饱) · 讠 speech (讲、语、说) · 扌 hand (把、换、打) · 忄 heart (怕、快)</div>
    <p>Practise the 250 characters in <a href="#write">Handwriting</a> until each one passes <b>Test me</b>.</p></div>
   <div class="card"><h3 style="margin-top:0;color:var(--w2)">Part 2 · Picture + word → sentence</h3>
    <p>A short, correct sentence beats a long one with mistakes. Use a safe template:</p>
    <div class="ex">Subject + time + place + verb + object。<br>他 每天早上 在公园 跑步。</div>
    <div class="ex">Subject + 正在 + verb + object + 呢。<br>她正在打扫房间呢。</div>
    <div class="ex">Subject + verb(+object) + verb + 得 + 很 + adj.。<br>她唱歌唱得很好听。</div>
    <div class="ex">这/那 + measure word + noun + 又 + adj. + 又 + adj.。<br>这个西瓜又大又甜。</div>
    <div class="ex">Subject + 把 + object + verb + result。<br>我把房间打扫干净了。</div>
    <p class="small">Checklist: uses the word ✓ · has a subject and a verb ✓ · matches the picture ✓ · ends with 。 ✓</p></div>
  </div>

  <h2>🧩 Grammar you will meet</h2>
  <div class="card"><table><tr><th>Pattern</th><th>Meaning</th><th>Example</th></tr>
   ${[["把 + O + V + result", "do something to an object", "他把房间打扫得很干净。"], ["被 + (agent) + V", "passive", "我的自行车被弟弟骑走了。"], ["A 比 B + adj.", "comparison", "坐地铁比坐出租车便宜。"], ["V + 得 + comment", "how well or how something is done", "她跳舞跳得很漂亮。"], ["越来越 + adj.", "more and more", "天气越来越热。"], ["一边…一边…", "doing two things at once", "一边喝咖啡一边聊天儿。"], ["虽然…但是…", "although … (still)", "虽然很累，但是很高兴。"], ["只要…就…", "as long as …", "只要你努力，就一定能考好。"], ["除了…还…", "besides … also", "除了汉语，他还会说英语。"], ["不但…而且/还…", "not only … but also", "不但快，而且很便宜。"], ["刚…就…", "as soon as", "我刚到家，你就来电话了。"], ["V + 过", "experience", "他小时候在中国住过三年。"], ["V + 着", "continuing state", "他手里拿着一本书。"], ["才 / 就", "later than expected / earlier than expected", "十二点才睡觉 · 六点就出门"]].map(r => `<tr><td class="zh"><b>${esc(r[0])}</b></td><td>${esc(r[1])}</td><td class="zh">${gz(r[2])}</td></tr>`).join("")}
  </table></div>

  <h2>🗓 A 3-week plan</h2>
  <div class="card"><ol>
    <li><b>Day 1:</b> take Test 1 under exam conditions to get your baseline.</li>
    <li><b>Every day:</b> 20 Level 3 flashcards, 10 handwriting characters (pass <b>Test me</b>), one drill set for your weakest part, and redo your mistakes.</li>
    <li><b>Twice a week:</b> one full mock exam (Tests 2–6), then review every wrong answer with the translation.</li>
    <li><b>Final week:</b> retake the tests you scored lowest on and aim for 75+ so you have a buffer on exam day.</li></ol></div>
  <div class="foot">Format source: official HSK (Level 3) written test structure and sample questions for the new HSK. Word and character lists: HSK 3.0 exam syllabus (Nov 2025).</div></div>`;
}

route();
