/**
 * MOTORAUTO — fusion de cartes : 5 doublons d'un échelon donnent 1 carte de l'échelon au-dessus (fuseCards, côté serveur).
 */
(function () {
  "use strict";
  const G = window.MAGameCore, MC = () => window.MACards;
  let C = null;
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  const loginNote = (what) => `<div class="empty-note">${T("Connecte-toi pour")} ${what}.<br><button type="button" class="cta-btn fill-btn mt" data-action="open-auth">${T("Me connecter")}</button></div>`;
  const rootOf = (n) => document.getElementById(n + "-root");
  const cardOf = (id) => MC().cardObj(id);
  const rarOf = (id) => { const c = cardOf(id); return c ? MC().rarityOf(c) : "common"; };
  const mini = (id, extra) => { const c = cardOf(id); return c ? MC().cardHtml(c, { cls: "tcg-mini " + (extra || "") }) : `<span class="wish-chip">${T("carte retirée")}</span>`; };
  const label = (id) => { const c = cardOf(id); return c ? String(c.model || id).replace(/\s*\(.*$/, "") : id; };
  async function ready() { try { await MC().loadRarOv(); } catch (_) { /* surcharge facultative */ } return MC().load(); }
  function spareMap(doc) {
    const out = {};
    Object.keys(doc.owned || {}).forEach((id) => { const q = doc.owned[id] || 0; if (q > 1 && !G.isSpecial(id) && cardOf(id)) out[id] = q - 1; });
    return out;
  }

  // ====================================================================== FUSION
  const FZ_ORDER = ["common", "rare", "epic"];
  let fz = { doc: null, r: "", ids: [], busy: false, tab: "" };
  function fzDups(doc, r) {
    const sp = spareMap(doc);
    return Object.keys(sp).filter((id) => rarOf(id) === r).map((id) => ({ id, spare: sp[id] })).sort((a, b) => b.spare - a.spare || (a.id < b.id ? -1 : 1));
  }
  function fzRender() {
    const root = rootOf("fusion"); if (!root) return;
    if (!C.user) { root.innerHTML = loginNote(T("fusionner tes doublons")); return; }
    if (!fz.doc) { root.innerHTML = `<div class="tcg-skeleton" aria-busy="true"><i></i><i></i><i></i></div>`; return; }
    const RAR = MC().RAR, N = G.FUSE_COUNT, A = window.MAEmoji && window.MAEmoji.hubArt, tot = (r) => fzDups(fz.doc, r).reduce((t, d) => t + d.spare, 0), chip = (r) => `<span class="tcg-rar-chip ${r}">${T(RAR[r].label)}</span>`;
    if (!fz.tab) fz.tab = FZ_ORDER.find((r) => tot(r) >= N) || FZ_ORDER[0];
    const r = fz.tab, next = G.FUSE_NEXT[r], dups = fzDups(fz.doc, r), total = tot(r), ids = fz.r === r ? fz.ids : [], full = ids.length === N, can = total >= N, all = FZ_ORDER.reduce((t, x) => t + tot(x), 0), ready = FZ_ORDER.reduce((t, x) => t + Math.floor(tot(x) / N), 0);
    root.innerHTML = `<div class="bq pj fz2"><section class="bq-w pj-hero"><div class="bq-wt"><small>${T("Tes doublons")}</small><b>${all}</b><p>${ready ? `${T("De quoi faire")} <b>${ready}</b> ${T(ready > 1 ? "fusions" : "fusion")}` : T("5 doublons de la même rareté donnent 1 carte de la rareté au-dessus.")}</p></div>${A && A.fusion ? A.fusion() : ""}</section>
      <section class="bq-s"><header class="bq-h"><h2>${T("Atelier")}</h2></header><div class="fx-quick" role="group" aria-label="${T("Rareté")}">${FZ_ORDER.map((x) => `<button type="button" class="fx-chip${x === r ? " on" : ""}" aria-pressed="${x === r}" data-fz-tab="${x}">${T(RAR[x].label)} <em>${tot(x)}</em></button>`).join("")}</div>
        <div class="fu-w"><div class="fu-top">${chip(r)}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>${chip(next)}<b>${ids.length} / ${N}</b></div>
          <div class="fu-s">${Array.from({ length: N }, (_, i) => (ids[i] ? `<button type="button" data-fz-out="${i}" aria-label="${T("Retirer")} ${C.esc(label(ids[i]))}">${mini(ids[i])}</button>` : `<i aria-hidden="true">${i + 1}</i>`)).join("")}</div>
          <div class="fu-a">${full ? `<button type="button" class="cta-btn fill-btn" data-fz-go="${r}" ${fz.busy ? "disabled" : ""}>${T("Fusionner")}</button>` : `<button type="button" class="cta-btn fill-btn" data-fz-go="${r}" ${can && !fz.busy && !ids.length ? "" : "disabled"}>${T(!can ? "Pas assez de doublons" : ids.length ? "Choisis encore des cartes" : "Fusionner au hasard")}</button>`}${ids.length ? `<button type="button" class="cta-btn btn-ghost" data-fz-reset>${T("Vider")}</button>` : ""}</div></div></section>
      <section class="bq-s"><header class="bq-h"><h2>${T("Tes doublons")} ${T(RAR[r].label)}</h2><span class="bq-clock"><b>${total}</b></span></header>
        ${dups.length ? `<div class="fz-grid">${dups.map((d) => { const n = ids.filter((x) => x === d.id).length; return `<button type="button" class="fz-pick${n ? " on" : ""}" data-fz-pick="${C.esc(d.id)}" data-r="${r}" aria-pressed="${n > 0}" aria-label="${C.esc(label(d.id))}">${mini(d.id)}<small class="mi-n" data-no-i18n>${C.esc(label(d.id))}</small><span class="fz-x">×${d.spare}</span>${n ? `<span class="fz-sel">${n}</span>` : ""}</button>`; }).join("")}</div>` : `<div class="empty-note"><b>${T("Aucun doublon ici")}</b><span>${T("Ouvre des packs : chaque carte en double arrive dans cet atelier.")}</span></div>`}
        <p class="pj-lead">${T("Tu gardes toujours un exemplaire de chaque carte. Les cartes Apex et Héritage ne se fusionnent pas : elles se gagnent en packs et en albums.")}</p></section></div>`;
  }
  function fzOverlay(res, usedIds) {
    return new Promise((resolve) => {
      const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const ov = document.createElement("div"); ov.className = "fz-overlay"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", T("Résultat de la fusion"));
      const RAR = MC().RAR, r = rarOf(res.got);
      ov.innerHTML = `<div class="fz-stage"><div class="fz-ring">${usedIds.map((id, i) => `<span class="fz-fly" style="--a:${i * 72}deg">${mini(id)}</span>`).join("")}</div><i class="fz-flash"></i>
        <div class="fz-result rar-${r}" hidden>${cardOf(res.got) ? MC().cardHtml(cardOf(res.got), { owned: true, count: 0 }) : ""}<h3>${res.isNew ? T("Nouvelle carte !") : T("Un doublon de plus…")}</h3><p>${C.esc(label(res.got))} · ${RAR[r].label}</p><button type="button" class="cta-btn fill-btn" data-fz-close>${T("Continuer")}</button></div></div>`;
      document.body.appendChild(ov);
      const show = () => { ov.classList.add("done"); const rs = ov.querySelector(".fz-result"); rs.hidden = false; const b = ov.querySelector("[data-fz-close]"); if (b) b.focus(); };
      const close = () => { document.removeEventListener("keydown", esc); ov.remove(); resolve(); };
      const esc = (e) => { if (e.key === "Escape") close(); };
      document.addEventListener("keydown", esc);
      ov.addEventListener("click", (e) => { if (e.target.closest("[data-fz-close]") || (e.target === ov && ov.classList.contains("done"))) close(); });
      if (reduce) show(); else { requestAnimationFrame(() => ov.classList.add("go")); setTimeout(show, 1300); }
    });
  }
  async function fzGo(r) {
    if (fz.busy) return;
    const used = fz.r === r && fz.ids.length === G.FUSE_COUNT ? fz.ids.slice() : null;
    fz.busy = true; fzRender();
    try {
      const res = await window.MAGameAPI.call("fuseCards", used ? { rarity: r, ids: used } : { rarity: r });
      MC().applyDoc(res.doc); fz.doc = MC().mine() || res.doc; fz.ids = []; fz.r = "";
      document.dispatchEvent(new CustomEvent("ma:cards"));
      fz.busy = false; fzRender();
      await fzOverlay(res, res.used || []);
    } catch (e) { C.toast(e.message || T("Fusion impossible."), "err"); fz.busy = false; fzRender(); }
  }
  function fzEnter() {
    if (!C.user) { fzRender(); return; }
    fz.ids = []; fz.r = ""; fzRender();
    ready().then((d) => { fz.doc = d || MC().mine(); fzRender(); }).catch((e) => { const root = rootOf("fusion"); if (root) root.innerHTML = `<div class="empty-note error">${C.esc(e.message || "")}</div>`; });
  }

  // ====================================================================== événements
  function bind() {
    document.addEventListener("click", (e) => {
      const t = e.target;
      let b = t.closest("[data-fz-pick]");
      if (b && fz.doc) {
        const r = b.dataset.r, id = b.dataset.fzPick, spare = (spareMap(fz.doc)[id] || 0);
        if (fz.r !== r) { fz.r = r; fz.ids = []; }
        const n = fz.ids.filter((x) => x === id).length;
        if (n >= spare) fz.ids = fz.ids.filter((x) => x !== id);
        else if (fz.ids.length < G.FUSE_COUNT) fz.ids.push(id);
        else C.toast(`${G.FUSE_COUNT} ${T("cartes au maximum.")}`, "err");
        fzRender(); return;
      }
      b = t.closest("[data-fz-tab]"); if (b) { fz.tab = b.dataset.fzTab; fz.ids = []; fz.r = ""; fzRender(); return; }
      b = t.closest("[data-fz-out]"); if (b) { fz.ids.splice(Number(b.dataset.fzOut), 1); fzRender(); return; }
      if (t.closest("[data-fz-reset]")) { fz.ids = []; fz.r = ""; fzRender(); return; }
      b = t.closest("[data-fz-go]"); if (b) { fzGo(b.dataset.fzGo); return; }
    });
    document.addEventListener("ma:auth", () => { fz.doc = null; if (C.Router.is("fusion")) fzEnter(); });
  }

  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = Object.create(ctx);
    // l'Atelier de cartes (page Collection) lance la fusion sans changer de page
    window.MAExchange = Object.assign(window.MAExchange || {}, { fuse: async (r, ids) => { fz.doc = MC().mine() || fz.doc; fz.r = r; fz.ids = ids.slice(0, G.FUSE_COUNT); return fzGo(r); } });
    ctx.Router.register("fusion", { enter: () => fzEnter() });
    bind();
  });
})();
