/**
 * MOTORAUTO — concours photo mensuel (Jouer › Concours).
 * Chaque mois : un thème, une photo par pilote (validée par la modération), un vote par pilote (jamais pour soi).
 * Le 1er du mois, le serveur clôture le concours : le gagnant reçoit le badge « Photographe du mois » et une carte spéciale unique.
 *   contests/{yyyy-mm}                { month, theme, status: open|closed, winnerUid, results, … }       (écrit par l'admin / le serveur)
 *   contest_entries/{yyyy-mm_uid}     { contest, uid, name, avatar, photo, carName, caption, status: pending|approved|rejected, createdAt }
 *   contest_votes/{yyyy-mm_uid}       { contest, uid, entry, createdAt }                                  (1 vote par pilote et par mois)
 * Les photos sont stockées dans car_photos/{uid}/ (règles Storage inchangées).
 */
(function () {
  "use strict";
  const G = window.MAGameCore;
  let C = null, month = "", contest = null, entries = [], votes = [], mine = null, past = [], loadedAt = 0, busy = false, err = "", formOpen = false;
  const tsMs = (t) => (t && t.toMillis ? t.toMillis() : Number(t) || 0);

  /** concours mis en avant : le dernier concours personnalisé ouvert, sinon celui du mois (même clôturé) */
  function featured(list) {
    const open = list.filter((c) => c.status === "open" && c.custom).sort((a, b) => tsMs(b.createdAt) - tsMs(a.createdAt));
    return open[0] || list.find((c) => c.id === G.monthKey()) || null;
  }
  const dateFr = (d) => d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  /** date de fin (réglable par l'admin ; sinon fin du mois pour le concours mensuel) : « jusqu'au 15 novembre 2026 · fin dans 3 jours » */
  function endDate(c) {
    if (c && c.endsAt && /^\d{4}-\d{2}-\d{2}$/.test(c.endsAt)) return new Date(c.endsAt + "T23:59:59");
    if (c && /^\d{4}-\d{2}$/.test(c.id || "")) { const [y, m] = c.id.split("-").map(Number); return new Date(y, m, 0, 23, 59, 59); }
    return null;
  }
  const endText = (c) => {
    if (!c || c.status !== "open") return "concours terminé";
    const e = endDate(c); if (!e) return "";
    const d = Math.ceil((e - Date.now()) / 86400000);
    return "jusqu'au " + dateFr(e) + (d >= 1 ? " · " + (d === 1 ? "dernier jour" : "fin dans " + d + " jours") : " · se termine aujourd'hui");
  };
  async function load(force) {
    if (!force && loadedAt && Date.now() - loadedAt < 15000) return;
    month = G.monthKey(); err = "";
    const all = await C.db.collection("contests").limit(60).get().catch((e) => { err = "Concours indisponible (règles Firestore à publier ?)."; return null; });
    const list = all ? all.docs.map((d) => Object.assign({ id: d.id }, d.data())) : [];
    contest = featured(list);
    if (contest) month = contest.id;
    past = list.filter((c) => c.status === "closed" && (!contest || c.id !== contest.id)).sort((a, b) => (tsMs(b.createdAt) - tsMs(a.createdAt)) || (a.id < b.id ? 1 : -1)).slice(0, 6);
    entries = []; votes = []; mine = null;
    if (contest) {
      const [er, vr, my] = await Promise.all([
        C.db.collection("contest_entries").where("contest", "==", month).where("status", "==", "approved").limit(300).get().catch(() => null),
        C.db.collection("contest_votes").where("contest", "==", month).limit(3000).get().catch(() => null),
        C.user ? C.db.collection("contest_entries").doc(month + "_" + C.user.uid).get().catch(() => null) : null
      ]);
      if (er) entries = er.docs.map((d) => Object.assign({ id: d.id }, d.data()));
      if (vr) votes = vr.docs.map((d) => d.data());
      if (my && my.exists) mine = Object.assign({ id: my.id }, my.data());
    }
    loadedAt = Date.now();
  }

  const tally = () => { const m = new Map(); votes.forEach((v) => m.set(v.entry, (m.get(v.entry) || 0) + 1)); return m; };
  const myVote = () => (C.user ? (votes.find((v) => v.uid === C.user.uid) || {}).entry || "" : "");

  const T = (x) => (window.MAI18n ? window.MAI18n.t(x) : x), art = (k) => { const A = window.MAEmoji && window.MAEmoji.hubArt; return A && A[k] ? A[k]() : ""; }, heart = (on) => `<svg viewBox="0 0 24 24" fill="${on ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.500S3.500 15.600 3.500 9.300A4.700 4.700 0 0 1 12 6.600a4.700 4.700 0 0 1 8.500 2.700c0 6.300-8.500 11.200-8.500 11.200z"/></svg>`;
  const left = (c) => { const e = endDate(c), d = e ? Math.ceil((e - Date.now()) / 86400000) : 0; return c.status !== "open" ? T("Terminé") : d > 1 ? `${d} ${T("jours restants")}` : d === 1 ? T("Dernier jour") : e ? T("Se termine aujourd'hui") : T("En cours"); };
  function heroHtml() {
    const esc = C.esc;
    if (!contest) return `<section class="bq-w pj-hero ct-h"><div class="bq-wt"><small>${T("Concours photo")}</small><h3>${T("Pas de concours en ce moment")}</h3><p>${T("Un thème, une photo par pilote, un vote de la communauté.")}</p>${C.isAdmin ? `<div class="bq-wa"><button type="button" data-contest-open>Lancer le concours du mois</button></div>` : ""}</div>${art("commu")}</section>`;
    return `<section class="bq-w pj-hero ct-h"><div class="bq-wt"><small>${T("Le thème")}</small><h3>${esc(contest.theme)}</h3>${contest.desc ? `<p>${esc(contest.desc)}</p>` : ""}<p><b>${entries.length}</b> ${T(entries.length > 1 ? "participants" : "participant")} · <b>${votes.length}</b> ${T(votes.length > 1 ? "votes" : "vote")}</p>${joinHtml()}</div>${art("commu")}</section>
      <p class="ct-prize">${window.MAEmoji ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${window.MAEmoji.icon("trophy")}</svg>` : ""}<span>${contest.prize ? esc(contest.prize) : T("Le gagnant reçoit le succès « Photographe du mois » et une carte spéciale unique. Les 2e et 3e gagnent des cristaux.")}</span></p>`;
  }
  /** bouton de l'en-tête : participer, ou rien si la photo est déjà envoyée (elle est montrée juste en dessous) */
  function joinHtml() {
    if (contest.status !== "open" || (C.user && mine && mine.status !== "rejected")) return "";
    return `<div class="bq-wa"><button type="button" class="on" ${C.user ? "data-contest-form" : 'data-action="open-auth"'}>${T(C.user ? "Participer" : "Me connecter pour participer")}</button></div>`;
  }
  const photosOf = (e) => (Array.isArray(e.photos) && e.photos.length ? e.photos : e.photo ? [e.photo] : []).slice(0, 3);
  function participation() {
    const esc = C.esc; if (!contest || !C.user || !mine) return "";
    const st = { pending: "En attente de validation par la modération.", approved: "Elle participe au concours. Bonne chance !", rejected: "Elle n'a pas été retenue. Tu peux en envoyer une autre." }[mine.status] || "";
    return `<div class="ct-me"><div class="ct-th">${photosOf(mine).map((u) => `<img src="${esc(C.safeUrl(u) || "")}" alt="">`).join("")}</div><span><b>${T("Ta photo")}</b><small>${T(st)}</small></span>${contest.status === "open" ? `<button type="button" class="fx-chip" data-contest-del>${T("Retirer")}</button>` : ""}</div>`;
  }
  const field = (l, h) => `<label class="cl-f"><span>${T(l)}</span>${h}</label>`;
  let win = null;
  /** fenêtre « Participer » : photos avec aperçu, voiture, légende */
  function formWin() {
    formOpen = false; if (!contest || contest.status !== "open" || !C.requireLogin()) return;
    win = window.MAShop.pop(T("Participer au concours"), `<h2>${T("Participer")}</h2><p class="bq-ab">${T("Le thème")} : <b>${C.esc(contest.theme)}</b></p><form class="ct-f" id="contest-form" novalidate><label class="ct-drop"><input type="file" id="ct-photo" accept="image/*" multiple><span class="ct-pv"></span><b>${T("Choisir des photos")}</b><small>${T("Jusqu'à 3 photos")}</small></label>
      ${field("Voiture", `<input type="text" id="ct-car" maxlength="80" placeholder="${T("Ex. Peugeot 106 S16")}">`)}${field("Légende (facultatif)", `<input type="text" id="ct-cap" maxlength="100" placeholder="${T("Une phrase sur ta photo")}">`)}
      <p class="cl-err" id="ct-err" role="alert"></p><button type="submit" class="cta-btn fill-btn" id="ct-send">${T("Envoyer mes photos")}</button></form>`, "wide cl-pop");
    win.querySelector("#ct-photo").addEventListener("change", (e) => { const l = Array.from(e.target.files || []).filter((x) => /^image\//.test(x.type)).slice(0, 3), pv = win.querySelector(".ct-pv"); pv.innerHTML = ""; l.forEach((f) => { const i = new Image(); i.alt = ""; i.src = URL.createObjectURL(f); i.onload = () => URL.revokeObjectURL(i.src); pv.appendChild(i); }); pv.parentNode.classList.toggle("has", l.length > 0); });
  }
  function gallery() {
    if (!contest) return ""; const esc = C.esc, t = tally(), mv = myVote(), open = contest.status === "open";
    const list = entries.slice().sort((a, b) => (t.get(b.id) || 0) - (t.get(a.id) || 0) || tsMs(a.createdAt) - tsMs(b.createdAt));
    if (!list.length) return `<div class="empty-note"><b>${T("Aucune photo pour l'instant")}</b><span>${T("Sois le premier à participer !")}</span></div>`;
    return `<div class="ct-g">${list.map((e, i) => {
      const n = t.get(e.id) || 0, own = C.user && e.uid === C.user.uid, on = mv === e.id, ph = photosOf(e);
      return `<article class="ct-c${on ? " voted" : ""}"><button type="button" class="ct-i" data-photo="${esc(ph.join("|"))}" data-cap="${esc(e.caption || e.carName || "")}" aria-label="${T("Agrandir la photo de")} ${esc(e.name)}"><img src="${esc(C.safeUrl(ph[0]) || "")}" alt="${esc(e.caption || "")}" loading="lazy" data-fallback="car">${n && i < 3 ? `<em>${i + 1}</em>` : ""}${ph.length > 1 ? `<i>${ph.length} ${T("photos")}</i>` : ""}</button>
        <div class="ct-m"><span><b data-no-i18n>${esc(e.carName || e.name)}</b><small>${T("par")} <a href="#/pilote/${encodeURIComponent(e.uid)}" data-no-i18n>${esc(e.name)}</a></small></span>${open && !own ? `<button type="button" class="ct-v${on ? " on" : ""}" data-vote="${esc(e.id)}" aria-pressed="${on}" aria-label="${T(on ? "Retirer mon vote" : "Voter pour cette photo")}">${heart(on)}<b>${n}</b></button>` : `<span class="ct-v off">${heart(false)}<b>${n}</b></span>`}</div>${e.caption ? `<p data-no-i18n>${esc(e.caption)}</p>` : ""}${C.user && !own ? `<button type="button" class="ct-flag" data-report="${esc(e.id)}">${T("Signaler")}</button>` : ""}</article>`;
    }).join("")}</div>`;
  }
  function hall() {
    if (!past.length) return ""; const esc = C.esc;
    return `<h3 class="ct-h3">${T("Palmarès")}</h3><div class="ct-p">${past.map((c) => { const w = (c.results || [])[0]; return `<article>${w && w.photo ? `<button type="button" data-photo="${esc(w.photo)}" data-cap="${esc(c.theme)}" aria-label="${T("Agrandir la photo de")} ${esc(w.name)}"><img src="${esc(C.safeUrl(w.photo) || "")}" alt="" loading="lazy" data-fallback="car"></button>` : `<span class="ct-no"></span>`}<b data-no-i18n>${w ? esc(w.name) : T("Pas de participant")}</b><small>${esc(G.monthLabel(c.id))} · ${esc(c.theme)}</small></article>`; }).join("")}</div>`;
  }
  function render() {
    const root = document.getElementById("contest-root"); if (!root) return;
    if (!loadedAt) { root.innerHTML = `<div class="tcg-skeleton" aria-busy="true"><i></i><i></i><i></i></div>`; return; }
    root.innerHTML = `<section class="bq-s ct"><header class="bq-h"><h2>${T("Concours photo")}</h2>${contest ? `<span class="bq-clock"><b>${left(contest)}</b></span>` : ""}</header>${err ? `<p class="tcg-alert">${C.esc(err)}</p>` : ""}${heroHtml()}${participation()}${gallery()}${hall()}</section>`;
    if (formOpen) formWin();
  }

  async function submit(e) {
    e.preventDefault();
    if (busy || !C.requireLogin()) return;
    const fl = Array.from(document.getElementById("ct-photo").files || []).filter((x) => /^image\//.test(x.type)).slice(0, 3), car = document.getElementById("ct-car").value.trim().slice(0, 80), cap = document.getElementById("ct-cap").value.trim().slice(0, 100), errEl = document.getElementById("ct-err");
    if (!fl.length) { errEl.textContent = "Choisis une photo."; return; }
    if (!car) { errEl.textContent = "Indique la voiture."; return; }
    busy = true; const btn = document.getElementById("ct-send"); btn.disabled = true; btn.textContent = "Envoi…";
    try {
      const photos = [];
      for (let i = 0; i < fl.length; i++) {
        btn.textContent = "Envoi " + (i + 1) + "/" + fl.length + "…";
        const blob = await C.MA.resizeImage(fl[i], 1600, 0.85), ref = C.storage.ref(`car_photos/${C.user.uid}/contest_${month}_${Date.now()}_${i}.jpg`);
        await ref.put(blob, { contentType: "image/jpeg" });
        photos.push(await ref.getDownloadURL());
      }
      const photo = photos[0], p = C.profile || {};
      await C.db.collection("contest_entries").doc(month + "_" + C.user.uid).set({ contest: month, uid: C.user.uid, name: C.pilotName ? C.pilotName() : p.username || "Pilote", avatar: p.avatar || "", photo, photos, carName: car, caption: cap, status: "approved", createdAt: C.FieldValue.serverTimestamp() });
      if (win) win.close(); C.toast(T("Participation publiée dans le concours."), "ok");
      await load(true);
    } catch (ex) { errEl.textContent = "Envoi impossible : " + (ex.code === "storage/unauthorized" ? "photo refusée par les règles Storage." : ex.message); busy = false; btn.disabled = false; btn.textContent = "Envoyer mes photos"; return; }
    busy = false; render();
  }
  async function vote(entryId) {
    if (busy || !C.requireLogin()) return;
    busy = true; const ref = C.db.collection("contest_votes").doc(month + "_" + C.user.uid), cur = myVote();
    try {
      if (cur === entryId) { await ref.delete(); C.toast("Vote retiré."); }
      else { await ref.set({ contest: month, uid: C.user.uid, entry: entryId, createdAt: C.FieldValue.serverTimestamp() }); C.toast(cur ? "Vote déplacé ♥" : "Vote enregistré ♥ (un seul vote par mois, tu peux le changer)", "ok"); }
      await load(true);
    } catch (ex) { C.toast("Vote impossible : " + ex.message, "err"); }
    busy = false; render(); document.dispatchEvent(new CustomEvent("ma:contest"));
  }
  async function reportEntry(id) {
    if (!C.requireLogin()) return;
    const en = entries.find((x) => x.id === id); if (!en) return;
    const reason = window.MAReport ? await window.MAReport.ask("cette participation") : "other"; if (!reason) return;
    try {
      await C.db.collection("contest_reports").doc(id + "_" + C.user.uid).set({ entryId: id, title: String(en.carName || en.caption || "Participation").slice(0, 80), ownerUid: en.uid, reporter: (C.pilotName ? C.pilotName() : "Pilote").slice(0, 40), reporterUid: C.user.uid, reason, status: "open", createdAt: C.FieldValue.serverTimestamp() });
      C.toast("Merci, la participation a été signalée à la modération.", "ok");
    } catch (ex) { C.toast("Signalement impossible : " + ex.message, "err"); }
  }
  function lightbox(src, cap) {
    const o = document.createElement("div"); o.className = "lightbox"; o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true"); o.setAttribute("aria-label", "Photo");
    o.innerHTML = `<button type="button" class="lightbox-x" aria-label="Fermer">×</button>${String(src).split("|").map((u) => `<img src="${C.esc(C.safeUrl(u) || "")}" alt="${C.esc(cap || "")}">`).join("")}${cap ? `<p>${C.esc(cap)}</p>` : ""}`;
    if (String(src).includes("|")) o.classList.add("multi");
    const close = () => { o.remove(); document.removeEventListener("keydown", key); };
    const key = (e) => { if (e.key === "Escape") close(); };
    o.addEventListener("click", close); document.addEventListener("keydown", key); document.body.appendChild(o); o.querySelector("button").focus();
  }

  /** aperçu léger pour la bulle de l'accueil : concours du moment et participations (les votes ne sont lus qu'à l'ouverture) */
  async function peek() {
    const all = await C.db.collection("contests").limit(60).get(), c = featured(all.docs.map((d) => Object.assign({ id: d.id }, d.data())));
    if (!c) return { contest: null, entries: [] };
    const s = await C.db.collection("contest_entries").where("contest", "==", c.id).where("status", "==", "approved").limit(300).get().catch(() => null);
    return { contest: c, entries: s ? s.docs.map((d) => Object.assign({ id: d.id }, d.data())).sort((a, b) => tsMs(b.createdAt) - tsMs(a.createdAt)) : [] };
  }
  window.MA.register("Contest", { peek, load, vote, report: reportEntry, photosOf, endText, openForm: () => { formOpen = true; }, state: () => ({ contest, entries, mine, vote: myVote(), tally: tally(), open: !!contest && contest.status === "open" }) });

  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = Object.create(ctx);
    ctx.Router.register("play", { enter: async (p) => {
      if (p.tab !== "concours" && p.tab !== "communautaires") return;
      render();
      try { await load(true); } catch (e) { err = "Concours indisponible : " + e.message; loadedAt = Date.now(); }
      render();
    } });
    document.addEventListener("ma:auth", () => { loadedAt = 0; mine = null; if (ctx.Router.is("play", { tab: "concours" }) || ctx.Router.is("play", { tab: "communautaires" })) { render(); load(true).then(render); } });
    document.addEventListener("submit", (e) => { if (e.target.id === "contest-form") submit(e); });
    document.addEventListener("click", async (e) => {
      const t = e.target;
      if (t.closest("[data-contest-form]")) { formWin(); return; }
      const v = t.closest("[data-vote]"); if (v) { vote(v.dataset.vote); return; }
      const rb = t.closest("[data-report]");
      if (rb && rb.closest("#contest-root")) { reportEntry(rb.dataset.report); return; }
      const ph = t.closest("[data-photo]"); if (ph && ph.closest("#contest-root, #cc-root")) { lightbox(ph.dataset.photo, ph.dataset.cap); return; }
      if (t.closest("[data-contest-del]") && mine && await window.MA.confirm("Retirer ta photo du concours ?", { ok: "Retirer" })) { try { await C.db.collection("contest_entries").doc(mine.id).delete(); mine = null; await load(true); render(); } catch (ex) { C.toast("Suppression impossible : " + ex.message, "err"); } return; }
      if (t.closest("[data-contest-open]")) { try { await window.MAGameAPI.call("adminContest", { action: "open" }); C.toast("Concours lancé.", "ok"); await load(true); render(); } catch (ex) { C.toast(ex.message, "err"); } }
    });
  });
})();
