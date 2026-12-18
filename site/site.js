(() => {
"use strict";
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const RM = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const fmt = (n, d = 0) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const FGR = () => getComputedStyle(document.documentElement).getPropertyValue("--fg-rgb").trim() || "244,244,242";
const GC = () => getComputedStyle(document.documentElement).getPropertyValue("--g").trim() || "#83FC6D";
const usd = n => n >= 1e9 ? "$" + fmt(n / 1e9, 2) + "B" : n >= 1e6 ? "$" + fmt(n / 1e6, 1) + "M" : n >= 1e3 ? "$" + fmt(n / 1e3, 0) + "k" : "$" + fmt(n);

/* ---------- count-up ---------- */
function countUp(el) {
  if (el.dataset.done) return; el.dataset.done = 1;
  const to = parseFloat(el.dataset.count), d = +(el.dataset.dec || 0), pre = el.dataset.pre || "", suf = el.dataset.suf || "";
  if (RM) { el.textContent = pre + fmt(to, d) + suf; return; }
  const t0 = performance.now(), dur = 1600;
  const step = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = pre + fmt(to * e, d) + suf; if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

/* ---------- film intro ---------- */
const hero = $("#hero"), film = $("#film"), caps = $$(".cap");
let revealed = false;
film.addEventListener("loadeddata", () => film.classList.add("ready"));
if (film.readyState >= 2) film.classList.add("ready");
function reveal() {
  if (revealed) return; revealed = true;
  document.body.classList.remove("intro-on");
  caps.forEach(c => c.classList.remove("on"));
  hero.classList.add("revealed", "settled");
  $$(".hero-strip .num").forEach((n, i) => setTimeout(() => countUp(n), 500 + i * 120));
}
function holdLastFrame() { try { film.pause(); if (film.duration) film.currentTime = Math.max(0, film.duration - 0.08); } catch (e) {} }
function startIntro() {
  revealed = false; hero.classList.remove("revealed", "settled");
  document.body.classList.add("intro-on"); caps.forEach(c => c.classList.remove("on"));
  $$(".hero-strip .num").forEach(n => delete n.dataset.done);
  try { film.currentTime = 0; } catch (e) {}
  const p = film.play(); if (p && p.catch) p.catch(() => { holdLastFrame(); reveal(); });
  clearTimeout(startIntro.t); startIntro.t = setTimeout(reveal, 9800);
}
film.addEventListener("timeupdate", () => {
  if (revealed) return;
  const t = film.currentTime; let cur = -1;
  caps.forEach((c, i) => { if (t >= +c.dataset.at) cur = i; });
  caps.forEach((c, i) => c.classList.toggle("on", i === cur && t < 7.3));
  if (t >= 7.5) reveal();
});
film.addEventListener("ended", () => { holdLastFrame(); reveal(); });
$("#skip").addEventListener("click", () => { holdLastFrame(); reveal(); });
$("#replay").addEventListener("click", () => { window.scrollTo({ top: 0, behavior: "smooth" }); startIntro(); });
window.addEventListener("scroll", () => { if (!revealed && window.scrollY > 60) { holdLastFrame(); reveal(); } }, { passive: true });
if (RM) { film.addEventListener("loadeddata", holdLastFrame, { once: true }); reveal(); } else startIntro();

/* ---------- nav ---------- */
const nav = $("#nav");
const onScroll = () => nav.classList.toggle("solid", window.scrollY > 40);
window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
const mb = $("#menuBtn"), mn = $("#mnav");
const setMenu = o => { mb.setAttribute("aria-expanded", o); mn.classList.toggle("open", o); document.body.style.overflow = o ? "hidden" : ""; };
mb.addEventListener("click", () => setMenu(mb.getAttribute("aria-expanded") !== "true"));
$$("#mnav a").forEach(a => a.addEventListener("click", () => setMenu(false)));
window.addEventListener("keydown", e => { if (e.key === "Escape") { setMenu(false); closeViewer(); } });

/* ---------- theme ---------- */
$("#themeBtn").addEventListener("click", () => {
  const d = document.documentElement, t = d.dataset.theme === "light" ? "dark" : "light";
  d.dataset.theme = t; try { const u = new URL(location.href); u.searchParams.set("theme", t); history.replaceState(null, "", u); } catch (e) {}
  if (metricsDrawn) updateMetric();
  if (typeof showStory === "function") showStory(storyI);
  if (typeof renderPills === "function" && metricsDrawn) renderPills(), updateMetric();
  try { const f = $("#appFrame"); f.contentWindow.document.documentElement.dataset.theme = t; f.contentWindow.location.reload(); } catch (e) {}
  setFull();
});
function setFull() { const v = ($("#featUrl") && $("#featUrl").textContent.split("/")[1]) || "today"; const o = $("#featOpen"); if (o) o.href = "portal/index.html?theme=" + document.documentElement.dataset.theme + "#" + v; }

/* ---------- reveal on scroll ---------- */
$$(".sec-head, .app-shell, .metrics, .arch, .story, .tam, .grow, .people, .docs, .dr").forEach(el => el.classList.add("reveal"));
const io = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  e.target.classList.add("in");
  $$(".num[data-count]", e.target).forEach(countUp);
  if (e.target.classList.contains("arch")) e.target.classList.add("in");
  io.unobserve(e.target);
}), { threshold: 0.12 });
$$(".reveal").forEach(el => io.observe(el));
setTimeout(() => $$(".reveal").forEach(el => { const r = el.getBoundingClientRect(); if (r.top < innerHeight) el.classList.add("in"); }), 50);

/* ---------- METRICS ---------- */
const Q = ["Q1 '24","Q2 '24","Q3 '24","Q4 '24","Q1 '25","Q2 '25","Q3 '25","Q4 '25","Q1 '26","Q2 '26","Q3 '26","Q4 '26"];
const committedCum = [2.1,4.0,6.8,9.5,12.9,16.4,20.8,24.9,29.6,34.1,38.7,42.6];
const dealsCum = [2,4,6,8,11,13,16,19,22,25,28,31];
const M = [
  { k: "cap", g: "fin", label: "Capital committed", type: "area", data: committedCum, f: v => "$" + fmt(v, 1) + "M", unit: "cumulative", note: "Cumulative member commitments across all single-deal vehicles." },
  { k: "tvpi", g: "fin", label: "Net TVPI", type: "line", base: 1, data: [1.00,1.02,1.05,1.08,1.12,1.18,1.24,1.31,1.38,1.46,1.55,1.62], f: v => fmt(v, 2) + "x", note: "Total value to paid-in capital, after fees and carry. Above 1.0x means members are ahead." },
  { k: "dpi", g: "fin", label: "DPI", type: "area", data: [0,0,0,0,0.02,0.04,0.06,0.09,0.12,0.18,0.31,0.36], f: v => fmt(v, 2) + "x", note: "Cash actually returned per dollar paid in. The Cobalt Health exit drove the Q3 '26 step." },
  { k: "mem", g: "fin", label: "Members", type: "bar", data: [180,260,340,430,520,610,720,830,940,1040,1150,1240], f: v => fmt(v), note: "Verified accredited members, nearly all directors and above at Fortune 500 or peer firms." },
  { k: "deals", g: "ops", label: "Deals closed", type: "bar", data: dealsCum.map((v, i) => i ? v - dealsCum[i - 1] : v), total: 31, f: v => fmt(v), note: "Single-deal vehicles closed per quarter. 31 since inception." },
  { k: "days", g: "ops", label: "Days to close", type: "line", lower: true, data: [41,38,34,30,27,24,21,19,17,15,14,12], f: v => fmt(v) + " days", note: "From deal launch to final close. Automated documents and KYC cut it by 71%." },
  { k: "cpd", g: "ops", label: "Back-office cost per deal", type: "line", lower: true, data: [14.2,13.1,11.8,10.4,9.0,8.1,7.2,6.3,5.6,5.0,4.6,4.2], f: v => "$" + fmt(v, 1) + "k", note: "All-in admin, filings, KYC and counsel review. Outsourced SPV admin runs about $10k–$14.5k per deal." },
  { k: "auto", g: "ops", label: "Automation rate", type: "area", data: [38,44,51,57,63,68,73,78,82,86,89,91], f: v => fmt(v) + "%", max: 100, note: "Share of back-office tasks completed by agents with no manual rework." },
];
let mGroup = "fin", mKey = "cap", mRange = 12;
const chartEl = $("#mChart");
const tip = document.createElement("div"); tip.className = "tip"; chartEl.appendChild(tip);
function cssVar(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }

