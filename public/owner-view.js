/*
  RHKLytics demo: "Salon owner view"
  A live, read-only bookings dashboard on the demo page, so a prospect can book
  in the chat and watch the booking arrive, the way the salon would see it.

  <div id="rk-owner"></div>   (optional: where to put it; otherwise it goes at the end of <main>)
  <script src="/owner-view.js" data-business="glow-studio" data-color="#B8466B"></script>

  Other visitors' names and mobiles never reach the browser. Bookings made in
  this browser show the name the visitor typed, kept only in this browser.
  For demos only: real clients use the password-protected /admin.html.
*/
(function () {
  const script = document.currentScript;
  const ds = script?.dataset || {};
  const biz = (ds.business || "").toLowerCase();
  if (!biz) return;
  const color = ds.color || "#0F7C78";
  const api = new URL("/api/demo-bookings", script?.src || location.href).href;
  const POLL_MS = 15000;

  // ---------- This browser's own bookings (ref hash -> name) ----------
  const memKey = "rk-own-" + biz;
  let own = {};
  try { own = JSON.parse(localStorage.getItem(memKey) || "{}") || {}; } catch { own = {}; }
  const saveOwn = () => { try { localStorage.setItem(memKey, JSON.stringify(own)); } catch {} };
  async function hashRef(ref) {
    try {
      const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(biz + ":" + ref));
      return Array.from(new Uint8Array(buf)).map(x => x.toString(16).padStart(2, "0")).join("").slice(0, 16);
    } catch { return null; }
  }

  // ---------- Styles ----------
  const css = document.createElement("style");
  css.textContent = `
  .rko{--rko:${color};padding:52px 0;background:#f3f5f6;border-top:1px solid #e4e7ea;border-bottom:1px solid #e4e7ea;color:#1d2430;font:400 15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
  .rko *{box-sizing:border-box}
  .rko-wrap{width:min(1000px,100% - 32px);margin-inline:auto}
  .rko-head{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;justify-content:space-between}
  .rko h2{font-size:1.7rem;line-height:1.15;margin:0;display:flex;align-items:center;gap:10px}
  .rko-live{font-size:.75rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#0A5A57;background:#E3F2F0;border-radius:999px;padding:3px 10px;display:inline-flex;align-items:center;gap:6px}
  .rko-live i{width:8px;height:8px;border-radius:50%;background:#1E9E6A;display:inline-block;animation:rko-pulse 1.6s infinite}
  @keyframes rko-pulse{0%,100%{opacity:1}50%{opacity:.3}}
  .rko-sub{color:#5d6673;margin:8px 0 20px;max-width:70ch}
  .rko-nav{display:flex;align-items:center;gap:6px}
  .rko button{font:inherit;font-weight:600;border:1px solid #cfd5da;background:#fff;color:#1d2430;border-radius:10px;padding:7px 12px;cursor:pointer}
  .rko button:focus-visible{outline:3px solid #F4B33E;outline-offset:2px}
  .rko-date{font-weight:700;min-width:13ch;text-align:center}
  .rko-kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:14px}
  .rko-kpi{background:#fff;border:1px solid #e4e7ea;border-radius:14px;padding:14px 16px}
  .rko-kpi span{display:block;font-size:.78rem;color:#5d6673;text-transform:uppercase;letter-spacing:.04em;font-weight:600}
  .rko-kpi b{display:block;font-size:1.55rem;line-height:1.2;margin-top:4px;font-variant-numeric:tabular-nums}
  .rko-kpi small{color:#5d6673;font-size:.8rem}
  .rko-panel{background:#fff;border:1px solid #e4e7ea;border-radius:14px;padding:6px 14px 10px}
  .rko-scroll{overflow-x:auto}
  .rko table{width:100%;border-collapse:collapse;font-size:14px}
  .rko th,.rko td{text-align:left;padding:11px 8px;border-bottom:1px solid #eef0f2;white-space:nowrap}
  .rko tr:last-child td{border-bottom:0}
  .rko th{color:#5d6673;font-weight:600;font-size:12px;text-transform:uppercase;letter-spacing:.04em}
  .rko td.t{font-variant-numeric:tabular-nums;font-weight:600}
  .rko tr.x td{color:#9aa1aa;text-decoration:line-through}
  .rko tr.x td.st{text-decoration:none}
  .rko tr.new td{animation:rko-flash 3s ease-out}
  @keyframes rko-flash{0%,40%{background:#FFF3C4}100%{background:transparent}}
  .rko-tag{font-size:12px;padding:2px 8px;border-radius:999px;background:#E3F2F0;color:#0A5A57;white-space:nowrap}
  .rko-tag.wa{background:#E2F6E9;color:#146C3A}.rko-tag.own{background:#FFF3D6;color:#6B4A00}
  .rko-tag.you{background:var(--rko);color:#fff;margin-left:6px}
  .rko-tag.x{background:#F1F2F4;color:#5d6673}.rko-tag.fix{background:#FDEBEC;color:#8A1C1C}
  .rko-hid{color:#8a929c;font-style:italic}
  .rko-empty{color:#5d6673;padding:22px 4px;margin:0}
  .rko-foot{font-size:.85rem;color:#5d6673;margin:12px 0 0}
  .rko-toast{position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:2147483600;background:#1d2430;color:#fff;border-radius:999px;padding:10px 10px 10px 18px;display:flex;gap:12px;align-items:center;box-shadow:0 8px 28px rgba(0,0,0,.25);font:600 14px/1.3 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
  .rko-toast button{font:inherit;border:0;border-radius:999px;padding:7px 14px;background:${color};color:#fff;cursor:pointer}
  .rko-toast[hidden]{display:none}
  @media (max-width:760px){.rko-kpis{grid-template-columns:1fr 1fr}.rko-kpi b{font-size:1.3rem}}
  `;
  document.head.appendChild(css);

  // ---------- Markup ----------
  const sec = document.createElement("section");
  sec.className = "rko"; sec.id = "owner-view"; sec.setAttribute("dir", "ltr"); sec.setAttribute("lang", "en");
  sec.setAttribute("aria-labelledby", "rko-title");
  sec.innerHTML = `
  <div class="rko-wrap">
    <div class="rko-head">
      <h2 id="rko-title">Salon owner view <span class="rko-live"><i></i>Live</span></h2>
      <div class="rko-nav">
        <button type="button" data-d="-1" aria-label="Previous day">&larr;</button>
        <span class="rko-date" aria-live="polite"></span>
        <button type="button" data-d="1" aria-label="Next day">&rarr;</button>
        <button type="button" data-d="0">Today</button>
      </div>
    </div>
    <p class="rko-sub"></p>
    <div class="rko-kpis">
      <div class="rko-kpi"><span>Bookings</span><b data-k="count">0</b><small data-k="countSub"></small></div>
      <div class="rko-kpi"><span>Expected revenue</span><b data-k="rev">AED 0</b><small data-k="revSub"></small></div>
      <div class="rko-kpi"><span>Booked by the assistant</span><b data-k="ai">0</b><small data-k="aiSub"></small></div>
      <div class="rko-kpi"><span data-k="nextLabel">Next appointment</span><b data-k="next">None</b><small data-k="nextSub"></small></div>
    </div>
    <div class="rko-panel">
      <div class="rko-scroll"><table>
        <thead><tr><th>Time</th><th>Service</th><th data-k="staffHead">Staff</th><th>Client</th><th>Price</th><th>Booked via</th><th>Status</th></tr></thead>
        <tbody></tbody>
      </table></div>
      <p class="rko-empty" hidden>No bookings yet on this day. Ask the assistant to book an appointment and watch it appear here.</p>
    </div>
    <p class="rko-foot"></p>
  </div>`;
  const mount = document.getElementById("rk-owner");
  if (mount) mount.replaceWith(sec);
  else (document.querySelector("main") || document.body).appendChild(sec);

  const toast = document.createElement("div");
  toast.className = "rko-toast"; toast.hidden = true; toast.setAttribute("role", "status");
  toast.innerHTML = '<span>New booking received</span><button type="button">See owner view</button>';
  document.body.appendChild(toast);
  toast.querySelector("button").addEventListener("click", () => {
    toast.hidden = true;
    const open = document.querySelector(".rk-panel.rk-open");
    if (open && window.innerWidth <= 480) document.querySelector(".rk-launch")?.click();   // phone: close the chat so the view is visible
    sec.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  const $ = (sel) => sec.querySelector(sel);
  const k = (name) => sec.querySelector(`[data-k="${name}"]`);
  const tbody = $("tbody");

  // ---------- Helpers ----------
  const addDays = (d, n) => { const x = new Date(d + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const niceDate = (d) => new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  const niceTime = (t) => { const [h, m] = t.split(":").map(Number); return ((h + 11) % 12 + 1) + ":" + String(m).padStart(2, "0") + (h < 12 ? " am" : " pm"); };
  const aed = (n) => "AED " + Math.round(n).toLocaleString("en-US");
  function priceValue(b) {
    if (b.free || /^free$/i.test(b.price)) return { n: 0, from: false };
    const m = /([\d,]+(?:\.\d+)?)/.exec(b.price || "");
    return { n: m ? Number(m[1].replace(/,/g, "")) : 0, from: /from/i.test(b.price || "") };
  }
  const SOURCES = { chat: ["Website chat", ""], whatsapp: ["WhatsApp", "wa"], owner: ["Phone / walk-in", "own"] };

  // ---------- State ----------
  let date = null, today = null, last = null, highlight = new Set(), seen = null, timer = null, busy = false;

  async function load(showNew) {
    if (busy) return; busy = true;
    try {
      const res = await fetch(api + "?b=" + encodeURIComponent(biz) + (date ? "&date=" + date : ""), { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) { if (!last) sec.hidden = true; return; }
      sec.hidden = false;
      today = data.today; date = data.date; last = data;
      // Bookings that arrived since the last refresh (from any visitor, WhatsApp or the salon).
      const ids = new Set(data.bookings.map(b => b.h + b.status));
      if (seen && showNew) data.bookings.forEach(b => { if (!seen.has(b.h + b.status)) highlight.add(b.h); });
      seen = ids;
      render(data);
    } catch { /* offline: keep what is on screen */ }
    finally { busy = false; }
  }

  function render(d) {
    const name = d.name;
    $(".rko-sub").textContent = `This is the screen ${name} would see. Book an appointment with the assistant (bottom corner) and it appears here within seconds, with the service, ${d.staffLabel.toLowerCase()}, price and how it was booked. The calendar is shared, so a time booked here disappears from the chat for everyone.`;
    $(".rko-foot").textContent = "Demo only. Other visitors' names and numbers are hidden; bookings you make show your name only on this device. In the real setup the salon also sees the client's mobile, notes and photos, can add phone bookings, and can download everything to Excel." + (d.prospect ? ` Bookings made here are not sent to ${name}.` : "");
    $(".rko-date").textContent = d.date === d.today ? "Today, " + niceDate(d.date) : niceDate(d.date);
    k("staffHead").textContent = d.staffLabel;

    const active = d.bookings.filter(b => b.status !== "cancelled");
    const cancelled = d.bookings.length - active.length;
    let rev = 0, from = false;
    active.forEach(b => { const p = priceValue(b); rev += p.n; from = from || p.from; });
    const ai = active.filter(b => b.source === "chat" || b.source === "whatsapp").length;
    const mins = active.reduce((s, b) => { const [h1, m1] = b.time.split(":").map(Number), [h2, m2] = b.end.split(":").map(Number); return s + (h2 * 60 + m2) - (h1 * 60 + m1); }, 0);

    k("count").textContent = String(active.length);
    k("countSub").textContent = [mins ? (Math.round(mins / 6) / 10) + " hours booked" : "", cancelled ? cancelled + " cancelled" : ""].filter(Boolean).join(" · ");
    k("rev").textContent = aed(rev);
    k("revSub").textContent = from ? "at least: some prices are 'from'" : "";
    k("ai").textContent = String(ai);
    k("aiSub").textContent = active.length ? Math.round(ai / active.length * 100) + "% of bookings, no phone calls" : "";

    let next = null;
    if (d.date === d.today) {
      next = active.find(b => b.time >= (d.now || "00:00")) || null;
      k("nextLabel").textContent = "Next appointment";
    } else {
      next = active[0] || null;
      k("nextLabel").textContent = "First appointment";
    }
    k("next").textContent = next ? niceTime(next.time) : "None";
    k("nextSub").textContent = next ? next.service + (d.named ? " · " + next.staff : "") : "";

    tbody.innerHTML = "";
    $(".rko-empty").hidden = d.bookings.length > 0;
    for (const b of d.bookings) {
      const tr = document.createElement("tr");
      if (b.status === "cancelled") tr.className = "x";
      if (highlight.has(b.h)) tr.classList.add("new");
      const cell = (text, cls) => { const td = document.createElement("td"); if (cls) td.className = cls; if (text != null) td.textContent = text; tr.appendChild(td); return td; };
      cell(niceTime(b.time) + " – " + niceTime(b.end), "t");
      const svc = cell(b.service);
      if (b.free) { const t = document.createElement("span"); t.className = "rko-tag fix"; t.textContent = "Free fix"; svc.append(" ", t); }
      cell(b.staff);
      const who = cell(null);
      if (own[b.h]) {
        who.textContent = own[b.h];
        const t = document.createElement("span"); t.className = "rko-tag you"; t.textContent = "You"; who.appendChild(t);
      } else {
        const s = document.createElement("span"); s.className = "rko-hid"; s.textContent = "Hidden in demo"; who.appendChild(s);
      }
      cell(b.free ? "Free" : b.price);
      const via = cell(null); const [label, cls] = SOURCES[b.source] || [b.source || "Other", ""];
      const tag = document.createElement("span"); tag.className = "rko-tag " + cls; tag.textContent = label; via.appendChild(tag);
      const st = cell(null, "st"); const stag = document.createElement("span");
      stag.className = "rko-tag" + (b.status === "cancelled" ? " x" : "");
      stag.textContent = b.status === "cancelled" ? "Cancelled" : b.moved ? "Moved" : "Confirmed";
      st.appendChild(stag);
      tbody.appendChild(tr);
    }
    setTimeout(() => highlight.clear(), 3500);
  }

  // ---------- Events ----------
  sec.querySelectorAll(".rko-nav button").forEach(btn => btn.addEventListener("click", () => {
    const step = Number(btn.dataset.d);
    date = step === 0 ? today : addDays(date || today, step);
    seen = null; load(false);
  }));

  window.addEventListener("rk-booked", async (e) => {
    const b = e.detail || {};
    const h = b.ref && await hashRef(b.ref);
    if (h) { own[h] = String(b.name || "You").slice(0, 60); saveOwn(); highlight.add(h); }
    if (b.date) date = b.date;
    await load(true);
    toast.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(() => { toast.hidden = true; }, 9000);
  });
  window.addEventListener("rk-cancelled", (e) => { if (e.detail?.date) date = e.detail.date; load(true); });

  function schedule() {
    clearInterval(timer);
    timer = setInterval(() => { if (document.visibilityState === "visible") load(true); }, POLL_MS);
  }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") load(true); });

  load(false); schedule();
})();
