/**
 * MOTORAUTO — « Magazine des marques » :
 *   • #/catalogue/marques   une couverture par marque du catalogue, avec les filtres du site ;
 *   • #/marque/<famille>    le numéro d'une marque : histoire, palmarès, records, coups durs, problèmes connus et modèles.
 * Les textes sont dans js/marques/mag-1.js et mag-2.js (chargés à la demande) ; les chiffres sont calculés d'après le catalogue ;
 * fondateur, année, siège et emblème viennent des données du quiz (js/game-core.js), complétées par les textes. Une rubrique sans contenu ne s'affiche pas.
 */
(function () {
  "use strict";
  let C = null;
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  const $ = (id) => document.getElementById(id);
  const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");
  const slug = (group) => encodeURIComponent(norm(group));
  const nf = (n) => Number(n).toLocaleString("fr-FR");
  const fyear = (c) => (c.yearRange ? c.yearRange[0] : 0);
  const SHOW = 24;
  const art = (k) => { const A = window.MAEmoji && window.MAEmoji.hubArt; return A && A[k] ? A[k]() : ""; };
  const mags = () => (window.MALazy ? window.MALazy.load("marques") : Promise.resolve());
  const mag = (key) => (window.MA.brandMag || {})[key] || {};

  // ------------------------------------------------------------ données d'une marque
  let all = null, allFor = null;
  /** toutes les marques du catalogue : voitures, nom courant, repères et image de couverture */
  function brands() {
    if (all && allFor === C.cars) return all;
    const by = new Map(); (C.cars || []).forEach((c) => { const k = norm(c.group || c.brand); if (!by.has(k)) by.set(k, []); by.get(k).push(c); });
    allFor = C.cars;
    all = Array.from(by, ([key, cars]) => {
      const cnt = {}; cars.forEach((c) => { cnt[c.brand] = (cnt[c.brand] || 0) + 1; });
      const name = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0] || cars[0].group, G = window.MAGameCore, f = (G && G.brandFacts && (G.brandFacts(name) || G.brandFacts(cars[0].group))) || {}, i = mag(key).i || [];
      const pow = cars.filter((c) => c.stats && c.stats.power > 0).sort((x, y) => y.stats.power - x.stats.power);
      return { key, name, group: cars[0].group, cars, pow, founder: i[0] || f.founder || "", year: Number(i[1]) || f.year || 0, city: i[2] || f.city || "", country: i[3] || f.country || "", emblem: f.emblem || "", cover: pow.find((c) => C.safeUrl(c.image || "")) || cars[0] };
    }).sort((a, b) => a.name.localeCompare(b.name, "fr"));
    return all;
  }
  const label = (c) => String(c.model || "").replace(/\s*\(.*$/, "");
  const logo = (b, cls) => `<span class="${cls}" data-brand="${C.esc(b.name)}"><i class="brand-dot" aria-hidden="true">${C.esc(String(b.name).replace(/[^A-Za-zÀ-ÿ0-9]/g, "").slice(0, 2).toUpperCase())}</i></span>`;
  const img = (c) => `<img src="${C.esc(C.safeUrl(c && c.image) || "")}" alt="" loading="lazy" decoding="async" data-fallback="car">`;

  // ------------------------------------------------------------ le kiosque
  const st = { q: "", country: "all", sort: "n", max: SHOW }; let fx = null, found = 0;
  function rows() {
    const w = C.normalize(st.q).trim().split(/\s+/).filter(Boolean), by = { n: (a, b) => b.cars.length - a.cars.length, az: () => 0, old: (a, b) => (a.year || 9999) - (b.year || 9999) }[st.sort];
    return brands().filter((b) => (st.country === "all" || b.country === st.country) && w.every((x) => C.normalize([b.name, b.country, b.city, b.founder].join(" ")).indexOf(x) >= 0)).sort((a, b) => by(a, b) || a.name.localeCompare(b.name, "fr"));
  }
  function kiosk() {
    const root = $("brands-root"); if (!root) return; const l = brands(), cn = {}; l.forEach((b) => { if (b.country) cn[b.country] = (cn[b.country] || 0) + 1; });
    root.innerHTML = `<div class="bq bm"><section class="bq-w pj-hero"><div class="bq-wt"><small>${T("Marques du catalogue")}</small><b>${nf(l.length)}</b><p>${T("Histoire, palmarès, records, coups durs et problèmes connus : un numéro par marque.")}</p><div class="bq-wa"><button type="button" data-bm-rnd>${T("Au hasard")}</button></div></div>${art("magazines")}</section><section class="bq-s"><div id="bm-fx"></div><div id="bm-list"></div></section></div>`;
    fx = window.MAFilters.mount($("bm-fx"), {
      search: { id: "brands-q", key: "q", ph: "Une marque, un pays, un fondateur…", label: "Rechercher une marque" }, quick: "country", noun: ["marque", "marques"], count: () => found, def: { sort: "n" }, get: () => st,
      set: (k, v, quiet) => { st[k] = v; st.max = SHOW; if (!quiet) list(); }, apply: () => list(),
      groups: [{ key: "country", label: "Pays", opts: [["all", "Tous"]].concat(Object.keys(cn).sort((a, b) => cn[b] - cn[a] || a.localeCompare(b, "fr")).map((c) => [c, c])) }], sort: { key: "sort", opts: [["n", "Les plus fournies"], ["az", "Nom (A-Z)"], ["old", "Les plus anciennes"]] }
    });
    list();
  }
  function list() {
    const box = $("bm-list"); if (!box) return; const l = rows(), esc = C.esc; found = l.length;
    box.innerHTML = l.length ? `<div class="bm-g">${l.slice(0, st.max).map((b) => `<a class="bm-c" href="#/marque/${encodeURIComponent(b.key)}">${img(b.cover)}<span class="bm-top"><b${b.name.length > 9 ? ` class="long"` : ""}>${esc(b.name)}</b><small>${esc([b.year || "", T(b.country)].filter(Boolean).join(" · "))}</small></span><span class="bm-bot">${logo(b, "bm-lg")}<em>${mag(b.key).t ? esc(mag(b.key).t) : ""}</em><small>${b.cars.length} ${T(b.cars.length > 1 ? "modèles" : "modèle")}</small></span></a>`).join("")}</div>${l.length > st.max ? `<button type="button" class="cta-btn btn-ghost en-more" data-bm-more>${T("Voir plus")}</button>` : ""}` : `<div class="empty-note">${T("Aucune marque ne correspond.")}</div>`;
    if (fx) fx.paint();
  }

  // ------------------------------------------------------------ le numéro d'une marque
  const when = (l) => `<ol class="bm-tl">${l.map((x) => `<li><b>${C.esc(x[0])}</b><p>${C.esc(x[1])}</p></li>`).join("")}</ol>`;
  const notes = (l) => `<dl class="bm-nt">${l.map((x) => `<div><dt>${C.esc(x[0])}</dt><dd>${C.esc(x[1])}</dd></div>`).join("")}</dl>`;
  const head = (t, sub) => `<header class="bq-h"><h2>${T(t)}</h2></header>${sub ? `<p class="bm-sub">${T(sub)}</p>` : ""}`;
  function render(params) {
    const root = $("brand-root"); if (!root) return; const key = norm(decodeURIComponent(params.key || "")), b = brands().find((x) => x.key === key);
    if (!b) { root.innerHTML = `<div class="empty-note">${T("Cette marque n'existe pas dans le catalogue.")} <a href="#/catalogue/marques">${T("Toutes les marques")}</a></div>`; return; }
    const esc = C.esc, m = mag(key), l = brands(), at = l.indexOf(b), next = l[(at + 1) % l.length], prev = l[(at - 1 + l.length) % l.length];
    const fast = b.cars.filter((c) => c.stats && c.stats.speed > 0).sort((x, y) => y.stats.speed - x.stats.speed)[0], zero = b.cars.filter((c) => c.stats && c.stats.zero > 0).sort((x, y) => x.stats.zero - y.stats.zero)[0], top = b.pow[0];
    const old = b.cars.filter((c) => fyear(c) > 0).sort((x, y) => fyear(x) - fyear(y))[0], fam = window.MAGameCore && window.MAGameCore.familyOf ? window.MAGameCore.familyOf(b.name) : b.group;
    document.title = b.name + " : histoire, palmarès et modèles | MOTORAUTO";
    const id = [["Fondateur", b.founder], ["Création", b.year], ["Siège", b.city], ["Pays", T(b.country)], ["Emblème", b.emblem ? b.emblem.charAt(0).toUpperCase() + b.emblem.slice(1) : ""]].filter((x) => x[1]);
    const rec = (t, v, c) => (c ? `<a class="bm-rc" href="#/voiture/${encodeURIComponent(c.id)}">${img(c)}<span><small>${T(t)}</small><b data-no-i18n>${esc(v)}</b><em>${esc(label(c))}</em></span></a>` : "");
    const cat = rec("La plus puissante", top ? nf(top.stats.power) + " ch" : "", top) + rec("La plus rapide", fast ? nf(fast.stats.speed) + " km/h" : "", fast) + rec("Le meilleur 0 à 100", zero ? String(zero.stats.zero).replace(".", ",") + " s" : "", zero) + rec("La plus ancienne", old ? String(fyear(old)) : "", old);
    root.innerHTML = `<div class="bm">
      <section class="bm-h">${img(b.cover)}<div class="bm-hb">${logo(b, "bm-lg big")}<h1>${esc(b.name)}</h1>${m.t ? `<p>${esc(m.t)}</p>` : ""}<div class="bm-a"><button type="button" class="cta-btn fill-btn" data-bm-follow="${esc(fam)}" aria-pressed="false">${T("Suivre")}</button><button type="button" class="cta-btn btn-ghost" data-bm-share>${T("Partager")}</button></div></div></section>
      ${id.length ? `<dl class="en-k bm-id">${id.map((x) => `<div><dt>${T(x[0])}</dt><dd>${esc(x[1])}</dd></div>`).join("")}</dl>` : ""}
      ${window.MA.panels("marque", [
        ["histoire", "Histoire", m.h ? head("Histoire") + `<div class="bm-tx">${m.h.map((p) => `<p>${esc(p)}</p>`).join("")}</div>` : ""],
        ["palmares", "Palmarès", m.p ? head("Palmarès") + when(m.p) : ""],
        ["records", "Records", head("Records") + (m.r ? notes(m.r) : "") + (cat ? `<h3 class="bm-h3">${T("Dans le catalogue")}</h3><div class="bm-rcs">${cat}</div>` : "")],
        ["pertes", "Coups durs", m.d ? head("Coups durs", "Drames, faillites, échecs et abandons.") + when(m.d) : ""],
        ["problemes", "Problèmes connus", m.k ? head("Problèmes connus", "Des points à vérifier avant un achat, pas une fatalité : tout dépend de l'entretien.") + notes(m.k) : ""],
        ["modeles", "Modèles", head("Modèles") + `<div class="en-g" id="bm-cars">${cars(b, SHOW)}</div>${b.cars.length > SHOW ? `<button type="button" class="cta-btn btn-ghost en-more" data-bm-all>${T("Voir les")} ${b.cars.length} ${T("modèles")}</button>` : ""}`]
      ])}
      <p class="bm-note">${T("Une erreur, un oubli ?")} <a href="#/contact">${T("Écris-nous")}</a></p>
      <nav class="bm-nx" aria-label="${T("Autres marques")}"><a href="#/marque/${encodeURIComponent(prev.key)}"><small>${T("Marque précédente")}</small><b>${esc(prev.name)}</b></a><a href="#/marque/${encodeURIComponent(next.key)}"><small>${T("Marque suivante")}</small><b>${esc(next.name)}</b></a></nav></div>`;
    root.querySelector("[data-bm-share]").onclick = async () => { const url = location.origin + location.pathname + "#/marque/" + encodeURIComponent(b.key); if (navigator.share) { try { await navigator.share({ title: b.name + " | MOTORAUTO", url }); } catch (_) { /* fenêtre fermée */ } return; } try { await navigator.clipboard.writeText(url); C.toast("Lien copié.", "ok"); } catch (_) { C.toast(url); } };
    const f = root.querySelector("[data-bm-follow]"), paint = () => { const on = !!(window.MAFollow && window.MAFollow.has("brand", fam)); f.textContent = T(on ? "Suivie" : "Suivre"); f.setAttribute("aria-pressed", String(on)); f.classList.toggle("fill-btn", !on); f.classList.toggle("btn-ghost", on); };
    if (window.MAFollow) { window.MAFollow.load().then(paint).catch(() => {}); f.onclick = async () => { f.disabled = true; try { const on = await window.MAFollow.toggle("brand", fam); C.toast(on ? T("Tu suis la marque") + " " + b.name : T("Abonnement retiré"), "ok"); } finally { f.disabled = false; paint(); } }; } else f.remove();
    const more = root.querySelector("[data-bm-all]"); if (more) more.onclick = () => { $("bm-cars").innerHTML = cars(b, 1e4); more.remove(); };
    if (window.MAIcons) window.MAIcons.apply(root);
  }
  /** les modèles, du plus récent au plus ancien, avec les mêmes tuiles que les moteurs */
  function cars(b, n) {
    const esc = C.esc;
    return b.cars.slice().sort((x, y) => fyear(y) - fyear(x) || String(x.model).localeCompare(String(y.model))).slice(0, n).map((c) => `<a class="en-c" href="#/voiture/${encodeURIComponent(c.id)}"><span class="en-p">${img(c)}${c.stats && c.stats.power ? `<em>${nf(c.stats.power)} ch</em>` : ""}</span><span class="en-t"><b>${esc(label(c))}</b><small>${esc(c.years || "")}</small></span></a>`).join("");
  }
  window.MABrandPage = { render, slug };
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    const ready = (fn) => (p) => { const go = () => { all = null; fn(p); }; Promise.all([ctx.catReady.catch(() => {}), mags()]).then(go, go); };
    ctx.Router.register("brand", { enter: (p) => { const r = $("brand-root"); if (r && r.dataset.k !== p.key) { r.dataset.k = p.key; r.innerHTML = '<div class="skel-wrap" aria-busy="true"><i class="skel" style="height:320px"></i><i class="skel" style="height:64px"></i></div>'; } ready(render)(p); } });
    ctx.Router.register("brands", { enter: ready(() => { if ($("bm-list") && $("bm-list").children.length) list(); else kiosk(); }) });
    document.addEventListener("click", (e) => { const t = e.target.closest ? e.target.closest("[data-bm-more], [data-bm-rnd]") : null; if (!t) return; if (t.hasAttribute("data-bm-more")) { st.max += SHOW; list(); } else { const l = brands(); location.hash = "#/marque/" + encodeURIComponent(l[Math.floor(Math.random() * l.length)].key); } });
  });
})();