function renderPills() {
  $("#mPills").innerHTML = M.filter(m => m.g === mGroup).map(m => `<button data-k="${m.k}" class="${m.k === mKey ? "on" : ""}">${m.label}</button>`).join("");
  $$("#mPills button").forEach(b => b.onclick = () => { mKey = b.dataset.k; updateMetric(); });
  $("#mGrid").innerHTML = M.filter(m => m.g === mGroup).map(m => {
    const d = m.data; return `<div class="mc ${m.k === mKey ? "on" : ""}" data-k="${m.k}" tabindex="0"><p>${m.label}</p><b class="num">${m.f(m.total || d[d.length - 1])}</b>${spark(d, m.lower)}</div>`;
  }).join("");
  $$("#mGrid .mc").forEach(c => { c.onclick = () => { mKey = c.dataset.k; updateMetric(); }; c.onkeydown = e => { if (e.key === "Enter") c.click(); }; });
}
function spark(d, lower) {
  const w = 200, h = 30, mn = Math.min(...d), mx = Math.max(...d), sx = i => i / (d.length - 1) * w, sy = v => h - 3 - (v - mn) / ((mx - mn) || 1) * (h - 6);
  const p = d.map((v, i) => (i ? "L" : "M") + sx(i).toFixed(1) + "," + sy(v).toFixed(1)).join("");
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="${p}" fill="none" stroke="${GC()}" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>`;
}
function animateNumber(el, from, to, f) {
  if (RM) { el.textContent = f(to); return; }
  const t0 = performance.now(), dur = 900;
  const st = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = f(from + (to - from) * e); if (k < 1) requestAnimationFrame(st); };
  requestAnimationFrame(st);
}
let lastBig = 0;
function updateMetric() {
  const m = M.find(x => x.k === mKey);
  $$("#mPills button").forEach(b => b.classList.toggle("on", b.dataset.k === mKey));
  $$("#mGrid .mc").forEach(b => b.classList.toggle("on", b.dataset.k === mKey));
  const d = m.data.slice(-mRange), labels = Q.slice(-mRange);
  const last = m.total && mRange === 12 ? m.total : (m.type === "bar" && m.k === "deals" ? d.reduce((a, b) => a + b, 0) : d[d.length - 1]);
  $("#mLabel").textContent = m.label + (m.k === "deals" ? (mRange === 12 ? " · since inception" : ` · last ${mRange / 4 === 1 ? "year" : mRange / 4 + " years"}`) : "");
  animateNumber($("#mBig"), lastBig && m.k === updateMetric.prev ? lastBig : 0, last, m.f); lastBig = last; updateMetric.prev = m.k;
  const first = d[0], chg = m.k === "deals" ? null : (d[d.length - 1] - first) / (first || 1);
  const dEl = $("#mDelta");
  if (chg === null) dEl.textContent = `${fmt(d[d.length - 1])} closed in ${labels[labels.length - 1]}`;
  else if (first === 0) dEl.textContent = `Up from 0 in ${labels[0]}`;
  else dEl.textContent = `${chg >= 0 ? "▲" : "▼"} ${fmt(Math.abs(chg) * 100, 0)}% vs ${labels[0]}${m.lower ? " · lower is better" : ""}`;
  $("#mNote").textContent = m.note;
  drawChart(m, d, labels);
}
function drawChart(m, d, labels) {
  const W = chartEl.clientWidth || 700, H = chartEl.clientHeight || 340, mg = { t: 16, r: 12, b: 30, l: 48 };
  d3.select(chartEl).select("svg").remove();
  const svg = d3.select(chartEl).insert("svg", ":first-child").attr("viewBox", `0 0 ${W} ${H}`);
  const G = cssVar("--g") || "#83FC6D";
  const x = m.type === "bar" ? d3.scaleBand().domain(labels).range([mg.l, W - mg.r]).padding(0.38) : d3.scalePoint().domain(labels).range([mg.l + 6, W - mg.r - 6]);
  const lo = m.base ? Math.min(0.9, d3.min(d)) : 0, hi = m.max || d3.max(d) * 1.12;
  const y = d3.scaleLinear().domain([lo, hi]).nice(5).range([H - mg.b, mg.t]);
  const defs = svg.append("defs"), gid = "ga" + m.k;
  const lg = defs.append("linearGradient").attr("id", gid).attr("x1", 0).attr("x2", 0).attr("y1", 0).attr("y2", 1);
  lg.append("stop").attr("offset", "0%").attr("stop-color", G).attr("stop-opacity", .22);
  lg.append("stop").attr("offset", "100%").attr("stop-color", G).attr("stop-opacity", 0);
  svg.append("g").attr("class", "axis").attr("transform", `translate(${mg.l - 8},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W - mg.l - mg.r + 8)).tickFormat(v => m.f(v).replace(" days", "d"))).call(g => g.select(".domain").remove()).call(g => g.selectAll("line").attr("stroke", "rgba(" + FGR() + ",.07)"));
  const step = Math.ceil(labels.length / (W < 520 ? 4 : 12));
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - mg.b + 8})`).call(d3.axisBottom(x).tickSize(0).tickValues(labels.filter((_, i) => i % step === 0 || i === labels.length - 1))).call(g => g.select(".domain").remove());
  const cx = i => m.type === "bar" ? x(labels[i]) + x.bandwidth() / 2 : x(labels[i]);
  if (m.base) svg.append("line").attr("x1", mg.l).attr("x2", W - mg.r).attr("y1", y(m.base)).attr("y2", y(m.base)).attr("stroke", "rgba(" + FGR() + ",.35)").attr("stroke-dasharray", "3 4");
  if (m.base) svg.append("text").attr("x", W - mg.r).attr("y", y(m.base) - 6).attr("text-anchor", "end").attr("class", "axis").style("font-family", "Geist Mono").style("font-size", "10px").style("fill", "rgba(" + FGR() + ",.45)").text("1.0x break-even");
  if (m.type === "bar") {
    svg.append("g").selectAll("rect").data(d).join("rect").attr("x", (v, i) => x(labels[i])).attr("width", x.bandwidth()).attr("rx", 3)
      .attr("y", H - mg.b).attr("height", 0).attr("fill", (v, i) => i === d.length - 1 ? G : "rgba(" + FGR() + ",.16)")
      .transition().duration(RM ? 0 : 900).delay((v, i) => RM ? 0 : i * 45).ease(d3.easeCubicOut).attr("y", v => y(v)).attr("height", v => y(lo) - y(v));
  } else {
    const line = d3.line().x((v, i) => cx(i)).y(v => y(v)).curve(d3.curveMonotoneX);
    if (m.type === "area") svg.append("path").datum(d).attr("fill", `url(#${gid})`).attr("d", d3.area().x((v, i) => cx(i)).y0(y(lo)).y1(v => y(v)).curve(d3.curveMonotoneX)).style("opacity", 0).transition().duration(RM ? 0 : 900).style("opacity", 1);
    const p = svg.append("path").datum(d).attr("fill", "none").attr("stroke", G).attr("stroke-width", 2).attr("d", line);
    const L = p.node().getTotalLength();
    if (!RM) p.attr("stroke-dasharray", L).attr("stroke-dashoffset", L).transition().duration(1200).ease(d3.easeCubicOut).attr("stroke-dashoffset", 0);
    svg.append("circle").attr("cx", cx(d.length - 1)).attr("cy", y(d[d.length - 1])).attr("r", 4).attr("fill", G).style("filter", "drop-shadow(0 0 6px rgba(131,252,109,.8))");
  }
  const hair = svg.append("line").attr("y1", mg.t).attr("y2", H - mg.b).attr("stroke", "rgba(" + FGR() + ",.25)").style("opacity", 0);
  const dot = svg.append("circle").attr("r", 5).attr("fill", cssVar("--bg")).attr("stroke", G).attr("stroke-width", 2).style("opacity", 0);
  svg.append("rect").attr("x", mg.l).attr("y", mg.t).attr("width", W - mg.l - mg.r).attr("height", H - mg.t - mg.b).attr("fill", "transparent")
    .on("pointermove", ev => {
      const [px] = d3.pointer(ev); let bi = 0, bd = 1e9;
      d.forEach((v, i) => { const dd = Math.abs(cx(i) - px); if (dd < bd) { bd = dd; bi = i; } });
      hair.attr("x1", cx(bi)).attr("x2", cx(bi)).style("opacity", 1);
      dot.attr("cx", cx(bi)).attr("cy", y(d[bi])).style("opacity", 1);
      tip.innerHTML = `<span>${labels[bi]}</span><b>${m.f(d[bi])}</b>`;
      const r = chartEl.getBoundingClientRect(), sc = r.width / W;
      let lx = cx(bi) * sc + 14; if (lx > r.width - 140) lx = cx(bi) * sc - 150;
      tip.style.left = lx + "px"; tip.style.top = Math.max(0, y(d[bi]) * sc - 30) + "px"; tip.style.opacity = 1;
    })
    .on("pointerleave", () => { hair.style("opacity", 0); dot.style("opacity", 0); tip.style.opacity = 0; });
}
$$("#mGroup button").forEach(b => b.onclick = () => { $$("#mGroup button").forEach(x => x.classList.toggle("on", x === b)); mGroup = b.dataset.g; mKey = M.find(m => m.g === mGroup).k; renderPills(); updateMetric(); });
$$("#mRange button").forEach(b => b.onclick = () => { $$("#mRange button").forEach(x => x.classList.toggle("on", x === b)); mRange = +b.dataset.r; updateMetric(); });
renderPills();
let metricsDrawn = false;
new IntersectionObserver((es, o) => { if (es[0].isIntersecting && !metricsDrawn) { metricsDrawn = true; updateMetric(); o.disconnect(); } }, { threshold: 0.2 }).observe($(".metrics"));
let rz; window.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { if (metricsDrawn) { const m = M.find(x => x.k === mKey); drawChart(m, m.data.slice(-mRange), Q.slice(-mRange)); } }, 200); });

