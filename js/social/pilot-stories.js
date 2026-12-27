/**
 * MOTORAUTO — stories des pilotes (12 h, 24 h ou 2 jours) : bulles de l'accueil, lecture, vues, suppression et ménage.
 *   stories/{id}              { uid, name, avatar, kind: "img" | "vid", u, p, o, fit, bg: [c1, c2], dur, alt, hours, aud, to, createdAt, expiresAt }
 *     aud « all » : tous les pilotes connectés ; « fol » : seulement les abonnés du pilote au moment de la publication (leurs identifiants sont dans « to »)
 *     aud « moto » : story MOTORAUTO, publiée par un administrateur ; name et avatar sont ceux choisis pour la bulle, durée de 1 à 31 jours, visible aussi sans compte
 *     share (facultatif) : post, voiture, carte, pack, chrono ou story posé dessus, à toucher pour l'ouvrir (js/social/story-share.js)
 *     poll (facultatif) { q, o, y } : sondage posé sur la story, votes dans stories/{id}/votes/{uid} (js/social/polls.js)
 *   stories/{id}/views/{uid}  { uid, name, avatar, at }   lisible seulement par l'auteur de la story
 * Photo : une seule image 1080 × 1920 déjà composée. Vidéo : le fichier + son aperçu (p) + un calque transparent (o) pour les textes et images ; « fit » donne sa place.
 * Une story expirée n'est plus jamais affichée ; elle est effacée (fichiers compris) par la fonction cleanStories ou, à défaut, à la visite suivante de son auteur ou d'un admin.
 * L'écran de création est dans js/social/story-maker.js (chargé à la demande).
 */
