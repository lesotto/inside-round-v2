(function () {
const D = window.IR_DATA, TODAY = new Date("2026-12-17T12:00:00");
const $ = s => document.querySelector(s);
const usd = (n, d = 0) => (n < 0 ? "−$" : "$") + Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d });
const usdK = n => Math.abs(n) >= 1e12 ? "$" + (n / 1e12).toFixed(2).replace(/\.?0+$/, "") + "T" : Math.abs(n) >= 1e9 ? "$" + (n / 1e9).toFixed(1).replace(/\.0$/, "") + "B" : Math.abs(n) >= 1e6 ? "$" + (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + "M" : "$" + Math.round(n / 1000) + "k";
const pct = (n, d = 1) => (n * 100).toFixed(d) + "%";
const S = k => `<a href="${D.sources[k].url}" target="_blank" rel="noopener">${D.sources[k].label}</a>`;
const yrs = d => (TODAY - new Date(d)) / (365.25 * 864e5);
const state = { view: "today", deal: "nw", xp: D.investor.xp, level: D.investor.level, chats: [], quizDone: {}, commits: [], cycle: 0 };

const ICON = {
  today: '<path d="M3 12h4l3-8 4 16 3-8h4"/>', deals: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  portfolio: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>', ask: '<path d="M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-6.4A8 8 0 1 1 21 12z"/>',
  autopilot: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  iq: '<path d="M12 2l3 6 6 .9-4.5 4.3 1 6.3L12 16.6 6.5 19.5l1-6.3L3 8.9 9 8z"/>', model: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M9 9h6v6H9zM9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/>',
  research: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>' };
const VIEWS = [["today", "Today", "Your daily deal and portfolio briefing"], ["deals", "Deal room", "Review open deals one at a time and decide"],
  ["portfolio", "Portfolio", "Every investment, marked and tracked"], ["ask", "Ask", "Deal and account questions, answered by the expert router"],
  ["autopilot", "Autopilot", "The automated back office: IR, books, compliance, admin, legal"], ["iq", "Venture IQ", "Get venture savvy, earn your path to co-lead and board roles"],
  ["model", "Model lab", "The small language model and mixture-of-experts behind Ask"], ["research", "Research", "Market landscape and the rules the platform is built on"]];
const svg = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg>`;

function nav() {
  $("#nav").innerHTML = VIEWS.map(([k, l]) => `<button data-v="${k}" class="${state.view === k ? "on" : ""}">${svg(k)}${l}</button>`).join("");
  $("#mtabs").innerHTML = VIEWS.map(([k, l]) => `<button data-v="${k}" class="${state.view === k ? "on" : ""}">${l}</button>`).join("");
  document.querySelectorAll("[data-v]").forEach(b => b.onclick = () => go(b.dataset.v));
}
function go(v) {
  state.view = v; nav();
  document.querySelectorAll(".view").forEach(s => s.classList.toggle("on", s.id === "v-" + v));
  const m = VIEWS.find(x => x[0] === v); $("#vtitle").textContent = m[1]; $("#vsub").textContent = m[2];
  RENDER[v](); window.scrollTo(0, 0);
}
function toast(t) { const el = $("#toast"); el.textContent = t; el.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("show"), 2400); }
function addXP(n, why) {
  state.xp += n; if (state.xp >= 2000 * (state.level - 3)) { state.level++; toast(`Level up: L${state.level}`); } else toast(`+${n} XP · ${why}`);
  const next = 2000 * (state.level - 3), prev = 2000 * (state.level - 4);
  $("#lvl").textContent = "L" + state.level; $("#xpLabel").textContent = `Venture IQ · ${state.xp.toLocaleString()} / ${next.toLocaleString()} XP`;
  $("#xpBar").style.width = Math.min(100, (state.xp - prev) / (next - prev) * 100) + "%";
}

// ---------- finance engine (deterministic tools the SLM calls) ----------
const PPS = { sg: 2.05, qs: 1.0, of: 0.58, ch: 3.2, ml: 1.38, vs: 1.0 }; // price-per-share ratio vs entry (accounts for dilution)
function holdingCalc(h) {
  const net = h.invested * (1 - h.fee), gross = net * PPS[h.id];
  const exited = h.status === "Exited";
  const profit = Math.max(0, gross - h.invested), carry = profit * 0.2, value = gross - carry;
  const dist = exited ? value * h.distributed : 0, nav = exited ? value - dist : value;
  const moic = value / h.invested, t = exited ? yrs(h.date) - 0.33 : yrs(h.date);
  return { net, gross, carry, value, dist, nav, moic, irr: Math.pow(moic, 1 / t) - 1, years: t };
}
function xirr(flows) {
  const f = r => flows.reduce((s, [d, v]) => s + v / Math.pow(1 + r, (new Date(d) - new Date(flows[0][0])) / (365.25 * 864e5)), 0);
  let lo = -0.9, hi = 3; for (let i = 0; i < 100; i++) { const m = (lo + hi) / 2; f(m) > 0 ? lo = m : hi = m; } return (lo + hi) / 2;
}
function portfolio() {
  const rows = D.holdings.map(h => ({ h, c: holdingCalc(h) }));
  const paid = rows.reduce((s, r) => s + r.h.invested, 0), dist = rows.reduce((s, r) => s + r.c.dist, 0), nav = rows.reduce((s, r) => s + r.c.nav, 0);
  const flows = rows.map(r => [r.h.date, -r.h.invested]); rows.forEach(r => { if (r.c.dist) flows.push(["2026-08-20", r.c.dist]); });
  flows.push(["2026-12-17", nav]); flows.sort((a, b) => new Date(a[0]) - new Date(b[0]));
  return { rows, paid, dist, nav, tvpi: (dist + nav) / paid, dpi: dist / paid, irr: xirr(flows) };
}
function netOutcome(amt, mult, years, deal) {
  const feePct = deal.spvFee / deal.raise, invested = amt * (1 - feePct), gross = invested * mult;
  const profit = Math.max(0, gross - amt), carry = profit * deal.carry, net = gross - carry, moic = net / amt;
  return { feePct, fee: amt * feePct, invested, gross, profit, carry, net, moic, irr: Math.pow(moic, 1 / years) - 1 };
}
function addDays(d, n) { const x = new Date(d + "T12:00:00"); x.setDate(x.getDate() + n); while ([0, 6].includes(x.getDay())) x.setDate(x.getDate() + 1); return x; }
const fmtDate = d => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

// ---------- TODAY ----------
const RENDER = {};
RENDER.today = () => {
  const p = portfolio();
  const open = D.deals.map(d => `<div class="card dealcard" data-deal="${d.id}"><div class="row between"><b>${d.name}</b><span class="tag">${d.stage}</span></div>
    <div class="muted">${d.sector}</div><div class="prog"><i style="width:${d.committed / d.allocation * 100}%"></i></div>
    <div class="row between muted"><span>${usdK(d.committed)} of ${usdK(d.allocation)}</span><span>Closes ${fmtDate(new Date(d.closes + "T12:00"))}</span></div></div>`).join("");
  $("#v-today").innerHTML = `
  <div class="grid g4" style="margin-bottom:16px">
    ${kpi("Portfolio value", usd(p.nav + p.dist), `${usd(p.paid)} paid in`)}${kpi("TVPI (net)", p.tvpi.toFixed(2) + "x", "Total value ÷ paid in", p.tvpi >= 1)}
    ${kpi("Net IRR", pct(p.irr), "Cash-flow weighted (XIRR)", p.irr >= 0)}${kpi("DPI", p.dpi.toFixed(2) + "x", usd(p.dist) + " cash returned")}
  </div>
  <div class="grid g-side">
    <div class="card"><h3>Daily newsfeed <span class="row"><span class="tag sim">Portfolio items simulated</span><span class="tag live">Market items sourced</span></span></h3>
      <ul class="feed">${D.news.map(n => `<li><div class="imp ${n.impact === "+" ? "pos" : n.impact === "−" ? "neg" : ""}">${n.impact}</div>
      <div><div class="t">${n.t}</div><div class="w">${n.why}</div><div class="row" style="margin-top:4px"><span class="tag">${n.kind}</span>${n.src ? `<span class="src">${S(n.src)}</span>` : `<span class="tag sim">Simulated</span>`}</div></div></li>`).join("")}</ul></div>
    <div class="grid" style="align-content:start">
      <div class="card"><h3>Needs you today</h3>
        <ul class="feed">
          <li><div class="imp">1</div><div><div class="t">Halcyon Bio closes in 13 days</div><div class="w">You reviewed the memo. Decide or pass.</div><button class="btn sm" style="margin-top:6px" data-deal="hb">Open deal</button></div></li>
          <li><div class="imp">2</div><div><div class="t">Employer pre-clearance for Northwind</div><div class="w">Your employer's outside-investment policy may apply. Autopilot drafted the request.</div><button class="btn sm ghost" style="margin-top:6px" data-go="autopilot">Review draft</button></div></li>
          <li><div class="imp">3</div><div><div class="t">Lesson: reading a liquidation stack</div><div class="w">3 minutes · +50 XP</div><button class="btn sm ghost" style="margin-top:6px" data-go="iq">Start</button></div></li>
        </ul></div>
      <div class="card"><h3>Ask anything</h3><div class="chips">${["What are the biggest risks with Northwind Robotics?", "When will I get my K-1?", "Can I invest given my job at a Fortune 500 company?", "How is carry calculated?", "Why not just buy SPCX on Nasdaq?", "Should I worry that OpenAI's round is unfilled?"].map(q => `<button class="chip" data-q="${q}">${q}</button>`).join("")}</div></div>
    </div>
  </div>
  <h3 style="margin:22px 0 10px;font-size:15px">Open deals</h3><div class="grid g3">${open}</div>`;
  wire();
};
function kpi(l, v, s, good) { return `<div class="card kpi"><div class="l">${l}</div><div class="v ${good === true ? "pos" : good === false ? "neg" : ""}">${v}</div><div class="s">${s}</div></div>`; }
function wire() {
  document.querySelectorAll("[data-deal]").forEach(b => b.onclick = () => { state.deal = b.dataset.deal; go("deals"); });
  document.querySelectorAll("[data-go]").forEach(b => b.onclick = () => go(b.dataset.go));
  document.querySelectorAll("[data-q]").forEach(b => b.onclick = () => { go("ask"); ask(b.dataset.q); });
}

// ---------- DEALS ----------
RENDER.deals = () => {
  const d = D.deals.find(x => x.id === state.deal);
  if (d.marquee) return marqueeDeal(d);
  const sc = Object.entries(d.score).map(([k, v]) => `<div class="score"><span>${{ team: "Team", market: "Market", traction: "Traction", terms: "Terms", fit: "Your edge" }[k]}</span><div class="b"><i style="width:${v / 5 * 100}%"></i></div><span class="mono">${v.toFixed(1)}</span></div>`).join("");
  const avg = Object.values(d.score).reduce((a, b) => a + b, 0) / 5;
  $("#v-deals").innerHTML = `
  ${dealPicker(d)}
  <div class="grid g-side">
    <div class="grid" style="align-content:start">
      <div class="card"><div class="row between"><div><h2>${d.name}</h2><div class="muted">${d.stage} · ${d.sector} · ${d.lead}</div></div><span class="tag live">Score ${avg.toFixed(1)} / 5</span></div>
        <p style="margin:12px 0">${d.thesis}</p>
        <div class="note"><b>Why your seat matters:</b> ${d.whyYou}</div>
        <div class="grid g2" style="margin-top:14px">
          <div><h3>Key terms</h3><div class="terms">
            <div><span>Instrument</span>${d.instrument}</div><div><span>Post-money</span><b class="mono">${usdK(d.post)}</b></div>
            <div><span>Preference</span>${d.pref}</div><div><span>Pro rata</span>${d.proRata ? "Yes" : "No"}</div>
            <div><span>Carry / mgmt fee</span>${pct(d.carry, 0)} / ${d.mgmt ? pct(d.mgmt) : "none"}</div><div><span>SPV fee (one-time)</span>${usd(d.spvFee)} (${pct(d.spvFee / d.raise)} of raise)</div>
            <div><span>Minimum</span>${usd(d.minimum)}</div><div><span>Closes</span>${fmtDate(new Date(d.closes + "T12:00"))}</div></div></div>
          <div><h3>Scorecard</h3>${sc}</div>
        </div>
      </div>
      <div class="grid g2">
        <div class="card"><h3>Traction</h3><div class="terms">
          <div><span>ARR</span><b class="mono">$${d.arr}M</b></div><div><span>YoY growth</span><b class="mono">${d.arrGrowth}x</b></div>
          <div><span>Gross margin</span><b class="mono">${pct(d.grossMargin, 0)}</b></div><div><span>Net revenue retention</span><b class="mono">${pct(d.nrr, 0)}</b></div>
          <div><span>Monthly burn</span><b class="mono">$${d.burn}M</b></div><div><span>Runway</span><b class="mono">${d.runwayMo} mo</b></div></div>
          <h3 style="margin-top:14px">Revenue multiple vs. peers</h3><div class="chartbox" style="height:150px"><canvas id="compChart"></canvas></div></div>
        <div class="card"><h3>Risks we found</h3><ul style="padding-left:18px;font-size:14px">${d.risks.map(r => `<li style="margin:6px 0">${r}</li>`).join("")}</ul>
          <h3 style="margin-top:14px">Ask this deal</h3><div class="chips">${[`What are the terms of ${d.name}?`, `Bear case for ${d.name}`, `Compare ${d.name} to its competitors`, `Explain ${d.name} like I'm a CFO`].map(q => `<button class="chip" data-q="${q}">${q}</button>`).join("")}</div></div>
      </div>
    </div>
    <div class="grid" style="align-content:start">
      <div class="card"><h3>What you'd actually take home <span class="tag">Visible math</span></h3>
        <label class="f">Investment: <b id="amtL"></b></label><input type="range" id="amt" min="${d.minimum}" max="250000" step="5000" value="50000">
        <label class="f">Exit multiple on entry price: <b id="mulL"></b></label><input type="range" id="mul" min="0" max="15" step="0.5" value="5">
        <label class="f">Years to exit: <b id="yrL"></b></label><input type="range" id="yr" min="2" max="10" step="1" value="6">
        <div class="grid g2" style="margin:12px 0"><div class="kpi"><div class="l">Net to you</div><div class="v" id="netV"></div></div><div class="kpi"><div class="l">Net multiple / IRR</div><div class="v" id="moicV" style="font-size:20px"></div></div></div>
        <div class="math" id="math"></div>
        <div class="row" style="margin-top:12px"><button class="btn" id="commitBtn">Commit to ${d.name}</button><button class="btn ghost" id="passBtn">Pass, with a reason</button></div>
        <p class="src" style="margin-top:8px">Fee math uses the SPV fee shown; benchmarks: ${S("sydecar")}, ${S("angellist")}.</p>
      </div>
      <div class="card"><h3>Allocation</h3><div class="prog"><i style="width:${d.committed / d.allocation * 100}%"></i></div>
        <div class="row between muted"><span>${usd(d.committed)} committed</span><span>${usd(d.allocation - d.committed)} left</span></div>
        <p class="muted" style="margin-top:8px">${Math.round(d.committed / 42000)} corporate investors in so far (simulated). Investor cap check: under 250 holders and $12M qualifying-fund limit (${S("qvcf")}).</p></div>
    </div>
  </div>`;
  document.querySelectorAll("[data-pick]").forEach(b => b.onclick = () => { state.deal = b.dataset.pick; RENDER.deals(); });
  const calc = () => {
    const a = +$("#amt").value, m = +$("#mul").value, y = +$("#yr").value, o = netOutcome(a, m, y, d);
    $("#amtL").textContent = usd(a); $("#mulL").textContent = m + "x"; $("#yrL").textContent = y;
    $("#netV").textContent = usd(o.net); $("#netV").className = "v " + (o.net >= a ? "pos" : "neg");
    $("#moicV").textContent = o.moic.toFixed(2) + "x / " + (o.moic > 0 ? pct(o.irr) : "−100%");
    $("#math").textContent = `SPV fee share  ${usd(a)} × ${pct(o.feePct, 2)} = ${usd(o.fee)}\nInvested       ${usd(a)} − ${usd(o.fee)} = ${usd(o.invested)}\nGross exit     ${usd(o.invested)} × ${m}x = ${usd(o.gross)}\nProfit         ${usd(o.gross)} − ${usd(a)} = ${usd(o.profit)}\nCarry          ${usd(o.profit)} × ${pct(d.carry, 0)} = ${usd(o.carry)}\nNet to you     ${usd(o.gross)} − ${usd(o.carry)} = ${usd(o.net)}\nIRR            ${o.moic.toFixed(2)}^(1/${y}) − 1 = ${o.moic > 0 ? pct(o.irr) : "n/a"}\nBefore future dilution and preferences.`;
  };
  ["amt", "mul", "yr"].forEach(i => $("#" + i).oninput = calc); calc();
  $("#commitBtn").onclick = () => commitFlow(d, +$("#amt").value);
  $("#passBtn").onclick = () => { addXP(30, "Logged a pass reason. Good discipline"); };
  wire();
  if (window.Chart) new Chart($("#compChart"), { type: "bar", data: { labels: d.comps.map(c => c.n), datasets: [{ data: d.comps.map(c => c.m), backgroundColor: d.comps.map((c, i) => i === 2 ? getCss("--accent") : getCss("--line")), borderRadius: 4 }] },
    options: { indexAxis: "y", maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => c.raw + "x ARR" } } }, scales: { x: { grid: { color: getCss("--line") }, ticks: { color: getCss("--ink-3"), callback: v => v + "x" } }, y: { grid: { display: false }, ticks: { color: getCss("--ink-2") } } } } });
};

function dealPicker(d) {
  const b = x => `<button class="chip ${x.id === d.id ? "on" : ""}" style="${x.id === d.id ? "border-color:var(--accent);color:var(--accent);font-weight:600" : ""}" data-pick="${x.id}">${x.name}</button>`;
  return `<div class="row" style="margin-bottom:8px">${D.deals.filter(x => !x.marquee).map(b).join("")}<span class="tag sim">Simulated companies</span></div>
  <div class="row" style="margin-bottom:14px">${D.deals.filter(x => x.marquee).map(b).join("")}<span class="tag live">Marquee · real companies, cited facts</span><span class="tag sim">Allocations simulated</span></div>`;
}
function marqueeDeal(d) {
  const sc = Object.entries(d.score).map(([k, v]) => `<div class="score"><span>${{ team: "Team", market: "Market", traction: "Traction", terms: "Terms", fit: "Your edge" }[k]}</span><div class="b"><i style="width:${v / 5 * 100}%"></i></div><span class="mono">${v.toFixed(1)}</span></div>`).join("");
  const avg = Object.values(d.score).reduce((a, b) => a + b, 0) / 5;
  const qs = [...d.faq.map(f => f.q), `What are the terms of ${d.name}?`, `Bear case for ${d.name}`, `Compare ${d.name} to its competitors`, `Explain ${d.name} like I'm a CFO`];
  $("#v-deals").innerHTML = `${dealPicker(d)}
  <div class="grid g-side">
    <div class="grid" style="align-content:start">
      <div class="card"><div class="row between"><div><h2>${d.name}</h2><div class="muted">${d.stage} · ${d.sector} · ${d.lead}</div></div><span class="tag live">Score ${avg.toFixed(1)} / 5 <span style="opacity:.7">(simulated)</span></span></div>
        <p style="margin:12px 0">${d.thesis}</p>
        <div class="note"><b>Why your seat matters:</b> ${d.whyYou}</div>
        <div class="grid g2" style="margin-top:14px">
          <div><h3>Key terms <span class="tag sim">Simulated terms</span></h3><div class="terms">
            <div><span>Instrument</span>${d.instrument}</div><div><span>${d.postLabel}</span><b class="mono">${usdK(d.post)}</b></div>
            <div><span>Preference</span>${d.pref}</div><div><span>Pro rata</span>${d.proRata ? "Yes" : "No"}</div>
            <div><span>Carry / mgmt fee</span>${pct(d.carry, 0)} / ${d.mgmt ? pct(d.mgmt) : "none"}</div><div><span>SPV fee (one-time)</span>${usd(d.spvFee)} (${pct(d.spvFee / d.raise)} of raise)</div>
            <div><span>Minimum</span>${usd(d.minimum)}</div><div><span>Closes</span>${fmtDate(new Date(d.closes + "T12:00"))}</div></div>
            <p class="src" style="margin-top:8px">${d.priceNote}</p></div>
          <div><h3>Scorecard</h3>${sc}</div>
        </div>
      </div>
      <div class="grid g2">
        <div class="card"><h3>Public record <span class="tag live">Sourced</span></h3><div class="facts">${d.facts.map(f => `<div><span>${f[0]}</span><div>${f[1]}</div><div class="src">${S(f[2])}</div></div>`).join("")}</div>
          <h3 style="margin-top:14px">Valuation path ($B)</h3><div class="chartbox" style="height:160px"><canvas id="pathChart"></canvas></div></div>
        <div class="card"><h3>Risks we found</h3><ul style="padding-left:18px;font-size:14px">${d.risks.map(r => `<li style="margin:6px 0">${r}</li>`).join("")}</ul>
          <p class="src">Sources: ${d.riskSrc.map(S).join(", ")}</p>
          <h3 style="margin-top:14px">Ask this deal</h3><div class="chips">${qs.map(q => `<button class="chip" data-q="${q}">${q}</button>`).join("")}</div></div>
      </div>
      <div class="card"><h3>Investment memo <span class="row"><span class="tag">MEMO-${d.id.toUpperCase()}-1</span><span class="tag sim">Analysis, not advice</span></span></h3>
        <div class="memo">${d.memo.map(m => `<div><h4>${m[0]}</h4><p>${m[1]}</p></div>`).join("")}</div></div>
    </div>
    <div class="grid" style="align-content:start">
      <div class="card"><h3>What you'd actually take home <span class="tag">Visible math</span></h3>
        <label class="f">Investment: <b id="amtL"></b></label><input type="range" id="amt" min="${d.minimum}" max="250000" step="5000" value="50000">
        <label class="f">Multiple on your entry price: <b id="mulL"></b></label><input type="range" id="mul" min="0" max="5" step="0.1" value="1.5">
        <label class="f">Years to exit: <b id="yrL"></b></label><input type="range" id="yr" min="1" max="8" step="1" value="2">
        <div class="grid g2" style="margin:12px 0"><div class="kpi"><div class="l">Net to you</div><div class="v" id="netV"></div></div><div class="kpi"><div class="l">Net multiple / IRR</div><div class="v" id="moicV" style="font-size:20px"></div></div></div>
        <div class="math" id="math"></div>
        <div class="row" style="margin-top:12px"><button class="btn" id="commitBtn">Commit to ${d.name}</button><button class="btn ghost" id="passBtn">Pass, with a reason</button></div>
        <p class="src" style="margin-top:8px">Illustrative allocation. Inside Round is not affiliated with ${d.name}. Fee benchmarks: ${S("sydecar")}, ${S("angellist")}.</p>
      </div>
      <div class="card"><h3>Allocation <span class="tag sim">Simulated</span></h3><div class="prog"><i style="width:${d.committed / d.allocation * 100}%"></i></div>
        <div class="row between muted"><span>${usd(d.committed)} committed</span><span>${usd(d.allocation - d.committed)} left</span></div>
        <p class="muted" style="margin-top:8px">${Math.round(d.committed / 52000)} corporate investors in so far (simulated). Investor cap check: under 250 holders and $12M qualifying-fund limit (${S("qvcf")}).</p></div>
    </div>
  </div>`;
  document.querySelectorAll("[data-pick]").forEach(b => b.onclick = () => { state.deal = b.dataset.pick; RENDER.deals(); });
  const calc = () => {
    const a = +$("#amt").value, m = +$("#mul").value, y = +$("#yr").value, o = netOutcome(a, m, y, d);
    $("#amtL").textContent = usd(a); $("#mulL").textContent = m.toFixed(1) + "x"; $("#yrL").textContent = y;
    $("#netV").textContent = usd(o.net); $("#netV").className = "v " + (o.net >= a ? "pos" : "neg");
    $("#moicV").textContent = o.moic.toFixed(2) + "x / " + (o.moic > 0 ? pct(o.irr) : "−100%");
    $("#math").textContent = `SPV fee share  ${usd(a)} × ${pct(o.feePct, 2)} = ${usd(o.fee)}\nInvested       ${usd(a)} − ${usd(o.fee)} = ${usd(o.invested)}\nGross exit     ${usd(o.invested)} × ${m.toFixed(1)}x = ${usd(o.gross)}\nProfit         ${usd(o.gross)} − ${usd(a)} = ${usd(o.profit)}\nCarry          ${usd(o.profit)} × ${pct(d.carry, 0)} = ${usd(o.carry)}\nNet to you     ${usd(o.gross)} − ${usd(o.carry)} = ${usd(o.net)}\nIRR            ${o.moic.toFixed(2)}^(1/${y}) − 1 = ${o.moic > 0 ? pct(o.irr) : "n/a"}`;
  };
  ["amt", "mul", "yr"].forEach(i => $("#" + i).oninput = calc); calc();
  $("#commitBtn").onclick = () => commitFlow(d, +$("#amt").value);
  $("#passBtn").onclick = () => { addXP(30, "Logged a pass reason. Good discipline"); };
  wire();
  if (window.Chart) new Chart($("#pathChart"), { type: "line", data: { labels: d.path.l, datasets: [{ data: d.path.v, borderColor: getCss("--accent"), backgroundColor: getCss("--accent"), borderWidth: 2, pointRadius: 4, tension: 0, fill: false }] },
    options: { maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => "$" + c.raw.toLocaleString() + "B" } } }, scales: { x: { grid: { display: false }, ticks: { color: getCss("--ink-3"), font: { size: 10 } } }, y: { beginAtZero: true, grid: { color: getCss("--line") }, ticks: { color: getCss("--ink-3"), callback: v => "$" + v + "B" } } } } });
}
const getCss = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

