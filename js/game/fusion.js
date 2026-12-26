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
  let fz = { doc: null, r: "", ids: [], busy: false, open: "", tab: "" };
  function fzDups(doc, r) {
    const sp = spareMap(doc);
    return Object.keys(sp).filter((id) => rarOf(id) === r).map((id) => ({ id, spare: sp[id] })).sort((a, b) => b.spare - a.spare || (a.id < b.id ? -1 : 1));
  }
  const FZ_STEPS = [["common", "rare"], ["rare", "epic"], ["epic", "legendary"]];
  function fzRender() {
    const root = rootOf("fusion"); if (!root) return;
    if (!C.user) { root.innerHTML = loginNote(T("fusionner tes doublons")); return; }
    if (!fz.doc) { root.innerHTML = `<div class="tcg-skeleton" aria-busy="true"><i></i><i></i><i></i></div>`; return; }
    const RAR = MC().RAR;
    root.innerHTML = `<div class="fz2"><p class="fz2-intro">${T("Seuls tes doublons apparaissent ici. Choisis")} <b>${G.FUSE_COUNT}</b> ${T("cartes d'un même échelon, ou lance la fusion au hasard : tu obtiens une carte de l'échelon au-dessus.")}</p>` +
      (() => { if (!fz.tab) fz.tab = FZ_ORDER.find((r) => fzDups(fz.doc, r).reduce((t, d) => t + d.spare, 0) >= G.FUSE_COUNT) || FZ_ORDER[0];
        return `<div class="x-seg fz2-tabs" role="tablist" aria-label="${T("Échelon")}">${FZ_ORDER.map((r) => { const n = fzDups(fz.doc, r).reduce((t, d) => t + d.spare, 0); return `<button type="button" role="tab" class="${fz.tab === r ? "on" : ""}" aria-selected="${fz.tab === r}" data-fz-tab="${r}">${RAR[r].label}${n ? `<i>${n}</i>` : ""}</button>`; }).join("")}</div>`; })() +
      FZ_ORDER.filter((r) => r === fz.tab).map((r) => {
        const dups = fzDups(fz.doc, r), total = dups.reduce((t, d) => t + d.spare, 0), mine = fz.r === r ? fz.ids : [];
        const next = G.FUSE_NEXT[r], can = total >= G.FUSE_COUNT, picked = mine.length;
        return `<section class="fz2-step${can ? " ready" : ""}" data-r="${r}">
          <div class="fz2-head"><span class="fz2-from">${RAR[r].label}</span><span class="fz2-arrow" aria-hidden="true">→</span><span class="fz2-to">${RAR[next].label}</span><small class="fz2-count">${picked ? picked + " / " + G.FUSE_COUNT + " choisies" : total + " " + T(total > 1 ? "doublons" : "doublon")}</small></div>
          ${dups.length ? `<div class="fz-grid">${dups.map((d) => { const n = mine.filter((x) => x === d.id).length; return `<button type="button" class="fz-pick${n ? " on" : ""}" data-fz-pick="${C.esc(d.id)}" data-r="${r}" aria-pressed="${n ? "true" : "false"}" aria-label="${C.esc(label(d.id))}">${mini(d.id)}<span class="fz-x">×${d.spare}</span>${n ? `<span class="fz-sel">${n}</span>` : ""}</button>`; }).join("")}</div>` : `<p class="fz2-none">${T("Aucun doublon dans cet échelon.")}</p>`}
          <div class="fz2-act">${picked === G.FUSE_COUNT ? `<button type="button" class="cta-btn fill-btn" data-fz-go="${r}" ${fz.busy ? "disabled" : ""}>${T("Fusionner la sélection")}</button>` : `<button type="button" class="cta-btn fill-btn" data-fz-go="${r}" ${can && !fz.busy && !picked ? "" : "disabled"}>${T("Fusion aléatoire")}</button>`}${picked ? `<button type="button" class="cta-btn btn-ghost" data-fz-reset>${T("Vider la sélection")}</button>` : ""}${!can ? `<small class="fz2-need">${T("Il en faut")} ${G.FUSE_COUNT}</small>` : ""}</div></section>`;
      }).join("") + `<p class="fz2-note">${T("Tu gardes toujours un exemplaire de chaque carte. Les échelons Apex et Héritage ne se fusionnent pas : ils se gagnent en packs et en albums.")}</p></div>`;
  }
  function fzOverlay(res, usedIds) {
    return new Promise((resolve) => {
      const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const ov = document.createElement("div"); ov.className = "fz-overlay"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", T("Résultat de la fusion"));
      const RAR = MC().RAR, r = rarOf(res.got);
      ov.innerHTML = `<div class="fz-stage"><div class="fz-ring">${usedIds.map((id, i) => `<span class="fz-fly" style="--a:${i * 72}deg">${mini(id)}</span>`).join("")}</div><i class="fz-flash"></i>
        <div class="fz-result rar-${r}" hidden>${mini(res.got, "big")}<h3>${res.isNew ? T("Nouvelle carte !") : T("Un doublon de plus…")}</h3><p>${C.esc(label(res.got))} · ${RAR[r].label}</p><button type="button" class="cta-btn fill-btn" data-fz-close>${T("Continuer")}</button></div></div>`;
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
      b = t.closest("[data-fz-open]"); if (b) { fz.open = fz.open === b.dataset.fzOpen ? "" : b.dataset.fzOpen; fzRender(); return; }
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
