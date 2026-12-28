/**
 * MOTORAUTO — bannière du profil : choisir l'une de ses voitures (celles ajoutées dans « Mes voitures »).
 * Ouverte depuis le menu du profil et depuis Réglages › Ma voiture ; la photo choisie est enregistrée tout de suite et s'affiche en bannière sur le profil public. Aucune règle Firestore à changer.
 */
(function () {
  "use strict";
  let C = null, loadedFor = "", list = [];
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  async function load() {
    if (!C || !C.user) return [];
    if (loadedFor === C.user.uid) return list;
    try {
      const s = await C.db.collection("community_cars").where("uid", "==", C.user.uid).get();
      list = s.docs.map((d) => Object.assign({ id: d.id }, d.data()));
      loadedFor = C.user.uid;
    } catch (_) { list = []; }
    return list;
  }
  // ---------------------------------------------------------------- feuille « Modifier ma bannière » (menu de la roue crantée)
  let layer = null, busy = false;
  const photos = () => { const out = []; list.forEach((c) => (c.photos || []).forEach((u) => { const x = C.safeUrl(u); if (x) out.push(x); })); return out.slice(0, 24); };
  function shut() { if (!layer || busy) return; layer.remove(); layer = null; document.body.style.overflow = ""; }
  function fill() {
    if (!layer) return;
    const cur = C.safeUrl((C.profile || {}).carPhoto) || "", ph = photos(), pv = layer.querySelector(".bn-prev");
    pv.style.backgroundImage = cur ? `url("${cur.replace(/["\\]/g, encodeURIComponent)}")` : "";
    layer.querySelector(".bn-list").innerHTML = ph.length ? `<h3>${T("Mes voitures")}</h3><div class="bn-cars">${ph.map((u) => `<button type="button" class="${u === cur ? "on" : ""}" data-bn-url="${esc(u)}" aria-label="${T("Choisir cette photo")}"><img src="${esc(u)}" alt="" loading="lazy" decoding="async"></button>`).join("")}</div>` : "";
    layer.querySelector("[data-bn-del]").hidden = !cur;
  }
  async function save(v) {
    if (busy || !layer) return; busy = true;
    const pv = layer.querySelector(".bn-prev"); pv.classList.add("busy");
    try {
      await window.MAApp.setBanner(v);
      C.toast(T(v ? "Bannière mise à jour." : "Bannière retirée."), "ok");
      if (window.MAApp.refreshPublic) window.MAApp.refreshPublic();
    } catch (e) { C.toast(T("Bannière non enregistrée") + " : " + (e.code === "storage/unauthorized" ? T("envoi refusé.") : e.message), "err"); }
    busy = false; if (layer) { layer.querySelector(".bn-prev").classList.remove("busy"); fill(); }
  }
  async function openBanner() {
    if (layer || !C || !C.user) return;
    layer = document.createElement("div"); layer.className = "pe-layer pm-layer"; layer.setAttribute("role", "dialog"); layer.setAttribute("aria-modal", "true"); layer.setAttribute("aria-label", T("Modifier ma bannière"));
    layer.innerHTML = `<div class="pe-sheet me-sheet pm-sheet"><span class="pm-grip" aria-hidden="true"></span><div class="pe-head"><h2>${T("Modifier ma bannière")}</h2><button type="button" class="pe-x" data-bn-close aria-label="${T("Fermer")}">×</button></div>
      <div class="bn-body"><div class="bn-prev"></div><div class="bn-list"></div>
      <div class="bn-acts"><button type="button" class="cta-btn fill-btn" data-bn-pick>${T("Choisir une photo")}</button><button type="button" class="cta-btn btn-ghost" data-bn-del hidden>${T("Retirer la bannière")}</button></div>
      <input type="file" accept="image/*" hidden></div></div>`;
    layer.addEventListener("click", (e) => {
      const u = e.target.closest("[data-bn-url]"); if (u) return save(u.dataset.bnUrl);
      if (e.target.closest("[data-bn-pick]")) return layer.querySelector("input").click();
      if (e.target.closest("[data-bn-del]")) return save("");
      if (e.target === layer || e.target.closest("[data-bn-close]")) shut();
    });
    layer.querySelector("input").addEventListener("change", (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) save(f); });
    document.body.appendChild(layer); document.body.style.overflow = "hidden"; fill();
    layer.querySelector("[data-bn-pick]").focus({ preventScroll: true });
    await load(); fill();
  }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") shut(); });
  window.addEventListener("hashchange", shut);
  document.addEventListener("click", (e) => { if (e.target.closest && e.target.closest("#pub-banner-btn")) openBanner(); });
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    window.MA.openBanner = openBanner;
    document.addEventListener("ma:cars-changed", () => { loadedFor = ""; });
  });
})();