function commitFlow(d, amt) {
  let step = 0;
  const big = amt >= 200000;
  const steps = [
    () => `<h2>Commit ${usd(amt)} to ${d.name}</h2><p class="muted">Step 1 of 4 · Accreditation</p>
      <div class="note" style="margin:12px 0">${big ? `Your check is at least $200,000. Under SEC staff guidance you can self-certify with two written representations (accredited, and not financed by a third party) instead of uploading documents (${S("nal")}).` : `Your check is under $200,000, so the platform uses the accreditation letter already on file: <b>${D.investor.accreditation}</b>.`}</div>
      <label class="row"><input type="checkbox" id="c1"> I confirm I am an accredited investor${big ? " and this investment is not financed by a third party" : ""}.</label>`,
    () => `<h2>Employer check</h2><p class="muted">Step 2 of 4 · Corporate pre-clearance</p>
      <p style="margin:10px 0">Many Fortune 500 codes of conduct require pre-clearance for private investments, especially if the company could become a vendor, customer or competitor. Autopilot screened ${d.name} against your employer's public vendor and partner disclosures (simulated): <b>no relationship found</b>.</p>
      <div class="math">To: Office of Ethics & Compliance\nRe: Outside investment pre-clearance\nI intend to invest ${usd(amt)} in ${d.name} (${d.sector}) through a single-purpose LLC.\nNo board role, no material nonpublic information, no business relationship known.\nPlease confirm approval.</div>
      <label class="row" style="margin-top:10px"><input type="checkbox" id="c1"> Send this request to my employer's compliance office (you send it from your own email).</label>`,
    () => `<h2>Sign</h2><p class="muted">Step 3 of 4 · Documents generated by the Legal agent</p>
      <ul style="padding-left:18px;margin:10px 0;font-size:14px"><li>Subscription agreement, ${usd(amt)}, ${d.instrument}</li><li>Series LLC operating agreement (deal-specific series)</li><li>Investor questionnaire, pre-filled from your profile</li><li>W-9, pre-filled</li></ul>
      <p class="muted">Each document was drafted from counsel-approved templates and checked against the term sheet (valuation ${usdK(d.post)}, carry ${pct(d.carry, 0)}, fee ${usd(d.spvFee)}).</p>
      <label class="row" style="margin-top:10px"><input type="checkbox" id="c1"> I have read and e-sign these documents (demo signature).</label>`,
    () => `<h2>Fund it</h2><p class="muted">Step 4 of 4 · Wire</p>
      <div class="math">Beneficiary   ${d.name} Series, a series of Inside Round SPV LLC\nAmount        ${usd(amt)}\nReference     IR-${d.id.toUpperCase()}-${Math.floor(Math.random() * 9000 + 1000)}\nDue by        ${fmtDate(addDays(d.closes, -5))}\n(Simulated instructions. Real instructions are only shown after phone verification.)</div>
      <p class="muted" style="margin-top:8px">Fund-admin agent will match your wire against the bank feed and post it to your capital account automatically.</p>`];
  const render = () => {
    $("#modalBox").innerHTML = `<div class="steps">${steps.map((_, i) => `<i class="${i <= step ? "on" : ""}"></i>`).join("")}</div>${steps[step]()}
      <div class="row between" style="margin-top:18px"><button class="btn ghost" id="mCancel">Cancel</button><button class="btn" id="mNext">${step === 3 ? "Done" : "Continue"}</button></div>`;
    $("#mCancel").onclick = () => $("#modal").classList.remove("open");
    $("#mNext").onclick = () => {
      const c = $("#c1"); if (c && !c.checked) { toast("Please confirm to continue"); return; }
      if (step < 3) { step++; render(); } else { $("#modal").classList.remove("open"); d.committed = Math.min(d.allocation, d.committed + amt); state.commits.push({ d: d.name, amt }); addXP(120, `Committed to ${d.name}`); RENDER.deals(); }
    };
  };
  $("#modal").classList.add("open"); render();
}

