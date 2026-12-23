/**
 * MOTORAUTO — « Voiture du jour » : une fiche mise en avant dans la première bulle de l'accueil, la même pour tout le monde.
 * Tirage automatique (jamais la même voiture à moins de 60 jours d'écart), avec possibilité pour l'admin de forcer une fiche
 * (site_settings/carOfDay → { days: { "AAAA-MM-JJ": "id-de-la-voiture" } }). Rappel facultatif, par pilote, dans l'appli.
 */
(function () {
  "use strict";
  const G = window.MAGameCore;
  let C = null, forced = null, perms = [], pool = null;
  const GAP = 60, CYCLE = 90, DAY = 86400000, KEY = "ma_cod_notif";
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
    const n = dayNum(key);
    // d'abord une fiche avec photo : chacune a son jour fixe dans un cycle de 90 jours (donc jamais deux fois en moins de 60 jours),
    // et ajouter une photo en cours de journée ne change presque jamais la voiture affichée
    if (!pool) pool = (C.cars || []).filter((c) => c.image || (c.images && c.images.length)).map((c) => [c, G.hashStr("cod-" + c.id) % CYCLE]);
    const cyc = Math.floor(n / CYCLE), best = pool.filter((x) => x[1] === n % CYCLE).map((x) => [x[0], G.hashStr(x[0].id + ":" + cyc)]).sort((a, b) => b[1] - a[1])[0];
    if (best) return best[0];
    const ids = (C.cars || []).map((c) => c.id).sort(); if (!ids.length) return null;
    const L = ids.length;
    return C.carsById.get(permOf(ids, Math.floor(n / L))[n % L]) || null;
  }
  async function loadForced() {
    try { const s = await C.db.collection("site_settings").doc("carOfDay").get(); forced = s.exists && s.data().days ? s.data().days : {}; } catch (_) { forced = {}; }
  }
  const nameOf = (c) => { const b = String(c.brand || ""), m = String(c.model || ""); return [b && m.toLowerCase().startsWith(b.toLowerCase() + " ") ? "" : b, m].filter(Boolean).join(" ").replace(/\s*\(.*$/, ""); };
  let readyP = null;
  /** catalogue complet (avec les photos ajoutées en ligne) et fiches forcées chargés */
  const ready = () => readyP || (readyP = Promise.all([Promise.resolve(C && C.catReady).catch(() => null), forced === null ? loadForced() : null]).then(() => { pool = null; }));
  /** rappel facultatif : un message par jour. L'affichage est la première bulle de l'accueil (js/home-stories.js) */
  async function paint() {
    if (!C || !C.cars || !C.cars.length) return;
    await ready(); const today = G.dayKey(), car = pickFor(today); if (!car) return;
    let on = false; try { on = localStorage.getItem(KEY) === "1"; } catch (_) { /* ignoré */ }
    if (on) remind(car, today);
  }
  const past = (n) => Array.from({ length: n }, (_, i) => pickFor(keyOfNum(dayNum(G.dayKey()) - i - 1))).filter(Boolean);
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
    document.addEventListener("click", (e) => { const b = e.target.closest("[data-cod-like]"); if (b && window.MASocial) { e.preventDefault(); window.MASocial.like("cat", b.dataset.codLike, null); } });
    document.addEventListener("ma:social", syncHeart);
    document.addEventListener("ma:story", syncHeart);
    try { if (window.MASocial) window.MASocial.loadStats().then(syncHeart, () => {}); } catch (_) { /* ignoré */ }
  });
  window.MACarOfDay = { adminMount, pickFor, today: () => pickFor(G.dayKey()), past, ready };
})();
