/**
 * MOTORAUTO — filtres du site : une seule apparence et un seul comportement partout (catalogue, cartes, marché, échanges, frise, favoris).
 *   const f = MAFilters.mount(hote, reglages)  → { paint(), close() }
 * La page garde ses valeurs : reglages.get() les donne, reglages.set(cle, valeur) les change. Ce fichier ne fait que les montrer.
 *   reglages = { search: { id, ph, label }, quick: "cle", groups: [{ key, label, type: "chips" | "logos" | "select" | "range" | "toggle", opts, … }],
 *                sort: { key, opts }, views: { key, opts: [[valeur, libellé, icone]] }, count: () => n, noun: [singulier, pluriel], def: { cle: valeur par défaut } }
 */
(function () {
  "use strict";
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const I = {
    lens: '<circle cx="11" cy="11" r="7"/><path d="M20.500 20.500 16 16"/>', set: '<path d="M4 7h9M18 7h2M4 17h2M11 17h9"/><circle cx="15.500" cy="7" r="2.500"/><circle cx="8.500" cy="17" r="2.500"/>',
    sort: '<path d="M7 4v16M3.500 16.500 7 20l3.500-3.500M17 20V4M13.500 7.500 17 4l3.500 3.500"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="1.500"/><rect x="13" y="4" width="7" height="7" rx="1.500"/><rect x="4" y="13" width="7" height="7" rx="1.500"/><rect x="13" y="13" width="7" height="7" rx="1.500"/>',
    list: '<rect x="4" y="4" width="16" height="7" rx="2"/><rect x="4" y="13.500" width="16" height="7" rx="2"/>', dense: '<path d="M4 4h4v4H4zM10 4h4v4h-4zM16 4h4v4h-4zM4 10h4v4H4zM10 10h4v4h-4zM16 10h4v4h-4zM4 16h4v4H4zM10 16h4v4h-4zM16 16h4v4h-4z"/>',
    book: '<path d="M12 6.500C10 5 7 4.500 4 5v13c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V5c-3-.5-6 0-8 1.500zM12 6.500v13"/>'
  };
  const ico = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k]}</svg>`;
  let pop = null, back = null;

  function mount(host, cfg) {
    const optsOf = (g) => (typeof g.opts === "function" ? g.opts() : g.opts) || [], groups = () => cfg.groups.filter((g) => !g.show || g.show());
    const defOf = (k) => (cfg.def && k in cfg.def ? cfg.def[k] : "all"), empty = (k, v) => v == null || v === "" || v === defOf(k);
    const labelOf = (g, v) => { const o = optsOf(g).find((x) => String(x[0]) === String(v)); return o ? o[1] : v; };
    /** filtres en cours, un par puce : [clé, texte] */
    function active() {
      const s = cfg.get(), out = [];
      groups().forEach((g) => {
        if (g.silent) return;
        if (g.type === "range") { const [a, b] = g.keys, u = g.unit ? " " + g.unit : "", l = T(g.short || g.label); const lo = a && !empty(a, s[a]), hi = b && !empty(b, s[b]);
          if (lo || hi) out.push([g.keys.filter(Boolean).join(","), lo && hi ? `${l} ${s[a]} – ${s[b]}${u}` : lo ? `${l} ≥ ${s[a]}${u}` : `${l} ≤ ${s[b]}${u}`]);
        } else if (!empty(g.key, s[g.key])) out.push([g.key, g.type === "toggle" ? T(g.label) : g.tag ? `${T(g.tag)} ${T(labelOf(g, s[g.key]))}` : T(labelOf(g, s[g.key]))]);
      });
      return out;
    }
    const chip = (g, o, cur) => { const on = String(cur) === String(o[0]); return `<button type="button" class="fx-chip${on ? " on" : ""}${o[2] ? " dot" : ""}" data-fx-k="${esc(g.key)}" data-fx-v="${esc(o[0])}" aria-pressed="${on}"${o[2] ? ` style="--dot:${esc(o[2])}"` : ""}>${esc(T(o[1]))}</button>`; };
    const countText = () => { const n = cfg.count(), t = n.toLocaleString("fr-FR") + " " + T(cfg.noun[n > 1 ? 1 : 0]); return t; };

    host.classList.add("fx");
    const s0 = cfg.get(), q = cfg.quick && cfg.groups.find((g) => g.key === cfg.quick);
    host.innerHTML = `<div class="fx-bar">
        ${cfg.search ? `<label class="fx-search">${ico("lens")}<input type="search" id="${cfg.search.id}" placeholder="${esc(T(cfg.search.ph))}" aria-label="${esc(T(cfg.search.label || cfg.search.ph))}" value="${esc(s0[cfg.search.key || "query"] || "")}" autocomplete="off" spellcheck="false" enterkeyhint="search"></label>` : ""}
        ${cfg.groups.some((g) => g.key !== cfg.quick) ? `<button type="button" class="fx-btn" data-fx-open aria-haspopup="dialog">${ico("set")}<span>${T("Filtres")}</span><i class="fx-n" hidden></i></button>` : ""}
        ${cfg.sort ? `<label class="fx-btn fx-sort">${ico("sort")}<span class="fx-sl"></span><select aria-label="${T("Trier par")}" data-fx-sort>${cfg.sort.opts.map(([v, l]) => `<option value="${esc(v)}">${esc(T(l))}</option>`).join("")}</select></label>` : ""}