// ---------- PORTFOLIO ----------
let liveTimer = null;
RENDER.portfolio = () => {
  const p = portfolio();
  $("#v-portfolio").innerHTML = `
  <div class="grid g4" style="margin-bottom:16px">${kpi("Paid in", usd(p.paid), D.holdings.length + " investments")}${kpi("Net asset value", usd(p.nav), "Unrealized, after carry")}${kpi("TVPI / DPI", p.tvpi.toFixed(2) + "x / " + p.dpi.toFixed(2) + "x", "Total and cash multiples", p.tvpi >= 1)}${kpi("Net IRR", pct(p.irr), "XIRR on dated cash flows", p.irr >= 0)}</div>
  <div class="card tbl" style="margin-bottom:16px"><h3>Holdings <span class="tag sim">Simulated holdings</span></h3><table><thead><tr><th>Company</th><th>Invested</th><th class="n">Mark</th><th class="n">Value (net)</th><th class="n">MOIC</th><th class="n">IRR</th><th>Last valuation event</th></tr></thead><tbody>
  ${p.rows.map(({ h, c }) => `<tr><td><b>${h.name}</b><div class="muted">${h.sector} · ${h.date.slice(0, 4)}</div></td><td class="mono">${usd(h.invested)}</td><td class="n">${PPS[h.id].toFixed(2)}x</td><td class="n">${usd(c.value)}</td><td class="n ${c.moic >= 1 ? "pos" : "neg"}">${c.moic.toFixed(2)}x</td><td class="n ${c.irr >= 0 ? "pos" : "neg"}">${pct(c.irr)}</td><td>${h.lastEvent}${h.status === "Exited" ? ` <span class="tag live">Exited</span>` : ""}</td></tr>`).join("")}
  </tbody></table><p class="src" style="margin-top:8px">Mark = price-per-share ratio vs. your entry, so later-round dilution is already counted. Value is after the 2–3% SPV fee and 20% carry on profit.</p></div>
  <div class="grid g2">
    <div class="card"><h3>Live tracking <span class="tag sim">Simulated live feed</span></h3><div class="chartbox"><canvas id="liveChart"></canvas></div>
      <p class="src" style="margin-top:6px">Private marks only move on events (new round, 409A, secondary trade, exit). Between events the line tracks a public-comparables proxy so you can see sentiment in real time; it never changes your official mark.</p></div>
    <div class="card"><h3>How your numbers are computed</h3><div class="math">${p.rows.slice(0, 2).map(({ h, c }) => `${h.name}\n  ${usd(h.invested)} × (1 − ${pct(h.fee, 1)} fee) = ${usd(c.net)}\n  × ${PPS[h.id]}x mark = ${usd(c.gross)}\n  − carry 20% × ${usd(Math.max(0, c.gross - h.invested))} = ${usd(c.value)}`).join("\n")}\n\nTVPI = (${usd(p.dist)} + ${usd(p.nav)}) ÷ ${usd(p.paid)} = ${p.tvpi.toFixed(2)}x\nIRR  = rate where all dated cash flows sum to 0 = ${pct(p.irr)}</div></div>
  </div>`;
  if (liveTimer) clearInterval(liveTimer);
  if (!window.Chart) return;
  const pts = Array.from({ length: 40 }, (_, i) => 100 + Math.sin(i / 5) * 2 + i * 0.08);
  const ch = new Chart($("#liveChart"), { type: "line", data: { labels: pts.map((_, i) => i), datasets: [{ data: pts, borderColor: getCss("--accent"), borderWidth: 2, pointRadius: 0, tension: .3, fill: false }] },
    options: { animation: false, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { display: false }, y: { grid: { color: getCss("--line") }, ticks: { color: getCss("--ink-3") } } } } });
  liveTimer = setInterval(() => { if (state.view !== "portfolio") return; const d = ch.data.datasets[0].data; d.push(d[d.length - 1] + (Math.random() - .48) * 0.9); d.shift(); ch.update(); }, 1500);
};

