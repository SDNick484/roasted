"use strict";
const ADMIN = location.pathname.startsWith("/admin");
const API = ADMIN ? "/admin/api" : "/api";
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const view = $("#view");
const S = { facets: null, features: null, q: "", origin: "", process: "", method: "", sort: "recent", rsort: "name", editor: ADMIN };

async function api(path, opts = {}) {
  const o = { headers: {}, ...opts };
  if (o.body && !(o.body instanceof FormData)) { o.headers["Content-Type"] = "application/json"; o.body = JSON.stringify(o.body); }
  const r = await fetch((path.startsWith("/") ? "" : API + "/") + path, o);
  let data = null;
  try { data = await r.json(); } catch { /* not JSON */ }
  if (!r.ok) {
    if (r.status === 401 && ADMIN) toast("Your sign-in expired. Reload the page to sign in again.");
    const e = new Error((data && data.error) || `Request failed (${r.status})`); e.status = r.status; e.data = data; throw e;
  }
  return data;
}
// toast(msg) shows a message. toast(msg, "Undo", fn) adds a button that runs fn, and stays up longer.
function toast(msg, action, onAction) {
  const t = $("#toast");
  t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button type="button">${esc(action)}</button>` : ""}`;
  t.classList.toggle("act", !!action);
  t.classList.add("show");
  const hide = () => { t.classList.remove("show", "act"); $("button", t)?.remove(); };
  const expire = () => { if (t.contains(document.activeElement)) toast._t = setTimeout(expire, 2000); else hide(); };
  if (action) $("button", t).onclick = () => { hide(); onAction(); };
  clearTimeout(toast._t); toast._t = setTimeout(expire, action ? 7000 : 3400);
}
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const todayISO = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const fmtDay = (d) => { if (!d) return ""; const t = new Date(d.slice(0, 10) + "T12:00:00"); return isNaN(t) ? d : t.toLocaleDateString(undefined, { month: "short", day: "numeric", year: t.getFullYear() === new Date().getFullYear() ? undefined : "numeric" }); };
/* test:begin util */
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const n1 = (x) => (x == null ? "" : (+x % 1 ? (+x).toFixed(1) : String(Math.round(+x))));
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : "");
/* test:end util */
const grams = (g) => { if (!g) return ""; const oz = g / 28.3495; return Math.abs(oz - Math.round(oz)) < 0.15 ? `${Math.round(oz)} oz` : `${Math.round(g)} g`; };
const money = (p, c) => p == null ? "" : new Intl.NumberFormat(undefined, { style: "currency", currency: c || "USD", maximumFractionDigits: p % 1 ? 2 : 0 }).format(p);
const place = (b) => [b.shop, b.city, b.country && b.country !== "United States" ? b.country : null].filter(Boolean).join(", ");

function rate(r, cls = "") {
  if (r == null) return `<span class="rate none ${cls}" title="Not rated">–</span>`;
  const p = Math.round(8 + r * 6);  // tint stays light enough for ink text (≥4.5:1) in both themes
  return `<span class="rate ${r >= 9 ? "gold" : ""} ${cls}" style="--p:${p}%" title="${n1(r)} out of 10">${n1(r)}</span>`;
}
function ageText(days, prefix = "") {
  if (days == null) return "";
  const t = days === 0 ? "roasted today" : days === 1 ? "1 day off roast" : `${days} days off roast`;
  return `<span class="age ${days >= 4 && days <= 21 ? "fresh" : ""}">${prefix}${t}</span>`;
}
const img = (file, thumb = true, cls = "") => file ? `<img class="${cls}" loading="lazy" src="/photos/${thumb ? "t-" : ""}${esc(file)}" alt="">` : "";
// line icons (24px grid, 1.75px stroke) instead of emoji, per Café Green
const ICONS = {
  cup: '<path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 11h1.5a2.5 2.5 0 0 1 0 5H17"/><path d="M8 3.5c0 1.5 1 1.5 1 3M12 3.5c0 1.5 1 1.5 1 3"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>',
  sparkle: '<path d="M11 3l1.8 5.2L18 10l-5.2 1.8L11 17l-1.8-5.2L4 10l5.2-1.8z"/><path d="M19 14l.8 2.2L22 17l-2.2.8L19 20l-.8-2.2L16 17l2.2-.8z"/>',
  pin: '<path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  off: '<circle cx="12" cy="12" r="7.5"/>',
  x: '<path d="M7 7l10 10M17 7L7 17"/>',
  star: '<path d="M12 4l2.4 5 5.4.6-4 3.7 1.1 5.3L12 16l-4.9 2.6 1.1-5.3-4-3.7 5.4-.6z"/>',
  feed: '<path d="M5 6h14M5 12h14M5 18h9"/>',
  bag: '<path d="M7 3h10l1.5 18h-13zM6.6 7.5h10.8M9.5 12h5v5h-5z"/>',
  shop: '<path d="M4 10v10h16V10M3 10l2-6h14l2 6zM10 20v-5h4v5"/>',
  stats: '<path d="M5 20v-7M12 20V4M19 20v-11"/>',
  more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>',
  signin: '<path d="M14 4h5v16h-5M4 12h11M11 8l4 4-4 4"/>',
  back: '<path d="M14.5 6l-6 6 6 6"/>',
};
const icon = (n, cls = "") => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
const BEAN = icon("cup", "lg");

async function facets(force) { if (!S.facets || force) S.facets = await api("facets"); return S.facets; }
async function features() { if (!ADMIN) return {}; if (!S.features) S.features = await api("features"); return S.features; }

/* ---------- shared page pieces ---------- */
// backLink("#/coffees", "Coffees")
const backLink = (href, label) => `<a class="back" href="${esc(href)}">${icon("back")}${esc(label)}</a>`;
// pageHead("Coffees", "12 bags"); `extra` is trusted HTML placed after the text.
const pageHead = (title, sub = "", extra = "") => `<div class="page-head"><h1>${esc(title)}</h1>${sub ? `<span class="muted">${esc(sub)}</span>` : ""}${extra}</div>`;
// statusPill(bag.status): "open", "sealed", or "finished"
const statusPill = (status) => `<span class="pill ${esc(status)}">${esc(cap(status))}</span>`;

/* test:begin scale */
/* ---------- shared rating scale: one 0 to 10 axis ----------
   A "mark" is any object with { method, rating }, so reviews work as they are. rating null or missing means not rated.
     scaleLanes(marks, width = 226) -> [{ ...mark, rated, lane, flip }], best first, unrated last. Pure.
     scaleGrid()                    -> gridlines, to go inside a .sc element
     scaleAxis()                    -> the numbered 0 to 10 axis, its own .sc element
     scaleMarks(marks, opts)        -> the labelled marks in stacked lanes (hidden from screen readers)
     scaleText(marks)               -> the text equivalent, e.g. "V60 9 out of 10, Drip not rated"
     scale(marks, opts)             -> a whole plot: .sc with gridlines, text equivalent, and marks
   opts: { width, focus, label }. width is the narrowest plot width in px the scale will be drawn at (it only decides
   lane stacking), focus is a method name that dims the others, label starts the screen reader text (default "Brews").
   Set --row on an ancestor when the plot is not on a card, so labels can mask the gridlines.
   Example: scaleAxis() + scale([{ method: "V60", rating: 9 }, { method: "Drip", rating: null }]) */
const isRated = (m) => m.rating !== null && m.rating !== undefined;
function scaleLanes(marks, width = 226) {
  const lanes = [];
  return [...marks].sort((a, b) => (isRated(b) ? b.rating : -1) - (isRated(a) ? a.rating : -1)).map((m) => {
    const rated = isRated(m);
    const w = Math.min(String(m.method).length, 16) * 7.2 + 12;  // label width, ellipsized in CSS past 16 characters
    const x = rated ? (m.rating / 10) * width : -24;             // unrated marks park left of zero
    const flip = !rated || x + 18 < w;                           // label goes right of the mark when the left is short
    const from = flip ? x - 20 : x - 18 - w;
    const to = flip ? x + 20 + w + (rated ? 0 : 62) : x + 20;    // 62: room for ", not rated"
    let lane = 0;
    while ((lanes[lane] || []).some(([p, q]) => from < q + 4 && to > p - 4)) lane++;
    (lanes[lane] = lanes[lane] || []).push([from, to]);
    return { ...m, rated, lane, flip };
  });
}
const scaleGrid = () => [0, 2, 4, 6, 8, 10].map((v) => `<i class="${v ? "" : "z"}" style="--v:${v}" aria-hidden="true"></i>`).join("");
const scaleAxis = () => `<div class="sc axis" aria-hidden="true">${[0, 2, 4, 6, 8, 10].map((v) => `<u style="--v:${v}">${v}</u>`).join("")}</div>`;
function scaleMarks(marks, { width, focus } = {}) {
  const placed = scaleLanes(marks, width);
  const out = placed.map((m) => {
    const cls = ["mk", m.rated ? (m.rating >= 9 ? "gold" : "") : "none", m.flip ? "rt" : "",
      focus && focus.toLowerCase() !== String(m.method).toLowerCase() ? "dim" : ""].filter(Boolean).join(" ");
    return `<span class="${cls}" style="--v:${m.rated ? +m.rating : 0};--l:${m.lane}"><b>${m.rated ? n1(m.rating) : "–"}</b><span><em>${esc(m.method)}</em>${m.rated ? "" : ", not rated"}</span></span>`;
  }).join("");
  return `<div class="lanes" style="--n:${Math.max(1, ...placed.map((m) => m.lane + 1))}" aria-hidden="true">${out}</div>`;
}
const scaleText = (marks) => marks.map((m) => `${m.method} ${isRated(m) ? `${n1(m.rating)} out of 10` : "not rated"}`).join(", ");
const scale = (marks, opts = {}) => `<div class="sc">${scaleGrid()}<span class="sr">${esc(opts.label || "Brews")}: ${esc(scaleText(marks) || "none yet")}</span>${scaleMarks(marks, opts)}</div>`;
/* test:end scale */

