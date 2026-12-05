/**
 * MOTORAUTO — catalogue : l'entrée (#/catalogue) propose trois tuiles, Véhicules, Moteurs et Magazines ;
 * liste des moteurs (#/catalogue/moteurs) et des magazines d'époque (#/catalogue/magazines).
 *
 * Pour ajouter un magazine : ajouter une ligne à MAGAZINES ci-dessous (voir le format) ; la couverture est une URL https:// ou un fichier img/….
 */
(function () {
  "use strict";
  let C = null;
  const $ = (id) => document.getElementById(id);
  /** { id, title, issue: "n° 12", date: "1987-03", cover: "img/mag/…jpg", url: lien de lecture (facultatif), note: texte court (facultatif) } */
  const MAGAZINES = [];
  const ICO = {
    car: '<svg viewBox="0 0 48 48" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 29l3-9a4 4 0 0 1 3.8-2.7h20.4A4 4 0 0 1 38 20l3 9v6h-5v-3H12v3H7z"/><circle cx="14" cy="27" r="1.5"/><circle cx="34" cy="27" r="1.5"/></svg>',
    eng: '<svg viewBox="0 0 48 48" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 14h14l3 4h5v6h3v8h-3v4H17l-4-5H9V22h5z"/><path d="M20 14v-4h8v4M19 25h10"/></svg>',
    mag: '<svg viewBox="0 0 48 48" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="10" y="6" width="26" height="36" rx="3"/><path d="M36 14h4v24a4 4 0 0 1-4 4M16 14h14M16 21h14M16 28h8"/></svg>'
  };
  function hub() {
    const root = $("cathub-root"); if (!root) return;
    const nEng = window.MA && C.cars ? window.MA.buildEngineIndex(C.cars).size : 0;
    const HA = window.MAEmoji && window.MAEmoji.hubArt;
    /** tuile illustrée (dessin dans js/game/hub-art.js, couleurs du thème) ; sans dessin : l'ancienne icône */
    const tile = (href, ico, t, s, key) => HA && HA[key] ? `<a class="hub-tile hub-art-tile hub-art-s" href="${href}">${HA[key]()}<span class="hub-txt"><b>${t}</b><small>${s}</small></span></a>` : `<a class="hub-tile" href="${href}"><i class="hub-ico hub-ico-svg" aria-hidden="true">${ico}</i><b>${t}</b><small>${s}</small></a>`;
    root.innerHTML = `<div class="hub-grid">
      ${tile("#/catalogue/vehicules", ICO.car, "Véhicules", (C.cars.length ? C.cars.length + " fiches" : "Toutes les fiches") + ", filtres, comparateur", "vehicules")}
      ${tile("#/catalogue/moteurs", ICO.eng, "Moteurs", (nEng ? nEng + " moteurs" : "Tous les moteurs") + " et les voitures qui les partagent", "moteurs")}
      ${tile("#/catalogue/magazines", ICO.mag, "Magazines", MAGAZINES.length ? MAGAZINES.length + " numéros d'époque" : "La presse d'époque, bientôt", "magazines")}
    </div>`;
  }
  // ---- moteurs
  const best = (it) => it.variants.slice().sort((a, b) => b.power - a.power)[0];
  const TAGS = [[/\bV ?(\d{1,2})\b/i, (m) => "V" + m[1]], [/\bW ?(12|16)\b/i, (m) => "W" + m[1]], [/boxer|flat[- ]?(\d)/i, () => "Boxer"], [/bi-?turbo|twin-?turbo/i, () => "Bi-turbo"], [/turbo/i, () => "Turbo"], [/compresseur|supercharg/i, () => "Compresseur"], [/diesel|tdi|hdi|dci|cdi/i, () => "Diesel"], [/hybrid|hybride/i, () => "Hybride"], [/électrique|electric|\bev\b|kwh/i, () => "Électrique"], [/rotatif|wankel/i, () => "Rotatif"]];
  const tagsOf = (it) => { const s = [it.label, it.code].concat(it.variants.map((v) => v.name)).join(" "), out = []; TAGS.forEach(([re, f]) => { const m = s.match(re); if (m) { const t = f(m); if (out.indexOf(t) < 0) out.push(t); } }); return out; };
  const dispOf = (it) => { const m = String(it.label).match(/(\d)[.,](\d)\s*(?:l\b|L\b|litres?|\s|$)/); return m ? m[1] + "," + m[2] + " L" : ""; };
  let enginesAll = null, enginesFor = null;
  function engineList() {
    if (!enginesAll || enginesFor !== C.cars) {
      enginesFor = C.cars;
      enginesAll = Array.from(window.MA.buildEngineIndex(C.cars).values()).map((it) => { const ids = new Set(it.cars.map((x) => x.car.id)), b = best(it) || {}; return { it, n: ids.size, p: b.power || 0, tags: tagsOf(it), disp: dispOf(it), hay: C.normalize([it.label, it.code, it.variants.map((v) => v.name).join(" "), tagsOf(it).join(" ")].join(" ")) }; });
      enginesAll.sort((a, b) => b.n - a.n || b.p - a.p || a.it.label.localeCompare(b.it.label, "fr"));
    }
    return enginesAll;
  }
  function engines() {
    const root = $("engines-root"); if (!root) return;
    const q = C.normalize(($("engines-q") || {}).value || "").trim(), words = q.split(/\s+/).filter(Boolean), esc = C.esc;
    const all = engineList(), list = all.filter((e) => words.every((w) => e.hay.indexOf(w) >= 0));
    const sub = $("engines-sub"); if (sub) sub.textContent = list.length + (q ? " moteur" + (list.length > 1 ? "s" : "") + " trouvé" + (list.length > 1 ? "s" : "") : " moteurs dans le catalogue") + ", avec les voitures qui les partagent.";
    root.innerHTML = list.length ? `<div class="eng-grid">${list.slice(0, 120).map((e) => `<a class="eng-card" href="#/moteur/${encodeURIComponent(e.it.key)}"><b>${esc(e.it.label)}</b><small>${e.p ? e.p + " ch" : "—"}${e.disp ? " · " + esc(e.disp) : ""}${e.it.code ? " · " + esc(e.it.code) : ""}</small><span class="eng-tags">${e.tags.map((t) => `<i>${esc(t)}</i>`).join("")}</span><em>${e.n} voiture${e.n > 1 ? "s" : ""}</em></a>`).join("")}</div>${list.length > 120 ? `<p class="lap-meta">Seuls les 120 premiers sont affichés : précise ta recherche.</p>` : ""}` : `<div class="empty-note">Aucun moteur ne correspond.</div>`;
  }
  // ---- magazines
  function magazines() {
    const root = $("magazines-root"); if (!root) return;
    const esc = C.esc;
    root.innerHTML = MAGAZINES.length ? `<div class="mag-grid">${MAGAZINES.map((m) => { const img = C.safeUrl(m.cover || ""); const inner = `${img ? `<img src="${esc(img)}" alt="" loading="lazy" data-fallback="car">` : `<span class="mag-ph" aria-hidden="true">${ICO.mag}</span>`}<b>${esc(m.title)}</b><small>${esc([m.issue, m.date].filter(Boolean).join(" · "))}</small>${m.note ? `<em>${esc(m.note)}</em>` : ""}`; const u = m.url && C.safeUrl(m.url); return u ? `<a class="mag-card" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${inner}</a>` : `<div class="mag-card">${inner}</div>`; }).join("")}</div>` : `<div class="empty-note"><b>Les magazines arrivent.</b><br>On y retrouvera des numéros d'époque : essais, comparatifs et publicités d'origine.</div>`;
  }
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    const after = (fn) => (p) => { ctx.catReady.then(fn).catch(fn); };
    ctx.Router.register("cathub", { enter: after(hub) });
    ctx.Router.register("engines", { enter: after(() => { const q = $("engines-q"); if (q) q.value = ""; engines(); }) });
    ctx.Router.register("magazines", { enter: magazines });
    document.addEventListener("input", (e) => { if (e.target.id === "engines-q") engines(); });
  });
})();
