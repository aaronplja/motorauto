/**
 * MOTORAUTO — page « Dons » (#/dons) : un message et un lien PayPal.
 * Réglage partagé : config/dons { on, title, text, url, by } — lecture publique, écriture réservée à l'administrateur principal (firestore.rules).
 * Le site n'encaisse rien et ne demande aucune donnée de paiement : le bouton ouvre PayPal.
 */
(function () {
  "use strict";
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s), KEY = "ma.dons";
  const TITLE = "Soutenir MOTORAUTO", TEXT = "MOTORAUTO est un site gratuit, fait par un passionné sur son temps libre. Si tu veux aider à payer l'hébergement et à faire avancer le site, tu peux faire un don du montant de ton choix.\n\nMerci à tous ceux qui participent !";
  const HEART = '<path d="M12 20.500S3.500 15.600 3.500 9.300A4.700 4.700 0 0 1 12 6.600a4.700 4.700 0 0 1 8.500 2.700c0 6.300-8.500 11.200-8.500 11.200z"/>';
  let C = null, d = null, boss = false, edit = false, busy = false, known = false;
  const isPaypal = (u) => /^https:\/\/(www\.)?(paypal\.me|paypal\.com)\/[^\s"'<>\\]+$/i.test(String(u || "")) && String(u).length <= 300;
  const open = () => !!(d && d.on === true && isPaypal(d.url));
  try { d = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (_) { d = null; }

  async function load() {
    try { const s = await C.db.collection("config").doc("dons").get(); d = s.exists ? s.data() : null; known = true; try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (_) { /* facultatif */ } }
    catch (_) { known = true; /* hors ligne : on garde la dernière version connue */ }
    document.dispatchEvent(new CustomEvent("ma:dons"));
  }
  const svg = (p, f) => `<svg viewBox="0 0 24 24" fill="${f || "none"}" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  function card(x, live) {
    const paras = String(x.text || TEXT).split(/\n{2,}/).map((p) => `<p>${C.esc(p.trim()).replace(/\n/g, "<br>")}</p>`).join("");
    const label = `${svg(HEART, "currentColor")}<span>${T("Faire un don avec PayPal")}</span>`;
    return `<article class="dn-card"><span class="dn-art" aria-hidden="true"><svg class="dn-rotor" viewBox="-105 -105 210 210"><use href="#ma-rotor-p"/></svg><i>${svg(HEART, "currentColor")}</i></span>
      <h2 data-no-i18n>${C.esc(x.title || TITLE)}</h2><div class="dn-text" data-no-i18n>${paras}</div>
      ${live && isPaypal(x.url) ? `<a class="cta-btn fill-btn dn-go" href="${C.esc(x.url)}" target="_blank" rel="noopener noreferrer">${label}</a>` : `<span class="cta-btn fill-btn dn-go off" aria-disabled="true">${label}</span>`}
      <ul class="dn-notes"><li>${T("Le montant est libre et se choisit sur PayPal.")}</li><li>${T("MOTORAUTO ne voit jamais tes coordonnées bancaires.")}</li><li>${T("Un don ne donne aucun avantage dans le jeu et n'ouvre pas droit à une réduction d'impôt.")}</li></ul></article>`;
  }
  function render() {
    const root = document.getElementById("dons-root"); if (!root || !C) return;
    if (!known && !d) { root.innerHTML = `<div class="dn-card"><i class="po-spin" role="status" aria-label="${T("Chargement")}"></i></div>`; return; }
    if (boss) { admin(root); return; }
    root.innerHTML = open() ? card(d, true) : `<div class="dn-card dn-off"><span class="dn-art" aria-hidden="true"><svg class="dn-rotor" viewBox="-105 -105 210 210"><use href="#ma-rotor-p"/></svg><i>${svg(HEART, "currentColor")}</i></span><h2>${T("Les dons ne sont pas ouverts")}</h2><p>${T("Merci d'y avoir pensé ! Reviens un peu plus tard.")}</p><a class="cta-btn btn-ghost" href="#/">${T("Retour à l'accueil")}</a></div>`;
  }
  /** administrateur principal : l'interrupteur, l'aperçu et le formulaire */
  function admin(root) {
    const x = d || {}, on = x.on === true, ready = isPaypal(x.url);
    root.innerHTML = `<section class="dn-admin"><div class="dn-sw"><span><b>${on ? T("Page ouverte au public") : T("Page masquée au public")}</b><small>${on ? T("L'entrée « Faire un don » est dans le menu de tout le monde.") : ready ? T("Toi seul la vois pour l'instant.") : T("Ajoute d'abord ton lien PayPal.")}</small></span>
        <button type="button" class="dn-toggle" role="switch" aria-checked="${on}" aria-label="${T("Ouvrir la page au public")}" data-dn-on ${busy || (!on && !ready) ? "disabled" : ""}><i></i></button></div>
      ${edit || !ready ? `<form class="dn-form" id="dn-form" novalidate>
        <label><span>${T("Lien PayPal")}</span><input type="url" name="url" maxlength="300" inputmode="url" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="https://www.paypal.com/paypalme/…" value="${C.esc(x.url || "")}"></label>
        <label><span>${T("Titre")}</span><input type="text" name="title" maxlength="80" value="${C.esc(x.title || TITLE)}"></label>
        <label><span>${T("Message")}</span><textarea name="text" rows="7" maxlength="1200">${C.esc(x.text || TEXT)}</textarea></label>
        <p class="form-error" role="alert"></p>
        <div class="dn-acts"><button type="submit" class="cta-btn fill-btn" ${busy ? "disabled" : ""}>${T("Enregistrer")}</button>${ready ? `<button type="button" class="cta-btn btn-ghost" data-dn-cancel>${T("Annuler")}</button>` : ""}</div></form>`
      : `<button type="button" class="cta-btn btn-ghost" data-dn-edit>${T("Modifier le message et le lien")}</button>`}</section>
      ${edit || !ready ? "" : card(x, true)}`;
  }
  async function save(next) {
    if (busy) return false; busy = true;
    const v = { on: !!next.on, title: String(next.title || TITLE).trim().slice(0, 80), text: String(next.text || TEXT).trim().slice(0, 1200), url: String(next.url || "").trim(), by: C.user.uid };
    try { await C.db.collection("config").doc("dons").set(v); d = v; try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (_) { /* facultatif */ } document.dispatchEvent(new CustomEvent("ma:dons")); return true; }
    catch (e) { C.toast(/permission/i.test(String(e.code || e.message)) ? T("Enregistrement refusé : publie d'abord les règles Firestore.") : e.message, "err"); return false; }
    finally { busy = false; }
  }
  window.MADons = { visible: () => open() || boss, isPaypal };
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = Object.create(ctx);
    ctx.Router.register("dons", { enter: () => { edit = false; render(); load().then(render); } });
    document.addEventListener("ma:auth", (e) => { boss = !!(e.detail && e.detail.isSuper); document.dispatchEvent(new CustomEvent("ma:dons")); if (ctx.Router.is("dons")) render(); });
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1500)); setTimeout(() => idle(() => { if (!known) load(); }), 2500);
    document.addEventListener("click", async (e) => {
      const t = e.target; if (!t.closest || !t.closest("#dons-root") || !boss) return;
      if (t.closest("[data-dn-edit]")) { edit = true; render(); return; }
      if (t.closest("[data-dn-cancel]")) { edit = false; render(); return; }
      if (t.closest("[data-dn-on]") && d) { const on = !d.on; if (await save(Object.assign({}, d, { on }))) C.toast(on ? T("Page ouverte au public.") : T("Page masquée au public."), "ok"); render(); }
    });
    document.addEventListener("submit", async (e) => {
      if (e.target.id !== "dn-form") return; e.preventDefault(); if (!boss) return;
      const f = e.target, url = f.elements.url.value.trim(), err = f.querySelector(".form-error");
      if (!isPaypal(url)) { err.textContent = T("Colle un lien PayPal complet : il commence par https://www.paypal.com/ ou https://paypal.me/"); f.elements.url.focus(); return; }
      if (await save({ on: d ? d.on === true : false, title: f.elements.title.value, text: f.elements.text.value, url })) { edit = false; C.toast(T("Page enregistrée."), "ok"); render(); window.scrollTo(0, 0); }
    });
  });
})();