/* ---------- nav / router ---------- */
/* test:begin nav */
// The destinations and the add actions for a route path such as "bag/3/review". Pure.
function navModel(path, { admin, editor } = {}) {
  const items = admin
    ? [["#/", "Feed", "feed"], ["#/coffees", "Coffees", "bag"], ["#/roasters", "Roasters", "shop"], ["#/map", "Map", "pin"], ["#/stats", "Stats", "stats"], ["#/more", "More", "more"]]
    : [["#/", "Feed", "feed"], ["#/coffees", "Coffees", "bag"], ["#/roasters", "Roasters", "shop"], ["#/stats", "Stats", "stats"], ["/admin#/", editor ? "Edit" : "Sign in", "signin"]];
  const adds = admin ? [["#/brew", "＋ Brew", "add"], ["#/add", "＋ Bag", "add"]] : [];
  const sect = path.split("/")[0];
  const reviewing = admin && /^bag\/\d+\/review$/.test(path);
  const dest = sect === "bag" || sect === "coffee" ? "coffees" : sect === "roaster" ? "roasters" : sect;  // nested routes
  const on = (h) => h === "#/brew"
    ? (sect === "brew" || reviewing)
    : (!reviewing && h.startsWith("#/") && dest === h.slice(2));
  return {
    items: items.map(([href, label, ico]) => ({ href, label, icon: ico, current: on(href) })),
    adds: adds.map(([href, label]) => ({ href, label, current: on(href) })),
  };
}
/* test:end nav */
function renderNav(path) {
  const { items, adds } = navModel(path, { admin: ADMIN, editor: S.editor });
  const cur = (x) => (x.current ? ' aria-current="page"' : "");
  $("#nav").innerHTML = items.map((x) => `<a href="${x.href}"${cur(x)}>${icon(x.icon)}<span>${x.label}</span></a>`).join("");
  $("#adds").innerHTML = adds.map((x) => `<a class="btn" href="${x.href}"${cur(x)}>${x.label}</a>`).join("");
}
async function route() {
  const hash = location.hash.replace(/^#\/?/, "");
  const [path, qs] = hash.split("?");
  const p = new URLSearchParams(qs || "");
  renderNav(path);
  window.scrollTo(0, 0);
  let m;
  try {
    if (path === "brew" && ADMIN) return await reviewView(p.get("bag") ? +p.get("bag") : null, p.get("method"), true);
    if ((m = path.match(/^bag\/(\d+)\/review$/)) && ADMIN) return await reviewView(+m[1], p.get("method"));
    if ((m = path.match(/^bag\/(\d+)\/edit$/)) && ADMIN) return await bagEditView(+m[1]);
    if ((m = path.match(/^bag\/(\d+)$/))) return await bagView(+m[1]);
    if ((m = path.match(/^coffee\/(\d+)\/edit$/)) && ADMIN) return await coffeeEditView(+m[1]);
    if ((m = path.match(/^coffee\/(\d+)$/))) return await coffeeView(+m[1]);
    if ((m = path.match(/^roaster\/(\d+)\/edit$/)) && ADMIN) return await roasterEditView(+m[1]);
    if ((m = path.match(/^roaster\/(\d+)$/))) return await roasterView(+m[1]);
    if (path === "coffees") { for (const k of ["q", "origin", "process", "method"]) if (p.has(k)) S[k] = p.get(k); return await coffeesView(); }
    if (path === "roasters") return await roastersView();
    if (path === "stats") return await statsView();
    if (path === "add" && ADMIN) return await addView(p);
    if (path === "map" && ADMIN) return await mapView();
    if (path === "more" && ADMIN) return await moreView();
    return await feedView();
  } catch (e) {
    view.innerHTML = `<div class="empty">${esc(e.message)}</div>`;
  }
}
window.addEventListener("hashchange", route);

/* ---------- feed ---------- */
function checkIn(v) {
  const flav = (v.flavor_list || []).slice(0, 5).map((f) => `<span class="chip">${esc(f)}</span>`).join(" ");
  const recipe = [v.grind ? `grind ${esc(v.grind)}` : "", v.dose_g && v.water_g ? `${n1(v.dose_g)}:${n1(v.water_g)} g` : ""].filter(Boolean).join(" · ");
  return `<a class="check-in" href="#/bag/${v.bag_id}">
    ${v.photo ? img(v.photo, true, "thumb") : `<span class="thumb ph">${BEAN}</span>`}
    <div><div class="t">${esc(v.coffee_name)}</div>
      <div class="r">${esc(v.roaster_name)}${v.origin ? " · " + esc(v.origin) : ""}${v.process ? " · " + esc(v.process) : ""}</div>
      <div class="m"><span class="method">${esc(v.method)}</span>${recipe ? ` <span class="muted">· ${recipe}</span>` : ""}
        <span class="muted"> · ${fmtDay(v.brewed_on)}${v.days_off_roast != null ? ` · ${v.days_off_roast}d off roast` : ""}</span></div>
      ${v.notes ? `<div class="n">${esc(v.notes)}</div>` : ""}
      ${flav ? `<div class="chips" style="margin-top:6px">${flav}</div>` : ""}
    </div>${rate(v.rating)}</a>`;
}
function shelfCard(b) {
  const done = b.methods_done || [];
  return `<a class="shelf-card" href="#/bag/${b.id}">
    ${b.photos && b.photos[0] ? img(b.photos[0].file) : `<span class="ph">${BEAN}</span>`}
    <div class="b"><div class="t">${esc(b.coffee_name)}</div><div class="small muted">${esc(b.roaster_name)}</div>
      ${b.roast_age_today != null && b.roast_age_today <= 60 ? ageText(b.roast_age_today) : b.roast_date ? `<span class="age">roasted ${fmtDay(b.roast_date)}</span>` : `<span class="age">${b.status === "sealed" ? "sealed" : "open"}</span>`}
      <div class="small muted">${done.length ? "Reviewed: " + done.map(esc).join(", ") : b.status === "sealed" ? "Not opened yet" : "No review yet"}</div></div></a>`;
}
async function feedView() {
  const f = await facets();
  view.innerHTML = `${ADMIN ? `<div id="shelf"></div>` : ""}
    <div class="section-h"><h2>Recent brews</h2><span class="muted small">${f.totals.reviews} reviews · ${f.totals.bags} bags · ${f.totals.roasters} roasters</span></div>
    <div class="feed" id="feed"></div><div class="actions" style="justify-content:center;margin:16px 0"><button id="more" class="hidden">Show more</button></div>
    <footer class="foot">Coffee beans from roasters near and far.</footer>`;
  if (ADMIN) {
    api("shelf").then((s) => {
      if (!s.bags.length) { $("#shelf").innerHTML = `<div class="note">No open bags. <a href="#/add">Add the bag you just bought</a>.</div>`; return; }
      $("#shelf").innerHTML = `<div class="section-h"><h2>On the shelf</h2><div class="row"><span class="muted small">${s.bags.length} not finished</span><a class="btn primary" href="#/brew">＋ Brew</a></div></div>
        <div class="shelf">${s.bags.map(shelfCard).join("")}</div>`;
    }).catch(() => {});
  }
  let offset = 0;
  const load = async () => {
    const d = await api(`feed?limit=25&offset=${offset}`);
    offset += d.reviews.length;
    $("#feed").insertAdjacentHTML("beforeend", d.reviews.map(checkIn).join(""));
    if (!offset) $("#feed").innerHTML = `<div class="empty">No brews logged yet.${ADMIN ? ` Add a bag, then review it for each way you brew it.` : ""}</div>`;
    $("#more").classList.toggle("hidden", !d.more);
  };
  $("#more").onclick = load;
  await load();
}

/* ---------- coffees ---------- */
function coffeeCard(c) {
  const best = (c.best_methods || [])[0];
  return `<a class="card" href="#/coffee/${c.id}">
    <div class="img">${c.photo ? img(c.photo) : BEAN}</div>${c.avg_rating != null ? rate(c.avg_rating, "sm") : ""}
    <div class="b"><div class="t">${esc(c.name)}</div><div class="r">${esc(c.roaster_name)}</div>
      <div class="k">${[c.origin, c.process].filter(Boolean).map(esc).join(" · ")}</div>
      <div class="k">${c.bag_count} bag${c.bag_count === 1 ? "" : "s"}${best ? ` · best as ${esc(best.method)}` : ""}</div></div></a>`;
}
/* test:begin list */
// Matching, sorting, and grouping for the bag list. Pure; a "bag" is an item of GET bags.
const BL_STATUS = [["open", "Open"], ["sealed", "Sealed"], ["finished", "Finished"]];
const BL_SORTS = [["open", "Open bags first"], ["recent", "Recently bought"], ["rating", "Highest rated"], ["name", "Coffee name"], ["roaster", "Roaster name"]];
const blFold = (s) => String(s ?? "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().trim();
// "Brazil, Colombia" is two origins; split the way the server does
const blOrigins = (s) => String(s ?? "").split(/[,/&;+]|\band\b/).map((x) => x.trim()).filter(Boolean);
// one option per distinct value, ignoring case and accents
const blUniq = (list) => [...new Map(list.filter(Boolean).map((x) => [blFold(x), x])).values()].sort((a, b) => a.localeCompare(b));
function blText(b) {
  const c = b.coffee;
  return blFold([c.name, b.roaster.name, b.roaster.city, c.origin, c.region, c.process, c.roast_level, c.producer, c.varietal,
    c.roaster_notes, b.shop, b.city, b.country, b.trip, b.notes, ...b.reviews.flatMap((r) => [r.method, r.flavors, r.notes])].join(" "));
}
// f: { q, status, method, origin, process }, each "" for any
function blMatch(b, f) {
  if (f.status && b.status !== f.status) return false;
  if (f.method && !b.reviews.some((r) => blFold(r.method) === blFold(f.method))) return false;
  if (f.origin && !blOrigins(b.coffee.origin).some((o) => blFold(o) === blFold(f.origin))) return false;
  if (f.process && blFold(b.coffee.process) !== blFold(f.process)) return false;
  const text = blText(b);
  return blFold(f.q).split(/\s+/).every((word) => text.includes(word));
}
// the rating a bag ranks by: its best, or the chosen method's. Not rated is -1, below a 0.
const blScore = (b, method) => Math.max(-1, ...b.reviews
  .filter((r) => isRated(r) && (!method || blFold(r.method) === blFold(method))).map((r) => r.rating));
function blSort(bags, sort, method) {
  const recent = (a, b) => (b.purchased_on || "").localeCompare(a.purchased_on || "");  // undated last
  const rank = (b) => BL_STATUS.findIndex(([k]) => k === b.status);
  const by = {
    open: (a, b) => rank(a) - rank(b) || recent(a, b),
    recent,
    rating: (a, b) => blScore(b, method) - blScore(a, method) || recent(a, b),
    name: (a, b) => a.coffee.name.localeCompare(b.coffee.name) || recent(a, b),
    roaster: (a, b) => a.roaster.name.localeCompare(b.roaster.name) || recent(a, b),
  }[sort] || recent;
  return [...bags].sort(by);
}
// Sorted bags as [{ status, label, bags }]. Only "open bags first" with no status chosen has headed groups.
function blGroups(bags, sort, status) {
  if (sort !== "open" || status) return bags.length ? [{ status: "", label: "", bags }] : [];
  return BL_STATUS.map(([k, label]) => ({ status: k, label, bags: bags.filter((b) => b.status === k) })).filter((g) => g.bags.length);
}
/* test:end list */

// search, method, origin, and process live in S so links can set them; all of it outlasts a visit to a bag
const BL = { status: "", sort: "open", more: false, y: 0, width: 226, bags: [] };
const BL_KEYS = ["q", "origin", "process", "method"];
const blOnList = () => /^#\/?coffees(\?|$)/.test(location.hash);
const blSvg = (d) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const BL_SEARCH = blSvg('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>');
const BL_FILTER = blSvg('<path d="M4 7h16M7 12h10M10 17h4"/>');
const BL_DOWN = blSvg('<path d="M12 5v14M7 14l5 5 5-5"/>');
const blFilters = () => ({ q: S.q, status: BL.status, method: S.method, origin: S.origin, process: S.process });

function blRow(b, grouped) {
  const c = b.coffee;
  const status = BL_STATUS.find(([k]) => k === b.status)?.[1] || "";
  const age = b.status === "finished" ? `Finished ${fmtDay(b.finished_on)}`
    : b.roast_age_today == null ? "Roast date unknown" : `${b.roast_age_today} day${b.roast_age_today === 1 ? "" : "s"} off roast`;
  const brews = b.reviews.length ? scale(b.reviews, { width: BL.width, focus: S.method })
    : `<div class="bl-none">${ADMIN ? `<a class="bl-first" href="#/bag/${b.id}/review">${icon("plus")}First brew<span class="sr"> of ${esc(c.name)}</span></a>` : `<span class="muted">No brews yet</span>`}</div>`;
  return `<li class="bl-row"><div class="bl-th">${b.photo ? img(b.photo) : icon("bag")}</div>
    <div class="bl-info"><a class="bl-name" href="#/bag/${b.id}">${esc(c.name)}</a><div class="bl-sub">${esc(b.roaster.name)}</div>
      <div class="bl-sub bl-wide">${esc([c.origin, c.process].filter(Boolean).join(", "))}</div></div>
    <div class="bl-st">${grouped || b.status === "finished" ? "" : `<strong>${status}</strong>`}<span>${esc(age)}</span></div>
    <div class="bl-brews">${brews}</div>
    <div class="bl-when">${b.purchased_on ? `<span class="sr">Bought </span>${esc(fmtDay(b.purchased_on))}` : ""}</div></li>`;
}
function blResults() {
  const f = blFilters(), all = BL.bags;
  const hit = blSort(all.filter((b) => blMatch(b, f)), BL.sort, f.method);
  const pool = all.filter((b) => blMatch(b, { ...f, status: "" }));
  $$(".bl-seg button").forEach((x) => {
    x.setAttribute("aria-pressed", BL.status === x.dataset.status);
    $("small", x).textContent = x.dataset.status ? pool.filter((b) => b.status === x.dataset.status).length : pool.length;
  });
  const n = [f.method, f.origin, f.process].filter(Boolean).length;
  $("#bl-count").textContent = hit.length === all.length ? `${all.length} bag${all.length === 1 ? "" : "s"}` : `${hit.length} of ${all.length} bags`;
  $("#bl-clear").hidden = !(n || f.q || f.status);
  $("#bl-fb").innerHTML = BL_FILTER + (n ? `Filters (${n})` : "Filters");
  $("#bl-sort").value = BL.sort;
  $$(".bl-thead [data-sort]").forEach((x) => x.setAttribute("aria-pressed", x.dataset.sort === BL.sort));
  $("#bl-plot").textContent = f.method ? `${f.method} rating` : "Rating by method";
  const groups = blGroups(hit, BL.sort, BL.status);
  $("#bl-res").innerHTML = !all.length
    ? `<div class="empty">No bags yet.${ADMIN ? ` <a href="#/add">Add the bag you just bought</a>.` : ""}</div>`
    : !hit.length
      ? `<div class="empty"><p>No bags match. Try fewer words, or clear the filters to see all ${all.length}.</p><button type="button" data-clear>Clear search and filters</button></div>`
      : groups.map((g) => `${g.label ? `<h2 class="bl-grp">${g.label} <span>${g.bags.length}</span></h2>` : ""}<ul class="bl-rows">${g.bags.map((b) => blRow(b, !!g.label)).join("")}</ul>`).join("");
}
// the plot's width on screen, which decides how marks stack into lanes
function blWidth() {
  const u = $$(".bl-thead .axis u");
  return u[u.length - 1].offsetLeft - u[0].offsetLeft;
}
window.addEventListener("scroll", () => { if (blOnList() && $("#bl-res")) BL.y = window.scrollY; }, { passive: true });
window.addEventListener("resize", debounce(() => {
  if (!$("#bl-res") || blWidth() === BL.width) return;
  BL.width = blWidth();
  blResults();
}, 150));

async function coffeesView() {
  // a link with filters starts from those alone; then drop them from the URL, so coming back keeps later changes
  const p = new URLSearchParams(location.hash.split("?")[1] || "");
  if (BL_KEYS.some((k) => p.has(k))) {
    for (const k of BL_KEYS) S[k] = p.get(k) || "";
    BL.status = ""; BL.y = 0;
    history.replaceState(null, "", "#/coffees");
  }
  const { bags } = await api("bags");
  if (!blOnList()) return;  // left while loading
  BL.bags = bags;
  // selects offer what the bags have; a value from a link takes the option's spelling, or is added so it shows
  const select = (key, label, values) => {
    const known = values.find((v) => blFold(v) === blFold(S[key]));
    if (known) S[key] = known;
    const all = S[key] && !known ? [...values, S[key]] : values;
    return `<select class="bl-more" data-f="${key}" aria-label="${label}"><option value="">Any ${label.toLowerCase()}</option>${all.map((v) => `<option value="${esc(v)}"${v === S[key] ? " selected" : ""}>${esc(key === "process" ? cap(v) : v)}</option>`).join("")}</select>`;
  };
  const head = (sort, text, id = "") => `<button type="button" data-sort="${sort}"><span class="sr">Sort by </span><span${id ? ` id="${id}"` : ""}>${text}</span>${BL_DOWN}</button>`;
  view.innerHTML = `
    ${pageHead("Coffees", "", `<span class="muted" id="bl-count" aria-live="polite"></span>`)}
    <div class="bl-tools"><div class="bl-find">${BL_SEARCH}<input id="bl-q" type="search" aria-label="Search coffees" placeholder="Search coffee, roaster, notes" value="${esc(S.q)}" autocomplete="off"></div>
      <div class="bl-seg" role="group" aria-label="Status">${[["", "All"], ...BL_STATUS].map(([k, t]) => `<button type="button" data-status="${k}">${t} <small></small></button>`).join("")}</div></div>
    <div class="bl-filters${BL.more ? " bl-open" : ""}"><button type="button" class="bl-fb" id="bl-fb" aria-expanded="${BL.more}"></button>
      ${select("method", "Method", blUniq(bags.flatMap((b) => b.reviews.map((r) => r.method))))}
      ${select("origin", "Origin", blUniq(bags.flatMap((b) => blOrigins(b.coffee.origin))))}
      ${select("process", "Process", blUniq(bags.map((b) => b.coffee.process)))}
      <button type="button" class="quiet" id="bl-clear" data-clear>Clear</button>
      <div class="bl-sortby"><label for="bl-sort">Sort</label><select id="bl-sort">${BL_SORTS.map(([k, t]) => `<option value="${k}">${t}</option>`).join("")}</select></div></div>
    <div class="panel bleed bl-table"><div class="bl-thead">
        <div class="bl-h-names">${head("name", "Coffee")}${head("roaster", "Roaster")}</div>
        <div class="bl-h-st">${head("open", "Status")}</div>
        <div class="bl-h-plot">${head("rating", "Rating by method", "bl-plot")}${scaleAxis()}</div>
        <div class="bl-h-when">${head("recent", "Bought")}</div></div>
      <div id="bl-res"></div></div>`;
  BL.width = blWidth();
  blResults();
  $("#bl-q").oninput = (e) => { S.q = e.target.value; blResults(); };
  $("#bl-sort").onchange = (e) => { BL.sort = e.target.value; blResults(); };
  $$("[data-f]").forEach((x) => x.onchange = () => { S[x.dataset.f] = x.value; blResults(); });
  $$(".bl-seg button").forEach((x) => x.onclick = () => { BL.status = x.dataset.status; blResults(); });
  $$(".bl-thead [data-sort]").forEach((x) => x.onclick = () => { BL.sort = x.dataset.sort; blResults(); });
  $("#bl-fb").onclick = (e) => {
    BL.more = !BL.more;
    $(".bl-filters").classList.toggle("bl-open", BL.more);
    e.currentTarget.setAttribute("aria-expanded", BL.more);
  };
  const clear = (e) => {
    if (!e.target.closest("[data-clear]")) return;
    for (const k of BL_KEYS) S[k] = "";
    BL.status = "";
    $("#bl-q").value = "";
    $$("[data-f]").forEach((x) => x.value = "");
    blResults();
    $("#bl-q").focus();
  };
  $(".bl-filters").onclick = clear;
  $("#bl-res").onclick = clear;
  window.scrollTo(0, BL.y);
}

/* ---------- coffee ---------- */
function barsHTML(rows, { max = 10, label = (r) => esc(cap(r.name)), value = (r) => r.avg, fmt = (r) => `${n1(r.avg)} <small>·${r.n}</small>`, title = (r) => `${r.name}: ${n1(r.avg)}/10 over ${r.n}` } = {}) {
  if (!rows || !rows.length) return `<div class="muted small">Nothing yet.</div>`;
  return `<ul class="bars">${rows.map((r) => `<li title="${esc(title(r))}"><span class="lab">${label(r)}</span>
    <span class="track"><span class="fill" style="width:${Math.max(0, Math.min(100, (value(r) || 0) / max * 100))}%"></span></span>
    <span class="val">${value(r) == null ? "–" : fmt(r)}</span></li>`).join("")}</ul>`;
}
async function coffeeView(id) {
  const c = await api("coffees/" + id);
  const photos = c.bags.flatMap((b) => b.photos || []);
  const facts = [["Origin", c.origin], ["Region", c.region], ["Producer", c.producer], ["Varietal", c.varietal],
    ["Process", cap(c.process)], ["Altitude", c.altitude], ["Roast", cap(c.roast_level)], ["Blend", c.is_blend ? "Yes" : ""]].filter((x) => x[1]);
  view.innerHTML = `
    <div class="hero">
      <div><div class="gallery">${photos.length ? photos.map((p) => img(p.file, false)).join("") : `<div class="ph">${BEAN}</div>`}</div></div>
      <div>
        <a class="crumb" href="#/roaster/${c.roaster.id}">${esc(c.roaster.name)}${c.roaster.city ? " · " + esc(c.roaster.city) : ""}</a>
        <div class="spread"><h1>${esc(c.name)}</h1>${rate(c.avg_rating)}</div>
        ${c.roaster_notes ? `<p class="lede"><span class="muted">On the bag:</span> ${esc(c.roaster_notes)}</p>` : ""}
        <dl class="facts">${facts.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
        ${c.description ? `<p>${esc(c.description)}</p>` : ""}
        ${ADMIN ? `<div class="actions"><a class="btn primary" href="#/add?coffee=${c.id}">＋ Bought it again</a><a class="btn" href="#/coffee/${c.id}/edit">Edit</a></div>` : ""}
      </div>
    </div>
    <div class="section-h"><h2>By brew method</h2><span class="muted small">average rating · reviews</span></div>
    <div class="card-box">${barsHTML(c.by_method.map((r) => ({ ...r, name: r.method })), { label: (r) => esc(r.name) })}</div>
    <div class="section-h"><h2>Bags</h2><span class="muted small">${c.bags.length}</span></div>
    ${c.bags.map((b) => `<div class="bag"><a class="bh" href="#/bag/${b.id}">
        ${b.photos && b.photos[0] ? img(b.photos[0].file) : `<span class="ph">${BEAN}</span>`}
        <div><div><strong>${fmtDay(b.purchased_on) || "Undated"}</strong>${place(b) ? " · " + esc(place(b)) : ""}</div>
        <div class="small muted">${[b.trip, b.roast_date ? "roasted " + fmtDay(b.roast_date) : "", grams(b.weight_g), ADMIN ? money(b.price, b.currency) : ""].filter(Boolean).map(esc).join(" · ")}</div></div></a>
        ${b.reviews.length ? `<div class="mini-reviews">${b.reviews.map((r) => `<span class="chip">${esc(r.method)} ${rate(r.rating, "sm")}</span>`).join("")}</div>` : ""}</div>`).join("")}
    <footer class="foot"></footer>`;
}

/* ---------- bag ---------- */
/* test:begin bag */
// Highest rating first, unrated last. Ties keep the order the API sent (newest brew first).
const bdSort = (reviews) => {
  const score = (r) => r.rating ?? -1;
  return [...reviews].sort((a, b) => score(b) - score(a));
};
// Water or yield over coffee in, e.g. "1:16". Empty unless both are recorded.
const bdRatio = (dose, water) => (dose > 0 && water > 0 ? `1:${n1(Math.round(water / dose * 10) / 10)}` : "");
// The recipe columns, the same six for every brew. `labels` is methodKind(method).l.
const bdCells = (r, labels) => [
  ["Coffee in", r.dose_g ? `${n1(r.dose_g)} g` : ""],
  [labels.water.replace(" (g)", ""), r.water_g ? `${n1(r.water_g)} g` : ""],
  ["Ratio", bdRatio(r.dose_g, r.water_g)],
  ["Grind", r.grind || ""],
  ["Temp", r.temp || ""],
  [labels.time, r.brew_time || ""],
];
// Methods not reviewed on this bag, the most used first. `used` is facets().used_methods.
function bdOtherMethods(methods, used, reviews, limit = 6) {
  const done = new Set(reviews.map((r) => r.method.toLowerCase()));
  const count = (m) => used.filter((u) => u.name.toLowerCase() === m.toLowerCase()).reduce((n, u) => n + u.n, 0);
  return methods.filter((m) => !done.has(m.toLowerCase())).sort((a, b) => count(b) - count(a)).slice(0, limit);
}
const bdFormHref = (bagId, method) => `#/bag/${bagId}/review${method ? "?method=" + encodeURIComponent(method) : ""}`;
function reviewCard(r, { bagId, admin, labels }) {
  const rated = isRated(r);
  const v = rated ? +r.rating : 0;
  const day = [fmtDay(r.brewed_on), r.days_off_roast != null ? `day ${r.days_off_roast} off roast` : "",
    r.updated_at && r.created_at !== r.updated_at ? "edited" : ""].filter(Boolean).join(", ");
  const how = [[r.brewer, r.grinder].filter(Boolean).join(", "), r.recipe].filter(Boolean);
  return `<article class="bd-brew">
    <div class="bd-cols">
      <div class="bd-who"><h3>${esc(r.method)}</h3><div class="muted small">${esc(day)}</div></div>
      <div class="sc${rated ? "" : " bd-unrated"}" style="--v:${v}">${scaleGrid()}<span class="sr">${rated ? `Rated ${n1(r.rating)} out of 10` : "Not rated"}</span>
        <div class="lanes" aria-hidden="true"><span class="mk ${rated ? (r.rating >= 9 ? "gold" : "") : "none rt"}" style="--v:${v}"><b>${rated ? n1(r.rating) : "–"}</b>${rated ? "" : "<span>Not rated</span>"}</span></div></div>
      <div class="bd-edit">${admin ? `<a class="btn" href="${esc(bdFormHref(bagId, r.method))}" aria-label="Edit ${esc(r.method)} review">Edit</a>` : ""}</div>
    </div>
    ${r.notes ? `<p class="bd-text">${esc(r.notes)}</p>` : ""}
    ${r.flavor_list.length ? `<p class="bd-text muted">Tasted <b>${r.flavor_list.map(esc).join(", ")}</b></p>` : ""}
    <dl class="bd-rec">${bdCells(r, labels).map(([k, val]) => `<div><dt>${esc(k)}</dt><dd>${val ? esc(val) : `<span class="muted" aria-hidden="true">–</span><span class="sr">not recorded</span>`}</dd></div>`).join("")}</dl>
    ${how.length ? `<p class="bd-how muted small">${how.map(esc).join(" · ")}</p>` : ""}
  </article>`;
}
// The roaster's city, the status with its date and days off roast, the printed notes, and the map warning.
function bdHeader(b, { admin }) {
  const c = b.coffee;
  const since = b.status === "open" && b.opened_on ? `since ${fmtDay(b.opened_on)}` : b.status === "finished" ? `on ${fmtDay(b.finished_on)}` : "";
  const age = b.roast_age_today;
  const off = age == null ? "" : age === 0 ? "roasted today" : `${age} day${age === 1 ? "" : "s"} off roast`;
  return `<header class="bd-head">
    <h1 tabindex="-1"><a href="#/coffee/${c.id}">${esc(c.name)}</a></h1>
    <a class="bd-roaster" href="#/roaster/${b.roaster.id}">${esc(b.roaster.name)}${b.roaster.city ? ", " + esc(b.roaster.city) : ""}</a>
    <div class="bd-state">${statusPill(b.status)}<span class="muted">${esc([since, off].filter(Boolean).join(", "))}</span></div>
    ${c.roaster_notes ? `<p class="bd-says"><span class="muted">Roaster's notes:</span> ${esc(c.roaster_notes)}</p>` : ""}
    ${admin && !b.online && b.map !== "bought" && b.city ? `<p class="note warn bd-warn">${icon("pin")} Couldn't find “${esc(b.city)}” on the map${b.map === "roaster" ? `, so this bag shows at ${esc(b.roaster.name)}'s city instead` : ""}. Check the spelling in <a href="#/bag/${b.id}/edit">Edit bag</a>.</p>` : ""}
  </header>`;
}
// Brew, the one status change that fits, and Edit bag.
function bdActions(b) {
  const [act, label] = b.status === "sealed" ? ["open", "Opened today"] : b.status === "open" ? ["finish", "Finished it"] : ["unfinish", "Not finished after all"];
  return `<div class="bd-actions">
    <a class="btn primary" href="#/bag/${b.id}/review">＋ Brew</a>
    <button type="button" data-status="${act}">${label}</button>
    <a class="btn" href="#/bag/${b.id}/edit">Edit bag</a></div>`;
}
// The cover photo, which opens the viewer, or a small "no photo" row.
function bdPhoto(b, { admin }) {
  const n = b.photos.length;
  if (!n) return `<div class="bd-photo bd-nophoto"><span>${icon("camera")} No photo of this bag</span>${admin ? `<div class="picker">${photoPicker("bag-photo-in", false)}</div>` : ""}</div>`;
  return `<button type="button" class="bd-photo bd-cover" aria-label="View ${n === 1 ? "the photo" : `${n} photos`} larger">
    <img src="/photos/${esc(b.photos[0].file)}" alt="Bag of ${esc(b.coffee.name)}"><span>${n} photo${n === 1 ? "" : "s"}</span></button>`;
}
function bdViewer(b, { admin }) {
  const n = b.photos.length;
  if (!n) return "";
  return `<dialog class="bd-photos" aria-label="Photos of this bag">
    <div class="bd-bar"><h2>Photos</h2><button type="button" data-close>Close</button></div>
    ${admin ? `<div class="picker">${photoPicker("bag-photo-in", false)}</div><p class="err" role="alert"></p>` : ""}
    ${b.photos.map((p, i) => `<figure><img src="/photos/${esc(p.file)}" loading="lazy" alt="Photo ${i + 1} of ${n}">
      ${admin ? `<figcaption data-photo="${p.id}">${i ? `<button type="button" data-cover="${p.id}">Make cover</button>` : `<span class="muted">Cover photo</span>`}
        <button type="button" class="danger" data-del="${p.id}">Remove</button></figcaption>` : ""}</figure>`).join("")}
  </dialog>`;
}
function bdBrews(b, { admin, methods, used, labelsFor }) {
  const others = admin ? `<div class="chips">${bdOtherMethods(methods, used, b.reviews).map((m) => `<a class="chip" href="${esc(bdFormHref(b.id, m))}">＋ ${esc(m)}</a>`).join("")}<a class="chip" href="${bdFormHref(b.id)}">＋ Other…</a></div>` : "";
  if (!b.reviews.length) {
    return `<section class="bd-brews"><div class="panel bleed bd-empty"><h2>No brews yet</h2>${admin ? `<p class="muted">Pick a method to log the first one.</p>${others}` : ""}</div></section>`;
  }
  return `<section class="bd-brews">
    <div class="panel bleed"><div class="bd-cols bd-top"><h2>Brews</h2>${scaleAxis()}<span></span></div>
      ${bdSort(b.reviews).map((r) => reviewCard(r, { bagId: b.id, admin, labels: labelsFor(r.method) })).join("")}</div>
    ${admin ? `<h2 class="bd-next">Brewed it another way?</h2>${others}` : ""}
  </section>`;
}
const bdList = (rows) => `<dl>${rows.filter((x) => x[1]).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`;
function bdFacts(b, { admin }) {
  const c = b.coffee;
  const coffee = [["Origin", c.origin], ["Region", c.region], ["Process", cap(c.process)], ["Roast", cap(c.roast_level)],
    ["Varietal", c.varietal], ["Producer", c.producer], ["Altitude", c.altitude], ["Blend", c.is_blend ? "Yes" : ""]];
  const before = b.roast_age_at_purchase;
  const bag = [["Bought", fmtDay(b.purchased_on)], [b.online ? "Online from" : "Bought at", b.online ? b.shop || "Delivered" : place(b)], ["Trip", b.trip],
    ["Roasted", b.roast_date ? `${fmtDay(b.roast_date)}${before != null ? ` (${before} days before purchase)` : ""}` : ""],
    ["Size", grams(b.weight_g)], ["Paid", admin ? money(b.price, b.currency) : ""], ["Opened", fmtDay(b.opened_on)], ["Finished", fmtDay(b.finished_on)]];
  return `<section class="bd-facts" aria-label="Facts">
    ${coffee.some((x) => x[1]) ? `<h2>Coffee</h2>${bdList(coffee)}` : ""}
    <h2>Bag</h2>${bdList(bag)}
    ${admin && b.notes ? `<h2>Your notes</h2><p class="bd-text">${esc(b.notes)}</p>` : ""}
    ${b.other_bags.length ? `<h2>Also bought</h2><ul>${b.other_bags.map((o) => `<li><a href="#/bag/${o.id}">${esc(fmtDay(o.purchased_on) || "Another time")}${o.city ? " in " + esc(o.city) : ""}</a></li>`).join("")}</ul>` : ""}
  </section>`;
}
// opts: { admin, methods, used, labelsFor }. The public page (admin false) has no controls and no private fields.
function bdPage(b, opts) {
  return `${backLink("#/coffees", "Coffees")}
    <div class="bd${b.photos.length ? "" : " bd-nop"}">
      ${bdPhoto(b, opts)}${bdHeader(b, opts)}${opts.admin ? bdActions(b) : ""}${bdBrews(b, opts)}${bdFacts(b, opts)}
    </div>${bdViewer(b, opts)}
    <footer class="foot"></footer>`;
}
/* test:end bag */
// True while this bag's page is the one on screen, so a late reply never draws over another page.
const bdShowing = (id) => new RegExp(`^#/?bag/${id}(\\?|$)`).test(location.hash);
// The dates to send for a status change. Undo sends back exactly what the bag had.
function bdStatusChange(b, act) {
  if (act === "open") return [{ opened_on: todayISO(), finished_on: null }, "Marked open"];
  if (act === "finish") return [{ finished_on: todayISO(), opened_on: b.opened_on || todayISO() }, "Marked finished"];
  return [{ finished_on: null }, "Back on the shelf"];
}
async function bagView(id) {
  const [b, f] = await Promise.all([api("bags/" + id), facets()]);
  if (!bdShowing(id)) return;  // left while loading
  view.innerHTML = bdPage(b, { admin: ADMIN, methods: f.methods, used: f.used_methods, labelsFor: (m) => methodKind(m).l });
  const dlg = $(".bd-photos");
  if (dlg) {
    $(".bd-cover").onclick = () => dlg.showModal();
    $("[data-close]", dlg).onclick = () => dlg.close();
    dlg.onclick = (e) => { if (e.target === dlg) dlg.close(); };
  }
  if (!ADMIN) return;

  const redraw = async (focus) => {
    if (!bdShowing(id)) return;
    await bagView(id);
    $(focus)?.focus({ preventScroll: true });
  };
  const put = async (body) => { await api("bags/" + id, { method: "PUT", body }); await redraw(".bd-head h1"); };
  $("[data-status]").onclick = async (e) => {
    const [body, msg] = bdStatusChange(b, e.currentTarget.dataset.status);
    const before = { opened_on: b.opened_on ?? null, finished_on: b.finished_on ?? null };
    try {
      await put(body);
      toast(msg, "Undo", () => put(before).then(() => toast("Undone"), (err) => toast(err.message)));
    } catch (err) { toast(err.message); }
  };
  $$(".bag-photo-in").forEach((inp) => inp.onchange = async (e) => {
    if (!e.target.files.length) return;
    const fd = new FormData();
    for (const file of e.target.files) fd.append("file", await shrink(file), "photo.jpg");
    dlg?.close();
    toast("Uploading…");
    try { await api(`bags/${id}/photos`, { method: "POST", body: fd }); await redraw(".bd-cover"); toast("Photo added"); } catch (err) { toast(err.message); }
  });
  if (!dlg) return;
  // A photo change redraws the page, then reopens the viewer if there is still a photo to show.
  const change = async (path, method) => {
    try {
      await api(path, { method });
      await redraw(".bd-cover");
      if (bdShowing(id)) $(".bd-photos")?.showModal();
    } catch (err) { $(".err", dlg).textContent = err.message; }
  };
  dlg.onclick = (e) => {
    if (e.target === dlg) return dlg.close();
    const x = e.target.closest("button");
    if (!x) return;
    const row = x.closest("figcaption");
    if (x.dataset.cover) change(`photos/${x.dataset.cover}/cover`, "POST");
    else if (x.dataset.del) {
      row.dataset.was = row.innerHTML;
      row.innerHTML = `<strong>Remove this photo?</strong><button type="button" data-keep>Keep it</button><button type="button" class="danger" data-yes>Remove it</button>`;
      $("[data-keep]", row).focus();
    } else if ("keep" in x.dataset) { row.innerHTML = row.dataset.was; $("[data-del]", row).focus(); }
    else if ("yes" in x.dataset) change("photos/" + row.dataset.photo, "DELETE");
  };
}

/* ---------- photos ---------- */
async function shrink(file, max = 2000) {
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const cv = document.createElement("canvas");
    cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
    cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height);
    return await new Promise((res) => cv.toBlob((b) => res(b || file), "image/jpeg", 0.88));
  } catch { return file; }
}

/* ---------- review form ---------- */
// field labels and placeholders that fit the brew method
function methodKind(m) {
  const s = (m || "").toLowerCase();
  const pour = { l: { water: "Water (g)", time: "Brew time" }, h: { dose: "20", water: "320", temp: "96 °C / 205 °F", time: "3:15", recipe: "50 g bloom 45 s, then two pours" } };
  if (/espresso|ristretto|lungo/.test(s)) return { l: { water: "Yield (g)", time: "Shot time" }, h: { dose: "18", water: "36", temp: "93 °C", time: "28 s", recipe: "5 s pre-infusion, 9 bar" } };
  if (/nitro/.test(s)) return { l: { water: "Water (g)", time: "Steep time" }, h: { dose: "100", water: "800", temp: "fridge / room temp", time: "18 h", recipe: "keg, N2 at 30–40 psi, stout faucet" } };
  if (/cold/.test(s)) return { l: { water: "Water (g)", time: "Steep time" }, h: { dose: "100", water: "800", temp: "fridge / room temp", time: "18 h", recipe: "steeped in the fridge, diluted 1:1 to serve" } };
  if (/french|press|clever|immersion/.test(s) && !/aero/.test(s)) return { l: { water: "Water (g)", time: "Steep time" }, h: { dose: "30", water: "500", temp: "96 °C / 205 °F", time: "4:00", recipe: "break the crust at 4 min, skim, wait 5 min" } };
  if (/percolat/.test(s)) return { l: { water: "Water (g)", time: "Perk time" }, h: { dose: "45", water: "1000", temp: "stovetop, medium", time: "7:00", recipe: "coarse grind, off the heat once it's dark amber" } };
  if (/aero/.test(s)) return { l: { water: "Water (g)", time: "Brew time" }, h: { dose: "15", water: "230", temp: "90 °C", time: "2:00", recipe: "inverted, stir 10 s, press 30 s" } };
  if (/moka/.test(s)) return { l: { water: "Water (g)", time: "Brew time" }, h: { dose: "16", water: "150", temp: "hot water in base", time: "4:00", recipe: "medium-low heat, off at first sputter" } };
  if (/drip|machine|batch/.test(s)) return { l: { water: "Water (g)", time: "Brew time" }, h: { dose: "60", water: "1000", temp: "machine", time: "5:30", recipe: "paper filter, 8-cup setting" } };
  return pour;
}
async function reviewView(bagId, method, fromBrew = false) {
  let shelf = null;
  if (fromBrew || !bagId) {
    shelf = await api("shelf?include_finished=1");
    const allBags = [...(shelf.bags || []), ...(shelf.finished_bags || [])];
    if (!allBags.length) {
      view.innerHTML = `<div class="empty">No bags in your log yet. <a href="#/add">Add a bag</a> first.</div>`;
      return;
    }
    bagId = bagId || (shelf.bags[0] || shelf.finished_bags[0]).id;
  }
  let [b, f, ft] = await Promise.all([api("bags/" + bagId), facets(), features()]);
  let existing = method ? b.reviews.find((r) => r.method.toLowerCase() === method.toLowerCase()) : null;
  const r = existing || { method: method || "", brewed_on: todayISO(), rating: null };
  let prefill = {};
  if (!existing && method) prefill = await api(`last-recipe?method=${encodeURIComponent(method)}&coffee_id=${b.coffee.id}`);
  const v = (k) => (existing ? existing[k] : prefill[k]) ?? "";
  let taken = new Set(b.reviews.map((x) => x.method.toLowerCase()));
  let methods = [...new Set([...f.methods, ...b.reviews.map((x) => x.method), ...(r.method ? [r.method] : [])])];

  const getSugg = () => [...new Set([...(b.coffee.roaster_notes || "").toLowerCase().split(/\s*[,/;&]\s*|\s+and\s+/).filter(Boolean), ...f.flavors])].slice(0, 30);

  let bagSelectHTML = "";
  if (fromBrew || !bagId) {
    const bagOption = (x) => `<option value="${x.id}" ${x.id === bagId ? "selected" : ""}>${esc(x.coffee_name)} — ${esc(x.roaster_name)} (${esc(x.status === "finished" ? "finished" : x.status)})</option>`;
    const shelfGroup = `<optgroup label="On the shelf">${(shelf.bags || []).map(bagOption).join("")}</optgroup>`;
    const finBags = shelf.finished_bags || [];
    const finGroup = finBags.length ? `<optgroup label="Finished">${finBags.map(bagOption).join("")}</optgroup>` : "";
    bagSelectHTML = `<label class="f"><span>Bag</span><select name="bag_id">${shelfGroup}${finGroup}</select></label>`;
  }

  const renderMethodOptions = (selectedMethod) => {
    const cur = (selectedMethod || "").toLowerCase();
    return `<option value="">Pick one…</option>` +
      methods.map((m) => {
        const isReviewed = taken.has(m.toLowerCase());
        const isSel = m.toLowerCase() === cur;
        return `<option value="${esc(m)}" ${isSel ? "selected" : ""}>${esc(m)}${isReviewed ? " (reviewed)" : ""}</option>`;
      }).join("") +
      `<option value="__new" ${cur === "__new" ? "selected" : ""}>Another method…</option>`;
  };

  view.innerHTML = `
    <div class="page-h"><a class="crumb" href="#/bag/${bagId}">← ${esc(b.coffee.name)} · ${esc(b.roaster.name)}</a>
      <h1>${existing ? "Edit review: " + esc(existing.method) : "Review" + (r.method ? ": " + esc(r.method) : "")}</h1>
      <div class="small muted" id="roast-info">${b.roast_date ? `Roasted ${fmtDay(b.roast_date)}` : ""}</div></div>
    <form class="form" id="rf" autocomplete="off">
      <fieldset><legend>How was it?</legend>
        ${bagSelectHTML}
        <label class="f"><span>Brew method</span>
          <select name="method" required>${renderMethodOptions(r.method)}</select></label>
        <label class="f ${r.method === "__new" ? "" : "hidden"}" id="newm"><span>New method name</span><input name="new_method" placeholder="e.g. Origami dripper"></label>
        <div class="f"><span>Rating</span><div class="rating-in"><span id="rv">${rate(r.rating)}</span>
          <div><input type="range" name="rating" min="0" max="10" step="0.5" value="${r.rating ?? 7}" ${r.rating == null ? 'data-unset="1"' : ""} aria-label="Rating out of 10">
          <div class="ticks"><span>0</span><span>2</span><span>4</span><span>6</span><span>8</span><span>10</span></div></div></div>
          <span class="hint ${r.rating == null ? "" : "hidden"}" id="rhint">Not rated yet: tap or slide the bar</span></div>
        <label class="f"><span>Tasting notes (comma separated)</span><input name="flavors" value="${esc(r.flavors || "")}" placeholder="blueberry, cocoa, jasmine"></label>
        <div class="chips" id="fl">${getSugg().map((s) => `<button type="button" class="chip" data-f="${esc(s)}">${esc(s)}</button>`).join("")}</div>
        <label class="f"><span>Notes</span><textarea name="notes" placeholder="What stood out? What would you change next time?">${esc(r.notes || "")}</textarea></label>
      </fieldset>
      <fieldset><legend>Recipe</legend>
        <div class="f2"><label class="f"><span>Grinder</span><input name="grinder" list="grinders" value="${esc(v("grinder") || ft.default_grinder || "")}"></label>
          <label class="f"><span>Grind setting</span><input name="grind" value="${esc(v("grind"))}" inputmode="decimal" placeholder="e.g. 21"></label></div>
        <label class="f"><span>Brewer / machine</span><input name="brewer" list="brewers" value="${esc(v("brewer"))}" placeholder="e.g. Breville Precision Brewer"></label>
        <div class="f3 tight"><label class="f"><span>Coffee (g)</span><input name="dose_g" value="${esc(v("dose_g"))}" inputmode="decimal" data-h="dose"></label>
          <label class="f"><span data-l="water">Water (g)</span><input name="water_g" value="${esc(v("water_g"))}" inputmode="decimal" data-h="water"></label>
          <label class="f"><span>Ratio</span><input id="ratio" readonly tabindex="-1"></label></div>
        <div class="f3"><label class="f"><span>Water temp</span><input name="temp" value="${esc(v("temp"))}" data-h="temp"></label>
          <label class="f"><span data-l="time">Brew time</span><input name="brew_time" value="${esc(v("brew_time"))}" data-h="time"></label>
          <label class="f"><span>Brewed on</span><input name="brewed_on" type="date" value="${esc(r.brewed_on || todayISO())}"></label></div>
        <label class="f"><span>Technique</span><input name="recipe" value="${esc(v("recipe"))}" data-h="recipe"></label>
        <div class="hint" id="prehint"></div>
      </fieldset>
      <datalist id="grinders">${f.grinders.map((x) => `<option value="${esc(x)}">`).join("")}</datalist>
      <datalist id="brewers">${(f.brewers || []).map((x) => `<option value="${esc(x)}">`).join("")}</datalist>
      <div class="actions sticky-actions"><button class="primary big" type="submit">Save review</button>
        <a class="btn" href="#/bag/${bagId}">Cancel</a><button type="button" class="danger ${existing ? "" : "hidden"}" id="del">Delete</button></div>
    </form>`;
  const fm = $("#rf");
  const range = fm.rating;
  // A tap on the knob where it already sits fires no "input" event, so any touch, click or key on the bar counts as rating it.
  const rated = () => { delete range.dataset.unset; $("#rv").innerHTML = rate(+range.value); if ($("#rhint")) $("#rhint").classList.add("hidden"); };
  ["input", "change", "pointerup", "keyup"].forEach((ev) => range.addEventListener(ev, rated));
  const applyKind = () => {
    const k = methodKind(fm.method.value === "__new" ? fm.new_method.value : fm.method.value);
    for (const [key, val] of Object.entries(k.l)) $(`[data-l=${key}]`).textContent = val;
    for (const [key, val] of Object.entries(k.h)) $(`[data-h=${key}]`).placeholder = val;
  };
  const RECIPE_KEYS = ["grinder", "grind", "brewer", "dose_g", "water_g", "temp", "brew_time", "recipe"];
  RECIPE_KEYS.forEach((k) => fm[k].addEventListener("input", () => { fm[k].dataset.touched = "1"; }));

  const checkInStore = () => {
    if (fm.grinder.value.trim().toLowerCase() === "in store") {
      fm.grind.value = "";
      delete fm.grind.dataset.touched;
    }
  };
  fm.grinder.addEventListener("input", checkInStore);
  fm.grinder.addEventListener("change", checkInStore);
  checkInStore();

  const preHint = (p, m) => {
    $("#prehint").textContent = existing || !p ? "" : p.source === "last" ? `Recipe filled in from the last time you brewed ${m}.`
      : p.source === "preset" ? `Equipment filled in from your ${m} preset (More → Brew methods).` : "";
  };
  preHint(method && prefill, method);
  const ratio = () => { const d = parseFloat(fm.dose_g.value), w = parseFloat(fm.water_g.value); $("#ratio").value = d && w ? `1:${(w / d).toFixed(1)}` : ""; };
  fm.dose_g.oninput = fm.water_g.oninput = ratio; ratio();

  const refill = async (targetMethod) => {
    const m = targetMethod ?? (fm.method.value === "__new" ? fm.new_method.value.trim() : fm.method.value);
    if (existing || !m || m === "__new") return;
    const p = await api(`last-recipe?method=${encodeURIComponent(m)}&coffee_id=${b.coffee.id}`);
    for (const k of RECIPE_KEYS) if (!fm[k].dataset.touched) fm[k].value = p[k] ?? "";
    checkInStore(); ratio(); preHint(p, m);
  };
  const debouncedRefill = debounce((m) => refill(m), 250);

  const syncChips = () => {
    const curF = new Set(fm.flavors.value.toLowerCase().split(",").map((s) => s.trim()));
    $$("[data-f]").forEach((x) => x.classList.toggle("on", curF.has(x.dataset.f)));
  };
  const wireChips = () => {
    $$("[data-f]").forEach((x) => x.onclick = () => {
      const cur = fm.flavors.value.split(",").map((s) => s.trim()).filter(Boolean);
      const i = cur.findIndex((s) => s.toLowerCase() === x.dataset.f);
      if (i >= 0) cur.splice(i, 1); else cur.push(x.dataset.f);
      fm.flavors.value = cur.join(", "); x.classList.toggle("on", i < 0);
    });
    syncChips();
  };
  wireChips();

  const updateMethodOptions = (selectedVal) => {
    taken = new Set(b.reviews.map((x) => x.method.toLowerCase()));
    methods = [...new Set([...f.methods, ...b.reviews.map((x) => x.method), ...(selectedVal && selectedVal !== "__new" ? [selectedVal] : [])])];
    fm.method.innerHTML = renderMethodOptions(selectedVal);
  };

  const onMethodOrBagChange = async (bagChanged) => {
    if (bagChanged) {
      const newBagId = +fm.bag_id.value;
      if (newBagId !== bagId) {
        bagId = newBagId;
        b = await api("bags/" + bagId);
        const crumb = $(".crumb");
        if (crumb) {
          crumb.href = `#/bag/${bagId}`;
          crumb.textContent = `← ${b.coffee.name} · ${b.roaster.name}`;
        }
        const roastInfo = $("#roast-info");
        if (roastInfo) roastInfo.textContent = b.roast_date ? `Roasted ${fmtDay(b.roast_date)}` : "";
        const cancelBtn = $(".actions a.btn");
        if (cancelBtn) cancelBtn.href = `#/bag/${bagId}`;
        const sugg = getSugg();
        $("#fl").innerHTML = sugg.map((s) => `<button type="button" class="chip" data-f="${esc(s)}">${esc(s)}</button>`).join("");
        wireChips();
        updateMethodOptions(fm.method.value);
      }
    }
    $("#newm").classList.toggle("hidden", fm.method.value !== "__new");
    applyKind();

    const m = fm.method.value === "__new" ? fm.new_method.value.trim() : fm.method.value;
    const found = (m && m !== "__new") ? b.reviews.find((rv) => rv.method.toLowerCase() === m.toLowerCase()) : null;

    if (found) {
      existing = found;
      if (existing.rating != null) {
        range.value = existing.rating;
        delete range.dataset.unset;
        $("#rv").innerHTML = rate(existing.rating);
        if ($("#rhint")) $("#rhint").classList.add("hidden");
      } else {
        range.value = 7;
        range.dataset.unset = "1";
        $("#rv").innerHTML = rate(null);
        if ($("#rhint")) {
          $("#rhint").classList.remove("hidden");
          $("#rhint").textContent = "Not rated yet: tap or slide the bar";
        }
      }
      fm.flavors.value = existing.flavors || "";
      syncChips();
      fm.notes.value = existing.notes || "";
      fm.brewed_on.value = existing.brewed_on || todayISO();
      for (const k of RECIPE_KEYS) {
        fm[k].value = existing[k] ?? "";
        delete fm[k].dataset.touched;
      }
      checkInStore();
      ratio();
      $("h1").textContent = `Edit review: ${existing.method}`;
      if ($("#del")) $("#del").classList.remove("hidden");
      $("#prehint").textContent = "";
    } else {
      const hadExisting = existing != null;
      existing = null;
      if ($("#del")) $("#del").classList.add("hidden");
      $("h1").textContent = `Review${m && m !== "__new" ? ": " + m : ""}`;
      if (hadExisting || bagChanged) {
        range.value = 7;
        range.dataset.unset = "1";
        $("#rv").innerHTML = rate(null);
        if ($("#rhint")) {
          $("#rhint").classList.remove("hidden");
          $("#rhint").textContent = "Not rated yet: tap or slide the bar";
        }
        fm.flavors.value = "";
        syncChips();
        fm.notes.value = "";
        fm.brewed_on.value = todayISO();
      }
      for (const k of RECIPE_KEYS) {
        delete fm[k].dataset.touched;
      }
      await refill();
    }
  };

  fm.method.onchange = () => onMethodOrBagChange(false);
  if (fm.bag_id) fm.bag_id.onchange = () => onMethodOrBagChange(true);
  fm.new_method.oninput = () => { applyKind(); debouncedRefill(fm.new_method.value); };
  applyKind();
  fm.onsubmit = async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(fm));
    if (d.method === "__new") d.method = d.new_method;
    delete d.new_method;
    if (!d.method) return toast("Pick a brew method");
    if (range.dataset.unset) {
      if (!fm.dataset.noRatingOk) {  // first Save without a rating: say so once; a second Save goes through
        fm.dataset.noRatingOk = "1";
        if ($("#rhint")) {
          $("#rhint").classList.remove("hidden");
          $("#rhint").textContent = "No rating yet. Tap the bar to rate, or tap Save again to save without one.";
        }
        toast("No rating yet. Tap Save again to save without one.");
        $("#rv").scrollIntoView({ block: "center", behavior: "smooth" });
        return;
      }
      d.rating = null;
    }
    if (existing) d.old_method = existing.method;
    try {
      const res = await api(`bags/${bagId}/reviews`, { method: "PUT", body: d });
      S.facets = null;
      toast(res.created ? "Review saved" : "Review updated");
      location.hash = `#/bag/${bagId}`;
    } catch (err) { toast(err.message); }
  };
  $("#del") && ($("#del").onclick = async () => {
    if (!existing || !confirm(`Delete the ${existing.method} review?`)) return;
    await api("reviews/" + existing.id, { method: "DELETE" }); S.facets = null; location.hash = `#/bag/${bagId}`;
  });
}

/* ---------- add / edit bag ---------- */
const PROCESSES = ["washed", "natural", "honey", "anaerobic natural", "anaerobic washed", "wet-hulled", "carbonic maceration", "decaf (swiss water)", "decaf (sugarcane EA)"];
const ROASTS = ["", "light", "medium-light", "medium", "medium-dark", "dark", "omni", "filter", "espresso"];
// Every field opts out of browser autofill: Chrome's address autofill otherwise fills a coffee's origin and region
// (and the roaster's city) with the purchase address. An unrecognized token is what Chrome reliably respects.
const fld = (label, name, val = "", attrs = "") => `<label class="f"><span>${label}</span><input name="${name}" value="${esc(val ?? "")}" ${/autocomplete=/.test(attrs) ? "" : `autocomplete="roasted-${name}"`} ${attrs}></label>`;
// Two pickers: Android drops the camera option when a picker allows several files, so "Take photo" is its own button.
const photoPicker = (cls, primary) => `<label class="btn ${primary ? "primary" : ""}">${icon("camera")} Take photo<input type="file" accept="image/*" capture="environment" class="${cls}"></label>
  <label class="btn">${icon("plus")} Choose photos<input type="file" accept="image/*" multiple class="${cls}"></label>`;

function coffeeFields(c = {}, prefix = "c_") {
  return `
    ${fld("Coffee name", prefix + "name", c.name, `required list="coffee-names" placeholder="e.g. Ethiopia Guji Hambela"`)}
    <div class="f2">${fld("Origin", prefix + "origin", c.origin, `list="origins" placeholder="Ethiopia"`)}${fld("Region", prefix + "region", c.region, `placeholder="Guji, Oromia"`)}</div>
    <div class="f2">${fld("Process", prefix + "process", c.process, `list="processes"`)}
      <label class="f"><span>Roast level</span><select name="${prefix}roast_level">${ROASTS.map((r) => `<option value="${r}" ${r === (c.roast_level || "") ? "selected" : ""}>${r ? cap(r) : "—"}</option>`).join("")}</select></label></div>
    ${fld("Tasting notes on the bag", prefix + "roaster_notes", c.roaster_notes, `placeholder="blueberry, jasmine, cocoa"`)}
    <details ${c.producer || c.varietal || c.altitude ? "open" : ""}><summary>Producer, varietal, altitude…</summary><div style="display:grid;gap:10px;margin-top:10px">
      ${fld("Producer / farm / co-op", prefix + "producer", c.producer)}
      <div class="f2">${fld("Varietal", prefix + "varietal", c.varietal, `placeholder="Heirloom, 74158"`)}${fld("Altitude", prefix + "altitude", c.altitude, `placeholder="1,900–2,100 masl"`)}</div>
      <label class="check"><input type="checkbox" name="${prefix}is_blend" ${c.is_blend ? "checked" : ""}> It's a blend</label>
    </div></details>`;
}
function bagFields(b = {}, f) {
  return `
    <div class="f2">${fld("Bought on", "purchased_on", b.purchased_on || todayISO(), `type="date"`)}${fld("Roast date", "roast_date", b.roast_date, `type="date"`)}</div>
    <div class="row"><button type="button" id="gps">${icon("pin")} Use my location</button><label class="check"><input type="checkbox" name="online" ${b.online ? "checked" : ""}> Bought online / delivered</label></div>
    <div id="gpsnote" class="hint"></div>
    <div id="where" ${b.online ? 'class="hidden"' : ""}>
      ${fld("Shop / café", "shop", b.shop, `placeholder="Where you bought it"`)}
      <div class="f3" style="margin-top:10px">${fld("City", "city", b.city)}${fld("State / region", "region", b.region)}${fld("Country", "country", b.country)}</div>
      <input type="hidden" name="lat" value="${b.lat ?? ""}"><input type="hidden" name="lng" value="${b.lng ?? ""}">
    </div>
    ${fld("Trip", "trip", b.trip, `list="trips" placeholder="e.g. Portland, Oct 2026 (leave blank if local)"`)}
    <div class="f3 tight">${fld("Size", "weight", b.weight_g ? grams(b.weight_g) : "", `placeholder="12 oz / 250 g"`)}${fld("Price", "price", b.price, `inputmode="decimal"`)}${fld("Currency", "currency", b.currency || f.default_currency, `maxlength="3" style="text-transform:uppercase"`)}</div>
    <label class="f"><span>Private notes</span><textarea name="notes" placeholder="Who recommended it, what the barista said…">${esc(b.notes || "")}</textarea></label>`;
}
function datalists(f) {
  return `<datalist id="origins">${f.origins.map((o) => `<option value="${esc(o.name)}">`).join("")}</datalist>
    <datalist id="processes">${[...new Set([...PROCESSES, ...f.processes.map((p) => p.name)])].map((p) => `<option value="${esc(p)}">`).join("")}</datalist>
    <datalist id="trips">${f.trips.map((t) => `<option value="${esc(t.name)}">`).join("")}</datalist>
    <datalist id="roaster-names">${f.roasters.map((r) => `<option value="${esc(r.name)}">${esc([r.city, r.country].filter(Boolean).join(", "))}</option>`).join("")}</datalist>
    <datalist id="coffee-names"></datalist>`;
}
function wireBagFields(fm) {
  fm.online.onchange = () => $("#where").classList.toggle("hidden", fm.online.checked);
  $("#gps").onclick = () => {
    if (!navigator.geolocation) return toast("This browser can't share location");
    $("#gpsnote").innerHTML = `<span class="spinner"></span> Finding you…`;
    navigator.geolocation.getCurrentPosition(async (pos) => {
      try {
        const p = await api(`place?lat=${pos.coords.latitude}&lng=${pos.coords.longitude}`);
        fm.lat.value = p.lat; fm.lng.value = p.lng;
        const known = p.known && p.known[0];
        const src = known || p;
        for (const k of ["shop", "city", "region", "country"]) if (src[k]) fm[k].value = src[k];
        $("#gpsnote").textContent = known ? `You've bought here before: ${known.shop}.` : p.warning || `Got it: ${[p.shop, p.city, p.country].filter(Boolean).join(", ")}. Fix the shop name if it's wrong.`;
      } catch (e) { $("#gpsnote").textContent = e.message; }
    }, (err) => { $("#gpsnote").textContent = err.code === 1 ? "Location permission was denied (it needs HTTPS: use coffee.nickandrade.com)." : "Couldn't get your location."; },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  };
}
function pick(d, prefix) {
  const o = {};
  for (const [k, v] of Object.entries(d)) if (k.startsWith(prefix)) o[k.slice(prefix.length)] = v;
  return o;
}

async function addView(p) {
  const [f, ft] = await Promise.all([facets(true), features()]);
  let preset = null;
  if (p.get("coffee")) preset = await api("coffees/" + p.get("coffee"));
  const uploads = [];
  view.innerHTML = `
    <div class="page-h"><h1>${preset ? "Bought it again" : "New bag"}</h1>
      <div class="muted small">${preset ? esc(preset.name) + " · " + esc(preset.roaster.name) : "Snap the bag, let Claude read the label, then check the details."}</div></div>
    <form class="form" id="af" autocomplete="off">
      <fieldset><legend>Photos</legend>
        <div class="picker">${photoPicker("photo-in", true)}
          ${!preset && ft.label_reading ? `<button type="button" id="read" disabled>${icon("sparkle")} Read the label</button>` : ""}</div>
        <div class="thumbs" id="thumbs"></div>
        <div class="hint">${preset ? "Optional." : ft.label_reading ? "Take the front and back of the bag (one photo at a time), then read the label. Reading takes about 10 seconds." : "Label reading is off until ANTHROPIC_API_KEY is set in /etc/conf.d/roasted."}</div>
        <div id="readnote"></div>
      </fieldset>
      <fieldset ${preset ? 'class="hidden"' : ""}><legend>Roaster</legend>
        ${fld("Roaster", "r_name", preset ? preset.roaster.name : "", `required list="roaster-names" placeholder="e.g. Heart Coffee Roasters"`)}
        <div id="rnote" class="hint"></div>
        <details id="rmore"><summary>Roaster's city & website</summary><div style="display:grid;gap:10px;margin-top:10px">
          <div class="f3">${fld("City", "r_city")}${fld("State / region", "r_region")}${fld("Country", "r_country")}</div>${fld("Website", "r_website", "", `inputmode="url"`)}</div></details>
      </fieldset>
      <fieldset ${preset ? 'class="hidden"' : ""}><legend>Coffee</legend>${coffeeFields(preset || {})}<div id="cnote" class="hint"></div></fieldset>
      <fieldset><legend>This bag</legend>${bagFields({}, f)}</fieldset>
      ${datalists(f)}
      <div class="actions sticky-actions"><button class="primary big" type="submit">Save bag</button><a class="btn" href="#/">Cancel</a></div>
    </form>`;
  const fm = $("#af");
  wireBagFields(fm);
  const thumbs = () => {
    $("#thumbs").innerHTML = uploads.map((t, i) => `<span class="ti"><img src="/photos/t-${esc(t)}" alt=""><button type="button" data-rm="${i}" aria-label="Remove photo">${icon("x")}</button></span>`).join("");
    $$("[data-rm]").forEach((x) => x.onclick = () => {
      const [tok] = uploads.splice(+x.dataset.rm, 1);
      api("uploads/" + tok, { method: "DELETE" }).catch(() => {});
      thumbs();
    });
    $("#read") && ($("#read").disabled = !uploads.length);
  };
  $$(".photo-in").forEach((inp) => inp.onchange = async (e) => {
    if (!e.target.files.length) return;
    const fd = new FormData();
    for (const file of e.target.files) fd.append("file", await shrink(file), "photo.jpg");
    e.target.value = "";
    $("#readnote").innerHTML = `<span class="spinner"></span> Uploading…`;
    try { const r = await api("uploads", { method: "POST", body: fd }); uploads.push(...r.uploads); $("#readnote").innerHTML = ""; thumbs(); }
    catch (err) { $("#readnote").textContent = err.message; }
  });
  // roaster -> coffee name suggestions, and "this is a coffee you already have"
  let roasterCoffees = [];
  const onRoaster = async () => {
    const r = f.roasters.find((x) => x.name.toLowerCase() === fm.r_name.value.trim().toLowerCase());
    $("#rnote").textContent = r ? `Existing roaster${r.city ? " in " + r.city : ""}.` : fm.r_name.value.trim() ? "New roaster." : "";
    roasterCoffees = r ? (await api("roasters/" + r.id)).coffees : [];
    $("#coffee-names").innerHTML = roasterCoffees.map((c) => `<option value="${esc(c.name)}">`).join("");
    onCoffee();
  };
  const onCoffee = () => {
    const c = roasterCoffees.find((x) => x.name.toLowerCase() === fm.c_name.value.trim().toLowerCase());
    if (!c) { $("#cnote").textContent = fm.c_name.value.trim() && fm.r_name.value.trim() ? "New coffee." : ""; return; }
    $("#cnote").innerHTML = `Already in the log: ${c.bag_count} bag${c.bag_count === 1 ? "" : "s"}${c.avg_rating != null ? `, averaging ${n1(c.avg_rating)}` : ""}. This bag will be added to it.`;
    for (const k of ["origin", "region", "process", "roaster_notes", "producer", "varietal", "altitude"]) if (!fm["c_" + k].value && c[k]) fm["c_" + k].value = c[k];
    if (!fm.c_roast_level.value && c.roast_level) fm.c_roast_level.value = c.roast_level;
  };
  if (!preset) { fm.r_name.addEventListener("change", onRoaster); fm.c_name.addEventListener("change", onCoffee); }
  $("#read") && ($("#read").onclick = async () => {
    const btn = $("#read"); btn.disabled = true;
    $("#readnote").innerHTML = `<div class="note"><span class="spinner"></span> Reading the label…</div>`;
    try {
      const res = await api("label", { method: "POST", body: { uploads } });
      const F = res.fields;
      const set = (name, val) => { if (val != null && val !== "" && fm[name]) { if (fm[name].type === "checkbox") fm[name].checked = !!val; else fm[name].value = val; } };
      set("r_name", res.roaster_match ? res.roaster_match.name : F.roaster.name);
      for (const k of ["city", "region", "country", "website"]) set("r_" + k, F.roaster[k]);
      if (F.roaster.city || F.roaster.website) $("#rmore").open = true;
      set("c_name", res.coffee_match ? res.coffee_match.name : F.coffee.name);
      for (const k of ["origin", "region", "producer", "varietal", "process", "altitude", "roaster_notes", "is_blend"]) set("c_" + k, F.coffee[k]);
      if (F.coffee.roast_level && ROASTS.includes(F.coffee.roast_level)) fm.c_roast_level.value = F.coffee.roast_level;
      set("roast_date", F.bag.roast_date); set("weight", F.bag.weight); set("price", F.bag.price); set("currency", F.bag.currency);
      if (F.coffee.producer || F.coffee.varietal) fm.c_producer.closest("details").open = true;
      const bits = [];
      if (res.roaster_match) bits.push(`Matched your existing roaster <strong>${esc(res.roaster_match.name)}</strong>${F.roaster.name && F.roaster.name !== res.roaster_match.name ? ` (label says “${esc(F.roaster.name)}”)` : ""}.`);
      if (res.coffee_match) bits.push(`Looks like <strong>${esc(res.coffee_match.name)}</strong>, which you've bought before.`);
      if (F.bag.roast_date_printed) bits.push(`Roast date printed as “${esc(F.bag.roast_date_printed)}”.`);
      if (F.uncertain && F.uncertain.length) bits.push(`Double-check: ${F.uncertain.map(esc).join(", ")}.`);
      $("#readnote").innerHTML = `<div class="note ok">Filled in from the label. ${bits.join(" ")}</div>`;
      await onRoaster();
    } catch (err) { $("#readnote").innerHTML = `<div class="note warn">${esc(err.message)}</div>`; }
    btn.disabled = false;
  });
  fm.onsubmit = async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(fm));
    d.online = fm.online.checked; d.c_is_blend = fm.c_is_blend.checked;
    const roaster = preset ? { id: preset.roaster.id } : pick(d, "r_");
    const coffee = preset ? { id: preset.id } : pick(d, "c_");
    const bag = {};
    for (const k of ["purchased_on", "roast_date", "shop", "city", "region", "country", "lat", "lng", "trip", "online", "weight", "price", "currency", "notes"]) bag[k] = d[k];
    const btn = fm.querySelector("[type=submit]"); btn.disabled = true;
    try {
      const b = await api("bags", { method: "POST", body: { roaster, coffee, bag, uploads } });
      S.facets = null; toast("Bag saved");
      location.hash = `#/bag/${b.id}`;
    } catch (err) { toast(err.message); btn.disabled = false; }
  };
}