/* ---------- ARCHITECTURE ---------- */
const LANES = [
  { k: "ir", n: "Investor relations", ex: 1, d: "Writes the daily feed, quarterly letters and answers member questions from ledgers and documents.", auto: [["Daily digest, 1,240 members", 1], ["Personalized quarterly letters", 6], ["Member Q&A answered", 37]], human: ["Mass communications before send"], kpi: [["Median answer time", "3.2 min"], ["Answers with a cited source", "100%"]] },
  { k: "bk", n: "Bookkeeping & reporting", ex: 2, d: "Matches wires, accrues fees, posts series ledgers and produces capital account statements and marks.", auto: [["Wires matched to commitments", 14], ["Fee accruals posted", 31], ["Capital statements produced", 1240]], human: ["Valuation marks above a 15% move"], kpi: [["Close of books", "Day 3"], ["Unreconciled items", "0"]] },
  { k: "cp", n: "Compliance", ex: 3, d: "Screens sanctions and politically exposed persons, enforces holder limits, checks employer conflicts and drafts filings.", auto: [["Sanctions / PEP re-screens", 1240], ["Employer conflict checks", 52], ["Holder-limit checks", 3]], human: ["Form D and state notice filings", "Any conflict flag"], kpi: [["Filing deadlines missed", "0"], ["Avg. KYC time", "6 min"]] },
  { k: "fa", n: "Fund administration", ex: 4, d: "Runs allocations, capital calls, escrow tracking, distribution waterfalls and K-1 data packages.", auto: [["Allocation checks", 3], ["Capital-call notices", 212], ["K-1 packages prepared", 6]], human: ["Every outbound wire"], kpi: [["Distribution accuracy", "100%"], ["K-1 target", "Mar 15"]] },
  { k: "lg", n: "Legal & documents", ex: 5, d: "Generates subscription and operating agreements from the term sheet and diffs every draft against it.", auto: [["Document sets generated", 3], ["Term-sheet diffs", 9], ["E-sign packets tracked", 186]], human: ["Counsel sign-off on every set"], kpi: [["Docs to signature", "48 hrs"], ["Counsel hours per deal", "3.5"]] },
];
const EXP = ["Deal analyst", "Investor relations", "Bookkeeping", "Compliance", "Fund admin", "Legal docs"];
const svgNS = "http://www.w3.org/2000/svg";
const S = $("#archSvg");
const el = (t, a = {}, p = S) => { const e = document.createElementNS(svgNS, t); for (const k in a) e.setAttribute(k, a[k]); p.appendChild(e); return e; };
function node(x, y, w, h, title, sub, cls = "", rx = 14) {
  const g = el("g", { class: "nd " + cls, transform: `translate(${x},${y})` });
  el("rect", { width: w, height: h, rx }, g);
  el("text", { x: 20, y: sub ? h / 2 - 3 : h / 2 + 5 }, g).textContent = title;
  if (sub) el("text", { x: 20, y: h / 2 + 17, class: "s" }, g).textContent = sub;
  return g;
}
const wires = el("g"), lanesG = el("g");
const laneY = [36, 136, 236, 336, 436], LH = 72;
const W1 = [], W2 = [], W3 = [], W4 = [];
function wire(d, hot) { const p = el("path", { d, class: "wire draw" + (hot ? " hot" : "") }, wires); const L = p.getTotalLength(); p.style.setProperty("--len", L); return p; }
W1.push(wire("M210 186 C 240 186, 240 280, 270 280"), wire("M210 376 C 240 376, 240 280, 270 280"));
W2.push(wire("M470 280 L 520 280"));
laneY.forEach(ly => { W3.push(wire(`M740 280 C 770 280, 770 ${ly + LH / 2}, 800 ${ly + LH / 2}`)); W4.push(wire(`M1010 ${ly + LH / 2} L 1050 ${ly + LH / 2}`)); });
node(20, 146, 190, 80, "Members", "1,240 VERIFIED");
node(20, 336, 190, 80, "Deal flow", "LEAD INVESTORS · FOUNDERS");
node(270, 240, 200, 80, "Inside Round app", "FEED · DEALS · ASK");
const rg = node(520, 190, 220, 180, "IR-MoE-6 router", "TOP-2 OF 6 EXPERTS", "router");
rg.querySelectorAll("text")[0].setAttribute("y", 40); rg.querySelectorAll("text")[1].setAttribute("y", 60);
const ticks = EXP.map((n, i) => { const tx = 20 + (i % 3) * 62, ty = 86 + Math.floor(i / 3) * 42; const t = el("rect", { x: tx, y: ty, width: 54, height: 30, rx: 6, class: "ex-tick" }, rg); const lb = el("text", { x: tx + 27, y: ty + 19, class: "s", "text-anchor": "middle" }, rg); lb.textContent = n.split(" ")[0].slice(0, 7).toUpperCase(); lb.style.fontSize = "8.5px"; return t; });
const laneNodes = LANES.map((l, i) => { const g = node(800, laneY[i], 210, LH, l.n, "AGENT LANE 0" + (i + 1), "lane"); g.setAttribute("tabindex", 0); g.setAttribute("role", "button"); g.addEventListener("click", () => selectLane(i)); g.addEventListener("keydown", e => { if (e.key === "Enter") selectLane(i); }); return g; });
const gate = node(1050, 36, 135, 472, "Approval", "", "gate", 16);
gate.querySelector("text").setAttribute("y", 40);
const gsub = el("text", { x: 20, y: 60, class: "s" }, gate); gsub.textContent = "HUMAN GATE";
["Bank wires", "SEC EDGAR", "State notices", "KYC vendor", "E-signature", "Ledger", "Member email"].forEach((s, i) => { const t = el("text", { x: 20, y: 130 + i * 44, class: "s" }, gate); t.textContent = "→ " + s.toUpperCase(); t.style.fontSize = "9.5px"; });
const pulses = el("g");
let tasks = 4812, waiting = 7, selLane = 0;
$("#lvTasks").textContent = fmt(tasks); $("#lvWait").textContent = waiting;
function selectLane(i) {
  selLane = i; laneNodes.forEach((g, j) => g.classList.toggle("on", j === i));
  W3.forEach((w, j) => w.classList.toggle("hot", j === i)); W4.forEach((w, j) => w.classList.toggle("hot", j === i));
  const l = LANES[i];
  $("#archDetail").innerHTML = `<div><p class="k">Lane 0${i + 1} · expert: ${EXP[l.ex]}</p><h4>${l.n}</h4><p style="color:var(--fg-2);font-size:14px">${l.d}</p></div>
  <div><p class="k">Automated today</p><ul>${l.auto.map(a => `<li>${a[0]}<i>${fmt(a[1])} ✓</i></li>`).join("")}</ul></div>
  <div><p class="k">Waits for a person</p><ul>${l.human.map(h => `<li>${h}<i class="w">approval</i></li>`).join("")}${l.kpi.map(k => `<li>${k[0]}<i>${k[1]}</i></li>`).join("")}</ul></div>`;
}
selectLane(0);
function chain(paths) { return paths.map(p => ({ p, L: p.getTotalLength() })); }
function firePulse() {
  const lane = Math.random() < 0.55 ? selLane : Math.floor(Math.random() * 5);
  const src = Math.random() < 0.7 ? 0 : 1;
  const segs = chain([W1[src], W2[0], W3[lane], W4[lane]]);
  const c = el("circle", { r: 3.2, class: "pulse" }, pulses);
  c.style.filter = "drop-shadow(0 0 5px rgba(131,252,109,.9))";
  const total = segs.reduce((a, s) => a + s.L, 0), speed = 0.42, t0 = performance.now(), stop = Math.random() < 0.12;
  let lit = false;
  const st = t => {
    let dist = (t - t0) * speed;
    if (dist >= total) { c.remove(); tasks++; $("#lvTasks").textContent = fmt(tasks); if (stop) { waiting++; $("#lvWait").textContent = waiting; } return; }
    let acc = 0;
    for (let si = 0; si < segs.length; si++) {
      const s = segs[si];
      if (dist <= acc + s.L) {
        const pt = s.p.getPointAtLength(dist - acc); c.setAttribute("cx", pt.x); c.setAttribute("cy", pt.y);
        if (si === 2 && !lit) { lit = true; const a = LANES[lane].ex, b = src === 1 ? 0 : (a === 1 ? 2 : 1); [a, b].forEach(k => { ticks[k].classList.add("on"); setTimeout(() => ticks[k].classList.remove("on"), 520); }); }
        break;
      }
      acc += s.L;
    }
    requestAnimationFrame(st);
  };
  requestAnimationFrame(st);
}
let archOn = false;
new IntersectionObserver(es => { archOn = es[0].isIntersecting; }, { threshold: 0.05 }).observe($(".arch"));
if (!RM) setInterval(() => { if (archOn && !document.hidden) firePulse(); }, 420);
setInterval(() => { if (!archOn) return; if (waiting > 3 && Math.random() < 0.35) { waiting--; $("#lvWait").textContent = waiting; } $("#lvLat").textContent = (0.7 + Math.random() * 0.5).toFixed(1) + " ms"; }, 2200);

