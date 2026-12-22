/**
 * MOTORAUTO — fil d'actualité.
 *   feed/{auto}          { type: member|car|record|catalog|event, uid, pilot, avatar, text, link, createdAt }
 */
(function () {
  "use strict";
  let C = null;
  const FEED_ICON = { member: "🧑‍✈️", car: "🚗", record: "🏁", catalog: "📖", event: "📅" };
  const KIND_LABEL = { circuit: "Journée circuit", rassemblement: "Rassemblement", balade: "Balade / road trip", salon: "Salon, course ou événement officiel", autre: "Autre" };
  const MONTHS = ["JAN", "FÉV", "MAR", "AVR", "MAI", "JUN", "JUI", "AOÛ", "SEP", "OCT", "NOV", "DÉC"];
  const tsMs = (t) => (t && t.toMillis ? t.toMillis() : t && t.seconds ? t.seconds * 1000 : typeof t === "number" ? t : Date.now());

  function ago(ms) {
    const s = Math.max(1, Math.round((Date.now() - ms) / 1000));
    if (s < 60) return "à l'instant";
    if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
    if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
    if (s < 86400 * 30) return `il y a ${Math.floor(s / 86400)} j`;
    return new Date(ms).toLocaleDateString("fr-FR");
  }

  // ------------------------------------------------------------------ fil
  let feedCache = { list: [], at: 0 }, feedShown = 12, feedMode = "all", followSet = null, followFor = null;
  async function loadFollowing() {
    if (!C.user) return new Set();
    if (followSet && followFor === C.user.uid) return followSet;
    const s = await C.db.collection("users").doc(C.user.uid).collection("following").limit(300).get();
    followSet = new Set(s.docs.map((d) => d.id)); followFor = C.user.uid; return followSet;
  }
  async function loadFeed(force) {
    if (!force && Date.now() - feedCache.at < 20000) return feedCache.list;
    const s = await C.db.collection("feed").orderBy("createdAt", "desc").limit(feedMode === "follow" ? 150 : 60).get();
    feedCache = { list: s.docs.map((d) => Object.assign({ id: d.id }, d.data())), at: Date.now() };
    return feedCache.list;
  }
  function feedItemHtml(f, soc) {
    const esc = C.esc, link = f.link ? String(f.link) : "";
    const safeLink = /^#\/[\w\-/%.]*$/.test(link) ? link : "";
    const inner = `${f.avatar ? `<img class="feed-avatar" src="${esc(C.safeUrl(f.avatar) || "")}" alt="" data-fallback="avatar">` : `<span class="feed-ico" aria-hidden="true">${FEED_ICON[f.type] || "🔔"}</span>`}
      <span class="feed-text"><b>${esc(f.pilot || "MOTORAUTO")}</b> ${esc(f.text)}<span class="feed-when">${FEED_ICON[f.type] || ""} ${ago(tsMs(f.createdAt))}</span></span>`;
    const item = safeLink ? `<a class="feed-item" href="${safeLink}">${inner}</a>` : `<div class="feed-item">${inner}</div>`;
    // sous la publication : réactions et réponses (liste complète du fil seulement, pas l'aperçu de l'accueil)
    return soc && f.id ? `<div class="feed-entry">${item}<div class="feed-soc" data-fid="${esc(f.id)}" data-uid="${esc(f.uid || "")}"></div></div>` : item;
  }
  /** « Pour toi » : mes alertes de liste de souhaits (Carte du jour, cartes dispos chez d'autres pilotes, échanges proposés) */
  let wishUnsub = null;
  const wishAlerts = () => (C.user && C.MA && C.MA.notif && C.MA.notif.items ? C.MA.notif.items() : []).filter((n) => /souhait/i.test(String(n.text || ""))).slice(0, 5);
  function paintWish() {
    const box = document.getElementById("feed-list"); if (!box) return;
    let w = document.getElementById("feed-wish");
    const list = wishAlerts();
    if (!list.length) { if (w) w.remove(); return; }
    if (!w) { w = document.createElement("div"); w.id = "feed-wish"; w.className = "feed-wish"; box.parentNode.insertBefore(w, box); }
    const esc = C.esc;
    w.innerHTML = `<h3 class="feed-wish-h">⭐ Pour toi · tes souhaits</h3>` + list.map((n) => {
      const link = /^#\/[\w\-/%.]*$/.test(String(n.link || "")) ? n.link : "#/souhaits";
      return `<a class="feed-item feed-wish-item${n.read ? "" : " unread"}" href="${esc(link)}"><span class="feed-ico" aria-hidden="true">${/^🎴/.test(n.text) ? "🎴" : "⭐"}</span><span class="feed-text">${esc(String(n.text).replace(/^[⭐🎴]\s*/u, ""))}<span class="feed-when">${ago(tsMs(n.createdAt))}</span></span></a>`;
    }).join("");
  }
  async function renderFeed() {
    const box = document.getElementById("feed-list");
    if (!box) return;
    box.innerHTML = `<div class="skel-wrap" aria-busy="true"><i class="skel" style="height:64px"></i><i class="skel" style="height:64px"></i><i class="skel" style="height:64px;width:70%"></i></div>`;
    try {
      document.querySelectorAll("[data-feed-mode]").forEach((b) => { b.classList.toggle("active", b.dataset.feedMode === feedMode); b.setAttribute("aria-selected", String(b.dataset.feedMode === feedMode)); });
      let list = await loadFeed(true);
      if (feedMode === "follow") {
        if (!C.user) { box.innerHTML = `<div class="empty-note">Connecte-toi pour voir l'actualité des pilotes que tu suis.</div>`; document.getElementById("feed-more").hidden = true; return; }
        const f = await loadFollowing(); list = list.filter((x) => x.uid && f.has(x.uid));
        if (!list.length) { box.innerHTML = `<div class="empty-note">${f.size ? "Les pilotes que tu suis n'ont rien publié récemment." : "Tu ne suis encore personne : abonne-toi depuis un profil de pilote."}</div>`; document.getElementById("feed-more").hidden = true; return; }
      }
      box.innerHTML = list.length ? list.slice(0, feedShown).map((x) => feedItemHtml(x, true)).join("") : `<div class="empty-note">Rien pour l'instant : ajoute une voiture ou un chrono pour lancer l'actualité.</div>`;
      document.getElementById("feed-more").hidden = list.length <= feedShown;
      if (window.MAFeedSocial) window.MAFeedSocial.hydrate(box);
      paintWish();
      if (!wishUnsub && C.MA && C.MA.notif && C.MA.notif.onChange) wishUnsub = C.MA.notif.onChange(paintWish);
    } catch (e) { box.innerHTML = `<div class="empty-note error">Fil indisponible.</div>`; }
  }
  async function renderHomeFeed() {
    const box = document.getElementById("home-feed");
    if (!box) return;
    try {
      const list = await loadFeed();
      box.innerHTML = list.length ? list.slice(0, 6).map((x) => feedItemHtml(x, false)).join("") : `<div class="empty-note">Rien pour l'instant. Les nouveaux pilotes, voitures et records apparaîtront ici.</div>`;
    } catch (e) { box.innerHTML = `<div class="empty-note error">Actualité indisponible.</div>`; }
  }
  async function postFeed(type, text, link) {
    if (!C || !C.user) return;
    try {
      await C.db.collection("feed").add({
        type, uid: C.user.uid, pilot: C.pilotName().slice(0, 40), avatar: String((C.profile && C.profile.avatar) || "").slice(0, 400),
        text: String(text).slice(0, 160), link: String(link || "").slice(0, 160), createdAt: C.FieldValue.serverTimestamp()
      });
      feedCache.at = 0;
    } catch (e) { console.warn("Fil : publication impossible :", e.message); }
  }

  window.MACommunity = { postFeed: (t, x, l) => postFeed(t, x, l), ago, tsMs };

  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    document.addEventListener("ma:feed", (e) => postFeed(e.detail.type, e.detail.text, e.detail.link));
    ctx.Router.register("home", { enter: () => { renderHomeFeed(); } });
    ctx.Router.register("community", { enter: (p) => {
      if (p.tab === "fil") { feedShown = 12; renderFeed(); }
    } });
    document.addEventListener("click", (e) => {
      const fm = e.target.closest("[data-feed-mode]");
      if (fm) { feedMode = fm.dataset.feedMode; feedShown = 12; renderFeed(); return; }
      const t = e.target.closest("[data-action], [data-ev]");
      if (!t) return;
      if (t.dataset.action === "feed-more") { feedShown += 12; renderFeed(); }
      else if (t.dataset.ev === "profile") ctx.openProfile(t.dataset.uid);
    });
  });
})();