async function bagEditView(id) {
  const [b, f] = await Promise.all([api("bags/" + id), facets()]);
  view.innerHTML = `
    <div class="page-h"><a class="crumb" href="#/bag/${id}">← ${esc(b.coffee.name)}</a><h1>Edit bag</h1></div>
    <form class="form" id="bf" autocomplete="off">
      <fieldset><legend>This bag</legend>${bagFields(b, f)}
        <div class="f2">${fld("Opened on", "opened_on", b.opened_on, `type="date"`)}${fld("Finished on", "finished_on", b.finished_on, `type="date"`)}</div></fieldset>
      <fieldset><legend>Which coffee</legend><div class="hint">Wrong coffee? Move this bag to another one.</div>
        <select name="coffee_id">${(await api("coffees?sort=roaster")).coffees.map((c) => `<option value="${c.id}" ${c.id === b.coffee.id ? "selected" : ""}>${esc(c.roaster_name)} — ${esc(c.name)}</option>`).join("")}</select></fieldset>
      ${datalists(f)}
      <div class="actions sticky-actions"><button class="primary big" type="submit">Save</button><a class="btn" href="#/bag/${id}">Cancel</a>
        <button type="button" class="danger" id="del">Delete bag</button></div>
    </form>`;
  const fm = $("#bf");
  wireBagFields(fm);
  fm.onsubmit = async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(fm));
    d.online = fm.online.checked;
    for (const k of ["opened_on", "finished_on", "roast_date", "lat", "lng"]) if (d[k] === "") d[k] = null;
    // typed a different city without using GPS: let the server look the new place up
    if ((d.city !== (b.city || "") || d.country !== (b.country || "")) && String(d.lat ?? "") === String(b.lat ?? "")) { delete d.lat; delete d.lng; }
    try { await api("bags/" + id, { method: "PUT", body: d }); S.facets = null; toast("Saved"); location.hash = `#/bag/${id}`; }
    catch (err) { toast(err.message); }
  };
  $("#del").onclick = async () => {
    if (!confirm("Delete this bag, its photos and its reviews?")) return;
    const r = await api("bags/" + id, { method: "DELETE" }); S.facets = null;
    location.hash = r.coffee_has_bags ? `#/coffee/${r.coffee_id}` : "#/";
  };
}