// ---------- ASK (MoE copilot) ----------
const EXPERT_NAME = { deal_analyst: "Deal analyst", investor_relations: "Investor relations", bookkeeping: "Bookkeeping & reporting", compliance: "Compliance", fund_admin: "Fund administration", legal_docs: "Legal & documents" };
function findCo(text) {
  const t = text.toLowerCase();
  if (t.includes("spcx")) return D.deals.find(d => d.id === "spx");
  return D.deals.find(d => t.includes(d.name.toLowerCase().split(" ")[0])) || D.holdings.find(h => t.includes(h.name.toLowerCase().split(" ")[0])) || null;
}
function answer(intent, text) {
  const co = findCo(text), deal = (co && co.thesis) ? co : D.deals.find(x => x.id === state.deal), hold = co && co.invested ? co : null;
  const p = portfolio(), tools = [];
  let a;
  const mq = D.deals.filter(x => x.marquee).find(x => x.faq.some(f => f.q.toLowerCase() === text.trim().toLowerCase()));
  if (mq) { const f = mq.faq.find(f => f.q.toLowerCase() === text.trim().toLowerCase()); return { a: f.a + `\nSources: ${mq.facts.map(x => x[2]).filter((v, i, s) => s.indexOf(v) === i).map(S).join(", ")} [doc:MEMO-${mq.id.toUpperCase()}-1]`, tools: f.tools }; }
  if (deal.marquee && ["deal_risk", "deal_compare", "company_explain"].includes(intent)) {
    const srcs = `\nSources: ${deal.facts.map(x => x[2]).filter((v, i, s) => s.indexOf(v) === i).map(S).join(", ")}`;
    if (intent === "deal_risk") { a = `Top risks for ${deal.name}: ${deal.risks.join("; ")}. ${deal.memo[2][1]}` + srcs + ` [doc:MEMO-${deal.id.toUpperCase()}-4]`; tools.push("memo.risks", "news.query"); }
    if (intent === "deal_compare") { a = deal.ask.compare + srcs + ` [doc:COMPS-${deal.id.toUpperCase()}]`; tools.push("comps.public", "valuation.path"); }
    if (intent === "company_explain") { a = `${deal.name} in plain terms: ${deal.ask.explain} ${deal.whyYou}` + srcs + ` [doc:MEMO-${deal.id.toUpperCase()}-1]`; tools.push("memo.summary"); }
    return { a, tools };
  }
  switch (intent) {
    case "deal_terms": a = `${deal.name}: ${deal.instrument} at ${usdK(deal.post)} post-money, ${deal.pref}, pro rata ${deal.proRata ? "included" : "not included"}. Carry ${pct(deal.carry, 0)}, no management fee, one-time SPV fee ${usd(deal.spvFee)} (${pct(deal.spvFee / deal.raise)} of the raise). [doc:TS-${deal.id.toUpperCase()}-1]`; tools.push("termsheet.lookup"); break;
    case "deal_risk": a = `Top risks for ${deal.name}: ${deal.risks.join("; ")}. Runway is ${deal.runwayMo} months at $${deal.burn}M monthly burn. [doc:MEMO-${deal.id.toUpperCase()}-4]`; tools.push("memo.risks", "runway.calc"); break;
    case "deal_compare": a = `${deal.name} trades at ${deal.comps[2].m}x ARR versus ${deal.comps[0].m}x and ${deal.comps[1].m}x for the two closest peers, with ${deal.arrGrowth}x growth and ${pct(deal.nrr, 0)} net retention. Across open deals, scorecards rank: ${D.deals.map(d => [d.name, Object.values(d.score).reduce((a, b) => a + b) / 5]).sort((a, b) => b[1] - a[1]).map(x => `${x[0]} ${x[1].toFixed(1)}`).join(", ")}. [doc:COMPS-${deal.id.toUpperCase()}]`; tools.push("comps.table", "scorecard.rank"); break;
    case "company_explain": a = `${deal.name} in plain terms: ${deal.thesis} Today it has $${deal.arr}M in annual recurring revenue and ${deal.customers} customers. ${deal.whyYou} [doc:MEMO-${deal.id.toUpperCase()}-1]`; tools.push("memo.summary"); break;
    case "portfolio_performance": a = `You've put ${usd(p.paid)} into ${D.holdings.length} companies. Current value is ${usd(p.nav + p.dist)} (${usd(p.dist)} already returned as cash). TVPI ${p.tvpi.toFixed(2)}x, DPI ${p.dpi.toFixed(2)}x, net IRR ${pct(p.irr)}. Best performer: Cobalt Health at ${holdingCalc(D.holdings[3]).moic.toFixed(2)}x net. Weakest: Orbital Freight at ${holdingCalc(D.holdings[2]).moic.toFixed(2)}x. [ledger:PORT-2026-12-17]`; tools.push("portfolio.xirr", "portfolio.tvpi"); break;
    case "news_update": { const n = D.news.filter(x => !co || x.co === co.name); a = (n.length ? n : D.news).slice(0, 3).map(x => `• ${x.t}: ${x.why}`).join("\n") + "\n[feed:DAILY-2026-12-17]"; tools.push("newsfeed.query"); break; }
    case "distribution_status": { const c = holdingCalc(D.holdings[3]); a = `Cobalt Health is your only exit. ${usd(c.dist)} (90%) was distributed in Aug 2026. The remaining ${usd(c.nav)} sits in escrow, scheduled for release in Feb 2027 if no indemnity claims are made. [ledger:DIST-CH-01]`; tools.push("distributions.lookup"); break; }
    case "update_request": a = `Latest update for ${(co || deal).name}: Q3 letter received Nov 14 (simulated). IR agent can send you the summary now and will request a founder call slot; the founder sees the request only after the deal lead approves. [doc:UPD-${((co || deal).id || "x").toUpperCase()}-Q3]`; tools.push("updates.fetch", "calendar.request"); break;
    case "capital_account": a = hold ? `${hold.name}: contributed ${usd(hold.invested)}, net invested ${usd(holdingCalc(hold).net)} after the ${pct(hold.fee)} SPV fee. Current capital account ${usd(holdingCalc(hold).nav)}. [ledger:CA-${hold.id.toUpperCase()}]` : `Total contributions ${usd(p.paid)}, distributions ${usd(p.dist)}, ending capital ${usd(p.nav)} across ${D.holdings.length} series. [ledger:CA-ALL-2026]`; tools.push("ledger.capital_account"); break;
    case "fees_expenses": a = `On ${deal.name}: one-time SPV fee ${usd(deal.spvFee)} spread pro rata (${pct(deal.spvFee / deal.raise)} of your check), no annual management fee, ${pct(deal.carry, 0)} carry on profit only. For comparison, AngelList's standard SPV is $8k + $2k blue sky (${S("angellist")}) and Sydecar charges 2% of the raise between $2,500 and $12,500 plus $2,000 (${S("sydecar")}).`; tools.push("fees.schedule"); break;
    case "k1_tax": a = `Your 2026 K-1s are tracked for all ${D.holdings.length} series. The bookkeeping agent closes the books Jan 15, the tax preparer reviews by Feb 20, and the platform's target is delivery by Mar 1 (internal SLA). State K-1 packages follow each series' filing footprint. This is not tax advice; confirm QSBS and state filings with your tax adviser. [doc:TAX-CAL-2026]`; tools.push("tax.calendar"); break;
    case "nav_marks": { const h = hold || D.holdings[0]; a = `${h.name} is marked at ${PPS[h.id]}x your entry price per share. Basis: ${h.lastEvent}. Marks only change on observable events (priced round, secondary trade, 409A, exit), under the valuation policy. [doc:VAL-POLICY-3.1]`; tools.push("valuation.lookup"); break; }
    case "accreditation": a = `Your status: ${D.investor.accreditation}. For any single check of $200,000 or more, SEC staff guidance lets you self-certify with written representations instead of document upload (${S("nal")}). Below that, the platform relies on your verification letter.`; tools.push("kyc.accreditation"); break;
    case "kyc_aml": a = `KYC: ${D.investor.kyc}. Identity, sanctions and PEP screens re-run automatically every 90 days and on every new commitment. No action needed. [ledger:KYC-CHAD-07]`; tools.push("kyc.status"); break;
    case "form_d_bluesky": { const first = "2026-12-08", due = addDays(first, 15); a = `For ${deal.name}, the first irrevocable commitment was Dec 8, 2026, so Form D is due within 15 calendar days: ${fmtDate(due)} (${S("formd")}). Blue-sky notices are queued for each investor's home state (CO, CA, NY, TX, IL). Status: drafted, awaiting manager approval.`; tools.push("formd.deadline", "bluesky.states"); break; }
    case "conflicts_restrictions": a = `Before you invest, check your employer's outside-investment policy. Autopilot screened ${deal.name} for vendor, customer and competitor relationships with your employer (simulated: none found) and drafted a pre-clearance request you send yourself. Never use information from your day job in a deal decision. Confirm with your employer's compliance office.`; tools.push("conflicts.screen", "preclearance.draft"); break;
    case "capital_call_wire": a = `Funding for ${deal.name} is due ${fmtDate(addDays(deal.closes, -5))}. Wire instructions appear in your commitment flow only after phone verification, to block wire fraud. The fund-admin agent matches incoming wires to the bank feed within minutes and confirms by email. [doc:WIRE-POLICY-2]`; tools.push("treasury.match"); break;
    case "closing_timeline": a = `${deal.name} closes ${fmtDate(new Date(deal.closes + "T12:00"))}. ${usd(deal.committed)} of ${usd(deal.allocation)} is committed; ${usd(deal.allocation - deal.committed)} remains. Minimum check ${usd(deal.minimum)}. [ledger:ALLOC-${deal.id.toUpperCase()}]`; tools.push("allocation.status"); break;
    case "transfer_secondary": a = `Transfers to your trust, IRA custodian or spouse are allowed with manager consent under the operating agreement; the legal agent generates the assignment and the compliance agent re-checks the holder count against the 250-investor qualifying-fund limit (${S("qvcf")}). Third-party sales need company consent and right-of-first-refusal clearance. [doc:OA-9.2]`; tools.push("transfer.check"); break;
    case "waterfall_carry": { const o = netOutcome(50000, 3, 5, deal); a = `Deal-by-deal waterfall: 1) you get your full contribution back, 2) remaining profit splits ${pct(1 - deal.carry, 0)} to you / ${pct(deal.carry, 0)} to the lead. Example on ${deal.name}: $50,000 at a 3x exit → gross ${usd(o.gross)}, carry ${usd(o.carry)}, net ${usd(o.net)} (${o.moic.toFixed(2)}x). [doc:OA-6.1]`; tools.push("waterfall.calc"); break; }
    case "sub_agreement": a = `The legal agent can generate your subscription agreement for ${deal.name} now: ${deal.instrument}, your amount, accreditation representations, and the investor questionnaire pre-filled from your profile. You review and e-sign; counsel-approved template v3.2. Draft only until countersigned. [doc:SUB-TPL-3.2]`; tools.push("docgen.subscription"); break;
    case "operating_agreement": a = `Each deal is its own series of one LLC. The manager makes investment decisions; members vote on amendments that change economics (majority-in-interest) and cannot be charged fees not in the term sheet. Follow-ons are optional, offered pro rata. [doc:OA-3.1, OA-5.4]`; tools.push("doc.summarize"); break;
    case "side_letter": a = `Side letters are available for checks of $250,000+ (information rights, fee discount). An MFN clause gives every investor at the same size the same terms, and the compliance agent logs each side letter so no investor is treated unfairly without disclosure. [doc:SL-POLICY-1]`; tools.push("sideletter.policy"); break;
    case "esign_status": a = state.commits.length ? `Signed: ${state.commits.map(c => `${c.d} (${usd(c.amt)})`).join(", ")}. Countersignature by the manager is pending (usually same day).` : `Nothing pending. All prior documents are executed and filed in your document vault. [vault:DOCS-ALL]`; tools.push("esign.status"); break;
    default: a = "I can answer questions about deals, your portfolio, fees, taxes, compliance, funding and documents.";
  }
  return { a, tools };
}
RENDER.ask = () => {
  if ($("#v-ask").dataset.ready) return;
  $("#v-ask").dataset.ready = 1;
  $("#v-ask").innerHTML = `
  <div class="grid g-side">
    <div class="card"><h3>Ask Inside Round <span class="tag live">Runs on-device</span></h3>
      <div class="chat" id="chat"><div class="msg a"><div class="by">Router · 6 experts</div>Ask about a deal, your portfolio, fees, taxes, compliance, funding or documents. Every question is routed to the two most relevant experts; numbers come from calculators, not guesses.</div></div>
      <div class="chips">${["What is the valuation on Halcyon Bio?", "How is my portfolio doing?", "When is Form D due?", "Can I move my units to my IRA?", "Do I need pre-clearance from my employer?", "Summarize the operating agreement"].map(q => `<button class="chip" data-q2="${q}">${q}</button>`).join("")}</div>
      <form id="askF" class="row" style="margin-top:6px;flex-wrap:nowrap"><input type="text" id="askI" placeholder="Type a question…" autocomplete="off"><button class="btn" type="submit">Ask</button></form>
    </div>
    <div class="card"><h3>Agent activity</h3><div id="trace" class="muted">Routing details appear here: which experts the model picked, how confident it was, and which tools ran.</div></div>
  </div>`;
  document.querySelectorAll("[data-q2]").forEach(b => b.onclick = () => ask(b.dataset.q2));
  $("#askF").onsubmit = e => { e.preventDefault(); const v = $("#askI").value.trim(); if (v) { ask(v); $("#askI").value = ""; } };
};
function ask(q) {
  RENDER.ask();
  if (!IRMoE.W) { setTimeout(() => ask(q), 300); return; }
  const r = IRMoE.route(q), { a, tools } = answer(r.intent, q);
  const chat = $("#chat");
  chat.insertAdjacentHTML("beforeend", `<div class="msg u">${q.replace(/</g, "&lt;")}</div>`);
  chat.insertAdjacentHTML("beforeend", `<div class="msg a"><div class="by">${r.chosen.map(c => EXPERT_NAME[c.expert]).join(" + ")} · intent ${r.intent.replace(/_/g, " ")} · ${pct(r.conf, 0)}</div>${a.replace(/\n/g, "<br>")}<div class="src" style="margin-top:6px">Not investment, legal or tax advice.</div></div>`);
  chat.scrollTop = chat.scrollHeight;
  const chosen = new Set(r.chosen.map(c => c.expert));
  $("#trace").innerHTML = `<div class="muted" style="margin-bottom:8px">Gate probabilities across 6 experts (top-2 activated)</div>
    ${IRMoE.W.experts.map((e, k) => `<div class="gate ${chosen.has(e) ? "on" : ""}"><span>${EXPERT_NAME[e]}</span><div class="b"><i style="width:${r.gate[k] * 100}%"></i></div><span class="mono">${pct(r.gate[k], 0)}</span></div>`).join("")}
    <div class="trace" style="margin-top:12px">
      <div>› tokenize: ${r.nTokens} tokens → ${r.nFeats} hashed features</div>
      <div>› gate: top-2 = ${r.chosen.map(c => `${c.expert} (w=${c.w.toFixed(2)})`).join(", ")}</div>
      <div>› intent: ${r.topIntents.map(([i, p]) => `${i} ${pct(p, 0)}`).join(" · ")}</div>
      ${tools.map(t => `<div class="ok">✓ tool ${t}()</div>`).join("")}
      <div>› guardrail: advice disclaimer, sources attached</div>
      <div>› latency ${r.ms.toFixed(1)} ms · ${IRMoE.W.meta.params_active_per_query.toLocaleString()} of ${IRMoE.W.meta.params_total.toLocaleString()} params active</div>
    </div>`;
  if (!ask.n) ask.n = 0; if (++ask.n <= 5) addXP(10, "Asked a sharp question");
}

