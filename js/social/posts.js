/**
 * MOTORAUTO — posts des pilotes : fil de l'accueil, page d'un post (#/post/:id), posts d'un pilote (#/posts/:uid) et posts enregistrés.
 *   posts/{id}            { uid, name, avatar, type, text, media:[{u,w,h}], video:{u,w,h,p}, bg, data, nLikes, nCom, createdAt }
 *   post_likes/{id_uid}   { post, uid, createdAt }                 post_comments/{cid} { post, owner, uid, name, avatar, text, createdAt }
 *   users/{uid}/saved_posts/{id} { at }                            (privé)
 * type : photo · video · thought (pensée) · card · pack · lap (chrono) · car (fiche).
 * Les identifiants commencent par un temps inversé : trier par identifiant = du plus récent au plus ancien, sans index à créer.
 * L'écran de publication est dans js/social/post-composer.js.
 */
(function () {
  "use strict";
  const PAGE = 8, GRID = 30, STO = /^https:\/\/firebasestorage\.googleapis\.com\//;
  const REASONS = [["insulte", "Insultes / harcèlement"], ["spam", "Spam / publicité"], ["illegal", "Contenu choquant ou illégal"], ["perso", "Informations personnelles"], ["autre", "Autre"]];
  let C = null, layer = null;
  const posts = new Map(), liked = new Map(), saved = new Set(); let savedFor = "";
  const feed = { ids: [], last: null, end: false, busy: false, at: 0, err: false };
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  const $ = (id) => document.getElementById(id);
  const esc = (s) => C.esc(String(s == null ? "" : s));
  const nf = (n) => Number(n || 0).toLocaleString("fr-FR");
  const med = (u) => (STO.test(String(u || "")) ? C.safeUrl(u) : "") || "";
  const tsMs = (t) => (t && t.toMillis ? t.toMillis() : t && t.seconds ? t.seconds * 1000 : typeof t === "number" && t > 0 ? t : Date.now());
  const newId = () => String(9999999999999 - Date.now()).padStart(13, "0") + "_" + Array.from({ length: 8 }, () => "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(Math.random() * 36)]).join("");
  const me = () => (C.user ? C.user.uid : "");
  function ago(ms) {
    const m = Math.max(0, Math.round((Date.now() - ms) / 60000));
    if (m < 1) return T("à l'instant"); if (m < 60) return m + " min"; if (m < 1440) return Math.floor(m / 60) + " h"; if (m < 10080) return Math.floor(m / 1440) + " j";
    return new Date(ms).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: Date.now() - ms > 3e10 ? "numeric" : undefined });
  }
  const I = {
    heart: '<path d="M12 20.5s-8-4.700-8-11a4.600 4.600 0 0 1 8-3 4.600 4.600 0 0 1 8 3c0 6.300-8 11-8 11z"/>',
    com: '<path d="M20.500 11.800a8 8 0 0 1-8.500 7.700 9 9 0 0 1-3.300-.6L4 20.500l1.300-4A7.300 7.300 0 0 1 3.500 11.800 8 8 0 0 1 12 4a8 8 0 0 1 8.500 7.800z"/>',
    share: '<path d="M21 3L10.500 13.500M21 3l-6.500 18-4-7.500L3 9.500z"/>', save: '<path d="M6 4h12a1 1 0 0 1 1 1v15.500l-7-5-7 5V5a1 1 0 0 1 1-1z"/>',
    more: '<circle cx="5" cy="12" r="1.300"/><circle cx="12" cy="12" r="1.300"/><circle cx="19" cy="12" r="1.300"/>', play: '<path d="M8 5.500v13l10.500-6.500z"/>', multi: '<rect x="8" y="3" width="13" height="13" rx="3"/><path d="M16 20H6a3 3 0 0 1-3-3V8"/>',
    mute: '<path d="M4 9.500h3.500L12 6v12l-4.500-3.500H4zM16 9.500l5 5M21 9.500l-5 5"/>', sound: '<path d="M4 9.500h3.500L12 6v12l-4.500-3.500H4zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="1.500"/><rect x="13" y="4" width="7" height="7" rx="1.500"/><rect x="4" y="13" width="7" height="7" rx="1.500"/><rect x="13" y="13" width="7" height="7" rx="1.500"/>'
  };
  const svg = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${I[k]}</svg>`;

  // ------------------------------------------------------------------ contenu d'un post selon son type
  const nameOf = (c) => { const b = String(c.brand || ""), m = String(c.model || ""); return [b && m.toLowerCase().startsWith(b.toLowerCase() + " ") ? "" : b, m].filter(Boolean).join(" ").replace(/\s*\(.*$/, ""); };
  /** format d'affichage : celui de l'image, borné pour qu'elle tienne à l'écran ; ce qui dépasse n'est jamais coupé (fond flouté) */
  const ratio = (m) => { const w = Number(m && m.w) || 4, h = Number(m && m.h) || 5; return Math.max(.66, Math.min(2.1, w / h)).toFixed(4); };
  /** la photo remplit-elle exactement le cadre ? (sinon : fond flouté) */
  const fills = (m, a) => { const w = Number(m && m.w), h = Number(m && m.h); return !!(w && h) && Math.abs(w / h / Number(ratio(a)) - 1) < .015; };
  const LOAD = '<span class="ld" aria-hidden="true"><svg viewBox="-105 -105 210 210"><use href="#ma-rotor-p"/></svg></span>';
  const cardOf = (id) => { try { return window.MACards ? window.MACards.cardObj(String(id)) : null; } catch (_) { return null; } };
  const cardEl = (id) => { const c = cardOf(id); if (!c) return `<div class="po-nocard">${T("Carte introuvable")}</div>`; try { return window.MACards.cardHtml(c, { owned: true, count: 0 }); } catch (_) { return `<div class="po-nocard">${esc(nameOf(c))}</div>`; } };
  const label = { card: "a partagé une carte", pack: "a ouvert un pack", lap: "a partagé un chrono", car: "a partagé une fiche", thought: "a partagé une pensée", video: "a partagé une vidéo", photo: "" };
  function body(p) {
    const d = p.data || {};
    if (p.type === "photo") {
      const L = (p.media || []).map((m) => [med(m && m.u), m]).filter((x) => x[0]); if (!L.length) return "";
      return `<div class="po-media" style="aspect-ratio:${ratio(L[0][1])}"><div class="po-car" tabindex="${L.length > 1 ? 0 : -1}">${L.map((x, i) => `<div class="po-sl">${LOAD}${fills(x[1], L[0][1]) ? "" : `<span class="po-blur"><img src="${esc(x[0])}" alt="" aria-hidden="true" loading="lazy" decoding="async" data-fade></span>`}<img class="po-img" src="${esc(x[0])}" alt="${T("Photo")} ${i + 1}" loading="lazy" decoding="async" draggable="false" data-fade></div>`).join("")}</div>
        ${L.length > 1 ? `<span class="po-n" aria-hidden="true">1/${L.length}</span><button type="button" class="po-arr l" data-po-go="-1" aria-label="${T("Photo précédente")}" hidden>‹</button><button type="button" class="po-arr r" data-po-go="1" aria-label="${T("Photo suivante")}">›</button><span class="po-dots" aria-hidden="true">${L.map((_, i) => `<i${i ? "" : ' class="on"'}></i>`).join("")}</span>` : ""}</div>`;
    }
    if (p.type === "video") {
      const v = p.video || {}, u = med(v.u); if (!u) return "";
      return `<div class="po-media po-vid" style="aspect-ratio:${ratio(v)}"><video src="${esc(u)}"${med(v.p) ? ` poster="${esc(med(v.p))}"` : ""} playsinline muted loop preload="none"></video><span class="po-play" aria-hidden="true">${svg("play")}</span><button type="button" class="po-snd" data-po-snd aria-label="${T("Activer le son")}">${svg("mute")}</button><i class="po-prog" aria-hidden="true"></i></div>`;
    }
    if (p.type === "thought") { const t = String(p.text || ""), n = t.length, bg = Math.max(0, Math.min(6, Number(p.bg) | 0)); return `<div class="po-th po-bg${bg} ${n < 60 ? "xl" : n < 150 ? "l" : "m"}"><p>${esc(t)}</p></div>`; }
    if (p.type === "card") return `<div class="po-item"><div class="po-card">${cardEl(d.card)}</div></div>`;
    if (p.type === "pack") { const ids = (Array.isArray(d.cards) ? d.cards : []).slice(0, 12); return `<div class="po-item"><b class="po-t">${esc(d.label || T("Pack"))}</b><div class="po-cards n${Math.min(ids.length, 5)}">${ids.map((id) => `<div class="po-card">${cardEl(id)}</div>`).join("")}</div></div>`; }
    if (p.type === "lap") {
      const c = C.carsById.get(d.carId), im = c && C.safeUrl(c.image);
      return `<a class="po-lap" href="#/classement/chronos">${im ? `<img src="${esc(im)}" alt="" loading="lazy" data-fallback="car">` : ""}<span><small>${esc(d.track)}</small><b>${esc(d.chrono)}</b><em>${esc(d.car)}</em></span></a>`;
    }
    if (p.type === "car") {
      const c = C.carsById.get(d.car); if (!c) return `<div class="po-item"><div class="po-nocard">${T("Fiche introuvable")}</div></div>`;
      const im = C.safeUrl(c.image), s = c.stats || {};
      return `<a class="po-fiche" href="#/voiture/${encodeURIComponent(c.id)}">${im ? `<img src="${esc(im)}" alt="" loading="lazy" data-fallback="car">` : `<i class="po-noimg">${window.MAEmoji && window.MAEmoji.hubArt ? window.MAEmoji.hubArt.vehicules() : ""}</i>`}<span><b>${esc(nameOf(c))}</b><small>${esc([c.years, s.power ? s.power + " ch" : "", s.speed ? s.speed + " km/h" : ""].filter(Boolean).join(" · "))}</small></span></a>`;
    }
    return "";
  }
  const likeTxt = (n) => nf(n) + " " + T("j'aime");
  function acts(p) {
    const on = !!liked.get(p.id), sv = saved.has(p.id), n = Math.max(0, p.nLikes | 0), c = Math.max(0, p.nCom | 0);
    return `<div class="po-acts"><button type="button" class="po-a like${on ? " on" : ""}" data-po-like aria-pressed="${on}" aria-label="${T("J'aime")}">${svg("heart")}</button><button type="button" class="po-a" data-po-com aria-label="${T("Commenter")}">${svg("com")}</button><button type="button" class="po-a" data-po-share aria-label="${T("Partager")}">${svg("share")}</button><button type="button" class="po-a save${sv ? " on" : ""}" data-po-save aria-pressed="${sv}" aria-label="${T("Enregistrer")}">${svg("save")}</button></div>
      ${n ? `<p class="po-likes">${likeTxt(n)}</p>` : ""}${p.type !== "thought" && p.text ? `<p class="po-txt"><b>${esc(p.name || T("Pilote"))}</b> <span>${esc(p.text)}</span></p><button type="button" class="po-link po-more" data-po-more hidden>${T("Voir plus")}</button>` : ""}
      <button type="button" class="po-link" data-po-com>${c ? T(c > 1 ? "Voir les commentaires" : "Voir le commentaire") + " (" + nf(c) + ")" : T("Ajouter un commentaire")}</button>`;
  }
  function html(p) {
    const lb = label[p.type] || "", tag = C.MA && C.MA.admins && C.MA.admins.tag ? C.MA.admins.tag(p.uid) : "";
    return `<article class="po" data-post="${esc(p.id)}"><header class="po-h"><a class="po-who" href="#/pilote/${encodeURIComponent(p.uid)}">${C.avatarImg(p.avatar, "po-av")}<span><b>${esc(p.name || T("Pilote"))}${tag}</b><small>${lb ? T(lb) + " · " : ""}${esc(ago(tsMs(p.createdAt)))}${p.edited ? " · " + T("modifié") : ""}</small></span></a><button type="button" class="po-a po-dot" data-po-menu aria-label="${T("Options du post")}">${svg("more")}</button></header>
      ${body(p)}<div class="po-b">${acts(p)}</div></article>`;
  }
  /** redessine seulement la barre d'actions et le texte (le carrousel et la vidéo ne bougent pas) */
  function repaint(id) { const p = posts.get(id); if (!p) return; document.querySelectorAll(`.po[data-post="${id}"] .po-b`).forEach((b) => { const open = b.classList.contains("open"); b.innerHTML = acts(p); b.classList.toggle("open", open); clampText(b); }); }
  function clampText(b) { const t = b.querySelector(".po-txt"), m = b.querySelector("[data-po-more]"); if (t && m) m.hidden = b.classList.contains("open") || t.scrollHeight <= t.clientHeight + 2; }

  // ------------------------------------------------------------------ lecture
  const keep = (d) => { const p = Object.assign({ id: d.id }, d.data()); posts.set(p.id, p); return p; };
  const hidden = (p) => !!(window.MABlocks && window.MABlocks.has(p.uid));
  async function mine(ids) {   // mes j'aime et mes enregistrements pour les posts affichés
    if (!C.user) { liked.clear(); return; }
    const u = C.user.uid;
    if (savedFor !== u) { savedFor = u; saved.clear(); try { const s = await C.db.collection("users").doc(u).collection("saved_posts").limit(300).get(); s.docs.forEach((d) => saved.add(d.id)); } catch (_) { /* règles pas encore publiées */ } }
    await Promise.all(ids.filter((id) => !liked.has(id)).map((id) => C.db.collection("post_likes").doc(id + "_" + u).get().then((s) => liked.set(id, !!s.exists)).catch(() => {})));
  }
  async function ready() { await Promise.all([Promise.resolve(C.catReady).catch(() => null), window.MACards && window.MACards.loadSpecials ? Promise.race([Promise.resolve(window.MACards.loadSpecials()).catch(() => null), new Promise((r) => setTimeout(r, 1500))]) : null]); }
  function mount(host, list) {
    const t = document.createElement("div"); t.innerHTML = list.filter((p) => !hidden(p)).map(html).join("");
    Array.from(t.children).forEach((el) => { host.appendChild(el); clampText(el.querySelector(".po-b")); const v = el.querySelector("video"); if (v) watch(v); const c = el.querySelector(".po-car"); if (c) c.addEventListener("scroll", () => slide(c), { passive: true }); });
  }
  const skel = `<div class="po po-sk" aria-busy="true"><header class="po-h"><i class="skel"></i><i class="skel t"></i></header><i class="skel m"></i></div>`;
  async function more(reset) {
    const box = $("posts-feed"); if (!box || !C.user || feed.busy || (feed.end && !reset)) return;
    feed.busy = true;
    if (reset && !feed.ids.length) box.innerHTML = skel;
    try {
      let q = C.db.collection("posts").orderBy("createdAt", "desc").limit(PAGE); if (!reset && feed.last) q = q.startAfter(feed.last);
      const [s] = await Promise.all([q.get(), ready()]), L = s.docs.map(keep);
      if (reset) { feed.ids = []; liked.clear(); }
      await mine(L.map((p) => p.id));
      if (reset) box.innerHTML = "";
      feed.last = s.docs[s.docs.length - 1] || feed.last; feed.end = L.length < PAGE; feed.at = Date.now(); feed.err = false; feed.ids = feed.ids.concat(L.map((p) => p.id));
      mount(box, L);
      if (!feed.ids.length) box.innerHTML = `<div class="po-empty"><b>${T("Le fil est encore vide")}</b><p>${T("Publie le premier post : une photo, une vidéo, une carte, un chrono ou une simple pensée.")}</p><button type="button" class="cta-btn fill-btn" data-post-new>${T("Ajouter un post")}</button></div>`;
    } catch (e) {
      console.warn("Posts :", e && e.message); feed.err = true;
      if (!feed.ids.length) box.innerHTML = `<div class="po-empty"><p>${T("Le fil est momentanément indisponible.")}</p><button type="button" class="cta-btn btn-ghost" data-posts-retry>${T("Réessayer")}</button></div>`;
    }
    feed.busy = false; const end = $("posts-end"); if (end) end.hidden = feed.end || feed.err || !feed.ids.length;
  }
  function enterHome() {
    const box = $("posts-feed"), sec = $("home-posts"); if (!box || !sec) return;
    sec.hidden = !C.user; if (!C.user) { box.innerHTML = ""; feed.ids = []; feed.at = 0; return; }
    if (!feed.ids.length || Date.now() - feed.at > 120000 && window.scrollY < 300) more(true); else feed.ids.forEach(repaint);
  }

  // ------------------------------------------------------------------ vidéos : lecture muette quand elles sont à l'écran
  const calm = () => document.documentElement.dataset.anim === "reduced" || matchMedia("(prefers-reduced-motion: reduce)").matches || !!(navigator.connection && navigator.connection.saveData);
  let sound = false;
  const io = "IntersectionObserver" in window ? new IntersectionObserver((es) => es.forEach((e) => { const v = e.target; if (e.intersectionRatio >= .6) { if (!v.dataset.off && !calm()) play(v); } else if (!v.paused) v.pause(); }), { threshold: [0, .6] }) : null;
  function play(v) { v.muted = !sound; const r = v.play(); if (r && r.catch) r.catch(() => { v.muted = true; v.play().catch(() => {}); }); }
  function watch(v) {
    const box = v.parentElement, bar = box.querySelector(".po-prog"); if (io) io.observe(v);
    v.addEventListener("play", () => { box.classList.add("on"); document.querySelectorAll(".po-vid video").forEach((x) => { if (x !== v && !x.paused) x.pause(); }); });
    v.addEventListener("pause", () => box.classList.remove("on"));
    v.addEventListener("timeupdate", () => { if (v.duration) bar.style.transform = `scaleX(${v.currentTime / v.duration})`; });
  }
  function slide(c) { const n = c.children.length, i = Math.max(0, Math.min(n - 1, Math.round(c.scrollLeft / Math.max(1, c.clientWidth)))), m = c.parentElement; if (Number(m.dataset.i || 0) === i) return; m.dataset.i = i; m.querySelector(".po-n").textContent = (i + 1) + "/" + n; m.querySelectorAll(".po-dots i").forEach((d, k) => d.classList.toggle("on", k === i)); m.querySelector(".po-arr.l").hidden = i === 0; m.querySelector(".po-arr.r").hidden = i === n - 1; }

  // ------------------------------------------------------------------ actions
  function guard() { if (!C.user) { C.requireLogin(); return false; } if (C.MA && C.MA.mute && C.MA.mute.active && C.MA.mute.active()) { C.toast(C.MA.mute.message(), "err"); return false; } return true; }
  const ping = (p, type, text, tag) => { if (!C.user || p.uid === C.user.uid || !C.MA || !C.MA.notif || !C.MA.notif.send) return; try { C.MA.notif.send(p.uid, { type, from: C.pilotName(), text, link: "index.html#/post/" + p.id }, "post_" + p.id + "_" + C.user.uid + "_" + tag); } catch (_) { /* facultatif */ } };
  const busy = new Set();
  async function like(id, only) {
    const p = posts.get(id); if (!p || !guard() || busy.has(id)) return; const had = !!liked.get(id); if (had && only) return;
    busy.add(id); liked.set(id, !had); p.nLikes = Math.max(0, (p.nLikes | 0) + (had ? -1 : 1)); repaint(id);
    try {
      const b = C.db.batch(), l = C.db.collection("post_likes").doc(id + "_" + C.user.uid);
      if (had) b.delete(l); else b.set(l, { post: id, uid: C.user.uid, createdAt: C.FieldValue.serverTimestamp() });
      b.update(C.db.collection("posts").doc(id), { nLikes: C.FieldValue.increment(had ? -1 : 1) }); await b.commit();
      if (!had) ping(p, "like", (p.text || T(label[p.type] || "ton post")).slice(0, 80), "l");
    } catch (e) { liked.set(id, had); p.nLikes = Math.max(0, (p.nLikes | 0) + (had ? 1 : -1)); repaint(id); C.toast(T("Action refusée : réessaie dans un instant."), "err"); console.warn("J'aime :", e && e.message); }
    busy.delete(id);
  }
  async function save(id) {
    if (!guard()) return; const had = saved.has(id), ref = C.db.collection("users").doc(C.user.uid).collection("saved_posts").doc(id);
    if (had) saved.delete(id); else saved.add(id); repaint(id);
    try { if (had) await ref.delete(); else await ref.set({ at: C.FieldValue.serverTimestamp() }); C.toast(T(had ? "Post retiré de tes enregistrements." : "Post enregistré : retrouve-le dans tes posts, sur ton profil."), "ok"); }
    catch (_) { if (had) saved.add(id); else saved.delete(id); repaint(id); C.toast(T("Action refusée : réessaie dans un instant."), "err"); }
  }
  const linkOf = (id) => location.origin + "/#/post/" + id;
  function share(id) {
    const p = posts.get(id); if (!p) return; const car = p.type === "car" && p.data ? C.carsById.get(p.data.car) : null;
    window.MAShareSheet.open({ kind: "post", id, name: p.name, text: p.text || T(label[p.type] || ""), img: p.type === "photo" ? med(p.media && p.media[0] && p.media[0].u) : p.type === "video" ? med(p.video && p.video.p) : car ? C.safeUrl(car.image) || "" : "" });
  }
  function drop(id) { posts.delete(id); feed.ids = feed.ids.filter((x) => x !== id); document.querySelectorAll(`[data-post="${id}"], [data-po-tile="${id}"]`).forEach((e) => e.remove()); }
  async function remove(id) {
    const p = posts.get(id); if (!p || !(await C.MA.confirm(T("Supprimer ce post ?"), { ok: T("Supprimer"), danger: true }))) return;
    try {
      await C.db.collection("posts").doc(id).delete();
      const files = (p.media || []).map((m) => m && m.u).concat(p.video ? [p.video.u, p.video.p] : []).filter((u) => STO.test(String(u || "")));
      if (C.storage && C.storage.refFromURL) files.forEach((u) => { try { C.storage.refFromURL(u).delete().catch(() => {}); } catch (_) { /* déjà supprimé */ } });
      C.db.collection("post_comments").where("post", "==", id).limit(400).get().then((s) => { if (!s.docs.length) return null; const w = C.db.batch(); s.docs.forEach((d) => w.delete(d.ref)); return w.commit(); }).catch(() => {});   // ses commentaires partent avec lui
      drop(id); C.toast(T("Post supprimé."), "ok"); if (C.Router.is("post")) C.Router.go("/", { replace: true });
    } catch (e) { C.toast(T("Suppression refusée : ") + (e && e.message), "err"); }
  }

  // ------------------------------------------------------------------ feuilles (options, signalement, modification, commentaires)
  let backTo = null;
  function sheet(title, inner, cls) {
    closeSheet(); backTo = document.activeElement;
    layer = document.createElement("div"); layer.className = "pe-layer pm-layer po-layer"; layer.setAttribute("role", "dialog"); layer.setAttribute("aria-modal", "true"); layer.setAttribute("aria-label", title);
    layer.innerHTML = `<div class="pe-sheet me-sheet pm-sheet ${cls || ""}"><span class="pm-grip" aria-hidden="true"></span><div class="pe-head"><h2>${esc(title)}</h2><button type="button" class="pe-x" data-po-close aria-label="${T("Fermer")}">×</button></div>${inner}</div>`;
    document.body.appendChild(layer); requestAnimationFrame(() => layer && layer.classList.add("on")); const f = layer.querySelector("[data-focus]") || layer.querySelector(".pe-x"); if (f) f.focus({ preventScroll: true });
    layer.addEventListener("click", (e) => { if (e.target === layer || e.target.closest("[data-po-close]")) closeSheet(); });
    return layer;
  }
  function closeSheet() { if (!layer) return; const l = layer; layer = null; l.remove(); if (backTo && backTo.isConnected && backTo.focus) backTo.focus({ preventScroll: true }); }
  function menu(id) {
    const p = posts.get(id); if (!p) return; const own = p.uid === me(), R = [];
    const row = (k, t, bad) => R.push(`<button type="button" class="me-row${bad ? " danger" : ""}" data-pom="${k}"><span class="me-label">${T(t)}</span></button>`);
    row("link", "Copier le lien"); if (own) row("edit", "Modifier le texte"); if (own || C.isAdmin) row("del", "Supprimer le post", true); if (!own) { row("report", "Signaler", true); if (C.user) row("block", "Bloquer ce pilote", true); }
    const l = sheet(T("Options du post"), `<div class="pm-list">${R.join("")}</div>`);
    l.addEventListener("click", async (e) => {
      const b = e.target.closest("[data-pom]"); if (!b) return; const k = b.dataset.pom; closeSheet();
      if (k === "link") { try { await navigator.clipboard.writeText(linkOf(id)); C.toast(T("Lien du post copié."), "ok"); } catch (_) { C.toast(linkOf(id), "ok"); } }
      else if (k === "del") remove(id); else if (k === "edit") edit(p); else if (k === "report") report({ path: "posts/" + id, id, uid: p.uid, name: p.name, text: p.text || label[p.type] || p.type });
      else if (k === "block") { if (window.MABlocks && await C.MA.confirm(T("Bloquer ce pilote ? Tu ne verras plus ses posts ni ses messages."), { ok: T("Bloquer"), danger: true })) { if (!window.MABlocks.has(p.uid)) await window.MABlocks.toggle(p.uid); } }
    });
  }
  function report(x) {
    if (!guard()) return;
    const l = sheet(T("Signaler"), `<div class="pm-list">${REASONS.map((r) => `<button type="button" class="me-row" data-por="${r[0]}"><span class="me-label">${T(r[1])}</span></button>`).join("")}</div>`);
    l.addEventListener("click", async (e) => {
      const b = e.target.closest("[data-por]"); if (!b) return; closeSheet();
      try {
        await C.db.collection("reports").doc(C.user.uid + "_" + x.id).set({ msgPath: x.path, msgId: x.id.slice(0, 60), msgUid: String(x.uid || "").slice(0, 60), msgPilot: String(x.name || "Pilote").slice(0, 40), msgText: String(x.text || "").slice(0, 300), reporterUid: C.user.uid, reporter: C.pilotName().slice(0, 40), reason: b.dataset.por, details: x.what || "post de l'accueil", status: "open", createdAt: C.FieldValue.serverTimestamp() });
        C.toast(T("Merci, le signalement a été transmis à l'administrateur."), "ok");
      } catch (er) { C.toast(er && er.code === "permission-denied" ? T("Tu as déjà signalé ça.") : T("Signalement impossible pour le moment."), er && er.code === "permission-denied" ? "ok" : "err"); }
    });
  }
  function edit(p) {
    const max = p.type === "thought" ? 400 : 2000;
    const l = sheet(T("Modifier le texte"), `<form class="po-edit"><textarea maxlength="${max}" rows="5" data-focus aria-label="${T("Texte du post")}">${esc(p.text || "")}</textarea><button type="submit" class="cta-btn fill-btn w-100">${T("Enregistrer")}</button></form>`);
    l.querySelector("form").addEventListener("submit", async (e) => {
      e.preventDefault(); const text = l.querySelector("textarea").value.trim().slice(0, max); if (p.type === "thought" && !text) return;
      try { await C.db.collection("posts").doc(p.id).update({ text, edited: true }); p.text = text; p.edited = true; closeSheet(); document.querySelectorAll(`.po[data-post="${p.id}"]`).forEach((el) => { const t = document.createElement("div"); mount(t, [p]); if (t.firstElementChild) el.replaceWith(t.firstElementChild); }); }
      catch (er) { C.toast(T("Modification refusée : ") + (er && er.message), "err"); }
    });
  }

  // ------------------------------------------------------------------ commentaires
  const comHtml = (c, p) => `<li data-c="${esc(c.id)}"><a href="#/pilote/${encodeURIComponent(c.uid)}">${C.avatarImg(c.avatar, "po-av s")}</a><div><p><b>${esc(c.name || T("Pilote"))}</b> ${esc(c.text)}</p><small>${esc(ago(tsMs(c.createdAt)))}${c.uid === me() || p.uid === me() || C.isAdmin ? ` · <button type="button" data-c-del>${T("Supprimer")}</button>` : ""}${c.uid !== me() ? ` · <button type="button" data-c-rep>${T("Signaler")}</button>` : ""}</small></div></li>`;
  async function comments(id) {
    const p = posts.get(id); if (!p) return; let list = [];
    const l = sheet(T("Commentaires"), `<ul class="po-coms" aria-live="polite"><li class="po-wait"><span class="po-spin"></span></li></ul>${C.user ? `<form class="po-cform">${C.avatarImg(C.profile && C.profile.avatar, "po-av s")}<input type="text" maxlength="500" autocomplete="off" placeholder="${T("Ajouter un commentaire…")}" aria-label="${T("Ton commentaire")}"><button type="submit" class="cta-btn fill-btn compact-btn">${T("Publier")}</button></form>` : `<div class="po-cform"><button type="button" class="cta-btn fill-btn w-100" data-c-login>${T("Se connecter pour commenter")}</button></div>`}`, "po-csheet");
    const ul = l.querySelector("ul"), draw = () => { ul.innerHTML = list.length ? list.map((c) => comHtml(c, p)).join("") : `<li class="po-wait">${T("Aucun commentaire. Lance la discussion !")}</li>`; };
    l.addEventListener("click", (e) => {
      if (e.target.closest('a[href^="#"]')) { closeSheet(); return; } if (e.target.closest("[data-c-login]")) { closeSheet(); C.requireLogin(); return; }
      const li = e.target.closest("[data-c]"), c = li && list.find((x) => x.id === li.dataset.c); if (!c) return;
      if (e.target.closest("[data-c-rep]")) report({ path: "post_comments/" + c.id, id: c.id, uid: c.uid, name: c.name, text: c.text });
      else if (e.target.closest("[data-c-del]")) delComment(c.id, id).then(() => { list = list.filter((x) => x !== c); if (layer === l) draw(); }).catch((er) => C.toast(T("Suppression refusée : ") + (er && er.message), "err"));
    });
    const f = l.querySelector("form"); if (f) f.addEventListener("submit", async (e) => {
      e.preventDefault(); const i = f.querySelector("input"), b = f.querySelector("button"), text = i.value.trim().slice(0, 500); if (!text || b.disabled || !guard()) return; b.disabled = true;
      const cid = newId(), doc = { post: id, owner: p.uid, uid: C.user.uid, name: C.pilotName().slice(0, 40), avatar: String((C.profile && C.profile.avatar) || "").slice(0, 500), text, createdAt: C.FieldValue.serverTimestamp() };
      try {
        const w = C.db.batch(); w.set(C.db.collection("post_comments").doc(cid), doc); w.update(C.db.collection("posts").doc(id), { nCom: C.FieldValue.increment(1), lastCom: cid }); w.set(C.db.collection("feed_rate").doc(C.user.uid), { at: C.FieldValue.serverTimestamp() }); await w.commit();
        i.value = ""; list.unshift(Object.assign({ id: cid }, doc, { createdAt: Date.now() })); p.nCom = (p.nCom | 0) + 1; if (layer === l) { draw(); ul.scrollTop = 0; } repaint(id); ping(p, "comment", text.slice(0, 80), "c" + cid.slice(0, 13));
      } catch (er) { C.toast(er && er.code === "permission-denied" ? T("Doucement : attends quelques secondes avant de recommencer.") : T("Commentaire non envoyé."), "err"); }
      b.disabled = false;
    });
    try { const s = await C.db.collection("post_comments").where("post", "==", id).limit(150).get(); list = s.docs.map((d) => Object.assign({ id: d.id }, d.data())).filter((c) => !hidden(c)).sort((a, b) => (a.id < b.id ? -1 : 1)); } catch (_) { /* liste vide */ }
    if (layer === l) draw();
  }
  async function delComment(cid, pid) {
    if (!pid) { const s = await C.db.collection("post_comments").doc(cid).get(); if (!s.exists) return; pid = s.data().post; }
    const ex = await C.db.collection("posts").doc(pid).get(), w = C.db.batch(); w.delete(C.db.collection("post_comments").doc(cid));
    if (ex.exists) w.update(C.db.collection("posts").doc(pid), { nCom: C.FieldValue.increment(-1), lastCom: cid });
    await w.commit(); const p = posts.get(pid); if (p) { p.nCom = Math.max(0, (p.nCom | 0) - 1); repaint(pid); }
  }

  // ------------------------------------------------------------------ page d'un post et posts d'un pilote
  async function enterPost(r) {
    const box = $("post-one"); if (!box) return; const id = r.id; box.innerHTML = skel;
    try { const [s] = await Promise.all([C.db.collection("posts").doc(id).get(), ready()]); if (!C.Router.is("post")) return; if (!s.exists) { box.innerHTML = `<div class="empty-note">${T("Ce post n'existe plus.")}</div>`; return; } const p = keep(s); await Promise.resolve(C.authReady).catch(() => null); await mine([id]); box.innerHTML = ""; mount(box, [p]); if (!box.children.length) box.innerHTML = `<div class="empty-note">${T("Tu as bloqué ce pilote.")}</div>`; }
    catch (_) { box.innerHTML = `<div class="empty-note">${T("Post indisponible pour le moment.")}</div>`; }
  }
  function tile(p) {
    const m = p.type === "photo" ? med(p.media && p.media[0] && p.media[0].u) : p.type === "video" ? med(p.video && p.video.p) : "", d = p.data || {}; let inner;
    if (m) inner = `${LOAD}<img src="${esc(m)}" alt="" loading="lazy" decoding="async" data-fade>`; else if (p.type === "video") inner = `<span class="pst-ic">${svg("play")}</span>`;
    else if (p.type === "thought") inner = `<span class="pst-th po-bg${Math.max(0, Math.min(6, Number(p.bg) | 0))}">${esc(String(p.text || "").slice(0, 90))}</span>`;
    else if (p.type === "lap") inner = `<span class="pst-lap"><b>${esc(d.chrono)}</b><small>${esc(d.track)}</small></span>`;
    else if (p.type === "car") { const c = C.carsById.get(d.car), im = c && C.safeUrl(c.image); inner = im ? `<img src="${esc(im)}" alt="" loading="lazy" data-fallback="car">` : `<span class="pst-lap"><small>${esc(c ? nameOf(c) : "")}</small></span>`; }
    else inner = `<span class="pst-cards">${(p.type === "pack" ? (d.cards || []).slice(0, 3) : [d.card]).map((id) => `<i>${cardEl(id)}</i>`).join("")}</span>`;
    return `<a class="pst-t" href="#/post/${encodeURIComponent(p.id)}" data-po-tile="${esc(p.id)}" aria-label="${T("Voir le post")}">${inner}${p.type === "photo" && p.media.length > 1 ? `<em>${svg("multi")}</em>` : p.type === "video" ? `<em>${svg("play")}</em>` : ""}</a>`;
  }
  const gr = { uid: "", mode: "mine", last: null, tok: 0 };
  async function grid(reset) {
    const box = $("posts-grid"), btn = $("posts-grid-more"); if (!box) return; const my = reset ? ++gr.tok : gr.tok; if (reset) { gr.last = null; box.innerHTML = Array(6).fill('<i class="skel pst-t"></i>').join(""); btn.hidden = true; }
    let L = [], n = 0;
    try {
      await ready();
      if (gr.mode === "saved") {
        let q = C.db.collection("users").doc(gr.uid).collection("saved_posts").limit(GRID); if (gr.last) q = q.startAfter(gr.last);
        const s = await q.get(); n = s.docs.length; if (n) gr.last = s.docs[n - 1];
        L = (await Promise.all(s.docs.map((d) => C.db.collection("posts").doc(d.id).get().catch(() => null)))).filter((x) => x && x.exists).map(keep);
      } else { let q = C.db.collection("posts").where("uid", "==", gr.uid).limit(GRID); if (gr.last) q = q.startAfter(gr.last); const s = await q.get(); n = s.docs.length; if (n) gr.last = s.docs[n - 1]; L = s.docs.map(keep); }
    } catch (e) { console.warn("Posts du pilote :", e && e.message); }
    if (my !== gr.tok) return; if (reset) box.innerHTML = ""; L = L.filter((p) => !hidden(p));
    box.insertAdjacentHTML("beforeend", L.map(tile).join("")); btn.hidden = n < GRID;
    if (reset && !L.length) box.innerHTML = `<div class="po-empty wide"><p>${T(gr.mode === "saved" ? "Aucun post enregistré. Touche le marque-page sous un post pour le garder ici." : gr.uid === me() ? "Tu n'as encore rien publié." : "Ce pilote n'a encore rien publié.")}</p>${gr.mode !== "saved" && gr.uid === me() ? `<button type="button" class="cta-btn fill-btn" data-post-new>${T("Ajouter un post")}</button>` : ""}</div>`;
  }
  async function enterPosts(r) {
    await Promise.resolve(C.authReady).catch(() => null); if (!C.Router.is("posts")) return;
    const own = r.uid === me(), sw = $("posts-switch"), pg = $("page-posts"), h = pg.querySelector(".page-title"), a = pg.querySelector(".hd-back");
    if (gr.uid !== r.uid) gr.mode = "mine"; gr.uid = r.uid; if (!own) gr.mode = "mine"; sw.hidden = !own;
    sw.querySelectorAll("[data-pg]").forEach((b) => { const on = b.dataset.pg === gr.mode; b.classList.toggle("active", on); b.setAttribute("aria-selected", String(on)); });
    h.textContent = T(own ? "Mes posts" : "Posts du pilote"); a.setAttribute("href", "#/pilote/" + encodeURIComponent(r.uid)); a.setAttribute("data-back", "#/pilote/" + encodeURIComponent(r.uid)); grid(true);
  }
  /** post tout juste publié : en tête du fil, sans recharger */
  function published(p) { posts.set(p.id, p); liked.set(p.id, false); feed.ids.unshift(p.id); const box = $("posts-feed"); if (box) { box.querySelectorAll(".po-empty").forEach((e) => e.remove()); const t = document.createElement("div"); mount(t, [p]); if (t.firstElementChild) box.prepend(t.firstElementChild); } if (C.Router.is("home")) window.scrollTo({ top: 0, behavior: "smooth" }); else C.Router.go("/"); }

  // apparition en fondu : l'image n'est montrée qu'une fois entièrement décodée (plus d'affichage par morceaux)
  const reveal = (e) => { const i = e.target; if (!i || i.tagName !== "IMG" || !("fade" in i.dataset) || i.classList.contains("in")) return; const ok = () => { i.classList.add("in"); const l = i.parentElement && i.parentElement.querySelector(":scope > .ld"); if (l) l.classList.add("off"); }; if (e.type === "load" && i.decode) i.decode().then(ok, ok); else ok(); };
  document.addEventListener("load", reveal, true); document.addEventListener("error", reveal, true);

  window.MA.register("Posts", { published, newId, body, cardEl, nameOf, delComment, sheet, closeSheet, svg, report });
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx; const R = ctx.Router;
    R.register("home", { enter: () => { Promise.resolve(C.authReady).catch(() => null).then(() => { if (R.is("home")) enterHome(); }); }, leave: () => document.querySelectorAll(".po-vid video").forEach((v) => v.pause()) });
    R.register("post", { enter: enterPost, leave: () => { const b = $("post-one"); if (b) b.innerHTML = ""; } });
    R.register("posts", { enter: enterPosts });
    document.addEventListener("ma:auth", () => { const r = R.current(), m = $("pub-msg-btn"); if (m && r && r.name === "pilot" && r.params.uid === me()) m.hidden = true; feed.ids = []; feed.last = null; feed.end = false; feed.at = 0; liked.clear(); savedFor = ""; saved.clear(); if (R.is("home")) enterHome(); });
    document.addEventListener("ma:blocks", () => { document.querySelectorAll(".po[data-post]").forEach((el) => { const p = posts.get(el.dataset.post); if (p && hidden(p)) el.remove(); }); });
    document.addEventListener("ma:route", (e) => { const r = e.detail, b = $("pub-posts-btn"); if (r.name === "pilot") { const m = $("pub-msg-btn"), u = r.params.uid; if (m) { m.hidden = !u || u === me() || !!(window.MABlocks && window.MABlocks.has(u)); m.href = "#/chat/dm/" + encodeURIComponent(u); } } if (b && r.name === "pilot") { b.href = "#/posts/" + encodeURIComponent(r.params.uid); b.querySelector("span").textContent = T(r.params.uid === me() ? "Mes posts" : "Posts du pilote"); } closeSheet(); });
    if (io) { const end = $("posts-end"); if (end) new IntersectionObserver((es) => { if (es[0].isIntersecting && R.is("home")) more(false); }, { rootMargin: "900px" }).observe(end); }
    let tapT = 0, tapEl = null;
    document.addEventListener("click", (e) => {
      const t = e.target; if (!t.closest) return;
      if (t.closest("[data-posts-retry]")) { more(true); return; }
      const g = t.closest("[data-pg]"); if (g) { gr.mode = g.dataset.pg; enterPosts({ uid: gr.uid }); return; }
      if (t.closest("#posts-grid-more")) { grid(false); return; }
      const el = t.closest(".po[data-post]"); if (!el) return; const id = el.dataset.post;
      if (t.closest("[data-po-like]")) like(id); else if (t.closest("[data-po-com]")) comments(id); else if (t.closest("[data-po-share]")) share(id); else if (t.closest("[data-po-save]")) save(id); else if (t.closest("[data-po-menu]")) menu(id);
      else if (t.closest("[data-po-more]")) { const b = el.querySelector(".po-b"); b.classList.add("open"); clampText(b); }
      else if (t.closest("[data-po-go]")) { const c = el.querySelector(".po-car"); c.scrollBy({ left: Number(t.closest("[data-po-go]").dataset.poGo) * c.clientWidth, behavior: calm() ? "auto" : "smooth" }); }
      else if (t.closest("[data-po-snd]")) { sound = !sound; const v = el.querySelector("video"); v.muted = !sound; if (v.paused) play(v); document.querySelectorAll("[data-po-snd]").forEach((b) => { b.innerHTML = svg(sound ? "sound" : "mute"); b.setAttribute("aria-label", T(sound ? "Couper le son" : "Activer le son")); }); }
      else if (t.closest(".po-media, .po-th, .po-item")) {
        const now = Date.now(), dbl = tapEl === el && now - tapT < 320; tapT = dbl ? 0 : now; tapEl = el;
        if (dbl) { const m = t.closest(".po-media, .po-th, .po-item"), h = document.createElement("span"); h.className = "po-pop"; h.innerHTML = svg("heart"); m.appendChild(h); setTimeout(() => h.remove(), 800); like(id, true); return; }
        const v = t.closest(".po-vid") && el.querySelector("video"); if (v) setTimeout(() => { if (tapT !== now) return; if (v.paused) { delete v.dataset.off; play(v); } else { v.dataset.off = "1"; v.pause(); } }, 330);
      }
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && layer) closeSheet(); const c = e.target.closest && e.target.closest(".po-car"); if (c && (e.key === "ArrowRight" || e.key === "ArrowLeft")) { e.preventDefault(); c.scrollBy({ left: (e.key === "ArrowRight" ? 1 : -1) * c.clientWidth, behavior: "smooth" }); } });
  });
})();