async function coffeeEditView(id) {
  const [c, f, all] = await Promise.all([api("coffees/" + id), facets(), api("coffees?sort=roaster")]);
  view.innerHTML = `
    <div class="page-h"><a class="crumb" href="#/coffee/${id}">← ${esc(c.name)}</a><h1>Edit coffee</h1></div>
    <form class="form" id="cf" autocomplete="off">
      <fieldset><legend>Coffee</legend>${coffeeFields(c, "")}
        <label class="f"><span>Roaster</span><select name="roaster_id">${f.roasters.map((r) => `<option value="${r.id}" ${r.id === c.roaster_id ? "selected" : ""}>${esc(r.name)}</option>`).join("")}</select></label>
        <label class="f"><span>Description</span><textarea name="description">${esc(c.description || "")}</textarea></label></fieldset>
      ${datalists(f)}
      <div class="actions sticky-actions"><button class="primary big" type="submit">Save</button><a class="btn" href="#/coffee/${id}">Cancel</a></div>
      <fieldset><legend>Duplicate?</legend><div class="hint">Merge moves every bag and review into the other coffee, fills in its blanks, then removes this one.</div>
        <div class="row"><select id="into" style="flex:1"><option value="">Merge into…</option>${all.coffees.filter((x) => x.id !== id).map((x) => `<option value="${x.id}">${esc(x.roaster_name)} — ${esc(x.name)}</option>`).join("")}</select>
        <button type="button" id="merge">Merge</button></div>
        <div class="row" style="margin-top:8px"><button type="button" class="danger" id="del">Delete coffee and all its bags</button></div></fieldset>
    </form>`;
  const fm = $("#cf");
  fm.onsubmit = async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(fm)); d.is_blend = fm.is_blend.checked;
    try { await api("coffees/" + id, { method: "PUT", body: d }); S.facets = null; toast("Saved"); location.hash = `#/coffee/${id}`; }
    catch (err) { toast(err.message); }
  };
  $("#merge").onclick = async () => {
    const into = +$("#into").value; if (!into) return toast("Pick a coffee to merge into");
    if (!confirm("Merge this coffee into the one you picked?")) return;
    await api(`coffees/${id}/merge`, { method: "POST", body: { into } }); S.facets = null; location.hash = `#/coffee/${into}`;
  };
  $("#del").onclick = async () => {
    if (!confirm(`Delete ${c.name}, its ${c.bags.length} bag(s), photos and reviews?`)) return;
    await api("coffees/" + id, { method: "DELETE" }); S.facets = null; location.hash = "#/coffees";
  };
}