/* ---------- STORIES ---------- */
const STORIES = [
  { k: "health", n: "Healthcare", img: "assets/ind-health.jpg", co: "Cobalt Health", tag: "Realized · Care navigation AI", h: "Bought at $45M.<br>Sold at $180M.", d: "Members backed Cobalt's Series A in 2021, when its AI care-navigation tool served two regional health plans. A national insurer acquired it in August 2026; 90% of proceeds have been paid and the 10% escrow releases in February 2027.", kv: [["$45M", "Entry post-money"], ["3.4x", "Net multiple"], ["4.9 yrs", "Hold"]], edge: "Three members ran benefits and claims operations at large insurers. Their reference calls turned up the buyer before the company did.", who: "Member edge · simulated", lesson: "<b>What we learned:</b> operator references were worth more than the data room.", path: [45, 45, 96, 96, 180] },
  { k: "climate", n: "Climate & energy", img: "assets/ind-climate.jpg", co: "Sable Grid", tag: "Unrealized · Grid storage software", h: "Contracted backlog,<br>not promises.", d: "Sable Grid's software dispatches grid-scale batteries. Members joined the Series B at $120M post; the October 2026 Series C priced at $310M after a 2.1 GWh Texas utility contract.", kv: [["$120M", "Entry post-money"], ["2.4x", "Net mark"], ["3.6 yrs", "Hold"]], edge: "A utility CFO in the group modeled the contract economics; the investment committee sized the allocation on her numbers.", who: "Member edge · simulated", lesson: "<b>What we watch:</b> interconnection queues and the next two contract renewals.", path: [120, 120, 180, 180, 310] },
  { k: "logistics", n: "Logistics & robotics", img: "assets/ind-logistics.jpg", co: "Meridian Labs", tag: "Unrealized · Industrial AI vision", h: "Robots that see<br>the warehouse.", d: "Meridian's vision system lets warehouse robots pick mixed inventory. The September 2026 Series B priced at $140M against a $85M entry. Not every logistics bet worked: Orbital Freight is marked at 0.55x after a down round.", kv: [["$85M", "Entry post-money"], ["1.6x", "Net mark"], ["2.5 yrs", "Hold"]], edge: "Supply-chain leaders from three retailers ran a blind pilot scorecard before members committed.", who: "Member edge · simulated", lesson: "<b>What we learned:</b> marketplace models (Orbital) were more cyclical than software models (Meridian).", path: [85, 85, 110, 110, 140] },
  { k: "fintech", n: "Fintech", img: "assets/ind-fintech.jpg", co: "Kestrel Pay", tag: "Realized · B2B payments", h: "A CFO tool,<br>chosen by CFOs.", d: "Kestrel automates supplier payments for mid-market finance teams. Members invested at the Series A in 2022; a payments network acquired it in 2025.", kv: [["$38M", "Entry post-money"], ["2.8x", "Net multiple"], ["3.1 yrs", "Hold"]], edge: "Eleven members were finance leaders at companies already on Kestrel's waitlist; four became design partners.", who: "Member edge · simulated", lesson: "<b>What we learned:</b> member-customers shortened diligence but required a strict conflict screen.", path: [38, 38, 61, 61, 120] },
  { k: "ai", n: "AI infrastructure", img: "assets/ind-ai.jpg", co: "Arclight Compute", tag: "Unrealized · Inference scheduling", h: "Cheaper inference,<br>measured in watts.", d: "Arclight schedules AI inference across data centers to cut energy cost per query. Members joined the Series B at $210M; a strategic investor led the Series C at $640M in 2026.", kv: [["$210M", "Entry post-money"], ["2.7x", "Net mark"], ["1.8 yrs", "Hold"]], edge: "Data center and IT infrastructure executives benchmarked Arclight against their own GPU bills.", who: "Member edge · simulated", lesson: "<b>What we watch:</b> customer concentration in the top three cloud buyers.", path: [210, 210, 330, 330, 640] },
];
let storyI = 0;
$("#indTabs").innerHTML = STORIES.map((s, i) => `<button role="tab" data-i="${i}" class="${i ? "" : "on"}">${s.n}</button>`).join("");
$$("#indTabs button").forEach(b => b.onclick = () => showStory(+b.dataset.i));
function showStory(i) {
  storyI = i; const s = STORIES[i];
  $$("#indTabs button").forEach(b => b.classList.toggle("on", +b.dataset.i === i));
  $("#story").innerHTML = `<div class="story-img"><img src="${s.img}" alt="${s.n} — cinematic still"><span class="cap2">${s.n} · ${s.co} · simulated company</span></div>
  <div class="story-txt"><span class="tag">${s.tag}</span><h3>${s.h}</h3><p class="d">${s.d}</p>
  <div class="kv">${s.kv.map(k => `<div><b class="num">${k[0]}</b><span>${k[1]}</span></div>`).join("")}</div>
  <p class="edge">${s.edge}<span>${s.who}</span></p>
  <div class="mini-line" aria-label="Valuation path">${valPath(s.path)}</div>
  <p class="lesson">${s.lesson}</p></div>`;
  const img = $("#story img"); const on = () => requestAnimationFrame(() => img.classList.add("in"));
  if (img.complete) on(); else img.onload = on;
}
function valPath(p) {
  const w = 500, h = 70, mx = Math.max(...p), sx = i => 6 + i / (p.length - 1) * (w - 12), sy = v => h - 10 - v / mx * (h - 24);
  let d = ""; p.forEach((v, i) => { d += (i ? "H" + sx(i) + "V" : "M" + sx(i) + ",") + sy(v); });
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><path d="${d}" fill="none" stroke="${GC()}" stroke-width="1.5" vector-effect="non-scaling-stroke"/>${p.map((v, i) => `<circle cx="${sx(i)}" cy="${sy(v)}" r="2.5" fill="${GC()}"/>`).join("")}<text x="6" y="${h - 1}" font-family="Geist Mono" font-size="10" fill="rgba(${FGR()},.4)">ENTRY $${p[0]}M</text><text x="${w - 6}" y="${h - 1}" text-anchor="end" font-family="Geist Mono" font-size="10" fill="rgba(${FGR()},.4)">LATEST $${p[p.length - 1]}M</text></svg>`;
}
showStory(0);


/* ---------- USE CASES (public facts, illustrative member positions) ---------- */
const CASE_IDS = ["spx", "anth", "coh", "oai"];
const CASES = [
  { n: "SpaceX", img: "assets/case-space.jpg", tag: "Public since June 2026 · Launch, Starlink, xAI",
    h: "Entered at $1T.<br><span class=\"mute\">Listed at $1.77T.</span>",
    d: "SpaceX merged with xAI in February 2026 at a combined $1 trillion valuation. On June 11 it priced the largest IPO on record at $135 a share, raising $75 billion at a $1.77 trillion valuation; shares closed the first day at $160.95, about $2.1 trillion.",
    kv: [["$1T", "Illustrative entry · Feb 2026"], ["1.77x", "Gross at IPO price"], ["6 mo", "Pre-IPO lock-up, staggered"]],
    steps: [["Review", "Secondary block in a single-asset vehicle. Ask explains transfer limits, fees and lock-up terms."], ["Commit", "Accreditation check, subscription e-sign and wire in one flow."], ["Track", "Feed follows the S-1, pricing day and the lock-up calendar."], ["Exit", "After lock-up the vehicle sells or distributes shares in kind; the K-1 is generated automatically."]],
    edge: "Members in aerospace, satellite telecom and defense supply chains can pressure-test launch cadence and Starlink unit economics.",
    lesson: "<b>What to watch:</b> the debut rally put SpaceX at about 118 times sales, and Morningstar estimated fair value near $780 billion.",
    path: [1000, 1000, 1770, 2100], lab: ["$1.0T", "$2.1T"],
    src: [["Reuters, IPO pricing", "https://www.reuters.com/world/musks-spacex-prices-record-75-billion-ipo-135-share-2026-06-11"], ["SpaceX, IPO closing", "https://ir.spacex.com/updates/releases-details/2026/Space-Exploration-Technologies-Corp--Announces-Closing-of-Initial-Public-Offering-Including-Full-Exercise-of-Underwriters-Option-to-Purchase-Additional-Shares-2026-RgoR-Y1Vwh/"], ["Reuters, debut and valuation", "https://www.reuters.com/legal/transactional/after-record-ipo-musks-spacex-faces-next-test-market-debut-2026-06-12/"], ["xAI merger and lock-up terms", "https://en.wikipedia.org/wiki/Initial_public_offering_of_SpaceX"]] },
  { n: "Anthropic", img: "assets/case-lab.jpg", tag: "Public since November 2026 · Claude",
    h: "Series G to<br><span class=\"mute\">first trading day.</span>",
    d: "Anthropic raised $30 billion at a $380 billion post-money valuation in February 2026, then $65 billion at $965 billion in May. It listed on Nasdaq on November 19, raising $81.3 billion and debuting at about $2 trillion.",
    kv: [["$380B", "Illustrative entry · Series G"], ["5.3x", "Gross at debut value"], ["9 mo", "Entry to listing"]],
    steps: [["Review", "Allocation in the Series G through a single-deal vehicle, with the memo, risks and terms in the deal room."], ["Commit", "Members choose a check size; the cap table and side letters are drafted automatically."], ["Track", "Series H mark, IPO filing and roadshow news land in the daily feed."], ["Exit", "Shares are held through lock-up, then sold or distributed on a member vote."]],
    edge: "Members who run software, coding and security teams already buy Claude; their own usage data informs conviction.",
    lesson: "<b>What we learned:</b> valuation guidance swung from about $2 trillion to $1.1–1.2 trillion during the roadshow before the shares priced above range. Size positions for that volatility.",
    path: [380, 380, 965, 2000], lab: ["$380B", "$2.0T"],
    src: [["Anthropic, Series G", "https://www.anthropic.com/news/anthropic-raises-30-billion-series-g-funding-380-billion-post-money-valuation"], ["Anthropic, Series H", "https://www.anthropic.com/news/series-h"], ["Reuters, IPO debut", "https://www.reuters.com/technology/anthropics-path-ai-startup-industry-defining-ipo-2026-09-28/"]] },
  { n: "Cohere", img: "assets/case-enterprise.jpg", tag: "Private · Enterprise and sovereign AI",
    h: "The enterprise<br><span class=\"mute\">AI specialist.</span>",
    d: "Cohere raised $500 million at a $6.8 billion valuation in August 2025. On October 29, 2026 it announced the first close of a Series E targeting up to C$7 billion, which it says would value it at C$35.7 billion. Bloomberg put the value before the new money at $20.5 billion.",
    kv: [["$6.8B", "Illustrative entry · Aug 2025"], ["3.0x", "Gross mark at $20.5B"], ["Private", "Exit path open"]],
    steps: [["Review", "Members with regulated-industry roles get first look; Ask compares Cohere with other model vendors."], ["Commit", "Conflict screen runs first for members whose employers are Cohere customers."], ["Track", "Feed follows the Series E closes, acquisitions and government contracts."], ["Exit", "Tender offers and secondary sales are routed to the members' own desk."]],
    edge: "Bank, insurer, telecom and public-sector technology leaders evaluate private-deployment AI for a living and can judge the sovereign AI pitch better than generalists.",
    lesson: "<b>What we watch:</b> the Series E is not fully closed. Inside Round marks at the $20.5 billion pre-money figure, not the larger number that assumes the full raise.",
    path: [6.8, 6.8, 20.5], lab: ["$6.8B", "$20.5B"],
    src: [["Cohere, August 2025 round", "https://cohere.com/blog/august-2025-funding-round"], ["Bloomberg, Series E", "https://www.bloomberg.com/news/articles/2026-10-29/canada-nvidia-back-cohere-in-round-at-over-20-billion-value"], ["Cohere, Series E announcement", "https://www.morningstar.com/news/pr-newswire/20261029to84720/cohere-announces-series-e-fundraise-targeting-cad-7-billion-to-meet-surging-global-demand-for-secure-sovereign-ai"]] },
  { n: "OpenAI", img: "assets/case-compute.jpg", tag: "Private · ChatGPT",
    h: "A trillion-dollar mark,<br><span class=\"mute\">half filled.</span>",
    d: "OpenAI closed $122 billion at an $852 billion post-money valuation in March 2026. In November it closed about $11 billion of a new round at $1.25 trillion, down from an earlier $1.4–1.5 trillion target. Fortune reported on December 16 that the round remains unfilled.",
    kv: [["$852B", "Illustrative entry · Mar 2026"], ["1.47x", "Gross mark at $1.25T"], ["Private", "Exit via tender or IPO"]],
    steps: [["Review", "Ask lays out the structure, the investor rights and how the latest round was priced."], ["Commit", "Minimums, fees and transfer approvals are shown before a member signs."], ["Track", "The feed flags the gap between the headline mark and how much of the round has closed."], ["Exit", "Members are alerted to tender windows and to any IPO filing."]],
    edge: "Members who manage enterprise AI budgets can compare ChatGPT Enterprise adoption and spend across their own companies.",
    lesson: "<b>What we watch:</b> a partly filled round is a soft mark. Inside Round would show the headline value next to a haircut value and flag the difference in the daily feed.",
    path: [852, 852, 1250], lab: ["$852B", "$1.25T"],
    src: [["OpenAI, March 2026 round", "https://openai.com/index/accelerating-the-next-phase-ai/"], ["Reuters, $1.25T round", "https://www.reuters.com/business/openai-secures-11-billion-funding-125-trillion-valuation-bloomberg-news-reports-2026-11-06/"], ["Fortune, round unfilled", "https://fortune.com/2026/12/16/openai-struggles-to-close-funding-round-investors-anthropic-ipo"]] },
];
$("#caseTabs").innerHTML = CASES.map((c, i) => `<button role="tab" data-i="${i}" class="${i ? "" : "on"}">${c.n}</button>`).join("");
$$("#caseTabs button").forEach(b => b.onclick = () => showCase(+b.dataset.i));
function casePath(p, lab) {
  const w = 500, h = 70, mx = Math.max(...p), sx = i => 6 + i / (p.length - 1) * (w - 12), sy = v => h - 10 - v / mx * (h - 24);
  let d = ""; p.forEach((v, i) => { d += (i ? "H" + sx(i) + "V" : "M" + sx(i) + ",") + sy(v); });
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><path d="${d}" fill="none" stroke="${GC()}" stroke-width="1.5" vector-effect="non-scaling-stroke"/>${p.map((v, i) => `<circle cx="${sx(i)}" cy="${sy(v)}" r="2.5" fill="${GC()}"/>`).join("")}<text x="6" y="${h - 1}" font-family="Geist Mono" font-size="10" fill="rgba(${FGR()},.45)">ENTRY ${lab[0]}</text><text x="${w - 6}" y="${h - 1}" text-anchor="end" font-family="Geist Mono" font-size="10" fill="rgba(${FGR()},.45)">LATEST ${lab[1]}</text></svg>`;
}
function showCase(i) {
  const c = CASES[i];
  $$("#caseTabs button").forEach(b => b.classList.toggle("on", +b.dataset.i === i));
  $("#case").innerHTML = `<div class="story-img"><img src="${c.img}" alt="${c.n} use case — cinematic still"><span class="cap2">${c.n} · public figures · illustrative position</span></div>
  <div class="story-txt"><span class="tag">${c.tag}</span><h3>${c.h}</h3><p class="d">${c.d}</p>
  <div class="kv">${c.kv.map(k => `<div><b class="num">${k[0]}</b><span>${k[1]}</span></div>`).join("")}</div>
  <ol class="case-steps">${c.steps.map(s => `<li><b>${s[0]}</b><span>${s[1]}</span></li>`).join("")}</ol>
  <p class="edge">${c.edge}<span>Member edge · illustrative</span></p>
  <div class="mini-line" aria-label="Valuation path">${casePath(c.path, c.lab)}</div>
  <p class="lesson">${c.lesson}</p>
  <p class="case-src">Sources: ${c.src.map(s => `<a href="${s[1]}" target="_blank" rel="noopener">${s[0]}</a>`).join(" · ")}</p>
  <div class="case-cta"><button class="btn solid" id="caseOpen">Open the live deal in the member app →</button><a class="btn" href="portal/index.html?theme=${document.documentElement.dataset.theme}#deals/${CASE_IDS[i]}" target="_blank" rel="noopener">Full screen ↗</a></div></div>`;
  $("#caseOpen").onclick = () => {
    const id = CASE_IDS[i], fb = document.querySelector('#featList button[data-v="deals"]');
    if (fb) { $$("#featList button").forEach(x => x.classList.toggle("on", x === fb)); $("#featUrl").textContent = "insideround.app/deals"; setFull(); }
    try { frame.contentWindow.location.hash = "deals/" + id; } catch (e) { frame.src = "portal/index.html?theme=" + document.documentElement.dataset.theme + "#deals/" + id; }
    document.getElementById("app").scrollIntoView({ behavior: RM ? "auto" : "smooth" });
  };
  const img = $("#case img"); const on = () => requestAnimationFrame(() => img.classList.add("in"));
  if (img.complete) on(); else img.onload = on;
}
showCase(0);