// ---------- AUTOPILOT ----------
const LANES = [
  { k: "ir", n: "Investor relations & comms", tasks: [["Draft daily newsfeed digest for 1,240 investors", "done"], ["Personalize Q4 letter per holder (6 series)", "q"], ["Send digest", "wait"]] },
  { k: "bk", n: "Bookkeeping & reporting", tasks: [["Match 14 incoming wires to commitments", "q"], ["Post SPV fee accruals to series ledgers", "q"], ["Generate capital account statements", "q"]] },
  { k: "co", n: "Compliance", tasks: [["Re-screen 1,240 investors (sanctions/PEP)", "q"], ["Form D for Northwind Series, due Dec 23", "wait"], ["Holder-count check vs 250 / $12M limit", "q"], ["Employer pre-clearance drafts (3)", "q"]] },
  { k: "fa", n: "Fund administration", tasks: [["Allocation ledger: Halcyon oversubscription check", "q"], ["Escrow tracker: Cobalt release Feb 2027", "q"], ["K-1 data package to tax preparer", "q"]] },
  { k: "lg", n: "Legal & document generation", tasks: [["Generate Ledgerline Series docs from term sheet", "q"], ["Diff docs vs term sheet (valuation, carry, fee)", "q"], ["Route to counsel for sign-off", "wait"]] }];
