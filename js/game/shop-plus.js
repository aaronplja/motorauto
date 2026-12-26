/**
 * MOTORAUTO — boutique : carte du jour offerte (une COMMUNE gratuite par jour) et packs thématiques temporaires
 * (Le Mans, Rallye, JDM, Muscle cars, Supercars, Youngtimers). Les packs s'ouvrent avec le même écran d'ouverture que les autres.
 * Le serveur vérifie tout (date, coût, voitures du thème) ; ce fichier n'affiche que ce que le serveur acceptera.
 */
(function () {
  "use strict";
  const G = window.MAGameCore;
  if (!G || !G.THEME_PACKS) return;
  let C = null, busy = false;
  const M = () => window.MACards, T = (s) => (window.MAI18n && window.MAI18n.t ? window.MAI18n.t(s) : s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function themeCars(id) { const cars = (M() && M().pool && M().pool()) || []; return cars.filter((c) => G.themeMatch(id, c) && M().rarityOf(c) !== "mythic"); }
  /** la carte offerte aujourd'hui : on la retrouve dans l'historique (entrée « gift » datée d'aujourd'hui) */
  function todayGiftId(doc) {
    const today = G.dayKey(), h = doc.hist || {}; let best = "", bt = 0;
    Object.keys(h).forEach((id) => (h[id].e || []).forEach((x) => { if (x && x[1] === "gift" && x[0] > bt && G.dayKey(x[0]) === today) { bt = x[0]; best = id; } }));
    return best;
  }
  const giftSig = (doc) => { const done = doc.dcDay === G.dayKey(); return (done ? "d:" + todayGiftId(doc) : "r") + (busy ? ":b" : ""); };
  /** carte du jour offerte : avant de la récupérer on voit une carte face cachée, ensuite la carte elle-même (jamais seulement un nom) */
  function giftHtml(doc) {
    const done = doc.dcDay === G.dayKey(), id = done ? todayGiftId(doc) : "", car = id && M() && M().cardObj ? M().cardObj(id) : null, sig = giftSig(doc);
    if (done && car) {
      const name = esc(car.brand + " " + String(car.model).replace(/\s*\(.*$/, ""));
      return `<div class="cg-gift cg-daycard done" data-daydone="${esc(id)}" data-sig="${sig}"><span class="cg-gcard">${M().cardHtml(car, { owned: true, count: 1, cls: "tcg-mini" })}</span><span class="cg-gtx"><small class="cg-gk">${T("Ta carte du jour")}</small><b>${name}</b><small>${T("Reviens demain pour une nouvelle carte")}</small></span></div>`;
    }
    if (done) return `<div class="cg-gift cg-daycard done" data-daydone="" data-sig="${sig}"><span class="cg-gcard cg-gback" aria-hidden="true"><i>✓</i></span><span class="cg-gtx"><small class="cg-gk">${T("Carte du jour offerte")}</small><b>${T("Carte offerte récupérée")}</b><small>${T("reviens demain")}</small></span></div>`;
    return `<button type="button" class="cg-gift cg-daycard ready" data-daycard data-sig="${sig}" ${busy ? "disabled" : ""} aria-label="${T("Carte du jour offerte")}"><span class="cg-gcard cg-gback" aria-hidden="true"><i>?</i></span><span class="cg-gtx"><small class="cg-gk">${T("Carte du jour offerte")}</small><b>${T("Découvre ta carte")}</b><small>${T("1 carte commune gratuite · touche pour la révéler")}</small></span></button>`;
  }
  function packsHtml(doc) {
    const now = Date.now(), act = G.themePacksNow(now), soon = Object.keys(G.THEME_PACKS).filter((id) => !G.themePackActive(id, now)).map((id) => ({ t: G.THEME_PACKS[id], d: G.themePackNext(id, now) })).filter((x) => x.d > 0).sort((a, b) => a.d - b.d).slice(0, 3);
    const tile = (t) => {
      const list = themeCars(t.id), have = list.filter((c) => M().countOf(c.id) > 0).length, ok = doc.dust >= t.cost && list.length >= 6 && !busy, miss = Math.max(0, t.cost - doc.dust);
      return `<button type="button" class="cg-pack ${ok ? "ready" : "off"}" data-pack="shop" data-shop="${t.id}" ${ok ? "" : "disabled"} aria-label="${esc(T("Pack") + " " + T(t.name))} : ${t.cost} ${T("cristaux")}">
        <span class="cg-art" style="${t.style}">${window.MAPackArt && (window.MAPackArt.addTheme(t), true) ? window.MAPackArt.face(t.id) : `<span class="pkart-plate"><small>MOTORAUTO</small><b>${t.icon} ${esc(T(t.name))}</b><em>${t.min === "epic" ? T("épique ou mieux") : T("3 cartes")}</em></span>`}</span>
        <span class="cg-pm"><b>${esc(T("Pack") + " " + T(t.name))}</b><span class="cg-price${doc.dust < t.cost ? " lack" : ""}"><b>${t.cost}</b> ${window.MA.dustIcon(14)}</span></span>
        <span class="cg-have"><small>${have} / ${list.length} ${T("cartes du thème")}</small></span>${!ok && miss ? `<small class="cg-note">${T("il manque")} ${miss}</small>` : ""}</button>`;
    };
    const sum = act.length ? act.length + " " + T(act.length > 1 ? "en cours" : "en cours") + (soon.length ? " · " + soon.length + " " + T("à venir") : "") : T("aucun en ce moment");
    return `${window.MAAcc.o("themed", T("Packs thématiques"), esc(sum), false, "cg-block", T("Packs thématiques"), 'id="shop-themed"')}
      ${act.length ? `<div class="cg-packgrid">${act.map(tile).join("")}</div>` : `<p class="tcg-hint">${T("Aucun pack thématique en ce moment.")}</p>`}
      ${soon.length ? `<p class="tcg-hint">${soon.map((x) => `${x.t.icon} ${esc(T(x.t.name))} — ${T("dans")} ${x.d} ${T(x.d > 1 ? "jours" : "jour")}`).join(" · ")}</p>` : ""}${window.MAAcc.c}`;
  }
  function inject() {
    const root = document.getElementById("cards-root"), doc = M() && M().mine && M().mine();
    if (!root || !doc || !C || !C.user) return;
    const free = root.querySelector(".cg-free");
    if (free) {
      const cur = free.querySelector("[data-daycard],[data-daydone]");
      if (!cur) free.insertAdjacentHTML("beforeend", giftHtml(doc));
      else if (cur.dataset.sig !== giftSig(doc)) cur.outerHTML = giftHtml(doc);
      const anchor = root.querySelector('details[data-acc="packs"]');   // menu « Packs par pays » (clé stable, le libellé est traduit)
      if (anchor && !root.querySelector("#shop-themed")) anchor.insertAdjacentHTML("beforebegin", packsHtml(doc));
    }
  }
  /** fenêtre au centre de l'écran (jamais en plein écran) : la carte obtenue, offerte ou achetée */
  function reveal(r, bought) {
    const c = r.card || {}, car = M().cardObj(c.id); if (!car) return false;
    const old = document.querySelector(".dc-pop"); if (old) old.remove();
    const back = document.activeElement, o = document.createElement("div"); o.className = "dc-pop";
    o.innerHTML = `<div class="dc-win" role="dialog" aria-modal="true" aria-labelledby="dc-t"><button type="button" class="dc-x" data-x aria-label="${T("Fermer")}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg></button>
      <h2 id="dc-t">${T(bought ? "Carte du jour achetée !" : "Ta carte du jour")}</h2><div class="dc-card">${M().cardHtml(car, { owned: true, count: 1, lv: 1 })}</div>
      <p class="dc-n">${esc(car.brand + " " + String(car.model).replace(/\s*\(.*$/, ""))}</p>
      <p class="dc-s">${bought || c.fresh ? T("Nouvelle dans ta collection !") : T("Déjà possédée : +") + (Number(c.dust) || 0) + " " + T("cristaux")}</p>
      <button type="button" class="cta-btn fill-btn" data-x>${T("Super")}</button></div>`;
    document.body.appendChild(o);
    const close = () => { o.remove(); document.removeEventListener("keydown", k, true); if (back && back.isConnected && back.focus) back.focus(); };
    const k = (e) => {
      if (e.key === "Escape") { e.stopPropagation(); close(); }
      else if (e.key === "Tab") { const f = o.querySelectorAll("button[data-x]"), n = document.activeElement === f[0] ? 1 : 0; e.preventDefault(); f[n].focus(); }
    };
    document.addEventListener("keydown", k, true);
    o.addEventListener("click", (e) => { e.stopPropagation(); if (e.target === o || e.target.closest("[data-x]")) close(); });   // toucher la carte n'ouvre rien d'autre derrière
    o.querySelector(".cta-btn[data-x]").focus({ preventScroll: true });
    return true;
  }
  window.MADayCard = { bought: (id) => reveal({ card: { id } }, true) };
  async function claim() {
    if (busy || !C.requireLogin()) return;
    busy = true;
    try { const r = await window.MAGameAPI.call("claimDayCard"); M().applyDoc(r.doc); reveal(r); }
    catch (e) { C.toast(e.message || "Impossible de récupérer la carte.", "err"); }
    finally { busy = false; inject(); }
  }
  document.addEventListener("click", (e) => { if (e.target.closest && e.target.closest("[data-daycard]")) { e.preventDefault(); claim(); } });
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    let q = 0; new MutationObserver(() => { if (q) return; q = requestAnimationFrame(() => { q = 0; inject(); }); }).observe(document.body, { childList: true, subtree: true });
    document.addEventListener("ma:cards", () => { const t = document.getElementById("shop-themed"); if (t) t.remove(); inject(); });
    inject();
  });
})();
