/**
 * MOTORAUTO — photo ou GIF dans un commentaire (posts, fiches du catalogue, voitures de pilotes).
 *   MAComPic.mount(formulaire, garde)  ajoute le bouton et l'aperçu ; « garde » est un objet conservé par l'appelant (la photo choisie survit à un redessin)
 *   MAComPic.upload(garde)             envoie la photo et renvoie son adresse ("" sans photo)
 * Une photo est réduite (1280 px) ; un GIF part tel quel pour rester animé. Le bouton GIF du clavier (coller une image) marche aussi.
 * Fichiers dans car_photos/{uid}/com-… : images de moins de 5 Mo (storage.rules).
 */
(function () {
  "use strict";
  let C = null; const MAX = 5 * 1024 * 1024 - 1024, T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s), esc = (s) => C.esc(String(s == null ? "" : s));
  const okUrl = (u) => (typeof u === "string" && /^https:\/\/firebasestorage\.googleapis\.com\//.test(u) ? u : "");
  const IMG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.500" y="4.500" width="17" height="15" rx="3.500"/><circle cx="9" cy="10" r="1.700"/><path d="M4 17l5-4.500 3.500 3 3-2.500L20 16.500"/></svg>', X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>';
  const wipe = (g) => { if (g.src) URL.revokeObjectURL(g.src); g.file = null; g.src = ""; };
  function set(g, file) {
    if (!file || !/^image\//.test(file.type)) { C.toast(T("Choisis une photo ou un GIF."), "err"); return false; }
    if (file.type === "image/gif" && file.size > MAX) { C.toast(T("Ce GIF est trop lourd : 5 Mo au maximum."), "err"); return false; }
    wipe(g); g.file = file; g.src = URL.createObjectURL(file); return true;
  }
  function mount(form, g) {
    if (!form || form.querySelector(".cm-add")) return; const text = form.querySelector("input[type=text]"), send = form.querySelector("[type=submit]"); if (!text || text.disabled) return;
    const b = document.createElement("button"); b.type = "button"; b.className = "cm-add"; b.setAttribute("aria-label", T("Ajouter une photo ou un GIF")); b.innerHTML = IMG;
    const f = document.createElement("input"); f.type = "file"; f.accept = "image/*"; f.hidden = true; const pv = document.createElement("div"); pv.className = "cm-pv";
    text.insertAdjacentElement("afterend", b); form.append(f); form.insertAdjacentElement("beforebegin", pv);
    const draw = () => { pv.hidden = !g.file; pv.innerHTML = g.file ? `<img src="${esc(g.src)}" alt="${T("Photo du commentaire")}"><button type="button" aria-label="${T("Retirer la photo")}">${X}</button>` : ""; };
    b.addEventListener("click", () => f.click()); f.addEventListener("change", () => { if (f.files[0] && set(g, f.files[0])) draw(); f.value = ""; });
    pv.addEventListener("click", (e) => { if (e.target.closest("button")) { wipe(g); draw(); } });
    text.addEventListener("paste", (e) => { const x = Array.from((e.clipboardData && e.clipboardData.files) || []).find((k) => /^image\//.test(k.type)); if (x) { e.preventDefault(); if (set(g, x)) draw(); } });
    g.draw = draw; draw(); if (send) send.classList.add("cm-send");
  }
  async function upload(g) {
    if (!g || !g.file) return ""; const st = window.MAFB && window.MAFB.storage; if (!st || !C.user) throw new Error(T("Le stockage de photos n'est pas disponible."));
    const gif = g.file.type === "image/gif", blob = gif ? g.file : await (C.resizeImage || window.MA.resizeImage)(g.file, 1280, .84), ref = st.ref(`car_photos/${C.user.uid}/com-${Date.now()}.${gif ? "gif" : "jpg"}`);
    await ref.put(blob, { contentType: gif ? "image/gif" : "image/jpeg" }); return ref.getDownloadURL();
  }
  const clear = (g) => { wipe(g); if (g.draw) g.draw(); };
  const html = (u) => (okUrl(u) ? `<button type="button" class="cm-pic" data-cm-pic="${esc(u)}" aria-label="${T("Agrandir la photo")}"><img src="${esc(u)}" alt="" loading="lazy" decoding="async"></button>` : "");
  /** commentaire supprimé par son auteur : sa photo part aussi */
  const drop = (c) => { try { if (c && okUrl(c.img) && C.user && c.uid === C.user.uid) window.MAFB.storage.refFromURL(c.img).delete().catch(() => {}); } catch (_) { /* fichier déjà retiré */ } };
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-cm-pic]"); if (!b) return; e.preventDefault(); e.stopPropagation();
    const o = document.createElement("div"); o.className = "lightbox"; o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true"); o.setAttribute("aria-label", T("Photo")); o.innerHTML = `<button type="button" class="lightbox-x" aria-label="${T("Fermer")}">×</button><img src="${esc(okUrl(b.dataset.cmPic))}" alt="">`;
    const close = () => { o.remove(); document.removeEventListener("keydown", key, true); }, key = (k) => { if (k.key === "Escape") { k.stopPropagation(); close(); } }; o.addEventListener("click", close); document.addEventListener("keydown", key, true); document.body.appendChild(o); o.querySelector("button").focus();
  }, true);
  (window.MAModules = window.MAModules || []).push(function (ctx) { C = ctx; window.MA.register("ComPic", { mount, upload, clear, html, drop }); });
})();