RENDER.autopilot = () => {
  const formD = addDays("2026-12-08", 15);
  $("#v-autopilot").innerHTML = `
  <div class="card" style="margin-bottom:16px"><div class="row between"><div><h3 style="margin:0">Today's operating cycle</h3><p class="muted">Agents do the work; anything that leaves the building (filings, investor emails, wires) waits for a human approval.</p></div>
    <div class="row"><button class="btn" id="runCycle">Run today's cycle</button><button class="btn ghost" id="genDoc">Generate a deal document</button></div></div></div>
  <div class="grid g3" id="lanes">${LANES.map(l => `<div class="lane"><h4>${l.n}</h4><ul>${l.tasks.map((t, i) => `<li><span>${t[0]}</span><span class="st ${t[1]}" id="t-${l.k}-${i}">${{ done: "Done", q: "Queued", wait: "Needs approval" }[t[1]]}</span></li>`).join("")}</ul></div>`).join("")}
    <div class="lane"><h4>Activity log</h4><div class="log" id="log">Waiting to run…</div></div></div>
  <div class="grid g2" style="margin-top:16px">
    <div class="card"><h3>Compliance calendar <span class="tag live">Rules sourced</span></h3><table><tbody>
      <tr><td>Form D, Northwind Series</td><td class="mono">${fmtDate(formD)}</td><td class="src">15 days after first sale (${S("formd")})</td></tr>
      <tr><td>Exempt reporting adviser Form ADV</td><td class="mono">60 days</td><td class="src">After first relying on the exemption (${S("advInstr")})</td></tr>
      <tr><td>Holder limit per series</td><td class="mono">250 / $12M</td><td class="src">Qualifying venture fund (${S("qvcf")}); otherwise 100 holders</td></tr>
      <tr><td>Self-certify accreditation</td><td class="mono">≥ $200k</td><td class="src">With written reps (${S("nal")})</td></tr>
    </tbody></table></div>
    <div class="card"><h3>Back-office economics <span class="tag sim">Planning estimate</span></h3>
      <label class="f">Deals per year: <b id="dpyL">60</b></label><input type="range" id="dpy" min="12" max="240" step="12" value="60">
      <div class="grid g2" style="margin:12px 0"><div class="kpi"><div class="l">Outsourced admin cost</div><div class="v" id="ecoA"></div><div class="s">At vendor list prices</div></div><div class="kpi"><div class="l">Automated cost</div><div class="v pos" id="ecoB"></div><div class="s">Agents + pass-through fees</div></div></div>
      <div class="math" id="ecoM"></div>
      <p class="src" style="margin-top:6px">Vendor benchmarks: ${S("angellist")}, ${S("sydecar")}. Internal costs are estimates for planning, not quotes.</p></div>
  </div>`;
  const eco = () => {
    const n = +$("#dpy").value; $("#dpyL").textContent = n;
    const vendor = n * 12000;
    const staffLegacy = Math.ceil(n / 15), staffAuto = Math.max(1, Math.ceil(n / 80));
    const legacy = vendor + staffLegacy * 140000, auto = n * (2000 + 450 + 600) + staffAuto * 160000 + 60000;
    $("#ecoA").textContent = usdK(legacy); $("#ecoB").textContent = usdK(auto);
    $("#ecoM").textContent = `Outsourced: ${n} × ~$12,000 SPV admin + ${staffLegacy} ops staff × $140k\n  = ${usd(legacy)}\nAutomated: ${n} × ($2,000 state fees + $450 KYC/bank + $600 counsel review)\n  + ${staffAuto} operator${staffAuto>1?"s":""} × $160k + $60k compute & software\n  = ${usd(auto)}\nSavings: ${usd(legacy - auto)} (${pct((legacy - auto) / legacy, 0)}) · per deal ${usd((legacy - auto) / n)}`;
  };
  $("#dpy").oninput = eco; eco();
  $("#runCycle").onclick = runCycle;
  $("#genDoc").onclick = genDoc;
};
function runCycle() {
  const log = $("#log"); log.innerHTML = ""; const steps = [];
  LANES.forEach(l => l.tasks.forEach((t, i) => steps.push([l, i, t])));
  let i = 0; const t0 = new Date();
  const tick = () => {
    if (i >= steps.length) { log.insertAdjacentHTML("beforeend", `<div class="pos">Cycle complete. 4 items wait for your approval.</div>`); addXP(25, "Ran the daily ops cycle"); return; }
    const [l, k, t] = steps[i++]; const el = $(`#t-${l.k}-${k}`);
    el.className = "st run"; el.textContent = "Running";
    setTimeout(() => {
      const fin = t[1] === "wait" ? "wait" : "done"; el.className = "st " + fin; el.textContent = fin === "wait" ? "Needs approval" : "Done";
      const ts = new Date(t0.getTime() + i * 7000).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
      log.insertAdjacentHTML("beforeend", `<div>${ts} · ${l.n.split(" ")[0]} · ${t[0]} ${fin === "wait" ? "→ held for approval" : "✓"}</div>`); log.scrollTop = log.scrollHeight; tick();
    }, 280);
  };
  tick();
}
function genDoc() {
  const d = D.deals.find(x => x.id === state.deal);
  const md = `# ${d.name} Series: Summary of Terms (DRAFT, for counsel review)\n\nIssuer vehicle: ${d.name} Series, a series of Inside Round SPV LLC (Delaware)\nPortfolio company security: ${d.instrument}\nPost-money valuation: ${usd(d.post)}\nLiquidation preference: ${d.pref}\nPro rata rights: ${d.proRata ? "Yes, offered to members pro rata" : "No"}\nTarget raise: ${usd(d.raise)} | Minimum per investor: ${usd(d.minimum)}\nClosing date: ${d.closes}\nSetup fee: ${usd(d.spvFee)} one-time, allocated pro rata\nManagement fee: none | Carried interest: ${pct(d.carry, 0)} of profits after return of capital, deal-by-deal\nOffering exemption: Rule 506(b) or 506(c) of Regulation D (manager to elect); Form D within 15 days of first sale\nInvestor eligibility: accredited investors; holder count capped to stay within Investment Company Act 3(c)(1)\nTransfers: manager consent required\nReporting: quarterly updates, annual K-1\n\nGenerated ${new Date().toISOString().slice(0, 10)} by the Inside Round legal agent from counsel-approved template v3.2. Not legal advice.\n`;
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([md], { type: "text/markdown" })); a.download = `${d.name.replace(/\s+/g, "-")}-summary-of-terms-DRAFT.md`; document.body.appendChild(a); a.click(); a.remove();
  toast("Draft term summary downloaded");
}

