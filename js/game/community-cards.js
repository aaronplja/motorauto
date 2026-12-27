/**
 * MOTORAUTO — défi communautaire de cartes (Jouer › Défis communautaires).
 * Chaque mois : un thème, une carte créée par pilote (photo, marque, modèle, trois chiffres), un vote par pilote (jamais pour soi).
 * Le 1er du mois, le serveur clôture : la carte la plus votée entre dans le catalogue, donc dans les packs ; le podium gagne des cristaux.
 *   cc_challenges/{yyyy-mm}   { status: closed, results, winnerCard … }   (écrit par le serveur)
 *   cc_entries/{yyyy-mm_uid}  { month, uid, name, avatar, image, brand, model, power, speed, zero, desc, createdAt }
 *   cc_votes/{yyyy-mm_uid}    { month, uid, entry, createdAt }
 */
(function () {
  "use strict";
  const G = window.MAGameCore;
  let C = null, month = "", closed = null, entries = [], votes = [], mine = null, past = [], loadedAt = 0, busy = false, err = "";
  const tsMs = (t) => (t && t.toMillis ? t.toMillis() : Number(t) || 0);
  const tally = () => { const m = new Map(); votes.forEach((v) => m.set(v.entry, (m.get(v.entry) || 0) + 1)); return m; };
  const myVote = () => (C.user ? (votes.find((v) => v.uid === C.user.uid) || {}).entry || "" : "");

  async function load(force) {
    if (!force && loadedAt && Date.now() - loadedAt < 15000) return;
    month = G.monthKey(); err = ""; entries = []; votes = []; mine = null;
    const db = C.db;
    const [cs, er, vr, my, pr] = await Promise.all([
      db.collection("cc_challenges").doc(month).get().catch(() => null),
      db.collection("cc_entries").where("month", "==", month).limit(300).get().catch((e) => { err = "Défi indisponible (règles Firestore à publier ?)."; return null; }),
      db.collection("cc_votes").where("month", "==", month).limit(3000).get().catch(() => null),
      C.user ? db.collection("cc_entries").doc(month + "_" + C.user.uid).get().catch(() => null) : null,
      db.collection("cc_challenges").where("status", "==", "closed").limit(24).get().catch(() => null)
    ]);
    closed = cs && cs.exists && cs.data().status === "closed" ? cs.data() : null;
    if (er) entries = er.docs.map((d) => Object.assign({ id: d.id }, d.data()));
    if (vr) votes = vr.docs.map((d) => d.data());
    if (my && my.exists) mine = Object.assign({ id: my.id }, my.data());
    past = pr ? pr.docs.map((d) => Object.assign({ id: d.id }, d.data())).filter((c) => c.id !== month).sort((a, b) => (a.id < b.id ? 1 : -1)).slice(0, 6) : [];
    loadedAt = Date.now();
  }

  const stats = (e) => `${Number(e.power) || 0} ch · ${Number(e.speed) || 0} km/h · ${Number(e.zero) || 0} s`;
  const T = (x) => (window.MAI18n ? window.MAI18n.t(x) : x), art = (k) => { const A = window.MAEmoji && window.MAEmoji.hubArt; return A && A[k] ? A[k]() : ""; }, heart = (on) => `<svg viewBox="0 0 24 24" fill="${on ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.500S3.500 15.600 3.500 9.300A4.700 4.700 0 0 1 12 6.600a4.700 4.700 0 0 1 8.500 2.700c0 6.300-8.500 11.200-8.500 11.200z"/></svg>`;
  const left = () => { const [y, m] = month.split("-").map(Number), d = Math.ceil((new Date(y, m, 0, 23, 59, 59) - Date.now()) / 86400000); return closed ? T("Terminé") : d > 1 ? `${d} ${T("jours restants")}` : T("Dernier jour"); };
  function hero() {
    return `<section class="bq-w pj-hero ct-h"><div class="bq-wt"><small>${T("Le thème")}</small><h3>${C.esc(G.ccTheme(month))}</h3><p><b>${entries.length}</b> ${T(entries.length > 1 ? "cartes" : "carte")} · <b>${votes.length}</b> ${T(votes.length > 1 ? "votes" : "vote")}</p>${closed || (C.user && mine) ? "" : `<div class="bq-wa"><button type="button" class="on" ${C.user ? "data-cc-form" : 'data-action="open-auth"'}>${T(C.user ? "Créer ma carte" : "Me connecter pour participer")}</button></div>`}</div>${art("carteJour")}</section>
      <p class="ct-prize">${window.MAEmoji ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${window.MAEmoji.icon("trophy")}</svg>` : ""}<span>${T("La carte la plus votée entre dans les packs. Son créateur en reçoit un exemplaire et 300 cristaux ; les 2e et 3e gagnent des cristaux.")}</span></p>`;
  }
  function participation() {
    if (closed || !C.user || !mine) return "";
    return `<div class="ct-me"><div class="ct-th"><img src="${C.esc(C.safeUrl(mine.image) || "")}" alt=""></div><span><b data-no-i18n>${C.esc(mine.brand)} ${C.esc(mine.model)}</b><small>${T("Ta carte participe.")} ${C.esc(stats(mine))}</small></span><button type="button" class="fx-chip" data-cc-del>${T("Retirer")}</button></div>`;
  }
  const field = (l, h) => `<label class="cl-f"><span>${T(l)}</span>${h}</label>`, num = (id, min, max, step) => `<input type="number" id="${id}" min="${min}" max="${max}" ${step ? `step="${step}" inputmode="decimal"` : 'inputmode="numeric"'}>`;
  let win = null;
  function formWin() {
    if (closed || !C.requireLogin()) return;
    win = window.MAShop.pop(T("Créer ma carte"), `<h2>${T("Créer ma carte")}</h2><p class="bq-ab">${T("Le thème")} : <b>${C.esc(G.ccTheme(month))}</b></p><form class="ct-f" id="cc-form" novalidate><label class="ct-drop"><input type="file" id="cc-photo" accept="image/*"><span class="ct-pv"></span><b>${T("Choisir une photo")}</b></label>
      <div class="ct-2">${field("Marque", `<input type="text" id="cc-brand" maxlength="30" placeholder="Peugeot">`)}${field("Modèle", `<input type="text" id="cc-model" maxlength="40" placeholder="205 Turbo 16">`)}</div>
      <div class="ct-3">${field("Puissance (ch)", num("cc-power", 20, 2500))}${field("Vitesse (km/h)", num("cc-speed", 60, 500))}${field("0 à 100 (s)", num("cc-zero", 1.5, 30, .1))}</div>
      ${field("Une phrase (facultatif)", `<input type="text" id="cc-desc" maxlength="140" placeholder="${T("Pourquoi cette carte ?")}">`)}<p class="bq-nt">${T("Une carte par mois, avec des chiffres réalistes : la modération peut retirer une carte.")}</p><p class="cl-err" id="cc-err" role="alert"></p><button type="submit" class="cta-btn fill-btn" id="cc-send">${T("Envoyer ma carte")}</button></form>`, "wide cl-pop");
    win.querySelector("#cc-photo").addEventListener("change", (e) => { const f = (e.target.files || [])[0], pv = win.querySelector(".ct-pv"); pv.innerHTML = ""; const ok = !!f && /^image\//.test(f.type); if (ok) { const i = new Image(); i.alt = ""; i.src = URL.createObjectURL(f); i.onload = () => URL.revokeObjectURL(i.src); pv.appendChild(i); } pv.parentNode.classList.toggle("has", ok); });
  }
  function gallery() {
    const esc = C.esc, t = tally(), mv = myVote(), list = entries.slice().sort((a, b) => (t.get(b.id) || 0) - (t.get(a.id) || 0) || tsMs(a.createdAt) - tsMs(b.createdAt));
    if (!list.length) return `<div class="empty-note"><b>${T("Aucune carte pour l'instant")}</b><span>${T("Sois le premier à participer !")}</span></div>`;
    return `<div class="ct-g">${list.map((e, i) => {
      const n = t.get(e.id) || 0, own = C.user && e.uid === C.user.uid, on = mv === e.id;
      return `<article class="ct-c${on ? " voted" : ""}"><button type="button" class="ct-i" data-photo="${esc(e.image)}" data-cap="${esc(e.brand + " " + e.model)}" aria-label="${T("Agrandir la carte")}"><img src="${esc(C.safeUrl(e.image) || "")}" alt="" loading="lazy" data-fallback="car">${n && i < 3 ? `<em>${i + 1}</em>` : ""}</button>
        <div class="ct-m"><span><b data-no-i18n>${esc(e.brand)} ${esc(e.model)}</b><small>${T("par")} <a href="#/pilote/${encodeURIComponent(e.uid)}" data-no-i18n>${esc(e.name)}</a></small></span>${closed || own ? `<span class="ct-v off">${heart(false)}<b>${n}</b></span>` : `<button type="button" class="ct-v${on ? " on" : ""}" data-cc-vote="${esc(e.id)}" aria-pressed="${on}" aria-label="${T(on ? "Retirer mon vote" : "Voter pour cette carte")}">${heart(on)}<b>${n}</b></button>`}</div><p>${esc(stats(e))}${e.desc ? `<br><span data-no-i18n>${esc(e.desc)}</span>` : ""}</p></article>`;
    }).join("")}</div>`;
  }
  function hall() {
    if (!past.length) return ""; const esc = C.esc;
    return `<h3 class="ct-h3">${T("Palmarès des cartes")}</h3><div class="ct-p">${past.map((c) => { const w = (c.results || [])[0]; return `<article>${w && w.image ? `<img src="${esc(C.safeUrl(w.image) || "")}" alt="" loading="lazy" data-fallback="car">` : `<span class="ct-no"></span>`}<b data-no-i18n>${w ? esc(w.brand + " " + w.model) : T("Pas de gagnant")}</b><small>${esc(G.monthLabel(c.id))}${w ? ` · ${T("par")} ${esc(w.name)}` : ""}</small></article>`; }).join("")}</div>`;
  }
  function render() {
    const root = document.getElementById("cc-root"); if (!root) return;
    if (!loadedAt) { root.innerHTML = `<div class="tcg-skeleton" aria-busy="true"><i></i><i></i><i></i></div>`; return; }
    root.innerHTML = `<section class="bq-s ct"><header class="bq-h"><h2>${T("Défi de cartes")}</h2><span class="bq-clock"><b>${left()}</b></span></header>${err ? `<p class="tcg-alert">${C.esc(err)}</p>` : ""}${hero()}${participation()}${gallery()}${hall()}</section>`;
  }

  async function submit(e) {
    e.preventDefault();
    if (busy || !C.requireLogin()) return;
    const $ = (id) => document.getElementById(id), errEl = $("cc-err"), f = ($("cc-photo").files || [])[0], brand = $("cc-brand").value.trim().slice(0, 30), model = $("cc-model").value.trim().slice(0, 40);
    const power = Math.round(Number($("cc-power").value)), speed = Math.round(Number($("cc-speed").value)), zero = Math.round(Number($("cc-zero").value) * 10) / 10, desc = $("cc-desc").value.trim().slice(0, 140);
    errEl.textContent = "";
    if (!f || !/^image\//.test(f.type)) { errEl.textContent = "Choisis une photo."; return; }
    if (!brand || !model) { errEl.textContent = "Indique la marque et le modèle."; return; }
    if (!(power >= 20 && power <= 2500) || !(speed >= 60 && speed <= 500) || !(zero >= 1.5 && zero <= 30)) { errEl.textContent = "Chiffres hors limites (20 à 2500 ch, 60 à 500 km/h, 1,5 à 30 s)."; return; }
    busy = true; const btn = $("cc-send"); btn.disabled = true; btn.textContent = "Envoi…";
    try {
      const blob = await C.MA.resizeImage(f, 1600, 0.85), ref = C.storage.ref(`car_photos/${C.user.uid}/cc_${month}_${Date.now()}.jpg`);
      await ref.put(blob, { contentType: "image/jpeg" });
      const image = await ref.getDownloadURL(), p = C.profile || {};
      await C.db.collection("cc_entries").doc(month + "_" + C.user.uid).set({ month, uid: C.user.uid, name: C.pilotName ? C.pilotName() : p.username || "Pilote", avatar: p.avatar || "", image, brand, model, power, speed, zero, desc, createdAt: C.FieldValue.serverTimestamp() });
      if (win) win.close(); C.toast(T("Ta carte participe au défi."), "ok");
      await load(true);
    } catch (ex) { errEl.textContent = "Envoi impossible : " + (ex.code === "storage/unauthorized" ? "photo refusée par les règles Storage." : ex.message); busy = false; btn.disabled = false; btn.textContent = "Envoyer ma carte"; return; }
    busy = false; render();
  }
  async function vote(id) {
    if (busy || !C.requireLogin()) return;
    busy = true; const ref = C.db.collection("cc_votes").doc(month + "_" + C.user.uid), cur = myVote();
    try {
      if (cur === id) { await ref.delete(); C.toast("Vote retiré."); }
      else { await ref.set({ month, uid: C.user.uid, entry: id, createdAt: C.FieldValue.serverTimestamp() }); C.toast(cur ? "Vote déplacé ♥" : "Vote enregistré ♥ (un seul vote par mois, tu peux le changer)", "ok"); }
      await load(true);
    } catch (ex) { C.toast("Vote impossible : " + ex.message, "err"); }
    busy = false; render();
  }

  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = Object.create(ctx);
    const on = () => ctx.Router.is("play", { tab: "communautaires" }) || ctx.Router.is("play", { tab: "concours" });
    ctx.Router.register("play", { enter: async (p) => {
      if (p.tab !== "communautaires" && p.tab !== "concours") return;
      render();
      try { await load(true); } catch (e) { err = "Défi indisponible : " + e.message; loadedAt = Date.now(); }
      render();
    } });
    document.addEventListener("ma:auth", () => { loadedAt = 0; mine = null; if (on()) { render(); load(true).then(render).catch(() => {}); } });
    document.addEventListener("submit", (e) => { if (e.target.id === "cc-form") submit(e); });
    document.addEventListener("click", async (e) => {
      const t = e.target; if (!t.closest("#cc-root")) return;
      if (t.closest("[data-cc-form]")) { formWin(); return; }
      const v = t.closest("[data-cc-vote]"); if (v) { vote(v.dataset.ccVote); return; }
      if (t.closest("[data-cc-del]") && mine && await window.MA.confirm("Retirer ta carte du défi ?", { ok: "Retirer" })) { try { await C.db.collection("cc_entries").doc(mine.id).delete(); mine = null; await load(true); } catch (ex) { C.toast(ex.message, "err"); } render(); }
    });
  });
})();
