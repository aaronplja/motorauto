/**
 * MOTORAUTO — page Nouveautés (#/nouveautes) : le journal des mises à jour.
 *   Entrées fixes : js/news-seed.js (ajoutées à chaque mise à jour). Annonces publiées depuis cette page par l'administrateur : news/{id}.
 *   Une annonce publiée avec des marques / voitures prévient aussitôt les pilotes qui les suivent (Cloud Function newsPublished).
 *   La pastille « nouveau » du hub Jouer compte les entrées plus récentes que la dernière visite.
 */
(function () {
  "use strict";
  const G = window.MAGameCore;
  let C = null, remote = [], at = 0;
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  const lang = () => (window.MAI18n ? window.MAI18n.lang() : "fr");
  const KINDS = { site: ["Nouveauté", "🆕"], car: ["Voiture", "🚗"], card: ["Carte", "🃏"], event: ["Événement", "📅"], fix: ["Correctif", "🔧"] };
  const SEEN = "ma_news_seen";
  const seenGet = () => { try { return localStorage.getItem(SEEN) || ""; } catch (_) { return ""; } };
  const seenSet = (v) => { try { localStorage.setItem(SEEN, v); } catch (_) { /* ignoré */ } };

  function pick(n) {
    const l = lang(), fr = n.fr || { title: n.title, body: n.body }, en = n.en || { title: n.title_en, body: n.body_en };
    const t = l === "fr" ? fr : (en && en.title ? en : fr);
    return { title: t.title || fr.title || "", body: t.body || fr.body || "" };
  }
  async function loadRemote(force) {
    if (!force && Date.now() - at < 300000) return remote;
    try {
      const q = C && C.isAdmin ? C.db.collection("news").limit(100) : C.db.collection("news").where("published", "==", true).limit(100);
      remote = (await q.get()).docs.map((d) => Object.assign({ id: d.id }, d.data()));
      at = Date.now();
    } catch (_) { remote = []; }
    return remote;
  }
  const all = () => (window.MA_NEWS_SEED || []).map((n) => Object.assign({ seed: true, published: true }, n)).concat(remote).sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  async function unread() {
    if (!C) return 0;
    await loadRemote();
    const seen = seenGet();
    return all().filter((n) => n.published !== false && String(n.date || "") > seen).length;
  }
  function body(text) {
    // « ## Titre » et « - ligne » pour les textes structurés ; un long bloc d'un seul tenant est découpé phrase par phrase
    const link = (s) => s.replace(/(^|\s)(#\/[\w\-/%]+)/g, (m, a, h) => `${a}<a href="${h}">${T("Voir")}</a>`);
    const list = (l) => `<ul>${l.map((x) => `<li>${link(x)}</li>`).join("")}</ul>`;
    return C.esc(text).split(/\n{2,}/).map((p) => {
      const L = p.split("\n"); let h = ""; if (/^## /.test(L[0])) h = `<h4>${L.shift().slice(3)}</h4>`;
      if (L.length && L.every((x) => /^- /.test(x))) return h + list(L.map((x) => x.slice(2)));
      const one = L.join("\n"); if (one.length > 420) return h + list(one.split(/(?<=[.!?])\s+(?=[A-ZÀ-Ý])/));
      return h + (one ? `<p>${link(one.replace(/\n/g, "<br>"))}</p>` : "");
    }).join("");
  }
  const day = (n, o) => { try { return new Date(n.date + "T12:00:00").toLocaleDateString(lang(), o || { day: "numeric", month: "long", year: "numeric" }); } catch (_) { return n.date || ""; } };
  /** une ligne : l'idée en gras, le détail dessous (coupé au premier « : » ou à la première phrase) */
  function line(x) {
    const s = x.replace(/^- /, ""), m = /^(.{4,64}?)(?:\s*: |\. )(.+)$/s.exec(s);
    return m && !/^(#|http)/.test(m[2]) ? `<li><b>${C.esc(m[1])}</b><span>${C.esc(m[2].charAt(0).toUpperCase() + m[2].slice(1))}</span></li>` : `<li><b>${C.esc(s.replace(/\.$/, ""))}</b></li>`;
  }
  const art = (k) => { const A = window.MAEmoji && window.MAEmoji.hubArt; return A && (A[k] || A.comprendre) ? (A[k] || A.comprendre)() : ""; };
  const ARTS = { "Fiche voiture": "vehicules", Accueil: "carteJour", Profil: "pilotes", Packs: "packJour", "Sur ordinateur": "modeles", Chat: "commu", Site: "globe", Catalogue: "moteurs", Circuits: "circuits", Comparateur: "duel", "Frise chronologique": "historique", "Clubs et voitures des pilotes": "clubs", Clubs: "clubs", Jeux: "jeux", "Stories des pilotes": "membres", "Chat et partage": "commu", Style: "vitrine", PRO: "boutique", Compte: "pilotes", "Équipe": "membres" };
  const parts = (s) => String(s).split(/\n{2,}/).filter((x) => /^## /.test(x)).map((x) => x.split("\n"));
  /** dernière mise à jour : une grande image, l'essentiel en trois lignes, puis une tuile par thème (elle s'ouvre au centre) */
  function latest(n) {
    const t = pick(n), P = String(t.body).split(/\n{2,}/), intro = P.filter((x) => !/^## /.test(x)).join("\n").split("\n").filter(Boolean), fr = parts((n.fr || {}).body || "");
    return `<section class="nw-top"><div class="nw-img" aria-hidden="true">${art(n.art || "vehicules")}</div><div class="nw-tt"><time>${C.esc(day(n, { day: "numeric", month: "long" }))}</time><h2>${C.esc(t.title)}</h2></div></section>
      ${intro.length ? `<section class="bq-s nw-last"><header class="bq-h"><h2>${T("L'essentiel")}</h2></header><ul class="nw-ln">${intro.map(line).join("")}</ul></section>` : ""}
      <section class="bq-s"><header class="bq-h"><h2>${T("En détail")}</h2></header><div class="nw-g">${parts(t.body).map((L, i) => { const nb = L.length - 1; return `<button type="button" class="nw-c" data-nw-th="${i}">${art(ARTS[fr[i] ? fr[i][0].slice(3) : ""])}<b>${C.esc(L[0].slice(3))}</b><small>${nb} ${T(nb > 1 ? "nouveautés" : "nouveauté")}</small></button>`; }).join("")}</div></section>`;
  }
  /** la fenêtre d'un thème */
  function openTheme(i) { const n = all().find((x) => x.seed), L = n && parts(pick(n).body)[i]; if (L) window.MAShop.pop(L[0].slice(3), `<h2>${C.esc(L[0].slice(3))}</h2><ul class="nw-ln">${L.slice(1).map(line).join("")}</ul>`, "wide nw-pop"); }
  /** un menu fermé par thème */
  const themes = (th) => th.map((x) => { const L = x.split("\n"), nb = L.filter((l) => /^- /.test(l)).length; return `<details class="nw-old"><summary><span><b>${C.esc(L[0].slice(3))}</b>${nb ? `<small>${nb} ${T(nb > 1 ? "nouveautés" : "nouveauté")}</small>` : ""}</span>${CHEV}</summary><div class="nw-body">${body(L.slice(1).join("\n"))}</div></details>`; }).join("");
  const CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  /** entrée plus ancienne : repliée, titre et date */
  function old(n) {
    const t = pick(n), P = String(t.body).split(/\n{2,}/), th = P.filter((x) => /^## /.test(x));   // une grosse mise à jour garde ses menus par thème
    return `<details class="nw-old"><summary><span><b>${C.esc(t.title)}</b><small>${C.esc(day(n))}</small></span>${CHEV}</summary><div class="nw-body">${th.length > 2 ? body(P.filter((x) => !/^## /.test(x)).join("\n\n")) + `<div class="nw-th">${themes(th)}</div>` : body(t.body)}</div></details>`;
  }
  function item(n) {
    const k = KINDS[n.kind] || KINDS.site, t = pick(n), fresh = String(n.date || "") > (window.__maNewsSeen || "");
    const tags = (n.brands || []).map((b) => `<a class="wish-chip" href="#/catalogue/vehicules">${C.esc(b)}</a>`).concat((n.cars || []).map((id) => { const c = C.carsById.get(id); return `<a class="wish-chip" href="#/voiture/${encodeURIComponent(id)}">${C.esc(c ? c.brand + " " + c.model : id)}</a>`; })).join("");
    const date = day(n);
    return `<article class="nw-item${fresh ? " fresh" : ""}${n.published === false ? " draft" : ""}"><header><span class="nw-kind">${T(k[0])}</span><time>${C.esc(date)}</time>${fresh ? `<em class="nw-new">${T("Nouveau")}</em>` : ""}${n.published === false ? `<em class="nw-draft">${T("Brouillon")}</em>` : ""}</header>
      <h3>${C.esc(t.title)}</h3><div class="nw-body">${body(t.body)}</div>${tags ? `<div class="wish-list nw-tags">${tags}</div>` : ""}
      ${C.isAdmin && !n.seed ? `<div class="nw-adm"><button type="button" class="cta-btn btn-ghost compact-btn" data-nw-toggle="${C.esc(n.id)}">${n.published === false ? T("Publier") : T("Dépublier")}</button><button type="button" class="cta-btn btn-ghost compact-btn" data-nw-del="${C.esc(n.id)}">${T("Supprimer")}</button></div>` : ""}</article>`;
  }
  function adminForm() {
    if (!C.isAdmin) return "";
    const brands = Array.from(new Set(C.cars.map((c) => G.familyOf(c.brand)))).sort();
    return `<details class="nw-admin"><summary>Publier une annonce (administrateur)</summary>
      <form data-nw-form class="nw-form">
        <div class="input-stack"><label for="nw-title">${T("Titre")} (FR)</label><input id="nw-title" maxlength="120" required></div>
        <div class="input-stack"><label for="nw-body">${T("Texte")} (FR)</label><textarea id="nw-body" rows="4" maxlength="2000" required></textarea></div>
        <div class="input-stack"><label for="nw-title-en">Title (EN)</label><input id="nw-title-en" maxlength="120"></div>
        <div class="input-stack"><label for="nw-body-en">Text (EN)</label><textarea id="nw-body-en" rows="3" maxlength="2000"></textarea></div>
        <div class="nw-row"><div class="input-stack"><label for="nw-kind">${T("Type")}</label><select id="nw-kind">${Object.keys(KINDS).map((k) => `<option value="${k}">${T(KINDS[k][0])}</option>`).join("")}</select></div>
          <div class="input-stack"><label for="nw-date">${T("Date")}</label><input id="nw-date" type="date" value="${new Date().toISOString().slice(0, 10)}" required></div></div>
        <div class="input-stack"><label for="nw-brands">${T("Marques concernées")} <small>(${T("séparées par des virgules")} ; ${T("les abonnés seront prévenus")})</small></label><input id="nw-brands" list="nw-brand-list" placeholder="Peugeot, BMW"><datalist id="nw-brand-list">${brands.map((b) => `<option value="${C.esc(b)}">`).join("")}</datalist></div>
        <div class="input-stack"><label for="nw-cars">${T("Voitures concernées")} <small>(${T("identifiants séparés par des virgules")})</small></label><input id="nw-cars" placeholder="peugeot-205-gti, bmw-m3-e46"></div>
        <label class="wf-toggle"><input type="checkbox" id="nw-pub" checked> ${T("Publier tout de suite")}</label>
        <button type="submit" class="cta-btn fill-btn">${T("Enregistrer")}</button></form></details>`;
  }
  async function subsHtml() {
    if (!C.user || !window.MAFollow) return "";
    const d = await window.MAFollow.load();
    const brands = Array.from(new Set(C.cars.map((c) => G.familyOf(c.brand)))).sort((a, b) => a.localeCompare(b, "fr"));
    const chips = d.brands.map((b) => `<button type="button" class="wish-chip rm" data-nw-unfollow="brand" data-val="${C.esc(b)}" title="${T("Ne plus suivre")}">${C.esc(b)} ✕</button>`).concat(d.cars.map((id) => { const c = C.carsById.get(id); return `<button type="button" class="wish-chip rm" data-nw-unfollow="car" data-val="${C.esc(id)}" title="${T("Ne plus suivre")}">${C.esc(c ? c.brand + " " + c.model : id)} ✕</button>`; })).join("");
    return `<section class="bq-s nw-subs"><header class="bq-h"><h2>${T("Mes abonnements")}</h2></header><p class="x-lead">${T("Prévenu quand une fiche change, qu'une voiture de la marque arrive ou qu'une annonce la concerne.")}</p>
      <div class="wish-list">${chips || `<span class="lap-meta">${T("Tu ne suis rien pour l'instant. Utilise le bouton « Suivre » sur une fiche voiture, ou choisis une marque :")}</span>`}</div>
      <div class="nw-follow-add"><select id="nw-add-brand" aria-label="${T("Suivre une marque")}"><option value="">${T("Suivre une marque…")}</option>${brands.filter((b) => d.brands.indexOf(b) < 0).map((b) => `<option value="${C.esc(b)}">${C.esc(b)}</option>`).join("")}</select></div></section>`;
  }
  async function render() {
    const root = document.getElementById("news-root"); if (!root) return;
    window.__maNewsSeen = seenGet();
    root.innerHTML = `<div class="tcg-skeleton" aria-busy="true"><i></i><i></i></div>`;
    await loadRemote(true);
    const list = all().filter((n) => n.published !== false || C.isAdmin);
    const top = list.find((n) => n.seed), ann = list.filter((n) => !n.seed), past = list.filter((n) => n.seed && n !== top), subs = await subsHtml();
    root.innerHTML = `<div class="bq nw">${top ? latest(top) : ""}${ann.length ? `<section class="bq-s"><header class="bq-h"><h2>${T("Annonces")}</h2></header><div class="nw-list">${ann.map(item).join("")}</div></section>` : ""}${subs}${past.length ? `<section class="bq-s"><header class="bq-h"><h2>${T("Mises à jour précédentes")}</h2></header><div class="nw-list">${past.map(old).join("")}</div></section>` : ""}${top || ann.length ? "" : `<div class="empty-note">${T("Rien à signaler pour l'instant.")}</div>`}${adminForm()}</div>`;
    const newest = all().filter((n) => n.published !== false).map((n) => String(n.date || "")).sort().pop();
    if (newest) seenSet(newest);
    document.dispatchEvent(new CustomEvent("ma:news-seen"));
  }
  /** les nouveautés non lues s'affichent en tête du panneau de notifications (la cloche), plus de bouton dédié dans la barre du haut */
  async function paintDot() {
    if (!window.MA || !MA.notif || !MA.notif.setExtra) return;
    let n = 0; try { n = await unread(); } catch (_) { /* facultatif */ }
    if (!n) { MA.notif.setExtra({ count: 0, html: "" }); return; }
    const seen = seenGet(), fresh = all().filter((x) => x.published !== false && String(x.date || "") > seen), top = pick(fresh[0]);
    const line = n === 1 ? T("Nouvelle mise à jour") : `${n} ${T("nouvelles mises à jour")}`;
    MA.notif.setExtra({ count: n, html: `<a class="notif-news" href="#/nouveautes"><span class="notif-av sys">${MA.LOGO}<i class="notif-badge-ico emo">🆕</i></span><span class="notif-body"><span class="notif-line"><b>${line}</b></span><span class="notif-text" data-no-i18n>${C.esc(top.title)}</span></span></a>` });
  }
  window.MANews = { unread, paint: paintDot };

  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = Object.create(ctx);
    ctx.Router.register("news", { enter: () => render() });
    setTimeout(paintDot, 1200);
    document.addEventListener("ma:news-seen", paintDot);
    document.addEventListener("ma:route", () => setTimeout(paintDot, 50));
    document.addEventListener("submit", async (e) => {
      const f = e.target.closest("[data-nw-form]"); if (!f) return;
      e.preventDefault();
      const v = (id) => f.querySelector("#" + id).value.trim(), list = (s) => s.split(/[,;\n]/).map((x) => x.trim()).filter(Boolean);
      const doc = { kind: v("nw-kind"), date: v("nw-date"), title: v("nw-title"), body: v("nw-body"), title_en: v("nw-title-en"), body_en: v("nw-body-en"), brands: list(v("nw-brands")).slice(0, 5), cars: list(v("nw-cars")).filter((x) => /^[a-z0-9][a-z0-9._-]{1,80}$/i.test(x)).slice(0, 10), published: f.querySelector("#nw-pub").checked, notified: false, createdAt: C.FieldValue.serverTimestamp() };
      try { await C.db.collection("news").add(doc); C.toast(T("Annonce enregistrée."), "ok"); await render(); }
      catch (err) { C.toast(T("Enregistrement impossible (règles Firestore à publier ?)"), "err"); }
    });
    document.addEventListener("click", async (e) => {
      let b = e.target.closest("[data-nw-th]"); if (b) { openTheme(Number(b.dataset.nwTh)); return; }
      b = e.target.closest("[data-nw-del]");
      if (b) { if (!await window.MA.confirm(T("Supprimer cette annonce ?"), { ok: "Supprimer" })) return; try { await C.db.collection("news").doc(b.dataset.nwDel).delete(); render(); } catch (_) { C.toast(T("Suppression impossible."), "err"); } return; }
      b = e.target.closest("[data-nw-toggle]");
      if (b) { const n = remote.find((x) => x.id === b.dataset.nwToggle); if (!n) return; try { await C.db.collection("news").doc(n.id).update({ published: n.published === false, notified: false }); render(); } catch (_) { C.toast(T("Action impossible."), "err"); } return; }
      b = e.target.closest("[data-nw-unfollow]");
      if (b) { await window.MAFollow.remove(b.dataset.nwUnfollow, b.dataset.val); render(); }
    });
    document.addEventListener("change", async (e) => {
      if (e.target.id !== "nw-add-brand" || !e.target.value) return;
      await window.MAFollow.toggle("brand", e.target.value); render();
    });
  });
})();
