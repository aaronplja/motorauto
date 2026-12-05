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
  let C = null, month = "", closed = null, entries = [], votes = [], mine = null, past = [], loadedAt = 0, busy = false, err = "", formOpen = false;
  const tsMs = (t) => (t && t.toMillis ? t.toMillis() : Number(t) || 0);
  const tally = () => { const m = new Map(); votes.forEach((v) => m.set(v.entry, (m.get(v.entry) || 0) + 1)); return m; };
  const myVote = () => (C.user ? (votes.find((v) => v.uid === C.user.uid) || {}).entry || "" : "");
  const endText = () => { const [y, m] = month.split("-").map(Number), e = new Date(y, m, 0, 23, 59, 59), d = Math.ceil((e - Date.now()) / 86400000); return "jusqu'au " + e.toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) + (d <= 1 ? " · dernier jour" : " · fin dans " + d + " jours"); };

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
  function hero() {
    const esc = C.esc;
    return `<div class="contest-hero"><span class="contest-kicker">Défi de cartes · ${esc(G.monthLabel(month))}</span><h3>« ${esc(G.ccTheme(month))} »</h3>
      <p class="lap-meta">${entries.length} carte${entries.length > 1 ? "s" : ""} · ${votes.length} vote${votes.length > 1 ? "s" : ""} · ${closed ? "défi terminé" : esc(endText())}</p>
      <p class="contest-prize">🏆 La carte la plus votée <b>entre dans les packs</b> et son créateur en reçoit un exemplaire + 300 cristaux ; 2ᵉ et 3ᵉ gagnent des cristaux.</p></div>`;
  }
  function participation() {
    const esc = C.esc;
    if (closed) return "";
    if (!C.user) return `<div class="contest-box"><b>Crée ta carte !</b> <button type="button" class="cta-btn fill-btn compact-btn" data-action="open-auth">Me connecter</button></div>`;
    if (mine) return `<div class="contest-box approved"><span>✅ Ta carte participe : <b>${esc(mine.brand)} ${esc(mine.model)}</b> (${esc(stats(mine))}).</span><button type="button" class="cta-btn btn-ghost compact-btn" data-cc-del>Retirer ma carte</button></div>`;
    if (!formOpen) return `<div class="contest-box"><span><b>Crée une carte</b> sur le thème du mois : photo, marque, modèle et trois chiffres.</span><button type="button" class="cta-btn fill-btn compact-btn" data-cc-form>🎴 Créer ma carte</button></div>`;
    return `<form class="contest-box contest-form" id="cc-form" novalidate>
      <div class="input-stack"><label for="cc-photo">Photo de la voiture</label><input type="file" id="cc-photo" accept="image/*" required></div>
      <div class="input-stack"><label for="cc-brand">Marque</label><input type="text" id="cc-brand" maxlength="30" placeholder="Ex. Peugeot" required></div>
      <div class="input-stack"><label for="cc-model">Modèle</label><input type="text" id="cc-model" maxlength="40" placeholder="Ex. 205 Turbo 16" required></div>
      <div class="input-stack"><label for="cc-power">Puissance (ch)</label><input type="number" id="cc-power" min="20" max="2500" inputmode="numeric" required></div>
      <div class="input-stack"><label for="cc-speed">Vitesse max (km/h)</label><input type="number" id="cc-speed" min="60" max="500" inputmode="numeric" required></div>
      <div class="input-stack"><label for="cc-zero">0 à 100 km/h (s)</label><input type="number" id="cc-zero" min="1.5" max="30" step="0.1" inputmode="decimal" required></div>
      <div class="input-stack"><label for="cc-desc">Une phrase (facultatif)</label><input type="text" id="cc-desc" maxlength="140" placeholder="Pourquoi cette carte ?"></div>
      <p class="form-error" id="cc-err" role="alert"></p><div class="contest-actions"><button type="submit" class="cta-btn fill-btn" id="cc-send">Envoyer ma carte</button><button type="button" class="cta-btn btn-ghost" data-cc-cancel>Annuler</button></div>
      <small class="lap-meta">Une carte par mois. Les chiffres doivent rester réalistes : la modération peut retirer une carte.</small></form>`;
  }
  function gallery() {
    const esc = C.esc, t = tally(), mv = myVote();
    const list = entries.slice().sort((a, b) => (t.get(b.id) || 0) - (t.get(a.id) || 0) || tsMs(a.createdAt) - tsMs(b.createdAt));
    if (!list.length) return `<div class="empty-note">Aucune carte pour l'instant : sois le premier !</div>`;
    return `<h3 class="sec-title">Les cartes en lice</h3><div class="contest-grid">${list.map((e) => {
      const n = t.get(e.id) || 0, own = C.user && e.uid === C.user.uid, voted = mv === e.id;
      return `<article class="photo-card ${voted ? "voted" : ""}"><button type="button" class="photo-open" data-photo="${esc(e.image)}" data-cap="${esc(e.brand + " " + e.model)}" aria-label="Agrandir la carte"><img src="${esc(C.safeUrl(e.image) || "")}" alt="${esc(e.brand + " " + e.model)}" loading="lazy"></button>
        <div class="photo-meta"><div><b>${esc(e.brand)} ${esc(e.model)}</b><small>${esc(stats(e))} · par <a href="#/pilote/${encodeURIComponent(e.uid)}">${esc(e.name)}</a></small>${e.desc ? `<small>${esc(e.desc)}</small>` : ""}</div>
        ${closed ? `<span class="vote-pill own">${n} ♥</span>` : own ? `<span class="vote-pill own">${n} ♥</span>` : `<button type="button" class="vote-btn ${voted ? "on" : ""}" data-cc-vote="${esc(e.id)}" aria-pressed="${voted}" aria-label="${voted ? "Retirer mon vote" : "Voter pour cette carte"}">♥ ${n}</button>`}</div></article>`;
    }).join("")}</div>`;
  }
  function hall() {
    if (!past.length) return "";
    const esc = C.esc;
    return `<h3 class="sec-title">Palmarès des cartes</h3><div class="hall">${past.map((c) => { const w = (c.results || [])[0]; return `<article class="hall-card"><span class="contest-kicker">${esc(G.monthLabel(c.id))}</span>${w && w.image ? `<img src="${esc(C.safeUrl(w.image) || "")}" alt="" loading="lazy">` : ""}<b>${w ? esc(w.brand + " " + w.model) : "Pas de gagnant"}</b>${w ? `<small>par ${esc(w.name)} · ${w.votes} ♥</small>` : ""}</article>`; }).join("")}</div>`;
  }
  function render() {
    const root = document.getElementById("cc-root"); if (!root) return;
    if (!loadedAt) { root.innerHTML = `<div class="tcg-skeleton" aria-busy="true"><i></i><i></i><i></i></div>`; return; }
    root.innerHTML = `<h2 class="sec-title">Défi de cartes</h2>` + (err ? `<p class="tcg-alert">⚠ ${C.esc(err)}</p>` : "") + hero() + participation() + gallery() + hall();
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
      formOpen = false; C.toast("Ta carte participe au défi 🎴", "ok");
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
      if (t.closest("[data-cc-form]")) { if (C.requireLogin()) { formOpen = true; render(); const el = document.getElementById("cc-photo"); if (el) el.focus(); } return; }
      if (t.closest("[data-cc-cancel]")) { formOpen = false; render(); return; }
      const v = t.closest("[data-cc-vote]"); if (v) { vote(v.dataset.ccVote); return; }
      if (t.closest("[data-cc-del]") && mine && await window.MA.confirm("Retirer ta carte du défi ?", { ok: "Retirer" })) { try { await C.db.collection("cc_entries").doc(mine.id).delete(); mine = null; await load(true); } catch (ex) { C.toast(ex.message, "err"); } render(); }
    });
  });
})();