/* ---------- GROWTH ---------- */
const sl = { mem: $("#sMem"), chk: $("#sChk"), freq: $("#sFreq"), fee: $("#sFee") };
function paint(r) { const p = (r.value - r.min) / (r.max - r.min) * 100; r.style.setProperty("--p", p + "%"); }
function growth() {
  const mem = +sl.mem.value, chk = +sl.chk.value, fq = +sl.freq.value, fee = +sl.fee.value / 100;
  Object.values(sl).forEach(paint);
  $("#oMem").textContent = fmt(mem); $("#oChk").textContent = "$" + fmt(chk); $("#oFreq").textContent = fmt(fq, 1); $("#oFee").textContent = fmt(fee * 100, 2).replace(/0$/, "") + "%";
  const cap = mem * chk * fq, raise = 1.5e6, deals = Math.max(1, Math.round(cap / raise)), rev = cap * fee;
  const ops = Math.max(1, Math.ceil(deals / 60)), cost = deals * 3050 + ops * 160000 + 60000, gm = (rev - cost) / rev;
  $("#gMath").innerHTML = `Capital / yr  = ${fmt(mem)} members × $${fmt(chk)} × ${fmt(fq, 1)} deals\n              = <b>${usd(cap)}</b>\nDeals / yr    = ${usd(cap)} ÷ $1.5M avg raise = <b>${fmt(deals)}</b>\nFee revenue   = ${usd(cap)} × ${fmt(fee * 100, 2)}% = <b>${usd(rev)}</b>\nBack office   = ${fmt(deals)} × $3,050 + ${ops} operator${ops > 1 ? "s" : ""} × $160k + $60k\n              = ${usd(cost)}\nGross margin  = <b>${fmt(gm * 100, 0)}%</b>${gm < 0 ? "  (below break-even)" : ""}`;
}
Object.values(sl).forEach(r => r.addEventListener("input", growth)); growth();
const ROAD = [
  { w: "Now · 2026", h: "Founding cohort", p: "Deal-by-deal vehicles for senior operators at Fortune 500 and peer firms.", now: true },
  { w: "2027 · first half", h: "Private edition", p: "White-label platform for corporate alumni networks, executive clubs and family offices." },
  { w: "2027 · second half", h: "Secondaries desk", p: "Member-to-member transfers and tender participation, an earlier path to liquidity." },
  { w: "2028", h: "Multi-deal vehicles", p: "Sector baskets if qualifying venture fund limits rise to $50M and 500 investors, as a House bill proposes." },
  { w: "Timing TBD", h: "International members", p: "UK and EU professionals, subject to local private-placement rules." },
];
$("#road").innerHTML = ROAD.map(r => `<li class="${r.now ? "now" : ""}"><span class="when">${r.w}</span><h4>${r.h}</h4><p>${r.p}</p></li>`).join("");


