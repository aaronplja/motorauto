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
    if (!it) { root.innerHTML = `<div class="empty-note">Ce moteur n'existe pas dans le catalogue. <a href="#/catalogue">Retour au catalogue</a></div>`; return; }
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
    const facts = [[pmax ? nf(pmax) + " ch" : "", "Puissance maxi"], [max("torque") ? nf(max("torque")) + " Nm" : "", "Couple maxi"], [max("speed") ? nf(max("speed")) + " km/h" : "", "Vitesse maxi"], [zero ? String(zero).replace(".", ",") + " s" : "", "0 à 100 km/h"], [dm ? dm[1] + "," + dm[2] + " L" : "", "Cylindrée"], [per, "Période"], [trans.slice(0, 2).join(" · "), "Transmission"]].filter((x) => x[0]);
    const infos = Array.from(new Set(vs.map((v) => v.info).filter(Boolean))).slice(0, 3), vars = vs.slice().sort((x, y) => y.power - x.power), n = cars.length;
    root.innerHTML = `<div class="bq en">
      <section class="en-h"><div class="en-hp">${top ? `<img src="${esc(C.safeUrl(top.image))}" alt="${esc(top.brand + " " + top.model)}" data-fallback="car">` : ""}</div><div class="en-hb"><h1>${esc(it.label)}</h1><p>${n} ${T(n > 1 ? "voitures partagent ce moteur" : "voiture utilise ce moteur")}${brands.length ? " · " + esc(brands.slice(0, 4).join(", ")) + (brands.length > 4 ? "…" : "") : ""}</p>${arch.length || it.code ? `<div class="en-tags">${[it.code].concat(arch).filter(Boolean).map((x) => `<i>${esc(x)}</i>`).join("")}</div>` : ""}
        <div class="en-a"><button type="button" class="cta-btn fill-btn" data-engine-pro="${esc(it.key)}">${T("Modifications PRO")}</button>${C.isAdmin ? `<button type="button" class="cta-btn btn-ghost" id="engine-add-open">Ajouter à une voiture</button>` : ""}</div></div></section>
      ${facts.length ? `<section class="bq-s"><header class="bq-h"><h2>${T("Chiffres clés")}</h2></header><dl class="en-k">${facts.map((x) => `<div><dt>${T(x[1])}</dt><dd>${esc(x[0])}</dd></div>`).join("")}</dl>${infos.map((x) => `<p class="en-i">${esc(x)}</p>`).join("")}</section>` : ""}
      ${vars.length > 1 ? `<section class="bq-s"><header class="bq-h"><h2>${T("Déclinaisons")}</h2><span class="bq-clock"><b>${vars.length}</b></span></header><ul class="en-v">${vars.map((v) => `<li><span><b>${esc(v.name)}</b><em>${v.power ? nf(v.power) + " ch" : "—"}</em></span><i class="pj-bar"><u style="width:${pmax ? Math.max(4, Math.round((Number(v.power) || 0) / pmax * 100)) : 0}%"></u></i>${fmtSpecs(Object.assign({}, v, { power: 0 })) ? `<small>${esc(fmtSpecs(Object.assign({}, v, { power: 0 })))}</small>` : ""}</li>`).join("")}</ul></section>` : ""}
      <section class="bq-s"><header class="bq-h"><h2>${T("Voitures équipées")}</h2><span class="bq-clock"><b>${n}</b></span></header><div class="en-g">${rows.map((x) => `<a class="en-c" href="#/voiture/${encodeURIComponent(x.car.id)}"><span class="en-p"><img src="${esc(C.safeUrl(x.car.image) || "")}" alt="" loading="lazy" decoding="async" data-fallback="car">${x.engine.power ? `<em>${nf(x.engine.power)} ch</em>` : ""}</span><span class="en-t"><b>${esc(window.MAPosts ? window.MAPosts.nameOf(x.car) : x.car.brand + " " + x.car.model)}</b><small>${esc([x.phase.phaseName, x.engine.name !== it.label ? x.engine.name : ""].filter(Boolean).join(" · "))}</small></span></a>`).join("")}</div></section></div>`;
    const add = $("engine-add-open"); if (add) add.onclick = () => openAdd(it);
    const pro = root.querySelector("[data-engine-pro]"); if (pro) pro.onclick = () => { try { sessionStorage.setItem("ma_pro_engine", it.key); } catch (_) { /* ignoré */ } location.hash = "#/pro"; };
    if (window.MAIcons) window.MAIcons.apply(root);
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
    const car = C.carsById.get(addCarId); if (!car || !addIt) return;
    const idx = Number($("engine-add-phase").value) || 0, v = best(addIt);
    if (car.phases[idx].engines.some((e) => MAU.engineKey(e) === addIt.key && e.name === v.name)) { err.textContent = "Cette voiture a déjà ce moteur dans cette phase."; return; }
    const raw = JSON.parse(JSON.stringify(rawOf(car)));
    raw.phases[idx].engines.push({ name: v.name, power: v.power, torque: v.torque, speed: v.speed, zeroToHundred: v.zeroToHundred, transmission: v.transmission, code: v.code || "", info: v.info || "" });
    try {
      await C.db.collection("motorauto_catalog").doc(car.id).set(raw);
      C.closeModal($("engine-add-modal")); C.toast("Moteur ajouté à " + car.brand + " " + car.model + ".", "ok");
      await window.MAApp.reloadCatalog(); index = null; render({ key: addIt.key });
    } catch (e) { err.textContent = "Erreur : " + e.message; }
  }
  document.addEventListener("click", (e) => { if (e.target.id === "engine-add-confirm") confirmAdd(); });
  document.addEventListener("click", (e) => {
    const m = { "close-engine-picker-modal": "engine-picker-modal", "close-engine-add-modal": "engine-add-modal" }[e.target.id];
    if (m) C.closeModal($(m));
  });

  window.MAEngines = { pick, render };
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    ctx.Router.register("engine", { enter: (p) => { ctx.catReady.then(() => render(p)).catch(() => render(p)); } });
  });
})();
