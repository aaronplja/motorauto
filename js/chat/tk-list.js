/** MOTORAUTO — chat, liste des discussions : salon général, clubs, canaux, messages privés, recherche et nouveau message. */
(function () {
  "use strict";
  const K = window.MATalkKit, MA = window.MA, esc = MA.esc, T = K.T;
  let box = null, tab = "all", q = "", raf = 0;
  try { tab = sessionStorage.getItem("ma_chat_tab") || "all"; } catch (_) { /* ignoré */ }
  if (!["all", "channels", "dms"].includes(tab)) tab = "all";
  const L = K.list = { mount, draw, arrive, active: "" };
  // ---- arrivée depuis une autre page : même cascade que partout ailleurs (rvUp puis rvPop, voir css/base/reveal.css)
  let t0 = 0, n0 = 0; const coming = () => performance.now() - t0 < 700;
  const wave = (el, cls, at) => { el.classList.add(cls); el.__at = at; el.style.setProperty("--rvd", Math.round(at - performance.now()) + "ms"); };
  function arrive() {
    if (!box) return; box.querySelectorAll(".rv1, .rv2").forEach((e) => e.classList.remove("rv1", "rv2")); if (raf) cancelAnimationFrame(raf);
    t0 = 0; drawNow(); t0 = performance.now(); n0 = 0; void box.offsetWidth; let i = 0;
    Array.from(box.children).forEach((e) => { if (!e.hidden) wave(e, "rv1", t0 + 40 + Math.min(i++, 5) * 60); });
    box.querySelectorAll(".tk-row").forEach((e) => { if (e.offsetParent) wave(e, "rv2", t0 + 170 + Math.min(n0++, 7) * 50); });
  }
  const norm = (s) => K.C.normalize(String(s || ""));
  /** ne touche une ligne que si elle a changé : pas de clignotement, le défilement reste fluide */
  function patch(host, rows) {
    const old = new Map(Array.from(host.children).map((e) => [e.dataset.k, e])); let ref = host.firstElementChild;
    rows.forEach(([k, html]) => {
      let el = old.get(k); old.delete(k);
      if (!el || el.__h !== html) { const t = document.createElement("template"); t.innerHTML = html.trim(); const n = t.content.firstElementChild; n.dataset.k = k; n.__h = html; if (coming()) { if (!el) wave(n, "rv2", Math.max(performance.now(), t0 + 170 + Math.min(n0++, 7) * 50)); else if (el.__at) wave(n, "rv2", el.__at); } if (el) { if (el === ref) ref = n; el.replaceWith(n); } el = n; if (el === ref) { ref = el.nextElementSibling; return; } }
      if (el === ref) ref = ref.nextElementSibling; else host.insertBefore(el, ref);
    });
    old.forEach((e) => e.remove());
  }
  const row = (c, o) => { const k = K.key(c), un = MA.unread.has(k) && L.active !== k; return [k, `<a class="tk-row${un ? " new" : ""}${L.active === k ? " on" : ""}" href="${esc(K.href(c))}"${L.active === k ? ' aria-current="true"' : ""}>${o.pic}<span class="tk-rt"><b data-no-i18n>${esc(o.name)}</b><small${o.raw ? " data-no-i18n" : ""}>${o.sub}</small></span>${o.at || un ? `<span class="tk-re">${o.at ? `<time>${esc(o.at)}</time>` : ""}${un ? `<i class="tk-pip" aria-label="${T("Nouveaux messages")}"></i>` : ""}</span>` : ""}${o.del ? `<button type="button" class="tk-del" data-tk="chan-del" data-id="${esc(c.id)}" aria-label="${T("Supprimer le canal")} ${esc(o.name)}">${K.ic.close}</button>` : ""}</a>`]; };
  const art = (t) => `<span class="tk-pic art">${K.art[t]}</span>`;

  function drawNow() {
    raf = 0; if (!box || !K.C.user) return; const n = norm(q.trim()), ok = (s) => !n || norm(s).includes(n);
    const chans = [[{ type: "global", id: "global" }, T("Tous les pilotes")]].concat(K.clubs.map((k) => [{ type: "club", id: k.id }, T(k.mine ? "Salon du club" : "Club · modération")]), MA.unread.channels().map((x) => [{ type: "channel", id: x.id }, T("Canal thématique")]))
      .map(([c, sub]) => ({ c, sub, name: K.name(c) })).filter((x) => ok(x.name));
    patch(box.querySelector('[data-l="channels"]'), chans.map((x) => row(x.c, { pic: art(x.c.type), name: x.name, sub: esc(x.sub), del: K.C.isAdmin && x.c.type === "channel" })));
    const dms = Array.from(K.convs.values()).filter((v) => !K.blocked(v.other)).map((v) => ({ v, c: { type: "private", id: v.other } })).map((x) => Object.assign(x, { name: K.name(x.c) })).filter((x) => ok(x.name)).sort((a, b) => b.v.lastAt - a.v.lastAt);
    patch(box.querySelector('[data-l="dms"]'), dms.map(({ v, c, name }) => {
      const mine = v.lastUid === K.me(), seen = mine && (K.seenBy.get(v.other) || 0) >= v.lastAt - 1500;
      return row(c, { pic: `<span class="tk-pic"><img class="tk-av" src="${esc(K.avatar(v.other))}" alt="" decoding="async" data-fallback="avatar" data-uid="${esc(v.other)}"><i class="tk-on" data-on="${esc(v.other)}"${online.has(v.other) ? "" : " hidden"}></i></span>`, name, sub: (mine ? `<em>${T(seen ? "Vu" : "Toi")}${seen ? " ·" : " :"}</em> ` : "") + esc(v.lastText || "…"), raw: true, at: K.short(v.lastAt) });
    }));
    const hasC = chans.some((x) => MA.unread.has(K.key(x.c))), hasD = dms.some((x) => MA.unread.has(K.key(x.c)));
    box.dataset.tab = tab; box.querySelectorAll("[data-tk-tab]").forEach((b) => { const k = b.dataset.tkTab; b.setAttribute("aria-selected", String(k === tab)); b.classList.toggle("dot", k !== tab && ((k === "channels" && hasC) || (k === "dms" && hasD))); });
    const empty = box.querySelector(".tk-none"), nothing = !dms.length && (tab !== "channels"); empty.hidden = !nothing || !!n;
    empty.innerHTML = K.convsReady ? `<p>${T("Aucune discussion privée pour l'instant.")}</p><button type="button" class="cta-btn fill-btn" data-tk="new">${T("Écrire à un pilote")}</button>` : `<span class="ma-load" aria-hidden="true"></span>`;
    const more = box.querySelector(".tk-find"); more.hidden = !n; if (n) { K.allPilots(); const known = new Set(dms.map((x) => x.c.id)), l = K.people().filter((p) => ok(p.username) && !known.has(p.id)).slice(0, 20); more.innerHTML = l.length ? `<h2>${T("Autres pilotes")}</h2><div class="tk-rows">${l.map((p) => pilotRow(p)).join("")}</div>` : !dms.length && !chans.length ? `<p class="tk-zero">${T("Aucun résultat.")}</p>` : ""; }
    box.querySelector('[data-sec="channels"]').hidden = tab === "dms" || !chans.length; box.querySelector('[data-sec="dms"]').hidden = tab === "channels" || (!!n && !dms.length); box.querySelector('[data-tk="chan-new"]').hidden = !K.C.isAdmin;
    presence(dms.slice(0, 20).map((x) => x.v.other));
  }
  const pilotRow = K.pilotRow = (p) => `<a class="tk-row" href="${esc(K.href({ type: "private", id: p.id }))}"><span class="tk-pic"><img class="tk-av" src="${esc(K.avatar(p.id))}" alt="" loading="lazy" decoding="async" data-fallback="avatar" data-uid="${esc(p.id)}"></span><span class="tk-rt"><b data-no-i18n>${esc(p.username)}</b><small data-no-i18n>${esc(p.currentCar && p.currentCar !== "Non renseignée" ? p.currentCar : "")}</small></span></a>`;
  function draw() { if (!raf) raf = requestAnimationFrame(drawNow); }
  // ---- point vert « en ligne » (relu au plus une fois par minute, par js/social/presence.js)
  const online = new Set(); let prT = 0;
  function presence(ids) {
    if (!window.MAPresence || Date.now() - prT < 45000 || document.hidden || !ids.length) return; prT = Date.now();
    ids.forEach((id) => window.MAPresence.get(id).then((p) => { const on = !!(p && p.online); if (on) online.add(id); else online.delete(id); box.querySelectorAll(".tk-on").forEach((e) => { if (e.dataset.on === id) e.hidden = !on; }); }));
  }
  function mount(host) {
    box = host;
    box.innerHTML = `<header class="tk-lh"><h1 class="page-title">Chat</h1><button type="button" class="tk-round" data-tk="new" aria-label="${T("Nouveau message")}">${K.ic.plus}</button></header>
      <label class="tk-search">${K.ic.search}<input type="search" id="tk-q" autocomplete="off" placeholder="${T("Chercher un canal ou un pilote")}" aria-label="${T("Chercher un canal ou un pilote")}"></label>
      <div class="tk-tabs" role="tablist" aria-label="${T("Filtrer les conversations")}">${[["all", "Tout"], ["channels", "Canaux"], ["dms", "Privés"]].map(([k, l]) => `<button type="button" role="tab" data-tk-tab="${k}">${T(l)}</button>`).join("")}</div>
      <section data-sec="channels"><h2>${T("Canaux")}<button type="button" data-tk="chan-new" hidden>${T("Créer un canal")}</button></h2><div class="tk-rows" data-l="channels"></div></section>
      <section data-sec="dms"><h2>${T("Messages privés")}</h2><div class="tk-rows" data-l="dms"></div><div class="tk-none"></div></section><section class="tk-find" hidden></section>`;
    box.querySelector("#tk-q").addEventListener("input", (e) => { q = e.target.value; draw(); });
    box.addEventListener("click", (e) => { const b = e.target.closest("[data-tk-tab]"); if (!b) return; tab = b.dataset.tkTab; try { sessionStorage.setItem("ma_chat_tab", tab); } catch (_) { /* ignoré */ } draw(); });
    ["lists", "people"].forEach((n) => K.when(n, draw)); MA.unread.onChange(draw); document.addEventListener("ma:blocks", draw); document.addEventListener("visibilitychange", draw);
    setInterval(() => { if (!document.hidden && document.documentElement.classList.contains("on-chat")) draw(); }, 60000);
    draw();
  }
  L.clear = () => { q = ""; const i = box && box.querySelector("#tk-q"); if (i) i.value = ""; draw(); };
})();