/* ---------- MEMBER APP ---------- */
const FEATS = [
  ["today", "Today", "Daily briefing: portfolio value, net TVPI, IRR, DPI, the news feed on every holding and what needs you today."],
  ["deals", "Deal room", "Review each open deal on its own: memo, terms, risks, a returns calculator and a guided commit flow."],
  ["portfolio", "Portfolio", "Every past investment, marked and tracked, with cash flows, multiples and company detail."],
  ["ask", "Ask", "Ask anything about a deal or your account. The expert router picks the right specialist and cites sources."],
  ["autopilot", "Autopilot", "Watch the back office run: investor relations, books, compliance, fund admin and legal, with approvals."],
  ["iq", "Venture IQ", "Levels, XP, streaks and lessons that build venture skill toward co-lead and board roles."],
  ["model", "Model lab", "Test the IR-MoE-6 mixture-of-experts model live and see its routing and accuracy."],
  ["research", "Research", "Market landscape, competitor pricing and the securities rules the platform is built on, with sources."],
];
$("#featList").innerHTML = FEATS.map((f, i) => `<button role="tab" data-v="${f[0]}" class="${i ? "" : "on"}"><span class="n">0${i + 1}</span><b>${f[1]}</b><span class="d">${f[2]}</span></button>`).join("");
const frame = $("#appFrame"); frame.src = "portal/index.html?theme=" + document.documentElement.dataset.theme + "#today"; setFull();
$$("#featList button").forEach(b => b.onclick = () => {
  const v = b.dataset.v;
  $$("#featList button").forEach(x => x.classList.toggle("on", x === b));
  $("#featUrl").textContent = "insideround.app/" + v; setFull();
  try { frame.contentWindow.location.hash = v; } catch (e) { frame.src = "portal/index.html#" + v; }
});