/* ---------- roasters ---------- */
async function roastersView() {
  view.innerHTML = `<div class="controls"><input class="search" id="rq" type="search" placeholder="Find a roaster or city…" autocomplete="off">
      <select id="rsort"><option value="name">A–Z</option><option value="bags">Most bags</option><option value="rating">Highest rated</option><option value="recent">Recently bought</option></select></div>
    <div class="grid" id="rg"></div><footer class="foot"></footer>`;
  $("#rsort").value = S.rsort;
  let rows = [];
  const draw = () => {
    const q = $("#rq").value.trim().toLowerCase();
    const list = rows.filter((r) => !q || [r.name, r.city, r.region, r.country].join(" ").toLowerCase().includes(q));
    $("#rg").innerHTML = list.length ? list.map((r) => `<a class="card" href="#/roaster/${r.id}">
      <div class="img">${r.photo ? img(r.photo) : BEAN}</div>${r.avg_rating != null ? rate(r.avg_rating, "sm") : ""}
      <div class="b"><div class="t">${esc(r.name)}</div><div class="r">${esc([r.city, r.region, r.country].filter(Boolean).join(", "))}</div>
      <div class="k">${r.coffee_count} coffee${r.coffee_count === 1 ? "" : "s"} · ${r.bag_count} bag${r.bag_count === 1 ? "" : "s"}</div></div></a>`).join("")
      : `<div class="empty">No roasters yet.</div>`;
  };
  const load = async () => { rows = (await api("roasters?sort=" + S.rsort)).roasters; draw(); };
  $("#rq").oninput = draw;
  $("#rsort").onchange = (e) => { S.rsort = e.target.value; load(); };
  await load();
}
async function roasterView(id) {
  const r = await api("roasters/" + id);
  const loc = [r.city, r.region, r.country].filter(Boolean).join(", ");
  view.innerHTML = `
    <div class="page-h"><a class="crumb" href="#/roasters">← Roasters</a>
      <div class="spread"><h1>${esc(r.name)}</h1>${ADMIN ? `<a class="btn" href="#/roaster/${id}/edit">Edit</a>` : ""}</div>
      <div class="muted">${esc(loc)}${r.website ? ` · <a href="${esc(r.website)}" target="_blank" rel="noopener">${esc(r.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""))}</a>` : ""}</div>
      ${r.notes ? `<p>${esc(r.notes)}</p>` : ""}</div>
    ${r.places.length ? `<div class="chips" style="margin-bottom:6px">${r.places.map((p) => `<span class="chip">${esc([p.shop, p.city].filter(Boolean).join(", ") || "somewhere")}${p.n > 1 ? " ×" + p.n : ""}</span>`).join("")}</div>` : ""}
    <div class="section-h"><h2>Coffees</h2><span class="muted small">${r.coffees.length}</span></div>
    <div class="grid">${r.coffees.map(coffeeCard).join("") || `<div class="empty">No coffees.</div>`}</div>
    <footer class="foot"></footer>`;
}
async function roasterEditView(id) {
  const [r, f] = await Promise.all([api("roasters/" + id), facets()]);
  view.innerHTML = `
    <div class="page-h"><a class="crumb" href="#/roaster/${id}">← ${esc(r.name)}</a><h1>Edit roaster</h1></div>
    <form class="form" id="ef" autocomplete="off"><fieldset><legend>Roaster</legend>
      ${fld("Name", "name", r.name, "required")}
      <div class="f3">${fld("City", "city", r.city)}${fld("State / region", "region", r.region)}${fld("Country", "country", r.country)}</div>
      ${fld("Website", "website", r.website, `inputmode="url"`)}
      <label class="f"><span>Notes</span><textarea name="notes">${esc(r.notes || "")}</textarea></label></fieldset>
      <div class="actions sticky-actions"><button class="primary big" type="submit">Save</button><a class="btn" href="#/roaster/${id}">Cancel</a></div>
      <fieldset><legend>Duplicate?</legend><div class="hint">Merge moves this roaster's coffees into the other one (same-named coffees are combined).</div>
        <div class="row"><select id="into" style="flex:1"><option value="">Merge into…</option>${f.roasters.filter((x) => x.id !== id).map((x) => `<option value="${x.id}">${esc(x.name)}</option>`).join("")}</select><button type="button" id="merge">Merge</button></div>
        ${r.coffees.length ? "" : `<div class="row" style="margin-top:8px"><button type="button" class="danger" id="del">Delete roaster</button></div>`}</fieldset>
    </form>`;
  const fm = $("#ef");
  fm.onsubmit = async (e) => {
    e.preventDefault();
    try { await api("roasters/" + id, { method: "PUT", body: Object.fromEntries(new FormData(fm)) }); S.facets = null; toast("Saved"); location.hash = `#/roaster/${id}`; }
    catch (err) { toast(err.message); }
  };
  $("#merge").onclick = async () => {
    const into = +$("#into").value; if (!into) return toast("Pick a roaster to merge into");
    if (!confirm(`Merge ${r.name} into the roaster you picked?`)) return;
    await api(`roasters/${id}/merge`, { method: "POST", body: { into } }); S.facets = null; location.hash = `#/roaster/${into}`;
  };
  $("#del") && ($("#del").onclick = async () => { await api("roasters/" + id, { method: "DELETE" }); S.facets = null; location.hash = "#/roasters"; });
}