// ---------- VENTURE IQ ----------
RENDER.iq = () => {
  const badges = [["First deal", 1], ["Pass with a reason", 1], ["Read 10 memos", 1], ["Diligence contributor", 1], ["Scout", 0], ["Co-lead", 0], ["Board observer", 0], ["Founder mentor", 0]];
  $("#v-iq").innerHTML = `
  <div class="card" style="margin-bottom:16px"><h3>Your path from corporate leader to venture insider</h3>
    <div class="path">${["Investor", "Diligence contributor", "Scout", "Co-lead", "Board observer", "Post-corporate GP / director"].map((s, i) => `<div class="${i < 1 ? "done" : i === 1 ? "now" : ""}">${s}</div>`).join("")}</div>
    <p class="muted" style="margin-top:12px">You move up by doing real work: expert calls for deals in your industry, written diligence notes rated by deal leads, and sourcing companies the team invests in. Each step unlocks more access (lead calls, carry share as a scout, board-observer seats).</p></div>
  <div class="grid g-side">
    <div class="card quiz"><h3>3-minute lessons <span class="tag">+XP</span></h3><div id="quizzes">${D.quizzes.map((z, i) => `<div style="margin-bottom:16px" data-qz="${i}"><b>${z.q}</b>${z.a.map((o, j) => `<button class="opt" data-o="${j}">${o}</button>`).join("")}<div class="muted" data-l style="display:none">${z.lesson}</div></div>`).join("")}</div></div>
    <div class="grid" style="align-content:start">
      <div class="card"><h3>Badges</h3><div class="grid g4">${badges.map(([b, on]) => `<div class="badge ${on ? "" : "lock"}"><div class="ic">${svg("iq")}</div>${b}</div>`).join("")}</div></div>
      <div class="card"><h3>Cohort leaderboard <span class="tag sim">Pseudonymous, simulated</span></h3><table><tbody>
        ${[["CFO, Fortune 50 retailer", 3820], ["SVP Ops, global logistics", 2960], ["You", state.xp], ["GM, medical devices", 1210], ["VP Product, payments", 980]].sort((a, b) => b[1] - a[1]).map((r, i) => `<tr><td class="mono">${i + 1}</td><td>${r[0] === "You" ? "<b>You</b>" : r[0]}</td><td class="n">${r[1].toLocaleString()} XP</td></tr>`).join("")}</tbody></table></div>
    </div>
  </div>`;
  document.querySelectorAll("[data-qz]").forEach(box => {
    const i = +box.dataset.qz, z = D.quizzes[i];
    box.querySelectorAll(".opt").forEach(b => b.onclick = () => {
      if (state.quizDone[i]) return; state.quizDone[i] = 1;
      const j = +b.dataset.o; b.classList.add(j === z.c ? "right" : "wrong"); box.querySelectorAll(".opt")[z.c].classList.add("right");
      box.querySelector("[data-l]").style.display = "block"; if (j === z.c) addXP(z.xp, "Lesson complete"); else toast("Not quite. Read the lesson and try the next one");
    });
  });
};