/* ---------- PEOPLE ---------- */
const PEOPLE = {
  mgmt: [
    { i: "C", n: "Chad", r: "Founder & Managing Partner", b: "Built a deal-by-deal investing practice for corporate professionals, including the Starbridge syndicate. Chairs the investment committee and sets member standards." },
    { i: "—", n: "Chief Technology & AI Officer", r: "Open seat · search underway", b: "Owns the member app, the IR-MoE-6 model, the automated back office and the audit trail behind every agent action.", open: true },
    { i: "—", n: "Chief Compliance Officer", r: "Open seat · search underway", b: "Owns exempt reporting adviser filings, KYC and AML policy, the employer pre-clearance program and the human approval gate.", open: true },
    { i: "—", n: "Head of Fund Operations", r: "Open seat · search underway", b: "Owns banking, wires, audit readiness, K-1 delivery and oversight of the bookkeeping and fund administration agents.", open: true },
    { i: "—", n: "Head of Member Experience", r: "Open seat", b: "Owns onboarding, Venture IQ programming, member events and the quality bar for every answer the platform sends.", open: true },
    { i: "—", n: "Securities counsel", r: "To be engaged", b: "Reviews structure, fee model, Rule 506(c) marketing and every document set before signature.", open: true },
  ],
  board: [
    { i: "—", n: "Independent Chair", r: "Board · to be appointed", b: "A former public-company CEO or CFO with no economic interest in the platform's deals.", open: true },
    { i: "—", n: "Audit & Risk Chair", r: "Board · to be appointed", b: "Oversees valuation policy, the compliance program and the annual review of AI agent controls.", open: true },
    { i: "C", n: "Chad", r: "Board · Founder seat", b: "Represents management on the board and reports deal flow, member growth and performance quarterly." },
    { i: "OA", n: "Operator Advisory Council", r: "12 seats · Fortune 500 operators", b: "Senior operators by sector (health, energy, supply chain, finance, infrastructure) who pressure-test each deal before launch." },
    { i: "—", n: "Technology & AI Governance Advisor", r: "Advisory seat · to be appointed", b: "Advises on model risk, agent audit trails and provenance of every automated decision.", open: true },
    { i: "MR", n: "Member Representative", r: "Elected annually by members", b: "Brings the member view on fees, communications and conflicts to every board meeting." },
  ],
};
function renderPeople(k) {
  $("#people").innerHTML = PEOPLE[k].map(p => `<button class="pc ${p.open ? "open-seat" : ""}" aria-expanded="false"><span class="mono-av">${p.i}</span><h4>${p.n}</h4><span class="role">${p.r}</span><span class="bio">${p.b}</span><span class="more">Read profile +</span></button>`).join("");
  $$("#people .pc").forEach(c => c.onclick = () => { const o = !c.classList.contains("expanded"); c.classList.toggle("expanded", o); c.setAttribute("aria-expanded", o); c.querySelector(".more").textContent = o ? "Close −" : "Read profile +"; });
}
$$("#peopleSeg button").forEach(b => b.onclick = () => { $$("#peopleSeg button").forEach(x => x.classList.toggle("on", x === b)); renderPeople(b.dataset.p); });
renderPeople("mgmt");

/* ---------- MATERIALS ---------- */
const DOCS = [
  { t: "Investor presentation", d: "Thesis, platform, performance, economics and roadmap. 10 slides.", type: "PDF", size: "pres", date: "Dec 2026", url: "materials/Inside_Round_Investor_Presentation.pdf" },
  { t: "Fact sheet · Q4 2026", d: "One page: platform metrics, sector mix, fees and terms.", type: "PDF", date: "Dec 2026", url: "materials/Inside_Round_Fact_Sheet_Q4_2026.pdf" },
  { t: "Platform blueprint", d: "Full research report: market, rules, architecture, model, pricing.", type: "DOCX", date: "Dec 2026", url: "materials/Inside_Round_Blueprint.docx" },
  { t: "IR-MoE-6 model card", d: "Training data, accuracy on unseen phrasing, limits and guardrails.", type: "PDF", date: "Dec 2026", url: "materials/IR-MoE-6_Model_Card.pdf" },
  { t: "Q4 2026 member letter", d: "Quarterly letter with marks and distributions.", type: "Data room", lock: true },
  { t: "Northwind Robotics deal memo", d: "Investment memo, terms and risk review for the open Series B.", type: "Data room", lock: true },
];
$("#docs").innerHTML = DOCS.map((d, i) => `<div class="doc"><span class="n">0${i + 1}</span><div><h4>${d.t}</h4><p>${d.d}</p></div><span class="meta">${d.type}</span><span class="meta">${d.date || "Restricted"}</span>${d.lock ? `<a class="btn ghost sm" href="#dataroom"><svg width="11" height="12" viewBox="0 0 11 12" aria-hidden="true"><rect x="1" y="5" width="9" height="6.5" rx="1.5" fill="none" stroke="currentColor"/><path d="M3 5V3.5a2.5 2.5 0 015 0V5" fill="none" stroke="currentColor"/></svg> Data room</a>` : `<a class="btn solid sm" href="${d.url}" download>Download <span class="arr">↓</span></a>`}</div>`).join("");