(function () {
  "use strict";
  const SEEN = "ma_pstories", STO = /^https:\/\/firebasestorage\.googleapis\.com\//;
  let C = null, all = [], at = 0, busy = null, off = 0, cleaned = "";
  const views = new Map(), react = new Map(), EMO = ["❤️", "🔥", "😍", "😂", "👏", "😮"];
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s), esc = (s) => C.esc(String(s == null ? "" : s));
  const med = (u) => (STO.test(String(u || "")) ? C.safeUrl(u) : "") || "", me = () => (C.user ? C.user.uid : "");
  const ms = (t) => (t && t.toMillis ? t.toMillis() : t instanceof Date ? t.getTime() : typeof t === "number" ? t : 0);
  const now = () => Date.now() + off, num = (v, a, b, d) => { const n = Number(v); return isFinite(n) ? Math.max(a, Math.min(b, n)) : d; };
  const colour = (c, d) => (/^#[0-9a-f]{6}$/i.test(String(c || "")) ? c : d);
  const seen = () => { try { return JSON.parse(localStorage.getItem(SEEN) || "{}") || {}; } catch (_) { return {}; } };
  const eye = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  const bin = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13M10 11v5M14 11v5"/></svg>';
  const plane = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 3L10.500 13.500M21 3l-6.500 18-4-7.500L3 9.500z"/></svg>';
  const flag = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V4h11l-1.500 4L16 12H5"/></svg>';
  const span = (d) => { const m = Math.max(1, Math.round(d / 60000)); return m < 60 ? m + " min" : m < 2880 ? Math.floor(m / 60) + " h" : Math.floor(m / 1440) + " j"; };

  /** décalage entre l'horloge de l'appareil et celle du serveur : les règles refusent une date de fin fantaisiste */
  async function clock() {
    try { const t0 = Date.now(), r = await fetch(location.pathname, { method: "HEAD", cache: "no-store" }), d = Date.parse(r.headers.get("date") || ""); if (d) { const x = d - (t0 + Date.now()) / 2; off = Math.abs(x) > 90000 ? x : 0; } } catch (_) { off = 0; }
    return now();
  }
  const keep = (d) => { const s = Object.assign({ id: d.id }, d.data()); s.t = ms(s.createdAt) || Date.now(); s.end = ms(s.expiresAt); return s; };
  async function load(force) {
    if (!C) return;
    if (!force && Date.now() - at < 60000) return;
    if (busy) return busy;
    const uid = me();
    // trois lectures : publiques, réservées aux abonnés dont je fais partie, les miennes (chacune vérifiable par les règles, sans index à créer)
    const col = C.db.collection("stories"), get = (q) => q.get().then((s) => s.docs, (e) => { console.warn("Stories :", e && e.message); return []; });
    busy = Promise.all([get(col.where("aud", "==", "moto").limit(60))].concat(uid ? [get(col.where("aud", "==", "all").limit(300)), get(col.where("to", "array-contains", uid).limit(200)), get(col.where("uid", "==", uid).limit(60))] : []))
      .then((r) => { if (me() !== uid) return; const m = new Map(); r.forEach((l) => l.forEach((d) => m.set(d.id, keep(d)))); all = Array.from(m.values()); at = Date.now(); if (uid) clean(); })
      .catch(() => { at = Date.now(); }).then(() => { busy = null; });
    return busy;
  }
  const moto = (s) => s.aud === "moto", gk = (s) => (moto(s) ? "m:" + String(s.name || "").trim().toLowerCase() : s.uid);   // les stories MOTORAUTO du même nom partagent une bulle
  /** stories encore valables, regroupées par pilote : la mienne, puis celles que je n'ai pas vues, puis les plus récentes */
  function groups(off) {
    const by = new Map(), S = seen(), t = now();
    all.filter((s) => moto(s) === !!off && s.end > t && med(s.u) && !(window.MABlocks && window.MABlocks.has(s.uid))).sort((a, b) => a.t - b.t).forEach((s) => { const k = gk(s); if (!by.has(k)) by.set(k, []); by.get(k).push(s); });
    return Array.from(by.entries()).map(([uid, l]) => ({ uid, l, own: !!uid && uid === me(), last: l[l.length - 1].t, name: l[l.length - 1].name || T("Pilote"), avatar: l[l.length - 1].avatar, seen: (S[uid] || 0) >= l[l.length - 1].t }))
      .sort((a, b) => b.own - a.own || a.seen - b.seen || b.last - a.last);
  }
  function mark(s) {
    const S = seen(), g = gk(s); if ((S[g] || 0) >= s.t) return; if (C.user) { const live = new Set(all.map(gk)); Object.keys(S).forEach((k) => { if (!live.has(k)) delete S[k]; }); } S[g] = s.t;
    try { localStorage.setItem(SEEN, JSON.stringify(S)); } catch (_) { /* ignoré */ }
    if (!all.some((x) => gk(x) === g && x.t > s.t)) document.querySelectorAll(".hs-b").forEach((b) => { if (b.dataset.story === "p:" + g) b.classList.add("seen"); });
    if (me() && s.uid !== me()) C.db.collection("stories").doc(s.id).collection("views").doc(me()).set({ uid: me(), name: C.pilotName().slice(0, 40), avatar: String((C.profile && C.profile.avatar) || "").slice(0, 500), at: C.FieldValue.serverTimestamp() }).catch(() => {});
  }
  const count = (s) => { const l = views.get(s.id); return l ? l.length + " " + T(l.length > 1 ? "vues" : "vue") : T("Vues"); };
  async function readViews(s) {
    try { const r = await C.db.collection("stories").doc(s.id).collection("views").limit(300).get(); views.set(s.id, r.docs.map((d) => Object.assign({ uid: d.id }, d.data())).sort((a, b) => ms(b.at) - ms(a.at))); } catch (_) { return; }
    document.querySelectorAll("[data-ps-views]").forEach((b) => { if (b.dataset.psViews === s.id) b.lastElementChild.textContent = count(s); });
  }

  /** sondage d'une story, tel que l'attend js/social/polls.js ; il finit avec la story */
  const pollOf = (s) => { const p = s && s.poll; if (!p || !Array.isArray(p.o) || p.o.length < 2) return null; const o = p.o.slice(0, 4).map(String); return { q: String(p.q || ""), o, v: window.MAPolls.votes(s, o.length), end: s.end - off, own: s.uid === me(), style: `top:${num(p.y, 20, 68, 58)}%` }; };

  // ------------------------------------------------------------------ lecture
  function slide(s) {
    const own = s.uid === me(), pl = pollOf(s), f = s.fit || {}, c1 = colour(s.bg && s.bg[0], "#14303a"), c2 = colour(s.bg && s.bg[1], "#060d10"), u = med(s.u), alt = esc(s.alt || T("Story de") + " " + (s.name || T("Pilote")));
    const w = num(f.w, 1, 1e4, 1080) / 10.8, place = `width:${w.toFixed(3)}%;left:${(num(f.x, -4000, 5000, 540) / 10.8).toFixed(3)}%;top:${(num(f.y, -6000, 8000, 960) / 19.2).toFixed(3)}%;transform:translate(-50%,-50%) rotate(${num(f.r, -720, 720, 0).toFixed(2)}deg) scale(${num(f.s, .05, 20, 1).toFixed(4)})`;
    const inner = s.kind === "vid" ? `<video src="${esc(u)}" style="${place}"${med(s.p) ? ` poster="${esc(med(s.p))}"` : ""} ${f.m ? " data-mute" : ""} playsinline preload="auto" aria-label="${alt}"></video>${med(s.o) ? `<img class="sp-full" src="${esc(med(s.o))}" alt="">` : ""}` : `<img class="sp-full" src="${esc(u)}" alt="${alt}" draggable="false">`;
    const low = own ? `<button type="button" class="st-btn ghost" data-ps-views="${esc(s.id)}">${eye}<span>${count(s)}</span></button><span class="sp-gap"></span><!--s--><button type="button" class="sp-ic" data-ps-del="${esc(s.id)}" aria-label="${T("Supprimer cette story")}">${bin}</button>`
      : moto(s) ? `<span class="sp-gap"></span><!--s-->${C.isAdmin ? `<button type="button" class="sp-ic" data-ps-del="${esc(s.id)}" aria-label="${T("Supprimer cette story")}">${bin}</button>` : ""}`
      : `<div data-noicons data-no-icons class="sp-emo${react.has(s.id) ? " done" : ""}" role="group" aria-label="${T("Réagir à la story")}">${EMO.map((e) => `<button type="button" data-ps-emo="${e}" data-id="${esc(s.id)}" aria-label="${T("Réagir avec")} ${e}"${react.get(s.id) === e ? ' class="on"' : ""}>${e}</button>`).join("")}</div>
        <form class="sp-say" data-ps-say="${esc(s.id)}"><input type="text" maxlength="500" enterkeyhint="send" autocomplete="off" placeholder="${T("Répondre à")} ${esc(s.name || T("Pilote"))}" aria-label="${T("Répondre à la story")}"><button type="submit" class="sp-ic sp-go" aria-label="${T("Envoyer")}">${plane}</button><!--s-->${C.isAdmin ? `<button type="button" class="sp-ic" data-ps-del="${esc(s.id)}" aria-label="${T("Supprimer cette story")}">${bin}</button>` : ""}<button type="button" class="sp-ic" data-ps-flag="${esc(s.id)}" aria-label="${T("Signaler cette story")}">${flag}</button></form>`;
    const send = s.aud === "fol" && !own ? "" : `<button type="button" class="sp-ic" data-ps-share="${esc(s.id)}" aria-label="${T("Partager cette story")}">${plane}</button>`;
    return { cls: "sp", wait: true, img: s.kind === "vid" ? med(s.p) : u, ms: s.kind === "vid" ? num(s.dur, 1, 61, 15) * 1000 : pl ? 10000 : s.share ? 8000 : 6000, sub: (moto(s) && !own ? "" : span(now() - s.t)) + (own ? " · " + T("encore") + " " + span(s.end - now()) : "") + (s.aud === "fol" ? " · " + T("Abonnés") : moto(s) && own ? " · MOTORAUTO" : ""),
      on: () => { mark(s); if (own) readViews(s); if (pl && !own) window.MAPolls.load("story", s.id); }, html: `<div class="sp-box" style="background:linear-gradient(170deg,${c1},${c2})">${inner}${window.MAStoryShare.html(s.share, s.id)}${pl ? window.MAPolls.html("story", s.id, pl) : ""}<span class="ld sp-ld" aria-hidden="true"><svg viewBox="-105 -105 210 210"><use href="#ma-rotor-p"/></svg></span></div><div class="sp-low${own || moto(s) ? "" : " rep"}">${low.replace("<!--s-->", send)}</div>` };
  }
  /** réponse ou réaction : un message privé à l'auteur, avec la story en vignette (affichée par js/chat/tk-view.js) */
  async function answer(id, text) {
    const s = all.find((x) => x.id === id); if (!s || !text) return false;
    if (C.MA.mute && C.MA.mute.active && C.MA.mute.active()) { C.toast(C.MA.mute.message(), "err"); return false; }
    try {
      if (window.MALazy) await window.MALazy.load("chat"); const K = window.MATalkKit; if (!K || !K.C) throw new Error("chat");
      await K.room({ type: "private", id: s.uid }).send({ text, share: { k: "story", id: s.id, n: String(s.name || "").slice(0, 40), x: String(s.alt || "").replace(/\s+/g, " ").slice(0, 120), i: String(med(s.kind === "vid" ? s.p : s.u)).slice(0, 800) } }); return true;
    } catch (_) { C.toast(T("Message non envoyé."), "err"); return false; }
  }
  const over = (cls, txt) => { const c = document.querySelector(".sty-card"); if (!c) return; const i = document.createElement("span"); i.className = cls; i.dataset.noicons = i.dataset.noIcons = ""; i.textContent = txt; if (cls === "sp-ok") i.setAttribute("role", "status"); c.appendChild(i); setTimeout(() => i.remove(), 1700); };
  async function emoji(b) {
    const id = b.dataset.id, e = b.dataset.psEmo; if (react.has(id)) return;
    const paint = () => document.querySelectorAll(".sp-emo button").forEach((x) => { if (x.dataset.id === id) { x.classList.toggle("on", react.get(id) === x.dataset.psEmo); x.parentElement.classList.toggle("done", react.has(id)); } });
    react.set(id, e); paint(); over("sp-fly", e);
    if (!(await answer(id, e))) { react.delete(id); paint(); }
  }
  async function reply(f) {
    const inp = f.querySelector("input"), go = f.querySelector(".sp-go"), text = inp.value.trim(); if (!text || go.disabled) return;
    go.disabled = true; const ok = await answer(f.dataset.psSay, text); go.disabled = false;
    if (ok) { inp.value = ""; inp.blur(); over("sp-ok", T("Réponse envoyée")); }
  }
  const from = (g) => { const S = seen()[g.uid] || 0, i = g.l.findIndex((s) => s.t > S); return i < 0 ? 0 : i; }, pages = (g) => { const t = now(); return g.l.filter((s) => s.end > t && all.includes(s)).map(slide); };
  /** bulles MOTORAUTO publiées par un administrateur */
  const official = () => groups(true).map((g) => { const f = g.l[from(g)]; return { id: "p:" + g.uid, seen: g.seen, title: g.name, label: g.name, sub: "", thumb: C.avatarImg(g.avatar, "hs-av"), first: med(f.kind === "vid" ? f.p : f.u), start: () => from(g), slides: async () => pages(g) }; });
  const items = () => groups().map((g) => ({ id: "p:" + g.uid, pilot: true, own: g.own, seen: g.seen, href: g.own ? "" : "#/pilote/" + encodeURIComponent(g.uid), title: g.own ? T("Ma story") : g.name, label: g.own ? T("Ma story") : g.name, sub: "", thumb: C.avatarImg(g.avatar, "hs-av"), first: (() => { const S = seen()[g.uid] || 0, s = g.l.find((x) => x.t > S) || g.l[0]; return med(s.kind === "vid" ? s.p : s.u); })(),
    start: () => { const S = seen()[g.uid] || 0, i = g.l.findIndex((s) => s.t > S); return i < 0 ? 0 : i; }, slides: async () => { const t = now(); return g.l.filter((s) => s.end > t && all.includes(s)).map(slide); } }));

  // ------------------------------------------------------------------ suppression et ménage
  async function erase(s) {
    const ref = C.db.collection("stories").doc(s.id), files = [s.u, s.p, s.o].concat(moto(s) ? s.avatar : []).filter((u) => STO.test(String(u || "")));
    if (C.storage && C.storage.refFromURL) await Promise.all(files.map((u) => { try { return C.storage.refFromURL(u).delete().catch(() => {}); } catch (_) { return null; } }));
    for (const k of s.poll ? ["views", "votes"] : ["views"]) try { const v = await ref.collection(k).limit(400).get(); if (v.docs.length) { const b = C.db.batch(); v.docs.forEach((d) => b.delete(d.ref)); await b.commit(); } } catch (_) { /* déjà parties */ }
    await ref.delete();
  }
  async function clean() {   // une fois par session : mes stories expirées, et toutes celles des autres si je suis admin
    if (cleaned === me()) return; cleaned = me();
    try {
      const t = Date.now() - 60000, col = C.db.collection("stories"), s = await (C.isAdmin ? col.where("expiresAt", "<", new Date(t)).limit(40) : col.where("uid", "==", me()).limit(60)).get();
      for (const x of s.docs.map(keep)) if (x.end && x.end < t) await erase(x).catch(() => {});
    } catch (_) { /* facultatif */ }
  }
  async function remove(id) {
    const s = all.find((x) => x.id === id); window.MAStories.close();
    if (!s || !(await C.MA.confirm(T("Supprimer cette story ?"), { ok: T("Supprimer"), danger: true }))) return;
    try { await erase(s); all = all.filter((x) => x !== s); fire(); C.toast(T("Story supprimée."), "ok"); } catch (e) { C.toast(T("Suppression refusée : ") + (e && e.message), "err"); }
  }
  /** suppression depuis un signalement (administration) */
  async function removeById(id) { const d = await C.db.collection("stories").doc(id).get(); if (d.exists) await erase(keep(d)); all = all.filter((x) => x.id !== id); fire(); }
  const fire = () => document.dispatchEvent(new CustomEvent("ma:pstories"));
  function showViews(id) {
    const l = views.get(id) || []; window.MAStories.close();
    window.MAPosts.sheet(T("Vu par"), l.length ? `<ul class="sp-views">${l.map((v) => `<li><a href="#/pilote/${encodeURIComponent(v.uid)}" data-po-close>${C.avatarImg(v.avatar, "po-av")}<b>${esc(v.name || T("Pilote"))}</b><small>${ms(v.at) ? esc(span(now() - ms(v.at))) : ""}</small></a></li>`).join("")}</ul>` : `<p class="sp-none">${T("Personne n'a encore vu cette story.")}</p>`);
  }
  async function openOne(id) {
    try { const d = await C.db.collection("stories").doc(id).get(); const s = d.exists ? keep(d) : null; if (!s || s.end < now()) { C.toast(T("Cette story n'existe plus."), "err"); return; } if (!all.some((x) => x.id === id)) all.push(s); window.MAStories.open([{ id: "p:" + gk(s), href: moto(s) ? "" : "#/pilote/" + encodeURIComponent(s.uid), title: s.name || T("Pilote"), thumb: C.avatarImg(s.avatar, "hs-av"), slides: async () => [slide(s)] }], 0); } catch (_) { C.toast(T("Cette story n'existe plus, ou elle est réservée aux abonnés."), "err"); }
  }
  function share(id) { const s = all.find((x) => x.id === id); window.MAStories.close(); if (s) window.MAShareSheet.open({ kind: "story", id: s.id, name: s.name, text: s.alt, img: s.aud === "fol" ? "" : med(s.kind === "vid" ? s.p : s.u), share: s.aud === "fol" ? null : window.MAStoryShare.of.story(s) }); }

  // ------------------------------------------------------------------ bouton « + » : story ou post
  const IC = { story: '<circle cx="12" cy="12" r="8.500" stroke-dasharray="4.200 2.600"/><path d="M12 8.500v7M8.500 12h7"/>', post: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M7 16l3.500-3.500 2.500 2.500 2-2 2.500 3"/><circle cx="9" cy="8.800" r="1.300"/>' };
  function choose() {
    if (!C.user) { C.requireLogin(); return; }
    if (C.MA.mute && C.MA.mute.active && C.MA.mute.active()) { C.toast(C.MA.mute.message(), "err"); return; }
    if (window.MALazy) window.MALazy.load("story");
    const big = (attr, ic, t, d) => `<button type="button" class="add-c" ${attr}><i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ic}</svg></i><span><b>${t}</b><small>${d}</small></span></button>`;
    window.MAPosts.sheet(T("Ajouter"), `<div class="add-l">${big("data-story-new", IC.story, T("Story"), T("Photo, vidéo, texte, carte, voiture… Disparaît après 12 h, 24 h ou 2 jours."))}${big("data-post-new", IC.post, T("Post"), T("Photos, vidéo, pensée, carte, chrono… Reste dans le fil."))}</div>`);
  }
  async function create() {
    window.MAPosts.closeSheet(); if (!C.user) { C.requireLogin(); return; }
    if (window.MALazy) await window.MALazy.load("story");
    if (window.MAStoryMaker) window.MAStoryMaker.open(); else C.toast(T("Chargement impossible : vérifie ta connexion."), "err");
  }
  function published(s) { all.push(Object.assign(s, { t: now(), end: ms(s.expiresAt) })); fire(); if (C.Router.is("home")) window.scrollTo({ top: 0, behavior: "smooth" }); else C.Router.go("/");
    setTimeout(() => { const b = Array.from(document.querySelectorAll(".hs-b")).find((x) => x.dataset.story === "p:" + gk(s)), h = b && b.parentElement; if (h) h.scrollTo({ left: b.offsetLeft - (h.clientWidth - b.offsetWidth) / 2, behavior: "smooth" }); }, 350); }

  window.MA.register("PilotStories", { load, items, official, published, clock, removeById, openOne });
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx; const one = (id) => all.find((x) => x.id === id), col = () => C.db.collection("stories");
    window.MAPolls.source("story", { get: (id) => pollOf(one(id)), ref: (id) => col().doc(id), vote: (id, u) => col().doc(id).collection("votes").doc(u), step: (id, i, n) => { const s = one(id); if (s) s["v" + i] = Math.max(0, (Number(s["v" + i]) | 0) + n); } });
    // lien partagé #/story/… : l'accueil s'affiche, puis la story par-dessus
    ctx.Router.register("story", { guard: (p) => { setTimeout(() => Promise.resolve(C.authReady).catch(() => null).then(() => openOne(p.id)), 500); return "/"; } });
    document.addEventListener("ma:auth", () => { all = []; at = 0; views.clear(); react.clear(); });
    document.addEventListener("submit", (e) => { const f = e.target.closest && e.target.closest("[data-ps-say]"); if (f) { e.preventDefault(); reply(f); } });
    document.addEventListener("ma:blocks", fire);
    document.addEventListener("click", (e) => {
      const t = e.target, on = (a) => t.closest && t.closest("[" + a + "]"); let b;
      if (on("data-add-new")) choose(); else if (on("data-story-new")) create(); else if ((b = on("data-ps-emo"))) emoji(b);
      else if ((b = on("data-ps-del"))) remove(b.dataset.psDel); else if ((b = on("data-ps-views"))) showViews(b.dataset.psViews); else if ((b = on("data-ps-open"))) openOne(b.dataset.psOpen); else if ((b = on("data-ps-share"))) share(b.dataset.psShare);
      else if ((b = on("data-ps-flag"))) { const s = all.find((x) => x.id === b.dataset.psFlag); window.MAStories.close(); if (s) window.MAPosts.report({ path: "stories/" + s.id, id: s.id, uid: s.uid, name: s.name, text: s.alt || (s.kind === "vid" ? "Story vidéo" : "Story photo"), what: "story" }); }
    });
  });
})();