/* ---------- map ---------- */
function loadLeaflet() {
  if (window.L) return Promise.resolve();
  return new Promise((res, rej) => {
    const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "/static/leaflet/leaflet.css"; document.head.appendChild(css);
    const s = document.createElement("script"); s.src = "/static/leaflet/leaflet.js"; s.onload = res; s.onerror = () => rej(new Error("Couldn't load the map library")); document.head.appendChild(s);
  });
}
async function mapView() {
  view.innerHTML = `<div class="mapview"><div class="spread"><h2>Coffee map</h2><span class="muted small" id="mcount">Finding places…</span></div>
    <div class="map-legend small"><span><i class="dot bought"></i> Where I bought the bag</span><span><i class="dot roaster"></i> Roaster's city (bought online, or the shop couldn't be found)</span></div>
    <div id="map"></div></div>`;
  const [d] = await Promise.all([api("map"), loadLeaflet()]);
  const nb = d.points.filter((p) => p.kind === "bought").length, nr = d.points.length - nb;
  $("#mcount").textContent = [`${d.points.length} bag${d.points.length === 1 ? "" : "s"} on the map`, nr ? `${nr} at the roaster's city` : "",
    d.unplaced ? `${d.unplaced} with no place to show` : ""].filter(Boolean).join(" · ");
  const map = L.map("map", { scrollWheelZoom: true });
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap contributors" }).addTo(map);
  const css = getComputedStyle(document.documentElement);
  const accent = css.getPropertyValue("--green-accent").trim(), brg = css.getPropertyValue("--green-british-racing").trim();
  const pts = [];
  for (const p of d.points) {
    pts.push([p.lat, p.lng]);
    const style = p.kind === "bought"
      ? { radius: 8, color: "#fff", weight: 2, fillColor: accent, fillOpacity: 0.95 }
      : { radius: 8, color: brg, weight: 3, fillColor: "#fff", fillOpacity: 0.95 };
    const where = p.kind === "bought" ? [p.shop, p.city].filter(Boolean).join(", ")
      : `Roaster in ${p.roaster_city}` + (p.online ? " (bought online)" : p.city ? ` (bought in ${p.city}; not found on the map)` : "");
    L.circleMarker([p.lat, p.lng], style).addTo(map)
      .bindPopup(`${p.photo ? `<img src="/photos/${esc(p.photo)}" alt="">` : ""}<strong><a href="#/bag/${p.id}">${esc(p.coffee_name)}</a></strong><br>
        ${esc(p.roaster_name)}<br><span style="opacity:.75">${[esc(where), fmtDay(p.purchased_on), p.best != null ? `best ${n1(p.best)}/10` : ""].filter(Boolean).join(" · ")}</span>`);
  }
  if (pts.length) map.fitBounds(pts, { padding: [30, 30], maxZoom: 11 }); else map.setView([37.98, -122.03], 4);
}

