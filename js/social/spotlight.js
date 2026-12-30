/**
 * MOTORAUTO — recherche globale (Ctrl/Cmd + K ou loupe de la barre du haut) :
 * voitures du catalogue, pilotes, cartes du jeu et annonces dans une seule fenêtre, résultats groupés par type.
 */
(function () {
  "use strict";
  let C = null, layer = null, input = null, list = null, pilots = null, listings = null, sel = 0, flat = [], loading = null, tags = [], tagQ = "", tagT = 0;
  const LIMIT = 6;
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

  async function loadRemote() {
    if (loading) return loading;
    loading = (async () => {
      try { pilots = (await window.MA.cols.list("users", { ttl: 600000, limit: 500 })).map((d) => ({ id: d.id, name: d.data().username || "Pilote", avatar: d.data().avatar || "" })); } catch (_) { pilots = []; }
      try { listings = []; } catch (_) { listings = []; }
      if (layer && !layer.hidden) draw();
    })();
    return loading;
  }
  /** hashtags du fil qui commencent par ce qui est tapé (avec ou sans #) ; ceux qui n'ont plus de post sont écartés */
  function findTags(q) {
    clearTimeout(tagT); const n = norm(q).replace(/^#/, "").trim(); if (n === tagQ) return; tagQ = n; if (n.length < 2 && !(n && q.startsWith("#")) || /[^\p{L}\p{N}_]/u.test(n)) { tags = []; return; }
    tagT = setTimeout(async () => {
      try {
        const s = await C.db.collection("post_tags").where("k", ">=", n).where("k", "<", n + "\uf8ff").limit(LIMIT).get(), L = await Promise.all(s.docs.map(async (d) => { const x = d.data(), p = await C.db.collection("posts").where("tags", "array-contains", x.k).limit(1).get(); const a = p.docs[0] && p.docs[0].data(); return a ? { href: "#/tag/" + encodeURIComponent(x.k), t: "#" + String(x.t || x.k), s: "Voir les posts", tag: true } : null; }));
        if (tagQ !== n) return; tags = L.filter(Boolean); if (layer && !layer.hidden) draw();
      } catch (_) { /* règles pas encore publiées */ }
    }, 220);
  }
  const PAGES = [["Catalogue", "#/catalogue", "voitures véhicules moteurs marques"], ["Moteurs", "#/moteurs", "engine"], ["Cartes", "#/jouer/cartes", "collection"], ["Boutique", "#/jouer/boutique", "packs cristaux roue"], ["Albums", "#/jouer/albums", "séries"], ["Fusion", "#/fusion", "doublons"], ["Échanges et marché", "#/jouer/echanges", "souhaits"], ["Histoire", "#/campagne", "campagne globe"], ["Entraînement", "#/jouer/minijeux", "jeux duel devine bataille"], ["Quiz", "#/quiz", "questions chrono survie intrus vrai faux"], ["Devine la voiture", "#/quiz/devine", "indices mystère"], ["Plus ou moins", "#/plusmoins", "série"], ["Bataille de cartes", "#/bataille", "combat multijoueur"], ["Duel", "#/duel", "course"], ["Défis personnels", "#/jouer/defis", "semaine jour saison"], ["Défis communautaires", "#/jouer/communautaires", "concours photo"], ["Succès", "#/succes", "badges niveau"], ["Clubs", "#/clubs", "équipe marque région"], ["Membres", "#/communaute/pilotes", "pilotes communauté"], ["Classement", "#/classement/chronos", "chronos circuits"], ["MOTORAUTO PRO", "#/pro", "modifications abonnement"], ["Réglages", "#/reglages", "profil compte mot de passe"], ["Apparence", "#/reglages/ambiance", "thème ambiance sombre clair néon"], ["Langue et confort", "#/reglages/confort", "taille texte animations"], ["Notifications", "#/reglages/notifications", "alertes push e-mails"], ["Confidentialité", "#/reglages/confidentialite", "bloqués garage public"], ["Nouveautés", "#/nouveautes", "mises à jour"], ["Contact", "#/contact", "aide message"]];
  const lens = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">', ARROW = lens + '<path d="M9 5l7 7-7 7"/></svg>', CLOCK = lens + '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/></svg>';
  const recent = () => { try { const l = JSON.parse(localStorage.getItem("ma_recent_q") || "[]"); return Array.isArray(l) ? l.filter((x) => typeof x === "string").slice(0, 5) : []; } catch (_) { return []; } };
  const keep = (q) => { q = q.trim().slice(0, 40); if (q.length < 2) return; try { localStorage.setItem("ma_recent_q", JSON.stringify([q].concat(recent().filter((x) => norm(x) !== norm(q))).slice(0, 5))); } catch (_) { /* ignoré */ } };
  function results(q) {
    const n = norm(q), esc = C.esc, out = [];
    if (!n) return out;
    const has = (...a) => window.MA.matchText(a.filter(Boolean).join(" "), q), found = window.MA.searchCars((C.cars || []).filter((c) => !(c.draft && !c.image)), q, 8);
    const cars = found
      .map((c) => ({ href: "#/voiture/" + encodeURIComponent(c.id), t: c.brand + " " + c.model, s: [c.years, c.category].filter(Boolean).join(" · "), img: c.image }));
    const pl = (pilots || []).filter((p) => has(p.name)).slice(0, LIMIT).map((p) => ({ href: "#/pilote/" + encodeURIComponent(p.id), t: p.name, s: "Pilote", img: p.avatar, round: true }));
    const sp = window.MACards && window.MACards.specials ? Array.from(window.MACards.specials().values()) : [];
    const mine = window.MACards && window.MACards.mine && window.MACards.mine() ? window.MACards.mine().owned || {} : {};
    const cards = sp.filter((s) => has(s.name, s.edition)).slice(0, 3).map((s) => ({ href: "#/jouer/collection", t: s.name, s: s.edition || "Édition limitée", img: s.image }))
      .concat((C.cars || []).filter((c) => mine[c.id] > 0 && has(c.brand + " " + c.model)).slice(0, 4).map((c) => ({ href: "#/jouer/collection", t: c.brand + " " + c.model, s: "Dans ta collection", img: c.image })));
    const ads = (listings || []).filter((l) => has(l.title, l.desc, l.name)).slice(0, LIMIT).map((l) => ({ href: "#/annonces", t: l.title || "Annonce", s: (l.price ? l.price + " € · " : "") + (l.name || ""), img: Array.isArray(l.photos) ? l.photos[0] : l.photo }));
    if (q.startsWith("#")) return tags.length ? [{ g: "Hashtags", a: tags }] : out;
    [[found.approx ? "Voitures proches de ta recherche" : "Voitures", cars], ["Pilotes", pl], ["Tes cartes", cards], ["Annonces", ads], ["Hashtags", tags], ["Pages", PAGES.filter((p) => window.MA.matchText(p[0] + " " + p[2], q)).slice(0, 5).map((p) => ({ href: p[1], t: p[0], s: "Ouvrir la page", page: true }))]].forEach(([g, a]) => { if (a.length) out.push({ g, a }); });
    return out;
  }
  function draw() {
    const esc = C.esc, q = input.value.trim();
    flat = [];
    if (!q) {
      const r = recent();
      list.innerHTML = `${r.length ? `<section><header><h3>Recherches récentes</h3><button type="button" data-spot-wipe>Effacer</button></header><div class="spot-card">${r.map((x) => `<button type="button" class="spot-item" data-spot-q="${esc(x)}"><i class="spot-ic">${CLOCK}</i><span><b data-no-i18n>${esc(x)}</b></span></button>`).join("")}</div></section>` : ""}<section><header><h3>Aller à</h3></header><div class="spot-go">${[0, 3, 2, 10, 13, 14, 12, 17].map((i) => `<a class="fx-chip spot-link" href="${PAGES[i][1]}">${PAGES[i][0]}</a>`).join("")}</div></section>`;
      return;
    }
    const groups = results(q);
    if (!groups.length) { list.innerHTML = `<p class="spot-hint"><b>Aucun résultat</b><small>Rien trouvé pour « ${esc(q)} ». Essaie un autre mot.</small></p>`; return; }
    list.innerHTML = groups.map((g) => `<section><header><h3>${g.g}</h3></header><div class="spot-card">` + g.a.map((r) => {
      const i = flat.push(r) - 1, im = C.safeUrl(r.img);
      return `<a class="spot-item${i === sel ? " on" : ""}" href="${esc(r.href)}" data-i="${i}">${im ? `<img src="${esc(im)}" alt="" loading="lazy" class="${r.round ? "round" : ""}" data-fallback="car">` : r.tag ? `<i class="spot-ic" aria-hidden="true">#</i>` : r.page ? `<i class="spot-ic">${ARROW}</i>` : `<span class="spot-noimg"></span>`}<span><b>${esc(r.t)}</b><small>${esc(r.s)}</small></span></a>`;
    }).join("") + "</div></section>").join("");
  }
  function open() {
    if (!layer) build();
    layer.hidden = false; document.documentElement.classList.add("spot-open"); sel = 0; input.value = ""; tags = []; tagQ = ""; draw(); loadRemote();
    requestAnimationFrame(() => { layer.classList.add("on"); input.focus(); });
  }
  function close() { if (!layer) return; layer.classList.remove("on"); document.documentElement.classList.remove("spot-open"); setTimeout(() => { layer.hidden = true; }, 220); }
  function build() {
    layer = document.createElement("div"); layer.id = "spotlight"; layer.hidden = true; layer.setAttribute("role", "dialog"); layer.setAttribute("aria-modal", "true"); layer.setAttribute("aria-label", "Recherche");
    layer.innerHTML = `<div class="spot-box"><div class="spot-field"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input type="search" id="spot-q" placeholder="Voiture, pilote, #mot…" autocomplete="off" enterkeyhint="search" aria-label="Recherche"><button type="button" class="spot-x" aria-label="Fermer">×</button></div><div class="spot-list" id="spot-list"></div></div>`;
    document.body.appendChild(layer);
    input = layer.querySelector("#spot-q"); list = layer.querySelector("#spot-list");
    input.addEventListener("input", () => { sel = 0; findTags(input.value.trim()); draw(); });
    layer.addEventListener("click", (e) => { const t = e.target, rq = t.closest("[data-spot-q]");
      if (rq) { input.value = rq.dataset.spotQ; sel = 0; findTags(input.value); draw(); input.focus(); return; }
      if (t.closest("[data-spot-wipe]")) { try { localStorage.removeItem("ma_recent_q"); } catch (_) { /* ignoré */ } draw(); return; }
      if (t === layer || t.closest(".spot-x, .spot-link")) close(); else if (t.closest(".spot-item")) { keep(input.value); close(); } });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); sel = Math.max(0, Math.min(flat.length - 1, sel + (e.key === "ArrowDown" ? 1 : -1))); draw(); const on = list.querySelector(".on"); if (on) on.scrollIntoView({ block: "nearest" }); }
      else if (e.key === "Enter" && flat[sel]) { keep(input.value); location.hash = flat[sel].href; close(); }
    });
  }
  function addButton() {
    const host = document.querySelector(".header-actions"); if (!host || document.getElementById("spot-btn")) return;
    const b = document.createElement("button"); b.type = "button"; b.id = "spot-btn"; b.className = "icon-btn"; b.setAttribute("aria-label", "Rechercher"); b.title = "Rechercher (Ctrl/Cmd + K)";
    b.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>`;
    host.insertBefore(b, host.firstChild); b.addEventListener("click", open);
  }
  document.addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); layer && !layer.hidden ? close() : open(); } });
  (window.MAModules = window.MAModules || []).push(function (ctx) { C = ctx; addButton(); });
})();