</div>
      ${q ? `<div class="fx-quick" role="group" aria-label="${esc(T(q.label))}"></div>` : ""}<div class="fx-on" hidden></div>${(cfg.count && !cfg.quiet) || cfg.views ? `<div class="fx-foot"><p class="fx-count" aria-live="polite"></p>${cfg.views ? `<div class="fx-view" role="group" aria-label="${T("Affichage")}">${cfg.views.opts.map(([v, l, i]) => `<button type="button" data-fx-view="${esc(v)}" aria-label="${esc(T(l))}" title="${esc(T(l))}" aria-pressed="false">${ico(i)}</button>`).join("")}</div>` : ""}</div>` : ""}`;
    const $ = (sel) => host.querySelector(sel);
    let sigQ = "", sigA = "";
    function paint() {
      const s = cfg.get(), on = active();
      const n = $(".fx-n"); if (n) { n.hidden = !on.length; n.textContent = on.length; n.parentNode.classList.toggle("has", on.length > 0); }
      const so = $("[data-fx-sort]"); if (so) { so.value = s[cfg.sort.key || "sort"]; $(".fx-sl").textContent = so.selectedOptions[0] ? so.selectedOptions[0].textContent : ""; }
      if (cfg.views) host.querySelectorAll("[data-fx-view]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.fxView === s[cfg.views.key || "view"])));
      const i = $("input[type=search]"); if (i && document.activeElement !== i) i.value = s[cfg.search.key || "query"] || "";
      if (q) { const h = optsOf(q).map((o) => chip(q, o, s[q.key])).join(""), b = $(".fx-quick"); if (h !== sigQ) { const left = b.scrollLeft; b.innerHTML = sigQ = h; b.scrollLeft = left; const c = b.querySelector(".on"); if (c && (c.offsetLeft < b.scrollLeft || c.offsetLeft + c.offsetWidth > b.scrollLeft + b.clientWidth)) b.scrollLeft = c.offsetLeft - 24; } }
      const shown = on.filter((a) => !q || a[0] !== q.key), h = shown.map((a) => `<button type="button" class="fx-tag" data-fx-off="${esc(a[0])}" aria-label="${esc(T("Retirer le filtre") + " " + a[1])}">${esc(a[1])}${ico("x")}</button>`).join("") + (shown.length > 1 ? `<button type="button" class="fx-clear" data-fx-reset>${T("Tout effacer")}</button>` : "");
      if (h !== sigA) { const b = $(".fx-on"); b.innerHTML = sigA = h; b.hidden = !h; }
      if (cfg.count) { const c = $(".fx-count"), t = countText(); if (c && c.textContent !== t) c.textContent = t; if (pop && pop._fx === api) { const g = pop.querySelector("[data-fx-done]"); g.textContent = `${T("Voir")} ${t}`; } }
      if (pop && pop._fx === api) paintPop();
    }
    const put = (k, v) => { cfg.set(k, v); paint(); };
    const clear = (ks) => { ks.split(",").forEach((k) => cfg.set(k, defOf(k), true)); if (cfg.apply) cfg.apply(); paint(); };
    const reset = () => { const ks = []; groups().forEach((g) => (g.keys || [g.key]).forEach((k) => k && ks.push(k))); clear(ks.join(",")); };

    // ---- la fenêtre « Filtres », au centre
    function section(g) {
      const s = cfg.get(), t = `<h3>${esc(T(g.label))}</h3>`;
      if (g.type === "range") return `<section>${t}<div class="fx-range">${g.keys.map((k, i) => (k ? `<label><span>${T(g.ends ? g.ends[i] : i ? "Au plus" : "Au moins")}</span><input type="number" inputmode="decimal" data-fx-num="${k}" value="${empty(k, s[k]) ? "" : esc(s[k])}" placeholder="${esc((g.ph || [])[i] || "")}" min="${g.min || 0}" max="${g.max || 9999}" step="${g.step || 1}">${g.unit ? `<em>${esc(T(g.unit))}</em>` : ""}</label>` : "")).join("")}</div></section>`;
      if (g.type === "toggle") return `<section class="fx-tg"><label><span>${esc(T(g.label))}${g.note ? `<small>${esc(T(g.note))}</small>` : ""}</span><input type="checkbox" role="switch" data-fx-chk="${esc(g.key)}" ${empty(g.key, s[g.key]) ? "" : "checked"}><i aria-hidden="true"></i></label></section>`;
      if (g.type === "select") return `<section>${t}<label class="fx-sel"><select data-fx-pick="${esc(g.key)}" aria-label="${esc(T(g.label))}">${optsOf(g).map(([v, l]) => `<option value="${esc(v)}">${esc(T(l))}</option>`).join("")}</select></label></section>`;
      if (g.type === "logos") return `<section>${t}<div class="fx-logos">${optsOf(g).map(([v, l]) => { const on = String(s[g.key]) === String(v); return `<button type="button" class="fx-logo${on ? " on" : ""}" data-fx-k="${esc(g.key)}" data-fx-v="${esc(v)}" data-brand="${esc(v)}" aria-pressed="${on}"><i class="${v === defOf(g.key) ? "fx-all" : "brand-dot"}" aria-hidden="true">${v === defOf(g.key) ? ico("grid") : esc(String(l).replace(/[^A-Za-zÀ-ÿ0-9]/g, "").slice(0, 2).toUpperCase())}</i><span>${esc(v === defOf(g.key) ? T(l) : l)}</span></button>`; }).join("")}</div></section>`;
      return `<section>${t}<div class="fx-chips">${optsOf(g).map((o) => chip(g, o, s[g.key])).join("")}</div></section>`;
    }
    function paintPop() {
      const s = cfg.get();
      pop.querySelectorAll("[data-fx-k]").forEach((b) => { const on = String(s[b.dataset.fxK]) === b.dataset.fxV; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
      pop.querySelectorAll("[data-fx-pick]").forEach((b) => { b.value = s[b.dataset.fxPick]; });
      pop.querySelectorAll("[data-fx-num]").forEach((b) => { if (document.activeElement !== b) b.value = empty(b.dataset.fxNum, s[b.dataset.fxNum]) ? "" : s[b.dataset.fxNum]; });
      pop.querySelectorAll("[data-fx-chk]").forEach((b) => { b.checked = !empty(b.dataset.fxChk, s[b.dataset.fxChk]); });
      pop.querySelector("[data-fx-reset]").disabled = !active().length;
    }
    function open() {
      close(); back = document.activeElement;
      pop = document.createElement("div"); pop.className = "dc-pop fx-pop"; pop._fx = api;
      pop.innerHTML = `<div class="fx-win" role="dialog" aria-modal="true" aria-label="${T("Filtres")}"><header><h2>${T("Filtres")}</h2><button type="button" class="dc-x" data-fx-close aria-label="${T("Fermer")}">${ico("x")}</button></header>
        <div class="fx-body">${groups().map(section).join("")}</div><footer><button type="button" class="cta-btn btn-ghost" data-fx-reset>${T("Réinitialiser")}</button><button type="button" class="cta-btn fill-btn" data-fx-done>${T("Voir")}</button></footer></div>`;
      document.body.appendChild(pop); document.documentElement.classList.add("fx-lock");
      pop.addEventListener("click", (e) => {
        if (e.target === pop || e.target.closest("[data-fx-close], [data-fx-done]")) { close(); return; }
        if (e.target.closest("[data-fx-reset]")) { reset(); return; }
        const b = e.target.closest("[data-fx-k]"); if (b) put(b.dataset.fxK, String(cfg.get()[b.dataset.fxK]) === b.dataset.fxV ? defOf(b.dataset.fxK) : b.dataset.fxV);
      });
      pop.addEventListener("change", (e) => { const d = e.target.dataset; if (d.fxPick) put(d.fxPick, e.target.value); else if (d.fxChk) put(d.fxChk, e.target.checked ? true : defOf(d.fxChk)); });
      let t = 0; pop.addEventListener("input", (e) => { const k = e.target.dataset.fxNum; if (!k) return; clearTimeout(t); t = setTimeout(() => { const n = parseFloat(String(e.target.value).replace(",", ".")); put(k, Number.isFinite(n) ? n : defOf(k)); }, 180); });
      paint(); pop.querySelector("[data-fx-close]").focus({ preventScroll: true });
    }
    host.addEventListener("click", (e) => {
      const t = e.target; if (t.closest("[data-fx-open]")) { open(); return; }
      if (t.closest("[data-fx-reset]")) { reset(); return; }
      const o = t.closest("[data-fx-off]"); if (o) { clear(o.dataset.fxOff); return; }
      const v = t.closest("[data-fx-view]"); if (v) { put(cfg.views.key || "view", v.dataset.fxView); return; }
      const k = t.closest("[data-fx-k]"); if (k) put(k.dataset.fxK, k.dataset.fxV);
    });
    host.addEventListener("change", (e) => { if (e.target.matches("[data-fx-sort]")) put(cfg.sort.key || "sort", e.target.value); });
    let ts = 0; host.addEventListener("input", (e) => { if (!cfg.search || e.target.id !== cfg.search.id) return; clearTimeout(ts); const v = e.target.value; ts = setTimeout(() => put(cfg.search.key || "query", v), 140); });
    const api = { paint, open }; paint(); return api;
  }
  function close() { if (!pop) return; pop.remove(); pop = null; document.documentElement.classList.remove("fx-lock"); if (back && back.isConnected) back.focus({ preventScroll: true }); back = null; }
  document.addEventListener("keydown", (e) => {
    if (!pop) return;
    if (e.key === "Escape") { e.stopPropagation(); e.preventDefault(); close(); return; }
    if (e.key !== "Tab") return;
    const l = Array.from(pop.querySelectorAll("button:not([disabled]), input, select")).filter((x) => x.offsetParent), a = l[0], z = l[l.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  }, true);
  window.addEventListener("hashchange", close);
  window.MAFilters = { mount, close, ico };
})();