/* ---------- stats ---------- */
async function statsView() {
  const [s] = await Promise.all([api("stats"), features()]);
  const t = s.totals;
  const tile = (v, l) => `<div class="tile"><div class="v">${v}</div><div class="l">${l}</div></div>`;
  view.innerHTML = `
    <div class="tiles">
      ${tile(t.bags, "bags bought")}${tile(t.coffees, "different coffees")}${tile(t.roasters, "roasters")}
      ${tile(t.roaster_cities, "roaster cities")}${tile(t.origins, "origin countries")}${tile(t.kg, "kg of beans")}
      ${tile(t.reviews, "reviews")}${tile(t.avg_rating != null ? n1(t.avg_rating) : "–", "average rating")}
    </div>
    <div class="cols">
      <div><div class="section-h"><h2>By brew method</h2><span class="muted small">avg · reviews</span></div>${barsHTML(s.by_method, { label: (r) => esc(r.name) })}</div>
      <div><div class="section-h"><h2>By process</h2><span class="muted small">avg · reviews</span></div>${barsHTML(s.by_process)}</div>
      <div><div class="section-h"><h2>By origin</h2><span class="muted small">avg · reviews</span></div>${barsHTML(s.by_origin.filter((o) => o.n))}</div>
      <div><div class="section-h"><h2>By roast level</h2><span class="muted small">avg · reviews</span></div>${barsHTML(s.by_roast)}</div>
      <div><div class="section-h"><h2>Days off roast</h2><span class="muted small">when brewed · avg</span></div>${barsHTML(s.by_rest, { label: (r) => esc(r.name) })}</div>
      <div><div class="section-h"><h2>Where I bought</h2><span class="muted small">bags</span></div>
        ${barsHTML(s.places.map((p) => ({ ...p, name: [p.city, p.country && !/^(united states|usa|us)$/i.test(p.country) ? p.country : null].filter(Boolean).join(", ") })), { max: Math.max(1, ...s.places.map((p) => p.n)), value: (r) => r.n, fmt: (r) => String(r.n), label: (r) => esc(r.name), title: (r) => `${r.name}: ${r.n} bags` })}</div>
    </div>
    <div class="section-h"><h2>Top coffees</h2></div>
    <div class="grid">${s.top_coffees.map(coffeeCard).join("") || `<div class="muted">Rate a few brews first.</div>`}</div>
    <div class="cols">
      <div><div class="section-h"><h2>Roasters</h2><span class="muted small">bags · avg</span></div>
        <table class="table"><tbody>${s.top_roasters.map((r) => `<tr><td><a href="#/roaster/${r.id}">${esc(r.name)}</a> <span class="muted small">${esc(r.city || "")}</span></td><td class="num">${r.bags}</td><td class="num">${r.avg != null ? n1(r.avg) : "–"}</td></tr>`).join("")}</tbody></table></div>
      ${ADMIN ? `<div><div class="section-h"><h2>Grind settings that worked</h2><span class="muted small">avg · n</span></div>
        <table class="table"><thead><tr><th>Method</th><th>Grind</th><th class="num">Avg</th><th class="num">n</th></tr></thead><tbody>
        ${(s.grind || []).map((g) => `<tr><td>${esc(g.method)}</td><td>${esc(g.grind)}${g.grinder && g.grinder !== S.features?.default_grinder ? ` <span class="muted small">${esc(g.grinder)}</span>` : ""}</td><td class="num">${n1(g.avg)}</td><td class="num">${g.n}</td></tr>`).join("") || `<tr><td colspan="4" class="muted">No grind settings logged yet.</td></tr>`}
        </tbody></table>
        ${(s.spend || []).length ? `<div class="section-h"><h2>Spend</h2></div><table class="table"><tbody>${s.spend.map((x) => `<tr><td>${esc(x.currency)}</td><td class="num">${money(x.total, x.currency)}</td><td class="num">${x.bags} bag${x.bags === 1 ? "" : "s"}</td><td class="num">${x.per_lb ? money(x.per_lb, x.currency) + "/lb" : ""}</td></tr>`).join("")}</tbody></table>` : ""}</div>` : ""}
    </div>
    ${s.flavors.length ? `<div class="section-h"><h2>Tasting notes I keep writing</h2></div><div class="chips">${s.flavors.map((x) => `<span class="chip">${esc(x)}</span>`).join("")}</div>` : ""}
    <footer class="foot"></footer>`;
}

