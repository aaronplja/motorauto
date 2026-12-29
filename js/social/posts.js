/**
 * MOTORAUTO — posts des pilotes : fil de l'accueil, page d'un post (#/post/:id), posts d'un pilote (#/posts/:uid) et posts enregistrés.
 *   posts/{id}            { uid, name, avatar, type, text, media:[{u,w,h}], video:{u,w,h,p}, bg, data, nLikes, nCom, nShares, nSaves, createdAt }
 *   post_likes/{id_uid}   { post, uid, createdAt }                 post_comments/{cid} { post, owner, uid, name, avatar, text, parent?, nLikes?, createdAt }
 *   comment_likes/{cid_uid} { c, post, uid, createdAt }        post_shares/{id_uid}    { post, uid, createdAt } (un partage compté par pilote)
 *   users/{uid}/saved_posts/{id} { at, n: true si compté }         (privé)
 *   post_tags/{mot}       { k: mot, t: écrit par le pilote, post, at }    (suggestions de la recherche ; les posts gardent leurs mots dans « tags »)
 * Sondage (type « poll ») : js/social/polls.js, votes dans post_votes/{id_uid}.
 * type : photo · video · thought (pensée) · card · pack · lap (chrono) · car (fiche) · outing (sortie : js/social/outing.js, avec expiresAt facultatif).
 * Les identifiants commencent par un temps inversé : trier par identifiant = du plus récent au plus ancien, sans index à créer.
 * L'écran de publication est dans js/social/post-composer.js.
 */
