/**
 * MOTORAUTO — « Mon année » (ADD-209) et bandeau « Vérifie ton e-mail » (ADD-205).
 *  - Mon année : récapitulatif façon story (série, cartes, marque, chronos, posts, classement), à partager en story, dans le fil ou en image.
 *  - Bandeau discret quand l'adresse e-mail d'un compte avec mot de passe n'est pas vérifiée (hors Réglages, qui a déjà le sien).
 */
(function () {
  "use strict";
  let C = null;
  const $ = (id) => document.getElementById(id);
  const nf = (n) => new Intl.NumberFormat("fr-FR").format(n);

  // ---------------------------------------------------------------- Mon année : une story, dans la rangée de l'accueil du 29 décembre au 1er janvier, et toute l'année dans Réglages
  const T = (x) => (window.MAI18n ? window.MAI18n.t(x) : x), esc = (x) => C.esc(String(x == null ? "" : x)), G = window.MAGameCore;
  /** le 1er janvier (et tout le mois), c'est encore l'année passée qu'on regarde */
  const yearOf = () => { const d = new Date(); return d.getFullYear() - (d.getMonth() === 0 ? 1 : 0); };
  /** jours où la bulle est visible (date de Paris, comme le reste du jeu) */
  const inSeason = () => { const k = G.dayKey().slice(5); return k >= "12-29" || k === "01-01"; };
  const nameOf = (c) => { const b = String(c.brand || ""), m = String(c.model || "").replace(/\s*\(.*$/, ""); return m.toLowerCase().startsWith(b.toLowerCase() + " ") ? m : (b + " " + m).trim(); };
  const ms = (t) => (t && t.toMillis ? t.toMillis() : t && t.seconds ? t.seconds * 1000 : Number(t) || 0);
  let memo = null;
  async function stats() {
    const u = C.auth.currentUser; if (!u) return null; if (memo && memo.uid === u.uid && Date.now() - memo.at < 300000) return memo;
    const year = yearOf(), from = new Date(year, 0, 1).getTime(), to = new Date(year + 1, 0, 1).getTime(), inY = (t) => t >= from && t < to, no = (p, d) => Promise.resolve(p).catch(() => d), db = C.db;
    const [lapS, postS, all] = await Promise.all([no(db.collection("global_laps").where("pilotUid", "==", u.uid).limit(1000).get(), null), no(db.collection("posts").where("uid", "==", u.uid).limit(300).get(), null), window.MAGame ? no(window.MAGame.loadAll(false), null) : null, window.MACards ? no(window.MACards.load(false), null) : null, Promise.resolve(C.catReady).catch(() => null)]);
    const laps = lapS ? lapS.docs.map((d) => d.data()).filter((l) => inY(ms(l.createdAt))) : [], posts = postS ? postS.docs.map((d) => Object.assign({ id: d.id }, d.data())).filter((x) => inY(ms(x.createdAt))) : [];
    const by = new Map(), cars = new Set(); laps.forEach((l) => { const k = l.trackKey || l.track, a = by.get(k) || { n: 0, name: l.track || k, best: null }; a.n++; if (!a.best || l.chronoMs < a.best.chronoMs) a.best = l; by.set(k, a); if (l.carId) cars.add(l.carId); });
    const fav = Array.from(by.values()).sort((a, b) => b.n - a.n)[0] || null, col = (window.MACards && window.MACards.mine()) || {}, owned = col.owned || {};
    const have = window.MACards ? window.MACards.pool().filter((c) => (owned[c.id] || 0) > 0) : [], rk = (c) => G.ORDER.indexOf(window.MACards.rarityOf(c)), power = (c) => Number((c.stats || {}).power) || 0, best = have.slice().sort((a, b) => rk(a) - rk(b) || power(b) - power(a))[0] || null;
    const br = new Map(); have.forEach((c) => { if (!c.brand || c.circuit || c.livery || c.special) return; const a = br.get(c.brand) || []; a.push(c); br.set(c.brand, a); }); const top = Array.from(br.entries()).sort((a, b) => b[1].length - a[1].length)[0] || null;
    const st = all && window.MAGame ? window.MAGame.statsOf(u.uid) : {}, ranked = all ? Array.from(all.map.values()).filter((x) => x.xp > 0 && all.users.has(x.uid)).sort((a, b) => b.xp - a.xp) : [], likes = posts.reduce((n, x) => n + (Number(x.nLikes) || 0), 0), star = posts.slice().sort((a, b) => (b.nLikes | 0) - (a.nLikes | 0))[0] || null;
    const since = Date.parse(u.metadata && u.metadata.creationTime || "") || 0;
    memo = { uid: u.uid, at: Date.now(), year, name: C.pilotName ? C.pilotName() : "Pilote", avatar: (C.profile && C.profile.avatar) || "", since, laps: laps.length, records: by.size, cars: cars.size, cards: have.length, total: window.MACards ? window.MACards.pool().length : 0, opened: Number(col.opened) || 0, wins: Number((col.bt || {}).w) || 0, trades: Number(col.trades) || 0,
      track: fav ? fav.name : "", trackN: fav ? fav.n : 0, chrono: fav && fav.best ? fav.best.chrono : "", best, brand: top ? top[0] : "", brandN: top ? top[1].length : 0, brandCar: top ? top[1].slice().sort((a, b) => rk(a) - rk(b) || power(b) - power(a)).find((c) => c.image) || null : null,
      days: Number(st.best) || 0, badges: (st.badges || []).length, level: st.xp ? G.levelOf(st.xp).level : null, rank: ranked.findIndex((x) => x.uid === u.uid) + 1, pilots: ranked.length, posts: posts.length, likes, star };
    return memo;
  }
  const big = (n, t, sub) => `<b class="st-num" data-up="${Number(n) || 0}">${nf(Number(n) || 0)}</b><h2>${t}</h2>${sub ? `<p>${sub}</p>` : ""}`;
  /** les chiffres montent jusqu'à leur valeur quand la page arrive */
  function up() {
    if (document.documentElement.dataset.anim === "reduced" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    document.querySelectorAll(".sty .st-year [data-up]").forEach((el) => { const n = Number(el.dataset.up), t0 = performance.now(); if (n < 2) return; const go = (t) => { if (!el.isConnected) return; const k = Math.min(1, (t - t0) / 1100), v = Math.round(n * (1 - Math.pow(1 - k, 3))); el.textContent = nf(v); if (k < 1) requestAnimationFrame(go); }; requestAnimationFrame(go); });
  }
  function slidesOf(s) {
    const out = [], add = (cls, html, time, img) => out.push({ cls: "st-year " + cls, ms: time || 6500, html, img, on: up }), mid = (k, h) => `<div class="st-mid c"><small class="st-k">${T(k)}</small>${h}</div>`, one = (n, a, b) => T(n > 1 ? b : a), fresh = s.since && new Date(s.since).getFullYear() === s.year;
    add("y1", `<div class="st-mid c">${C.avatarImg(s.avatar, "st-ya")}<b class="st-yy" data-no-i18n>${s.year}</b><h2>${T("Ton année MOTORAUTO")}</h2><p>${fresh ? T("Pilote depuis le") + " " + new Date(s.since).toLocaleDateString((window.MAI18n && window.MAI18n.lang) || "fr", { day: "numeric", month: "long" }) + "." : T("Voici ce que tu en as fait.")}</p></div>`, 5000);
    if (s.days > 1) add("y2", mid("Ta plus longue série", big(s.days, T("jours d'affilée"), T("Sans en manquer un seul."))));
    if (s.cards) add("y3", mid("Ta collection", big(s.cards, one(s.cards, "carte", "cartes"), `${Math.max(1, Math.round((s.cards / Math.max(1, s.total)) * 100))} % ${T("de toutes les cartes du jeu")}${s.opened ? `, ${T("en")} ${nf(s.opened)} ${one(s.opened, "pack ouvert", "packs ouverts")}` : ""}.`)));
    if (s.best) add("y4", mid("Ta plus belle carte", `<div class="st-yc">${window.MACards.cardHtml(s.best, { owned: true, count: 0 })}</div>`), 7000);
    if (s.brand && s.brandN > 1) { const u = s.brandCar ? C.safeUrl(s.brandCar.image) : ""; add("y5 st-cover", `${u ? `<div class="st-ph"><img class="st-blur" src="${esc(u)}" alt="" aria-hidden="true"><img class="st-img" src="${esc(u)}" alt="" data-fallback="car"></div>` : ""}<div class="st-low"><small class="st-k">${T("Ta marque de l'année")}</small><h2 data-no-i18n>${esc(s.brand)}</h2><p>${nf(s.brandN)} ${T("cartes dans ta collection")}</p></div>`, 6500, u); }
    if (s.laps) add("y6", mid("Sur la piste", big(s.laps, one(s.laps, "chrono", "chronos"), s.track ? `${T("Ton circuit :")} <b data-no-i18n>${esc(s.track)}</b>${s.chrono ? `, ${T("en")} ${esc(s.chrono)}` : ""}` : "")));
    if (s.posts) add("y7", mid("Dans le fil", big(s.posts, one(s.posts, "post publié", "posts publiés"), s.likes ? `${nf(s.likes)} ${T("j'aime reçus")}.` : "")));
    if (s.rank) add("y8", mid("Au classement des pilotes", `<b class="st-num" data-no-i18n>${nf(s.rank)}<sup>${s.rank === 1 ? "er" : "e"}</sup></b><h2>${T("sur")} ${nf(s.pilots)} ${T("pilotes")}</h2>${s.level ? `<p>${T("Niveau")} ${Number(s.level.n)} · ${esc(T(s.level.name))}</p>` : ""}`));
    const cells = [[s.cards, "cartes"], [s.days, "jours d'affilée"], [s.laps, "chronos"], [s.posts, "posts"], [s.badges, "succès"], [s.wins, "victoires"]].filter((x) => x[0] > 0).slice(0, 4);
    add("y9", `<div class="st-mid c"><b class="st-yy mini" data-no-i18n>${s.year}</b><h2>${T("Merci d'avoir roulé avec nous")}</h2><div class="st-yg">${cells.map((x) => `<span><b>${nf(x[0])}</b><small>${T(x[1])}</small></span>`).join("")}</div><div class="st-ys"><button type="button" class="st-btn" data-year-go="story">${T("Dans ma story")}</button><button type="button" class="st-btn ghost" data-year-go="feed">${T("Dans le fil")}</button><button type="button" class="st-btn ghost" data-year-go="image">${T("Image")}</button></div></div>`, 20000);
    return out;
  }
  const story = () => { const y = yearOf(); return { id: "year", key: String(y), title: T("Ton année") + " " + y, sub: "", label: T("Ton année"), thumb: `<span class="hs-year" data-no-i18n><b>${y}</b></span>`, slides: async () => { const s = await stats(); return s ? slidesOf(s) : []; } }; };
  function openYear() { if (C.requireLogin()) window.MAStories.open([story()], 0); }
  document.addEventListener("click", async (e) => {
    const b = e.target.closest && e.target.closest("[data-year-go]"); if (!b || !memo) return; const s = memo, k = b.dataset.yearGo; b.disabled = true;
    try { const S = window.MAShare; if (k === "image") { await S.yearImage(s); return; } const cv = await S.yearCanvas(s); window.MAStories.close(); if (k === "story") S.toStory(cv); else S.toFeed(cv, T("Mon année sur MOTORAUTO") + " #motorauto" + s.year); }
    catch (_) { C.toast(T("Impossible de créer l'image. Réessaie."), "err"); } finally { b.disabled = false; }
  });

  // ---------------------------------------------------------------- bandeau e-mail
  function needsVerify() { const u = C && C.auth.currentUser; return !!(u && !u.emailVerified && (u.providerData || []).some((p) => p.providerId === "password")); }
  function bar() {
    let b = $("ma-verify-bar");
    if (!b) {
      b = document.createElement("div"); b.id = "ma-verify-bar"; b.className = "nudge"; b.setAttribute("role", "status"); b.hidden = true;
      b.innerHTML = '<span class="nudge-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13.5" rx="3"/><path d="M4 7.5l8 6 8-6"/></svg></span><b>Vérifie ton adresse e-mail</b><p>Ouvre le lien reçu par e-mail pour sécuriser ton compte. Pense à regarder dans les indésirables.</p><div class="nudge-act"><button type="button" class="cta-btn fill-btn" data-verify-done>C\'est fait</button><button type="button" class="cta-btn btn-ghost" data-verify-resend>Renvoyer le lien</button></div><button type="button" class="nudge-x" data-verify-hide aria-label="Masquer">×</button>';
      document.body.appendChild(b);
      b.addEventListener("click", async (e) => {
        if (e.target.closest("[data-verify-hide]")) { b.hidden = true; try { sessionStorage.setItem("ma_verify_hide", "1"); } catch (_) { /* ignoré */ } return; }
        if (e.target.closest("[data-verify-done]")) {
          const u = C.auth.currentUser; if (!u) return;
          try { await u.reload(); if (C.auth.currentUser.emailVerified) { b.hidden = true; C.toast("Adresse vérifiée, merci !", "ok"); } else C.toast("Pas encore vérifiée : ouvre d'abord le lien reçu par e-mail.", "err"); }
          catch (_) { C.toast("Vérification impossible pour le moment.", "err"); }
          return;
        }
        if (e.target.closest("[data-verify-resend]")) {
          const u = C.auth.currentUser; if (!u) return;
          try { await u.sendEmailVerification(); C.toast("E-mail de vérification envoyé.", "ok"); b.hidden = true; }
          catch (x) { C.toast(x && x.code === "auth/too-many-requests" ? "Trop de demandes, réessaie dans quelques minutes." : "Envoi impossible pour le moment.", "err"); }
        }
      });
    }
    return b;
  }
  function paint() {
    let hidden = false; try { hidden = sessionStorage.getItem("ma_verify_hide") === "1"; } catch (_) { /* ignoré */ }
    bar().hidden = hidden || !needsVerify() || /^#\/reglages/.test(location.hash);
  }
  window.MA.register("Year", { on: inSeason, story, open: openYear });
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    document.addEventListener("click", (e) => { if (e.target.closest("#my-year-btn")) openYear(); });
    document.addEventListener("ma:auth", () => setTimeout(paint, 600));
    document.addEventListener("ma:route", () => setTimeout(paint, 300));
    setTimeout(paint, 2500);
  });
})();