// ---------- MODEL LAB ----------
RENDER.model = () => {
  const m = IRMoE.W ? IRMoE.W.meta : null; if (!m) { setTimeout(RENDER.model, 300); return; }
  const r = m.results;
  $("#v-model").innerHTML = `
  <div class="grid g4" style="margin-bottom:16px">${kpi("Unseen-phrasing accuracy", pct(r.heldout.intent_acc_dense), "24 intents, dense gating")}${kpi("Served (top-2 sparse)", pct(r.heldout.intent_acc_top2), "2 of 6 experts active")}${kpi("Routing accuracy", pct(r.heldout.routing_acc), "Picked the right expert")}${kpi("Parameters", (m.params_total / 1000).toFixed(0) + "k", (m.params_active_per_query / 1000).toFixed(0) + "k active per question")}</div>
  <div class="grid g2">
    <div class="card"><h3>IR-MoE-6 architecture <span class="tag live">Trained in this build</span></h3>
      <div class="arch"><div class="full">Question → hashed word, pair and character features (${m.config.D} dims)</div><div class="full">Gate network · softmax over 6 experts · keep top-2</div>
      ${m.experts.map(e => `<div>${EXPERT_NAME[e]}</div>`).join("")}<div class="full">Weighted mix → 24 intents → deterministic tools → grounded answer</div></div>
      <table><thead><tr><th>Expert</th><th class="n">Unseen-phrasing accuracy</th><th class="n">Activation share</th></tr></thead><tbody>${m.experts.map(e => `<tr><td>${EXPERT_NAME[e]}</td><td class="n">${pct(m.per_expert_heldout_acc[e], 0)}</td><td class="n">${pct(m.expert_activation_share[e], 0)}</td></tr>`).join("")}</tbody></table>
      <p class="src" style="margin-top:8px">Trained on ${m.train_rows.toLocaleString()} synthetic questions in ${m.train_seconds}s on CPU; tested on ${m.heldout_rows} questions from phrasing templates the model never saw. Synthetic data overstates real-world accuracy; production needs real, anonymized investor questions.</p></div>
    <div class="card"><h3>Scaling path: the language model</h3><table><tbody>
      <tr><td><b>Now</b></td><td>IR-MoE-6 router in the browser picks experts and tools. Answers are assembled from ledgers and documents, so numbers are never invented.</td></tr>
      <tr><td><b>Next</b></td><td>IR-MoE-6x1.5B: six LoRA-tuned Qwen2.5-1.5B experts merged with mergekit-moe (top-2 + shared base expert) so answers are written in natural language. Scripts are in the repo; training needs one 24 GB GPU (${S("mergekit")}).</td></tr>
      <tr><td><b>Buy option</b></td><td>LoRA on Qwen3-30B-A3B: 30.5B total, 3.3B active, 128 experts with 8 active per token (${S("qwen")}). Fully open alternative: OLMoE-1B-7B (${S("olmoe")}).</td></tr>
      <tr><td><b>Guardrails</b></td><td>Every answer cites a document or ledger id; calculations run in tools; employer-conflict questions always route to compliance; no personalized advice.</td></tr></tbody></table>
      <h3 style="margin-top:14px">Try the router</h3><div class="row" style="flex-wrap:nowrap"><input type="text" id="labI" value="is my k1 late for orbital freight"><button class="btn" id="labB">Route</button></div><div id="labO" class="trace" style="margin-top:10px"></div></div>
  </div>`;
  const run = () => { const o = IRMoE.route($("#labI").value); $("#labO").innerHTML = o.chosen.map(c => `<div>expert ${EXPERT_NAME[c.expert]} · gate ${pct(c.p, 0)}</div>`).join("") + `<div class="ok">intent ${o.intent} · ${pct(o.conf, 0)} · ${o.ms.toFixed(1)} ms</div>`; };
  $("#labB").onclick = run; run();
};

// ---------- RESEARCH ----------
RENDER.research = () => {
  const rows = [
    ["AngelList", "SPV and fund admin; investor network", "$8k setup + $2k blue sky per SPV, capped at 10% of raise", "angellist", "Back office for syndicate leads; investor experience is generic"],
    ["Sydecar", "SPV-only administration", "2% of raise, $2,500–$12,500, + $2,000 regulatory", "sydecar", "Fast, priced per deal; no investor education or community layer"],
    ["Alumni Ventures Syndicates", "Deal-by-deal for individuals", "$10k minimum, 1–2 deals a month", "av", "Closest in spirit; community built on alumni, not corporate role"],
    ["Carta / Juniper Square", "Fund ERP plus AI agents", "Quote-based; agents for reconciliation and admin oversight", "carta", "Built for GPs and institutions, not individual corporate investors"],
    ["AI-native LP platforms", "Vessel, Fundwave and others", "AI LP reports, IR chatbots, MCP access", "lpai", "Automate the GP side; nobody owns the corporate-professional investor"]];
  $("#v-research").innerHTML = `
  <div class="card tbl" style="margin-bottom:16px"><h3>Who does what today</h3><table><thead><tr><th>Platform</th><th>What it does</th><th>Published economics</th><th>Gap Inside Round fills</th></tr></thead><tbody>
    ${rows.map(r => `<tr><td><b>${r[0]}</b></td><td>${r[1]}</td><td>${r[2]} <div class="src">${S(r[3])}</div></td><td>${r[4]}</td></tr>`).join("")}</tbody></table></div>
  <div class="grid g2">
    <div class="card"><h3>The wedge</h3><ul style="padding-left:18px;font-size:14px;line-height:1.7">
      <li><b>Investor experience for executives</b>: deal-by-deal decisions with visible math, a daily feed tied to holdings, and Ask answers with sources.</li>
      <li><b>Employer-compliance layer</b>: conflict screening and pre-clearance drafts, which matters to Fortune 500 employees and which generic platforms skip.</li>
      <li><b>Venture IQ</b>: lessons, badges and a real path (contributor → scout → co-lead → board observer) so investors become more useful in venture over time.</li>
      <li><b>Automated backbone</b>: five agent lanes with human approval on anything external, so you don't need a large back office.</li></ul></div>
    <div class="card"><h3>Rules the platform runs on</h3><ul style="padding-left:18px;font-size:14px;line-height:1.7">
      <li>Form D within 15 calendar days of the first irrevocable commitment (${S("formd")}).</li>
      <li>$200k+ checks can self-certify accreditation with written reps under 506(c) (${S("nal")}).</li>
      <li>Each series stays under 250 holders and $12M as a qualifying venture fund, or 100 holders otherwise (${S("qvcf")}).</li>
      <li>Deal managers usually report as exempt reporting advisers on Form ADV (${S("era")}).</li>
      <li>Pending: a House bill would lift the limits to $50M and 500 investors (${S("ican")}).</li></ul>
      <p class="note" style="margin-top:10px">Broker-dealer, adviser and state questions need securities counsel before launch. This build is a product prototype, not legal advice.</p></div>
  </div>`;
};

// ---------- boot ----------
const fromHash = () => { const [v, id] = location.hash.slice(1).split("/"); if (id && D.deals.some(d => d.id === id)) state.deal = id; return VIEWS.some(x => x[0] === v) ? v : null; };
nav(); go(fromHash() || "today");
window.addEventListener("hashchange", () => { const prev = state.deal, v = fromHash(); if (v && (v !== state.view || state.deal !== prev)) go(v); });
IRMoE.load("moe-weights.json").then(() => { if (state.view === "model") RENDER.model(); }).catch(e => console.error(e));
})();