/* ---------- more ---------- */
async function moreView() {
  const [f, ft, me] = await Promise.all([facets(true), features(), api("me")]);
  view.innerHTML = `
    <div class="page-h"><h1>More</h1><div class="muted small">Signed in as ${esc(me.email === "lan" ? "a LAN editor" : me.email)}</div></div>
    <div class="form">
      <fieldset><legend>Brew methods</legend><div class="hint">In the order they're offered on a bag. The equipment pre-fills a method's first review; after that, its last review is used. Removing a method hides it; existing reviews keep it.</div>
        <datalist id="grinders">${f.grinders.map((x) => `<option value="${esc(x)}">`).join("")}</datalist>
        <datalist id="brewers">${(f.brewers || []).map((x) => `<option value="${esc(x)}">`).join("")}</datalist>
        <div id="mlist" style="display:grid;gap:10px"></div>
        <div class="actions"><button type="button" id="addm">＋ Add method</button><button class="primary" id="savem">Save methods</button></div></fieldset>
      <fieldset><legend>Download</legend><div class="actions"><a class="btn" href="/admin/api/export.csv">CSV (one row per review)</a><a class="btn" href="/admin/api/export.json">Everything as JSON</a></div></fieldset>
      <fieldset><legend>Features</legend>
        <div class="row">${ft.label_reading ? icon("check") : icon("off")} Label reading with Claude ${ft.label_reading ? "" : "<span class='hint'>— set ANTHROPIC_API_KEY in /etc/conf.d/roasted</span>"}</div>
        <div class="row">${ft.public_view ? icon("check") + " Public catalog at /" : icon("off") + " Public catalog is off (PUBLIC_VIEW=0)"}</div>
        <div class="row">${ft.mcp_private ? icon("check") : icon("off")} MCP for Claude: <code>${esc(location.origin)}/mcp</code> <span class="hint">(private tools need the header <code>Authorization: Bearer &lt;MCP_TOKEN&gt;</code>; the token is in /etc/conf.d/roasted)</span></div>
        <div class="hint">Default grinder: ${esc(ft.default_grinder)} · currency: ${esc(ft.default_currency)}</div></fieldset>
      <div class="actions"><a class="btn" href="/" target="_blank">Open the public view</a></div>
    </div>`;
  let rows = (await api("methods")).methods;
  const read = () => $$(".mrow").map((el) => Object.fromEntries($$("input", el).map((i) => [i.name, i.value])));
  const draw = () => {
    $("#mlist").innerHTML = rows.map((m, i) => `<div class="mrow card-box" style="display:grid;gap:8px;padding:10px 12px">
      <div class="row"><input name="name" value="${esc(m.name)}" placeholder="Method" style="flex:1;font-weight:600">
        <button type="button" data-up="${i}" title="Move up" ${i ? "" : "disabled"}>↑</button><button type="button" data-dn="${i}" title="Move down" ${i === rows.length - 1 ? "disabled" : ""}>↓</button><button type="button" data-rm="${i}" title="Remove" aria-label="Remove method">${icon("x")}</button></div>
      <div class="f2"><input name="grinder" list="grinders" value="${esc(m.grinder || "")}" placeholder="Grinder">
        <input name="grind" value="${esc(m.grind || "")}" placeholder="Grind setting"></div>
      <div class="f2"><input name="brewer" list="brewers" value="${esc(m.brewer || "")}" placeholder="Brewer / machine">
        <input name="recipe" value="${esc(m.recipe || "")}" placeholder="Technique, e.g. Gold Cup mode"></div></div>`).join("");
    $$("[data-up]").forEach((x) => x.onclick = () => { rows = read(); const i = +x.dataset.up; [rows[i - 1], rows[i]] = [rows[i], rows[i - 1]]; draw(); });
    $$("[data-dn]").forEach((x) => x.onclick = () => { rows = read(); const i = +x.dataset.dn; [rows[i], rows[i + 1]] = [rows[i + 1], rows[i]]; draw(); });
    $$("[data-rm]").forEach((x) => x.onclick = () => { rows = read(); rows.splice(+x.dataset.rm, 1); draw(); });
  };
  draw();
  $("#addm").onclick = () => { rows = read(); rows.push({ name: "" }); draw(); $$(".mrow input[name=name]").pop().focus(); };
  $("#savem").onclick = async () => {
    try { rows = (await api("methods", { method: "PUT", body: { methods: read() } })).methods; draw(); S.facets = null; toast("Methods saved"); }
    catch (e) { toast(e.message); }
  };
}

/* ---------- boot ---------- */
(async () => {
  if (!ADMIN) { try { S.editor = (await api("/api/me")).editor; } catch { /* offline */ } }
  route();
})();