(function () {
  "use strict";
  const PAGE = 10, GRID = 30, VIEW = "ma_feed_view", STO = /^https:\/\/firebasestorage\.googleapis\.com\//;
  const REASONS = [["insulte", "Insultes / harcèlement"], ["spam", "Spam / publicité"], ["illegal", "Contenu choquant ou illégal"], ["perso", "Informations personnelles"], ["autre", "Autre"]];
  let C = null, layer = null;
  const posts = new Map(), liked = new Map(), saved = new Map();   // saved : id → vrai si l'enregistrement est compté sur le post
   let savedFor = "";
  const feed = { ids: [], last: null, end: false, busy: false, at: 0, err: false };
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  const $ = (id) => document.getElementById(id);
  const esc = (s) => C.esc(String(s == null ? "" : s));
  const nf = (n) => Number(n || 0).toLocaleString("fr-FR");
  /** nombre court : 950 · 1,2 k · 34 k */
  const short = (n) => { n = Math.max(0, n | 0); return n < 1000 ? String(n) : (n < 10000 ? Math.floor(n / 100) / 10 : Math.floor(n / 1000)).toLocaleString("fr-FR") + " k"; };
  const med = (u) => (STO.test(String(u || "")) ? C.safeUrl(u) : "") || "";
  const tsMs = (t) => (t && t.toMillis ? t.toMillis() : t && t.seconds ? t.seconds * 1000 : typeof t === "number" && t > 0 ? t : Date.now());
  const newId = () => String(9999999999999 - Date.now()).padStart(13, "0") + "_" + Array.from({ length: 8 }, () => "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(Math.random() * 36)]).join("");
  const me = () => (C.user ? C.user.uid : "");
  function ago(ms) {
    const m = Math.max(0, Math.round((Date.now() - ms) / 60000));
    if (m < 1) return T("à l'instant"); if (m < 60) return m + " min"; if (m < 1440) return Math.floor(m / 60) + " h"; if (m < 10080) return Math.floor(m / 1440) + " j";
    return new Date(ms).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: Date.now() - ms > 3e10 ? "numeric" : undefined });
  }
  // ------------------------------------------------------------------ hashtags
  const TAG = /(^|[^\p{L}\p{N}_&#/])#([\p{L}\p{N}_]{2,30})(?![\p{L}\p{N}_])/gu;
  const tagKey = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").normalize("NFC").slice(0, 30);
  const each = (text, fn) => String(text || "").replace(TAG, (m, a, w) => { if (/\p{L}/u.test(w)) fn(w); return m; });   // « #1 » reste un simple numéro
  const tagsOf = (text) => { const out = new Map(); each(text, (w) => { const k = tagKey(w); if (k.length > 1 && out.size < 10 && !out.has(k)) out.set(k, w); }); return out; };
  /** texte d'un post, échappé, avec ses # cliquables */
  function rich(text) {
    const s = String(text || ""); let out = "", last = 0, m; TAG.lastIndex = 0;
    while ((m = TAG.exec(s))) { if (!/\p{L}/u.test(m[2])) continue; const i = m.index + m[1].length; out += esc(s.slice(last, i)) + `<a class="po-tag" data-no-i18n href="#/tag/${encodeURIComponent(tagKey(m[2]))}">#${esc(m[2])}</a>`; last = i + 1 + m[2].length; }
    return out + esc(s.slice(last));
  }
  /** fait connaître les mots à la recherche ; sans effet sur la publication si l'écriture échoue */
  function announce(id, map) { map.forEach((w, k) => { try { C.db.collection("post_tags").doc(k).set({ k, t: w, post: id, at: C.FieldValue.serverTimestamp() }).catch(() => {}); } catch (_) { /* facultatif */ } }); }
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
  const label = { card: "a partagé une carte", pack: "a ouvert un pack", lap: "a partagé un chrono", car: "a partagé une fiche", thought: "a partagé une pensée", outing: "propose une sortie", poll: "lance un sondage", video: "a partagé une vidéo", photo: "" };
  /** un post « sondage » tel que l'attend js/social/polls.js */
  const pollOf = (p) => { const d = p.data || {}, o = (Array.isArray(d.o) ? d.o : []).slice(0, 4).map(String); return { q: p.text, rich: rich(p.text), o, v: window.MAPolls.votes(p, o.length), end: window.MAPolls.ms(d.end), own: !!me() && p.uid === me() }; };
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
    if (p.type === "thought") { const t = String(p.text || ""), n = t.length, bg = Math.max(0, Math.min(6, Number(p.bg) | 0)); return `<div class="po-th po-bg${bg} ${n < 60 ? "xl" : n < 150 ? "l" : "m"}"><p>${rich(t)}</p></div>`; }
    if (p.type === "outing") return window.MAOuting.card(p);
    if (p.type === "poll") { const x = pollOf(p); return x.o.length ? window.MAPolls.html("post", p.id, x) : ""; }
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
  function acts(p) {
    const on = !!liked.get(p.id), sv = saved.has(p.id), c = Math.max(0, p.nCom | 0), btn = (cls, attr, k, name, n, press) => `<button type="button" class="po-a${cls}" ${attr}${press == null ? "" : ` aria-pressed="${press}"`} aria-label="${T(name)}${n ? " (" + nf(n) + ")" : ""}">${svg(k)}<span class="po-c" data-no-i18n>${n > 0 ? short(n) : ""}</span></button>`;
    return `<div class="po-acts">${btn(" like" + (on ? " on" : ""), "data-po-like", "heart", "J'aime", p.nLikes | 0, on)}${btn("", "data-po-com", "com", "Commenter", c)}${btn("", "data-po-share", "share", "Partager", p.nShares | 0)}${btn(" save" + (sv ? " on" : ""), "data-po-save", "save", "Enregistrer", p.nSaves | 0, sv)}</div>
      ${p.type !== "thought" && p.type !== "poll" && p.text ? `<p class="po-txt"><b>${esc(p.name || T("Pilote"))}</b> <span>${rich(p.text)}</span></p><button type="button" class="po-link po-more" data-po-more hidden>${T("Voir plus")}</button>` : ""}
      <button type="button" class="po-link" data-po-com>${c ? T(c > 1 ? "Voir les commentaires" : "Voir le commentaire") : T("Ajouter un commentaire")}</button>`;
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
  const expired = (p) => { const e = p.expiresAt && window.MAOuting.expires(p); return !!e && e < Date.now(); };   // sortie passée : cachée tout de suite, effacée par le serveur dans les minutes qui suivent
  const hidden = (p) => !!(window.MABlocks && window.MABlocks.has(p.uid)) || expired(p);
  async function mine(ids) {   // mes j'aime et mes enregistrements pour les posts affichés
    if (!C.user) { liked.clear(); return; }
    const u = C.user.uid;
    if (savedFor !== u) { savedFor = u; saved.clear(); try { const s = await C.db.collection("users").doc(u).collection("saved_posts").limit(300).get(); s.docs.forEach((d) => saved.set(d.id, d.data().n === true)); } catch (_) { /* règles pas encore publiées */ } }
    ids.forEach((id) => { const p = posts.get(id); if (p && p.type === "poll") window.MAPolls.load("post", id); });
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
      feed.last = s.docs[s.docs.length - 1] || feed.last; feed.end = L.length < PAGE; feed.at = Date.now(); feed.err = false; feed.ids = feed.ids.concat(L.map((p) => p.id));
      paintFeed(reset ? null : L);
      if (!feed.ids.length) box.innerHTML = `<div class="po-empty"><b>${T("Le fil est encore vide")}</b><p>${T("Publie le premier post : une photo, une vidéo, une carte, un chrono ou une simple pensée.")}</p><button type="button" class="cta-btn fill-btn" data-post-new>${T("Ajouter un post")}</button></div>`;
    } catch (e) {
      console.warn("Posts :", e && e.message); feed.err = true;
      if (!feed.ids.length) box.innerHTML = `<div class="po-empty"><p>${T("Le fil est momentanément indisponible.")}</p><button type="button" class="cta-btn btn-ghost" data-posts-retry>${T("Réessayer")}</button></div>`;
    }
    feed.busy = false; foot();
  }
  // deux vues : en longueur (un post sous l'autre) ou en grille ; le choix est gardé sur l'appareil
  const view = () => { try { return localStorage.getItem(VIEW) === "grid" ? "grid" : "list"; } catch (_) { return "list"; } };
  function foot() { const b = $("posts-end"); if (b) { b.hidden = feed.end || !feed.ids.length; b.disabled = feed.busy; } const z = $("posts-all"); if (z) z.hidden = !feed.end || feed.ids.length < 4; const bar = $("feed-bar"); if (bar) { bar.hidden = !feed.ids.length; const v = view(); bar.querySelectorAll("[data-fv]").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.fv === v))); } }
  /** add : seulement les nouveaux posts (vue en longueur) ; sinon tout le fil est redessiné */
  /** « Tu es à jour » : posé juste après les posts parus depuis la dernière visite ; tout en haut s'il n'y a rien de nouveau */
  const SEENP = "ma_feed_seen"; let seenAt = null, marked = false;
  const upto = (n) => `<div class="po-upto" role="status"><i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg></i><span><b>${T("Tu es à jour")}</b><small>${n ? (n > 1 ? nf(n) + " " + T("nouveaux posts depuis ta dernière visite.") : T("1 nouveau post depuis ta dernière visite.")) : T("Rien de nouveau depuis ta dernière visite.")}</small></span></div>`;
  function markSeen(all, box, from) {
    const top = all.length ? Math.max(...all.slice(0, 5).map((p) => tsMs(p.createdAt))) : 0, key = SEENP + "_" + me();
    if (seenAt === null) { try { seenAt = Number(localStorage.getItem(key)) || 0; } catch (_) { seenAt = 0; } }
    if (top) try { localStorage.setItem(key, String(Math.max(top, seenAt))); } catch (_) { /* pas de mémoire : pas de repère */ }
    if (!seenAt || marked) return; const i = all.findIndex((p) => p.uid !== me() && tsMs(p.createdAt) <= seenAt || p.uid === me() && tsMs(p.createdAt) <= seenAt); if (i < 0 || i >= all.length) return;
    const el = box.querySelector(`[data-post="${all[i].id}"], [data-po-tile="${all[i].id}"]`); if (!el || (i && view() === "grid")) return; marked = true; el.insertAdjacentHTML("beforebegin", upto(i));
  }
  /** actualiser à la demande : bouton du fil, ou tirer la page vers le bas sur téléphone */
  async function refreshHome() {
    const b = $("feed-refresh"); if (!C.user || feed.busy) return; if (b) b.classList.add("spin"); const before = new Set(feed.ids); try { seenAt = Number(localStorage.getItem(SEENP + "_" + me())) || seenAt; } catch (_) { /* ignoré */ }
    document.dispatchEvent(new CustomEvent("ma:home-refresh")); await Promise.all([more(true), new Promise((r) => setTimeout(r, 650))]); if (b) b.classList.remove("spin");
    if (!feed.err) { const n = feed.ids.filter((x) => !before.has(x)).length; C.toast(n ? (n > 1 ? nf(n) + " " + T("nouveaux posts") : T("1 nouveau post")) : T("Le fil est à jour."), "ok"); }
  }
  function paintFeed(add) {
    if (!add) marked = false;
    const box = $("posts-feed"); if (!box) return; const g = view() === "grid", all = feed.ids.map((id) => posts.get(id)).filter((p) => p && !hidden(p)); box.classList.toggle("posts-grid", g); box.classList.toggle("posts-list", !g);
    if (g) { const n = feed.end ? all.length : Math.max(3, Math.floor(all.length / 3) * 3); box.innerHTML = all.slice(0, n).map(tile).join(""); markSeen(all, box); return; }   // rangées toujours pleines : le reste arrive avec « Plus »
    if (!add) box.innerHTML = ""; mount(box, add || all); markSeen(all, box);
  }
  function enterHome() {
    const box = $("posts-feed"), sec = $("home-posts"); if (!box || !sec) return;
    sec.hidden = !C.user; if (!C.user) { box.innerHTML = ""; feed.ids = []; feed.at = 0; return; }
    if (!feed.ids.length || Date.now() - feed.at > 120000 && window.scrollY < 300) more(true); else { feed.ids.forEach(repaint); foot(); }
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
  const tell = (uid, p, type, text, tag, sub) => { if (!C.user || !uid || uid === C.user.uid || !C.MA || !C.MA.notif || !C.MA.notif.send) return; try { C.MA.notif.send(uid, { type, from: C.pilotName(), text, link: "index.html#/post/" + p.id + (sub ? "/c" : "") }, "post_" + p.id + "_" + C.user.uid + "_" + tag); } catch (_) { /* facultatif */ } };
  const ping = (p, type, text, tag) => tell(p.uid, p, type, text, tag, type === "comment");
  /** prévient les pilotes mentionnés avec @ (skip : ceux qui reçoivent déjà une autre notification) */
  async function mentions(p, text, tag, sub, skip) { if (!window.MAAt || !/@/.test(text)) return; (await window.MAAt.resolve(text)).filter((u) => !(skip || []).includes(u)).forEach((u) => tell(u, p, "mention", text.slice(0, 80), "m" + tag, sub)); }
  const busy = new Set(), sent = new Set();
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
    const p = posts.get(id); if (!guard() || busy.has("s" + id)) return; busy.add("s" + id); const had = saved.has(id), was = saved.get(id), d = had ? (was ? -1 : 0) : 1, step = (x) => { if (p) p.nSaves = Math.max(0, (p.nSaves | 0) + x); }, ref = C.db.collection("users").doc(C.user.uid).collection("saved_posts").doc(id);
    if (had) saved.delete(id); else saved.set(id, true); step(d); repaint(id);
    try {
      const b = C.db.batch(); if (had) b.delete(ref); else b.set(ref, { at: C.FieldValue.serverTimestamp(), n: true });
      if (d) b.update(C.db.collection("posts").doc(id), { nSaves: C.FieldValue.increment(d) }); await b.commit(); C.toast(T(had ? "Post retiré de tes enregistrements." : "Post enregistré : retrouve-le dans tes posts, sur ton profil."), "ok");
    } catch (_) { if (had) saved.set(id, was); else saved.delete(id); step(-d); repaint(id); C.toast(T("Action refusée : réessaie dans un instant."), "err"); }
    busy.delete("s" + id);
  }
  /** partage réellement fait (chat, lien, autre appli) : compté une fois par pilote */
  async function shared(id) {
    const p = posts.get(id); if (!C.user || !p) return; const ref = C.db.collection("post_shares").doc(id + "_" + C.user.uid);
    try { if (sent.has(ref.id) || (await ref.get()).exists) return; } catch (_) { /* pas encore partagé */ } if (sent.has(ref.id)) return; sent.add(ref.id);
    try { const b = C.db.batch(); b.set(ref, { post: id, uid: C.user.uid, createdAt: C.FieldValue.serverTimestamp() }); b.update(C.db.collection("posts").doc(id), { nShares: C.FieldValue.increment(1) }); await b.commit(); p.nShares = (p.nShares | 0) + 1; repaint(id); } catch (_) { /* déjà compté */ }
  }
  const linkOf = (id) => location.origin + "/#/post/" + id;
  function share(id) {
    const p = posts.get(id); if (!p) return; const car = p.type === "car" && p.data ? C.carsById.get(p.data.car) : null;
    window.MAShareSheet.open({ kind: "post", id, share: window.MAStoryShare.of.post(p), name: p.name, text: p.text || T(label[p.type] || ""), img: p.type === "photo" ? med(p.media && p.media[0] && p.media[0].u) : p.type === "video" ? med(p.video && p.video.p) : car ? C.safeUrl(car.image) || "" : "" });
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
    row("link", "Copier le lien"); if (own && p.type !== "poll") row("edit", "Modifier le texte"); if (own || C.isAdmin) row("del", "Supprimer le post", true); if (!own) { row("report", "Signaler", true); if (C.user) row("block", "Bloquer ce pilote", true); }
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
    const l = sheet(T("Modifier le texte"), `<form class="po-edit"><textarea maxlength="${max}" rows="5" data-focus data-at data-mention-ok aria-label="${T("Texte du post")}">${esc(p.text || "")}</textarea><button type="submit" class="cta-btn fill-btn w-100">${T("Enregistrer")}</button></form>`);
    l.querySelector("form").addEventListener("submit", async (e) => {
      e.preventDefault(); const text = l.querySelector("textarea").value.trim().slice(0, max); if (p.type === "thought" && !text) return;
      try { await C.db.collection("posts").doc(p.id).update({ text, edited: true, tags: Array.from(tagsOf(text).keys()) }); announce(p.id, tagsOf(text)); p.text = text; p.edited = true; closeSheet(); document.querySelectorAll(`.po[data-post="${p.id}"]`).forEach((el) => { const t = document.createElement("div"); mount(t, [p]); if (t.firstElementChild) el.replaceWith(t.firstElementChild); }); }
      catch (er) { C.toast(T("Modification refusée : ") + (er && er.message), "err"); }
    });
  }

  // ------------------------------------------------------------------ commentaires : fils à un niveau (réponses sous le commentaire), j'aime, mentions
  const comHtml = (c, p, on) => `<li data-c="${esc(c.id)}"><a href="#/pilote/${encodeURIComponent(c.uid)}">${C.avatarImg(c.avatar, "po-av s")}</a><div><p><b>${esc(c.name || T("Pilote"))}</b> <span class="po-cm">${esc(c.text)}</span></p>${window.MAComPic ? window.MAComPic.html(c.img) : ""}<small>${esc(ago(tsMs(c.createdAt)))} · <button type="button" class="b" data-c-re>${T("Répondre")}</button>${c.uid === me() || p.uid === me() || C.isAdmin ? ` · <button type="button" data-c-del>${T("Supprimer")}</button>` : ""}${c.uid !== me() ? ` · <button type="button" data-c-rep>${T("Signaler")}</button>` : ""}</small></div><button type="button" class="po-cl${on ? " on" : ""}" data-c-like aria-pressed="${on}" aria-label="${T("J'aime")}">${svg("heart")}<span data-no-i18n>${c.nLikes > 0 ? short(c.nLikes) : ""}</span></button></li>`;
  async function comments(id) {
    const p = posts.get(id); if (!p) return; let list = [], to = null; const mineC = new Set(), open = new Set(), wait = new Set();
    const l = sheet(T("Commentaires"), `<ul class="po-coms" aria-live="polite"><li class="po-wait"><span class="po-spin"></span></li></ul>${C.user ? `<div class="po-re" hidden><span></span><button type="button" data-c-unre aria-label="${T("Annuler la réponse")}">×</button></div><form class="po-cform">${C.avatarImg(C.profile && C.profile.avatar, "po-av s")}<input type="text" maxlength="500" autocomplete="off" enterkeyhint="send" data-at data-mention-ok placeholder="${T("Ajouter un commentaire…")}" aria-label="${T("Ton commentaire")}"><button type="submit" class="cta-btn fill-btn compact-btn">${T("Publier")}</button></form>` : `<div class="po-cform"><button type="button" class="cta-btn fill-btn w-100" data-c-login>${T("Se connecter pour commenter")}</button></div>`}`, "po-csheet");
    const ul = l.querySelector("ul"), f = l.querySelector("form"), bar = l.querySelector(".po-re"), inp = f && f.querySelector("input[type=text]"), pic = {}; if (f && window.MAComPic) window.MAComPic.mount(f, pic);
    const draw = () => {
      const ids = new Set(list.map((c) => c.id)), kids = new Map(), tops = []; list.forEach((c) => { if (c.parent && ids.has(c.parent)) { if (!kids.has(c.parent)) kids.set(c.parent, []); kids.get(c.parent).unshift(c); } else tops.push(c); });   // réponse dont le commentaire a été supprimé : remonte au premier niveau
      const one = (c) => comHtml(c, p, mineC.has(c.id));
      ul.innerHTML = tops.length ? tops.map((c) => { const k = kids.get(c.id) || [], cut = k.length > 3 && !open.has(c.id) ? k.slice(0, 2) : k; return one(c) + (k.length ? `<li class="po-kids"><ul>${cut.map(one).join("")}</ul>${cut.length < k.length ? `<button type="button" class="po-link" data-c-more="${esc(c.id)}">${T("Voir les autres réponses")} (${k.length - cut.length})</button>` : ""}</li>` : ""); }).join("") : `<li class="po-wait">${T("Aucun commentaire. Lance la discussion !")}</li>`;
    };
    const answer = (c) => { to = c; if (!bar) return; bar.hidden = !c; if (!c) return; bar.firstElementChild.textContent = T("Réponse à") + " " + (c.name || T("Pilote")); const at = "@" + C.MA.mentionToken(c.name || "") + " "; if (c.uid !== me() && !inp.value.startsWith(at)) inp.value = at + inp.value.replace(/^@\S+\s*/, ""); inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); };
    async function likeC(c) {
      if (!guard() || wait.has(c.id)) return; wait.add(c.id); const had = mineC.has(c.id), set = (on) => { if (on) mineC.add(c.id); else mineC.delete(c.id); c.nLikes = Math.max(0, (c.nLikes | 0) + (on ? 1 : -1)); const b = ul.querySelector(`[data-c="${c.id}"] [data-c-like]`); if (b) { b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); b.lastElementChild.textContent = c.nLikes > 0 ? short(c.nLikes) : ""; } };
      set(!had);
      try { const b = C.db.batch(), r = C.db.collection("comment_likes").doc(c.id + "_" + C.user.uid); if (had) b.delete(r); else b.set(r, { c: c.id, post: id, uid: C.user.uid, createdAt: C.FieldValue.serverTimestamp() }); b.update(C.db.collection("post_comments").doc(c.id), { nLikes: C.FieldValue.increment(had ? -1 : 1) }); await b.commit(); if (!had) tell(c.uid, p, "like", (c.text || T("Photo")).slice(0, 80), "cl" + c.id.slice(0, 13), true); }
      catch (e) { set(had); C.toast(T("Action refusée : réessaie dans un instant."), "err"); console.warn("J'aime du commentaire :", e && e.message); }
      wait.delete(c.id);
    }
    l.addEventListener("click", (e) => {
      const t = e.target; if (t.closest('a[href^="#"]')) { closeSheet(); return; } if (t.closest("[data-c-login]")) { closeSheet(); C.requireLogin(); return; } if (t.closest("[data-c-unre]")) { answer(null); return; }
      const m = t.closest("[data-c-more]"); if (m) { open.add(m.dataset.cMore); draw(); return; }
      const li = t.closest("[data-c]"), c = li && list.find((x) => x.id === li.dataset.c); if (!c) return;
      if (t.closest("[data-c-like]")) likeC(c); else if (t.closest("[data-c-re]")) { if (C.user) answer(c); else { closeSheet(); C.requireLogin(); } }
      else if (t.closest("[data-c-rep]")) report({ path: "post_comments/" + c.id, id: c.id, uid: c.uid, name: c.name, text: c.text || T("Photo") });
      else if (t.closest("[data-c-del]")) delComment(c.id, id).then(() => { if (window.MAComPic) window.MAComPic.drop(c); list = list.filter((x) => x !== c); if (to === c) answer(null); if (layer === l) draw(); }).catch((er) => C.toast(T("Suppression refusée : ") + (er && er.message), "err"));
    });
    if (f) f.addEventListener("submit", async (e) => {
      e.preventDefault(); const b = f.querySelector("[type=submit]"), text = inp.value.trim().slice(0, 500), say = text ? text.slice(0, 80) : T("Photo"), re = to && list.includes(to) ? to : null; if ((!text && !pic.file) || b.disabled || !guard()) return; b.disabled = true;
      const top = re ? (re.parent && list.some((x) => x.id === re.parent) ? re.parent : re.id) : "", cid = newId(), doc = Object.assign({ post: id, owner: p.uid, uid: C.user.uid, name: C.pilotName().slice(0, 40), avatar: String((C.profile && C.profile.avatar) || "").slice(0, 500), text, createdAt: C.FieldValue.serverTimestamp() }, top ? { parent: top } : {});
      try {
        const img = pic.file ? await window.MAComPic.upload(pic) : ""; if (img) doc.img = img;
        const w = C.db.batch(); w.set(C.db.collection("post_comments").doc(cid), doc); w.update(C.db.collection("posts").doc(id), { nCom: C.FieldValue.increment(1), lastCom: cid }); w.set(C.db.collection("feed_rate").doc(C.user.uid), { at: C.FieldValue.serverTimestamp() }); await w.commit();
        inp.value = ""; if (window.MAComPic) window.MAComPic.clear(pic); answer(null); if (top) open.add(top); list.unshift(Object.assign({ id: cid }, doc, { createdAt: Date.now() })); p.nCom = (p.nCom | 0) + 1; if (layer === l) { draw(); if (!top) ul.scrollTop = 0; else { const n = ul.querySelector(`[data-c="${cid}"]`); if (n) n.scrollIntoView({ block: "nearest" }); } } repaint(id);
        const tag = cid.slice(0, 13); if (re) tell(re.uid, p, "reply", say, "r" + tag, true); if (!re || re.uid !== p.uid) ping(p, "comment", say, "c" + tag); mentions(p, text, tag, true, [p.uid, re && re.uid]);
      } catch (er) { C.toast(er && er.code === "permission-denied" ? T("Doucement : attends quelques secondes avant de recommencer.") : T("Commentaire non envoyé."), "err"); }
      b.disabled = false;
    });
    const likes = C.user ? C.db.collection("comment_likes").where("post", "==", id).where("uid", "==", C.user.uid).limit(300).get().then((s) => s.docs.forEach((d) => mineC.add(d.data().c)), () => {}) : null;
    try { const [s] = await Promise.all([C.db.collection("post_comments").where("post", "==", id).limit(300).get(), likes]); list = s.docs.map((d) => Object.assign({ id: d.id }, d.data())).filter((c) => !hidden(c)).sort((a, b) => (a.id < b.id ? -1 : 1)); } catch (_) { /* liste vide */ }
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
    try { const [s] = await Promise.all([C.db.collection("posts").doc(id).get(), ready()]); if (!C.Router.is("post")) return; if (!s.exists || expired(Object.assign({}, s.data()))) { box.innerHTML = `<div class="empty-note">${T("Ce post n'existe plus.")}</div>`; return; } const p = keep(s); await Promise.resolve(C.authReady).catch(() => null); await mine([id]); box.innerHTML = ""; mount(box, [p]); if (!box.children.length) box.innerHTML = `<div class="empty-note">${T("Tu as bloqué ce pilote.")}</div>`; else if (r.com) comments(id); }
    catch (_) { box.innerHTML = `<div class="empty-note">${T("Post indisponible pour le moment.")}</div>`; }
  }
  function tile(p) {
    const m = p.type === "photo" ? med(p.media && p.media[0] && p.media[0].u) : p.type === "video" ? med(p.video && p.video.p) : "", d = p.data || {}; let inner;
    if (m) inner = `${LOAD}<img src="${esc(m)}" alt="" loading="lazy" decoding="async" data-fade>`; else if (p.type === "video") inner = `<span class="pst-ic">${svg("play")}</span>`;
    else if (p.type === "thought") inner = `<span class="pst-th po-bg${Math.max(0, Math.min(6, Number(p.bg) | 0))}">${esc(String(p.text || "").slice(0, 90))}</span>`;
    else if (p.type === "outing") inner = window.MAOuting.tile(p);
    else if (p.type === "poll") { const x = pollOf(p), s = window.MAPolls.shares(x.v); inner = `<span class="pst-pl"><b>${esc(String(p.text || "").slice(0, 80))}</b>${x.o.map((_, i) => `<i style="--p:${Math.max(6, s[i])}%"></i>`).join("")}</span>`; }
    else if (p.type === "lap") inner = `<span class="pst-lap"><b>${esc(d.chrono)}</b><small>${esc(d.track)}</small></span>`;
    else if (p.type === "car") { const c = C.carsById.get(d.car), im = c && C.safeUrl(c.image); inner = im ? `<img src="${esc(im)}" alt="" loading="lazy" data-fallback="car">` : `<span class="pst-lap"><small>${esc(c ? nameOf(c) : "")}</small></span>`; }
    else inner = `<span class="pst-cards">${(p.type === "pack" ? (d.cards || []).slice(0, 3) : [d.card]).map((id) => `<i>${cardEl(id)}</i>`).join("")}</span>`;
    return `<a class="pst-t" href="#/post/${encodeURIComponent(p.id)}" data-po-tile="${esc(p.id)}" aria-label="${T("Voir le post")}">${inner}${p.type === "photo" && p.media.length > 1 ? `<em>${svg("multi")}</em>` : p.type === "video" ? `<em>${svg("play")}</em>` : ""}</a>`;
  }
  /** derniers posts d'un pilote, sur son profil */
  async function mini(uid, box) {
    if (!box) return; const my = box.dataset.uid = uid; let L = []; try { await ready(); L = (await C.db.collection("posts").where("uid", "==", uid).limit(6).get()).docs.map(keep).filter((p) => !hidden(p)); } catch (_) { /* fil indisponible */ }
    if (box.dataset.uid !== my || !box.isConnected) return;
    box.innerHTML = L.length ? L.map(tile).join("") : `<div class="empty-note">${T(uid === me() ? "Tu n'as encore rien publié." : "Ce pilote n'a encore rien publié.")}</div>`;
  }
  const gr = { uid: "", tag: "", mode: "mine", last: null, tok: 0 };
  async function grid(reset) {
    const box = $("posts-grid"), btn = $("posts-grid-more"); if (!box) return; const my = reset ? ++gr.tok : gr.tok; if (reset) { gr.last = null; box.innerHTML = Array(6).fill('<i class="skel pst-t"></i>').join(""); btn.hidden = true; }
    let L = [], n = 0;
    try {
      await ready();
      if (gr.mode === "saved") {
        let q = C.db.collection("users").doc(gr.uid).collection("saved_posts").limit(GRID); if (gr.last) q = q.startAfter(gr.last);
        const s = await q.get(); n = s.docs.length; if (n) gr.last = s.docs[n - 1];
        L = (await Promise.all(s.docs.map((d) => C.db.collection("posts").doc(d.id).get().catch(() => null)))).filter((x) => x && x.exists).map(keep);
      } else { let q = (gr.mode === "tag" ? C.db.collection("posts").where("tags", "array-contains", gr.tag) : C.db.collection("posts").where("uid", "==", gr.uid)).limit(GRID); if (gr.last) q = q.startAfter(gr.last); const s = await q.get(); n = s.docs.length; if (n) gr.last = s.docs[n - 1]; L = s.docs.map(keep); }
    } catch (e) { console.warn("Posts du pilote :", e && e.message); }
    if (my !== gr.tok) return; if (reset) box.innerHTML = ""; L = L.filter((p) => !hidden(p));
    box.insertAdjacentHTML("beforeend", L.map(tile).join("")); btn.hidden = n < GRID;
    if (reset && !L.length) box.innerHTML = `<div class="po-empty wide"><p>${T(gr.mode === "tag" ? "Aucun post avec ce mot pour le moment." : gr.mode === "saved" ? "Aucun post enregistré. Touche le marque-page sous un post pour le garder ici." : gr.uid === me() ? "Tu n'as encore rien publié." : "Ce pilote n'a encore rien publié.")}</p>${gr.mode === "mine" && gr.uid === me() ? `<button type="button" class="cta-btn fill-btn" data-post-new>${T("Ajouter un post")}</button>` : ""}</div>`;
  }
  async function enterPosts(r) {
    await Promise.resolve(C.authReady).catch(() => null); if (!C.Router.is("posts")) return;
    const own = r.uid === me(), sw = $("posts-switch"), pg = $("page-posts"), h = pg.querySelector(".page-title"), a = pg.querySelector(".hd-back");
    if (gr.uid !== r.uid || gr.mode === "tag") gr.mode = "mine"; gr.uid = r.uid; if (!own) gr.mode = "mine"; sw.hidden = !own;
    sw.querySelectorAll("[data-pg]").forEach((b) => { const on = b.dataset.pg === gr.mode; b.classList.toggle("active", on); b.setAttribute("aria-selected", String(on)); });
    h.textContent = T(own ? "Mes posts" : "Posts du pilote"); a.setAttribute("href", "#/pilote/" + encodeURIComponent(r.uid)); a.setAttribute("data-back", "#/pilote/" + encodeURIComponent(r.uid)); grid(true);
  }
  /** tous les posts qui contiennent un même # */
  async function enterTag(r) {
    await Promise.resolve(C.authReady).catch(() => null); if (!C.Router.is("tag")) return; const pg = $("page-posts"), a = pg.querySelector(".hd-back"), h = pg.querySelector(".page-title");
    gr.mode = "tag"; gr.uid = ""; gr.tag = tagKey(r.tag); $("posts-switch").hidden = true; h.textContent = "#" + gr.tag; h.dataset.noI18n = ""; a.setAttribute("href", "#/"); a.setAttribute("data-back", "#/"); grid(true);
  }
  /** post tout juste publié : en tête du fil, sans recharger */
  function published(p) { posts.set(p.id, p); liked.set(p.id, false); feed.ids.unshift(p.id); mentions(p, p.text || "", "post"); announce(p.id, tagsOf(p.text)); const box = $("posts-feed"); if (box) { box.querySelectorAll(".po-empty").forEach((e) => e.remove()); if (view() === "grid") paintFeed(); else { const t = document.createElement("div"); mount(t, [p]); if (t.firstElementChild) box.prepend(t.firstElementChild); } foot(); } if (C.Router.is("home")) window.scrollTo({ top: 0, behavior: "smooth" }); else C.Router.go("/"); }

  // apparition en fondu : l'image n'est montrée qu'une fois entièrement décodée (plus d'affichage par morceaux)
  const reveal = (e) => { const i = e.target; if (!i || i.tagName !== "IMG" || !("fade" in i.dataset) || i.classList.contains("in")) return; const ok = () => { i.classList.add("in"); const l = i.parentElement && i.parentElement.querySelector(":scope > .ld"); if (l) l.classList.add("off"); }; if (e.type === "load" && i.decode) i.decode().then(ok, ok); else ok(); };
  document.addEventListener("load", reveal, true); document.addEventListener("error", reveal, true);

  window.MA.register("Posts", { mini, tagsOf, tagKey, published, newId, body, cardEl, nameOf, delComment, shared, sheet, closeSheet, svg, report });
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx; const R = ctx.Router;
    window.MAPolls.source("post", { get: (id) => { const p = posts.get(id); return p ? pollOf(p) : null; }, ref: (id) => C.db.collection("posts").doc(id), vote: (id, u) => C.db.collection("post_votes").doc(id + "_" + u), step: (id, i, n) => { const p = posts.get(id); if (p) p["v" + i] = Math.max(0, (Number(p["v" + i]) | 0) + n); } });
    R.register("home", { enter: () => { Promise.resolve(C.authReady).catch(() => null).then(() => { if (R.is("home")) enterHome(); }); }, leave: () => document.querySelectorAll(".po-vid video").forEach((v) => v.pause()) });
    R.register("post", { enter: enterPost, leave: () => { const b = $("post-one"); if (b) b.innerHTML = ""; } });
    R.register("posts", { enter: enterPosts }); R.register("tag", { enter: enterTag });
    document.addEventListener("ma:auth", () => { const r = R.current(), m = $("pub-msg-btn"); if (m && r && r.name === "pilot" && r.params.uid === me()) m.hidden = true; feed.ids = []; feed.last = null; feed.end = false; feed.at = 0; seenAt = null; liked.clear(); savedFor = ""; saved.clear(); if (R.is("home")) enterHome(); });
    document.addEventListener("ma:pull-refresh", () => { if (R.is("home")) refreshHome(); });
    document.addEventListener("ma:blocks", () => { document.querySelectorAll(".po[data-post]").forEach((el) => { const p = posts.get(el.dataset.post); if (p && hidden(p)) el.remove(); }); });
    document.addEventListener("ma:route", (e) => { const r = e.detail, b = $("pub-posts-btn"); if (r.name === "pilot") { const m = $("pub-msg-btn"), u = r.params.uid; if (m) { m.hidden = !u || u === me() || !!(window.MABlocks && window.MABlocks.has(u)); m.href = "#/chat/dm/" + encodeURIComponent(u); } } if (b && r.name === "pilot") { b.href = "#/posts/" + encodeURIComponent(r.params.uid); b.querySelector("span").textContent = T(r.params.uid === me() ? "Mes posts" : "Posts"); $("pub-stat-cards").href = r.params.uid === me() ? "#/jouer/collection" : "#/classement/collection"; } closeSheet(); });
    let tapT = 0, tapEl = null;
    document.addEventListener("click", (e) => {
      const t = e.target; if (!t.closest) return;
      if (t.closest("#feed-refresh")) { refreshHome(); return; } if (t.closest("[data-posts-retry]")) { more(true); return; } if (t.closest("#posts-end")) { $("posts-end").disabled = true; more(false); return; }
      const fv = t.closest("[data-fv]"); if (fv) { if (fv.dataset.fv !== view()) { try { localStorage.setItem(VIEW, fv.dataset.fv); } catch (_) { /* gardé pour cette page seulement */ } document.querySelectorAll("#posts-feed video").forEach((v) => v.pause()); paintFeed(); foot(); } return; }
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