/* ---------- DATA ROOM ---------- */
const DEMO_CODE = "IR-2026";
const FOLDERS = [
  { n: "Corporate", f: [["Certificate of formation", "PDF", "220 KB", "Nov 14", "all"], ["Organization chart", "PDF", "140 KB", "Dec 02", "all"], ["Board minutes · Q4 2026", "PDF", "310 KB", "Dec 10", "counsel"]] },
  { n: "Financials", f: [["Fact sheet · Q4 2026", "PDF", "—", "Dec 17", "all", "materials/Inside_Round_Fact_Sheet_Q4_2026.pdf"], ["Platform operating model", "XLSX", "1.2 MB", "Dec 15", "lp"], ["Q4 2026 member letter", "PDF", "480 KB", "Dec 16", "lp"]] },
  { n: "Deals", f: [["Northwind Robotics · deal memo", "PDF", "2.1 MB", "Dec 12", "lp"], ["Halcyon Bio · deal memo", "PDF", "1.8 MB", "Dec 04", "lp"], ["Ledgerline · term sheet", "PDF", "260 KB", "Dec 09", "lp"]] },
  { n: "Legal", f: [["Subscription agreement · template", "DOCX", "190 KB", "Nov 30", "lp"], ["Series operating agreement", "DOCX", "240 KB", "Nov 30", "lp"], ["Side-letter policy", "PDF", "90 KB", "Nov 21", "counsel"]] },
  { n: "Compliance", f: [["Form D & state notice calendar", "PDF", "120 KB", "Dec 17", "all"], ["KYC / AML policy", "PDF", "330 KB", "Nov 18", "lp"], ["Employer pre-clearance policy", "PDF", "150 KB", "Nov 18", "all"]] },
  { n: "Technology", f: [["IR-MoE-6 model card", "PDF", "—", "Dec 17", "all", "materials/IR-MoE-6_Model_Card.pdf"], ["Security overview", "PDF", "410 KB", "Dec 01", "all"], ["Platform blueprint", "DOCX", "—", "Dec 17", "all", "materials/Inside_Round_Blueprint.docx"]] },
];
const ROLES = { prospect: ["all"], lp: ["all", "lp"], counsel: ["all", "lp", "counsel"] };
let dr = { in: false, folder: 0, role: "lp", email: "chad@member.insideround", views: 0 };
const now = () => new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
const logs = [];
function log(m) { logs.unshift(`<div><b>${now()}</b> ${m}</div>`); const L = $("#drLog"); if (L) L.innerHTML = logs.slice(0, 40).join(""); }
function renderGate() {
  $("#dr").innerHTML = `<form class="gate" id="gateF" novalidate>
    <div class="shield"><svg width="22" height="24" viewBox="0 0 22 24" aria-hidden="true"><path d="M11 1l9 4v6c0 6-4 10.5-9 12-5-1.5-9-6-9-12V5z" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M7 12l3 3 5-6" fill="none" stroke="currentColor" stroke-width="1.4"/></svg></div>
    <h3>Sign in to the data room</h3><p>Access is limited to verified members, prospects under NDA and counsel.</p>
    <label class="field"><span>Work email</span><input id="gEmail" type="email" value="${dr.email}" autocomplete="email" required></label>
    <label class="field"><span>Access code</span><input id="gCode" type="text" placeholder="Enter code" autocomplete="one-time-code" required></label>
    <label class="chk"><input type="checkbox" id="gNda"> I agree to the confidentiality terms. Views are logged and documents are watermarked to me.</label>
    <button class="btn green" type="submit" style="width:100%;justify-content:center">Enter data room <span class="arr">→</span></button>
    <p class="err" id="gErr" role="alert"></p><p class="hint">Demo access code: ${DEMO_CODE}</p></form>`;
  $("#gateF").onsubmit = e => {
    e.preventDefault();
    const em = $("#gEmail").value.trim(), code = $("#gCode").value.trim().toUpperCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) return $("#gErr").textContent = "Enter a valid work email.";
    if (code !== DEMO_CODE) return $("#gErr").textContent = "That access code is not valid.";
    if (!$("#gNda").checked) return $("#gErr").textContent = "Accept the confidentiality terms to continue.";
    dr.in = true; dr.email = em; log(`Sign-in · ${em} · NDA accepted · MFA verified (simulated)`); renderRoom();
  };
}
function renderRoom() {
  const fo = FOLDERS[dr.folder], allowed = ROLES[dr.role];
  $("#dr").innerHTML = `<div class="room">
    <aside class="room-side"><div class="who"><b>${dr.email.split("@")[0]}</b><span>${dr.email}</span></div>
      <div class="folds">${FOLDERS.map((f, i) => `<button class="fold ${i === dr.folder ? "on" : ""}" data-i="${i}">0${i + 1} ${f.n}<i>${f.f.length}</i></button>`).join("")}</div>
      <div class="role-sw"><p>View as</p><select id="drRole"><option value="prospect">Prospect under NDA</option><option value="lp">Member (LP)</option><option value="counsel">Counsel</option></select></div>
      <button class="btn ghost sm" id="drOut" style="margin:16px 10px 0">Sign out</button></aside>
    <div class="room-main"><div class="bar"><h4>0${dr.folder + 1} · ${fo.n}</h4><span class="badge g">Encrypted · AES-256</span></div>
      <table class="ftable"><thead><tr><th>Document</th><th class="hide-s">Type</th><th class="hide-s">Size</th><th>Updated</th><th>Access</th></tr></thead><tbody>
      ${fo.f.map((f, i) => { const ok = allowed.includes(f[4]); return `<tr class="${ok ? "f" : "locked"}" data-i="${i}" tabindex="${ok ? 0 : -1}"><td>${ok ? "" : "🔒︎ "}${f[0]}</td><td class="ty hide-s">${f[1]}</td><td class="ty hide-s">${f[2]}</td><td class="ty">${f[3]}</td><td>${ok ? `<span class="badge g">${f[5] ? "Open" : "View"}</span>` : `<span class="badge">Restricted</span>`}</td></tr>`; }).join("")}
      </tbody></table></div>
    <div class="room-log"><h5>Access log</h5><div class="log" id="drLog"></div>
      <div class="qa"><h5>Ask the deal team</h5><form id="qaF"><input id="qaI" placeholder="e.g. When is the Form D due?" aria-label="Question for the deal team"><button class="btn solid sm" type="submit">Ask</button></form><div class="ans" id="qaA"></div></div></div>
  </div><p class="sec-note">Demo security. Production: SSO with MFA, per-document dynamic watermarks, expiring links, download controls by role and a tamper-evident audit log.</p>`;
  $("#drRole").value = dr.role; log(`Opened folder · ${fo.n}`);
  $$(".fold").forEach(b => b.onclick = () => { dr.folder = +b.dataset.i; renderRoom(); });
  $("#drRole").onchange = e => { dr.role = e.target.value; log(`Role switched · ${e.target.selectedOptions[0].text}`); renderRoom(); };
  $("#drOut").onclick = () => { dr.in = false; log("Signed out"); renderGate(); };
  $$(".ftable tr.f").forEach(r => { const go = () => openDoc(fo, fo.f[+r.dataset.i]); r.onclick = go; r.onkeydown = e => { if (e.key === "Enter") go(); }; });
  $$(".ftable tr.locked").forEach(r => r.onclick = () => log(`Blocked · ${fo.f[+r.dataset.i][0]} · role lacks permission`));
  $("#qaF").onsubmit = e => {
    e.preventDefault(); const q = $("#qaI").value.trim(); if (!q) return;
    let routed = "";
    try { const r = window.IRMoE.route(q); routed = `Routed to ${r.chosen.map(c => EXP[["deal_analyst","investor_relations","bookkeeping","compliance","fund_admin","legal_docs"].indexOf(c.expert)]).join(" + ")} · intent ${r.intent.replace(/_/g, " ")} · ${Math.round(r.conf * 100)}%`; } catch (err) { routed = "Routed to the deal team"; }
    $("#qaA").innerHTML = `<span class="r">${routed}</span>Logged for the deal team. The agent drafts an answer from data-room documents; a person reviews it before it's sent. Typical response: under 4 hours.`;
    log(`Question logged · "${q.slice(0, 48)}"`); $("#qaI").value = "";
  };
}
function docHTML(name, folder) {
  const today = "December 17, 2026";
  const body = {
    "Northwind Robotics · deal memo": `<h2>Recommendation</h2><p>Invest up to $1.5M through Inside Round Northwind Series (a single-deal vehicle) in the $45M Series B led by a tier-1 growth fund at $300M post-money.</p><h2>Key terms</h2><table><tr><td>Instrument</td><td>Series B Preferred, 1x non-participating</td></tr><tr><td>Minimum</td><td>$10,000</td></tr><tr><td>Platform fee</td><td>$14,500 one-time (1.0% of raise)</td></tr><tr><td>Carry</td><td>20%, no management fee</td></tr><tr><td>Closes</td><td>January 15, 2027</td></tr></table><h2>Risks</h2><p>Hardware gross margin of 58% is below software peers; the top three customers are 41% of ARR; enterprise sales cycles average 7.5 months.</p>`,
    "Q4 2026 member letter": `<h2>Quarter in brief</h2><p>Net TVPI rose to 1.62x and DPI to 0.36x. The Cobalt Health sale paid 90% of proceeds; escrow releases in February 2027. Orbital Freight was marked down to 0.55x after its June round.</p><h2>Open deals</h2><p>Northwind Robotics (Series B), Halcyon Bio (Series A) and Ledgerline (Seed+).</p>`,
  }[name] || `<h2>Summary</h2><p>This document is part of the ${folder} folder. Its contents are simulated for the demo and would be replaced by the executed version in production.</p><h2>Control notes</h2><p>Version 3 · approved by the Chief Compliance Officer · last reviewed ${today}.</p>`;
  return `<div class="v-doc"><p class="sim">Simulated document · confidential</p><h1>${name}</h1><p style="color:#666">Inside Round · ${folder} · ${today}</p>${body}</div>`;
}
function openDoc(fo, f) {
  dr.views++; const id = "V" + String(1000 + dr.views);
  $("#vPath").textContent = `Data room / ${fo.n} · view ${id}`; $("#vTitle").textContent = f[0];
  const wmText = `${dr.email} · ${new Date().toISOString().slice(0, 16).replace("T", " ")} · ${id}`;
  let inner;
  if (f[5] && f[5].endsWith(".pdf")) inner = `<iframe src="${f[5]}#toolbar=0" title="${f[0]}"></iframe>`;
  else if (f[5]) inner = `<div class="v-doc"><h1>${f[0]}</h1><p>Word document. <a href="${f[5]}" download>Download the watermarked copy</a>.</p></div>`;
  else inner = docHTML(f[0], fo.n);
  let wm = '<div class="wm">'; for (let r = 0; r < 9; r++) for (let c = 0; c < 3; c++) wm += `<div style="top:${r * 12 - 4}%;left:${c * 38 - 8 + (r % 2) * 14}%">${wmText}</div>`; wm += "</div>";
  $("#vBody").innerHTML = inner + wm;
  $("#viewer").hidden = false; document.body.style.overflow = "hidden"; $("#vClose").focus();
  log(`Viewed · ${f[0]} · watermark ${id}`);
}
function closeViewer() { if ($("#viewer").hidden) return; $("#viewer").hidden = true; $("#vBody").innerHTML = ""; document.body.style.overflow = ""; }
$("#vClose").onclick = closeViewer;
$("#viewer").addEventListener("click", e => { if (e.target.id === "viewer") closeViewer(); });
renderGate();
if (window.IRMoE) window.IRMoE.load("portal/moe-weights.json").catch(() => {});
})();
