/**
 * MOTORAUTO — un post, une fiche voiture, une carte, un pack, un chrono ou une autre story, posé dans une story.
 * Champ « share » d'une story : { k, id, n, a, t, x, i, c, v, y }
 *   k : post | car | pcar | card | pack | lap | story ; id : ce qu'on ouvre au toucher ; n, a : pilote (nom, photo) ; t, x : titre et texte
 *   i : image du stockage du site ; c : cartes (identifiants) ; v : voiture du catalogue ; y : hauteur dans l'écran, en %
 *   MAStoryShare.start(share)  ouvre la création d'une story avec ce partage déjà posé
 *   MAStoryShare.html(share)   dessin commun à l'éditeur (story-maker.js) et à la lecture (pilot-stories.js)
 */
(function () {
  "use strict";
  let C = null; const shown = new Map(), STO = /^https:\/\/firebasestorage\.googleapis\.com\//;
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s), esc = (s) => C.esc(String(s == null ? "" : s)), cut = (s, n) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
  const med = (u) => (STO.test(String(u || "")) ? C.safeUrl(u) : "") || "", list = (c) => (Array.isArray(c) ? c : []).slice(0, 12).map(String), carOf = (id) => (id ? C.carsById.get(String(id)) : null);
  const make = (k, id, o) => { const s = { k, id: String(id || "").slice(0, 120) }; [["n", 40], ["t", 120], ["x", 200]].forEach(([f, n]) => { const v = cut(o[f], n); if (v) s[f] = v; }); if (o.a) s.a = String(o.a).slice(0, 500); if (med(o.i)) s.i = med(o.i).slice(0, 800); if (o.c && o.c.length) s.c = list(o.c); if (o.v) s.v = String(o.v).slice(0, 80); return s; };
  const mine = () => ({ n: C.pilotName(), a: (C.profile && C.profile.avatar) || "" });

  const of = {
    post(p) {
      const d = p.data || {}, o = { n: p.name, a: p.avatar, x: p.text };
      if (p.type === "photo") o.i = p.media && p.media[0] && p.media[0].u; else if (p.type === "video") o.i = p.video && p.video.p;
      else if (p.type === "card") o.c = [d.card]; else if (p.type === "pack") { o.c = d.cards; o.t = d.label; } else if (p.type === "car") o.v = d.car;
      else if (p.type === "lap") { o.t = d.chrono; o.x = [d.track, d.car, p.text].filter(Boolean).join(" · "); } else if (p.type === "outing") o.t = d.place || T("Sortie"); else if (p.type === "poll") { o.t = p.text; o.x = T("Sondage"); }
      return make("post", p.id, o);
    },
    car: (id) => make("car", id, { v: id }), card: (id) => make("card", id, Object.assign(mine(), { c: [id] })), pack: (ids, label) => make("pack", "pack", Object.assign(mine(), { c: ids, t: label || T("Pack") })),
    pcar: (c) => make("pcar", c.id, { n: c.pilot, a: c.avatar, t: c.name || T("Voiture"), x: [c.year, c.engine, c.power ? c.power + " ch" : ""].filter(Boolean).join(" · "), i: (c.photos || [])[0] }),
    lap: (l) => make("lap", l.docId || l.id, Object.assign(mine(), { t: l.chrono, x: [l.track, l.carName].filter(Boolean).join(" · "), v: l.carId })),
    story: (s) => make("story", s.id, { n: s.name, a: s.avatar, i: s.kind === "vid" ? s.p : s.u })
  };

  const fan = (ids) => { const l = ids.slice(0, 5), m = (l.length - 1) / 2; return `<span class="ss-fan n${l.length}">${l.map((id, i) => `<i style="--k:${i - m}">${window.MAPosts.cardEl(id)}</i>`).join("")}</span>`; };
  const pic = (u, cls) => `<img class="ss-img${cls ? " " + cls : ""}" src="${esc(u)}" alt="" draggable="false" data-gone>`;
  function carBox(id) { const c = carOf(id); if (!c) return `<b class="ss-t">${T("Voiture")}</b>`; const s = c.stats || {}, u = C.safeUrl(c.image || ""); return `${u ? `<img class="ss-img wide" src="${esc(u)}" alt="" draggable="false" data-fallback="car">` : ""}<span class="ss-b"><b class="ss-t">${esc(window.MAPosts.nameOf(c))}</b><small>${esc([s.power ? s.power + " ch" : "", c.years].filter(Boolean).join(" · "))}</small></span>`; }
  const who = (s) => (s.n ? `<span class="ss-who">${C.avatarImg(s.a, "ss-av")}<b data-no-i18n>${esc(s.n)}</b></span>` : "");
  /** l'intérieur du cadre, selon ce qui est partagé */
  function inner(s) {
    const ids = list(s.c), t = s.t ? `<b class="ss-t">${esc(s.t)}</b>` : "", x = s.x ? `<span class="ss-x">${esc(s.x)}</span>` : "", txt = t || x ? `<span class="ss-b">${t}${x}</span>` : "";
    if (s.k === "card" && ids.length) return `<span class="ss-one">${window.MAPosts.cardEl(ids[0])}</span>`;
    if (s.k === "pack") return `${fan(ids)}<span class="ss-b mid">${t}<small>${ids.length} ${T(ids.length > 1 ? "cartes" : "carte")}</small></span>`;
    if (s.k === "car") return carBox(s.v || s.id);
    if (s.k === "lap") return `${who(s)}<span class="ss-b mid"><b class="ss-lap">${esc(s.t)}</b>${x}</span>`;
    if (s.k === "story") return `${who(s)}${med(s.i) ? pic(med(s.i), "tall") : `<span class="ss-b">${T("Story")}</span>`}`;
    const body = med(s.i) ? pic(med(s.i)) : ids.length > 1 ? fan(ids) : ids.length ? `<span class="ss-one in">${window.MAPosts.cardEl(ids[0])}</span>` : s.v ? carBox(s.v) : "";
    return who(s) + body + (body || t ? txt : `<span class="ss-b big">${esc(s.x || "")}</span>`);
  }
  const KIND = ["post", "car", "pcar", "card", "pack", "lap", "story"], ok = (s) => !!s && KIND.includes(s.k) && typeof s.id === "string";
  const say = { post: "Voir le post", car: "Voir la voiture", pcar: "Voir la voiture", card: "Voir la carte", pack: "Voir les cartes", lap: "Voir le chrono", story: "Voir la story" };
  const y = (s) => { const n = Number(s.y); return isFinite(n) ? Math.max(20, Math.min(75, n)) : 46; };
  /** id : story lue (le cadre s'ouvre au toucher) ; sans id : éditeur */
  function html(s, id) { if (!ok(s)) return ""; if (id) shown.set(id, s); return `<div class="ss-w"><${id ? `button type="button" data-ss="${esc(id)}" aria-label="${T(say[s.k])}"` : "span"} class="ss ss-${s.k}" style="top:${y(s)}%">${inner(s)}${id ? `<em>${T(say[s.k])}</em>` : ""}</${id ? "button" : "span"}></div>`; }
  const alt = (s) => cut(s.k === "car" ? (carOf(s.v || s.id) ? window.MAPosts.nameOf(carOf(s.v || s.id)) : "") : s.t || s.x || (s.n ? T("Story de") + " " + s.n : ""), 200) || T("Partage");

  function follow(s) {
    window.MAStories.close(); const go = (p) => setTimeout(() => C.Router.go(p), 60), e = encodeURIComponent;
    if (s.k === "post") go("/post/" + e(s.id)); else if (s.k === "car") go("/voiture/" + e(s.v || s.id)); else if (s.k === "pcar") go("/voiture-pilote/" + e(s.id)); else if (s.k === "story") setTimeout(() => window.MAPilotStories.openOne(s.id), 60);
    else if (s.k === "lap") go(carOf(s.v) ? "/voiture/" + e(s.v) : "/classement/chronos");
    else { const ids = list(s.c); setTimeout(() => window.MAPosts.sheet(s.t || T("Carte"), `<div class="po-cards ss-all n${Math.min(5, ids.length)}">${ids.map((id) => `<div class="po-card">${window.MAPosts.cardEl(id)}</div>`).join("")}</div>`), 60); }
  }
  async function start(s) {
    if (!C.user) { C.requireLogin(); return; } if (!ok(s)) return;
    if (C.MA.mute && C.MA.mute.active && C.MA.mute.active()) { C.toast(C.MA.mute.message(), "err"); return; }
    window.MAPosts.closeSheet(); if (window.MALazy) await window.MALazy.load("story");
    if (window.MAStoryMaker) window.MAStoryMaker.open({ share: s }); else C.toast(T("Chargement impossible : vérifie ta connexion."), "err");
  }
  window.MA.register("StoryShare", { of, html, inner, start, alt, ok });
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    document.addEventListener("click", (e) => {
      const t = e.target; if (!t.closest) return; let b;
      if ((b = t.closest("[data-ss]"))) { const s = shown.get(b.dataset.ss); if (s) { e.preventDefault(); follow(s); } }
      else if ((b = t.closest("[data-story-car]"))) start(of.car(b.dataset.storyCar));
    });
  });
})();
