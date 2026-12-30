/**
 * MOTORAUTO — moteurs : page d'un moteur (toutes les voitures qui le partagent), sélecteur « moteur existant »
 * pour l'éditeur de véhicule, et « Ajouter ce moteur à une voiture » (admin).
 */
(function () {
  "use strict";
  const MAU = window.MA;
  let C = null, index = null, indexFor = null;

  function engines() {
    if (!index || indexFor !== C.cars) { index = MAU.buildEngineIndex(C.cars); indexFor = C.cars; }
    return index;
  }
  const $ = (id) => document.getElementById(id);
  const best = (it) => it.variants.slice().sort((a, b) => b.power - a.power)[0];
  const fmtSpecs = (e) => [e.power ? e.power + " ch" : "", e.torque ? e.torque + " Nm" : "", e.speed ? e.speed + " km/h" : "", e.zeroToHundred ? "0-100 : " + e.zeroToHundred + " s" : ""].filter(Boolean).join(" · ");

  // ---------------------------------------------------------------- page d'un moteur
  function render(params) {
    const root = $("engine-root"); if (!root) return;
    const it = engines().get(params.key);
    if (!it) { root.innerHTML = `<h1 class="fv-title nf-t">Moteur introuvable</h1><div class="empty-note">Ce moteur n'existe pas dans le catalogue. <a href="#/catalogue">Retour au catalogue</a></div>`; return; }
    const esc = C.esc, ids = new Set(), cars = [];
    it.cars.forEach((x) => { if (!ids.has(x.car.id)) { ids.add(x.car.id); cars.push(x.car); } });
    const b = best(it), vs = it.variants, max = (k) => vs.reduce((m, v) => Math.max(m, Number(v[k]) || 0), 0);
    const zeros = vs.map((v) => Number(v.zeroToHundred) || 0).filter((v) => v > 0), zero = zeros.length ? Math.min(...zeros) : 0;
    const years = []; cars.forEach((c) => { (String(c.years || "").match(/\b(19|20)\d{2}\b/g) || []).forEach((y) => years.push(Number(y))); });
    const per = years.length ? Math.min(...years) + (Math.max(...years) !== Math.min(...years) ? " – " + Math.max(...years) : "") : "";
    const brands = Array.from(new Set(cars.map((c) => c.brand))).filter(Boolean);
    const trans = Array.from(new Set(vs.map((v) => v.transmission).filter((x) => x && x !== "—")));
    const lab = (it.label + " " + vs.map((v) => v.name).join(" "));
    const arch = [[/\bV ?(\d{1,2})\b/i, (m) => "V" + m[1]], [/boxer|flat[- ]?\d/i, () => "Boxer"], [/bi-?turbo|twin-?turbo/i, () => "Bi-turbo"], [/^(?!.*(bi-?turbo|twin-?turbo)).*turbo/i, () => "Turbo"], [/compresseur/i, () => "Compresseur"], [/diesel|tdi|hdi|dci|cdi/i, () => "Diesel"], [/hybrid/i, () => "Hybride"], [/électrique|electric/i, () => "Électrique"]].map(([re, fn]) => { const m = lab.match(re); return m ? fn(m) : ""; }).filter(Boolean);
    const dm = String(it.label).match(/(\d)[.,](\d)\b/);
    document.title = (it.code || it.label) + " | MOTORAUTO";
    const T = (x) => (window.MAI18n ? window.MAI18n.t(x) : x), nf = (n) => Number(n || 0).toLocaleString("fr-FR"), pmax = max("power"), rows = it.cars.slice().sort((x, y) => (Number(y.engine.power) || 0) - (Number(x.engine.power) || 0)), top = rows.map((x) => x.car).find((c) => C.safeUrl(c.image || ""));
    const Z = window.MAFicheMag, src = top ? C.safeUrl(top.image) : "", tq = max("torque"), sp = max("speed"), dec = (x) => String(x).replace(".", ",");
    const nums = [pmax ? [nf(pmax), "ch", "puissance maxi"] : null, tq ? [nf(tq), "Nm", "couple maxi"] : null, zero ? [dec(zero), "s", "0 à 100 km/h"] : null, sp ? [nf(sp), "km/h", "vitesse maxi"] : null].filter(Boolean).slice(0, 3);
    const facts = [["Voitures équipées", nf(cars.length)], ["Vitesse maxi", sp ? nf(sp) + " km/h" : ""], ["Cylindrée", dm ? dm[1] + "," + dm[2] + " L" : ""], ["Période", per], ["Transmission", trans.slice(0, 2).join(" · ")]].filter((x) => x[1]);
    const infos = Array.from(new Set(vs.map((v) => v.info).filter(Boolean))).slice(0, 3), vars = vs.slice().sort((x, y) => y.power - x.power), n = cars.length;
    const text = n > 1 ? n + " " + T("voitures partagent ce moteur") : T("Une voiture utilise ce moteur");
    root.innerHTML = `<div class="fv fv-m fv-en">
      ${Z.hero({ src, alt: top ? top.brand + " " + top.model : "", lead: `<span>${esc(brands.slice(0, 3).join(", ") + (brands.length > 3 ? "…" : "") || T("Moteur"))}</span>`, title: it.label, nums, text: text + ".", chips: [it.code].concat(arch).filter(Boolean), acts: [["star", "Favori", `data-action="toggle-fav" data-id="m:${esc(it.key)}" aria-pressed="${C.isFav("m:" + it.key)}"`], ["tune", "Modifications PRO", `data-engine-pro="${esc(it.key)}"`], ["car", "Voir les voitures", 'data-fv-go="voitures"']].concat(C.isAdmin ? [["plus", "Ajouter à une voiture", 'id="engine-add-open"']] : []), share: "data-engine-share" })}
      ${Z.facts(facts)}
      ${Z.body([
        ["declinaisons", "Déclinaisons", (vars.length > 1 ? `<ul class="en-v">${vars.map((v) => `<li><span><b>${esc(v.name)}</b><em>${v.power ? nf(v.power) + " ch" : "—"}</em></span><i class="pj-bar"><u style="width:${pmax ? Math.max(4, Math.round((Number(v.power) || 0) / pmax * 100)) : 0}%"></u></i>${fmtSpecs(Object.assign({}, v, { power: 0 })) ? `<small>${esc(fmtSpecs(Object.assign({}, v, { power: 0 })))}</small>` : ""}</li>`).join("")}</ul>` : "") + (infos.length && vars.length > 1 ? infos.map((x) => `<p class="en-i">${esc(x)}</p>`).join("") : "")],
        ["infos", "À savoir", vars.length > 1 ? "" : infos.map((x) => `<p class="en-i">${esc(x)}</p>`).join("")],
        ["voitures", "Voitures équipées", `<div class="bm-g">${rows.map((x) => C.carCard(x.car, { foot: [x.engine.power ? nf(x.engine.power) + " " + T("ch") : "", x.phase.phaseName].filter(Boolean).join(" · ") })).join("")}</div>`]
      ])}</div>`;
    C.syncStars(); root.querySelector("[data-engine-share]").onclick = () => Z.share(it.label, "/moteur/" + encodeURIComponent(it.key));
    const add = $("engine-add-open"); if (add) add.onclick = () => openAdd(it);
    const pro = root.querySelector("[data-engine-pro]"); if (pro) pro.onclick = () => { try { sessionStorage.setItem("ma_pro_engine", it.key); } catch (_) { /* ignoré */ } location.hash = "#/pro"; };
    if (window.MAIcons) window.MAIcons.apply(root);
    const l = order(it, brands[0]), at = l.findIndex((x) => x.key === it.key);
    Z.show({ key: it.key, page: "page-engine", src, words: ["Moteur précédent", "Moteur suivant", "Suivant"], near: (d) => { if (l.length < 2 || at < 0) return null; const x = l[(at + d + l.length) % l.length], c = photo(x); return { path: "/moteur/" + encodeURIComponent(x.key), src: c ? C.safeUrl(c.image) : "", title: x.label }; } });
  }
  const power = (it) => it.variants.reduce((m, v) => Math.max(m, Number(v.power) || 0), 0);
  const photo = (it) => it.cars.slice().sort((x, y) => (Number(y.engine.power) || 0) - (Number(x.engine.power) || 0)).map((x) => x.car).find((c) => C.safeUrl(c.image || ""));
  /** moteurs à parcourir : l'ordre de la page Moteurs quand on en vient (les plus partagés d'abord), sinon ceux de la même marque, du plus puissant au moins puissant */
  let tour = [], tourBy = "";
  function order(it, brand) {
    const by = window.MAFicheMag.from() === "engines" ? "*" : brand; if (tourBy === by && tour.some((x) => x.key === it.key)) return tour;
    const all = Array.from(engines().values()), n = (x) => new Set(x.cars.map((c) => c.car.id)).size; tourBy = by;
    if (by !== "*") { tour = all.filter((x) => x.cars.some((c) => c.car.brand === brand)).sort((a, b) => power(b) - power(a) || a.label.localeCompare(b.label, "fr")); if (tour.length > 1) return tour; tourBy = "*"; }
    const w = new Map(all.map((x) => [x, [n(x), power(x)]])); tour = all.sort((a, b) => w.get(b)[0] - w.get(a)[0] || w.get(b)[1] - w.get(a)[1] || a.label.localeCompare(b.label, "fr")); return tour;
  }

  // ---------------------------------------------------------------- sélecteur de moteur (éditeur de véhicule)
  let pickCb = null;
  function pick(cb) {
    pickCb = cb; $("engine-picker-q").value = ""; drawPicker(); C.openModal($("engine-picker-modal"));
    setTimeout(() => $("engine-picker-q").focus(), 80);
  }
  function drawPicker() {
    const q = $("engine-picker-q").value, list = $("engine-picker-list"), esc = C.esc;
    const all = Array.from(engines().values()).filter((it) => !q.trim() || C.normalize([it.label, it.code, it.variants.map((v) => v.name).join(" ")].join(" ")).includes(C.normalize(q)));
    list.innerHTML = all.slice(0, 40).map((it) => `
      <button type="button" class="engine-pick" data-key="${esc(it.key)}">
        <b>${esc(it.label)}</b><small>${esc(fmtSpecs(best(it)))} · ${new Set(it.cars.map((x) => x.car.id)).size} voiture(s)</small>
      </button>`).join("") || `<div class="empty-note">Aucun moteur ne correspond.</div>`;
  }
  document.addEventListener("input", (e) => { if (e.target.id === "engine-picker-q") drawPicker(); if (e.target.id === "engine-add-q") drawAddCars(); });
  document.addEventListener("click", (e) => {
    const p = e.target.closest && e.target.closest(".engine-pick");
    if (p && pickCb) {
      const it = engines().get(p.dataset.key), v = it && best(it);
      if (v) pickCb(v); C.closeModal($("engine-picker-modal")); pickCb = null;
    }
    const c = e.target.closest && e.target.closest(".engine-add-car");
    if (c) chooseCar(c.dataset.id);
  });

  // ---------------------------------------------------------------- admin : ajouter ce moteur à une voiture
  let addIt = null, addCarId = null;
  function openAdd(it) {
    addIt = it; addCarId = null;
    $("engine-add-sub").textContent = it.label; $("engine-add-q").value = ""; $("engine-add-error").textContent = "";
    $("engine-add-phase-box").hidden = true; $("engine-add-confirm").disabled = true;
    drawAddCars(); C.openModal($("engine-add-modal"));
  }
  function drawAddCars() {
    const q = $("engine-add-q").value, list = $("engine-add-list"), esc = C.esc;
    const cars = C.cars.filter((c) => !q.trim() || C.normalize(c.brand + " " + c.model).includes(C.normalize(q))).slice(0, 30);
    list.innerHTML = cars.map((c) => `<button type="button" class="engine-pick engine-add-car${c.id === addCarId ? " on" : ""}" data-id="${esc(c.id)}"><b>${esc(c.brand)} ${esc(c.model)}</b><small>${esc(c.years)}</small></button>`).join("");
  }
  function chooseCar(id) {
    const car = C.carsById.get(id); if (!car) return;
    addCarId = id;
    $("engine-add-phase").innerHTML = car.phases.map((p, i) => `<option value="${i}">${C.esc(p.phaseName)}</option>`).join("");
    $("engine-add-phase-box").hidden = false; $("engine-add-confirm").disabled = false; drawAddCars();
  }
  function rawOf(car) {
    return { id: car.id, brand: car.brand, model: car.model, years: car.years, category: car.category, image: car.image, images: car.images, description: car.description,
      history: car.history || "", anecdotes: car.anecdotes || [], archives: car.archives || [], related: car.related || [], phases: car.phases, records: car.records, userRecords: car.userRecords || [] };
  }
  async function confirmAdd() {
    const err = $("engine-add-error"); err.textContent = "";
    try { await C.needDetails(); } catch (e) { $("engine-add-error") && ($("engine-add-error").textContent = "Erreur : " + e.message); return; }
    const car = C.carsById.get(addCarId); if (!car || !addIt) return;
    const idx = Number($("engine-add-phase").value) || 0, v = best(addIt);
    if (car.phases[idx].engines.some((e) => MAU.engineKey(e) === addIt.key && e.name === v.name)) { err.textContent = "Cette voiture a déjà ce moteur dans cette phase."; return; }
    const raw = JSON.parse(JSON.stringify(rawOf(car)));
    raw.phases[idx].engines.push({ name: v.name, power: v.power, torque: v.torque, speed: v.speed, zeroToHundred: v.zeroToHundred, transmission: v.transmission, code: v.code || "", info: v.info || "" });
    try {
      await C.db.collection("motorauto_catalog").doc(car.id).set(raw);
      C.closeModal($("engine-add-modal")); C.toast("Moteur ajouté à " + car.brand + " " + car.model + ".", "ok");
      await window.MAApp.reloadCatalog([car.id]); index = null; render({ key: addIt.key });
    } catch (e) { err.textContent = "Erreur : " + e.message; }
  }
  document.addEventListener("click", (e) => { if (e.target.id === "engine-add-confirm") confirmAdd(); });
  document.addEventListener("click", (e) => {
    const m = { "close-engine-picker-modal": "engine-picker-modal", "close-engine-add-modal": "engine-add-modal" }[e.target.id];
    if (m) C.closeModal($(m));
  });

  window.MAEngines = { pick, render, openAdd, find: (key) => engines().get(key) };
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    ctx.Router.register("engine", { enter: (p) => { ctx.catReady.then(() => render(p)).catch(() => render(p)); } });
  });
})();
