/**
 * MOTORAUTO — « Voiture du jour » : une fiche mise en avant sur l'accueil, la même pour tout le monde.
 * Tirage automatique (jamais la même voiture à moins de 60 jours d'écart), avec possibilité pour l'admin de forcer une fiche
 * (site_settings/carOfDay → { days: { "AAAA-MM-JJ": "id-de-la-voiture" } }). Rappel facultatif, par pilote, dans l'appli.
 */
(function () {
  "use strict";
  const G = window.MAGameCore;
  let C = null, forced = null, perms = [];
  const GAP = 60, DAY = 86400000, KEY = "ma_cod_notif";
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  const dayNum = (key) => Math.floor(Date.parse(key + "T00:00:00Z") / DAY);
  const keyOfNum = (n) => new Date(n * DAY).toISOString().slice(0, 10);
  function rngOf(seed) { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  /** ordre du cycle n : mélange déterministe, sans que les GAP premières voitures aient figuré dans les GAP dernières du cycle précédent */
  function permOf(ids, n) {
    while (perms.length <= n) {
      const c = perms.length, r = rngOf(c + 7), a = ids.slice();
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      if (c > 0) {
        const bad = new Set(perms[c - 1].slice(-GAP));
        for (let i = 0; i < GAP; i++) if (bad.has(a[i])) { let j = GAP; while (j < a.length && bad.has(a[j])) j++; if (j < a.length) { const t = a[i]; a[i] = a[j]; a[j] = t; } }
      }
      perms.push(a);
    }
    return perms[n];
  }
  function pickFor(key) {
    if (forced && forced[key] && C.carsById.get(forced[key])) return C.carsById.get(forced[key]);
    const ids = (C.cars || []).filter((c) => c.image || (c.images && c.images.length) || true).map((c) => c.id).sort(); if (!ids.length) return null;
    const n = dayNum(key), L = ids.length;
    return C.carsById.get(permOf(ids, Math.floor(n / L))[n % L]) || null;
  }
  async function loadForced() {
    try { const s = await C.db.collection("site_settings").doc("carOfDay").get(); forced = s.exists && s.data().days ? s.data().days : {}; } catch (_) { forced = {}; }
  }
  /** contour du rotor (voir scripts/rotor/) : la photo de la voiture du jour est découpée dans cette forme */
  const ROT_OUT = "M-79.9 -52.2A270 270 0 0 1 79.9 -52.2Q86.6 -50.0 85.1 -43.2A270 270 0 0 1 5.2 95.3Q0.0 100.0 -5.2 95.3A270 270 0 0 1 -85.1 -43.2Q-86.6 -50.0 -79.9 -52.2Z";
  const svgI = (p, w) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w || 2}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${p}</svg>`;
  const ICON_GO = svgI('<path d="M7 17 17 7M8 7h9v9"/>', 2.4), ICON_CHEV = svgI('<path d="m6 9 6 6 6-6"/>', 2.4).replace("<svg ", '<svg class="cod-chev" ');
  const ICON_BELL = svgI('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>'), ICON_CLOCK = svgI('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>');
  const nameOf = (c) => { const b = String(c.brand || ""), m = String(c.model || ""); return [b && m.toLowerCase().startsWith(b.toLowerCase() + " ") ? "" : b, m].filter(Boolean).join(" ").replace(/\s*\(.*$/, ""); };
  async function paint() {
    if (!C || !C.cars || !C.cars.length) return;
    const host = document.querySelector("#page-home .hero-stage"); if (!host) return;
    if (forced === null) await loadForced();
    let box = document.getElementById("cod-home");
    if (!box) { box = document.createElement("section"); box.id = "cod-home"; box.className = "cod"; box.setAttribute("aria-label", T("Voiture du jour")); host.insertAdjacentElement("afterend", box); }
    const today = G.dayKey(), car = pickFor(today); if (!car) return;
    const img = C.safeUrl(car.image || (car.images && car.images[0])) || "";
    const power = (car.stats && car.stats.power) || 0, zero = car.stats && car.stats.zero, speed = car.stats && car.stats.speed;
    const past = [1, 2, 3, 4, 5].map((i) => pickFor(keyOfNum(dayNum(today) - i))).filter(Boolean);
    let on = false; try { on = localStorage.getItem(KEY) === "1"; } catch (_) { /* ignoré */ }
    const href = "#/voiture/" + encodeURIComponent(car.id);
    box.innerHTML = `<div class="cod-box">
      <svg class="cod-art" viewBox="-105 -105 210 210" aria-hidden="true" focusable="false"><defs><clipPath id="cod-rc"><path transform="rotate(-20)" d="${ROT_OUT}"/></clipPath></defs>
        <g clip-path="url(#cod-rc)"><rect class="cod-tint0" x="-150" y="-165" width="300" height="270"/>${img ? `<image href="${C.esc(img)}" x="-150" y="-165" width="300" height="270" preserveAspectRatio="xMidYMid slice"/>` : ""}<rect class="cod-tint" x="-150" y="-165" width="300" height="270"/></g>
        <path class="cod-ol" transform="rotate(-20)" d="${ROT_OUT}"/><path class="cod-ol2" transform="rotate(-20) scale(1.13)" d="${ROT_OUT}"/></svg>
      <button type="button" class="cod-heart" data-cod-like="${C.esc(car.id)}" aria-pressed="false" aria-label="${T("J'aime")}"><span aria-hidden="true">♡</span><span>${T("J'aime")}</span></button>
      <div class="cod-body">
        <a class="cod-card" href="${href}"><span class="cod-txt"><small>${T("Voiture du jour")}</small><b>${C.esc(nameOf(car))}</b><em>${C.esc(String(car.years || ""))}${car.category ? " · " + C.esc(car.category) : ""}</em>
          <span class="cod-k">${power ? `<i>${power} ch</i>` : ""}${zero ? `<i>0-100 : ${zero} s</i>` : ""}${speed ? `<i>${speed} km/h</i>` : ""}</span></span><span class="cod-go" aria-hidden="true">${ICON_GO}</span></a>
        <div class="cod-acts"><label class="cod-pill cod-rem"><input type="checkbox" id="cod-notif" class="cod-sr"${on ? " checked" : ""} aria-label="${T("Me rappeler chaque jour dans l'appli")}">${ICON_BELL}<span>${T("Me le rappeler")}</span><i class="cod-sw" aria-hidden="true"></i></label>
          <button type="button" class="cod-pill" data-cod-past aria-expanded="false">${ICON_CLOCK}<span>${T("Jours précédents")}</span>${ICON_CHEV}</button></div>
      </div></div>
      <div class="cod-past" hidden><ul>${past.map((c, i) => `<li><span>${T(i === 0 ? "Hier" : "Il y a " + (i + 1) + " jours")}</span><a href="#/voiture/${encodeURIComponent(c.id)}">${C.esc(nameOf(c))}</a></li>`).join("")}</ul></div>`;
    if (on) remind(car, today);
    syncHeart();
  }
  /** cœur du bandeau (pilote connecté) : même « j'aime » que sur la fiche de la voiture */
  function syncHeart() {
    const b = document.querySelector("[data-cod-like]"); if (!b || !window.MASocial) return;
    const s = window.MASocial.carStats("cat", b.dataset.codLike), on = !!s.liked, h = b.firstElementChild;
    b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); if (h) h.textContent = on ? "♥" : "♡";
  }
  function remind(car, today) {
    try { if (localStorage.getItem("ma_cod_seen") === today) return; localStorage.setItem("ma_cod_seen", today); } catch (_) { return; }
    C.toast("Voiture du jour : " + nameOf(car), "ok");
  }
  // ------------------------------------------------------------------ administration : forcer une fiche pour un jour donné
  async function adminMount(ctx) {
    C = C || ctx; const anchor = document.getElementById("feat-plan"); if (!anchor) return;
    if (forced === null) await loadForced();
    let box = document.getElementById("cod-admin");
    if (!box) { box = document.createElement("div"); box.id = "cod-admin"; anchor.insertAdjacentElement("afterend", box); }
    const esc = C.esc, label = (c) => [String(c.model || "").toLowerCase().startsWith(String(c.brand || "").toLowerCase() + " ") ? "" : c.brand, c.model].filter(Boolean).join(" ");
    const rows = Array.from({ length: 7 }, (_, i) => { const k = keyOfNum(dayNum(G.dayKey()) + i), f = forced[k] && C.carsById.get(forced[k]), auto = pickFor(k);
      return `<div class="feat-row"><div class="feat-wk"><b>${i === 0 ? "Aujourd'hui" : i === 1 ? "Demain" : k}</b><small>${esc(k)} · auto : ${esc(auto ? nameOf(auto) : "—")}</small></div>
        <input type="text" list="cod-cars" data-cod-day="${esc(k)}" placeholder="Automatique" value="${f ? esc(label(f)) : ""}" autocomplete="off" aria-label="Voiture du jour ${esc(k)}"><button type="button" class="cta-btn btn-ghost compact-btn" data-cod-save="${esc(k)}">Enregistrer</button></div>`; }).join("");
    box.innerHTML = `<div class="admin-sec-head"><h3 class="admin-h3 nomargin">Voiture du jour</h3></div><p class="admin-note">Tirage automatique (jamais deux fois la même voiture à moins de 60 jours). Choisis une fiche pour forcer un jour précis ; laisse vide pour revenir au tirage.</p>
      <datalist id="cod-cars">${(C.cars || []).map((c) => `<option value="${esc(label(c))}"></option>`).join("")}</datalist>${rows}`;
  }
  async function saveDay(k) {
    const input = document.querySelector(`[data-cod-day="${k}"]`); if (!input) return;
    const v = input.value.trim().toLowerCase(), car = v ? (C.cars || []).find((c) => [c.brand, c.model].filter(Boolean).join(" ").toLowerCase() === v) : null;
    if (v && !car) { C.toast("Choisis une voiture dans la liste proposée.", "err"); return; }
    const days = Object.assign({}, forced || {}); if (car) days[k] = car.id; else delete days[k];
    const keep = Object.keys(days).sort().slice(-60), out = {}; keep.forEach((x) => { out[x] = days[x]; });
    try { await C.db.collection("site_settings").doc("carOfDay").set({ days: out }); forced = out; C.toast(car ? "Voiture du jour enregistrée." : "Retour au tirage automatique.", "ok"); paint(); }
    catch (e) { C.toast("Enregistrement impossible : " + e.message, "err"); }
  }
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    ctx.Router.register("home", { enter: () => setTimeout(paint, 200) });
    setTimeout(paint, 1200);
    document.addEventListener("change", (e) => { if (e.target.id === "cod-notif") { try { localStorage.setItem(KEY, e.target.checked ? "1" : "0"); } catch (_) { /* ignoré */ } if (e.target.checked) C.toast("Rappel activé.", "ok"); } });
    document.addEventListener("click", (e) => { const s = e.target.closest("[data-cod-save]"); if (s) saveDay(s.dataset.codSave); });
    document.addEventListener("click", (e) => { const b = e.target.closest("[data-cod-past]"); if (!b) return; const p = document.querySelector("#cod-home .cod-past"); if (!p) return; const open = p.hidden; p.hidden = !open; b.setAttribute("aria-expanded", open ? "true" : "false"); });
    document.addEventListener("click", (e) => { const b = e.target.closest("[data-cod-like]"); if (b && window.MASocial) { e.preventDefault(); window.MASocial.like("cat", b.dataset.codLike, null); } });
    document.addEventListener("ma:social", syncHeart);
    try { if (window.MASocial) window.MASocial.loadStats().then(syncHeart, () => {}); } catch (_) { /* ignoré */ }
  });
  window.MACarOfDay = { adminMount, pickFor, today: () => pickFor(G.dayKey()) };
})();
